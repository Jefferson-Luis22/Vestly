import {
  byDay,
  dateKey,
  groups,
  nextReview,
  norm,
  score,
  shift,
  windows,
} from "./logic.ts";

type Row = Record<string, any>;
export type Task = {
  key: string;
  row: Row;
  linked: Row[];
  question?: Row;
  difficulty?: Row;
  minutes: number;
  reason: string;
  rank: number;
  block?: Row;
};
const topic = (r: Row) => JSON.stringify([norm(r.sub), norm(r.topic)]);
const identity = (r: Row) => (r.source ? "source:" + r.source : "item:" + r.id);
const distance = (a: string, b: string) =>
  Math.floor((Date.parse(a) - Date.parse(b)) / 86400000);

// A fila é derivada. Somente preferências diárias e resultados confirmados são salvos.
export function daily(data: any, now: Date) {
  const rows: Row[] = data.rows,
    p = data.p,
    today = dateKey(now),
    tomorrow = shift(today, 1);
  const preferences = data.daily?.date === today ? data.daily : { date: today };
  const skipped = new Set<string>(preferences.skipped || []);
  const plan = rows.filter((x) => x.t === 1 && !x.archived);
  const todayPlan = plan.filter((x) => x.date === today);
  const scheduled = new Map(
    todayPlan.filter((x) => x.reviewId && !x.done).map((x) => [x.reviewId, x]),
  );
  const pending = plan.filter((x) => !x.done && x.date <= today);
  const exams = rows
    .filter((x) => x.t === 14)
    .concat(p.day ? [{ title: p.exam || "Prova", date: p.day }] : [])
    .filter((x) => x.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const soon = exams[0] && distance(exams[0].date, today) <= 7;
  const active = byDay(rows.filter((x) => x.t === 2));
  const stats = score(active.filter((x) => x.date === today));
  const logs = rows.filter((x) => x.t === 16 && x.date === today);
  const completed = new Set(logs.map((x) => x.dailyKey || "item:" + x.ref));
  const recent = groups(active, {}, [shift(today, -29), today, "", ""]);
  const results = new Map(recent.map((x) => [topic(x), x]));
  const difficulties = new Map(
    rows
      .filter(
        (x) =>
          x.t === 8 && x.status !== "Superada" && (!x.date || x.date <= today),
      )
      .map((x) => [topic(x), x]),
  );
  const questions = new Map(
    rows.filter((x) => x.t === 17 && x.front && x.back).map((x) => [x.id, x]),
  );
  const latest = new Map<string, Row>();
  for (const x of rows)
    if (
      x.t === 2 &&
      x.question &&
      x.date <= today &&
      (!latest.has(x.question) || latest.get(x.question)!.date < x.date)
    )
      latest.set(x.question, x);
  const covered = new Set<string>(),
    tracked = new Set<string>();
  const batches = new Map<string, Row[]>();
  for (const x of rows) {
    if (
      x.archived ||
      ![5, 6].includes(x.t) ||
      (x.t === 5 && !(x.front && x.back))
    )
      continue;
    covered.add(topic(x));
    const key = identity(x);
    tracked.add(key);
    if (!x.date || x.date > today) continue;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(x);
  }
  // Dados legados podem conter tentativas sem revisão gerada.
  for (const [id, x] of latest) {
    const key = "source:" + id;
    if (+x.hit < +x.total && questions.has(id) && !tracked.has(key)) {
      batches.set(key, [
        { ...questions.get(id), source: id, date: today, t: 6, derived: true },
      ]);
      covered.add(topic(x));
    }
  }
  for (const [k, x] of [...difficulties, ...results] as [string, Row][]) {
    if (
      covered.has(k) ||
      !x.sub ||
      (!difficulties.has(k) && (!x.total || x.correct === x.total))
    )
      continue;
    covered.add(k);
    batches.set("topic:" + k, [
      { t: 6, sub: x.sub, topic: x.topic || "", date: today, derived: true },
    ]);
  }
  const candidates: Task[] = [];
  for (const [key, linked] of batches) {
    if (
      skipped.has(key) ||
      completed.has(key) ||
      linked.some((x) => completed.has("item:" + x.id))
    )
      continue;
    const row = linked.find((x) => x.t === 6) || linked[0];
    const difficulty = difficulties.get(topic(row)),
      result = results.get(topic(row));
    const question = questions.get(row.source);
    const block = linked.map((x) => scheduled.get(x.id)).find(Boolean);
    const overdue = Math.max(...linked.map((x) => distance(today, x.date)));
    const errors = result ? result.total - result.correct : 0;
    const difficult = linked.some((x) => x.last != null && x.last < 2);
    const reason: string[] = [];
    if (block) reason.push("No cronograma das " + block.start);
    if (overdue)
      reason.push(
        "Revisão pendente há " + overdue + (overdue === 1 ? " dia" : " dias"),
      );
    else if (!row.derived) reason.push("Revisão de hoje");
    if (errors)
      reason.push(
        errors +
          (errors === 1 ? " erro em " : " erros em ") +
          result!.total +
          (result!.total === 1 ? " questão" : " questões") +
          " em 30 dias",
      );
    if (difficulty) reason.push("Dificuldade em aberto");
    if (difficult) reason.push("Última avaliação difícil");
    if (question && row.derived) reason.push("Última tentativa com erro");
    if (soon) reason.push(exams[0].title + " em até 7 dias");
    const weak = result?.rate != null && result.rate < 60;
    const rank =
      (block ? 120 : 0) +
      (overdue ? 50 + Math.min(overdue, 30) : 0) +
      (difficult ? 20 : 0) +
      (difficulty ? 18 : 0) +
      (weak ? (soon ? 30 : 20) : 0) +
      Math.min(errors, 10) +
      (question ? 8 : 0) +
      (norm(row.sub) === norm(p.weak) ? 5 : 0);
    candidates.push({
      key,
      linked,
      row,
      question,
      difficulty,
      block,
      rank,
      minutes: question ? 3 : row.t === 5 ? 1 : 3,
      reason: reason.join(" · "),
    });
  }
  candidates.sort((a, b) => b.rank - a.rank || a.key.localeCompare(b.key));
  const done = logs.filter((x) => x.dailyKey);
  const spent = done.reduce((sum, x) => sum + (+x.estimate || 0), 0);
  const planned = todayPlan.reduce((sum, x) => sum + (+x.min || 0), 0);
  const free = data.routine
    ? windows(today, data.routine, plan).reduce(
        (best, x) =>
          Math.max(
            best,
            Math.min(
              x.capacity,
              x.b - Math.max(x.a, now.getHours() * 60 + now.getMinutes()),
            ),
          ),
        0,
      )
    : Infinity;
  const available =
    p.available !== "" && p.available != null ? +p.available * 60 : Infinity;
  const weekly = p.weekly > 0 ? Math.ceil((+p.weekly * 60) / 7) : 15;
  const rest = data.restDay === today || preferences.limit === 0;
  let budget = Math.max(
    0,
    Math.min(
      (preferences.limit ?? Math.min(15, weekly)) - spent,
      available - Math.max(planned, stats.min) - spent,
      free,
    ),
  );
  const queue: Task[] = [];
  if (!rest)
    for (const item of candidates) {
      if (queue.length + done.length >= 8) break;
      if (!item.block && item.minutes > budget) continue;
      if (!item.block) budget -= item.minutes;
      queue.push(item);
    }
  // A prévia reúne o par cartão/revisão e seu horário em uma prioridade.
  const upcoming = new Map<string, Row>();
  const byId = new Map<string, string>();
  for (const x of rows) {
    if (x.archived || x.date !== tomorrow) continue;
    if (x.t === 6 || (x.t === 5 && x.front && x.back)) {
      byId.set(x.id, identity(x));
      upcoming.set(identity(x), x);
    }
  }
  const preview = new Map<string, Row>();
  for (const x of plan) {
    if (x.date !== tomorrow || x.done) continue;
    const key = byId.get(x.reviewId) || "block:" + x.id;
    preview.set(key, x);
    upcoming.delete(key);
  }
  const finished = todayPlan.filter((x) => x.done).length;
  const extraDone = done.filter((x) => !x.blockId).length;
  const total =
    todayPlan.length + extraDone + queue.filter((x) => !x.block).length;
  return {
    today,
    preferences,
    rest,
    queue,
    stats,
    logs,
    done,
    finished,
    complete: finished + extraDone,
    total,
    exams,
    waiting: candidates.length - queue.length,
    pending,
    preview: [...preview.values(), ...upcoming.values()].slice(0, 3),
  };
}

// Uma confirmação gera uma só gravação versionada, inclusive para pares cartão/revisão.
export function finishTask(
  data: any,
  task: Task,
  grade: number,
  today: string,
  answer?: string,
) {
  const rows: Row[] = data.rows;
  if (
    rows.some(
      (x) => x.t === 16 && x.date === today && x.dailyKey === task.key,
    ) ||
    task.linked.some((x) => !x.derived && (!rows.includes(x) || x.date > today))
  )
    return null;
  const intervals = (data.p.spacing || "1,3,7,15,30").split(",").map(Number);
  const q = task.question;
  const hit = q && norm(answer) === norm(q.back);
  if (q && !norm(answer)) return null;
  const rating = q && !hit ? 0 : grade;
  const changes = new Map<string, Row>(),
    added: Row[] = [];
  const targets = task.linked.map((x) =>
    x.derived
      ? {
          t: 6,
          id: crypto.randomUUID(),
          source: x.source,
          sub: x.sub,
          topic: x.topic,
        }
      : x,
  );
  for (const r of targets) {
    const { index, gap } = nextReview(r, rating, intervals, rows);
    const next = { ...r, index, gap, date: shift(today, gap), last: rating };
    if (task.linked.some((x) => x.id === r.id && !x.derived))
      changes.set(r.id, next);
    else added.push(next);
  }
  const first = targets.find((x) => x.t === 6) || targets[0];
  if (task.block) changes.set(task.block.id, { ...task.block, done: true });
  if (task.difficulty)
    changes.set(task.difficulty.id, {
      ...task.difficulty,
      lastReview: today,
      lastGrade: rating,
    });
  const log = {
    t: 16,
    id: crypto.randomUUID(),
    date: today,
    ref: first.id,
    kind: first.t,
    cardRef: first.t === 6 ? targets.find((x) => x.t === 5)?.id : undefined,
    grade: rating,
    sub: first.sub,
    topic: first.topic,
    dailyKey: task.key,
    estimate: task.minutes,
    blockId: task.block?.id,
  };
  if (q) {
    const id = crypto.randomUUID();
    added.push({
      t: 2,
      id,
      date: today,
      sub: q.sub,
      topic: q.topic,
      question: q.id,
      min: 0,
      total: 1,
      hit: Number(hit),
      details: hit ? [] : [{ id, front: q.front, back: q.back }],
    });
  }
  return {
    ...data,
    rows: [log, ...added, ...rows.map((x) => changes.get(x.id) || x)],
  };
}
