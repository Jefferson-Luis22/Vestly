import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const db = new PGlite();
const [host, guest, other] = [1, 2, 3].map(
  (id) => "00000000-0000-4000-8000-00000000000" + id,
);
const file = (path) => readFileSync("supabase/" + path, "utf8");
const as = (id) => db.exec(`set role authenticated; set app.uid='${id}'`);
const rpc = async (op, args = {}, fn = "rooms") =>
  (
    await db.query(`select public.${fn}($1,$2) as value`, [
      op,
      JSON.stringify(args),
    ])
  ).rows[0].value;
const roomMigration = "20261201001000_room_invites.sql";
try {
  await db.exec(`create role service_role; create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to authenticated;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${host}'),('${guest}'),('${other}');
    create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('iat',extract(epoch from now())) $$;
    create schema storage; create table storage.objects(bucket_id text,name text);
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  for (const name of readdirSync("supabase/migrations").sort()) {
    if (name > roomMigration) break;
    await db.exec(file("migrations/" + name));
  }
  await db.exec("set role anon");
  await assert.rejects(rpc("list"), /permission denied/);
  await as(host);
  await assert.rejects(
    db.query("select * from vestly_private.members"),
    /permission denied/,
  );
  await assert.rejects(
    db.query("select vestly_private.rooms('list')"),
    /permission denied/,
  );
  const room = await rpc("create", { title: "Química", nick: "Um" });
  const list = async () => (await rpc("list"))[0];
  const view = async (period = "day") => rpc("view", { room, period });
  const participant = async () => (await view()).find((x) => !x.me);
  const original = (await list()).code;
  await rpc("rotate", { room });
  const code = (await list()).code;
  assert.notEqual(code, original);
  await as(guest);
  await assert.rejects(view(), /Acesso encerrado/);
  assert.equal(await rpc("preview", { code: original }), null);
  assert.equal(await rpc("preview", { code }), "Química");
  assert.equal(await rpc("join", { code, nick: "Dois" }), room);
  assert.equal((await list()).code, null);
  await assert.rejects(rpc("rotate", { room }), /Acesso negado/);
  await as(other);
  assert.equal(await rpc("join", { code, nick: "Três" }), null);
  assert.deepEqual(await rpc("list"), []);
  await as(host);
  const expired = (await list()).code;
  await db.exec(
    "reset role; update vestly_private.rooms set invite_until=now()-interval '1 second'",
  );
  await as(other);
  assert.equal(await rpc("join", { code: expired, nick: "Três" }), null);
  console.log("Convites de uso único, revogação, expiração e autorização OK");

  await as(guest);
  await rpc(
    "start",
    { id: guest, sub: "Biologia", topic: "Privado", limit: 30, zone: "UTC" },
    "study",
  );
  await as(host);
  const hidden = await participant();
  for (const key of ["status", "provisional", "remaining", "seconds", "sub"])
    assert.equal(hidden[key], null);
  await as(guest);
  await rpc("privacy", { room, visible: true, subject: true, ranking: true });
  await list();
  await db.exec(`reset role; update vestly_private.sessions set running=now()-interval '5 minutes';
    update vestly_private.members set since=now()-interval '2 minutes' where person='${guest}'`);
  await as(host);
  const active = await participant();
  assert.equal(active.status, "Estudando agora");
  assert.equal(active.sub, "Biologia");
  assert.ok(active.provisional >= 300 && active.remaining <= 1500);
  assert.equal(active.seconds, 0);
  assert.ok(!JSON.stringify(active).includes("Privado"));
  await as(guest);
  await rpc("pause", { id: guest }, "study");
  await as(host);
  assert.equal((await participant()).status, "Pausado");
  await as(guest);
  await db.exec(`insert into public.vestly(payload) values ('{"rows":[]}')`);
  await rpc("finish", { id: guest }, "study");
  await as(host);
  for (const period of ["day", "week", "month"]) {
    const result = (await view(period)).find((x) => !x.me);
    const expected = (
      await db.query(
        `select extract(epoch from now() - (date_trunc($1,now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')) as elapsed`,
        [period],
      )
    ).rows[0].elapsed;
    assert.ok(Math.abs(result.seconds - Math.min(120, Number(expected))) < 10);
  }
  await db.exec(
    "reset role; update vestly_private.members set seen=now()-interval '71 seconds'",
  );
  await as(host);
  assert.equal((await participant()).status, "Offline");
  await as(guest);
  await list();
  await as(host);
  assert.equal((await participant()).status, "Disponível");
  await as(guest);
  await rpc("privacy", { room, visible: false, subject: true, ranking: false });
  assert.equal((await list()).subject, false);
  await as(host);
  assert.equal((await participant()).seconds, null);
  console.log("Privacidade, pausa, presença, reconexão e rankings OK");

  await rpc("rotate", { room });
  const beforeTransfer = (await list()).code;
  await rpc("transfer", { room, alias: hidden.alias });
  assert.equal((await list()).code, null);
  await assert.rejects(rpc("delete", { room }), /Acesso negado/);
  await as(guest);
  assert.equal(await rpc("preview", { code: beforeTransfer }), null);
  const beforeRemove = (await list()).code;
  assert.ok(beforeRemove);
  await rpc("remove", { room, alias: (await participant()).alias });
  await as(host);
  await assert.rejects(view(), /Acesso encerrado/);
  assert.equal(await rpc("join", { code: beforeRemove, nick: "Um" }), null);
  await db.exec("reset role");
  await db.exec(file("rollback/" + roomMigration));
  await as(guest);
  assert.equal((await list()).room, room);
  const legacy = (await list()).code;
  await db.exec("reset role");
  await db.exec(file("migrations/" + roomMigration));
  await as(guest);
  assert.equal((await list()).room, room);
  assert.notEqual((await list()).code, legacy);
  console.log("Transferência, remoção, rollback e reaplicação OK");
  if (process.argv.includes("--browser")) await browserTest();
} finally {
  await db.close();
}

// Two isolated Chromium contexts. Only the auth boundary and network transport
// are fixtures. All room permissions and state changes go through the real SQL.
async function browserTest() {
  const { build } = await import("vite");
  const { chromium } = await import("playwright-core");
  const { default: chrome } = await import("@sparticuz/chromium");
  const entry = process.cwd() + "/room-fixture.js";
  const { output } = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: "error",
    plugins: [
      {
        name: "room-fixture",
        load(id) {
          if (id === entry)
            return `
          import React from 'react';
          import {createRoot} from 'react-dom/client';
          import {Rooms} from './Rooms';
          import './style.css';
          const db = { rpc(_, { op, args }) {
            const req = window.localRpc(op, args).then(data => ({ data }));
            req.abortSignal = () => req;
            return req;
          }};
          createRoot(document.getElementById('root')).render(React.createElement(Rooms, {db}));`;
        },
        resolveId(id) {
          if (id === entry) return id;
        },
      },
    ],
    build: { write: false, rollupOptions: { input: entry } },
  });
  const js = output.find((x) => x.type === "chunk").code;
  const css = output.find((x) => x.fileName.endsWith(".css")).source;
  const browser = await chromium.launch({
    executablePath: await chrome.executablePath(),
    args: chrome.args.filter((x) => x !== "--single-process"),
  });
  const origin = "http://127.0.0.1:4298/";
  const errors = [];
  let queue = Promise.resolve();
  const device = async (user, width, link = origin) => {
    const p = await browser.newPage({ viewport: { width, height: 820 } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("dialog", (d) => d.accept());
    await p.exposeFunction("localRpc", (op, args) => {
      queue = queue.then(async () => {
        await as(user);
        return rpc(op, args);
      });
      return queue;
    });
    await p.route("**/*", (route) =>
      route.request().url() === origin
        ? route.fulfill({
            contentType: "text/html",
            body: "<!doctype html><meta charset=utf-8><div class='app focus'><div id='root'></div></div>",
          })
        : route.abort(),
    );
    await p.goto(link);
    await p.addStyleTag({ content: css });
    await p.addScriptTag({ content: js });
    return p;
  };
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  try {
    const a = await device(host, 1024);
    await button(a, "Criar sala").click();
    await a.getByLabel("Nome da sala").fill("Equipe");
    await a.getByLabel("Apelido visível").fill("Estudante A");
    await button(a, "Confirmar criação").click();
    await button(a, "Copiar link de convite").waitFor();
    await a.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (url) => (window.invite = url) },
      });
    });
    await button(a, "Copiar link de convite").click();
    const url = await a.evaluate(() => window.invite);
    assert.ok(url.startsWith(origin + "#sala="));
    const b = await device(other, 320, url);
    await b.getByLabel("Apelido visível").fill("Estudante B");
    assert.equal(b.url(), origin);
    await button(b, "Conferir convite").click();
    await b.getByText("Participantes · 2").waitFor();
    assert.equal(await button(b, "Copiar link de convite").count(), 0);
    // Campos controlados pelo servidor. Só avance após reler a preferência salva.
    for (const label of [
      "Mostrar presença e cronômetro",
      "Mostrar disciplina",
      "Participar do ranking",
    ]) {
      const option = b.getByLabel(label);
      assert.equal(await option.isChecked(), false);
      await option.click();
      await option.and(b.locator("input:checked:enabled")).waitFor();
    }
    await b.getByText("1º · Estudante B", { exact: false }).waitFor();
    await a.evaluate(() => window.dispatchEvent(new Event("focus")));
    await a.getByText("Participantes · 2").waitFor();
    await a.getByText("Disponível").waitFor();
    await b.evaluate(() => window.dispatchEvent(new Event("offline")));
    await b.getByText(/Salas indisponíveis/).waitFor();
    await b.evaluate(() => window.dispatchEvent(new Event("online")));
    await b.getByText("Participantes · 2").waitFor();
    assert.equal(
      await b.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
    await button(a, "Remover").click();
    await a.getByText("Participantes · 1").waitFor();
    await b.evaluate(() => window.dispatchEvent(new Event("focus")));
    await b.getByText("Você não participa mais desta sala.").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Salas em dois contextos Chromium, 320 e 1024 px, reconexão e remoção OK",
    );
  } finally {
    await browser.close();
  }
}
