import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
await db.exec(`create role anon;create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('iat',floor(extract(epoch from now()))) $$;`);
await db.exec(readFileSync("supabase/setup.sql", "utf8"));
await db.exec(
  `set role authenticated;set app.uid='${a}';insert into vestly(payload) values ('{}');set app.uid='${b}';`,
);
assert.equal((await db.query("select * from vestly")).rows.length, 0);
assert.equal(
  (await db.query("update vestly set version=2 returning *")).rows.length,
  0,
);
await assert.rejects(
  db.exec(`insert into vestly(owner,payload) values ('${a}','{}')`),
);
await db.exec(
  `insert into vestly(payload) values ('{}');select remove_vestly_account();reset role;`,
);
assert.deepEqual((await db.query("select owner from vestly")).rows, [
  { owner: a },
]);
await db.close();
console.log("Isolamento e exclusão verificados no PostgreSQL local");
