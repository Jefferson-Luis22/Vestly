import React, { useState } from "react";
import { Download, Share2 } from "lucide-react";
import { score, shift } from "./logic.ts";

type Session = {
  sub: string;
  date: string;
  min: number;
  total: number;
  hit: number;
};
type Report = {
  start: string;
  end: string;
  filter: string;
  rows: Session[];
  previous: ReturnType<typeof score>;
  counts: (number | null)[];
};
const date = (s: string) => s.split("-").reverse().join("/");
const number = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const time = (minutes: number) => {
  const n = Math.round(minutes);
  return n < 60
    ? n + " min"
    : Math.floor(n / 60) +
        "h" +
        (n % 60 ? " " + String(n % 60).padStart(2, "0") + "min" : "");
};
const pct = (n: number | null) => (n === null ? "—" : number(n) + "%");

function draw({ start, end, filter, rows, previous, counts }: Report) {
  const days = 1 + (Date.parse(end) - Date.parse(start)) / 86400000;
  const current = score(rows);
  const groups = new Map<string, Session[]>(),
    daily = new Map<string, number>();
  for (const r of rows) {
    const sub = r.sub?.trim() || "Sem disciplina";
    if (!groups.has(sub)) groups.set(sub, []);
    groups.get(sub)!.push(r);
    daily.set(r.date, (daily.get(r.date) || 0) + score([r]).min);
  }
  const ranked = [...groups]
    .map(([sub, list]) => ({ sub, ...score(list) }))
    .sort((a, b) => b.min - a.min || b.total - a.total);
  const subjects = ranked.slice(0, 10);
  if (ranked.length > 10)
    subjects.push({
      sub: "Outras disciplinas (" + (ranked.length - 10) + ")",
      ...score(ranked.slice(10).flatMap((x) => groups.get(x.sub)!)),
    });
  const canvas = document.createElement("canvas");
  const w = (canvas.width = 1080),
    h = (canvas.height = 1310 + Math.max(1, subjects.length) * 84);
  const c = canvas.getContext("2d")!;
  const navy = "#142e50",
    muted = "#49627e",
    blue = "#2368bb",
    white = "#ffffff",
    ice = "#eaf3ff";
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    r = 0,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fill();
  }
  function label(
    value: string,
    x: number,
    y: number,
    size: number,
    color = navy,
    weight = 550,
    width = 960,
    align: CanvasTextAlign = "left",
  ) {
    c.font = weight + " " + size + "px 'Inter Variable', sans-serif";
    c.textAlign = align;
    c.fillStyle = color;
    if (c.measureText(value).width > width) {
      const chars = Array.from(value.slice(0, 120));
      while (chars.length && c.measureText(chars.join("") + "…").width > width)
        chars.pop();
      value = chars.join("") + "…";
    }
    c.fillText(value, x, y);
  }
  rect(0, 0, w, h, "#f1f6fc");
  rect(0, 0, w, 330, navy);
  c.fillStyle = "#ffdf9c";
  c.beginPath();
  c.arc(911, 101, 54, 0, Math.PI * 2);
  c.fill();
  for (const [i, path] of [
    "M600 280L790 112L856 160L981 76L1080 140V330H600Z",
    "M598 285L866 136L917 177L1080 101V330H598Z",
    "M480 311L704 193L815 240L1004 153L1080 201V330H480Z",
  ].entries()) {
    c.fillStyle = ["#9bc5ee", "#5c92c9", "#315f95"][i];
    c.fill(new Path2D(path));
  }
  label("vestly.", 60, 72, 42, "#a9d2ff", 820);
  label("Retrospectiva de estudos", 60, 154, 48, white, 760);
  label(date(start) + "  –  " + date(end), 60, 209, 28, white);
  label(
    filter === "Todas" ? "Todas as disciplinas" : filter,
    60,
    250,
    25,
    "#bfdeff",
    550,
    540,
  );
  const metrics = [
    ["Tempo de estudo", time(current.min), time(previous.min)],
    ["Questões", number(current.total), number(previous.total)],
    ["Acertos", pct(current.rate), pct(previous.rate)],
  ];
  metrics.forEach(([key, value, before], i) => {
    const x = 52 + i * 331;
    rect(x, 286, 314, 172, white, 23);
    label(key, x + 23, 329, 24, muted);
    label(value, x + 23, 390, 42, navy, 760, 270);
    label("Antes  " + before, x + 23, 431, 22, muted, 500, 270);
  });
  label(
    "Período anterior   " +
      date(shift(start, -days)) +
      "  –  " +
      date(shift(start, -1)),
    58,
    501,
    23,
    muted,
  );
  rect(52, 535, 976, 318, white, 24);
  label("Ritmo de estudo", 82, 588, 32, navy, 730);
  label(
    daily.size + " de " + days + " dias com registro",
    998,
    587,
    24,
    blue,
    650,
    490,
    "right",
  );
  const step = Math.ceil(days / 31),
    bins = new Array(Math.ceil(days / step)).fill(0);
  for (const [day, min] of daily)
    bins[Math.floor((Date.parse(day) - Date.parse(start)) / 86400000 / step)] +=
      min;
  const max = Math.max(...bins);
  label(
    (step === 1
      ? "Tempo por dia"
      : "Tempo em blocos de até " + step + " dias") +
      "   ·   Máximo de " +
      time(max),
    82,
    630,
    22,
    muted,
  );
  const cell = 910 / bins.length;
  bins.forEach((v, i) => {
    const bw = Math.min(78, cell * 0.68),
      x = 85 + cell * (i + 0.5) - bw / 2;
    const height = max
      ? Math.round(((bins.length <= 7 ? 92 : 111) * v) / max)
      : 0;
    if (bins.length <= 7 && v)
      label(
        time(v),
        x + bw / 2,
        764 - height,
        20,
        navy,
        650,
        cell - 4,
        "center",
      );
    rect(
      x,
      775 - Math.max(height, 4),
      bw,
      Math.max(height, 4),
      !v ? "#d8e3f0" : v === max ? blue : "#85b9f3",
      7,
    );
    if (bins.length <= 7)
      label(
        date(shift(start, i)).slice(0, 5),
        x + bw / 2,
        819,
        22,
        muted,
        550,
        120,
        "center",
      );
  });
  if (bins.length > 7) {
    label(date(start), 82, 819, 22, muted);
    label(date(end), 998, 819, 22, muted, 550, 200, "right");
  }
  rect(52, 881, 976, h - 1160, white, 24);
  label("Por disciplina", 82, 937, 32, navy, 740);
  label("Tempo", 637, 936, 22, muted, 600, 190, "right");
  label("Acertos / total", 846, 936, 22, muted, 600, 200, "right");
  label("Taxa", 997, 936, 22, muted, 600, 130, "right");
  subjects.forEach((s, i) => {
    const y = 997 + i * 84;
    label(s.sub, 82, y, 26, navy, 650, 362);
    label(time(s.min), 637, y, 25, navy, 550, 173, "right");
    label(
      s.total ? number(s.correct) + " / " + number(s.total) : "—",
      846,
      y,
      25,
      navy,
      550,
      196,
      "right",
    );
    label(pct(s.rate), 997, y, 25, blue, 700, 137, "right");
    rect(82, y + 16, 359, 8, ice, 4);
    if (s.min) rect(82, y + 16, (359 * s.min) / subjects[0].min, 8, blue, 4);
  });
  if (!subjects.length)
    label(
      "Nenhuma sessão de estudo registrada neste período.",
      82,
      1008,
      25,
      muted,
    );
  const diff =
    current.total >= 10 && previous.total >= 10
      ? Math.round((current.rate! - previous.rate!) * 10) / 10
      : null;
  label(
    diff === null
      ? "Compare as taxas a partir de 10 questões em cada período."
      : diff === 0
        ? "Taxa de acertos estável em relação ao período anterior."
        : "Variação nos acertos   " +
          (diff > 0 ? "+" : "") +
          number(diff) +
          " p.p. em relação ao período anterior.",
    82,
    h - 313,
    23,
    blue,
    600,
    911,
  );
  ["Conteúdos", "Revisões", "Flashcards", "Redações", "Simulados"].forEach(
    (name, i) => {
      const x = 150 + i * 195;
      label(
        number(counts[[7, 3, 4, 5, 6][i]] ?? 0),
        x,
        h - 191,
        37,
        navy,
        750,
        182,
        "center",
      );
      label(name, x, h - 151, 23, muted, 550, 182, "center");
    },
  );
  rect(0, h - 97, w, 97, navy);
  label("vestly.", 56, h - 35, 33, white, 820);
  label(
    "Seu ritmo até a aprovação.",
    1024,
    h - 37,
    24,
    "#bcdcff",
    550,
    600,
    "right",
  );
  return canvas;
}

export function Retrospectiva(props: Report) {
  const [preview, setPreview] = useState<{ url: string; file: File } | null>(
    null,
  );
  const [error, setError] = useState("");
  async function generate() {
    setError("");
    try {
      await document.fonts.ready;
      const canvas = draw(props);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw Error();
      const file = new File(
        [blob],
        "Vestly-retrospectiva-" + props.start + "_" + props.end + ".png",
        { type: "image/png" },
      );
      setPreview({ url: URL.createObjectURL(file), file });
    } catch {
      setError("Não foi possível criar a imagem. Tente novamente.");
    }
  }
  React.useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  return (
    <>
      <button className="primary" onClick={generate}>
        <Download /> Exportar retrospectiva
      </button>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <dialog
          aria-label="Retrospectiva para compartilhar"
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onClose={() => setPreview(null)}
          style={{
            width: "min(570px,94vw)",
            maxHeight: "94dvh",
            border: 0,
            borderRadius: 20,
            padding: 16,
            color: "#142e50",
          }}
        >
          <header>
            <b>Prévia da retrospectiva</b>
            <button onClick={() => setPreview(null)}>Fechar</button>
          </header>
          <p>
            Confira as disciplinas e os resultados antes de compartilhar com seu
            mentor.
          </p>
          <img
            style={{ width: "100%", maxHeight: "59dvh", objectFit: "contain" }}
            alt={
              "Retrospectiva de " +
              date(props.start) +
              " a " +
              date(props.end) +
              " com tempo, questões, acertos e atividades por disciplina"
            }
            src={preview.url}
          />
          <div className="line">
            <button
              className="primary"
              onClick={() => {
                const a = document.createElement("a");
                a.href = preview.url;
                a.download = preview.file.name;
                a.click();
              }}
            >
              <Download /> Baixar PNG
            </button>
            {navigator.canShare?.({ files: [preview.file] }) && (
              <button
                onClick={async () => {
                  try {
                    await navigator.share({ files: [preview.file] });
                  } catch (e: any) {
                    if (e.name !== "AbortError")
                      alert(
                        "Baixe a imagem e envie pelo aplicativo de sua preferência.",
                      );
                  }
                }}
              >
                <Share2 /> Compartilhar imagem
              </button>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
