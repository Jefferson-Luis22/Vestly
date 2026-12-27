import { admin, bounded, endpoint, secret } from "../_shared/server.ts";
endpoint(async (req, buyer) => {
  const token = secret("MP_TEST_TOKEN"),
    base = new URL(secret("APP_URL"));
  if (
    !token.startsWith("TEST-") ||
    secret("MP_TEST_UID") !== buyer ||
    base.origin !== secret("APP_ORIGIN") ||
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw Error();
  const { code, total } = JSON.parse(
    new TextDecoder().decode(await bounded(req, 1024)),
  );
  if (
    !Number.isInteger(total) ||
    total < 13592 ||
    total > 15990 ||
    (code != null &&
      (typeof code !== "string" || !/^[A-Z0-9_-]{1,32}$/.test(code)))
  )
    throw Error();
  const db = admin();
  if (
    !(
      await db.rpc("take_quota", {
        u: buyer,
        feature_name: "checkout",
        maximum: 10,
      })
    ).data
  )
    throw Error();
  const { data: o } = await db.rpc("payment", {
    op: "prepare",
    args: { buyer, code, total },
  });
  if (!o) throw Error();
  if (o.checkout) {
    if (!o.checkout.startsWith("https://sandbox.mercadopago.com.br/"))
      throw Error();
    return { url: o.checkout };
  }
  if (!o.lease) throw Error();
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "X-Idempotency-Key": o.id,
    },
    body: JSON.stringify({
      external_reference: o.id,
      items: [
        {
          id: o.id,
          title: "Vestly vitalício",
          quantity: 1,
          currency_id: "BRL",
          unit_price: o.total / 100,
        },
      ],
      back_urls: { success: base.href, pending: base.href, failure: base.href },
      notification_url: secret("SUPABASE_URL") + "/functions/v1/payment-event",
    }),
  });
  const url = (await res.json()).sandbox_init_point;
  if (!res.ok || !url?.startsWith("https://sandbox.mercadopago.com.br/"))
    throw Error();
  const link = await db.rpc("payment", {
    op: "link",
    args: { id: o.id, buyer, url, lease: o.lease },
  });
  if (!link.data) throw Error();
  return { url: link.data };
});
