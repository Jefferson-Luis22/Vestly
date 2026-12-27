import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args,
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 840 } });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await p.goto(
    process.argv[2] || "file://" + process.cwd() + "/../Vestly.html",
  );
  const click = (x) =>
      p.getByText(x, { exact: true }).filter({ visible: true }).first().click(),
    fill = (id, v) => p.locator('[name="' + id + '"]').fill(v);

  await p.screenshot({ path: "../entry.png" });
  await click("Abrir Vestly");
  await fill("name", "Jefferson");
  await fill("goal", "Medicina");
  await fill("weekly", "21");
  await click("Salvar");
  await click("Registrar estudo");
  await fill("topic", "Funções");
  await fill("min", "90");
  await fill("total", "20");
  await fill("hit", "16");
  await p.check("[name=review]");
  await click("Salvar");
  await p.reload();
  await click("Abrir Vestly");
  await p.getByText("80%").first().waitFor();
  await p.screenshot({ path: "../home.png" });
  await click("Flashcards");
  await click("flashcard");
  await fill("topic", "Funções");
  await fill("front", "Vértice?");
  await fill("back", "$x_v=-b/(2a)$");
  await click("Salvar");
  await click("Começar revisão");
  await click("Toque para virar");
  await click("Bom · 3d");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Início");
  await p.screenshot({ path: "../mobile.png" });
  const destinations = [
    "Início",
    "Cronograma",
    "Evolução",
    "Perfil",
    "Mapa de estudos",
    "Flashcards",
    "Revisões",
    "Metas",
    "Redações",
    "Caderno de erros",
    "Simulados",
    "Questões e histórico",
    "Datas de provas",
    "Convidar amigos",
    "Foco e Estuda Junto",
  ];
  const menu = p.getByRole("button", {
    name: "Abrir menu de navegação",
    exact: true,
  });
  const sidebar = p.locator("aside");
  for (const [width, height] of [
    [390, 844],
    [320, 640],
    [768, 1024],
    [1280, 840],
  ]) {
    await p.setViewportSize({ width, height });
    for (const name of destinations) {
      if (width <= 820) await menu.click();
      await sidebar.getByRole("button", { name, exact: true }).click();
      await sidebar
        .locator('[aria-current="page"]')
        .filter({ hasText: name })
        .waitFor({ state: "attached" });
      if (width <= 820) await sidebar.waitFor({ state: "hidden" });
      const contentWidth = await p.evaluate(
        () => document.documentElement.scrollWidth,
      );
      assert(
        contentWidth <= width,
        `${name} mede ${contentWidth}px em ${width}px`,
      );
    }
    await p
      .getByRole("button", { name: "Voltar ao início", exact: true })
      .click();
    await p.getByText("Registrar estudo", { exact: true }).first().waitFor();
    console.log(`${destinations.length} telas em ${width} × ${height} OK`);
  }
  assert.deepEqual(errors, [], "Erros de JavaScript ou do console");
} finally {
  await b.close();
}
