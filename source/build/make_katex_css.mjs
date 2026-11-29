// Builds one self-contained KaTeX stylesheet: woff2 fonts embedded as data URIs,
// other font formats dropped. Usage: node make_katex_css.mjs <out.css>
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const dist = path.join(path.dirname(require.resolve("katex/package.json")), "dist");
let css = fs.readFileSync(path.join(dist, "katex.min.css"), "utf8");

// Only the faces this page can reach; the rest of KaTeX's families are dropped.
const KEEP = new Set([
  "KaTeX_Main-Regular", "KaTeX_Main-Bold", "KaTeX_Main-Italic", "KaTeX_Main-BoldItalic",
  "KaTeX_Math-Italic", "KaTeX_Math-BoldItalic", "KaTeX_Caligraphic-Regular", "KaTeX_Caligraphic-Bold",
  "KaTeX_AMS-Regular", "KaTeX_Size1-Regular", "KaTeX_Size2-Regular", "KaTeX_Size3-Regular", "KaTeX_Size4-Regular",
]);

let kept = 0;
css = css.replace(/@font-face\{[^}]*\}/g, (block) => {
  const m = block.match(/url\(fonts\/([A-Za-z0-9_-]+)\.woff2\)/);
  if (!m || !KEEP.has(m[1])) return "";
  const b64 = fs.readFileSync(path.join(dist, "fonts", m[1] + ".woff2")).toString("base64");
  kept++;
  return block
    .replace(/src:[^;}]*/, `src:url(data:font/woff2;base64,${b64}) format("woff2")`)
    .replace(/font-display:[^;}]*;?/, "")
    .replace(/\}$/, ";font-display:swap}");
});
const out = process.argv[2];
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, "/* KaTeX 0.16.11 stylesheet (MIT), fonts embedded as woff2 data URIs */\n" + css);
console.log("katex css", kept, "fonts", fs.statSync(out).size, "bytes");
