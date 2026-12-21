import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args.filter((x) => x !== "--single-process"),
});
const rows = new Map();
async function login(id) {
  const p = await browser.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(20000);
  await p.route("https://vestly-test.supabase.co/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      method = req.method();
    const reply = (json, status = 200) =>
      route.fulfill({
        json,
        status,
        headers: { "access-control-allow-origin": "*" },
      });
    if (method === "OPTIONS") return reply({});
    if (u.pathname === "/auth/v1/token") {
      const email = req.postDataJSON().email;
      return reply({
        access_token: "token" + id,
        refresh_token: "refresh",
        expires_in: 3600,
        token_type: "bearer",
        user: {
          id,
          email,
          role: "authenticated",
          app_metadata: {},
          user_metadata: {},
        },
      });
    }
    if (
      u.pathname != "/rest/v1/vestly" ||
      req.headers().authorization !== "Bearer token" + id
    )
      return reply({}, 403);
    const row = rows.get(id);
    if (method !== "POST" && u.searchParams.get("owner") !== "eq." + id)
      return reply({}, 403);
    if (method === "GET")
      return reply(
        req.headers().accept?.includes("object") ? row : row ? [row] : [],
      );
    const d = req.postDataJSON();
    if (method === "POST" && !row && d.owner === id)
      rows.set(id, { ...d, version: 1 });
    else if (
      method === "PATCH" &&
      row &&
      u.searchParams.get("version") === "eq." + row.version
    )
      rows.set(id, { ...row, ...d });
    else return reply({ message: "conflict" }, 409);
    return reply({ version: rows.get(id).version });
  });
  await p.goto("http://127.0.0.1:4179/");
  await p.fill("[name=email]", id + "@example.test");
  await p.fill("[name=password]", "simulado123");
  await click(p, "Entrar");
  return p;
}
const click = (p, t) =>
  p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
async function create(id) {
  const p = await login(id);
  await p.fill("[name=name]", id);
  await p.fill("[name=goal]", "Medicina");
  await p.fill("[name=weekly]", "21");
  await click(p, "Salvar");
  await p.getByText("Registrar estudo", { exact: true }).first().waitFor();
  return p;
}
async function authFlows() {
  const p = await browser.newPage({ serviceWorkers: "block" });
  const requests = [];
  await p.route("https://vestly-test.supabase.co/**", async route => {
    const req = route.request();
    const u = new URL(req.url());
    const headers = { "access-control-allow-origin": "*" };
    if (req.method() === "OPTIONS") return route.fulfill({ json: {}, headers });
    requests.push(u.pathname);
    if (u.pathname === "/auth/v1/signup") {
      assert.equal(req.postDataJSON().email, "novo@example.test");
      return route.fulfill({ json: { id: "new-user", email: "novo@example.test", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: new Date().toISOString() }, headers });
    }
    if (u.pathname === "/auth/v1/recover") return route.fulfill({ json: {}, headers });
    return route.fulfill({ status: 400, json: { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" }, headers: { ...headers, "x-sb-error-code": "invalid_credentials" } });
  });
  await p.goto("http://127.0.0.1:4179/");
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByRole("heading", { name: "Cadastrar", exact: true }).waitFor();
  assert.equal(requests.length, 0);
  await p.fill("[name=email]", "novo@example.test");
  await p.fill("[name=password]", "simulado123");
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByText("Confira seu e-mail para confirmar o cadastro.").waitFor();
  assert.deepEqual(requests, ["/auth/v1/signup"]);
  await p.getByRole("button", { name: "Recuperar senha", exact: true }).click();
  await p.fill("[name=email]", "novo@example.test");
  await p.getByRole("button", { name: "Recuperar senha", exact: true }).click();
  await p.getByText("Se a conta existir, confira seu e-mail para recuperar a senha.").waitFor();
  assert.deepEqual(requests, ["/auth/v1/signup", "/auth/v1/recover"]);
  await p.fill("[name=email]", "novo@example.test");
  await p.fill("[name=password]", "simulado123");
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await p.getByText("E-mail ou senha incorretos.").waitFor();
  assert.deepEqual(requests, ["/auth/v1/signup", "/auth/v1/recover", "/auth/v1/token"]);
  await p.close();
}
try {
  await authFlows();
  const a = await create("Ana"),
    b = await create("Beto"),
    a2 = await login("Ana");
  await a2.getByText("Registrar estudo", { exact: true }).first().waitFor();
  await click(a, "Registrar estudo");
  for (const [name, v] of Object.entries({
    topic: "Funções",
    min: "90",
    total: "20",
    hit: "16",
  }))
    await a.fill("[name=" + name + "]", v);
  await click(a, "Salvar");
  await a.getByText("80%").first().waitFor();
  await a2.locator("footer").waitFor();
  await a2.bringToFront();
  for (const p of [a2, b])
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await a2.getByText("80%").first().waitFor();
  assert.equal(await b.getByText("80%").count(), 0);
  assert.equal(rows.get("Beto").version, 1);
  assert.equal(rows.get("Ana").version, 2);
  console.log(
    "OK • duas contas simuladas, três contextos, sincronização e isolamento",
  );
} finally {
  await browser.close();
}
