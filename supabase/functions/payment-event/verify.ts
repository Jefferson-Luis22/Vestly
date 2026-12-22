// Node 24 e Deno usam a mesma Web Crypto API nestes testes de contrato.
export async function signedPayment(
  req: Request,
  secret: string,
  now = Date.now(),
) {
  const ids = new URL(req.url).searchParams.getAll("data.id");
  const payment = ids[0];
  const request = req.headers.get("x-request-id");
  const fields = (req.headers.get("x-signature") || "").split(",");
  const parts = new Map<string, string>();
  for (const field of fields) {
    const pair = field.trim().split("=");
    if (pair.length !== 2 || parts.has(pair[0])) throw Error();
    parts.set(pair[0], pair[1]);
  }
  const ts = parts.get("ts"),
    v1 = parts.get("v1");
  if (
    req.method !== "POST" ||
    !secret ||
    ids.length !== 1 ||
    !/^\d{1,24}$/.test(payment) ||
    !request ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(request) ||
    !ts ||
    !/^(?:\d{10}|\d{13})$/.test(ts) ||
    !v1 ||
    !/^[a-fA-F0-9]{64}$/.test(v1) ||
    Math.abs(now - Number(ts) * (ts.length === 10 ? 1000 : 1)) > 300000
  )
    throw Error();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = "id:" + payment + ";request-id:" + request + ";ts:" + ts + ";";
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      key,
      Uint8Array.from(v1.match(/../g)!, (x) => parseInt(String(x), 16)),
      enc.encode(signed),
    ))
  )
    throw Error();
  return payment;
}

function cents(amount: unknown) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) throw Error();
  const n = Math.round(amount * 100);
  if (!Number.isSafeInteger(n) || n < 0 || n / 100 !== amount) throw Error();
  return n;
}

// Somente dados consultados diretamente na API do provedor entram na RPC.
export function paymentEvent(
  p: Record<string, unknown>,
  payment: string,
  collector: string,
  buyer: string,
) {
  const total = cents(p.transaction_amount);
  const refunded = cents(p.transaction_amount_refunded ?? 0);
  if (
    !/^\d+$/.test(collector) ||
    p.live_mode !== false ||
    String(p.id) !== payment ||
    String(p.collector_id) !== collector ||
    p.currency_id !== "BRL" ||
    total === 0 ||
    refunded > total ||
    typeof p.external_reference !== "string" ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(
      p.external_reference,
    ) ||
    typeof p.date_last_updated !== "string" ||
    !Number.isFinite(Date.parse(p.date_last_updated)) ||
    typeof p.status !== "string"
  )
    throw Error();
  // Um estorno parcial exige revisão antes de qualquer nova liberação.
  let status = p.status;
  if (status === "approved" && refunded > 0)
    status = refunded === total ? "refunded" : "in_mediation";
  return {
    id: p.external_reference,
    buyer,
    payment,
    stamp: p.date_last_updated,
    status,
    total,
    currency: p.currency_id,
  };
}
