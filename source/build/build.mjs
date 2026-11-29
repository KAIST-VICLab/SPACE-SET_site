// Assembles index.html from src/: includes, build-time diagrams, pre-rendered math, inlined CSS/JS
// and data. Usage: node build/build.mjs [--variant=github|artifact] [--out=<dir>]
//   github   (default) the deployable page: full paper title, paper link, social-card metadata
//   artifact a preview build without the PDF link and without site-specific metadata
// Links, title and site URL come from site.config.json next to this folder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import katex from "katex";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const SRC = path.join(root, "src");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const variant = arg("variant", "github");
const OUT = arg("out") ? path.resolve(process.cwd(), arg("out")) : path.join(root, "site");
const CFG = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const MACROS = {
  "\\x": "\\mathbf{x}",
  "\\u": "\\mathbf{u}",
  "\\h": "\\mathbf{h}",
  "\\eps": "\\boldsymbol{\\epsilon}",
  "\\G": "\\mathcal{G}",
  "\\Lo": "\\mathcal{L}",
  "\\Tc": "\\mathcal{T}",
  "\\Ec": "\\mathcal{E}",
  "\\Dc": "\\mathcal{D}",
  "\\Hc": "\\mathcal{H}",
  "\\N": "\\mathcal{N}",
  "\\U": "\\mathcal{U}",
  "\\sg": "\\operatorname{sg}",
  "\\one": "\\mathbf{1}",
};

let mathCount = 0;
function tex(src, display) {
  mathCount++;
  try {
    return katex.renderToString(src.trim(), { displayMode: display, throwOnError: true, macros: { ...MACROS }, strict: "ignore", output: "htmlAndMathml" });
  } catch (e) {
    throw new Error(`KaTeX failed on: ${src}\n${e.message}`);
  }
}
function renderMath(html) {
  html = html.replace(/\\\[([\s\S]+?)\\\]/g, (_, s) => tex(s, true));
  html = html.replace(/(\(?)\\\(([\s\S]+?)\\\)([,.;:)]?)/g, (_, o, s, p) => (o || p ? `<span class="nw">${o}${tex(s, false)}${p}</span>` : tex(s, false)));
  return html;
}

async function expand(file, depth = 0) {
  let html = fs.readFileSync(file, "utf8");
  const dir = path.dirname(file);
  // includes
  const incRe = /<!--#include file="([^"]+)"-->/g;
  let m; const parts = []; let last = 0;
  while ((m = incRe.exec(html))) {
    parts.push(html.slice(last, m.index));
    parts.push(await expand(path.join(dir, m[1]), depth + 1));
    last = m.index + m[0].length;
  }
  parts.push(html.slice(last));
  html = parts.join("");
  // build-time diagrams
  const diaRe = /<!--#diagram name="([^"]+)"(?: arg="([^"]*)")?-->/g;
  const out = []; last = 0;
  while ((m = diaRe.exec(html))) {
    out.push(html.slice(last, m.index));
    const mod = await import(pathToFileURL(path.join(SRC, "diagrams", m[1] + ".mjs")).href + "?t=" + Date.now());
    out.push(mod.default({ variant, arg: m[2] || "" }));
    last = m.index + m[0].length;
  }
  out.push(html.slice(last));
  return out.join("");
}

const cat = (dir, ext) => fs.readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(dir, f), "utf8")).join("\n\n");

// The preview build cannot carry the PDF, so its paper button stays a labelled placeholder.
const LINKS = variant === "artifact" ? { ...CFG.links, paper: "" } : { ...CFG.links };
const PENDING = { paper: variant === "artifact" ? "PDF in the site zip" : "soon", arxiv: "soon", code: "soon", huggingface: "soon" };

let page = await expand(path.join(SRC, "page.html"));
page = renderMath(page);
page = page.replace(/<!--#data name="([^"]+)" file="([^"]+)"-->/g, (_, name, f) => {
  const json = fs.readFileSync(path.join(root, f), "utf8").replace(/</g, "\\u003c");
  return `<script type="application/json" id="data-${name}">${json}</script>`;
});
page = page.replace("<!--#css-->", () => `<style>\n${cat(path.join(SRC, "css"), ".css")}\n</style>`);
page = page.replace("<!--#js-->", () => `<script>\n${cat(path.join(SRC, "js"), ".js")}\n</script>`);
// hero link buttons: a real href where one is known, otherwise a clearly disabled placeholder
page = page.replace(/data-link="(\w+)"/g, (_, k) => {
  if (!LINKS[k]) return `role="link" aria-disabled="true" data-link-pending="${k}"`;
  return `href="${esc(LINKS[k])}"` + (/^https?:/.test(LINKS[k]) ? ` target="_blank" rel="noopener"` : "");
});
page = page.replace(/<!--#pending (\w+)-->/g, (_, k) => (LINKS[k] ? "" : `<span class="soon"> (${PENDING[k]})</span>`));
// Archivo: self-hosted files on the deployable site; the preview build may only load fonts from Google Fonts
page = page.replace("<!--#fonts-->", () => {
  if (variant === "artifact") {
    return [
      `<link rel="preconnect" href="https://fonts.googleapis.com">`,
      `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
      `<link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&amp;display=swap" rel="stylesheet">`,
    ].join("\n");
  }
  const range = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
  const face = (style) => `@font-face{font-family:'Archivo';font-style:${style};font-weight:100 900;font-stretch:62% 125%;font-display:swap;src:url(assets/fonts/archivo-latin-wdth-${style}.woff2) format('woff2');unicode-range:${range}}`;
  // no preload hint: it is refused when the page is opened straight from disk, and the faces load without it
  return `<style>\n${face("normal")}\n${face("italic")}\n</style>`;
});
// title and social-card metadata
page = page.replace("<!--#title-->", () => esc(variant === "artifact" ? "SPACE-SET project page" : CFG.title));
page = page.replace("<!--#social-->", () => {
  if (variant === "artifact" || !CFG.url) return "";
  const u = CFG.url.replace(/\/?$/, "/");
  return [
    `<link rel="canonical" href="${esc(u)}">`,
    `<meta property="og:url" content="${esc(u)}">`,
    `<meta property="og:image" content="${esc(u)}assets/og.jpg">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n");
});

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "index.html"), page);
console.log(`built ${variant}: index.html ${(page.length / 1024).toFixed(0)} KB, ${mathCount} formulas`);
