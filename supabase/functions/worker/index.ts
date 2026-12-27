import { comparePayment } from "./reconcile.ts";
import push from "npm:web-push@3.6.7";
import { admin, secret } from "../_shared/server.ts";
import { due } from "./due.ts";
Deno.serve(async (req) => {
  if (
    req.method !== "POST" ||
    req.headers.get("x-job") !== secret("JOB_SECRET")
  )
    return new Response(null, { status: 403 });
  const u = Deno.env.get("PUSH_TEST_UID"),
    db = admin();
  if (Deno.env.get("MP_TEST_RECONCILE") === "enabled") {
    try {
      const buyer = secret("MP_TEST_UID");
      const { data: snapshot, error } = await db.rpc("next_payment_check", {
        test_user: buyer,
      });
      if (error) throw Error();
      if (snapshot) {
        const outcome = await comparePayment(
          snapshot,
          secret("MP_TEST_TOKEN"),
          secret("MP_COLLECTOR_ID"),
          buyer,
        );
        const result = await db.rpc("finish_payment_check", {
          snapshot,
          outcome,
        });
        if (result.error || !result.data) throw Error();
        console.log({ reconciliation: outcome });
      }
    } catch {
      // A indisponibilidade do provedor não deve interromper notificações.
      console.error("Falha na conferência de pagamento de teste");
    }
  }
  if (!u) return Response.json({ enabled: false });
  const read = async () =>
    (await db.from("vestly").select("payload").eq("owner", u).single()).data
      ?.payload;
  const doc = await read();
  let sent = 0,
    failed = 0;
  if (doc?.zone)
    for (const tag_key of due(doc, Date.now()).slice(0, 10)) {
      const { data, error } = await db.rpc("dispatch", { u, tag_key });
      if (error) throw Error("queue");
      for (const { id, sub } of data || []) {
        let outcome = 200;
        const fresh = await read();
        if (!fresh?.zone || !due(fresh, Date.now()).includes(tag_key)) continue;
        try {
          await push.sendNotification(
            sub,
            JSON.stringify({ tag: "vestly-day" }),
            {
              TTL: 120,
              vapidDetails: {
                subject: secret("VAPID_CONTACT"),
                publicKey: secret("VAPID_PUBLIC"),
                privateKey: secret("VAPID_PRIVATE"),
              },
            },
          );
          sent++;
        } catch (e) {
          outcome = Number((e as { statusCode?: number }).statusCode) || 500;
          failed++;
        }
        await db.rpc("dispatch", { u, tag_key, device_id: id, outcome });
      }
    }
  console.log({ sent, failed });
  return Response.json({ sent, failed });
});
