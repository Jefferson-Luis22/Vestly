// Exclusivo da pilha local descartável do Supabase CLI, sem dados de clientes.
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { daily, finishTask } from "./dailyReview.ts";
import { dateKey } from "./logic.ts";

const target =
  process.env.VESTLY_QA === "1"
    ? "http://127.0.0.1:55321"
    : "http://127.0.0.1:54321";
const config = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
);
assert.ok(
  config.API_URL === target && config.ANON_KEY,
  "Use a pilha local do Vestly",
);
import { removeAccount } from "./removal.ts";
function client(token, failDelete = false) {
  return createClient(target, config.ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
      fetch: (url, opts) => {
        if (
          failDelete &&
          new URL(url).pathname.endsWith("/rpc/remove_vestly_account")
        )
          return Promise.resolve(
            Response.json({ message: "offline" }, { status: 503 }),
          );
        assert.equal(new URL(url).origin, target);
        return fetch(url, { ...opts, redirect: "error" });
      },
    },
  });
}
async function ok(call) {
  const { data, error } = await call;
  if (error)
    throw Error(
      "Supabase local: " + (error.code || error.status || "erro de serviço"),
    );
  return data;
}
const created = [];
async function signup() {
  const db = client();
  const creds = {
    email: "qa-" + crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
  };
  const { user, session } = await ok(db.auth.signUp(creds));
  assert.ok(
    session && user,
    "Confirme que o cadastro automático local está habilitado",
  );
  const account = { db, id: user.id, creds };
  created.push(account);
  return account;
}
try {
  const a = await signup(),
    b = await signup(),
    second = client();
  await ok(second.auth.signInWithPassword(a.creds));
  const payload = { rows: [], extra: [], p: { ready: true, name: "Exemplo" } };
  await ok(a.db.from("vestly").insert({ owner: a.id, payload }));
  assert.equal((await ok(b.db.from("vestly").select("owner"))).length, 0);
  assert.equal(
    (
      await ok(
        b.db.from("vestly").update({ version: 2 }).eq("owner", a.id).select(),
      )
    ).length,
    0,
  );
  const changed = await ok(
    second
      .from("vestly")
      .update({
        version: 2,
        payload: { ...payload, rows: [{ t: 2, min: 30 }] },
      })
      .eq("owner", a.id)
      .eq("version", 1)
      .select()
      .single(),
  );
  assert.equal(changed.version, 2);
  assert.equal(
    (
      await ok(
        a.db
          .from("vestly")
          .update({ version: 2, payload })
          .eq("version", 1)
          .select(),
      )
    ).length,
    0,
  );
  assert.equal(
    (await ok(a.db.from("vestly").select("payload").single())).payload.rows[0]
      .min,
    30,
  );
  const today = dateKey();
  const withCard = {
    ...changed.payload,
    rows: [
      ...changed.payload.rows,
      {
        id: "qa",
        t: 5,
        sub: "Física",
        topic: "Unidades",
        front: "Unidade de força",
        back: "Newton",
        date: today,
      },
    ],
  };
  const reviewed = finishTask(
    withCard,
    daily(withCard, new Date()).queue[0],
    2,
    today,
  );
  await ok(
    a.db
      .from("vestly")
      .update({ version: 3, payload: reviewed })
      .eq("version", 2)
      .select()
      .single(),
  );
  const synced = await ok(second.from("vestly").select("payload").single());
  assert.equal(daily(synced.payload, new Date()).complete, 1);
  assert.equal((await ok(b.db.from("vestly").select())).length, 0);
  await ok(second.auth.signOut({ scope: "local" }));
  await ok(second.auth.signInWithPassword(a.creds));
  const reopened = await ok(second.from("vestly").select("payload").single());
  assert.equal(daily(reopened.payload, new Date()).queue.length, 0);
  assert.equal(daily(reopened.payload, new Date()).logs.length, 1);
  console.log(
    "Vestly Hoje OK • revisão persistida, sincronizada, isolada e recuperada no novo login",
  );
  const path = a.id + "/copia.json";
  const backup = (db) => db.storage.from("vestly-backups");
  await ok(
    backup(a.db).upload(path, JSON.stringify(payload), {
      contentType: "application/json",
    }),
  );
  try {
    assert.ok((await backup(b.db).download(path)).error);
    const token = (await ok(a.db.auth.getSession())).session.access_token;
    assert.match(await removeAccount(client(token), b.id, token), /senha/);
    assert.match(
      await removeAccount(client(token, true), a.id, token),
      /restaurada/,
    );
    console.log("Falha de exclusão simulada • cópia privada restaurada");
    assert.deepEqual(
      JSON.parse(await (await ok(backup(a.db).download(path))).text()),
      payload,
    );
  } finally {
    await ok(backup(a.db).remove([path]));
  }
  const rooms = (db, op, args = {}) => ok(db.rpc("rooms", { op, args }));
  const room = await rooms(a.db, "create", { title: "Sala QA", nick: "A" });
  const [invitation] = await rooms(second, "list");
  assert.ok(invitation.code);
  await rooms(b.db, "join", { code: invitation.code, nick: "B" });
  assert.equal((await rooms(second, "view", { room })).length, 2);
  assert.ok(!(await rooms(b.db, "list"))[0].code);
  await rooms(b.db, "leave", { room });
  assert.equal((await rooms(a.db, "view", { room })).length, 1);
  await ok(second.auth.signOut({ scope: "local" }));
  assert.equal((await ok(second.auth.getSession())).session, null);

  // Usar apenas a conta descartável. Nunca imprimir a sessão ou as senhas.
  const password = crypto.randomUUID();
  await ok(a.db.auth.updateUser({ password }));
  const previous = await second.auth.signInWithPassword(a.creds);
  assert.equal(previous.error?.code, "invalid_credentials");
  assert.equal((await ok(second.auth.getSession())).session, null);
  const signed = await ok(
    second.auth.signInWithPassword({
      email: a.creds.email,
      password,
    }),
  );
  assert.equal(signed.user.id, a.id);
  const preserved = await ok(
    second.from("vestly").select("payload,version").single(),
  );
  assert.equal(preserved.version, 3);
  assert.deepEqual(preserved.payload, reopened.payload);
  assert.equal((await ok(b.db.from("vestly").select())).length, 0);
  await ok(second.auth.signOut({ scope: "local" }));
  console.log(
    "Troca de senha OK • senha anterior recusada, estudos e isolamento preservados",
  );
  console.log(
    "Supabase local OK • cadastro, login, RLS, conflito de versão, Storage, salas e saída",
  );
} finally {
  const cleanup = await Promise.allSettled(
    created.map(({ db }) => ok(db.rpc("remove_vestly_account"))),
  );
  assert.ok(
    cleanup.every((x) => x.status === "fulfilled"),
    "Confira a limpeza das contas de teste locais",
  );
}
