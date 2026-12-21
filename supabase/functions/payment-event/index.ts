import { admin, secret } from "../_shared/server.ts";
Deno.serve(async (req) => {
  try {
    const payment = new URL(req.url).searchParams.get("data.id"),
      request = req.headers.get("x-request-id");
    const { ts, v1 } = Object.fromEntries(
      (req.headers.get("x-signature") || "")
        .split(",")
        .map((x) => x.trim().split("=")),
    );
    if (
      req.method !== "POST" ||
      !payment ||
      !/^\d+$/.test(payment) ||
      !request ||
      !/^\d{10,13}$/.test(ts) ||
      !/^[a-fA-F0-9]{64}$/.test(v1) ||
      Math.abs(Date.now() - Number(ts) * (ts.length === 10 ? 1000 : 1)) > 300000
    )
      throw Error();
    const enc = new TextEncoder(),
      key = await crypto.subtle.importKey(
        "raw",
        enc.encode(secret("MP_WEBHOOK_SECRET")),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
      );
    const signed =
      "id:" + payment + ";request-id:" + request + ";ts:" + ts + ";";
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        key,
        Uint8Array.from(v1.match(/../g)!, (x) => parseInt(String(x), 16)),
        enc.encode(signed),
      ))
    )
      throw Error();
    const token = secret("MP_TEST_TOKEN");
    if (!token.startsWith("TEST-")) throw Error();
    const response = await fetch(
      "https://api.mercadopago.com/v1/payments/" + payment,
      { headers: { Authorization: "Bearer " + token } },
    );
    if (!response.ok) return new Response(null, { status: 503 });
    const p = await response.json();
    if (
      p.live_mode !== false ||
      String(p.id) !== payment ||
      String(p.collector_id) !== secret("MP_COLLECTOR_ID") ||
      !p.external_reference
    )
      throw Error();
    const { error } = await admin().rpc("payment", {
      op: "event",
      args: {
        id: p.external_reference,
        buyer: secret("MP_TEST_UID"),
        payment,
        stamp: p.date_last_updated,
        status: p.status,
        total: Math.round(p.transaction_amount * 100),
        currency: p.currency_id,
      },
    });
    return new Response(null, { status: error ? 409 : 200 });
  } catch {
    return new Response(null, { status: 403 });
  }
});
