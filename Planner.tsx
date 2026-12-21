import { PdfInput } from "./PdfInput";
import React, { useState } from "react";
import { undoPlan, windows, hm, minute, shift, norm } from "./logic";
export function Planner({ db, data, save, today, subs }: any) {
  const { rows, routine: r, p } = data;
  const [locks, set] = useState<any[]>(r?.locks || []),
    [preview, show] = useState<any>(null),
    [topics, change] = useState<string>(r?.topics || "");
  const [thinking, think] = useState(false);
  const [route, choose] = useState("");
  const active = rows.filter((x: any) => x.t === 1 && !x.archived);
  function propose(config: any, mode: string) {
    const next = shift(today, 1);
    const moves = active.filter(
      (x: any) =>
        !x.done &&
        x.date >= today &&
        (mode === "Semana"
          ? x.date <= shift(today, 6) && x.priority !== "Alta"
          : mode === "Trocar"
            ? !x.reinforce
            : mode !== "Novo" && x.date === today),
    );
    const keep = active.filter((x: any) => !moves.includes(x)),
      added: any[] = [],
      out: any[] = [];
    const queue =
      mode === "Novo" || mode === "Trocar"
        ? config.topics
            .split("\n")
            .filter(Boolean)
            .map((line: string) => {
              const [sub, topic, min] = line.split("|").map((x) => x.trim());
              if (
                !subs.includes(sub) ||
                !topic ||
                (min && (!Number.isInteger(+min) || +min <= 0))
              )
                throw Error("Confira matéria, assunto e minutos.");
              return {
                id: crypto.randomUUID(),
                sub,
                topic,
                min: min ? +min : config.size,
                t: 1,
              };
            })
        : mode === "Descanso"
          ? []
          : mode === "Leve"
            ? moves.slice(0, 1).map((x) => ({ ...x, min: 10 }))
            : moves;
    if (config.auto && ["Novo", "Trocar"].includes(mode))
      for (const x of rows.filter((x: any) => x.t === 6)) {
        if (
          ![...queue, ...keep].some(
            (z: any) =>
              z.reinforce &&
              norm(z.topic) === norm(x.topic) &&
              norm(z.sub) === norm(x.sub),
          )
        )
          queue.unshift({
            t: 1,
            id: crypto.randomUUID(),
            sub: x.sub,
            topic: x.topic,
            min: config.size,
            reinforce: true,
            reviewId: x.id,
            after: x.date,
          });
      }
    for (const item of queue) {
      let found = false;
      for (
        let d =
          mode === "Hoje"
            ? shift(next, 1)
            : mode === "Semana"
              ? shift(today, 7)
              : today;
        d <=
        (mode === "Leve"
          ? today
          : config.exam ||
            shift(today, mode === "Novo" || mode === "Trocar" ? 6 : 13));
        d = shift(d, 1)
      ) {
        if (item.after && d < item.after) continue;
        const now = new Date(),
          earliest =
            d === today ? now.getHours() * 60 + now.getMinutes() + 1 : 0;
        const slot = windows(d, config, [...keep, ...added]).find(
          (x) =>
            x.capacity >= +item.min &&
            x.b - Math.max(x.a, earliest) >= +item.min,
        );
        if (slot) {
          added.push({
            ...item,
            start: hm(Math.max(slot.a, earliest)),
            date: d,
          });
          found = true;
          break;
        }
      }
      if (!found) out.push(item);
    }
    show({ moves, added, out, config, mode, source: rows });
  }
  const run = (mode: string) => {
    if (!r) return choose("Já tenho minha rotina");
    propose(r, mode);
  };
  return (
    <section>
      <h2>Monte aqui seu cronograma</h2>
      <PdfInput
        db={db}
        accept={(s: string) => {
          change(s);
          choose("Tenho um PDF");
        }}
      />
      <div className="line">
        {["Não tenho PDF", "Já tenho minha rotina"].map((x) => (
          <button key={x} onClick={() => choose(x)}>
            {x}
          </button>
        ))}
      </div>
      {route && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f: any = Object.fromEntries(new FormData(e.currentTarget));
            if (minute(f.wake) >= minute(f.sleep))
              return alert("Confira a janela entre acordar e dormir.");
            try {
              propose(
                {
                  ...f,
                  topics,
                  locks,
                  margin: +f.margin,
                  pause: +f.pause,
                  cap: +f.cap,
                  size: +f.size,
                },
                f.mode,
              );
            } catch (e) {
              alert(String(e));
            }
          }}
        >
          <h3>{route}</h3>
          <div className="two">
            {[
              ["wake", "Acordo"],
              ["sleep", "Durmo"],
              ["exam", "Prova opcional"],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <input
                  type={k === "exam" ? "date" : "time"}
                  name={k}
                  defaultValue={r?.[k] || (k === "exam" ? p.day : "")}
                  required={k !== "exam"}
                  min={k === "exam" ? today : undefined}
                  max={k === "exam" ? shift(today, 1095) : undefined}
                />
              </label>
            ))}
            {["Teto diário", "Bloco", "Pausa", "Margem"].map((l, i) => {
              const k = ["cap", "size", "pause", "margin"][i];
              return (
                <label key={k}>
                  {l} (min)
                  <input
                    type="number"
                    required
                    min={i < 2 ? 1 : 0}
                    max="1440"
                    name={k}
                    defaultValue={
                      r?.[k] ?? [+p.available * 60 || 120, 30, 5, 0][i]
                    }
                  />
                </label>
              );
            })}
          </div>
          <p>
            Inclua refeições, deslocamentos, compromissos e descanso. 0 é
            domingo, 1 a 5 são dias úteis e 6 é sábado.
          </p>
          {locks.map((x, i) => (
            <div key={i} className="two">
              {["Nome", "Dias (ex. 135)", "Início", "Fim"].map((l, j) => {
                const k = ["name", "days", "start", "end"][j];
                return (
                  <label key={k}>
                    {l}
                    <input
                      required
                      type={j > 1 ? "time" : "text"}
                      pattern={j === 1 ? "[0-6]+" : undefined}
                      value={x[k]}
                      onChange={(e) =>
                        set(
                          locks.map((z, n) =>
                            n === i ? { ...z, [k]: e.target.value } : z,
                          ),
                        )
                      }
                    />
                  </label>
                );
              })}
              <button
                type="button"
                onClick={() => set(locks.filter((_, n) => i !== n))}
              >
                Excluir série
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              set([...locks, { name: "", days: "12345", start: "", end: "" }])
            }
          >
            Adicionar compromisso
          </button>
          <label>
            Por prioridade, uma linha por assunto. Minutos opcionais
            <textarea
              placeholder="Matemática | Probabilidade | 30"
              value={topics}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={thinking}
            onClick={async () => {
              const lines = topics.split("\n").filter(Boolean);
              if (!db || lines.length < 2)
                return alert(
                  "Use duas linhas ou mais em uma conta online de teste. Você também pode ordenar manualmente.",
                );
              if (
                !confirm(
                  "Enviar somente esta lista ao Supabase e à OpenAI para sugerir uma ordem? Até três sugestões por dia em teste.",
                )
              )
                return;
              think(true);
              try {
                const { data, error } = await db.functions.invoke("extract", {
                  body: { lines },
                });
                if (error || !Array.isArray(data)) throw Error();
                if (confirm("Usar esta ordem na prévia?\n" + data.join("\n")))
                  change(data.join("\n"));
              } catch {
                alert(
                  "Sugestão indisponível. A ordem manual continua disponível.",
                );
              } finally {
                think(false);
              }
            }}
          >
            {thinking ? "Organizando…" : "Sugerir ordem por IA"}
          </button>
          <label>
            <input name="auto" type="checkbox" defaultChecked={r?.auto} />{" "}
            Encaixar revisões nesta prévia e novas revisões quando houver espaço
          </label>
          <label>
            Substituir o cronograma atual ou criar um novo?
            <select name="mode">
              <option value="Novo">Criar sem remover blocos</option>
              <option value="Trocar">
                Substituir futuros e preservar reforços
              </option>
            </select>
          </label>
          <button className="primary">Ver prévia</button>
        </form>
      )}
      <details open={route === "replan"}>
        <summary>Não consegui, replaneja pra mim</summary>
        {!r && <p>Informe sua rotina para encontrar horários livres.</p>}
        <div className="line">
          {[
            "Só hoje bagunçou",
            "Minha semana apertou",
            "Tô sem cabeça hoje",
            "Descansar hoje",
          ].map((l, i) => (
            <button
              key={l}
              onClick={() => run(["Hoje", "Semana", "Leve", "Descanso"][i])}
            >
              {l}
            </button>
          ))}
        </div>
      </details>
      {preview && (
        <div>
          <h3>Prévia · {preview.mode}</h3>
          <p>
            Janelas de hoje antes do ajuste{" "}
            {windows(today, preview.config, active)
              .map((x) => hm(x.a) + "–" + hm(x.b))
              .join(", ") || "sem espaço"}
          </p>
          {preview.moves.map((x: any) => (
            <p key={x.id}>
              Sai · {x.date} {x.start} {x.topic}
            </p>
          ))}
          {preview.added.map((x: any) => (
            <p key={x.id}>
              Entra · {x.date} {x.start} {x.topic} · {x.min} min
            </p>
          ))}
          {preview.out.map((x: any) => (
            <p key={x.id}>Sem horário · {x.topic}</p>
          ))}
          {!preview.added.length && (
            <p>Sem novos blocos. Você pode descansar.</p>
          )}
          <p>Os demais blocos ficam como estão.</p>
          <button
            className="primary"
            onClick={async () => {
              if (rows !== preview.source)
                return alert(
                  "Plano atualizado em outro aparelho. Refaça a prévia.",
                );
              const planVersion = crypto.randomUUID();
              const updated = rows.map((x: any) =>
                preview.moves.includes(x)
                  ? {
                      ...x,
                      archived: true,
                      id: crypto.randomUUID(),
                      previous: x.id,
                      planVersion,
                    }
                  : x,
              );
              if (
                await save({
                  ...data,
                  routine: preview.config,
                  planVersion,
                  rows: [
                    ...preview.added.map((x: any) => ({ ...x, planVersion })),
                    ...updated,
                  ],
                  undo: { rows: preview.moves, previous: r },
                })
              ) {
                show(null);
                choose("");
              }
            }}
          >
            Confirmar plano
          </button>
          <button onClick={() => show(null)}>Cancelar prévia</button>
        </div>
      )}
      {data.undo && (
        <button
          onClick={() => {
            try {
              save(undoPlan(data));
            } catch (e) {
              alert(String(e));
            }
          }}
        >
          Desfazer último ajuste
        </button>
      )}
    </section>
  );
}
