import { score } from "./logic";
export async function reportPNG({
  a,
  b,
  filter,
  s,
  previous,
  breakdown,
  v,
  br,
  time,
  pct,
  name,
  selected,
  indicators,
}: any) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d")!;
  const current = score(s),
    days = new Set(s.map((x: any) => x.date)).size;
  const full = !selected;
  const tiles = full
    ? [
        ["Tempo de estudo", time(current.min)],
        ["Questões", current.total],
        ["Acertos", pct(current.rate)],
        ["Dias ativos", days],
      ]
    : selected.map((i: number) => [
        indicators[i],
        i === 0 ? time(current.min) : i === 2 ? pct(current.rate) : v[i],
      ]);
  const rows = Math.ceil(tiles.length / 2);
  const height = full
    ? 1150 + Math.max(1, breakdown.length) * 151
    : 425 + rows * 172;
  canvas.width = 1080;
  canvas.height = height;
  const navy = "#142b4a",
    muted = "#536c89",
    sky = "#acd7ff",
    white = "#ffffff",
    teal = "#067764";
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r = 24,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function label(
    value: any,
    x: number,
    y: number,
    size: number,
    color = navy,
    bold = 500,
    width = 944,
    right = false,
  ) {
    c.fillStyle = color;
    c.font = bold + " " + size + 'px "Inter Variable", sans-serif';
    c.textAlign = right ? "right" : "left";
    let t = String(value);
    if (c.measureText(t).width > width) {
      t = t.slice(0, 100);
      while (t.length && c.measureText(t + "…").width > width)
        t = t.slice(0, -1);
      t += "…";
    }
    c.fillText(t, x, y);
  }
  box(0, 0, 1080, height, "#eff5fc", 0);
  box(0, 0, 1080, 350, navy, 0);
  label("vestly.", 62, 80, 52, sky, 780);
  label("RETROSPECTIVA  /  ESTUDOS", 1018, 75, 23, sky, 650, 560, true);
  label(
    full ? name || "Minha evolução" : "Minha evolução",
    62,
    168,
    57,
    white,
    720,
  );
  label(
    br(a) +
      "  —  " +
      br(b) +
      "    /    " +
      (filter === "Todas" ? "Todas as disciplinas" : filter),
    64,
    230,
    29,
    white,
  );
  tiles.forEach(([title, value]: any, i: number) => {
    const x = 60 + (i % 2) * 490,
      y = 284 + Math.floor(i / 2) * 172;
    box(x, y, 470, 152, white);
    label(title, x + 30, y + 47, 26, muted, 550, 410);
    label(value, x + 30, y + 113, 50, navy, 720, 410);
  });
  if (full) {
    const diff =
      current.rate != null && previous.rate != null
        ? current.rate - previous.rate
        : null;
    box(60, 636, 960, 168, "#dceafc");
    label("Comparação com o período anterior", 90, 688, 32, navy, 700);
    label(
      "Antes   " +
        time(previous.min) +
        "    /    " +
        previous.total +
        " questões    /    " +
        pct(previous.rate),
      90,
      736,
      26,
      muted,
    );
    label(
      diff === null
        ? "A comparação exige questões nos dois períodos."
        : "Variação nos acertos    " +
            (diff > 0 ? "+" : "") +
            diff +
            " pontos percentuais",
      90,
      778,
      26,
      diff != null && diff >= 0 ? teal : navy,
      650,
    );
    label("Estudos por disciplina", 62, 876, 38, navy, 720);
    label(
      current.correct + " de " + current.total + " acertos",
      1018,
      873,
      26,
      muted,
      550,
      430,
      true,
    );
    if (!breakdown.length)
      label("Nenhum estudo registrado neste período.", 62, 960, 29, muted);
    for (const [i, row] of breakdown.entries()) {
      const y = 910 + i * 151;
      box(60, y, 960, 140, white, 18);
      label(row.sub, 86, y + 43, 28, navy, 680, 420);
      label(
        time(row.min) +
          "   /   " +
          row.correct +
          " de " +
          row.total +
          "   /   " +
          pct(row.rate),
        990,
        y + 43,
        26,
        navy,
        600,
        455,
        true,
      );
      const topics = Array.from(
        new Set(
          s
            .filter((x: any) => x.sub === row.sub)
            .map((x: any) => x.topic)
            .filter(Boolean),
        ),
      );
      label(
        topics.join("  ·  ") || "Estudo registrado",
        86,
        y + 82,
        24,
        muted,
        500,
        906,
      );
      box(86, y + 106, 906, 10, "#e2edf8", 5);
      if (row.rate) box(86, y + 106, (906 * row.rate) / 100, 10, teal, 5);
    }
    label(
      v[7] +
        " conteúdos    /    " +
        v[3] +
        " revisões    /    " +
        v[4] +
        " flashcards revisados",
      62,
      height - 146,
      28,
      navy,
      650,
    );
    label(
      v[5] + " redações    /    " + v[6] + " simulados",
      62,
      height - 102,
      28,
      navy,
      650,
    );
  }
  label("Seu ritmo até a aprovação.", 62, height - 40, 24, muted, 560);
  const link = document.createElement("a");
  link.download = "Vestly-" + a + "-" + b + ".png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}
