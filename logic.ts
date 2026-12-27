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
// Uma avaliação pode ter atualizado também o cartão vinculado à revisão.
export const gradedCard = (log: any) =>
  log.kind === 5 ? log.ref : log.cardRef;

// Os registros de avaliação ficam do mais recente para o mais antigo.
// Duas avaliações difíceis seguidas reduzem o próximo avanço só desse item.
export function nextReview(
  r: any,
  grade: number,
  intervals: number[],
  rows: any[],
) {
  const last = rows
    .filter(
      (x) =>
        x.t === 16 &&
        (r.t === 5 ? gradedCard(x) === r.id : x.kind === r.t && x.ref === r.id),
    )
    .slice(0, 2);
  const struggling = last.length === 2 && last.every((x) => x.grade < 2);
  const steps = grade === 1 ? -1 : (grade === 3 ? 2 : 1) - Number(struggling);
  const current = Math.min(
    intervals.length - 1,
    Math.max(0, Number(r.index) || 0),
  );
  const index =
    grade === 0
      ? 0
      : Math.max(0, Math.min(intervals.length - 1, current + steps));
  const gap =
    r.t === 5
      ? interval(
          Number(r.gap) || 0,
          struggling ? Math.max(0, grade - 1) : grade,
        )
      : grade === 0
        ? 1
        : intervals[index];
  return { index, gap: Math.min(3650, Math.max(1, gap || 1)) };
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
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");
export function topicsFor(
  sub: string,
  subjects: Record<string, string>,
  rows: any[],
) {
  const names = new Map<string, string>();
  const standard = Object.entries(subjects).find(
    ([s]) => norm(s) === norm(sub),
  );
  for (const t of [
    ...(standard?.[1] || "").split(","),
    ...rows
      .filter((x) => !x.archived && norm(x.sub) === norm(sub))
      .map((x) => x.topic),
  ]) {
    if (typeof t === "string" && norm(t) && !names.has(norm(t)))
      names.set(norm(t), t.trim());
  }
  return [...names.values()];
}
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
// Um erro detalhado mantém sua origem mesmo se a matéria do estudo for corrigida.
function unlinkErrors(rows: any[], r: any, retained: Set<string>) {
  const dropped = new Set<string>();
  const next = rows.flatMap((x) => {
    if (x.id === r.id) return [];
    if (x.general === r.id) {
      if (retained.has(x.id)) return [x];
      dropped.add(x.id);
      return [];
    }
    if (x.attempt !== r.id || ![5, 6].includes(x.t) || retained.has(x.source))
      return [x];
    // A mesma questão pode ter outras tentativas incorretas.
    const prior =
      r.question &&
      rows.find(
        (a) =>
          a.t === 2 &&
          a.id !== r.id &&
          a.question === r.question &&
          +a.hit < +a.total,
      );
    if (prior)
      return [{ ...x, attempt: prior.id, sub: prior.sub, topic: prior.topic }];
    const original = r.details?.find(
      (d: any) => (r.question || d.id) === x.source,
    );
    const edited =
      x.fav ||
      x.image ||
      x.note ||
      x.deck !== "Praticar" ||
      x.front !== original?.front ||
      x.back !== original?.back ||
      rows.some((a) => a.t === 16 && (a.ref === x.id || a.cardRef === x.id));
    // Preserva anotações e progresso pessoal como material independente.
    if (edited) {
      const { attempt, source, ...personal } = x;
      return [personal];
    }
    dropped.add(x.id);
    return [];
  });
  return next.flatMap((x) => {
    if (x.t !== 1 || x.done || !dropped.has(x.reviewId)) return [x];
    if (x.autoReview) return [];
    const { reviewId, ...block } = x;
    return [block];
  });
}
export function removeRecord(rows: any[], r: any) {
  if (r.t === 2) return unlinkErrors(rows, r, new Set());
  return rows.flatMap((x) => {
    if (x.id === r.id) return [];
    if (x.t === 1 && x.reviewId === r.id && !x.done) {
      if (x.autoReview) return [];
      const { reviewId, ...block } = x;
      return [block];
    }
    return [x];
  });
}
export function reconcile(rows: any[], r: any, due: string) {
  const { total, correct } = score([r]);
  const mistakes = total - correct;
  const details = (r.details || [])
    .slice(0, mistakes)
    .map((d: any) => (d.id ? d : { ...d, id: crypto.randomUUID() }));
  const oldStudy = rows.find((x) => x.id === r.id);
  const retained = new Set<string>(details.map((d: any) => r.question || d.id));
  const generalId = "general-" + r.id;
  if (mistakes > details.length) retained.add(generalId);
  const next = unlinkErrors(rows, oldStudy || r, retained);
  const link = { sub: r.sub, topic: r.topic };
  if (mistakes > details.length) {
    const i = next.findIndex((x) => x.general === r.id);
    const review = {
      id: generalId,
      date: due,
      index: 0,
      ...next[i],
      t: 6,
      ...link,
      general: r.id,
      remaining: mistakes - details.length,
    };
    if (i < 0) next.push(review);
    else next[i] = review;
  }
  for (const detail of details) {
    const source = r.question || detail.id;
    for (const t of [5, 6]) {
      const prefix = t === 5 ? "card-" : "review-";
      const i = next.findIndex((x) => x.t === t && x.source === source);
      if (i < 0) {
        next.push({
          id: next.some((x) => x.id === prefix + source)
            ? crypto.randomUUID()
            : prefix + source,
          t,
          source,
          attempt: r.id,
          date: due,
          index: 0,
          ...link,
          front: detail.front,
          back: detail.back,
          deck: "Praticar",
        });
      } else {
        const old = next[i];
        // Uma retificação antiga não deve substituir uma tentativa posterior.
        if (oldStudy && old.attempt !== r.id) continue;
        next[i] = {
          ...old,
          ...link,
          attempt: r.id,
          back: old.back || detail.back,
          ...(old.attempt !== r.id && { date: due, index: 0, gap: 0 }),
        };
      }
    }
  }
  const linked = new Set(
    next
      .filter((x) => x.t === 6 && (x.general === r.id || x.attempt === r.id))
      .map((x) => x.id),
  );
  return [
    r.details ? { ...r, details } : r,
    ...next.map((x) =>
      x.t === 1 &&
      !x.done &&
      linked.has(x.reviewId) &&
      (x.sub !== r.sub || x.topic !== r.topic)
        ? { ...x, ...link }
        : x,
    ),
  ];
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
    restDay: undo.restDay,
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
  const changes = rows
    .filter((r) => r.t === 6 && r.topic && r.date && known.get(r.id) !== r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!changes.length) return rows;
  const today = dateKey(now);
  const due = new Map(changes.map((r) => [r.id, r.date]));
  const kept = rows.filter(
    (x) =>
      !(
        x.t === 1 &&
        !x.done &&
        !x.archived &&
        x.autoReview &&
        due.has(x.reviewId) &&
        x.date !== due.get(x.reviewId)
      ),
  );
  const blocks = kept.filter((x) => x.t === 1 && !x.archived);
  const added: any[] = [];
  for (const r of changes) {
    const date = r.date < today ? today : r.date;
    if ((config.exam && date > config.exam) || hasReview(blocks, r)) continue;
    const time = findTime(config, blocks, date, date, config.size, now);
    if (!time) continue;
    const item = { ...reviewBlock(r, config.size), ...time };
    added.push(item);
    blocks.push(item);
  }
  return added.length || kept.length !== rows.length
    ? [...added, ...kept]
    : rows;
}

type PlanConfig = Routine & {
  size: number;
  exam?: string;
  auto?: string;
  topics: string;
};
export type PlanMode =
  "Novo" | "Trocar" | "Leve" | "Hoje" | "Semana" | "Descanso" | "Atrasados";
function readTopics({ topics, size }: PlanConfig, subs: string[]) {
  return topics.split("\n").flatMap((line, i) => {
    if (!line.trim()) return [];
    const [name, topic, minutes, extra] = line.split("|").map((s) => s.trim());
    const sub = subs.find((s) => norm(s) === norm(name));
    if (!sub) throw Error(`Linha ${i + 1} · Escolha uma matéria cadastrada.`);
    if (!topic || extra != null)
      throw Error(`Linha ${i + 1} · Use Matéria | Assunto | Minutos.`);
    if (minutes && (!/^\d+$/.test(minutes) || +minutes < 1 || +minutes > 1440))
      throw Error(`Linha ${i + 1} · Informe entre 1 e 1440 minutos.`);
    return [
      {
        t: 1,
        id: crypto.randomUUID(),
        sub,
        topic,
        min: minutes ? +minutes : size,
      },
    ];
  });
}

function findTime(
  config: Routine,
  plan: any[],
  start: string,
  end: string,
  min: number,
  now: Date,
) {
  if (
    min > config.cap ||
    min <= 0 ||
    min > minute(config.sleep) - minute(config.wake)
  )
    return;
  const today = dateKey(now);
  for (let d = start; d <= end; d = shift(d, 1)) {
    const earliest =
      d === today ? now.getHours() * 60 + now.getMinutes() + 1 : 0;
    const slot = windows(d, config, plan).find(
      (x) => x.capacity >= min && x.b - Math.max(x.a, earliest) >= min,
    );
    if (slot) return { date: d, start: hm(Math.max(slot.a, earliest)) };
  }
}

function hasReview(plan: any[], review: any) {
  return plan.some(
    (x) =>
      !x.done &&
      x.reinforce &&
      norm(x.sub) === norm(review.sub) &&
      norm(x.topic) === norm(review.topic),
  );
}
function reviewBlock(r: any, size: number) {
  return {
    t: 1,
    id: crypto.randomUUID(),
    sub: r.sub,
    topic: r.topic,
    min: size,
    reinforce: true,
    reviewId: r.id,
    autoReview: true,
  };
}

// O bloco original só sai quando todos os seus minutos couberem na proposta.
export function planChanges(
  rows: any[],
  config: PlanConfig,
  mode: PlanMode,
  subs: string[],
  now: Date,
) {
  const today = dateKey(now),
    tomorrow = shift(today, 1);
  const creating = mode === "Novo" || mode === "Trocar";
  const end = config.exam || shift(today, creating ? 6 : 13);
  if (end < today || end > shift(today, 1095))
    throw Error("Atualize a data da prova na rotina.");
  const active = rows.filter((x) => x.t === 1 && !x.archived);
  const priority = (x: any) =>
    x.priority === "Alta" ? 0 : x.priority === "Baixa" ? 2 : 1;
  const candidates = active
    .filter((x) => {
      if (x.done || mode === "Novo") return false;
      if (mode === "Atrasados") return x.date < today;
      if (mode === "Trocar") return x.date >= today && !x.reinforce;
      if (mode === "Semana")
        return (
          x.date >= today && x.date <= shift(today, 6) && x.priority !== "Alta"
        );
      return x.date === today;
    })
    .sort(
      (a, b) =>
        priority(a) - priority(b) ||
        a.date.localeCompare(b.date) ||
        a.start.localeCompare(b.start),
    );
  const moves: any[] = [],
    added: any[] = [],
    out: any[] = [];
  let plan = active;
  if (creating) {
    const tasks = readTopics(config, subs);
    if (mode === "Trocar" && !tasks.length)
      throw Error("Informe ao menos um assunto para substituir o cronograma.");
    moves.push(...candidates);
    plan = active.filter((x) => !moves.includes(x));
    const queue: any[] = [];
    if (config.auto) {
      const reviews = rows
        .filter((r) => r.t === 6 && r.topic && r.date <= end)
        .sort((a, b) => a.date.localeCompare(b.date));
      for (const r of reviews) {
        if (!hasReview(plan, r) && !hasReview(queue, r))
          queue.push({ ...reviewBlock(r, config.size), after: r.date });
      }
    }
    for (const item of [...queue, ...tasks]) {
      const time = findTime(
        config,
        [...plan, ...added],
        item.after > today ? item.after : today,
        end,
        item.min,
        now,
      );
      if (time) added.push({ ...item, ...time });
      else out.push(item);
    }
  } else {
    let lightAvailable = mode === "Leve";
    for (const item of candidates) {
      const other = plan.filter((x) => x.id !== item.id);
      const lightMin = Math.min(+item.min, 10);
      const light =
        lightAvailable && findTime(config, other, today, today, lightMin, now);
      const remaining = Number(item.min) - (light ? lightMin : 0);
      const start =
        mode === "Semana"
          ? shift(today, 7)
          : mode === "Descanso" || mode === "Leve"
            ? tomorrow
            : today;
      const time =
        remaining > 0 && findTime(config, other, start, end, remaining, now);
      if (remaining > 0 && !time) {
        out.push(item);
        continue;
      }
      const parts = [];
      if (light) {
        lightAvailable = false;
        parts.push({ ...item, ...light, min: lightMin });
      }
      if (time)
        parts.push({
          ...item,
          ...time,
          min: remaining,
          id: light ? crypto.randomUUID() : item.id,
        });
      if (
        parts.length === 1 &&
        parts[0].date === item.date &&
        parts[0].start === item.start
      )
        continue;
      moves.push(item);
      added.push(...parts);
      plan = [...other, ...parts];
    }
  }
  return { moves, added, out, config, mode, source: rows };
}
