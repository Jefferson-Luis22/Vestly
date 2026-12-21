// Banco efêmero. Não usa URL de serviço, rede, e-mail ou tokens reais.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const alice = "00000000-0000-4000-8000-000000000101";
const bia = "00000000-0000-4000-8000-000000000102";
const current = "20261201000900_isolation.sql";
const sql = (path) => readFileSync("supabase/" + path, "utf8");
const rows = async (statement, params) =>
  (await db.query(statement, params)).rows;
const value = async (expression, params) =>
  (await rows("select " + expression + " as v", params))[0].v;
const login = (id) =>
  db.exec(`reset role; set role authenticated; set app.uid = '${id}'`);
const pushDefinitions = () =>
  rows(`
  select pg_get_functiondef(oid) as def, proacl::text as acl from pg_proc
  where pronamespace='public'::regnamespace and proname in ('device','dispatch')
  order by proname
`);

test("Proteções de dados da migração 00900", async (t) => {
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bia}');
    create function auth.uid() returns uuid language sql stable as $$
      select current_setting('app.uid', true)::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('iat', floor(extract(epoch from now())) -
        coalesce(current_setting('app.token_age', true)::int, 0))
    $$;
    create schema storage;
    create table storage.objects(bucket_id text, name text);
    create table storage.buckets(id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    grant usage on schema storage to authenticated, anon;
    grant select, insert, update, delete on storage.objects to authenticated, anon;
    alter table storage.objects enable row level security;
    create policy unrelated_app on storage.objects for all to public using (true) with check (true);
  `);
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (file >= current) break;
    await db.exec(sql("migrations/" + file));
  }
  const original = await pushDefinitions();
  await db.exec(sql("migrations/" + current));

  await t.test(
    "RPCs com caminho de busca fixo e privilégios mínimos",
    async () => {
      const functions = await rows(`
      select proname, prosecdef, 'search_path=""'=any(proconfig) as fixed,
        has_function_privilege('anon',oid,'execute') as anonymous,
        has_function_privilege('authenticated',oid,'execute') as client,
        has_function_privilege('service_role',oid,'execute') as server
      from pg_proc where pronamespace='public'::regnamespace
    `);
      const server = ["dispatch", "take_quota", "payment"];
      const clients = [
        "remove_vestly_account",
        "device",
        "rooms",
        "study",
        "shop",
      ];
      assert.deepEqual(
        functions.map((f) => f.proname).sort(),
        [...server, ...clients].sort(),
      );
      for (const f of functions) {
        assert.ok(f.prosecdef && f.fixed && !f.anonymous, f.proname);
        assert.equal(f.client, clients.includes(f.proname), f.proname);
        if (server.includes(f.proname)) assert.ok(f.server, f.proname);
      }
      for (const role of ["authenticated", "anon"]) {
        assert.equal(
          await value("has_schema_privilege($1, 'vestly_private', 'usage')", [
            role,
          ]),
          false,
        );
      }
      assert.equal(
        await value(`(select count(*)::int from pg_class
      where relnamespace='vestly_private'::regnamespace and relrowsecurity
      and relname in ('sessions','spans','devices','deliveries','usage'))`),
        5,
      );
    },
  );

  await t.test(
    "Documento particular, formato e versão, inclusive edição desatualizada",
    async () => {
      await db.exec("set role anon");
      await assert.rejects(rows("select * from public.vestly"), {
        code: "42501",
      });
      await login(alice);
      const payload = JSON.stringify({ p: { name: "A" }, rows: [] });
      await assert.rejects(
        rows("insert into public.vestly(payload,version) values ($1,3)", [
          payload,
        ]),
        { code: "23514" },
      );
      await assert.rejects(
        rows("insert into public.vestly(payload) values ('{\"rows\":null}')"),
        { code: "23514" },
      );
      await rows("insert into public.vestly(payload) values ($1)", [payload]);
      await db.exec("update public.vestly set version=2 where version=1");
      assert.deepEqual(
        await rows(
          "update public.vestly set version=2 where version=1 returning version",
        ),
        [],
      );
      await assert.rejects(rows("update public.vestly set version=4"), {
        code: "23514",
      });
      await assert.rejects(
        rows("update public.vestly set owner=$1, version=3", [bia]),
        { code: "23514" },
      );
      await db.exec(
        `select public.study('start','{"id":"${alice}","sub":"Matemática","zone":"UTC"}')`,
      );
      await login(bia);
      assert.equal(await value("public.study('get')"), null);
      assert.deepEqual(await rows("select * from public.vestly"), []);
      assert.deepEqual(
        await rows("update public.vestly set version=3 returning owner"),
        [],
      );
      await assert.rejects(
        rows("insert into public.vestly(owner,payload) values ($1,$2)", [
          alice,
          payload,
        ]),
        { code: "42501" },
      );
      await assert.rejects(rows("select * from vestly_private.sessions"), {
        code: "42501",
      });
      await db.exec(
        `insert into public.vestly(payload) values ('{"rows":[]}')`,
      );
    },
  );

  await t.test(
    "Cópias de segurança isoladas mesmo com outra política permissiva",
    async () => {
      await login(alice);
      const backup = "insert into storage.objects values ('vestly-backups',$1)";
      await rows(backup, [alice + "/copia.json"]);
      await db.exec("insert into storage.objects values ('outro','arquivo')");
      await login(bia);
      await assert.rejects(rows(backup, [alice + "/copia.json"]), {
        code: "42501",
      });
      await assert.rejects(rows(backup, [bia + "/extra.json"]), {
        code: "42501",
      });
      await rows(backup, [bia + "/copia.json"]);
      assert.deepEqual(
        await rows(
          "select name from storage.objects where bucket_id='vestly-backups'",
        ),
        [{ name: bia + "/copia.json" }],
      );
      assert.deepEqual(
        await rows("delete from storage.objects where name=$1 returning name", [
          alice + "/copia.json",
        ]),
        [],
      );
      await assert.rejects(
        rows(
          "update storage.objects set name=$1 where bucket_id='vestly-backups'",
          [alice + "/copia.json"],
        ),
        { code: "42501" },
      );
      await db.exec("reset role;set role anon");
      assert.deepEqual(await rows("select name from storage.objects"), [
        { name: "arquivo" },
      ]);
      await assert.rejects(rows(backup, [bia + "/copia.json"]), {
        code: "42501",
      });
    },
  );

  await t.test(
    "Push limitado ao titular, inclusive a confirmação pelo servidor",
    async () => {
      const sub = {
        endpoint: "https://fcm.googleapis.com/sintetico",
        keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
      };
      const register = (data, enabled = true) =>
        value("public.device($1,$2)", [JSON.stringify(data), enabled]);
      const claim = (id) => value("public.dispatch($1,'dia')", [id]);
      await login(alice);
      await assert.rejects(claim(alice), { code: "42501" });
      await assert.rejects(
        register({ endpoint: sub.endpoint }),
        /Dispositivo inválido/,
      );
      await assert.rejects(
        register({ ...sub, endpoint: "https://example.invalid/teste" }),
        /Dispositivo inválido/,
      );
      await register(sub);
      await register(sub);
      await login(bia);
      await assert.rejects(register(sub), /Não foi possível registrar/);
      await register(sub, false);
      await db.exec("reset role;set role service_role");
      assert.equal(await claim(bia), null);
      const claimed = await claim(alice);
      assert.equal(claimed.length, 1);
      assert.equal(await claim(alice), null);
      const device = claimed[0].id;
      const ack = (id, outcome) =>
        value("public.dispatch($1,'dia',$2,$3)", [id, device, outcome]);
      await ack(bia, 200);
      await ack(bia, 410);
      await db.exec("reset role");
      const pending = () =>
        value(
          "(select retry is not null from vestly_private.deliveries where device=$1)",
          [device],
        );
      assert.equal(await pending(), true);
      await ack(alice, 200);
      assert.equal(await pending(), false);
      await ack(alice, 410);
      assert.equal(await pending(), null);
      await login(bia);
      for (let i = 1; i <= 20; i++) {
        await register({ ...sub, endpoint: sub.endpoint + i });
      }
      await register({ ...sub, endpoint: sub.endpoint + 1 });
      await assert.rejects(register(sub), /Limite de dispositivos/);
      await db.exec("reset role;set role service_role");
      assert.equal((await claim(bia)).length, 20);
    },
  );

  await t.test(
    "Exclusão condicionada à emissão recente do token e limitada ao titular",
    async () => {
      await login(bia);
      await db.exec("set app.token_age='3600'");
      await assert.rejects(
        value("public.remove_vestly_account()"),
        /Entre novamente/,
      );
      await db.exec(
        "set app.token_age='0';select public.remove_vestly_account();reset role",
      );
      assert.deepEqual(await rows("select owner, version from public.vestly"), [
        { owner: alice, version: 2 },
      ]);
    },
  );

  await t.test(
    "Reversão e reaplicação preservam registros e restauram ACLs",
    async () => {
      await db.exec("reset role");
      const documents = () =>
        rows("select * from public.vestly order by owner");
      const before = await documents();
      await db.exec(sql("rollback/" + current));
      assert.deepEqual(await pushDefinitions(), original);
      assert.deepEqual(await documents(), before);
      await db.exec(sql("migrations/" + current));
      assert.deepEqual(await documents(), before);
    },
  );
});
