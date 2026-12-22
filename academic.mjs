import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";

const base = process.env.APP_URL || "http://127.0.0.1:5173";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (await c.executablePath()),
  args: c.args,
});
try {
  const page = await browser.newPage({
    timezoneId: "America/Sao_Paulo",
    viewport: { width: 1340, height: 900 },
    serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === new URL(base).origin
      ? route.continue()
      : route.abort();
  });
  await page.clock.install({ time: new Date("2026-05-10T10:00Z") });
  await page.goto(base);
  await page.evaluate(() =>
    localStorage.setItem(
      "vestly:local",
      JSON.stringify({
        p: { ready: true, name: "Teste" },
        rows: [],
        extra: [],
      }),
    ),
  );
  const click = (text) =>
    page
      .getByText(text, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const nav = (name) =>
    page.locator("aside").getByRole("button", { name, exact: true }).click();
  const rows = () =>
    page.evaluate(() => JSON.parse(localStorage["vestly:local"]).rows);
  const plan = async () =>
    (await rows()).filter((x) => x.t === 1 && !x.archived);
  await click("Abrir Vestly");
  await nav("Cronograma");
  await click("Já tenho minha rotina");
  await page.fill("[name=wake]", "09:00");
  await page.fill("[name=sleep]", "19:00");
  const topic = page.locator("[list=plan-topics]");
  await topic.fill("Probabilidade");
  await page.getByLabel("Matéria para o cronograma").selectOption("Física");
  assert.equal(await topic.inputValue(), "");
  assert.equal(
    await page.locator('#plan-topics option[value="Óptica"]').count(),
    1,
  );
  await topic.fill("Óptica");
  await click("Adicionar à lista");
  await page.check("[name=auto]");
  await click("Ver prévia");
  await click("Confirmar plano");
  const [item] = await plan();
  assert.deepEqual(
    [item.sub, item.topic, item.date, item.start],
    ["Física", "Óptica", "2026-05-10", "09:00"],
  );
  await click("Não consegui, replaneja pra mim");
  await click("Descansar hoje");
  await click("Confirmar plano");
  assert.equal((await plan())[0].date, "2026-05-11");
  await click("Desfazer último ajuste");
  assert.deepEqual(await plan(), [item]);
  await click("Tô sem cabeça hoje");
  await click("Confirmar plano");
  assert.deepEqual(
    (await plan()).map((x) => x.min),
    [10, 20],
  );

  await nav("Caderno de erros");
  await click("Cadastrar questão");
  await page.selectOption("select[name=sub]", "Física");
  await page.fill("[name=topic]", "Óptica");
  await page.fill(
    "[name=front]",
    "Qual fenômeno desvia um raio ao mudar de meio?",
  );
  await page.fill("[name=back]", "Refração");
  await click("Cadastrar");
  const answer = async (value) => {
    await page.fill("[name=answer]", value);
    await click("Conferir resposta");
  };
  await answer("Reflexão");
  await answer("Reflexão");
  const mistakes = await rows();
  for (const t of [5, 6]) {
    const links = mistakes.filter((x) => x.t === t);
    assert.equal(links.length, 1);
    assert.equal(links[0].sub, "Física");
    assert.equal(links[0].topic, "Óptica");
  }
  assert.equal((await plan()).filter((x) => x.reinforce).length, 1);
  await click("Caderno de erros · 2");
  await click("Adicionar às dificuldades");
  assert.equal((await rows()).filter((x) => x.t === 8).length, 1);
  await answer(" REFRAÇÃO ");
  await page.getByText("Resposta correta!").waitFor();
  assert.deepEqual(
    (await rows()).filter((x) => x.t === 2).map((x) => x.hit),
    [1, 0, 0],
  );
  await nav("Revisões");
  await click("Esqueci");
  assert.equal((await rows()).find((x) => x.t === 6).date, "2026-05-11");
  assert.equal((await plan()).find((x) => x.reinforce).date, "2026-05-11");
  assert.deepEqual(errors, []);
  console.log(
    "Cronograma, replanejamento, questões, caderno de erros, revisões e cartões OK",
  );
} finally {
  await browser.close();
}
