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
