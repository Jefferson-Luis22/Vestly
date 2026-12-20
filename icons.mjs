import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import fs from "fs";
let b = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args,
});
let p = await b.newPage();
for (let i of [192, 512]) {
  await p.setContent(
    "<style>body{margin:0}svg{width:" +
      i +
      "px;height:auto}</style>" +
      fs.readFileSync("icon.svg"),
  );
  await p
    .locator("svg")
    .screenshot({ omitBackground: true, path: "public/" + i + ".png" });
}
await b.close();
