import { PdfInput } from "./PdfInput";
import React, { useState } from "react";
import {
  undoPlan,
  windows,
  hm,
  minute,
  shift,
  dateKey,
  planChanges,
  topicsFor,
  type PlanMode,
} from "./logic";
export function Planner({ db, data, save, today, subs, subjects = {} }: any) {
  const { rows, routine: r, p } = data;
  const [locks, set] = useState<any[]>(r?.locks || []),
    [preview, show] = useState<any>(null),
    [topics, change] = useState<string>(r?.topics || "");
  const [thinking, think] = useState(false);
  const [route, choose] = useState("");
  const active = rows.filter((x: any) => x.t === 1 && !x.archived);
  const [subject, setSubject] = useState<string>(subs[0]);
  const [quickTopic, setQuickTopic] = useState("");
  const overdue = active.filter((x: any) => !x.done && x.date < today);
  function propose(config: any, mode: PlanMode) {
    show(null);
    try {
      const change = planChanges(rows, config, mode, subs, new Date());
      show(change);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Confira os horários da rotina.");
    }
  }
  const run = (mode: PlanMode) => {
    if (!r) return choose("Já tenho minha rotina");
    propose(r, mode);
  };
  const blocked =
    preview?.mode === "Trocar" && preview.out.some((x: any) => !x.reinforce);
  const unchanged =
    preview &&
    !["Novo", "Trocar"].includes(preview.mode) &&
    !preview.moves.length;
  return (
    <section>
      <h2>Monte aqui seu cronograma</h2>
      <PdfInput
        db={db}
        accept={(s: string) => {
          show(null);
          change(s);
          choose("Tenho um PDF");
        }}
      />
      <div className="line">
        {["Não tenho PDF", "Já tenho minha rotina"].map((x) => (
          <button
            key={x}
            onClick={() => {
              show(null);
              choose(x);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {route && (
        <form
          onChange={() => show(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const f: any = Object.fromEntries(new FormData(e.currentTarget));
            if (minute(f.wake) >= minute(f.sleep))
              return alert("Confira a janela entre acordar e dormir.");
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
                onClick={() => {
                  show(null);
                  set(locks.filter((_, n) => i !== n));
                }}
              >
                Excluir série
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              show(null);
              set([...locks, { name: "", days: "12345", start: "", end: "" }]);
            }}
          >
            Adicionar compromisso
          </button>
          <div className="two">
            <label>
              Matéria para o cronograma
              <select
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setQuickTopic("");
                }}
              >
                {subs.map((s: string) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Assunto para o cronograma
              <input
                list="plan-topics"
                value={quickTopic}
                onChange={(e) => setQuickTopic(e.target.value)}
                placeholder="Digite ou escolha um assunto"
              />
              <datalist id="plan-topics">
                {topicsFor(subject, subjects, rows).map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </label>
          </div>
          <button
            type="button"
            disabled={!quickTopic.trim() || quickTopic.includes("|")}
            onClick={() => {
              show(null);
              change(
                [topics.trim(), subject + " | " + quickTopic.trim()]
                  .filter(Boolean)
                  .join("\n"),
              );
              setQuickTopic("");
            }}
          >
            Adicionar à lista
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
                if (confirm("Usar esta ordem na prévia?\n" + data.join("\n"))) {
                  show(null);
                  change(data.join("\n"));
                }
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
      <details>
        <summary>Não consegui, replaneja pra mim</summary>
        {!r && <p>Informe sua rotina para encontrar horários livres.</p>}
        <p>
          Reorganize as pendências de hoje ou deixe a semana para os próximos
          sete dias, mantendo a prioridade alta. Um dia leve reserva até dez
          minutos agora e redistribui o restante. Descansar adia os blocos a
          partir de amanhã.
        </p>
        {!!overdue.length && (
          <button onClick={() => run("Atrasados")}>
            Encaixar atrasados ({overdue.length})
          </button>
        )}
        <div className="line">
          {[
            "Só hoje bagunçou",
            "Minha semana apertou",
            "Tô sem cabeça hoje",
            "Descansar hoje",
          ].map((l, i) => (
            <button
              key={l}
              onClick={() =>
                run((["Hoje", "Semana", "Leve", "Descanso"] as const)[i])
              }
            >
              {l}
            </button>
          ))}
        </div>
      </details>
      {preview && (
        <div>
          <h3 role="status">
            Prévia · {preview.mode} · {preview.added.length} blocos propostos
          </h3>
          <p>
            Janelas de hoje antes do ajuste{" "}
            {windows(today, preview.config, active)
              .map((x) => hm(x.a) + "–" + hm(x.b))
              .join(", ") || "sem espaço"}
          </p>
          {preview.moves.map((x: any) => (
            <p key={x.id}>
              Sai · {x.date} {x.start} · {x.sub} · {x.topic}
            </p>
          ))}
          {preview.added.map((x: any) => (
            <p key={x.id}>
              Entra · {x.date} {x.start} · {x.sub} · {x.topic} · {x.min} min
            </p>
          ))}
          {preview.out.map((x: any) => (
            <p key={x.id}>
              Sem horário · {x.sub} · {x.topic} · {x.min} min{" "}
              {x.start && "· mantido no horário original"}
            </p>
          ))}
          {!preview.added.length && <p>Não há novos blocos nesta prévia.</p>}
          <p>Os demais blocos ficam como estão.</p>
          {blocked && (
            <p role="alert">
              Faltou espaço para a nova lista. Ajuste a rotina antes de
              substituir o plano.
            </p>
          )}
          <button
            className="primary"
            disabled={blocked || unchanged}
            onClick={async () => {
              const now = new Date();
              if (
                preview.added.some(
                  (x: any) =>
                    x.date < dateKey(now) ||
                    (x.date === dateKey(now) &&
                      minute(x.start) <=
                        now.getHours() * 60 + now.getMinutes()),
                )
              )
                return alert("Um dos horários já passou. Refaça a prévia.");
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
                  restDay: preview.mode === "Descanso" ? today : preview.mode === "Leve" ? undefined : data.restDay,
                  planVersion,
                  rows: [
                    ...preview.added.map((x: any) => ({ ...x, planVersion })),
                    ...updated,
                  ],
                  undo: { rows: preview.moves, previous: r, restDay: data.restDay },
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
