import React, { useState } from "react";
import { norm, topicsFor } from "./logic";

export function Practice({
  subs,
  questions,
  rows = [],
  subjects = {},
  add,
  answer,
}: any) {
  const [sub, pick] = useState<string>(subs[0]);
  const [topic, change] = useState("");
  const [feedback, inform] = useState<{ id: string; text: string } | null>(
    null,
  );
  const [pending, wait] = useState(false);
  const [filter, select] = useState("");
  const attempts = rows.filter((r: any) => r.t === 2 && r.question);
  const errors = rows.filter((r: any) => r.t === 2 && +r.total > +r.hit);
  const open = rows.filter((r: any) => r.t === 8 && r.status !== "Superada");
  const backlog = errors.filter(
    (r: any) => !filter || norm(filter) === norm(r.sub),
  );
  const shown = questions.filter(
    (q: any) => !filter || norm(q.sub) === norm(filter),
  );
  return (
    <section>
      <h3>Praticar</h3>
      {(questions.length > 0 || errors.length > 0) && (
        <label>
          Filtrar questões e erros por matéria
          <select value={filter} onChange={(e) => select(e.target.value)}>
            <option value="">Todas</option>
            {subs.map((s: string) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
      {!!errors.length && (
        <details>
          <summary>
            Caderno de erros ·{" "}
            {backlog.reduce((n: number, r: any) => n + +r.total - +r.hit, 0)}
          </summary>
          {backlog.length === 0 && <p>Sem erros nesta matéria.</p>}
          {backlog.map((r: any) => {
            const missing = +r.total - +r.hit - (r.details?.length || 0);
            return (
              <div key={r.id}>
                <h4>
                  {r.sub} · {r.topic || "Sem assunto"} · {r.date}
                </h4>
                {missing > 0 && (
                  <p>
                    {missing} sem detalhes. Use “O que você quer revisar?” no
                    Histórico.
                  </p>
                )}
                {r.details?.map((detail: any, i: number) => {
                  const source = r.question || detail.id;
                  const card = rows.find(
                    (x: any) => x.t === 5 && x.source === source,
                  );
                  const review = rows.find(
                    (x: any) => x.t === 6 && x.source === source,
                  );
                  const tracked = open.some(
                    (x: any) => x.errorSource === source,
                  );
                  return (
                    <div key={detail.id || i}>
                      <p>{detail.front}</p>
                      <p>
                        {card?.back ||
                          detail.back ||
                          "Complete a correção em Flashcards."}
                      </p>
                      <small>
                        {[
                          card && "Flashcard",
                          review && "Revisão em " + review.date,
                          tracked && "Dificuldade em aberto",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      {source && !tracked && r.topic && (
                        <button
                          disabled={pending}
                          onClick={async () => {
                            wait(true);
                            try {
                              await add({
                                t: 8,
                                id: crypto.randomUUID(),
                                errorSource: source,
                                sub: r.sub,
                                topic: r.topic,
                                date: r.date,
                                level: "Conhecimento",
                                status: "Em aberto",
                                note: detail.front,
                              });
                            } finally {
                              wait(false);
                            }
                          }}
                        >
                          Adicionar às dificuldades
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </details>
      )}
      <details>
        <summary>Cadastrar questão</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const values = new FormData(f);
            const front = String(values.get("front")).trim(),
              back = String(values.get("back")).trim();
            if (!topic.trim() || !front || !back)
              return alert("Preencha o assunto, enunciado e gabarito.");
            wait(true);
            try {
              if (
                await add({
                  t: 17,
                  id: crypto.randomUUID(),
                  sub,
                  topic: topic.trim(),
                  front,
                  back,
                })
              ) {
                f.reset();
                select(sub);
                change("");
              }
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Matéria
            <select
              name="sub"
              value={sub}
              onChange={(e) => {
                pick(e.target.value);
                change("");
              }}
            >
              {subs.map((s: string) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Assunto
            <input
              required
              name="topic"
              value={topic}
              onChange={(e) => change(e.target.value)}
              list="practice-topics"
            />
            <datalist id="practice-topics">
              {topicsFor(sub, subjects, rows).map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <label>
            Enunciado
            <textarea name="front" required />
          </label>
          <label>
            Gabarito
            <input required name="back" />
          </label>
          <button disabled={pending}>Cadastrar</button>
        </form>
      </details>
      <p>
        A resposta deve coincidir com o gabarito. Ignoramos espaços extras e
        maiúsculas.
      </p>
      {shown.map((q: any) => {
        const previous = attempts.filter((r: any) => r.question === q.id);
        return (
          <form
            key={q.id}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget,
                v = String(new FormData(f).get("answer"));
              if (!norm(v)) return alert("Digite uma resposta.");
              const hit = Number(norm(v) === norm(q.back)),
                id = f.dataset.attempt || crypto.randomUUID();
              f.dataset.attempt = id;
              wait(true);
              try {
                if (
                  await answer({
                    id,
                    t: 2,
                    sub: q.sub,
                    topic: q.topic,
                    question: q.id,
                    min: 0,
                    total: 1,
                    hit,
                    details: hit ? [] : [{ id, front: q.front, back: q.back }],
                  })
                ) {
                  delete f.dataset.attempt;
                  f.reset();
                  inform({
                    id: q.id,
                    text: hit
                      ? "Resposta correta!"
                      : "Gabarito · " +
                        q.back +
                        ". Erro registrado para revisão e flashcard.",
                  });
                }
              } finally {
                wait(false);
              }
            }}
          >
            <small>
              {q.sub} · {q.topic} ·{" "}
              {previous.filter((x: any) => +x.hit === 1).length}/
              {previous.length} acertos
            </small>
            <label>
              {q.front}
              <input
                name="answer"
                required
                onChange={() => feedback?.id === q.id && inform(null)}
              />
            </label>
            <button disabled={pending}>Conferir resposta</button>
            {feedback?.id === q.id && <p role="status">{feedback.text}</p>}
          </form>
        );
      })}
    </section>
  );
}
