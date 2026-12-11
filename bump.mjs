/* Stamps a build id on every internal asset URL so a deploy can never mix
   freshly published HTML with JavaScript the browser still has cached.
   Run before pushing: node bump.mjs <build-id> */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";

const build = process.argv[2] || String(Date.now());
const roots = ["assets/js", "admin/js"];

/* Every module under both trees, including views/. An import without a query
   string is cached by the browser by its bare URL, so it has to be stamped
   too: otherwise an old view module runs against a freshly deployed shell. */
function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = `${dir}/${entry}`;
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".js") ? [path] : [];
  });
}

for (const path of roots.flatMap(walk)) {
  const before = readFileSync(path, "utf8");
  const after = before.replace(/(from\s+"(\.{1,2}\/[\w./-]+\.js))(\?v=[\w.-]+)?(")/g, `$1?v=${build}$4`);
  if (after !== before) writeFileSync(path, after);
}

/* Both pages get the same build id: the dashboard has its own entry HTML and
   its own stylesheet, and a stale stamp there is how a browser keeps serving
   an old admin after a deploy. */
for (const file of ["index.html", "admin/index.html"]) {
  const html = readFileSync(file, "utf8");
  const stamped = html
    .replace(/(src="(?:assets\/js|js)\/[\w.-]+\.js)(\?v=[\w.-]+)?(")/g, `$1?v=${build}$3`)
    .replace(/(href="(?:assets\/css|)\/?[\w.-]*\.css)(\?v=[\w.-]+)?(")/g, `$1?v=${build}$3`);
  writeFileSync(file, stamped);
}
console.log(`stamped build ${build}`);
