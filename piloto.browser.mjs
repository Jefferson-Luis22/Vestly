import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args.filter((x) => x !== "--single-process"),
});
const app = "http://127.0.0.1:4179/";
try {
  for (const width of [360, 1280]) {
    const p = await b.newPage({ viewport: { width, height: 810 } });
    p.setDefaultTimeout(30000);
    const problems = [];
    p.on("pageerror", (err) => problems.push(err.message));
    await p.context().route("**/*", (r) => {
      if (r.request().url().startsWith(app)) return r.continue();
      problems.push("Requisição externa");
      return r.abort();
    });
    const click = (x) =>
      p.getByText(x, { exact: true }).filter({ visible: true }).first().click();
    await p.goto(app);
    await p
      .getByRole("button", { name: "Entrar", exact: true })
      .first()
      .waitFor();
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.goto(app + "piloto/");
    await click("Abrir Vestly");
    for (const [k, v] of Object.entries({
      name: "Teste",
      goal: "Medicina",
      weekly: "10",
    }))
      await p.fill("[name=" + k + "]", v);
    await click("Salvar");
    await click("Piloto de sete dias · opcional");
    const option = p.getByLabel("Acompanhar meu uso neste aparelho");
    assert.equal(await option.isChecked(), false);
    await option.check();
    await p.waitForFunction(() =>
      navigator.serviceWorker.controller?.scriptURL.endsWith("/piloto/sw.js"),
    );
    await p.context().setOffline(true);
    await p.reload();
    await click("Abrir Vestly");
    await click("Piloto de sete dias · opcional");
    assert(await option.isChecked());
    await option.uncheck();
    await p.context().setOffline(false);
    await p.goto(app);
    await p
      .getByRole("button", { name: "Entrar", exact: true })
      .first()
      .waitFor();
    assert.deepEqual(problems, []);
    await p.context().close();
    console.log("Entrada oficial, piloto offline e retorno OK", width);
  }
} finally {
  await b.close();
}
