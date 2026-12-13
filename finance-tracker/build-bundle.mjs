// Dev-only helper: concatenates the ES modules into one inlineable script
// for contexts that can't serve multiple files (e.g. a single-file preview).
// Not used by the real app, which loads the modules directly via index.html.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jsDir = path.join(__dirname, "js");

const order = [
  "utils.js",
  "store.js",
  "budget-engine.js",
  "charts.js",
  "components.js",
  "seed.js",
  "views/dashboard.js",
  "views/budget.js",
  "views/transactions.js",
  "views/accounts.js",
  "views/scheduled.js",
  "views/settings.js",
  "app.js",
];

function stripModuleSyntax(src) {
  return src
    .replace(/^import\s*\{[^}]*\}\s*from\s*["'][^"']*["'];?\s*$/gms, "")
    .replace(/^export\s+(function|const|class)\s/gm, "$1 ");
}

let bundled = "";
for (const file of order) {
  const src = fs.readFileSync(path.join(jsDir, file), "utf8");
  bundled += `// ---- ${file} ----\n${stripModuleSyntax(src)}\n\n`;
}

fs.writeFileSync(path.join(__dirname, "bundle.gen.js"), bundled);
console.log(`Wrote bundle.gen.js (${bundled.length} bytes)`);
