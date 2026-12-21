import React, { useState } from "react";
export function PdfInput({ db, accept }: any) {
  const [status, S] = useState(""),
    [items, I] = useState<any[]>([]),
    [busy, B] = useState(false);
  async function read(f: File) {
    if (!f || busy) return;
    if (!db || f.size > 5000000 || f.type !== "application/pdf")
      return S("Use um PDF válido em uma conta de teste online.");
    if (
      !confirm(
        "Enviar este PDF ao Supabase e o texto à OpenAI para extrair conteúdos?",
      )
    )
      return;
    B(true);
    I([]);
    try {
      S("Lendo PDF");
      const bytes = await f.arrayBuffer();
      S("Identificando matérias e assuntos");
      const { data, error } = await db.functions.invoke("extract", {
        body: bytes,
        headers: { "Content-Type": "application/pdf" },
      });
      if (error || !data?.length) throw Error();
      I(data);
      S(
        "Confira as páginas e corrija o resumo na próxima etapa antes da prévia.",
      );
    } catch {
      S(
        "Extração indisponível. Confira a configuração ou use outro PDF com texto, sem senha. Você também pode digitar a lista.",
      );
    } finally {
      B(false);
    }
  }
  return (
    <details
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        read(e.dataTransfer.files[0]);
      }}
    >
      <summary>Tenho um PDF</summary>
      <p>
        Teste autorizado · até 5 MB, 30 páginas e 40 mil caracteres. O Supabase
        processa em memória e envia o texto à OpenAI. Até 3 leituras por dia.
        Evite dados pessoais.
      </p>
      <label>
        Arraste ou escolha um PDF
        <input
          disabled={busy}
          type="file"
          accept="application/pdf"
          onChange={(e) => read(e.target.files![0])}
        />
      </label>
      <p role="status">{status}</p>
      {items.map((x, i) => (
        <p key={i}>
          Pág. {x.page} · {x.subject} · {x.topic} · Data{" "}
          {x.date || "não informada"} · Carga {x.workload || "não informada"} ·
          Prioridade {x.priority || "não informada"}
        </p>
      ))}
      {!!items.length && (
        <button
          onClick={() =>
            accept(items.map((x) => x.subject + " | " + x.topic).join("\n"))
          }
        >
          Usar lista editável
        </button>
      )}
    </details>
  );
}
