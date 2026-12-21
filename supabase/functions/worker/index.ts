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
