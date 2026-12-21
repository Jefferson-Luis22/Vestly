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
await db.exec(readFileSync("supabase/setup.sql", "utf8"));
import { readdirSync } from "node:fs";
for (const f of readdirSync("supabase/migrations").sort())
  await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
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
for (const { room } of list)
  assert((await rooms("view", { room }))[0].seconds >= 0);
const { room, code } = list[0];
await db.exec(`set app.uid='${b}'`);
await rooms("join", { code, nick: "Dois" });
assert.equal((await rooms("list"))[0].code, null);
await rooms("leave", { room });
await assert.rejects(rooms("view", { room }));
console.log("Salas privadas OK");
await db.close();
