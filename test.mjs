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
import { prepare, removeRecord, nextDays } from "./logic.ts";
import { parseDeck, deckText } from "./transfer.ts";
const difficulty = {
  id: "1",
  t: 8,
  sub: "Matemática",
  topic: "Funções",
  level: "Cálculo",
  date: "2026-12-30",
  status: "Em aberto",
};
const auto = (rows) => prepare({ rows }).rows.filter((x) => x.auto);
test("revisões consideram acertos, recorrência e data manual", () => {
  const study = { ...difficulty, id: "s", t: 2, total: "10", hit: "4" };
  assert.equal(auto([difficulty])[0].date, "2027-01-01");
  assert.equal(auto([difficulty, study])[0].date, "2026-12-31");
  const repeated = { ...difficulty, id: "2", topic: " funções " };
  const result = auto([difficulty, repeated]);
  assert.equal(result.length, 1);
  assert.equal(result[0].urgent, true);
  assert.equal(
    auto([{ ...difficulty, next: "2027-01-08" }, study])[0].date,
    "2027-01-08",
  );
  assert.equal(nextDays([1, 3, 7], 1, 2, true), 2);
  assert.equal(nextDays([1, 3, 7], 1, 2, false), 3);
});
test("avaliação, pausa, superação e revisão manual", () => {
  const [review] = auto([difficulty]);
  const graded = { ...review, date: "2027-01-18", last: 3, index: 3 };
  assert.equal(auto([difficulty, graded])[0].date, graded.date);
  assert.deepEqual(auto(removeRecord([difficulty, review], review)), []);
  assert.deepEqual(auto([{ ...difficulty, status: "Superada" }, review]), []);
  const manual = { ...review, auto: false, id: "m" };
  assert.deepEqual(auto([difficulty, manual]), []);
  assert.deepEqual(prepare({ rows: [manual, review] }).rows, [manual]);
  assert.equal(
    prepare({ rows: [{ t: 11, kind: "Questões externas" }] }).rows[0].kind,
    "Número de questões",
  );
});
test("texto do Anki preserva baralhos, acentos, aspas, tabulações e quebras", () => {
  const cards = [
    { front: "Frente", back: "Verso", deck: "Geral" },
    { front: 'A "água"\t?', back: "H₂O\nágua", deck: "Química::Água" },
  ];
  assert.deepEqual(parseDeck(deckText(cards), "", []).cards, cards);
  assert.equal(parseDeck(deckText(cards), "", cards).duplicate, 2);
  const raw =
    "#separator:tab\n#guid column:1\n#notetype column:2\n#deck column:3\n#tags column:6\nid\tBasic\tFísica\tLei?\tF=ma\ttag";
  assert.deepEqual(parseDeck(raw, "", []).cards, [
    { deck: "Física", front: "Lei?", back: "F=ma" },
  ]);
});
test("CSV com cabeçalho, campos incompletos e duplicados", () => {
  const result = parseDeck(
    'Pergunta;Resposta;Baralho\r\n"a;b";c;Exatas\na;;b\n"a;b";c;Exatas',
    "",
    [],
  );
  assert.deepEqual(result, {
    cards: [{ front: "a;b", back: "c", deck: "Exatas" }],
    duplicate: 1,
    invalid: 1,
  });
  assert.throws(() => parseDeck('"abc,def', "", []));
});
