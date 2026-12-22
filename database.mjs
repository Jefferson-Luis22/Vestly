import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
await db.exec(`create role service_role;create role anon;create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('iat',floor(extract(epoch from now()))) $$;`);
await db.exec(
  "create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[])",
);
const check = () => db.exec(readFileSync("supabase/ops/check.sql", "utf8"));
await check();
if (process.env.LEGACY) {
  for (const f of ["setup", "storage"])
    await db.exec(readFileSync("supabase/" + f + ".sql", "utf8"));
  await db.exec(
    `insert into vestly(owner,payload) select id,'{"p":{"name":"Teste"},"rows":[{"t":5},{"t":6},{"t":1},{"t":2,"min":35}],"extra":["Teste"]}' from auth.users`,
  );
}
import { readdirSync } from "node:fs";
const account = "20261201001200_account.sql";
for (const f of readdirSync("supabase/migrations")
  .sort()
  .filter((f) => f < account))
  await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
await check();
await db.exec(
  readFileSync("supabase/migrations/20261201000100_base.sql", "utf8"),
);
const migrateAccount = (dir) =>
  db.exec(readFileSync("supabase/" + dir + "/" + account, "utf8"));
for (const f of readdirSync("supabase/migrations")
  .sort()
  .filter((f) => f >= account))
  await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
await check();
if (process.env.LEGACY) {
  assert.equal(
    (
      await db.query(
        "select * from vestly where payload->'rows'->3->>'min'='35'",
      )
    ).rows.length,
    2,
  );
  await db.exec("delete from vestly");
}
await db.exec(
  `set role authenticated;set app.uid='${a}';insert into vestly(payload) values ('{"rows":[{"id":"x","t":1}]}')`,
);
const rpc = async (action, id = a) =>
  (
    await db.query("select study($1,$2) v", [
      action,
      JSON.stringify({
        id,
        sub: "A",
        topic: "X",
        limit: 60,
        zone: "UTC",
        block: "x",
      }),
    ])
  ).rows[0].v;
const rooms = async (op, args = {}) =>
  (await db.query("select rooms($1,$2) v", [op, JSON.stringify(args)])).rows[0]
    .v;
for (const title of ["A", "B"]) {
  const room = await rooms("create", { title, nick: "Um" });
  await rooms("privacy", {
    room,
    visible: false,
    subject: false,
    ranking: true,
  });
}
await db.exec(
  "reset role;update vestly_private.members set since=now()-interval '1 day';set role authenticated",
);
assert.equal((await rpc("start")).id, a);
assert.equal((await rpc("start", b)).id, a);
for (const m of [20, 15]) {
  await db.exec(
    `reset role;update vestly_private.sessions set running=now()-interval '${m} minutes';set role authenticated`,
  );
  await rpc(m === 20 ? "pause" : "finish");
  if (m === 20) await rpc("resume");
}
await rpc("finish");
const rows = (await db.query("select payload from vestly")).rows[0].payload
  .rows;
assert.equal(rows.length, 2);
assert.equal(Math.round(rows[0].min), 35);
assert.equal(rows[1].done, true);
console.log("Sessão exclusiva e conclusão repetida OK");
const list = await rooms("list");
for (const { room } of list) {
  const entry = (await rooms("view", { room, period: "month" }))[0];
  await assert.rejects(db.query("select * from vestly_private.spans"));
  assert.equal(entry.status, null);
  assert.equal(entry.sub, null);
  const start = new Date().toLocaleString("en-US", {
    timeZone: "America/Sao_Paulo",
  });
  if (new Date(start).getDate() > 1)
    assert.equal(Math.round(entry.seconds / 60), 35);
}
const { room, code } = list[0];
await db.exec(`set app.uid='${b}'`);
await rooms("join", { code, nick: "Dois" });
assert.equal((await rooms("list"))[0].code, null);
await rooms("leave", { room });
await assert.rejects(rooms("view", { room }));
console.log("Salas privadas OK");
const shop = async (op, args = {}) =>
  (await db.query("select shop($1,$2) v", [op, JSON.stringify(args)])).rows[0]
    .v;
const payment = async (op, args) =>
  (await db.query("select payment($1,$2) v", [op, JSON.stringify(args)]))
    .rows[0].v;
await assert.rejects(shop("coupon", {}));
await assert.rejects(payment("reserve", { buyer: b, total: 15990 }));
await db.exec(
  `reset role;select vestly_private.set_admin('${b}',true);set role authenticated`,
);
const coupon = {
  code: "TESTE",
  partner: "1",
  name: "Teste",
  bp: 1500,
  enabled: true,
  cap: 1,
};
await assert.rejects(shop("coupon", { ...coupon, bp: 1501 }));
await shop("coupon", coupon);
assert.equal((await shop("quote", coupon)).total, 13592);
assert.equal((await shop("quote")).total, 15990);
assert.equal(await shop("quote", { code: "INEXISTENTE" }), null);
await db.exec("reset role");
const args = { buyer: a, total: 13592, code: "TESTE" };
await assert.rejects(payment("reserve", { ...args, total: 1 }));
const order = await payment("reserve", args);
await assert.rejects(payment("reserve", { ...args, buyer: b }));
const event = {
  ...args,
  id: order.id,
  payment: "1",
  stamp: "2026-05-10",
  currency: "BRL",
  status: "approved",
};
await assert.rejects(payment("event", { ...event, total: 20 }));
assert(await payment("event", event));
assert.equal(await payment("event", event), false);
await db.exec(`set role authenticated;set app.uid='${a}'`);
assert.equal((await shop("status")).status, "approved");
await db.exec("reset role");
await payment("event", { ...event, stamp: "2026-05-11", status: "refunded" });
assert.equal((await shop("status")).status, "refunded");
console.log("Cupom, reserva, aprovação, reenvio e reembolso OK");
await db.exec(`reset role;
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('iat',floor(extract(epoch from now())), 'amr',
 jsonb_build_array(jsonb_build_object('method',current_setting('app.method',true),
 'timestamp',floor(extract(epoch from now()))-current_setting('app.age')::int))) $$;
set role authenticated; set app.age='0'; set app.uid='${b}'`);
const remove = () => db.exec("select public.remove_vestly_account()");
await assert.rejects(remove(), /Entre novamente/);
await db.exec("set app.method='recovery'");
await assert.rejects(remove(), /Entre novamente/);
await db.exec("set app.method='password';set app.age='301'");
await assert.rejects(remove(), /Entre novamente/);
await db.exec(`set app.age='0';set app.uid='${a}'`);
await assert.rejects(remove(), /Pedido vinculado/);
await db.exec(`reset role`);
await assert.rejects(
  db.exec(`delete from auth.users where id='${a}'`),
  /orders_buyer_fkey/,
);
await db.exec(`set role authenticated;set app.uid='${b}'`);
await remove();
await db.exec("reset role");
assert.deepEqual((await db.query("select id from auth.users")).rows, [
  { id: a },
]);
await migrateAccount("rollback");
await check();
await migrateAccount("migrations");
await check();
console.log("Exclusão, autenticação recente, pedidos e reversão OK");
await db.close();
