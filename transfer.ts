export type Pair = { front: string; back: string; deck: string };
function readRows(raw: string, sep: string) {
  const result: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i <= raw.length; i++) {
    const ch = raw[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (raw[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !field) quoted = true;
    else if (ch === sep || ch === "\n") {
      row.push(field.trim());
      field = "";
      if (ch === "\n") {
        if (row.some(Boolean)) result.push(row);
        row = [];
      }
    } else field += ch;
  }
  if (quoted) throw Error("Há aspas sem fechamento no arquivo.");
  return result;
}
export function parseDeck(source: string, fallback: string, existing: Pair[]) {
  let raw = source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/^\n+/, "");
  const headers = new Map<string, string>();
  raw = raw.replace(
    /^(?:#(?:separator|deck|columns|html|tags|notetype|guid)(?: column)?:[^\n]*\n)+/i,
    (block) => {
      for (const line of block.trimEnd().split("\n")) {
        const i = line.indexOf(":");
        if (i > 0)
          headers.set(
            line.slice(1, i).trim().toLowerCase(),
            line.slice(i + 1).trim(),
          );
      }
      return "";
    },
  );
  const separators: Record<string, string> = {
    comma: ",",
    semicolon: ";",
    tab: "\t",
    pipe: "|",
    space: " ",
    colon: ":",
  };
  const spec = headers.get("separator")?.toLowerCase();
  const first = raw.split("\n", 1)[0].replace(/"(?:[^"]|"")*"/g, "");
  const sep = spec
    ? separators[spec] || spec
    : first.includes("\t")
      ? "\t"
      : first.includes(";")
        ? ";"
        : ",";
  const rows = readRows(raw, sep);
  let deck = Number(headers.get("deck column") || 0) - 1;
  const special = ["guid", "notetype", "tags", "deck"].map(
    (x) => Number(headers.get(x + " column") || 0) - 1,
  );
  let [a, b] = [0, 1, 2, 3, 4, 5].filter((i) => !special.includes(i));
  const names = rows[0]?.map((x) => x.toLowerCase()) || [];
  const find = (re: RegExp) => names.findIndex((n) => re.test(n));
  const f = find(/^(front|frente|pergunta|question|term)$/),
    g = find(/^(back|verso|resposta|answer|definition)$/);
  if (
    !headers.has("columns") &&
    !headers.has("separator") &&
    f >= 0 &&
    g >= 0
  ) {
    rows.shift();
    a = f;
    b = g;
    deck = find(/^(deck|baralho)$/);
  }
  const seen = new Set(
    existing.map((x) => JSON.stringify([x.deck, x.front, x.back])),
  );
  const cards: Pair[] = [];
  let invalid = 0,
    duplicate = 0;
  function clean(s = "") {
    if (headers.get("html") !== "true") return s.trim();
    const el = document.createElement("textarea");
    el.innerHTML = s
      .replace(/<br\s*\/?>|<\/div>|<\/p>/gi, "\n")
      .replace(/<[^>]*>/g, "");
    return el.value.trim();
  }
  for (const row of rows) {
    const front = clean(row[a]),
      back = clean(row[b]),
      name = row[deck] || headers.get("deck") || fallback.trim() || "Geral";
    if (!front || !back) {
      invalid++;
      continue;
    }
    const k = JSON.stringify([name, front, back]);
    if (seen.has(k)) {
      duplicate++;
      continue;
    }
    seen.add(k);
    cards.push({ front, back, deck: name });
  }
  return { cards, invalid, duplicate };
}
export function deckText(cards: Pair[]) {
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
  return [
    "#separator:tab",
    "#html:false",
    "#deck column:3",
    "#columns:Front\tBack\tDeck",
    ...cards.map((r) =>
      [r.front, r.back, r.deck || "Geral"].map(quote).join("\t"),
    ),
  ].join("\n");
}
