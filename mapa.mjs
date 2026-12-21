import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (await c.executablePath()),
  args: c.args,
});
try {
  const p = await browser.newPage({ timezoneId: "America/Sao_Paulo" });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => console.error(e.message));
  await p.clock.install({ time: new Date("2026-05-10T12:00Z") });
  await p.goto(process.env.APP_URL || "http://localhost:5173");
  await p.evaluate(() => {
    const rows = ["Matemática", "Biologia", "Química"].flatMap((sub, i) =>
      ["2026-05-05", "2026-04-01"].map((date, j) => ({
        id: crypto.randomUUID(),
        sub,
        topic: ["Probabilidade", "Genética", "Átomos"][i],
        date,
        min: 20,
        total: 20,
        hit: 8 + 4 * i + j,
        t: 2,
      })),
    );
    localStorage.setItem(
      "vestly:local",
      JSON.stringify({ p: { ready: true, name: "Teste" }, extra: [], rows }),
    );
  });
  const click = (x) =>
    p.getByText(x, { exact: true }).filter({ visible: true }).first().click();
  await click("Abrir Vestly");
  await click("Ver meu mapa");
  await p.locator(".domain input").first().fill("Probabilidade");
  await p
    .locator(".topicbar")
    .filter({ hasText: "Probabilidade" })
    .first()
    .press("Enter");
  await p
    .getByText(/40% · 8\/20 · 12 erros/)
    .first()
    .waitFor();
  await click("Radar por matéria");
  await click("Calendário de frequência");
  await p.locator(".recharts-radar").first().waitFor({ state: "attached" });
  for (const width of [320, 390, 430, 1340]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(220);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
    if ([390, 1340].includes(width))
      await p.screenshot({ path: "../mapa-" + width + ".png", fullPage: true });
  }
  await click("Adicionar ao cronograma");
  await p.locator("[name=start]").fill("15:00");
  p.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? "Resposta de teste" : undefined),
  );
  await p.locator("[name=min]").fill("60");
  await p.locator("[name=lead]").selectOption("10");
  await click("Salvar");
  await p.waitForFunction(
    () =>
      JSON.parse(localStorage["vestly:local"]).rows.filter((r) => r.reinforce)
        .length === 1,
  );
  console.log("Mapa e agendamento OK");
  const rows = () =>
    p.evaluate(() => JSON.parse(localStorage["vestly:local"]).rows);
  await click("Começar");
  assert.equal(await p.inputValue("[name=topic]"), "Probabilidade");
  await click("Iniciar");
  await p.clock.fastForward(1200000);
  await click("Pausar");
  await p.clock.fastForward(600000);
  await click("Continuar");
  await p.clock.fastForward(900000);
  await click("Finalizar e registrar");
  const studies = (await rows()).filter((r) => r.origin === "timer");
  assert.equal(studies.length, 1);
  assert.equal(Math.round(studies[0].min), 35);
  assert((await rows()).find((r) => r.reinforce).done);
  await p
    .locator("article")
    .filter({ hasText: "8/20" })
    .getByText("O que você quer revisar?")
    .click();
  assert.equal((await rows()).filter((r) => r.t === 5).length, 1);
  assert.equal((await rows()).find((r) => r.general).remaining, 11);
  await click("estudo");
  await p.fill(".popup [name=topic]", "Probabilidade");
  await p.fill(".popup [name=total]", "10");
  await p.fill(".popup [name=hit]", "7");
  await click("Salvar");
  await click("Evolução");
  await click("Mapa de Domínio");
  await p.locator(".domain input").first().fill("Probabilidade");
  await p
    .getByText(/Probabilidade · 50% · 15\/30/)
    .first()
    .waitFor();
  console.log("35 minutos, cartão, revisão parcial e 15/30 OK");
} finally {
  await browser.close();
}
