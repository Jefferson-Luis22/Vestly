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
