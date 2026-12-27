import test from "node:test";
import assert from "node:assert/strict";
import { daily, finishTask } from "./dailyReview.ts";
import { shift, dateKey, undoPlan, gradedCard, nextReview } from "./logic.ts";

const day = "2026-05-10",
  now = new Date(day + "T09:00"),
  tomorrow = shift(day, 1);
const subject = { sub: "Matemática", topic: "Funções" };
const card = (id, date = day) => ({
  ...subject,
  t: 5,
  id,
  date,
  front: "f(0) para f(x)=x?",
  back: "0",
});
const block = {
  ...subject,
  t: 1,
  id: "slot",
  date: day,
  start: "10:00",
  min: 30,
};
const data = (...rows) => ({ rows, p: { ready: true }, extra: [] });
const run = (d) => daily(d, now);
const mistake = {
  ...subject,
  t: 2,
  id: "wrong",
  date: day,
  hit: 1,
  total: 4,
  min: 25,
};

test("Hoje • novos usuários e isolamento não recebem registros fictícios", () => {
  const first = data();
  first.p.weak = "Biologia";
  assert.equal(run(first).queue.length, 0);
  assert.equal(run(first).total, 0);
  const second = run(data(card("a")));
  assert.equal(second.queue.length, 1);
  assert.equal(first.rows.length, 0);
  assert.equal(run(data()).stats.min, 0);
});

test("Hoje • prioriza vencidos, considera domínio, prova e dificuldade sem adiantar cartões", () => {
  const d = data(
    card("a"),
    { ...card("z", shift(day, -3)), last: 0 },
    card("f", tomorrow),
    { ...subject, id: "d", t: 8, status: "Em aberto", date: day },
    mistake,
    { id: "ex", t: 14, date: tomorrow, title: "Vestibular" },
  );
  const r = run(d);
  assert.deepEqual(
    r.queue.map((x) => x.row.id),
    ["z", "a"],
  );
  assert.match(r.queue[0].reason, /3 erros em 4/);
  assert.match(r.queue[0].reason, /Vestibular/);
  assert.match(r.queue[0].reason, /Dificuldade/);
  assert.equal(r.preview.length, 1);
  assert.equal(run(data(card("f", tomorrow), mistake)).queue.length, 0);
});

test("Hoje • omite enunciados ausentes, vincula dificuldade e agenda nova revisão só uma vez", () => {
  const d = data(mistake, {
    ...subject,
    t: 8,
    id: "d",
    date: day,
    status: "Em aberto",
  });
  const [task] = run(d).queue;
  assert.equal(task.row.front, undefined);
  const next = finishTask(d, task, 0, day);
  assert.equal(next.rows.find((x) => x.id === "d").lastGrade, 0);
  assert.equal(next.rows.find((x) => x.t === 6).date, tomorrow);
  assert.equal(run(next).queue.length, 0);
  assert.equal(run(next).complete, 1);
  assert.equal(finishTask(next, task, 0, day), null);
  assert.equal(run(next).stats.total, 4);
});

test("Hoje • questão errada, revisão e cartão relacionados formam uma única tarefa", () => {
  const question = { ...card("q"), t: 17 };
  const d = data(
    question,
    { ...mistake, question: "q", hit: 0, total: 1 },
    { ...card("c"), source: "q" },
    { ...card("r"), t: 6, source: "q" },
    { ...block, reviewId: "r", autoReview: true },
  );
  const { queue, total } = run(d);
  assert.equal(queue.length, 1);
  assert.equal(total, 1);
  assert.equal(queue[0].question.id, "q");
  assert.equal(finishTask(d, queue[0], 3, day, " "), null);
  const correct = finishTask(d, queue[0], 3, day, " 0 ");
  assert.equal(run(correct).stats.correct, 1);
  const wrong = finishTask(d, queue[0], 3, day, "1");
  assert.equal(run(wrong).stats.total, 2);
  assert.equal(run(wrong).stats.correct, 0);
  assert.equal(run(wrong).logs.length, 1);
  assert.equal(run(wrong).logs.filter(gradedCard).length, 1);
  assert.equal(run(wrong).preview.length, 1);
  assert.equal(run(wrong).complete, 1);
  assert.equal(run(wrong).finished, 1);
  assert.equal(run(wrong).total, 1);
  assert.ok(
    wrong.rows
      .filter((x) => [5, 6].includes(x.t))
      .every((x) => x.date === tomorrow),
  );
  assert.equal(run(wrong).queue.length, 0);
  assert.equal(run(wrong).stats.min, 25);
  assert.equal(run(d).finished, 0);
});

test("Hoje • missão respeita rotina, descanso, blocos, limites, adiamento e desfazer", () => {
  const d = data(
    block,
    { ...block, id: "archived", archived: true },
    ...Array.from({ length: 12 }, (_, i) => card(String(i))),
  );
  assert.equal(run(d).queue.length, 8);
  d.p.available = 0.5;
  assert.equal(run(d).queue.length, 0);
  d.p.available = 2;
  d.daily = { date: day, limit: 5, skipped: ["item:0"] };
  assert.equal(run(d).queue.length, 5);
  assert.ok(!run(d).queue.some((x) => x.row.id === "0"));
  d.routine = {
    wake: "09:00",
    sleep: "20:00",
    cap: 32,
    pause: 0,
    margin: 0,
    locks: [],
  };
  assert.equal(run(d).queue.length, 2);
  d.restDay = day;
  assert.equal(run(d).queue.length, 0);
  assert.equal(run(d).pending.length, 1);
  assert.equal(
    run(
      undoPlan({
        ...d,
        undo: { previous: d.routine, rows: [] },
        planVersion: "v",
      }),
    ).queue.length,
    2,
  );
  assert.equal(daily(d, new Date(tomorrow + "T09:00")).rest, false);
});

test("Hoje • histórico extenso, virada da data local e fusos", () => {
  const prev = process.env.TZ;
  try {
    const instant = new Date("2026-05-11T01:15:00Z");
    const d = data(
      ...Array.from({ length: 10000 }, (_, i) => ({
        ...mistake,
        id: String(i),
      })),
      card("a", tomorrow),
    );
    process.env.TZ = "America/Sao_Paulo";
    assert.equal(daily(d, instant).stats.total, 40000);
    assert.equal(daily(d, instant).queue.length, 0);
    process.env.TZ = "Asia/Tokyo";
    assert.equal(dateKey(instant), tomorrow);
    assert.equal(daily(d, instant).queue.length, 1);
    assert.equal(daily(d, instant).stats.total, 0);
  } finally {
    if (prev) process.env.TZ = prev;
    else delete process.env.TZ;
  }
});

test("Hoje • uma avaliação por par alimenta o histórico do cartão e uma prévia por bloco", () => {
  const rows = [
    { ...card("c", tomorrow), source: "q" },
    { ...card("r", tomorrow), t: 6, source: "q" },
    { ...block, date: tomorrow, reviewId: "r" },
    { t: 16, kind: 6, ref: "r", cardRef: "c", grade: 0 },
    { t: 16, kind: 5, ref: "c", grade: 1 },
  ];
  assert.deepEqual(run(data(...rows)).preview, [rows[2]]);
  assert.deepEqual(rows.slice(3).map(gradedCard), ["c", "c"]);
  assert.equal(nextReview({ ...rows[0], gap: 4 }, 2, [1, 3], rows).gap, 5);
  assert.equal(
    nextReview({ ...card("other"), gap: 4 }, 2, [1, 3], rows).gap,
    8,
  );
});
