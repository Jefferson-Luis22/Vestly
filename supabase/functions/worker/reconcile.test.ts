function equal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw Error("Resultado inesperado no worker de teste");
}
const values: Record<string, string> = {
  SUPABASE_URL: "https://sandbox.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "fake",
  MP_TEST_TOKEN: "TEST-fake",
  MP_TEST_UID: crypto.randomUUID(),
  MP_COLLECTOR_ID: "42",
  JOB_SECRET: "job",
};
const order = {
  id: crypto.randomUUID(),
  status: "approved",
  total: 15990,
  payment: "123",
  ticket: crypto.randomUUID(),
  updated: new Date().toISOString(),
};
let handler: (req: Request) => Promise<Response>;
Object.defineProperty(Deno, "serve", {
  value: (fn: typeof handler) => {
    handler = fn;
  },
});
Object.defineProperty(Deno.env, "get", { value: (k: string) => values[k] });
const calls: string[] = [],
  outcomes: string[] = [];
let offline = false;
globalThis.fetch = async (input, init) => {
  const u = new URL(String(input));
  calls.push(u.pathname);
  if (
    u.host === "api.mercadopago.com" &&
    u.pathname === "/v1/payments/search"
  ) {
    equal(u.searchParams.get("external_reference"), order.id);
    if (offline) throw Error("offline");
    return Response.json({
      paging: { total: 1 },
      results: [
        {
          live_mode: false,
          collector_id: 42,
          id: 123,
          status: "approved",
          external_reference: order.id,
          currency_id: "BRL",
          date_last_updated: order.updated,
          transaction_amount: 159.9,
        },
      ],
    });
  }
  equal(u.host, "sandbox.invalid");
  if (u.pathname.endsWith("/next_payment_check")) return Response.json(order);
  if (u.pathname.endsWith("/finish_payment_check")) {
    const data = JSON.parse(String(init?.body));
    equal(data.snapshot, order);
    outcomes.push(data.outcome);
    return Response.json(true);
  }
  throw Error("unexpected request");
};
await import("./index.ts");
const run = (job: string) =>
  handler(
    new Request("https://sandbox.invalid/worker", {
      method: "POST",
      headers: { "x-job": job },
    }),
  );
equal((await run("wrong")).status, 403);
equal((await run("job")).status, 200);
equal(calls.length, 0);
values.MP_TEST_RECONCILE = "enabled";
await run("job");
offline = true;
await run("job");
equal(outcomes, ["matched", "unavailable"]);
equal(calls.length, 6);
console.log("Worker Deno OK");
