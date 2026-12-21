type Block = {
  date: string;
  start: string;
  lead: string;
  t: number;
  done?: boolean;
  archived?: boolean;
  id: string;
};
export function due(
  doc: {
    zone: string;
    rows: Block[];
    summaries: string[];
    routine?: { wake: string; sleep: string };
    snooze?: number;
  },
  now: number,
) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: doc.zone,
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  const date = parts.year + "-" + parts.month + "-" + parts.day,
    time = parts.hour + ":" + parts.minute;
  if (doc.routine && (time < doc.routine.wake || time >= doc.routine.sleep))
    return [];
  const local = Date.parse(date + "T" + time + "Z");
  const tags = (doc.summaries || [])
    .filter((x) => time === x)
    .map((x) => date + x);
  if (doc.snooze && now >= doc.snooze && now - doc.snooze < 180000)
    tags.push("s" + doc.snooze);
  for (const x of doc.rows) {
    if (
      x.t !== 1 ||
      x.done ||
      x.archived ||
      !["0", "10", "30"].includes(x.lead)
    )
      continue;
    const at =
      Date.parse(x.date + "T" + x.start + "Z") - Number(x.lead) * 60000;
    if (local >= at && local - at < 180000) tags.push(x.id + "-" + at);
  }
  return tags;
}
