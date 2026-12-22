import test from "node:test";
import assert from "node:assert/strict";
import { parseAnki, newCards, exportAnki, maxAnkiBytes } from "./anki.ts";

test("Anki preserva colunas, aspas, acentos e quebras de linha nos dois sentidos", () => {
  const cards = [
    {
      front: '#\t"Olá" $x^2$',
      back: "Função\nquadrática",
      deck: "Anki::Exatas",
    },
  ];
  assert.deepEqual(
    parseAnki("\uFEFF" + exportAnki(cards).replaceAll("\n", "\r\n"), "Geral"),
    cards,
  );
});
test("Anki reconhece metadados e recusa duplicações de baralho", () => {
  const cards = parseAnki(
    "#separator:semicolon\n#notetype column:1\n#deck column:2\n#tags column:5\nBásico;A;P;R;tag\nBásico;B;P;R;tag",
    "Geral",
  );
  assert.deepEqual(newCards([...cards, ...cards], cards.slice(0, 1)), [
    { front: "P", back: "R", deck: "B" },
  ]);
  assert.equal(parseAnki("A\tB\n", "Biologia")[0].deck, "Biologia");
});
test("Anki rejeita entrada incompleta, mídia HTML, linhas excessivas ou binário", () => {
  for (const item of [
    'A\t"B',
    "A\tB\nC\t",
    "#html:true\nX\tY",
    "PK\0",
    "a\tb\n".repeat(1001),
    "a\t" + "b".repeat(maxAnkiBytes),
  ])
    assert.throws(() => parseAnki(item, "Geral"));
});
