import React from "react";
import { norm } from "./logic";
export function Practice({ subs, questions, add, answer }: any) {
  return (
    <section>
      <h3>Praticar</h3>
      <details>
        <summary>Cadastrar questão</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await add({
                t: 17,
                id: crypto.randomUUID(),
                ...Object.fromEntries(new FormData(f)),
              })
            )
              f.reset();
          }}
        >
          <label>
            Matéria
            <select name="sub">
              {subs.map((s: string) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Assunto
            <input required name="topic" />
          </label>
          <label>
            Enunciado
            <textarea name="front" required />
          </label>
          <label>
            Gabarito
            <input required name="back" />
          </label>
          <button>Cadastrar</button>
        </form>
      </details>
      <p>
        A resposta deve coincidir com o gabarito. Ignoramos espaços extras e
        maiúsculas.
      </p>
      {questions.map((q: any) => (
        <form
          key={q.id}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget,
              v = String(new FormData(f).get("answer"));
            const hit = Number(norm(v) === norm(q.back)),
              id = f.dataset.attempt || crypto.randomUUID();
            f.dataset.attempt = id;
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
              alert(
                hit
                  ? "Resposta correta!"
                  : "Gabarito: " + q.back + ". Revisão disponível.",
              );
            }
          }}
        >
          <label>
            {q.front}
            <input name="answer" required />
          </label>
          <button>Conferir resposta</button>
        </form>
      ))}
    </section>
  );
}
