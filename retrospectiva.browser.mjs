import { chromium } from "playwright-core";
import chrome from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { shift } from "./logic.ts";

const url = new URL(process.env.APP_URL || "http://127.0.0.1:4197/");
assert.equal(url.hostname, "127.0.0.1");
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "America/Sao_Paulo",
    serviceWorkers: "block",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.setDefaultTimeout(60000);
  await p.route("**/*", (route) =>
    new URL(route.request().url()).origin === url.origin
      ? route.continue()
      : route.abort(),
  );
  const day = "2026-05-10";
  await p.clock.install({ time: new Date("2026-05-10T13:00Z") });
  await p.goto(url.href);
  p.setDefaultTimeout(8000);
  const rows = [
    ["Matemática", 120, 20, 17, 0],
    ["Biologia", 90, 20, 15, 1],
    ["Química", 75, 15, 12, 3],
    ["Física", 45, 10, 7, 4],
    ["Literatura", 30, 0, 0, 5],
    ["Matemática", 60, 10, 8, 6],
    ["Matemática", 240, 40, 28, 8],
  ].map(([sub, min, total, hit, d], i) => ({
    id: String(i),
    sub,
    min,
    total,
    hit,
    t: 2,
    date: shift(day, -d),
    topic: "Privado " + i,
  }));
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  async function open(data) {
    await p.evaluate(
      (rows) =>
        localStorage.setItem(
          "vestly:local",
          JSON.stringify({
            p: { name: "Sigiloso", ready: true, weekly: 12 },
            rows,
            extra: [],
          }),
        ),
      data,
    );
    await p.reload();
    await click("Abrir Vestly");
    await click("Evolução");
  }
  async function render() {
    await p.evaluate(() => {
      window.labels = [];
      const original = CanvasRenderingContext2D.prototype.fillText;
      if (window.captured) return;
      window.captured = true;
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        window.labels.push(args[0]);
        return original.apply(this, args);
      };
    });
    await click("Exportar retrospectiva");
    await p.locator("dialog img").evaluate((img) => img.decode());
    assert.equal(
      await p.locator("dialog img").evaluate((img) => img.naturalWidth),
      1080,
    );
    assert(
      await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
    const text = await p.evaluate(() => window.labels.join("|"));
    assert.doesNotMatch(text, /Privado|Sigiloso|NaN|undefined/);
    return text;
  }
  await open(rows);
  await p.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: { value: ({ files }) => files.length === 1 },
      share: {
        value: async ({ files }) => {
          window.shared = files[0].type;
        },
      },
    });
  });
  const labels = await render();
  assert.match(labels, /7h/);
  assert.match(labels, /Antes  4h/);
  assert.match(labels, /\+8,7 p.p./);
  assert.match(labels, /25 \/ 30/);
  await click("Compartilhar imagem");
  assert.equal(await p.evaluate(() => window.shared), "image/png");
  const downloaded = p.waitForEvent("download");
  await click("Baixar PNG");
  const file = await downloaded;
  assert.match(file.suggestedFilename(), /2026-05-04_2026-05-10.png/);
  if (process.env.CARD_SAMPLE) await file.saveAs(process.env.CARD_SAMPLE);
  await p.keyboard.press("Escape");
  await p
    .locator("select")
    .filter({ has: p.locator("option", { hasText: "Todas" }) })
    .first()
    .selectOption({ label: "Química" });
  const filtered = await render();
  assert.doesNotMatch(filtered, /Matemática|Biologia/);
  assert.match(filtered, /12 \/ 15/);
  await click("Fechar");
  await p.setViewportSize({ width: 320, height: 720 });
  await open([]);
  assert.match(await render(), /Nenhuma sessão/);
  await click("Fechar");
  await open(
    Array.from({ length: 15 }, (_, i) => ({
      ...rows[0],
      id: String(i),
      sub: "Disciplina extensa ".repeat(6) + i,
    })),
  );
  const long = await render();
  assert.match(long, /Outras disciplinas \(5\)/);
  assert.match(long, /…/);
  assert.deepEqual(errors, []);
  console.log(
    "Retrospectiva PNG, comparação, filtro, privacidade, tela pequena e dados extremos OK",
  );
} finally {
  await b.close();
}
