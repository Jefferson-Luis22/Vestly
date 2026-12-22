import { test } from "node:test";
import assert from "node:assert/strict";
import { shift, score, interval } from "./logic.ts";
test("calendário local", () =>
  assert.equal(shift("2026-12-31", 1), "2027-01-01"));
test("média ponderada por volume", () =>
  assert.deepEqual(
    score([
      { total: 10, hit: 8, min: 20 },
      { total: 30, hit: 12, min: 30 },
    ]),
    { total: 40, correct: 20, min: 50, rate: 50 },
  ));
test("teoria sem aproveitamento fictício", () =>
  assert.equal(score([{ min: 10 }]).rate, null));
test("repetição", () =>
  assert.deepEqual(
    [0, 1, 2, 3].map((x) => interval(4, x)),
    [1, 5, 8, 12],
  ));
import { dates, level, groups, collision } from "./logic.ts";
test("limiares e dados inválidos", () => {
  for (const [v, i] of [
    [9, 3],
    [10, 2],
    [29, 2],
    [30, 1],
    [49, 1],
    [50, 0],
  ])
    assert.equal(
      level(score([{ total: v, hit: 0 }])).volume,
      [
        "Avaliação mais consistente",
        "Avaliação intermediária",
        "Avaliação inicial",
        "Coletando dados",
      ][i],
    );
  for (const n of [40, 60, 75, 90])
    assert.notEqual(
      level(score([{ total: 10000, hit: n * 100 - 1 }])).label,
      level(score([{ total: 10000, hit: n * 100 }])).label,
    );
  for (const hit of [null, "", false, -1, 11, 1.1, undefined])
    assert.equal(score([{ total: 10, hit, min: 5 }]).rate, null);
  assert.equal(score([{ total: 10, hit: 0 }]).rate, 0);
});
test("intervalos, homônimos, teoria e cartões", () => {
  const r = dates("Este mês", "2024-03-31");
  assert.deepEqual(r, ["2024-03-01", "2024-03-31", "2024-02-01", "2024-02-29"]);
  let row = { sub: "A", topic: "X", t: 2, date: r[0], total: 20, hit: 15 };
  const g = groups(
    [
      row,
      { ...row, date: r[2], topic: " x ", hit: 8 },
      { ...row, sub: "B", total: 2, hit: 2 },
      { ...row, topic: "", hit: 16 },
      { ...row, t: 16, kind: 5 },
    ],
    { A: "Y" },
    r,
  );
  assert.equal(g[0].delta, 35);
  assert.equal(g[1].volume, "Coletando dados");
  assert.equal(g[2].rate, 80);
  assert.equal(g[3].rate, null);
  assert.equal(
    collision([{ t: 1, id: 1, date: r[0], start: "23:50", min: 30 }], {
      date: "2024-03-02",
      start: "00:10",
      min: 15,
    }),
    true,
  );
});
import { splitTime } from "./logic.ts";
test("pausa e meia-noite", () => {
  let t = +new Date(2026, 1, 2, 23, 50);
  assert.deepEqual(
    splitTime([
      [t, t + 1200000],
      [t + 1800000, t + 2700000],
    ]).map((x) => x.min),
    [10, 25],
  );
});
import { reconcile } from "./logic.ts";
test("erros parciais e reenvio", () => {
  const r = {
    id: "s",
    t: 2,
    total: 20,
    hit: 16,
    details: [{ id: "x", front: "?", back: "!" }],
  };
  const a = reconcile(reconcile([], r, "d"), r, "d");
  assert.equal(a.find((x) => x.general).remaining, 3);
  assert.equal(a.filter((x) => x.t === 5).length, 1);
  assert.equal(score(a).total, 20);
  const b = reconcile([], { ...r, total: 1, hit: 0 }, "d");
  assert.equal(b.filter((x) => x.t === 6).length, 1);
});
import { windows, fits } from "./logic.ts";
test("janela real e descanso", () => {
  const p = {
    wake: "08:00",
    sleep: "20:00",
    cap: 90,
    pause: 0,
    margin: 0,
    locks: [
      { days: "1234560", start: "08:00", end: "13:30" },
      { days: "1234560", start: "14:00", end: "20:00" },
    ],
  };
  assert.equal(windows("2026-05-10", p, [])[0].capacity, 30);
  assert(!fits({ date: "2026-05-10", start: "13:30", min: 45 }, p, []));
  p.cap = 8;
  assert(!fits({ date: "2026-05-10", start: "13:30", min: 10 }, p, []));
});
import { checked } from "./supabase/functions/extract/check.ts";
test("PDF sem assuntos inventados", () => {
  const items = ["Biologia", "Química", "Física"].map((subject) => ({
    subject,
    topic: subject,
    date: "",
    priority: "",
    workload: "",
    page: 1,
  }));
  assert.deepEqual(checked(items, ["Biologia e Química"]), items.slice(0, 2));
  assert.deepEqual(checked(items, [""]), []);
});
import { due } from "./supabase/functions/worker/due.ts";
test("mover invalida o aviso anterior", () => {
  const d = {
    zone: "America/Sao_Paulo",
    rows: [{ id: "x", t: 1, start: "17:00", date: "2026-05-10", lead: "10" }],
  };
  assert.equal(due(d, Date.parse("2026-05-10T17:50Z")).length, 0);
  assert.equal(due(d, Date.parse("2026-05-10T19:50Z")).length, 1);
  d.rows[0].done = true;
  assert.equal(due(d, Date.parse("2026-05-10T19:50Z")).length, 0);
});
import { validBackup } from "./logic.ts";
test("reimporta intervalos e detalhes sem aceitar totais adulterados", () => {
  const d = {
    p: { ready: true },
    extra: ["Personalizada"],
    rows: [
      {
        id: "1",
        t: 2,
        date: "2026-05-10",
        min: 35,
        parts: [{ date: "2026-05-10", min: 35 }],
        details: [{ front: "x", back: "y" }],
      },
    ],
  };
  assert(validBackup(d));
  d.rows[0].min = 36;
  assert(!validBackup(d));
});
import { undoPlan } from "./logic.ts";
test("desfazer preserva sessão posterior", () => {
  const study = { t: 2, id: "new", min: 35 };
  const d = undoPlan({
    planVersion: "p",
    rows: [{ t: 1, id: "a", planVersion: "p" }, study],
    undo: { rows: [{ t: 1, id: "a", topic: "Antes" }] },
  });
  assert.equal(d.rows[0].topic, "Antes");
  assert.deepEqual(d.rows[1], study);
});
import { orderOnly } from "./supabase/functions/extract/check.ts";
test("IA só reordena assuntos fornecidos", () => {
  assert.deepEqual(orderOnly(["A", "B"], [1, 0]), ["B", "A"]);
  assert.throws(() => orderOnly(["A", "B"], [1, 1]));
  assert.throws(() => orderOnly(["A", "B"], [1, 2]));
});
import { fitReviews } from "./logic.ts";
test("encaixe desligado ou lotado preserva a fila, agrupa assuntos iguais", () => {
  const now = new Date(2026, 4, 10, 8),
    r = {
      t: 6,
      id: "r",
      sub: "Matemática",
      topic: "Probabilidade",
      date: "2026-05-10",
    };
  const p = {
    wake: "09:00",
    sleep: "11:00",
    pause: 5,
    margin: 0,
    cap: 30,
    size: 30,
    locks: [],
  };
  assert.deepEqual(fitReviews([], [r], p, now), [r]);
  assert.deepEqual(fitReviews([], [r], { ...p, auto: "on", cap: 8 }, now), [r]);
  const rows = fitReviews(
    [],
    [r, { ...r, id: "s" }],
    { ...p, auto: "on", cap: 60 },
    now,
  );
  assert.equal(rows.filter((x) => x.t === 1).length, 1);
  assert.deepEqual(fitReviews(rows, rows, { ...p, auto: "on" }, now), rows);
});
import { nextReview, topicsFor } from "./logic.ts";
test("erros repetidos reduzem o avanço só do item avaliado", () => {
  const spacing = [1, 3, 7, 15],
    q = { id: "x", t: 6, index: 1 },
    logs = [0, 1].map((grade) => ({ t: 16, kind: 6, grade, ref: "x" }));
  assert.deepEqual(nextReview(q, 2, spacing, logs), { index: 1, gap: 3 });
  assert.equal(nextReview({ ...q, id: "y" }, 2, spacing, logs).gap, 7);
  assert.equal(nextReview({ ...q, index: 10 }, 1, spacing, logs).gap, 7);
  const card = { ...q, t: 5, gap: 10 };
  assert.equal(nextReview(card, 2, spacing, logs).gap, 20);
  const misses = logs.map((r) => ({ ...r, kind: 5 }));
  assert.equal(nextReview(card, 2, spacing, misses).gap, 12);
  assert.equal(nextReview(card, 0, spacing, misses).gap, 1);
  assert.equal(
    nextReview(card, 3, spacing, [{ ...misses[0], grade: 2 }, ...misses]).gap,
    30,
  );
});
test("sugestões vinculadas à disciplina sem duplicar grafias equivalentes", () => {
  const rows = [
    { sub: "Física", topic: "Óptica" },
    { sub: " Química ", topic: "  soluções" },
    { sub: "Química", topic: "pH" },
  ];
  assert.deepEqual(topicsFor("QUÍMICA", { Química: "Soluções" }, rows), [
    "Soluções",
    "pH",
  ]);
});
import { removeRecord } from "./logic.ts";
test("retificar matéria atualiza erros e agenda sem perder cartões pessoais", () => {
  const study = {
    id: "a",
    t: 2,
    sub: "História",
    topic: "Leis",
    date: "2026-04-03",
    total: 2,
    hit: 0,
    details: [{ id: "e", front: "Questão", back: "" }],
  };
  const rows = reconcile([], study, study.date);
  const card = rows.find((x) => x.t === 5);
  const enriched = [
    { t: 1, id: "b", reviewId: "review-e" },
    ...rows.map((x) => (x === card ? { ...x, back: "Correção" } : x)),
  ];
  const corrected = reconcile(
    enriched,
    { ...study, sub: "Física" },
    "2026-04-10",
  );
  assert(corrected.every((x) => x.sub === "Física"));
  assert.equal(corrected.find((x) => x.t === 5).date, study.date);
  const complete = reconcile(
    corrected,
    { ...corrected[0], hit: 2 },
    "2026-04-10",
  );
  assert.deepEqual(complete[0].details, []);
  assert.equal(complete.filter((x) => x.t === 6).length, 0);
  assert.equal(complete.find((x) => x.t === 1).reviewId, undefined);
  assert.equal(complete.find((x) => x.t === 5).back, "Correção");
  assert.equal(card.back, "");
  assert.deepEqual(removeRecord(rows, study), []);
});
test("errar a mesma questão reativa uma revisão e um cartão, sem duplicar", () => {
  const first = {
    id: "a",
    question: "q",
    t: 2,
    total: 1,
    hit: 0,
    details: [{ id: "a", front: "?", back: "!" }],
  };
  const second = {
    ...first,
    id: "b",
    details: [{ ...first.details[0], id: "b" }],
  };
  const initial = reconcile([], first, "2026-04-20");
  const again = reconcile(initial, second, "2026-04-12");
  assert.equal(again.length, 4);
  assert(
    again
      .filter((x) => x.t !== 2)
      .every((x) => x.date === "2026-04-12" && x.attempt === "b"),
  );
  const undo = removeRecord(again, second);
  assert.equal(undo.length, 3);
  assert(undo.filter((x) => x.t !== 2).every((x) => x.attempt === "a"));
  assert.deepEqual(removeRecord(undo, first), []);
});
import { planChanges } from "./logic.ts";
const now = new Date(2026, 4, 10, 8);
const config = {
  wake: "09:00",
  sleep: "11:00",
  pause: 5,
  margin: 0,
  cap: 90,
  size: 30,
  topics: "",
  locks: [],
};
const block = {
  t: 1,
  id: "a",
  date: "2026-05-10",
  sub: "Física",
  topic: "Óptica",
  start: "09:00",
  min: 30,
};
test("pausa e dia leve preservam a carga e a identidade do compromisso", () => {
  const rest = planChanges([block], config, "Descanso", [], now);
  assert.deepEqual(rest.added, [{ ...block, date: "2026-05-11" }]);
  const light = planChanges([block], config, "Leve", [], now);
  assert.deepEqual(
    light.added.map((x) => [x.date, x.min]),
    [
      ["2026-05-10", 10],
      ["2026-05-11", 20],
    ],
  );
  assert.equal(light.added[0].id, block.id);
  assert.notEqual(light.added[1].id, block.id);
  const noRoom = planChanges(
    [block],
    { ...config, exam: block.date },
    "Leve",
    [],
    now,
  );
  assert.deepEqual(noRoom.moves, []);
  assert.deepEqual(noRoom.added, []);
  assert.deepEqual(noRoom.out, [block]);
});
test("replanejar semana preserva prioridades altas, histórico e compromissos lotados", () => {
  const high = { ...block, id: "b", priority: "Alta", start: "10:00" };
  const busy = { ...block, id: "c", date: "2026-05-17", min: 90 };
  const done = { ...block, id: "d", done: true };
  const plan = planChanges(
    [block, high, busy, done],
    config,
    "Semana",
    [],
    now,
  );
  assert.deepEqual(plan.moves, [block]);
  assert.equal(plan.added[0].date, "2026-05-18");
  const miss = { ...block, id: "e", date: "2026-05-01" };
  const catchup = planChanges([block, miss], config, "Atrasados", [], now);
  assert.equal(catchup.added[0].start, "09:35");
});
test("plano usa a disciplina canônica e preserva a revisão mais urgente", () => {
  const reviews = ["2026-05-13", "2026-05-11"].map((date) => ({
    ...block,
    t: 6,
    id: date,
    date,
  }));
  const plan = planChanges(
    reviews,
    { ...config, auto: "on", topics: " física | Óptica | 20" },
    "Novo",
    ["Física"],
    now,
  );
  assert.equal(plan.added.length, 2);
  assert.equal(plan.added[0].date, "2026-05-11");
  assert.equal(plan.added[1].sub, "Física");
  assert.throws(() => planChanges([block], config, "Trocar", ["Física"], now));
  assert.throws(() =>
    planChanges(
      [],
      { ...config, topics: "Física | Óptica | 20 | 10" },
      "Novo",
      ["Física"],
      now,
    ),
  );
});
test("reagendar revisão substitui só o bloco automático pendente", () => {
  const r = { ...block, t: 6 },
    c = { ...config, auto: "on" };
  const old = fitReviews([], [r], c, now);
  const next = fitReviews(old, [old[0], { ...r, date: "2026-05-11" }], c, now);
  assert.equal(next.length, 2);
  assert.equal(next[0].date, "2026-05-11");
});
