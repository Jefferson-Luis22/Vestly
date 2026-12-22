import React, { useEffect, useState } from "react";
const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const sandbox = (url: unknown): url is string =>
  typeof url === "string" &&
  url.startsWith("https://sandbox.mercadopago.com.br/");
const labels: Record<string, string> = {
  pending: "Pedido pendente",
  approved: "Pagamento aprovado",
  refunded: "Pagamento reembolsado",
  charged_back: "Pagamento contestado",
  in_mediation: "Pagamento em análise",
};
type Price = { code: string | null; total: number };
type Quote = Price & { bp: number; discount: number };
type Order = Price & {
  admin: boolean;
  status: string | null;
  entitled: boolean;
  url: string | null;
  waiting: boolean;
  preparing: boolean;
};
type Report = {
  partner: string | null;
  code: string | null;
  status: string;
  sales: number;
  cents: number;
};

export function Shop({ db, offer }: any) {
  const [status, S] = useState<Order | null>(null),
    [quote, Q] = useState<Quote | null>(null),
    [code, C] = useState(""),
    [msg, M] = useState(""),
    [report, R] = useState<Report[]>([]),
    [busy, B] = useState(false);
  const rpc = async (op: string, args = {}) => {
    try {
      const { data, error } = await db.rpc("shop", { op, args });
      return error ? null : data;
    } catch {
      return null;
    }
  };
  async function load() {
    B(true);
    Q(null);
    R([]);
    const order = await rpc("status");
    S(order);
    M(order ? "" : "Não foi possível consultar o pedido. Tente novamente.");
    B(false);
  }
  useEffect(() => {
    if (db) void load();
  }, [db]);
  if (!db) return null;
  async function apply(value: string) {
    B(true);
    C(value);
    Q(null);
    const q = await rpc("quote", { code: value });
    M(
      q
        ? ""
        : "Cupom indisponível ou serviço offline. Confira o código ou use o preço cheio.",
    );
    Q(q);
    B(false);
  }
  async function pay(price: Price) {
    B(true);
    try {
      const { data, error } = await db.functions.invoke("checkout", {
        body: { code: price.code, total: price.total },
      });
      if (error || !sandbox(data?.url)) throw Error();
      location.assign(data.url);
    } catch {
      Q(null);
      S(null);
      M(
        "Checkout de teste indisponível. Consulte o pedido antes de tentar novamente.",
      );
    } finally {
      B(false);
    }
  }
  return (
    <details>
      <summary>Acesso vitalício · consultar pedido</summary>
      <p>{offer}</p>
      <p>Somente homologação. Compras reais desativadas.</p>
      <button disabled={busy} onClick={load}>
        Consultar pedido
      </button>
      <div role="status">
        {busy ? "Aguarde…" : msg}
        {status?.status && (
          <p>
            {labels[status.status] || "Verifique o pedido"} ·{" "}
            {money(status.total)}
          </p>
        )}
        {status?.entitled && <p>Acesso de teste confirmado pelo servidor.</p>}
      </div>
      {status?.status === "pending" ? (
        status.waiting ? (
          <p>Aguardando confirmação do pagamento. Evite pagar novamente.</p>
        ) : status.preparing ? (
          <p>Preparando o checkout. Consulte de novo em até 90 segundos.</p>
        ) : sandbox(status.url) ? (
          <a href={status.url} rel="noreferrer">
            Retomar checkout de teste · {money(status.total)}
          </a>
        ) : (
          <button disabled={busy} onClick={() => pay(status)}>
            Retomar pedido de teste · {money(status.total)}
          </button>
        )
      ) : (
        status &&
        !status.entitled &&
        !["approved", "in_mediation"].includes(status.status ?? "") && (
          <>
            <label>
              Cupom de desconto (opcional)
              <input
                disabled={busy}
                maxLength={32}
                autoCapitalize="characters"
                value={code}
                onChange={(e) => {
                  C(e.target.value);
                  Q(null);
                  M("");
                }}
              />
            </label>
            <button disabled={busy || !code.trim()} onClick={() => apply(code)}>
              Aplicar
            </button>
            <button disabled={busy} onClick={() => apply("")}>
              {code ? "Remover e usar preço cheio" : "Usar preço cheio"}
            </button>
            {quote && (
              <>
                {quote.code && (
                  <p>
                    Cupom {quote.code} · {quote.bp / 100}% de desconto (
                    {money(quote.discount)})
                  </p>
                )}
                <p>Total em pagamento único · {money(quote.total)}</p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => pay(quote)}
                >
                  Confirmar {money(quote.total)} em teste
                </button>
              </>
            )}
          </>
        )
      )}
      {status?.admin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            B(true);
            M(
              (await rpc("coupon", values))
                ? "Cupom salvo."
                : "Confira os campos e a permissão de administrador.",
            );
            B(false);
          }}
        >
          <h3>Administração de cupons</h3>
          <p>
            Salvar com o mesmo código atualiza o cupom. Cada 100 pontos-base
            equivale a 1%.
          </p>
          {["code", "partner", "name", "bp", "cap", "expires"].map((k, i) => (
            <label key={k}>
              {
                [
                  "Código",
                  "ID do divulgador",
                  "Nome",
                  "Pontos-base (1–1500)",
                  "Limite de reservas",
                  "Vence às 00h UTC de",
                ][i]
              }
              <input
                required={i < 4}
                disabled={busy}
                name={k}
                maxLength={i === 0 ? 32 : undefined}
                type={i === 5 ? "date" : i >= 3 ? "number" : "text"}
                min={i === 3 || i === 4 ? 1 : undefined}
                max={i === 3 ? 1500 : undefined}
              />
            </label>
          ))}
          <label>
            Estado
            <select name="enabled" disabled={busy}>
              <option value="true">Ativo</option>
              <option value="false">Inativo</option>
            </select>
          </label>
          <button disabled={busy}>Salvar cupom</button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              B(true);
              const data = await rpc("report");
              R(data || []);
              M(
                !data
                  ? "Relatório indisponível."
                  : data.length
                    ? ""
                    : "Nenhum pedido encontrado.",
              );
              B(false);
            }}
          >
            Consultar vendas
          </button>
          {report.map((r, i) => (
            <p key={i}>
              {r.partner ? r.partner + " · " + (r.code || "Subtotal") : "Venda direta"} ·{" "}
              {labels[r.status] || r.status} · {r.sales} · {money(r.cents)}
            </p>
          ))}
        </form>
      )}
    </details>
  );
}
