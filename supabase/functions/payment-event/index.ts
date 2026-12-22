import { admin, secret } from "../_shared/server.ts";
import { paymentEvent, signedPayment } from "./verify.ts";

Deno.serve(async (req) => {
  let payment: string;
  let token: string;
  try {
    payment = await signedPayment(req, secret("MP_WEBHOOK_SECRET"));
    token = secret("MP_TEST_TOKEN");
    if (!token.startsWith("TEST-")) throw Error();
  } catch {
    return new Response(null, { status: 403 });
  }
  try {
    const response = await fetch(
      "https://api.mercadopago.com/v1/payments/" + payment,
      {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!response.ok) return new Response(null, { status: 503 });
    const args = paymentEvent(
      await response.json(),
      payment,
      secret("MP_COLLECTOR_ID"),
      secret("MP_TEST_UID"),
    );
    const { error } = await admin().rpc("payment", { op: "event", args });
    return new Response(null, { status: error ? 409 : 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
});
