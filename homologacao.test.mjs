import assert from "node:assert/strict";
import test from "node:test";
import config from "./vite.config.ts";

test("Vercel • só a prévia isolada da branch de trabalho ignora as integrações", (t) => {
  const previous = process.env;
  t.after(() => { process.env = previous; });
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
