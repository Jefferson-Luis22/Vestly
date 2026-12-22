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
  const card = {
    t: 5,
    front: "Capital da França?",
    back: "Paris",
    id: "c",
    topic: "Capitais",
    sub: "Geografia",
    date: day,
  };
  const q = {
    t: 17,
    id: "q",
    front: "Quanto é 2 + 2?",
    back: "4",
    sub: "Matemática",
    topic: "Soma",
  };
  const due = { ...q, id: "r", t: 6, source: "q", date: shift(day, -1) };
  const data = {
    p: { name: "Estudante", ready: true, weekly: 12 },
    extra: [],
    rows: [
      q,
      due,
      card,
      { ...card, id: "future", date: shift(day, 1) },
      { ...due, t: 5, id: "pair" },
      {
        ...q,
        id: "err",
        t: 2,
        total: 1,
        hit: 0,
        date: shift(day, -2),
        question: "q",
      },
      {
        id: "block",
        t: 1,
        reviewId: "r",
        sub: q.sub,
        topic: q.topic,
        min: 10,
        date: day,
        start: "10:30",
      },
    ],
  };
  await p.evaluate(
    (d) => localStorage.setItem("vestly:local", JSON.stringify(d)),
    data,
  );
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const read = () => p.evaluate(() => JSON.parse(localStorage["vestly:local"]));
  await click("Abrir Vestly");
  await p.getByText("Começar minha revisão", { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 850 });
    // O gráfico usa ResizeObserver e se ajusta após a mudança de orientação.
    await p
      .waitForFunction(
        (w) => document.documentElement.scrollWidth <= w,
        width,
        { timeout: 6000 },
      )
      .catch(async () => {
        const outside = await p.evaluate(() =>
          Array.from(document.querySelectorAll("*"))
            .filter((x) => x.getBoundingClientRect().right > innerWidth)
            .map((x) => [x.tagName, x.getAttribute("class")])
            .slice(0, 8),
        );
        assert.fail("Excesso em " + width + "px " + JSON.stringify(outside));
      });
  }
  await p.screenshot({ path: "../vestly-hoje.png" });
  await click("Começar minha revisão");
  await p.getByLabel("Sua resposta").fill("4");
  await click("Conferir resposta");
  await click("Dominei");
  await p.getByText(card.front, { exact: true }).waitFor();
  await click("Ver resposta");
  await p.getByText("Paris", { exact: true }).waitFor();
  await click("Com esforço");
  await p.getByText(/Revisão concluída/).waitFor();
  const saved = await read();
  assert.equal(saved.rows.filter((x) => x.t === 16).length, 2);
  assert.equal(saved.rows.filter((x) => x.t === 2 && x.hit === 1).length, 1);
  assert.ok(saved.rows.find((x) => x.id === "block").done);
  assert.equal(saved.rows.find((x) => x.id === "future").date, shift(day, 1));
  await p.getByText("2 de 2 · 100%", { exact: true }).waitFor();
  await p.getByText("Revisões · 1 · Cartões · 2", { exact: true }).waitFor();
  await click("Perfil");
  await click("Sair");
  await click("Abrir Vestly");
  await p.getByText("2 de 2 · 100%", { exact: true }).waitFor();
  await p.clock.fastForward(86400000);
  await p.getByText("Começar minha revisão", { exact: true }).waitFor();
  await click("Começar minha revisão");
  await click("Deixar para amanhã");
  await p.getByText(/Sugestão adiada/).waitFor();
  assert.equal((await read()).daily.date, shift(day, 1));
  assert.deepEqual(errors, []);
  console.log(
    "Hoje OK • 4 larguras, questão, par vinculado, cartão, planejamento, saída, reabertura, meia-noite e adiamento",
  );
} finally {
  await b.close();
}
