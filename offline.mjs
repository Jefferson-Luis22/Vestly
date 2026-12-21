import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import fs from "fs";
let b = await chromium.launch({
  executablePath: process.env.CHROME || (await c.executablePath()),
  args: process.env.CHROME
    ? []
    : c.args.filter((x) => x !== "--single-process"),
});
let p = await b.newPage();
await p.goto(process.argv[2] || "http://localhost:4197/");
await p.waitForFunction(
  async () =>
    (await navigator.serviceWorker.getRegistration())?.active?.state ===
    "activated",
  null,
  { timeout: 20000 },
);
await p.waitForFunction(() => !!navigator.serviceWorker.controller);
await p.context().setOffline(true);
await p.reload();
await p.getByText("Abrir Vestly").click({ timeout: 4000 });
await p.getByText("Seu plano de estudos").waitFor({ timeout: 4000 });
console.log("Offline OK");
await b.close();
