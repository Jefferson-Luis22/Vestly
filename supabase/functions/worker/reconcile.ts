import { paymentEvent } from "../payment-event/verify.ts";

type Snapshot = {
  id: string;
  payment: string | null;
  total: number;
  status: string;
  updated: string | null;
};
export async function comparePayment(
  order: Snapshot,
  token: string,
  collector: string,
  buyer: string,
  request = fetch,
) {
  if (!token.startsWith("TEST-") || !/^\d+$/.test(collector) || !buyer)
    throw Error("Configuração de teste inválida");
  const url = new URL("https://api.mercadopago.com/v1/payments/search");
  url.searchParams.set("external_reference", order.id);
  url.searchParams.set("limit", "2");
  let data;
  try {
    const response = await request(url, {
      redirect: "error",
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return "unavailable";
    data = await response.json();
  } catch {
    return "unavailable";
  }
  if (
    !Array.isArray(data?.results) ||
    !Number.isSafeInteger(data?.paging?.total) ||
    data.paging.total < 0
  )
    return "invalid";
  if (data.paging.total > 1 || data.results.length > 1) return "multiple";
  if (data.results.length !== data.paging.total) return "invalid";
  if (!data.results.length) return "missing";
  const p = data.results[0];
  if (
    !/^\d{1,24}$/.test(String(p?.id)) ||
    (typeof p.id === "number" && !Number.isSafeInteger(p.id))
  )
    return "invalid";
  try {
    const ev = paymentEvent(p, String(p.id), collector, buyer);
    if (ev.id !== order.id || ev.total !== order.total) return "invalid";
    return ev.payment === order.payment &&
      ev.status === order.status &&
      order.updated &&
      Date.parse(ev.stamp) === Date.parse(order.updated)
      ? "matched"
      : "different";
  } catch {
    return "invalid";
  }
}
