import React, { useState as use } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  LineChart,
  Line,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import { byDay, score, groups, dates, percent, norm, shift } from "./logic";
type Group = ReturnType<typeof groups>[number];
const label = (g: Group) => g.topic || "Sem assunto definido";
const result = (g: ReturnType<typeof score>) =>
  percent(g.rate) + " · " + g.correct + "/" + g.total;
const diff = (g: Group) =>
  g.delta === null
    ? "Ainda faltam dados para comparar"
    : (g.delta > 0 ? "+" : "") +
      g.delta.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) +
      " p.p.";
function Detail({ g, a, b, today, schedule, open, close }: any) {
  const [unit, set] = use("Auto");
  const step =
    unit === "Auto"
      ? Date.parse(b) - Date.parse(a) > 90 * 86400000
        ? "Mensal"
        : Date.parse(b) - Date.parse(a) > 31 * 86400000
          ? "Semanal"
          : "Diário"
      : unit;
  const points = [];
  for (let d = a; d <= b;) {
    const next =
      step === "Diário"
        ? shift(d, 1)
        : step === "Semanal"
          ? shift(d, 7 - ((new Date(d + "T12:00").getDay() + 6) % 7))
          : shift(d.slice(0, 8) + "01", 32).slice(0, 8) + "01";
    points.push({
      date: d,
      ...score(
        g.current.filter((r: any) => r.t === 2 && r.date >= d && r.date < next),
      ),
    });
    if (next <= d) break;
    d = next;
  }
  const count = (k: number) =>
    g.current.filter((r: any) => r.t === 16 && r.kind === k).length;
  return (
    <section>
      <button onClick={close}>← Voltar à lista</button>
      <h2>{label(g)}</h2>
      <p>
        {g.sub} · {result(g)} · {g.total - g.correct} erros ·{" "}
        {Math.round(g.min)} min
      </p>
      <p>
        Anterior {result(g.before)} · {diff(g)}
      </p>
      <p>
        {count(6)} revisões realizadas · {count(5)} cartões avaliados ·{" "}
        {g.items.filter((r: any) => r.t === 5 && r.date <= today).length}{" "}
        cartões a revisar em {today} ou antes
      </p>
      <label>
        Evolução
        <select value={unit} onChange={(e) => set(e.target.value)}>
          {["Auto", "Diário", "Semanal", "Mensal"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={points}>
          <XAxis dataKey="date" minTickGap={25} />
          <YAxis width={36} domain={[0, 100]} />
          <Line
            dataKey="rate"
            stroke="#518fde"
            strokeWidth={3}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <details>
        <summary>Resultados por intervalo · {step}</summary>
        {points
          .filter((x) => x.total)
          .map((x) => (
            <p key={x.date}>
              {x.date} · {result(x)}
            </p>
          ))}
      </details>
      {g.topic ? (
        <button className="primary" onClick={() => schedule(g)}>
          Adicionar ao cronograma
        </button>
      ) : (
        g.current
          .filter((r: any) => r.t === 2)
          .map((r: any) => (
            <button key={r.id} onClick={() => open(2, r)}>
              Completar assunto · {r.date}
            </button>
          ))
      )}
    </section>
  );
}
export function Dominio({
  rows,
  subs,
  subjects,
  today,
  open,
  schedule,
  initial,
  uid,
  compact,
  dismiss,
  dismissed,
  show,
}: any) {
  const [mode, M] = use("30"),
    [priorStart, PS] = use(""),
    [priorEnd, PE] = use(""),
    [start, A] = use(shift(today, -29)),
    [end, B] = use(today),
    [sub, S] = use(initial?.sub || ""),
    [q, Q] = use(""),
    [order, O] = use("Menor aproveitamento"),
    [limit, L] = use(10),
    [selected, D] = use<any>(initial),
    [hidden, H] = use(""),
    [axes, X] = use<string[]>([]),
    [metric, T] = use(false),
    [day, Y] = use(""),
    [month, U] = use("");
  const first =
    rows
      .filter(
        (r: any) => [2, 16].includes(r.t) && /^\d{4}-\d\d-\d\d$/.test(r.date),
      )
      .map((r: any) => r.date)
      .sort()[0] || today;
  const range = dates(mode, today, start, end, first);
  if (
    mode === "Todo o período" &&
    priorStart &&
    priorEnd &&
    priorStart <= priorEnd &&
    priorEnd <= today
  ) {
    range[2] = priorStart;
    range[3] = priorEnd;
  }
  const [a, b, c, d] = range;
  const all = groups(byDay(rows), subjects, range),
    list = all.filter(
      (g) =>
        (!sub || norm(g.sub) === norm(sub)) && norm(label(g)).includes(norm(q)),
    );
  const weak = list
    .filter((g) => g.topic && g.total >= 10 && g.rate! < 60)
    .sort((x, y) => x.rate! - y.rate! || y.total - x.total)[0];
  const key =
    weak &&
    JSON.stringify([uid, a, b, weak.sub, weak.topic, weak.correct, weak.total]);
  const reason = weak && !dismissed.includes(key) && (
    <>
      Você acertou {weak.correct} de {weak.total} questões de {weak.topic}. Quer
      reservar 30 minutos para revisar?
    </>
  );
  if (compact)
    return (
      <section>
        <h3>Mapa de Domínio</h3>
        <p>
          {reason ||
            "Acompanhe seu aproveitamento por assunto nos últimos 30 dias."}
        </p>
        <button className="primary" onClick={show}>
          Ver meu mapa
        </button>
        {!weak && <button onClick={() => open(2)}>Registrar questões</button>}
      </section>
    );
  const g =
    selected &&
    list.find(
      (x) =>
        norm(x.sub) === norm(selected.sub) &&
        norm(x.topic) === norm(selected.topic),
    );
  const measured = new Set(list.filter((x) => x.total).map((x) => norm(x.sub)));
  const radar = subs.map((s: string, i: number) => {
    const data = rows.filter((r: any) => r.t === 2 && norm(r.sub) === norm(s));
    return {
      s,
      id: i + 1,
      v: score(data.filter((r: any) => r.date >= a && r.date <= b)),
      p: score(data.filter((r: any) => r.date >= c && r.date <= d)),
    };
  });
  const comparable = radar.filter(
    (x: any) => x.v.total && x.p.total && !axes.includes(x.s),
  );
  const m = (month || b || today).slice(0, 7) + "-01",
    days = [];
  for (let t = m; t.slice(0, 7) === m.slice(0, 7); t = shift(t, 1))
    days.push(t);
  const data = list.flatMap((x) => x.current);
  function info(t: string) {
    const items = data.filter((r) => r.date === t),
      minutes = score(items.filter((r) => r.t === 2)).min,
      n = items.filter((r) => r.t === 16 && r.kind === 6).length,
      v = metric ? n : minutes;
    const status =
      t > today
        ? "Futuro"
        : t < a || t > b
          ? "Fora do período"
          : Math.round(minutes) +
            " min · " +
            n +
            " revisões · " +
            [
              ...new Set(
                items.filter((r) => [2, 16].includes(r.t)).map((r) => r.sub),
              ),
            ].join(", ");
    return {
      text: t + " · " + status,
      color:
        t > today || t < a || t > b
          ? "transparent"
          : !v
            ? "var(--bg)"
            : v <= (metric ? 2 : 30)
              ? "#afd4f6"
              : v <= (metric ? 5 : 60)
                ? "#71a8ed"
                : "#234f92",
    };
  }
  return (
    <div className="domain">
      <section>
        <h2>Mapa de Domínio</h2>
        <div className="two">
          <label>
            Matéria
            <select
              value={sub}
              onChange={(e) => {
                S(e.target.value);
                D(null);
              }}
            >
              <option value="">Todas</option>
              {subs.map((s: string) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Período
            <select
              value={mode}
              onChange={(e) => {
                M(e.target.value);
                U("");
                Y("");
              }}
            >
              {[
                "7",
                "30",
                "90",
                "Este mês",
                "Mês anterior",
                "Todo o período",
                "Personalizado",
              ].map((x) => (
                <option key={x} value={x}>
                  {+x ? "Últimos " + x + " dias" : x}
                </option>
              ))}
            </select>
          </label>
          {mode === "Todo o período" && (
            <>
              <label>
                Comparar desde
                <input
                  type="date"
                  max={today}
                  value={priorStart}
                  onChange={(e) => PS(e.target.value)}
                />
              </label>
              <label>
                Comparar até
                <input
                  type="date"
                  max={today}
                  value={priorEnd}
                  onChange={(e) => PE(e.target.value)}
                />
              </label>
            </>
          )}
          {mode === "Personalizado" && (
            <>
              <label>
                De
                <input
                  type="date"
                  value={start}
                  onChange={(e) => A(e.target.value)}
                />
              </label>
              <label>
                Até
                <input
                  type="date"
                  max={today}
                  value={end}
                  onChange={(e) => B(e.target.value)}
                />
              </label>
            </>
          )}
          <label>
            Buscar assunto
            <input value={q} onChange={(e) => Q(e.target.value)} />
          </label>
          <label>
            Ordenar
            <select value={order} onChange={(e) => O(e.target.value)}>
              {[
                "Menor aproveitamento",
                "Maior aproveitamento",
                "Maior evolução",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <small>
          {a
            ? a +
              " a " +
              b +
              (c
                ? " · Anterior " + c + " a " + d
                : " · Escolha outro período para comparar")
            : "Confira as datas"}
        </small>
        <button
          onClick={() => {
            PS("");
            PE("");
            M("30");
            S("");
            Q("");
            D(null);
            U("");
            Y("");
            O("Menor aproveitamento");
            X([]);
            L(10);
          }}
        >
          Limpar filtros
        </button>
        <details>
          <summary>Como calculamos?</summary>Aproveitamento observado = acertos
          divididos por tentativas válidas no período. Repetições contam. Tempo,
          simulados e cartões ficam separados. A amostra não garante domínio,
          cobertura do edital ou nota no ENEM.
        </details>
      </section>
      {a && (
        <>
          {weak && key !== hidden && !dismissed.includes(key) && (
            <section>
              <p>{reason}</p>
              <button className="primary" onClick={() => schedule(weak)}>
                Ver horários
              </button>
              <button
                onClick={() => {
                  dismiss(key);
                  H(key);
                }}
              >
                Agora não
              </button>
            </section>
          )}
          <div className="mapgrid">
            <section>
              <h3>Por assunto</h3>
              {!list.length && <p>Nenhum assunto encontrado.</p>}
              {list
                .sort(
                  (x, y) =>
                    Number(measured.has(norm(y.sub))) -
                      Number(measured.has(norm(x.sub))) ||
                    norm(x.sub).localeCompare(norm(y.sub)) ||
                    Number(!x.total) - Number(!y.total) ||
                    (order === "Maior evolução"
                      ? (y.delta ?? -101) - (x.delta ?? -101)
                      : order.startsWith("Maior")
                        ? (y.rate ?? -1) - (x.rate ?? -1)
                        : (x.rate ?? 101) - (y.rate ?? 101)),
                )
                .slice(0, limit)
                .map((x, i) => (
                  <React.Fragment key={JSON.stringify([x.sub, x.topic])}>
                    {(!i || norm(list[i - 1].sub) !== norm(x.sub)) && (
                      <h3>{x.sub}</h3>
                    )}
                    <button
                      className="topicbar"
                      onClick={() => {
                        D({ ...x, scroll: window.scrollY });
                        setTimeout(
                          () => document.getElementById("trend")?.focus(),
                          0,
                        );
                      }}
                    >
                      <b>
                        {label(x)} · {result(x)}
                      </b>
                      <div
                        style={{
                          background: "var(--edge)",
                          height: 10,
                          borderRadius: 6,
                        }}
                      >
                        <ResponsiveContainer width="100%" height={10}>
                          <BarChart
                            layout="vertical"
                            margin={{ top: 0, left: 0, right: 0, bottom: 0 }}
                            data={[x]}
                          >
                            <XAxis type="number" domain={[0, 100]} hide />
                            <YAxis type="category" hide />
                            <Bar
                              dataKey="rate"
                              fill={x.color}
                              radius={5}
                              barSize={10}
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <small>
                        {x.label} {x.volume} {x.delta !== null && diff(x)}
                      </small>
                    </button>
                  </React.Fragment>
                ))}
              {limit < list.length && (
                <button onClick={() => L(limit + 15)}>Mostrar mais</button>
              )}
            </section>
            <div id="trend" tabIndex={-1}>
              {g && (
                <Detail
                  {...{ g, a, b, today, schedule, open }}
                  close={() => {
                    D(null);
                    window.scrollTo(0, selected.scroll || 0);
                  }}
                />
              )}
              <section>
                <details>
                  <summary>Radar por matéria</summary>
                  <p>
                    Atual (azul) e anterior (tracejado). Seleção independente
                    por período.
                  </p>
                  {comparable.length < 3 ? (
                    <p>
                      Para desenhar o radar, selecione três matérias avaliadas
                      nos dois períodos.
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height={250}>
                      <RadarChart data={comparable}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="id" />
                        <PolarRadiusAxis domain={[0, 100]} />
                        <Radar
                          dataKey="v.rate"
                          stroke="#4085de"
                          fill="#4085de"
                          fillOpacity={0.25}
                          isAnimationActive={false}
                        />
                        <Radar
                          dataKey="p.rate"
                          stroke="#dc8731"
                          strokeDasharray="5 3"
                          fill="none"
                          isAnimationActive={false}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  )}
                  {radar.map((x: any) => (
                    <label key={x.s}>
                      <input
                        type="checkbox"
                        checked={!axes.includes(x.s)}
                        onChange={(e) =>
                          X(
                            e.target.checked
                              ? axes.filter((s) => s !== x.s)
                              : [...axes, x.s],
                          )
                        }
                      />
                      {x.id}. {x.s} · {result(x.v)} / {result(x.p)}
                    </label>
                  ))}
                </details>
              </section>
              <section>
                <details>
                  <summary>Calendário de frequência</summary>
                  <label>
                    Mês
                    <input
                      type="month"
                      value={m.slice(0, 7)}
                      onChange={(e) => U(e.target.value)}
                    />
                  </label>
                  <button onClick={() => T(!metric)}>
                    {metric
                      ? "Revisões · 0, 1–2, 3–5, 6+"
                      : "Minutos · 0, 1–30, 31–60, 61+"}
                  </button>
                  <div className="heat">
                    {"STQQSSD".split("").map((s, i) => (
                      <span key={i}>{s}</span>
                    ))}
                    {days.map((t, i) => {
                      let { text, color } = info(t);
                      return (
                        <button
                          key={t}
                          aria-label={text}
                          onFocus={() => Y(t)}
                          onClick={() => Y(t)}
                          style={{
                            gridColumnStart: i
                              ? undefined
                              : ((new Date(t + "T12:00").getDay() + 6) % 7) + 1,
                            background: color,
                            color:
                              color === "#234f92"
                                ? "white"
                                : color.startsWith("#")
                                  ? "#102540"
                                  : "inherit",
                          }}
                        >
                          {+t.slice(-2)}
                        </button>
                      );
                    })}
                  </div>
                  <p aria-live="polite">{day && info(day).text}</p>
                </details>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
