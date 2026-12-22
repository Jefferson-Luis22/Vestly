import React, { useState } from "react";
import {
  exportAnki,
  maxAnkiBytes,
  newCards,
  parseAnki,
  type TextCard,
} from "./anki";

export function AnkiTransfer({
  items,
  cards,
  subs,
  today,
  commit,
}: {
  items: TextCard[];
  cards: TextCard[];
  subs: string[];
  today: string;
  commit: (cards: TextCard[]) => Promise<boolean>;
}) {
  const [preview, setPreview] = useState<TextCard[]>([]);
  const [message, status] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = newCards(preview, cards);
  async function load(file?: File) {
    setPreview([]);
    status("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > maxAnkiBytes)
        throw Error("Selecione até 1 MB de texto UTF-8.");
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      setPreview(parseAnki(text, "Anki"));
    } catch (e) {
      status(
        e instanceof TypeError
          ? "Selecione texto em UTF-8."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([exportAnki(items)], { type: "text/plain;charset=utf-8" }),
    );
    link.download = "Vestly-" + today + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  return (
    <section>
      <details>
        <summary>Importar ou exportar para Anki</summary>
        <p>
          Use notas básicas em texto UTF-8, com frente e verso separados por
          tabulação. O baralho é opcional. Imagens, HTML, arquivos .apkg,
          histórico e agendamento ficam de fora.
        </p>
        <button type="button" onClick={download} disabled={!items.length}>
          Exportar cartões filtrados ({items.length})
        </button>
        <label>
          Importar texto do Anki
          <input
            type="file"
            accept=".txt,.tsv,.csv"
            disabled={busy}
            onChange={(e) => {
              void load(e.currentTarget.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
        {preview.length > 0 && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pending.length || busy) return;
              const form = new FormData(e.currentTarget);
              const topic = String(form.get("topic")).trim();
              if (!topic) return status("Informe um conteúdo para os cartões.");
              setBusy(true);
              try {
                if (
                  await commit(
                    pending.map((c) => ({
                      ...c,
                      sub: String(form.get("sub")),
                      topic,
                      t: 5,
                      id: crypto.randomUUID(),
                      date: today,
                    })),
                  )
                ) {
                  status(pending.length + " cartões importados para revisão.");
                  setPreview([]);
                } else
                  status(
                    "Não foi possível salvar. Revise a conexão e o espaço disponível.",
                  );
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>
              {pending.length} novos · {preview.length - pending.length}{" "}
              repetidos. A revisão começa hoje.
            </p>
            {pending.slice(0, 3).map((c, i) => (
              <p key={i}>
                {c.deck} · {c.front.slice(0, 100)} → {c.back.slice(0, 100)}
              </p>
            ))}
            <label>
              Disciplina dos cartões
              <select name="sub">
                {subs.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Conteúdo dos cartões
              <input
                name="topic"
                required
                maxLength={150}
                defaultValue={preview[0].deck}
              />
            </label>
            <div className="line">
              <button disabled={!pending.length || busy} className="primary">
                Confirmar importação
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPreview([])}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
        <p role="status">{message}</p>
      </details>
    </section>
  );
}
