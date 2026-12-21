import { admin, bounded, endpoint, secret } from "../_shared/server.ts";
endpoint(async (req, buyer) => {
  const token = secret("MP_TEST_TOKEN"),
    base = new URL(secret("APP_URL"));
  if (
    !token.startsWith("TEST-") ||
    secret("MP_TEST_UID") !== buyer ||
    base.origin !== secret("APP_ORIGIN")
  )
    throw Error();
  const { code, total } = JSON.parse(
    new TextDecoder().decode(await bounded(req, 1024)),
  );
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
    op: "reserve",
    args: { buyer, code, total },
  });
  if (!o) throw Error();
  if (o.checkout) return { url: o.checkout };
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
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
    args: { id: o.id, buyer, url },
  });
  if (!link.data) throw Error();
  return { url: link.data };
});
