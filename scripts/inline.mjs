// Inlines the Vite build into one self-contained HTML file that runs from file://.
// Output: AuroraStardust.html (repo root) + docs/AuroraStardust.html (GitHub Pages).
import { readFileSync, writeFileSync, readdirSync, copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");
let html = readFileSync(path.join(docs, "index.html"), "utf8");

const assetsDir = path.join(docs, "assets");
const assets = readdirSync(assetsDir);

html = html.replace(/<script[^>]*src="\.\/assets\/([^"]+\.js)"[^>]*><\/script>/g, (_, file) => {
  const js = readFileSync(path.join(assetsDir, file), "utf8").replace(/<\/script/gi, "<\\/script");
  return `<script type="module">\n${js}\n</script>`;
});

html = html.replace(/<link[^>]*href="\.\/assets\/([^"]+\.css)"[^>]*>/g, (_, file) => {
  const css = readFileSync(path.join(assetsDir, file), "utf8").replace(/<\/style/gi, "<\\/style");
  return `<style>\n${css}\n</style>`;
});

const outName = "AuroraStardust.html";
writeFileSync(path.join(docs, outName), html, "utf8");
copyFileSync(path.join(docs, outName), path.join(root, outName));

const kb = (Buffer.byteLength(html, "utf8") / 1024).toFixed(1);
console.log(`[inline] ${outName} written (${kb} KB) -> root + docs/`);
console.log(`[inline] assets: ${assets.join(", ")}`);
