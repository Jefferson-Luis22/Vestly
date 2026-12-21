export function checked(
  items: {
    subject: string;
    topic: string;
    page: number;
    workload: string;
    priority: string;
    date: string;
  }[],
  pages: string[],
) {
  if (!Array.isArray(items) || items.length > 80) throw Error();
  return items.filter((x) => {
    const text = pages[x.page - 1]?.toLowerCase();
    return (
      Number.isInteger(x.page) &&
      text &&
      x.subject.trim() &&
      x.topic.trim() &&
      [x.subject, x.topic, x.workload, x.priority, x.date].every(
        (s) =>
          typeof s === "string" &&
          s.length < 200 &&
          !/[|\n]/.test(s) &&
          text.includes(s.toLowerCase()),
      )
    );
  });
}
