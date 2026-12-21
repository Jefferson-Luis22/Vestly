import React, { useState, useMemo } from "react";
import { parseDeck, deckText } from "./transfer";
export function DeckTools({ cards, items, subs, insert, busy }: any) {
  const [raw, setRaw] = useState(""),
    [name, setName] = useState("Geral"),
    [sub, setSub] = useState(subs[0]),
    [error, setError] = useState("");
  const preview = useMemo(() => {
    try {
      return raw ? parseDeck(raw, name, cards) : null;
    } catch {
      return null;
    }
  }, [raw, name, cards]);
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([deckText(items)], { type: "text/plain;charset=utf-8" }),
    );
    link.download = "Vestly-Anki.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return (
    <section>
      <details>
        <summary style={{ cursor: "pointer", fontWeight: 650 }}>
          Importar ou exportar flashcards · Anki
        </summary>
        <p>
          Exporte as notas do Anki como texto simples. Aceitamos TXT, TSV e CSV
          em UTF-8 com frente e verso. A troca inclui texto e baralho, sem
          imagens, áudio ou histórico de revisão.
        </p>
        <label>
          Importar arquivo
          <input
            type="file"
            accept=".txt,.tsv,.csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setRaw("");
              setError("");
              if (!/\.(txt|csv|tsv)$/i.test(file.name) || file.size > 5000000)
                return setError("Escolha um TXT, CSV ou TSV de até 5 MB.");
              try {
                const text = new TextDecoder("utf-8", { fatal: true }).decode(
                  await file.arrayBuffer(),
                );
                if (!text.trim()) throw Error();
                setRaw(text);
                setName(file.name.replace(/\.[^.]+$/, ""));
              } catch {
                setError("Verifique se o arquivo contém texto em UTF-8.");
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {raw && (
          <>
            <div className="two">
              <label>
                Baralho para linhas sem nome
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Disciplina
                <select value={sub} onChange={(e) => setSub(e.target.value)}>
                  {subs.map((x: string) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            {!preview ? (
              <p>Confira o fechamento das aspas.</p>
            ) : (
              <>
                <p>
                  {preview.cards.length} novos · {preview.duplicate} repetidos ·{" "}
                  {preview.invalid} incompletos
                </p>
                {preview.cards.slice(0, 2).map((x, i) => (
                  <p key={i}>
                    <small>{x.deck}</small>
                    <br />
                    <b>{x.front.slice(0, 110)}</b> → {x.back.slice(0, 110)}
                  </p>
                ))}
                <button
                  className="primary"
                  disabled={busy || !preview.cards.length}
                  onClick={async () => {
                    if (await insert(preview.cards, sub)) setRaw("");
                  }}
                >
                  Importar {preview.cards.length} cartões
                </button>
              </>
            )}
            <button onClick={() => setRaw("")}>Cancelar</button>
          </>
        )}
        <p>A exportação usa o baralho e a busca selecionados abaixo.</p>
        <button disabled={!items.length} onClick={download}>
          Exportar para Anki · {items.length} cartões
        </button>
      </details>
    </section>
  );
}
