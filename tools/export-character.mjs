/* Writes assets/img/amr-amer.svg from the inline character in index.html,
   so the shipped asset and the page can never drift apart. */
import { readFileSync, writeFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const match = html.match(/<!-- amr:start -->([\s\S]*?)<!-- amr:end -->/);
if (!match) {
  console.error("character markup not found in index.html");
  process.exit(1);
}
const svg = match[1]
  .trim()
  .replace('<svg class="amr__svg"', '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"')
  .replace(">", '>\n  <style>.amr__steam{animation:amr-steam 3.6s ease-in-out infinite}@keyframes amr-steam{0%{opacity:.15}45%{opacity:.85}100%{opacity:.15}}</style>')
  .replace("<defs>", '<title>عم عامر | Uncle Amer</title>\n  <defs>');

writeFileSync(new URL("../assets/img/amr-amer.svg", import.meta.url), svg + "\n");
console.log("assets/img/amr-amer.svg", svg.length, "bytes");
