import assert from "node:assert/strict";
import test from "node:test";
import config from "./vite.config.ts";

test("Vercel • só a prévia isolada da branch de trabalho ignora as integrações", (t) => {
  const previous = process.env;
  t.after(() => {
    process.env = previous;
  });
  process.env = {
    ...previous,
    VERCEL: "1",
    VERCEL_GIT_COMMIT_REF: "codex/vestly-preparacao-comercial",
    VERCEL_ENV: "preview",
  };
  const settings = (mode = "production") => config({ command: "build", mode });
  assert.deepEqual(settings().envPrefix, []);
  assert.equal(settings().define["import.meta.env.VESTLY_PREVIEW"], "true");
  process.env.VERCEL_ENV = "production";
  assert.throws(() => settings(), /deployment de Preview/);
  process.env.VERCEL_GIT_COMMIT_REF = "main";
  assert.equal(settings().envPrefix, "VITE_");
  assert.equal(settings().define["import.meta.env.VESTLY_PREVIEW"], "false");
  assert.throws(() => settings("homologacao"), /deployment de Preview/);
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL;
  assert.deepEqual(settings("homologacao").envPrefix, []);
  assert.equal(settings().envPrefix, "VITE_");
});

import { branch, stateFor } from "./scripts/preview.mjs";
test("Vercel • só confirma a prévia do projeto, branch e commit esperados", () => {
  const meta = { githubCommitSha: "abc", githubCommitRef: branch };
  const d = { name: "vestly-teste", meta, target: null, state: "READY" };
  const others = [
    { ...d, target: "production" },
    { ...d, name: "outro" },
    { ...d, meta: { ...meta, githubCommitRef: "main" } },
    { ...d, meta: { ...meta, githubCommitSha: "antigo" } },
  ];
  assert.equal(stateFor(others, "abc"), "WAITING");
  assert.equal(stateFor([...others, d], "abc"), "READY");
  assert.equal(stateFor([{ ...d, readyState: "ERROR" }], "abc"), "ERROR");
});

test("Versão oficial exige configuração online mesmo na branch de trabalho", (t) => {
  const previous = process.env;
  t.after(() => {
    process.env = previous;
  });
  process.env = {
    ...previous,
    VERCEL: "1",
    VERCEL_ENV: "production",
    VERCEL_GIT_COMMIT_REF: branch,
    VITE_SUPABASE_URL: "https://vestly-test.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "",
  };
  const build = () => config({ mode: "oficial", command: "build" });
  assert.throws(build, /Supabase/);
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_secret_fake";
  assert.throws(build, /Supabase/);
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mock";
  assert.equal(build().define["import.meta.env.VESTLY_PREVIEW"], "false");
  assert.equal(build().envPrefix, "VITE_");
});

test("Homologação online só aceita a instância de testes no Preview", (t) => {
  const previous=process.env;
  t.after(()=>{process.env=previous});
  process.env={ VERCEL:"1", VERCEL_ENV:"preview",
    VERCEL_GIT_COMMIT_REF:"codex/vestly-homologacao-online",
    VITE_SUPABASE_URL:"https://yypsvqnktrhjejynapae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_mock", VITE_VAPID_PUBLIC:"não usar" };
  const settings=()=>config({command:"build",mode:"production"});
  assert.deepEqual(settings().envPrefix,[]);
  assert.equal(settings().define["import.meta.env.VITE_VAPID_PUBLIC"],'""');
  process.env.VERCEL_ENV="production";
  assert.throws(settings,/apenas Vercel Preview/);
  process.env.VERCEL_ENV="preview";
  process.env.VITE_SUPABASE_URL="https://bloixdbcjvuzevqzlhun.supabase.co";
  assert.throws(settings,/Supabase de testes/);
  process.env.VITE_SUPABASE_URL="https://yypsvqnktrhjejynapae.supabase.co";
  delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  assert.throws(settings,/chave publicável/);
});
