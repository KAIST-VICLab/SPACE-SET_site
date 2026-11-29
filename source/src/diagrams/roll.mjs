import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The training "score": phases, curriculum stages, which loss is active when, the flow-time
// sampler, and test FID over training. Nine columns, one per stop of the method stepper.
const here = path.dirname(fileURLToPath(import.meta.url));
const charts = JSON.parse(fs.readFileSync(path.join(here, "../../data/charts.json"), "utf8"));
const R = String.raw;

const STOPS = [
  { name: "ReFlowSET", upd: "pretrained", ph: "base" },
  { name: "Stage I", upd: "0 – 20k", ph: "ept" },
  { name: "Stage II", upd: "20k – 40k", ph: "ept" },
  { name: "Stage III", upd: "40k – 60k", ph: "ept" },
  { name: "Stage I", upd: "60k – 80k", ph: "spa" },
  { name: "Stage II", upd: "80k – 100k", ph: "spa" },
  { name: "Stage III", upd: "100k – 120k", ph: "spa" },
  { name: "1- and 2-step", upd: "120k – 130k", ph: "lfa" },
  { name: "Inference", upd: "deployed", ph: "base" },
];

// row: [label html, class, cells(9)]
const ROWS = [
  [R`Flow loss`, "l-flow", ["", "FM", "FM", "FM", "PUFM", "PUFM", "PUFM", "PUFM", ""]],
  [R`REPA`, "l-repa", ["", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.25", ""]],
  [R`Perceptual <small>LPIPS / SAT</small>`, "l-perc", ["", "", "0.1 / 0.01", "0.1 / 0.01", "", "0.1 / 0.01", "0.1 / 0.01", "per call", ""]],
  [R`Adversarial`, "l-gan", ["", "", "", "0.05", "", "", "0.05", "per call", ""]],
  [R`CPD <small>EPT teacher</small>`, "l-cpd", ["", "", "", "", "1", "1", "1", "", ""]],
  [R`Endpoint <small>SPA teacher</small>`, "l-teach", ["", "", "", "", "", "", "", "MAE + perc.", ""]],
];

// ---- sampler glyphs --------------------------------------------------------------------------------
function logitNormalPath(mu, sigma, w = 44, h = 16) {
  const pts = [];
  let max = 0;
  for (let i = 1; i < 60; i++) {
    const t = i / 60;
    const z = (Math.log(t / (1 - t)) - mu) / sigma;
    const p = Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI) * t * (1 - t));
    pts.push([t, p]);
    max = Math.max(max, p);
  }
  let d = `M0 ${h}`;
  for (const [t, p] of pts) d += `L${(t * w).toFixed(1)} ${(h - (p / max) * (h - 1.5)).toFixed(1)}`;
  return d + `L${w} ${h}Z`;
}
const G = {
  ln: `<svg class="smp" viewBox="0 0 44 18" aria-hidden="true"><path d="${logitNormalPath(-0.8, 0.8)}"/><path class="ax" d="M0 16.500H44"/></svg><span>logit-normal</span>`,
  u: `<svg class="smp" viewBox="0 0 44 18" aria-hidden="true"><path d="M0 16V7H44V16Z"/><path class="ax" d="M0 16.500H44"/></svg><span>uniform</span>`,
  fx: `<svg class="smp smp-fx" viewBox="0 0 44 18" aria-hidden="true"><path class="tick" d="M1.500 16V3M22 16V3"/><path class="ax" d="M0 16.500H44"/></svg><span>fixed: 0, or 0 and 0.5</span>`,
};
const SAMPLER = ["", G.ln, G.u, G.u, G.ln, G.u, G.u, G.fx, ""];

// ---- FID sparkline (log scale), 7 columns: six 20k stages and the 10k LFA interval ---------------------
const X = (k) => (k <= 120 ? (k / 20) * 100 : 600 + ((k - 120) / 10) * 100);
const LO = Math.log(13), HI = Math.log(150);
const Y = (v) => ((HI - Math.log(v)) / (HI - LO)) * 100;
const pathOf = (pts) => pts.map(([k, v], i) => `${i ? "L" : "M"}${X(k).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
const fid = charts.testmetrics.fid;
const end = (s) => fid[s][fid[s].length - 1];
const pct = (x) => (x / 700 * 100).toFixed(2) + "%";
const dot = (s, cls, label, dy) => {
  const [k, v] = end(s);
  return `<span class="fd ${cls}" style="left:${pct(X(k))};top:${Y(v).toFixed(1)}%"><i></i><b class="num" style="--dy:${dy}">${label}</b></span>`;
};

export default function () {
  const out = [];
  const at = (r, c, span) => `grid-row:${r};grid-column:${span ? `${c}/${c + span}` : c}`;
  out.push(`<div class="roll-scroll"><div class="roll" id="roll">`);
  // row 1: phases (the empty label cell keeps the sticky label column opaque on narrow screens)
  out.push(`<span class="rl rl-0" style="${at(1, 1)}" aria-hidden="true"></span>`);
  out.push(`<span class="rp rp-base" style="${at(1, 2)}">Start</span>`);
  out.push(`<span class="rp rp-ept" style="${at(1, 3, 3)}"><b>EPT</b> EO Pixel Transfer</span>`);
  out.push(`<span class="rp rp-spa" style="${at(1, 6, 3)}"><b>SPA</b> SAR Pixel Adaptation</span>`);
  out.push(`<span class="rp rp-lfa" style="${at(1, 9)}"><b>LFA</b></span>`);
  out.push(`<span class="rp rp-base" style="${at(1, 10)}">Use</span>`);
  // row 2: stops
  out.push(`<span class="rl" style="${at(2, 1)}">Curriculum stage</span>`);
  STOPS.forEach((s, i) => out.push(`<button type="button" class="rs rs-${s.ph}" style="${at(2, i + 2)}" data-go="${i}" aria-pressed="${i === 0}"><b>${s.name}</b><small class="num">${s.upd}</small></button>`));
  // rows 3-8: losses
  ROWS.forEach(([label, cls, cells], k) => {
    const r = 3 + k;
    out.push(`<span class="rl" style="${at(r, 1)}"><i class="sw ${cls}"></i>${label}</span>`);
    cells.forEach((c, i) => out.push(c ? `<span class="rc on ${cls} num" style="${at(r, i + 2)}">${c}</span>` : `<span class="rc" style="${at(r, i + 2)}"></span>`));
  });
  // row 9: sampler
  out.push(`<span class="rl" style="${at(9, 1)}"><span>Flow time \\(t\\) sampler</span></span>`);
  SAMPLER.forEach((g, i) => out.push(`<span class="rc rc-smp${g ? " on" : ""}" style="${at(9, i + 2)}">${g}</span>`));
  // row 10: FID
  out.push(`<span class="rl rl-fid" style="${at(10, 1)}">Test FID ↓<small>QXS-SAROPT, log scale</small></span>`);
  out.push(`<span class="rf rf-start" style="${at(10, 2)}"><b class="num">19.1</b><small>50 steps · 100 NFE</small></span>`);
  out.push(`<span class="rf rf-plot" style="${at(10, 3, 7)}"><span class="rf-in">
<svg viewBox="0 0 700 100" preserveAspectRatio="none" aria-hidden="true">
<path class="fg" d="M0 ${Y(20).toFixed(1)}H700M0 ${Y(50).toFixed(1)}H700M0 ${Y(100).toFixed(1)}H700"/>
<path class="fl fl-ept" d="${pathOf(fid.ept)}"/>
<path class="fl fl-spa" d="${pathOf(fid.spa)}"/>
<path class="fl fl-lfa1" d="${pathOf(fid.lfa1)}"/>
<path class="fl fl-lfa2" d="${pathOf(fid.lfa2)}"/>
</svg>
<span class="fy num" style="top:${Y(100).toFixed(1)}%">100</span><span class="fy num" style="top:${Y(50).toFixed(1)}%">50</span><span class="fy num" style="top:${Y(20).toFixed(1)}%">20</span>
${dot("ept", "fd-ept", "17.9", "-1")}${dot("spa", "fd-spa", "16.8", "-1")}${dot("lfa1", "fd-lfa1", "17.4", "-1")}${dot("lfa2", "fd-lfa2", "15.5", "1")}
</span></span>`);
  out.push(`<span class="rf rf-end" style="${at(10, 10)}"><b class="num">17.4</b><small>1 step · 1 NFE</small><b class="num">15.5</b><small>2 steps · 2 NFE</small></span>`);
  out.push(`<span class="roll-hl" aria-hidden="true"></span>`);
  out.push(`</div></div>`);
  return out.join("\n");
}
