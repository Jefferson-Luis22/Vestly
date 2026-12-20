import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import fs from "fs";
let b = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args,
});
let p = await b.newPage();
await p.goto(process.argv[2] || "http://localhost:4197/");
await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
await p.reload();
await p.context().setOffline(true);
await p.reload();
await p.getByText("Abrir Vestly").click({ timeout: 4000 });
await p.getByText("Seu plano de estudos").waitFor({ timeout: 4000 });
console.log("Offline OK");
await b.close();
