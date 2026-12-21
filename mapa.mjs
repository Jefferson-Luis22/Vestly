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
  p.on("dialog", (d) => d.accept());
  await click("Salvar");
  await p.waitForFunction(
    () =>
      JSON.parse(localStorage["vestly:local"]).rows.filter((r) => r.reinforce)
        .length === 1,
  );
  console.log("Mapa e agendamento OK");
} finally {
  await browser.close();
}
