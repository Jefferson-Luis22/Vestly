import { comparePayment } from "./supabase/functions/worker/reconcile.ts";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHmac, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import {
  paymentEvent,
  signedPayment,
} from "./supabase/functions/payment-event/verify.ts";

const secret = randomBytes(32).toString("hex"),
  now = 1790000000000;
function request(ts = now / 1000, change = {}) {
  const v1 = createHmac("sha256", secret)
    .update(`id:123;request-id:req-1;ts:${ts};`)
    .digest("hex");
  return new Request("https://example.test/?data.id=" + (change.id ?? "123"), {
    method: "POST",
    headers: {
      "x-request-id": change.request ?? "req-1",
      "x-signature": change.signature ?? `ts=${ts},v1=${v1}`,
    },
  });
}
for (const ts of [now, now / 1000])
  assert.equal(await signedPayment(request(ts), secret, now), "123");
for (const req of [
  request(now - 301000),
  request(now + 301000),
  request(undefined, { id: "124" }),
  request(undefined, { id: "123&data.id=123" }),
  request(undefined, { request: "req-2" }),
  request(undefined, { signature: "ts=1,v1=2" }),
])
  await assert.rejects(signedPayment(req, secret, now));
await assert.rejects(signedPayment(request(), secret + "x", now));
console.log(
  "Assinatura do webhook, janela temporal e integridade da requisição OK",
);

const db = new PGlite();
const buyer = crypto.randomUUID(),
  other = crypto.randomUUID();
const sql = (file) => readFileSync("supabase/" + file, "utf8");
const migration = "20261201001100_checkout.sql";
await db.exec(`create role service_role; create role anon; create role authenticated;
  create schema auth; create schema vestly_private;
  revoke all on schema vestly_private from public,anon,authenticated;
  create table auth.users(id uuid primary key);
  insert into auth.users values ('${buyer}'),('${other}');
  create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;`);
for (const file of [
  "20261201000500_limits.sql",
  "20261201000800_shop.sql",
  migration,
])
  await db.exec(sql("migrations/" + file));
const run = async (query, params = []) =>
  (await db.query(query, params)).rows[0].v;
const payment = (op, args) =>
  run("select payment($1,$2) v", [op, JSON.stringify(args)]);
const shop = (op, args = {}) =>
  run("select shop($1,$2) v", [op, JSON.stringify(args)]);
const access = () => run("select has_lifetime_access() v");
const user = async (uid) =>
  db.exec(`set role authenticated;set app.uid='${uid}'`);
const server = () => db.exec("set role service_role");
const coupon = {
  code: "INDICA",
  partner: "p",
  name: "Teste",
  bp: 1500,
  cap: 1,
  enabled: true,
};
const buy = { buyer, code: coupon.code, total: 13592 };
await db.exec(`select vestly_private.set_admin('${other}',true);set role anon`);
await assert.rejects(access(), /permission denied/);
await user(buyer);
await assert.rejects(shop("coupon", coupon));
await assert.rejects(shop("report"));
await assert.rejects(payment("prepare", buy), /permission denied/);
await assert.rejects(
  db.exec("select * from vestly_private.payment_attempts"),
  /permission denied/,
);
assert.equal(await access(), false);
await user(other);
assert.equal((await shop("status")).admin, true);
await shop("coupon", { ...coupon, enabled: false });
assert.equal(await shop("quote", coupon), null);
await shop("coupon", { ...coupon, expires: "2020-01-01" });
assert.equal(await shop("quote", coupon), null);
await shop("coupon", coupon);
assert.equal((await shop("quote")).total, 15990);
assert.equal((await shop("quote", coupon)).total, 13592);
await server();
await assert.rejects(payment("prepare", { ...buy, total: 1599 }), /Reconfirme/);
const order = await payment("prepare", buy);
await assert.rejects(payment("prepare", buy), /preparação/);
await assert.rejects(
  payment("reserve", { ...buy, buyer: other }),
  /Cupom indisponível/,
);
const link = {
  id: order.id,
  buyer,
  lease: order.lease,
  url: "https://sandbox.mercadopago.com.br/teste",
};
await assert.rejects(
  payment("link", { ...link, lease: crypto.randomUUID() }),
  /Preferência/,
);
await assert.rejects(
  payment("link", { ...link, url: "https://example.test" }),
  /Preferência/,
);
assert.equal(await payment("link", link), link.url);
assert.equal((await payment("prepare", buy)).checkout, link.url);
await user(buyer);
assert.equal((await shop("status")).url, link.url);
assert.equal(await access(), false);
await user(other);
assert.equal((await shop("status")).url, null);
console.log("Permissões, R$ 159,90, desconto, limite e preferência única OK");

const p = {
  id: 123,
  collector_id: 42,
  live_mode: false,
  currency_id: "BRL",
  external_reference: order.id,
  status: "approved",
  transaction_amount: 135.92,
  date_last_updated: new Date(now).toISOString(),
};
const event = paymentEvent(p, "123", "42", buyer);
for (const update of [
  { live_mode: true },
  { id: 456 },
  { collector_id: 10 },
  { currency_id: "USD" },
  { transaction_amount: 135.921 },
  { external_reference: "" },
  { date_last_updated: "" },
])
  assert.throws(() => paymentEvent({ ...p, ...update }, "123", "42", buyer));
assert.equal(
  paymentEvent({ ...p, transaction_amount_refunded: 1 }, "123", "42", buyer)
    .status,
  "in_mediation",
);
const change = (status, ms, overrides = {}) =>
  payment("event", {
    ...event,
    stamp: new Date(now + ms).toISOString(),
    status,
    ...overrides,
  });
await server();
for (const update of [
  { status: null },
  { currency: "USD" },
  { total: 1 },
  { payment: null },
  { buyer: other },
])
  await assert.rejects(payment("event", { ...event, ...update }));
await change("in_process", -3000, { payment: "122" });
await assert.rejects(payment("prepare", buy), /Aguarde/);
await user(buyer);
assert.equal((await shop("status")).url, null);
assert.equal(await access(), false);
await server();
await change("rejected", -2000, { payment: "122" });
assert.equal((await payment("prepare", buy)).id, order.id);
await change("pending", -1000);
assert.equal(await payment("event", event), true);
assert.equal(await payment("event", event), false);
assert.equal(await change("refunded", -500), false);
await assert.rejects(payment("prepare", buy), /Acesso ativo/);
await user(buyer);
assert.equal(await access(), true);
assert.equal((await shop("status")).entitled, true);
await user(other);
assert.equal(await access(), false);
assert.equal((await shop("report")).find((r) => r.code === "INDICA").sales, 1);
await server();
const second = await payment("reserve", { buyer: other, total: 15990 });
await assert.rejects(
  change("approved", 1000, { id: second.id, buyer: other, total: 15990 }),
  /já vinculado/,
);
await user(other);
assert.equal(
  (await shop("report")).filter((r) => r.partner === null).length,
  1,
);
await server();
await change("in_mediation", 1000);
await assert.rejects(payment("prepare", buy), /Aguarde/);
await user(buyer);
assert.equal(await access(), false);
await server();
await change("approved", 2000);
await change("refunded", 3000);
assert.equal(await change("approved", 4000), false);
await user(buyer);
assert.equal(await access(), false);
assert.equal((await shop("status")).status, "refunded");
console.log(
  "Aprovação financeira, duplicatas, isolamento, contestação e estorno OK",
);
await db.exec("reset role");
await db.exec(sql("rollback/" + migration));
await user(buyer);
assert.equal((await shop("status")).status, "refunded");
await db.exec("reset role");
await db.exec(sql("migrations/" + migration));
await user(buyer);
assert.equal(await access(), false);
const audit = "20261201001300_reconciliation.sql";
await db.exec("reset role");
await db.exec(sql("migrations/" + audit));
const next = () => run("select next_payment_check($1) v", [buyer]);
const finish = (snap, outcome) =>
  run("select finish_payment_check($1,$2) v", [JSON.stringify(snap), outcome]);
const reasons = async () =>
  (await db.query("select reason from vestly_private.payment_review")).rows.map(
    (r) => r.reason,
  );
await user(other);
await assert.rejects(next(), /permission denied/);
await assert.rejects(finish({}, "matched"), /permission denied/);
await assert.rejects(reasons(), /permission denied/);
await server();
assert.equal(await next(), null);
await db.exec(
  "reset role;update vestly_private.orders set created=now()-interval '30 minutes'",
);
await server();
const snap = await next();
assert.equal(snap.id, order.id);
assert.equal(await next(), null);
const current = {
  ...p,
  status: "refunded",
  date_last_updated: new Date(now + 3000).toISOString(),
};
const compare = (results, total = results.length) =>
  comparePayment(snap, "TEST-fake", "42", buyer, async (url, opts) => {
    assert.equal(url.origin, "https://api.mercadopago.com");
    assert.equal(url.searchParams.get("external_reference"), order.id);
    assert.equal(opts.redirect, "error");
    return Response.json({ paging: { total }, results });
  });
assert.equal(await compare([current]), "matched");
assert.equal(await compare([p]), "different");
assert.equal(await compare([]), "missing");
assert.equal(await compare([current], 2), "multiple");
assert.equal(await compare([{ ...current, live_mode: true }]), "invalid");
assert.equal(await compare([{ ...current, transaction_amount: 1 }]), "invalid");
assert.equal(
  await compare([{ ...current, external_reference: other }]),
  "invalid",
);
assert.equal(
  await comparePayment(snap, "TEST-x", "42", buyer, async () => {
    throw Error();
  }),
  "unavailable",
);
await assert.rejects(
  comparePayment(snap, "live", "42", buyer, async () => assert.fail()),
  /inválida/,
);
assert.equal(
  await finish({ ...snap, ticket: crypto.randomUUID() }, "matched"),
  false,
);
assert.equal(await finish({ ...snap, status: "approved" }, "matched"), false);
assert.equal(await finish(snap, "different"), true);
assert.equal(await finish(snap, "matched"), false);
await db.exec("reset role");
assert.deepEqual(await reasons(), ["different"]);
await db.exec(
  "update vestly_private.payment_checks set started=now()-interval '2 hours'",
);
await server();
const again = await next();
assert.equal(await finish(again, "matched"), true);
await db.exec("reset role");
assert.deepEqual(await reasons(), []);
await db.exec(sql("rollback/" + audit));
await db.exec(sql("migrations/" + audit));
assert.equal(
  await run("select count(*)::int v from vestly_private.payment_checks"),
  1,
);
await user(buyer);
assert.equal(await access(), false);
assert.equal((await shop("status")).status, "refunded");
console.log("Conferência de teste, fila privada, limites e reversão OK");
await db.close();
console.log("Rollback e reaplicação sem perder o pedido OK");
