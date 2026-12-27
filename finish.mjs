import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
  copyFileSync,
} from "node:fs";
const pilot = process.argv.includes("--piloto");
const out = pilot ? "dist/piloto/" : "dist/";
write(
  out + "index.html",
  read(out + "index.html", "utf8").replace(
    /href="[^"]*manifest[^"]*\.webmanifest"/,
    pilot
      ? 'href="/piloto/manifest.webmanifest"'
      : 'href="./manifest.webmanifest"',
  ),
);
for (const file of ["manifest.webmanifest", "192.png", "512.png"]) {
  copyFileSync("supabase/public/" + file, out + file);
}
if (pilot) {
  const manifest = JSON.parse(read(out + "manifest.webmanifest", "utf8"));
  manifest.name = manifest.short_name = "Vestly Piloto";
  write(out + "manifest.webmanifest", JSON.stringify(manifest));
}
let files = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "192.png",
  "512.png",
  ...readdirSync(out + "assets").map((x) => "assets/" + x),
];
write(
  out + "sw.js",
  `const prefix='${pilot ? "piloto-vestly-" : "vestly-"}',name=prefix+${Date.now()},files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(name).then(async c=>{if(e.request.mode==='navigate'){try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)return r}catch{}return (await c.match('index.html'))||Response.error()}return (await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)}))}
${pilot ? "" : read("push.js", "utf8")}`,
);
if (process.argv.includes("--portable")) {
  let html = read(out + "index.html", "utf8")
    .replace(/<link[^>]*>/g, "")
    .replace(/<script[^]*?<\/script>/, "");
  for (let file of files.filter((x) => x.startsWith("assets/"))) {
    let raw = read(out + file, "utf8");
    if (file.endsWith("css")) html += "<style>" + raw + "</style>";
    if (file.endsWith("js"))
      html +=
        "<script type=module>" +
        raw.replaceAll(/<\/script/gi, "<\\/script") +
        "</script>";
  }
  write("../Vestly.html", html);
}
