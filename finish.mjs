import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
  copyFileSync,
} from "node:fs";
write(
  "dist/index.html",
  read("dist/index.html", "utf8").replace(
    /href="[^"]*manifest[^"]*\.webmanifest"/,
    'href="./manifest.webmanifest"',
  ),
);
for (const file of ["manifest.webmanifest", "192.png", "512.png"]) {
  copyFileSync("supabase/public/" + file, "dist/" + file);
}
let files = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "192.png",
  "512.png",
  ...readdirSync("dist/assets").map((x) => "assets/" + x),
];
write(
  "dist/sw.js",
  `const name='vestly-'+${Date.now()},files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(k=>k.startsWith('vestly-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(name).then(async c=>{if(e.request.mode==='navigate'){try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)return r}catch{}return (await c.match('index.html'))||Response.error()}return (await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)}))}
${read("push.js", "utf8")}`,
);
if (process.argv.includes("--portable")) {
  let html = read("dist/index.html", "utf8")
    .replace(/<link[^>]*>/g, "")
    .replace(/<script[^]*?<\/script>/, "");
  for (let file of files.filter((x) => x.startsWith("assets/"))) {
    let raw = read("dist/" + file, "utf8");
    if (file.endsWith("css")) html += "<style>" + raw + "</style>";
    if (file.endsWith("js"))
      html +=
        "<script type=module>" +
        raw.replaceAll(/<\/script/gi, "<\\/script") +
        "</script>";
  }
  write("../Vestly.html", html);
}
