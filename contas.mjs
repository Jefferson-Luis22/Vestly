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
try {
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
