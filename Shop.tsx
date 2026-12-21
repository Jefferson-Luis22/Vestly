import React, { useEffect, useState } from "react";
const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function Shop({ db, offer }: any) {
  const [status, S] = useState<any>({}),
    [quote, Q] = useState<any>(null),
    [code, C] = useState(""),
    [msg, M] = useState(""),
    [report, R] = useState<any[]>([]),
    [busy, B] = useState(false);
  const rpc = async (op: string, args = {}) =>
    (await db.rpc("shop", { op, args })).data;
  const load = async () => S((await rpc("status")) || {});
  useEffect(() => {
    if (db) load();
  }, []);
  if (!db) return null;
  async function apply(value: string) {
    C(value);
    Q(null);
    const q = await rpc("quote", { code: value });
    M(
      q
        ? ""
        : "Código inválido, inativo, vencido ou esgotado, ou serviço indisponível. Remova ou corrija o código.",
    );
    Q(q);
  }
  async function pay() {
    B(true);
    try {
      const { data, error } = await db.functions.invoke("checkout", {
        body: { code: quote.code, total: quote.total },
      });
      if (error || !data?.url) throw Error();
      location.assign(data.url);
    } catch {
      M(
        "Checkout de teste indisponível. Consulte o pedido ou confirme novamente o valor.",
      );
      Q(null);
    } finally {
      B(false);
    }
  }
  return (
    <details>
      <summary>Acesso vitalício · consultar pedido</summary>
      <p>{offer}</p>
      <p>Somente homologação. Compras reais desativadas.</p>
      <button onClick={load}>Consultar pedido</button>
      <p>
        {
          (
            {
              pending: "Pendente",
              approved: "Aprovado",
              refunded: "Reembolsado",
              charged_back: "Contestado",
              in_mediation: "Em análise",
            } as any
          )[status.status]
        }
      </p>
      {status.url ? (
        <a href={status.url}>
          Retomar checkout de teste · {money(status.total)}
        </a>
      ) : (
        status.status !== "approved" && (
          <>
            <label>
              Tem um cupom de desconto?
              <input
                value={code}
                onChange={(e) => {
                  C(e.target.value);
                  Q(null);
                }}
              />
            </label>
            <button onClick={() => apply(code)}>Aplicar</button>
            <button onClick={() => apply("")}>
              Remover e usar preço cheio
            </button>
            {quote && (
              <>
                <p>
                  {quote.code} · {money(15990)} − {quote.bp / 100}% (
                  {money(quote.discount)}) = {money(quote.total)}
                </p>
                <button className="primary" disabled={busy} onClick={pay}>
                  Confirmar {money(quote.total)} em teste
                </button>
              </>
            )}
          </>
        )
      )}
      <p role="status">{msg}</p>
      {status.admin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            M(
              (await rpc(
                "coupon",
                Object.fromEntries(new FormData(e.currentTarget)),
              ))
                ? "Cupom salvo"
                : "Confira os campos",
            );
          }}
        >
          <h3>Administração de cupons</h3>
          {["code", "partner", "name", "bp", "cap", "expires"].map((k, i) => (
            <label key={k}>
              {
                [
                  "Código",
                  "ID do divulgador",
                  "Nome",
                  "Pontos-base (1–1500)",
                  "Limite",
                  "Validade UTC",
                ][i]
              }
              <input
                required={i < 4}
                name={k}
                type={i === 5 ? "date" : i >= 3 ? "number" : "text"}
                min={i === 3 || i === 4 ? 1 : undefined}
                max={i === 3 ? 1500 : undefined}
              />
            </label>
          ))}
          <label>
            Estado
            <select name="enabled">
              <option value="true">Ativo</option>
              <option value="false">Inativo</option>
            </select>
          </label>
          <button>Salvar cupom</button>
          <button
            type="button"
            onClick={async () => R((await rpc("report")) || [])}
          >
            Consultar vendas
          </button>
          {report.map((r, i) => (
            <p key={i}>
              {r.partner} · {r.code || "Todos"} · {r.status} · {r.sales} ·{" "}
              {money(r.cents)}
            </p>
          ))}
        </form>
      )}
    </details>
  );
}
