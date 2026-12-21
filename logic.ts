export const dateKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function shift(day: string, n: number) {
  let d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export function score(a: any[]) {
  let total = 0,
    correct = 0,
    min = 0;
  for (let r of a) {
    if (
      numeric(r.total) &&
      numeric(r.hit) &&
      Number.isSafeInteger(+r.total) &&
      Number.isSafeInteger(+r.hit) &&
      +r.total > 0 &&
      +r.hit >= 0 &&
      +r.hit <= +r.total
    ) {
      total += +r.total;
      correct += +r.hit;
    }
    if (numeric(r.min) && +r.min > 0) min += +r.min;
  }
  return {
    total,
    correct,
    min,
    rate: total ? (100 * correct) / total : null,
  };
}
export function interval(previous: number, grade: number) {
  return grade === 0
    ? 1
    : grade === 1
      ? Math.max(1, Math.round(previous * 1.2))
      : Math.max(
          grade === 2 ? 3 : 5,
          Math.round(previous * (grade === 2 ? 2 : 3)),
        );
}
function numeric(x: unknown) {
  return (
    (typeof x === "number" ||
      (typeof x === "string" && /^\d+(\.\d+)?$/.test(x.trim()))) &&
    Number.isFinite(Number(x))
  );
}
export const norm = (x: unknown) =>
  String(x ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");
export const percent = (x: number | null) =>
  x == null
    ? "—"
    : x.toLocaleString("pt-BR", {
        maximumFractionDigits: 3,
        roundingMode: "trunc",
      } as Intl.NumberFormatOptions) + "%";
export const bands = [90, 75, 60, 40, 0],
  volumes = [50, 30, 10, 1, 0];
export function level(s: ReturnType<typeof score>) {
  const i = s.total < 10 ? 5 : bands.findIndex((v) => s.rate! >= v);
  return {
    color: ["#169867", "#3979cf", "#9561ce", "#c29a1d", "#e48335", "#8995a7"][
      i
    ],
    label: [
      "Excelente desempenho",
      "Consolidando",
      "Em evolução",
      "Precisa de reforço",
      "Prioridade de estudo",
      "",
    ][i],
    volume: [
      "Avaliação mais consistente",
      "Avaliação intermediária",
      "Avaliação inicial",
      "Coletando dados",
      "Ainda não avaliado",
    ][volumes.findIndex((v) => s.total >= v)],
  };
}
export function dates(
  mode: string,
  today: string,
  start: string,
  end: string,
  first: string,
) {
  const m = today.slice(0, 8) + "01",
    last = shift(m, -1),
    prev = last.slice(0, 8) + "01";
  if (mode === "Este mês")
    return [
      m,
      today,
      prev,
      [prev.slice(0, 8) + today.slice(-2), last].sort()[0],
    ];
  if (mode === "Mês anterior")
    return [prev, last, shift(prev, -1).slice(0, 8) + "01", shift(prev, -1)];
  if (mode === "Todo o período") return [first, today, "", ""];
  if (+mode) {
    start = shift(today, 1 - Number(mode));
    end = today;
  }
  if (!start || !end || start > end) return [];
  return [
    start,
    end,
    shift(start, (Date.parse(start) - Date.parse(end)) / 86400000 - 1),
    shift(start, -1),
  ];
}
type Row = {
  t: number;
  id: string;
  sub?: string;
  topic?: string;
  date: string;
  kind?: number;
  min?: number;
  hit?: number;
  total?: number;
};
export function groups(
  rows: Row[],
  subjects: Record<string, string>,
  range: string[],
) {
  const map = new Map<string, { sub: string; topic: string; items: Row[] }>();
  function add(sub: string, topic: string, r?: Row) {
    const key = JSON.stringify([norm(sub), norm(topic)]);
    if (!map.has(key))
      map.set(key, { sub: sub.trim(), topic: topic.trim(), items: [] });
    if (r) map.get(key)!.items.push(r);
  }
  for (const r of rows)
    if (typeof r.sub === "string" && r.sub && [1, 2, 5, 6, 7, 16].includes(r.t))
      add(r.sub, typeof r.topic === "string" ? r.topic : "", r);
  for (const [s, v] of Object.entries(subjects))
    for (const x of v.split(",")) if (x) add(s, x);
  const [a, b, c, d] = range;
  return [...map.values()].map((g) => {
    const list = g.items.filter((r) => r.t === 2),
      current = g.items.filter((r) => r.date >= a && r.date <= b);
    const now = score(current.filter((r) => r.t === 2)),
      before = score(list.filter((r) => r.date >= c && r.date <= d));
    return {
      ...g,
      ...now,
      current,
      before,
      delta:
        now.total >= 10 && before.total >= 10 ? now.rate! - before.rate! : null,
      ...level(now),
    };
  });
}
export function collision(rows: any[], r: any) {
  const start = (x: any) => Date.parse(x.date + "T" + x.start + "Z") / 60000;
  return rows.some(
    (x) =>
      x.t === 1 &&
      !x.archived &&
      x.id !== r.id &&
      start(x) < start(r) + Number(r.min) &&
      start(r) < start(x) + Number(x.min),
  );
}
export function splitTime(spans: number[][]) {
  const totals: Record<string, number> = {};
  for (let [a, b] of spans)
    while (a < b) {
      const date = new Date(a),
        day = dateKey(date),
        next = Math.min(b, date.setHours(24, 0, 0, 0));
      totals[day] = (totals[day] || 0) + (next - a) / 60000;
      a = next;
    }
  return Object.entries(totals).map(([date, min]) => ({ date, min }));
}
export function byDay(rows: any[]) {
  return rows.flatMap((r) =>
    r.t === 2 && Array.isArray(r.parts) && r.parts.length
      ? [
          { ...r, min: 0 },
          ...r.parts.map((part: any) => ({
            t: 2,
            id: r.id,
            sub: r.sub,
            topic: r.topic,
            date: part.date,
            min: part.min,
          })),
        ]
      : [r],
  );
}
export function reconcile(rows: any[], r: any, due: string) {
  const mistakes = Math.max(0, score([r]).total - score([r]).correct);
  const details = (r.details || []).slice(0, mistakes);
  const next = rows.filter((x) => x.id !== r.id && x.general !== r.id);
  if (mistakes > details.length) {
    const old = rows.find((x) => x.general === r.id);
    next.push({
      id: "general-" + r.id,
      date: due,
      index: 0,
      ...old,
      t: 6,
      sub: r.sub,
      topic: r.topic,
      general: r.id,
      remaining: mistakes - details.length,
    });
  }
  for (const detail of details) {
    const source = r.question || detail.id;
    for (const t of [5, 6]) {
      const id = t === 5 ? "card-" + source : "review-" + detail.id;
      const old = next.find((x) => x.id === id);
      if (!old)
        next.push({
          id,
          t,
          source,
          attempt: r.id,
          date: due,
          index: 0,
          sub: r.sub,
          topic: r.topic,
          front: detail.front,
          back: detail.back,
          deck: "Praticar",
        });
      else if (!old.back && detail.back) old.back = detail.back;
    }
  }
  return [r, ...next];
}
export const minute = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export const hm = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export type Routine = {
  wake: string;
  sleep: string;
  cap: number;
  margin: number;
  pause: number;
  locks: { days: string; start: string; end: string; name: string }[];
};
export function windows(date: string, p: Routine, plan: any[]) {
  const start = minute(p.wake),
    end = minute(p.sleep);
  let gaps = [[start, end]];
  function cut(a: number, b: number) {
    gaps = gaps.flatMap(([l, h]) =>
      a >= h || b <= l
        ? [[l, h]]
        : [
            [l, Math.min(a, h)],
            [Math.max(l, b), h],
          ].filter(([x, y]) => x < y),
    );
  }
  for (const offset of [-1, 0, 1]) {
    const d = new Date(date + "T12:00");
    d.setDate(d.getDate() + offset);
    for (const x of p.locks)
      if (x.days.includes(String(d.getDay()))) {
        const a = minute(x.start),
          b = minute(x.end);
        cut(
          offset * 1440 + a - p.margin,
          offset * 1440 + b + (b <= a ? 1440 : 0) + p.margin,
        );
      }
    for (const x of plan)
      if (!x.archived && x.date === dateKey(d)) {
        const n = offset * 1440 + minute(x.start);
        cut(n - p.pause, n + Number(x.min) + p.pause);
      }
  }
  const left =
    p.cap -
    plan
      .filter((x) => x.date === date && !x.archived)
      .reduce((n, x) => n + Number(x.min), 0);
  return gaps
    .map(([a, b]) => ({ a, b, capacity: Math.min(b - a, left) }))
    .filter((x) => x.capacity > 0);
}
export function fits(r: any, p: Routine, plan: any[]) {
  const n = minute(r.start);
  return windows(
    r.date,
    p,
    plan.filter((x) => x.id !== r.id),
  ).some((x) => n >= x.a && n + Number(r.min) <= x.b && +r.min <= x.capacity);
}
export function validBackup(d: any) {
  const plain = (x: any) => x && typeof x === "object" && !Array.isArray(x);
  const flat = (x: any) =>
    plain(x) &&
    Object.values(x).every(
      (v) => v == null || ["string", "number", "boolean"].includes(typeof v),
    );
  const day = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && shift(s, 0) === s;
  const hour = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const ids = new Set();
  if (
    d?.dismissed &&
    (!Array.isArray(d.dismissed) ||
      d.dismissed.some((x: any) => typeof x !== "string"))
  )
    return false;
  if (
    !d?.p?.ready ||
    !flat(d.p) ||
    !Array.isArray(d.extra) ||
    d.extra.some((s: any) => typeof s !== "string") ||
    !Array.isArray(d.rows)
  )
    return false;
  if (d.summaries && (!Array.isArray(d.summaries) || !d.summaries.every(hour)))
    return false;
  if (d.routine) {
    const { wake, sleep, locks, margin, cap, pause, size, topics, exam } =
      d.routine;
    if (
      !hour(wake) ||
      !hour(sleep) ||
      typeof topics !== "string" ||
      (exam && !day(exam)) ||
      ![margin, cap, pause, size].every(
        (n) => Number.isInteger(n) && n >= 0 && n <= 1440,
      ) ||
      !Array.isArray(locks) ||
      !locks.every(
        (x: any) =>
          flat(x) && hour(x.start) && hour(x.end) && typeof x.days === "string",
      )
    )
      return false;
  }
  if (
    d.undo &&
    (!plain(d.undo) ||
      !validBackup({
        p: d.p,
        extra: d.extra,
        rows: d.undo.rows,
        routine: d.undo.previous,
      }))
  )
    return false;
  return d.rows.every((r: any) => {
    if (
      !plain(r) ||
      typeof r.id !== "string" ||
      !r.id ||
      ids.has(r.id) ||
      !Number.isInteger(r.t)
    )
      return false;
    ids.add(r.id);
    const { parts, details, ...rest } = r;
    if (
      !flat(rest) ||
      (r.image && !/^data:image\/(webp|png|jpeg);base64,/.test(r.image))
    )
      return false;
    if (r.t === 1 && (!day(r.date) || !hour(r.start) || !numeric(r.min)))
      return false;
    if (
      r.t === 2 &&
      (!day(r.date) ||
        (r.min && !numeric(r.min)) ||
        (+r.total !== 0 && r.total != null && !score([r]).total) ||
        (!+r.total && +r.hit))
    )
      return false;
    if (
      parts &&
      (!Array.isArray(parts) ||
        !parts.every(
          (x) => flat(x) && day(x.date) && numeric(x.min) && +x.min >= 0,
        ) ||
        Math.abs(score(parts).min - Number(r.min)) > 0.00001)
    )
      return false;
    if (
      details &&
      (!Array.isArray(details) ||
        !details.every(
          (x) =>
            flat(x) &&
            typeof x.front === "string" &&
            typeof x.back === "string",
        ))
    )
      return false;
    return true;
  });
}
export function undoPlan(data: any) {
  const undo = data.undo;
  if (!undo) return data;
  const keep = data.rows.filter(
    (x: any) => x.t !== 1 || x.planVersion !== data.planVersion || x.done,
  );
  const restored = undo.rows.filter(
    (r: any) => r.t === 1 && !keep.some((x: any) => x.id === r.id),
  );
  if (restored.some((x: any) => collision(keep, x)))
    throw Error("O horário foi ocupado depois do ajuste.");
  return {
    ...data,
    rows: [...restored, ...keep],
    routine: undo.previous,
    undo: null,
    planVersion: crypto.randomUUID(),
  };
}
// A fila não depende da disponibilidade. Só criamos blocos quando há consentimento.
export function fitReviews(
  previous: any[],
  rows: any[],
  config: Routine & { auto?: string; size: number; exam?: string },
  now: Date,
) {
  if (!config?.auto) return rows;
  const known = new Map(previous.map((x) => [x.id, x.date]));
  const blocks = rows.filter((x) => x.t === 1 && !x.archived);
  const added: any[] = [];
  for (const r of rows) {
    if (r.t !== 6 || known.get(r.id) === r.date || !r.topic) continue;
    const date = r.date < dateKey(now) ? dateKey(now) : r.date;
    if (config.exam && date > config.exam) continue;
    if (
      blocks.some(
        (x) =>
          !x.done &&
          x.reinforce &&
          x.date === date &&
          norm(x.sub) === norm(r.sub) &&
          norm(x.topic) === norm(r.topic),
      )
    )
      continue;
    const earliest =
      date === dateKey(now) ? now.getHours() * 60 + now.getMinutes() + 1 : 0;
    const slot = windows(date, config, blocks).find(
      (x) =>
        x.capacity >= config.size &&
        x.b - Math.max(x.a, earliest) >= config.size,
    );
    if (!slot) continue;
    const item = {
      t: 1,
      id: crypto.randomUUID(),
      sub: r.sub,
      topic: r.topic,
      date,
      start: hm(Math.max(earliest, slot.a)),
      min: config.size,
      reinforce: true,
      reviewId: r.id,
    };
    added.push(item);
    blocks.push(item);
  }
  return added.length ? [...added, ...rows] : rows;
}
