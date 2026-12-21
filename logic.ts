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
    total += +r.total || 0;
    correct += +r.hit || 0;
    min += +r.min || 0;
  }
  return {
    total,
    correct,
    min,
    rate: total ? Math.round((100 * correct) / total) : null,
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

const tips: Record<string, string> = {
  Conhecimento:
    "Explique o conceito sem consultar o material e confira o que faltou.",
  Cálculo: "Refaça a conta por etapas e confira sinais e unidades.",
  Interpretação: "Reescreva o enunciado com suas palavras antes de resolver.",
  Distração: "Refaça a questão e confira os dados antes de marcar.",
  Esquecimento: "Recupere a resposta de memória e compare com a anotação.",
  Aplicação: "Resolva uma questão inédita com o mesmo conceito.",
  Tempo: "Cronometre uma questão e identifique a etapa mais demorada.",
  "Atenção ao comando":
    "Sublinhe o verbo do comando e explique o que ele pede.",
};
const key = (r: any) =>
  JSON.stringify([
    r.sub,
    String(r.topic).trim().replace(/\s+/g, " ").toLowerCase(),
  ]);
export function prepare(data: any) {
  const rows: any[] = data.rows.map((r: any) =>
    r.t === 11 && r.kind === "Questões externas"
      ? { ...r, kind: "Número de questões" }
      : r,
  );
  const groups = new Map<string, any[]>(),
    previous = new Map<string, any>(),
    manual = new Set<string>(),
    studies = new Map<string, any[]>();
  for (const r of rows) {
    if (![2, 6, 8].includes(r.t)) continue;
    const k = key(r);
    if (r.t === 6) {
      if (r.auto) previous.set(k, r);
      else manual.add(k);
    } else if (r.t === 2 || (r.status !== "Superada" && !r.paused)) {
      const map = r.t === 2 ? studies : groups;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
  }
  const result = rows.filter((r) => !(r.t === 6 && r.auto));
  for (const [k, items] of groups) {
    if (manual.has(k)) continue;
    items.sort((a, b) => b.date.localeCompare(a.date));
    const r = items[0],
      old = previous.get(k);
    const recent = (studies.get(k) || [])
      .filter((s) => +s.total > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    const rate = score(recent).rate;
    const urgent = items.length > 1 || (rate !== null && rate < 60);
    const delay = urgent
      ? 1
      : ["Conhecimento", "Esquecimento"].includes(r.level)
        ? 1
        : rate !== null && rate >= 85
          ? 4
          : 2;
    const fingerprint = JSON.stringify(
      items.map((x) => [x.id, x.date, x.level, x.next]),
    );
    const changed = old?.fingerprint !== fingerprint;
    const scheduled = items.find((x) => x.next)?.next;
    const date =
      !changed && (old.last != null || old.fixed)
        ? old.date
        : scheduled || shift(r.date, delay);
    result.push({
      t: 6,
      id: old?.id || crypto.randomUUID(),
      auto: true,
      fingerprint,
      sub: r.sub,
      topic: r.topic,
      date,
      index: changed ? 0 : old.index,
      last: changed ? undefined : old.last,
      fixed: !changed && old.fixed,
      urgent,
      level: r.level,
      note: [
        tips[r.level],
        items.length > 1 ? items.length + " dificuldades em aberto" : "",
        rate != null
          ? rate + "% de acertos nas últimas sessões com questões"
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }
  return { ...data, rows: result };
}
export function removeRecord(rows: any[], r: any) {
  return rows
    .filter((x) => x.id !== r.id)
    .map((x) =>
      r.auto && x.t === 8 && key(x) === key(r)
        ? { ...x, paused: true, next: "" }
        : x,
    );
}
export function nextDays(
  intervals: number[],
  index: number,
  grade: number,
  urgent: boolean,
) {
  if (grade === 0) return 1;
  const days = intervals[index];
  return urgent && grade < 3 ? Math.max(1, Math.round(days / 2)) : days;
}
