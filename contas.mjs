import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args.filter((x) => x !== "--single-process"),
});
const rows = new Map();
const app = new URL(process.env.APP_URL || "http://127.0.0.1:4179/").href;
assert.match(app, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const errors = [];
const events = [];
async function page() {
  const p = await browser.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(30000);
  p.on("pageerror", (err) => errors.push(err.name));
  // Never forward auth traffic to a live service, even on a misconfigured build.
  await p.route("**/*", (route) => {
    if (route.request().url().startsWith(app)) return route.continue();
    errors.push("Requisição fora do ambiente simulado");
    return route.abort();
  });
  return p;
}
let restricted = false;
async function accountPage() {
  const p = await page();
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
      const id = email.split("@")[0];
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
    const id = /^Bearer token(Ana|Beto)$/.exec(
      req.headers().authorization,
    )?.[1];
    if (!id) return reply({}, 403);
    if (u.pathname === "/auth/v1/logout") {
      events.push([id, "logout", u.searchParams.get("scope")]);
      return reply({});
    }
    if (u.pathname === "/auth/v1/user") {
      if (method === "PUT") assert.ok(req.postDataJSON().password);
      events.push([id, method]);
      return reply({
        id,
        email: id + "@example.test",
        app_metadata: {},
        user_metadata: {},
      });
    }
    if (u.pathname === "/rest/v1/rpc/can_use_study_tools")
      return reply(!restricted);
    if (u.pathname === "/rest/v1/rpc/study") return reply(null);
    if (u.pathname === "/rest/v1/rpc/shop") return reply({});
    if (u.pathname === "/rest/v1/rpc/rooms") {
      const { op, args } = req.postDataJSON();
      if (id !== "Ana") return reply([]);
      if (op === "list")
        return reply([{ room: "one", title: "Grupo de teste" }]);
      if (op !== "view" || args.room !== "one") return reply({}, 403);
      const active = { status: "Estudando agora", remaining: 300, me: false };
      return reply([
        { ...active, name: "Eu", me: true },
        { ...active, name: "Oculto", status: null, remaining: null },
        { ...active, name: "Expirado", remaining: 0 },
        { ...active, name: "Visível", sub: "Geometria" },
        { ...active, name: "Sem matéria", sub: null },
      ]);
    }
    if (u.pathname !== "/rest/v1/vestly") return reply({}, 403);
    const row = rows.get(id);
    if (method !== "POST" && u.searchParams.get("owner") !== "eq." + id)
      return reply({}, 403);
    if (method === "GET")
      return reply(
        req.headers().accept?.includes("object") ? row : row ? [row] : [],
      );
    if (restricted)
      return reply(
        { code: "PT403", message: "Acesso vitalício necessário" },
        403,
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
    else return reply({ code: "PGRST116", message: "0 rows" }, 406);
    return reply({ version: rows.get(id).version });
  });
  return p;
}
async function login(id, p) {
  if (!p) {
    p = await accountPage();
    await p.goto(app);
  }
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
  const p = await page();
  const requests = [];
  await p.route("https://vestly-test.supabase.co/**", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const headers = { "access-control-allow-origin": "*" };
    if (req.method() === "OPTIONS") return route.fulfill({ json: {}, headers });
    requests.push(u.pathname);
    if (["/auth/v1/signup", "/auth/v1/recover"].includes(u.pathname))
      assert.equal(u.searchParams.get("redirect_to"), app);
    if (u.pathname === "/auth/v1/signup") {
      assert.equal(req.postDataJSON().email, "novo@example.test");
      return route.fulfill({
        json: {
          id: "new-user",
          email: "novo@example.test",
          app_metadata: {},
          user_metadata: {},
          aud: "authenticated",
          created_at: new Date().toISOString(),
        },
        headers,
      });
    }
    if (u.pathname === "/auth/v1/recover")
      return route.fulfill({ json: {}, headers });
    return route.fulfill({
      status: 400,
      json: {
        code: "invalid_credentials",
        error_code: "invalid_credentials",
        msg: "Invalid login credentials",
      },
      headers: { ...headers, "x-sb-error-code": "invalid_credentials" },
    });
  });
  await p.goto(
    app + "#error=access_denied&error_code=otp_expired&type=recovery",
  );
  await p.getByText(/O link expirou ou é inválido/).waitFor();
  assert.equal(p.url(), app);
  assert.equal(await p.getByRole("button", { name: "Nova senha" }).count(), 0);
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
  await p
    .getByText("Se a conta existir, confira seu e-mail para recuperar a senha.")
    .waitFor();
  assert.deepEqual(requests, ["/auth/v1/signup", "/auth/v1/recover"]);
  await p.fill("[name=email]", "novo@example.test");
  await p.fill("[name=password]", "simulado123");
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await p.getByText("E-mail ou senha incorretos.").waitFor();
  assert.deepEqual(requests, [
    "/auth/v1/signup",
    "/auth/v1/recover",
    "/auth/v1/token",
  ]);
  await p.close();
}
async function gmailFlow() {
  const p = await page();
  await p.setViewportSize({ width: 360, height: 780 });
  const email = "vestly.teste+simulado@gmail.com";
  const traffic = [];
  let status = 422,
    code = "email_address_not_authorized";
  await p.route("https://vestly-test.supabase.co/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    const headers = { "access-control-allow-origin": "*" };
    if (req.method() === "OPTIONS") return route.fulfill({ json: {}, headers });
    traffic.push(u.pathname);
    const data = req.postDataJSON();
    assert.equal(data.email, email);
    if (u.pathname === "/auth/v1/resend") {
      assert.equal(data.type, "signup");
      assert(!("password" in data));
      assert.equal(u.searchParams.get("redirect_to"), app);
    }
    return route.fulfill({
      status,
      headers,
      json:
        status === 200
          ? {}
          : {
              error_code: code,
              msg: status === 500 ? "Error sending confirmation email" : "test",
            },
    });
  });
  await p.goto(app);
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.fill("[name=email]", email);
  await p.fill("[name=password]", "simulado123");
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByText(/recusou este destinatário/).waitFor();
  status = 500;
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByText(/servidor não conseguiu enviar/).waitFor();
  status = 429;
  code = "over_email_send_rate_limit";
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByText(/limite de envio de e-mails/).waitFor();
  status = 200;
  await p.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await p.getByText("Confira seu e-mail para confirmar o cadastro.").waitFor();
  assert.equal(await p.inputValue("[name=email]"), email);
  assert.equal(await p.inputValue("[name=password]"), "");
  status = 400;
  code = "email_not_confirmed";
  await p.fill("[name=password]", "simulado123");
  await click(p, "Entrar");
  await p.getByText(/Falta confirmar o e-mail/).waitFor();
  await click(p, "Reenviar confirmação");
  assert.equal(await p.locator("[name=password]").count(), 0);
  assert.equal(traffic.length, 5);
  status = 200;
  await p
    .getByRole("button", { name: "Reenviar confirmação", exact: true })
    .click();
  await p.getByText(/Se o cadastro estiver pendente/).waitFor();
  assert.deepEqual(traffic.slice(4), ["/auth/v1/token", "/auth/v1/resend"]);
  await p.close();
  console.log(
    "OK • Gmail simulado, envio recusado, falha no servidor, limite e reenvio da confirmação",
  );
}
async function checkRedirects() {
  const callback = (type) =>
    app +
    "#access_token=tokenAna&refresh_token=fixture&token_type=bearer&expires_in=3600&type=" +
    type;
  const signup = await accountPage();
  await signup.goto(callback("signup"));
  await signup.getByText("80%").first().waitFor();
  assert.equal(signup.url(), app);
  const presence = signup.locator(".study-now p");
  await presence.first().waitFor();
  assert.deepEqual(await presence.allTextContents(), [
    "Visível · Grupo de teste · Geometria",
    "Sem matéria · Grupo de teste",
  ]);
  await signup.context().setOffline(true);
  await presence.first().waitFor({ state: "detached" });
  await signup.context().setOffline(false);
  await presence.first().waitFor();
  const consent = signup.getByLabel("Acompanhar meu uso neste aparelho");
  await click(signup, "Piloto de sete dias · opcional");
  assert.equal(await consent.isChecked(), false);
  await consent.check();
  await signup.getByText(/Retorno em 1 dia/).waitFor();
  const pilotStorage = () =>
    signup.evaluate(() => localStorage.getItem("vestly:pilot:Ana"));
  assert.doesNotMatch(
    await pilotStorage(),
    /Geometria|Visível|Grupo de teste|Funções/,
  );
  await consent.uncheck();
  assert.equal(await pilotStorage(), null);
  await consent.check();
  await signup.getByText(/Retorno em 1 dia/).waitFor();
  await click(signup, "Perfil");
  await click(signup, "Sair");
  await signup.getByRole("button", { name: "Entrar" }).waitFor();
  await signup.reload();
  await login("Beto", signup);
  await signup.getByText("Registrar estudo", { exact: true }).first().waitFor();
  assert.equal(await signup.getByText("80%").count(), 0);
  await click(signup, "Piloto de sete dias · opcional");
  assert.equal(await consent.isChecked(), false);
  assert.equal(await presence.count(), 0);
  console.log(
    "OK • presença autorizada, desconexão, indicadores opcionais e troca de conta",
  );
  assert.ok(
    events.some(
      ([id, action, scope]) =>
        id === "Ana" && action === "logout" && scope === "local",
    ),
  );
  await signup.close();

  const recovery = await accountPage();
  await recovery.goto(callback("recovery"));
  await recovery.getByRole("button", { name: "Nova senha" }).waitFor();
  assert.equal(recovery.url(), app);
  await recovery.fill("[name=password]", "nova-senha-simulada");
  await recovery.getByRole("button", { name: "Nova senha" }).click();
  await recovery.getByText("80%").first().waitFor();
  assert.equal(
    events.filter(([id, action]) => id === "Ana" && action === "PUT").length,
    1,
  );
  await recovery.close();
  console.log(
    "OK • redirecionamento de cadastro e recuperação, troca de senha, saída e outra conta no mesmo aparelho",
  );
}
try {
  await gmailFlow();
  await authFlows();
  console.log(
    "OK • link expirado, cadastro, pedido de recuperação e login inválido",
  );
  restricted = true;
  const limited = await login("Ana");
  await limited
    .getByText("Acesso vitalício · consultar pedido", { exact: true })
    .waitFor();
  await limited.close();
  assert.equal(rows.has("Ana"), false);
  restricted = false;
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
  restricted = true;
  await click(a, "Salvar");
  await a
    .getByText(/Acesso vitalício necessário para salvar/)
    .first()
    .waitFor();
  assert.equal(await a.inputValue("[name=topic]"), "Funções");
  assert.equal(rows.get("Ana").version, 1);
  restricted = false;
  console.log(
    "OK • pedido antes do cadastro acadêmico e rascunho preservado na recusa",
  );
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
  await click(a2, "Registrar estudo");
  await a2.fill("[name=topic]", "Rascunho local");
  await a2.fill("[name=min]", "45");
  // Advance the server while Ana is editing. Never replace her draft silently.
  const latest = structuredClone(rows.get("Ana"));
  latest.version++;
  latest.payload.p.name = "Anabela";
  rows.set("Ana", latest);
  await click(a2, "Salvar");
  await a2.getByText(/Outro aparelho salvou antes/).waitFor();
  assert.equal(await a2.inputValue("[name=topic]"), "Rascunho local");
  assert.deepEqual(rows.get("Ana"), latest);
  await a2.getByRole("button", { name: "Fechar", exact: true }).click();
  await a2
    .getByText(/Olá, Anabela/)
    .first()
    .waitFor();
  await Promise.all([a.close(), a2.close(), b.close()]);
  console.log("OK • conflito preserva a edição e o documento remoto");
  await checkRedirects();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
