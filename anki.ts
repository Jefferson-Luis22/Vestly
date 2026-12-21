// Formato de texto UTF-8 do Anki Desktop. Não interpretar HTML nem arquivos .apkg.
export type TextCard = { front: string; back: string; deck: string };
export const maxAnkiBytes = 1024 * 1024;
const maxCards = 1000;
const invalid = () =>
  new Error("Confira as colunas e as aspas no arquivo de texto do Anki.");

function records(text: string, separator: string) {
  const rows: string[][] = [];
  let fields: string[] = [],
    value = "",
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = i === text.length ? "\n" : text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === separator || ch === "\n") {
      fields.push(value);
      if (fields.length > 64) throw invalid();
      value = "";
      closed = false;
      if (ch === "\n") {
        if (fields.some((x) => x.trim())) rows.push(fields);
        fields = [];
        if (rows.length > maxCards)
          throw new Error(
            "Divida a importação em arquivos de até 1.000 cartões.",
          );
      }
    } else if (closed) throw invalid();
    else if (ch === '"' && !value) quoted = true;
    else value += ch;
  }
  if (quoted || !rows.length) throw invalid();
  return rows;
}

export function parseAnki(source: string, fallback: string): TextCard[] {
  if (
    new TextEncoder().encode(source).length > maxAnkiBytes ||
    source.includes("\0")
  )
    throw new Error("Use um arquivo de texto UTF-8 de até 1 MB.");
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const headers = new Map<string, string>();
  let start = 0;
  while (text[start] === "#") {
    const end = text.indexOf("\n", start);
    if (end < 0) throw invalid();
    const match = /^#([^:]+):(.*)$/.exec(text.slice(start, end));
    if (match) headers.set(match[1].trim().toLowerCase(), match[2].trim());
    start = end + 1;
  }
  if (/^(true|1)$/i.test(headers.get("html") || ""))
    throw new Error("Exporte do Anki com a opção de HTML e mídia desmarcada.");
  const separators = new Map([
    ["tab", "\t"],
    ["comma", ","],
    ["semicolon", ";"],
    ["pipe", "|"],
  ]);
  const sep = separators.get((headers.get("separator") || "tab").toLowerCase());
  if (!sep) throw invalid();
  const metadata = new Set<number>();
  for (const key of [
    "deck column",
    "tags column",
    "notetype column",
    "guid column",
  ]) {
    if (headers.has(key)) {
      const col = Number(headers.get(key));
      if (!Number.isInteger(col) || col < 1 || metadata.has(col - 1))
        throw invalid();
      metadata.add(col - 1);
    }
  }
  const deckIndex = Number(headers.get("deck column") || 0) - 1;
  return records(text.slice(start), sep).map((fields, i) => {
    const [front, back] = fields
      .filter((_, index) => !metadata.has(index))
      .map((x) => x.trim());
    const deck = fields[deckIndex]?.trim() || fallback.trim();
    if (
      !front ||
      !back ||
      !deck ||
      front.length > 8000 ||
      back.length > 8000 ||
      deck.length > 150 ||
      [...metadata].some((col) => col >= fields.length)
    )
      throw new Error(
        "Confira frente, verso e baralho no cartão " + (i + 1) + ".",
      );
    return { front, back, deck };
  });
}

export function newCards<T extends TextCard>(cards: T[], existing: TextCard[]) {
  const key = (c: TextCard) =>
    JSON.stringify([c.front.trim(), c.back.trim(), c.deck?.trim() || "Vestly"]);
  const seen = new Set(existing.map(key));
  return cards.filter((c) => {
    const id = key(c);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function exportAnki(cards: TextCard[]) {
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
  return (
    [
      "#separator:tab",
      "#html:false",
      "#deck column:3",
      ...cards.map((c) =>
        [c.front, c.back, c.deck || "Vestly"].map(quote).join("\t"),
      ),
    ].join("\n") + "\n"
  );
}
