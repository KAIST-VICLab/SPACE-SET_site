import { Dia } from "../../build/dia.mjs";

// (b) dual-stream DiT block, (c) shared DiT block, (d) PiT block, redrawn from the paper's
// supplementary figure as three vertical signal paths. arg = "b" | "c" | "d".
// data-s="<steps>" tags drive the per-block walk-through (see the step lists in architecture.html).
const R = String.raw;
const SYM = { N: "<i>N</i>", "2N": "2<i>N</i>" };
const shp = (k) => `<span class="shp" data-shp="${k}">${SYM[k]}</span>`;
const H = 824;

function make(id, W, label) {
  const d = new Dia({ W, H, id: "dia-blk-" + id, cls: "dia-blk dia-blk-" + id, label });
  const api = {
    d,
    // card with a bold first line and smaller following lines
    card(nid, x, y, w, h, cls, lines, s, extra = "") {
      const html = lines.map((l, i) => (i === 0 ? `<b>${l}</b>` : `<span>${l}</span>`)).join("");
      return d.node(nid, x, y, w, h, html, { cls: "am " + cls + (extra ? " " + extra : ""), attrs: `data-s="${s}"` });
    },
    op(nid, cx, y, sym, s) { return d.node(nid, cx - 14, y, 28, 28, sym, { cls: "aop", attrs: `data-s="${s}"` }); },
    wire(pts, cls, s, o = {}) { d.wire(pts, { cls, attrs: `data-s="${s}"`, ...o }); },
    down(a, b, cls, s, off = 0) { const p = d.at(a, "b", off), q = d.at(b, "t"); d.wire([p, [p[0], q[1]]], { cls, attrs: `data-s="${s}"` }); },
    lab(x, y, html, anchor, s, cls = "wl wl-time", w = 70) { d.text(x, y, html, { anchor, w, cls, attrs: `data-s="${s}"` }); },
  };
  return api;
}

// ---------------------------------------------------------------------------------------------------
function dual() {
  const g = make("b", 560, "Dual-stream DiT block. EO and SAR tokens are normalized, scaled and shifted with time-dependent parameters, and projected by one fused linear layer into attention and MLP inputs. Attention is computed jointly over both streams while each stream keeps its own SwiGLU. Attention and MLP outputs are concatenated, projected, gated and added back to each stream.");
  const { d, card, op, wire, down, lab } = g;
  card("et", 225, 8, 110, 28, "am-time tok", [R`\(\mathbf e_t\in\mathbb R^{1024}\)`], "1");
  card("mod", 150, 54, 260, 46, "am-time", ["SiLU → Linear 1024→3072", R`per stream: \((\mu,\sigma,\alpha)_{e/s}\)`], "1");
  down("et", "mod", "w-time", "1");
  const S = [
    { k: "e", cls: "am-eo", w: "w-eo", x: 50, cx: 156, sw: 50, qx: 130, name: "EO", rail: 16, arail: 32, modx: 150, side: 50 },
    { k: "s", cls: "am-sar", w: "w-sar", x: 298, cx: 404, sw: 442, qx: 298, name: "SAR", rail: 544, arail: 528, modx: 410, side: 510 },
  ];
  for (const c of S) {
    const sub = c.k;
    card("tok" + sub, c.x, 126, 212, 34, c.cls + " tok", [`${c.name} tokens: ${shp("N")} × 1024`], "2 7");
    card("ln" + sub, c.x, 182, 212, 30, c.cls, ["LayerNorm"], "2");
    card("ss" + sub, c.x, 234, 212, 46, c.cls, ["Scale &amp; shift", R`\((1+\sigma_${sub})\odot\mathbf y+\mu_${sub}\)`], "2");
    card("fu" + sub, c.x, 302, 212, 46, c.cls, ["Fused Linear 1024→8576", "QKV 3072 | MLP 5504"], "3");
    card("qkv" + sub, c.qx, 372, 132, 78, c.cls, ["Q, K, V: each 1024", "Q/K RMSNorm (64)", "2D RoPE", "16 heads × 64"], "4", "am-s");
    card("sg" + sub, c.sw, 372, 68, 156, c.cls, ["SwiGLU", "5504", "↓", "2752"], "5", "am-s");
    card("cc" + sub, c.x, 552, 212, 46, c.cls, ["Channel concat", "1024 + 2752 = 3776"], "6");
    card("li" + sub, c.x, 620, 212, 30, c.cls, ["Linear 3776→1024"], "6");
    card("ga" + sub, c.x, 672, 212, 32, "am-time", [R`Gate: \(\alpha_${sub}\odot\mathbf y\)`], "7");
    op("pl" + sub, c.cx, 726, "+", "7");
    card("out" + sub, c.x, 778, 212, 34, c.cls + " tok", [`Updated ${c.name} tokens`], "7");
    down("tok" + sub, "ln" + sub, c.w, "2");
    down("ln" + sub, "ss" + sub, c.w, "2");
    down("ss" + sub, "fu" + sub, c.w, "2 3");
    const qcx = c.qx + 66, scx = c.sw + 34;
    wire([[qcx, 348], [qcx, 372]], c.w, "3 4");
    wire([[scx, 348], [scx, 372]], c.w, "3 5");
    wire([[qcx, 450], [qcx, 474]], c.w, "4");
    wire([[qcx, 528], [qcx, 552]], c.w, "4 6");
    wire([[scx, 528], [scx, 552]], c.w, "5 6");
    down("cc" + sub, "li" + sub, c.w, "6");
    down("li" + sub, "ga" + sub, c.w, "6 7");
    wire([[c.cx, 704], [c.cx, 726]], c.w, "7");
    wire([[c.cx, 754], [c.cx, 778]], c.w, "7");
    // residual around the whole block, and the gate parameter from the modulation
    wire([[c.side, 143], [c.rail, 143], [c.rail, 740], [c.cx + (c.k === "e" ? -14 : 14), 740]], c.w + " w-res", "7", { rad: 10 });
    wire([[c.modx, 77], [c.arail, 77], [c.arail, 688], [c.side, 688]], "w-time", "1 7", { rad: 10 });
    // scale and shift parameters down the middle
    wire([[280, 100], [280, 257], [c.k === "e" ? 262 : 298, 257]], "w-time", "1 2", { rad: 8 });
  }
  card("mhsa", 130, 474, 300, 54, "am-joint", [`Joint MHSA over ${shp("2N")} tokens`, "concat EO / SAR Q, K, V → attention → split"], "4");
  lab(274, 214, R`\(\sigma_e,\mu_e\)`, "r", "1 2");
  lab(286, 214, R`\(\sigma_s,\mu_s\)`, "l", "1 2");
  lab(38, 58, R`\(\alpha_e\)`, "l", "1 7", "wl wl-time", 30);
  lab(522, 58, R`\(\alpha_s\)`, "r", "1 7", "wl wl-time", 30);
  return d.render();
}

// ---------------------------------------------------------------------------------------------------
function shared() {
  const g = make("c", 352, "Shared DiT block. One sequence of concatenated EO and SAR tokens is normalized, scaled and shifted, and projected by one fused linear layer into attention inputs and MLP features. Self-attention and a SwiGLU run in parallel, their outputs are concatenated, projected, gated and added to the block input.");
  const { d, card, op, wire, down, lab } = g;
  const c = "am-mix", w = "w-mix";
  card("et", 99, 8, 110, 28, "am-time tok", [R`\(\mathbf e_t\in\mathbb R^{1024}\)`], "1");
  card("mod", 44, 54, 220, 46, "am-time", ["SiLU → Linear 1024→3072", R`\((\mu,\sigma,\alpha)\)`], "1");
  down("et", "mod", "w-time", "1");
  card("tok", 34, 126, 240, 34, c + " tok", [`Tokens: ${shp("2N")} × 1024`], "2 7");
  card("ln", 34, 182, 240, 30, c, ["LayerNorm (no affine)"], "2");
  card("ss", 34, 234, 240, 46, c, ["Scale &amp; shift", R`\((1+\sigma)\odot\mathbf y+\mu\)`], "2");
  card("fu", 34, 302, 240, 46, c, ["Fused Linear 1024→8576", "QKV 3072 | MLP 5504"], "3");
  card("qkv", 34, 372, 114, 66, c, ["Q, K, V: each 1024", "Q/K RMSNorm (64)", "2D RoPE"], "4", "am-s");
  card("sp", 160, 372, 114, 66, c, ["Split MLP features", R`\(M_g,\ M_v\)`, "each 2752"], "5", "am-s");
  card("mhsa", 34, 462, 114, 66, c, [`MHSA: ${shp("2N")} tokens`, "16 heads × 64", "output width 1024"], "4", "am-s");
  card("sg", 160, 462, 114, 66, c, ["SwiGLU", R`\(\mathrm{SiLU}(M_g)\odot M_v\)`, "output width 2752"], "5", "am-s");
  card("cc", 34, 552, 240, 46, c, ["Channel concat", "1024 + 2752 = 3776"], "6");
  card("li", 34, 620, 240, 30, c, ["Linear 3776→1024"], "6");
  card("ga", 34, 672, 240, 32, "am-time", [R`Gate: \(\alpha\odot\mathbf y\)`], "7");
  op("pl", 154, 726, "+", "7");
  card("out", 34, 778, 240, 34, c + " tok", [`Updated tokens: ${shp("2N")} × 1024`], "7");
  down("tok", "ln", w, "2"); down("ln", "ss", w, "2"); down("ss", "fu", w, "2 3");
  wire([[91, 348], [91, 372]], w, "3 4"); wire([[217, 348], [217, 372]], w, "3 5");
  wire([[91, 438], [91, 462]], w, "4"); wire([[217, 438], [217, 462]], w, "5");
  wire([[91, 528], [91, 552]], w, "4 6"); wire([[217, 528], [217, 552]], w, "5 6");
  down("cc", "li", w, "6"); down("li", "ga", w, "6 7");
  wire([[154, 704], [154, 726]], w, "7"); wire([[154, 754], [154, 778]], w, "7");
  wire([[34, 143], [14, 143], [14, 740], [140, 740]], w + " w-res", "7", { rad: 10 });
  wire([[264, 88], [296, 88], [296, 257], [274, 257]], "w-time", "1 2", { rad: 8 });
  wire([[264, 66], [336, 66], [336, 688], [274, 688]], "w-time", "1 7", { rad: 10 });
  lab(302, 164, R`\(\sigma,\mu\)`, "l", "1 2", "wl wl-time", 32);
  lab(348, 46, R`\(\alpha\)`, "r", "1 7", "wl wl-time", 30);
  return d.render();
}

// ---------------------------------------------------------------------------------------------------
function pit() {
  const g = make("d", 450, "PiT block. Per-pixel features of each patch are normalized, flattened and compressed to one token per patch. Self-attention runs across the patch tokens, the result is expanded back to pixels, scaled and shifted, and added to the input. A pixel-wise MLP with a second scale and shift and a second residual follows. The scale and shift parameters come from the patch condition and the time embedding.");
  const { d, card, op, wire, down, lab } = g;
  const c = "am-pix", w = "w-pix";
  card("pt", 34, 8, 228, 34, c + " tok", [`Pixel tokens: [B·${shp("N")}, 256, 16]`], "2 4");
  card("r1", 34, 62, 228, 30, c, ["RMSNorm (16)"], "2");
  card("fl", 34, 112, 228, 46, c, ["Flatten patch: 256 × 16 = 4096", "Linear compression 4096→1024"], "2");
  card("qk", 34, 178, 228, 46, c, ["QKV projection 1024→3072", "Q, K, V: 16 heads × 64"], "3");
  card("qn", 34, 244, 228, 30, c, ["Q/K RMSNorm (64) + 2D RoPE"], "3");
  card("at", 34, 294, 228, 62, c, [`MHSA over ${shp("N")} patch tokens`, "concatenate heads", "output projection 1024→1024"], "3");
  card("ex", 34, 376, 228, 46, c, ["Linear expansion 1024→4096", "reshape to 256 × 16"], "4");
  card("s1", 34, 442, 228, 46, c, ["Scale &amp; shift", R`\((1+\sigma_1)\odot\mathbf A+\mu_1\)`], "4");
  op("p1", 148, 508, "+", "4");
  card("r2", 34, 556, 228, 30, c, ["RMSNorm (16)"], "5");
  card("ml", 34, 606, 228, 30, c, ["Pixel MLP: 16→64 → GELU → 16"], "5");
  card("s2", 34, 656, 228, 46, c, ["Scale &amp; shift", R`\((1+\sigma_2)\odot\mathbf M+\mu_2\)`], "5");
  op("p2", 148, 722, "+", "5");
  card("out", 34, 778, 228, 34, c + " tok", ["Updated pixels"], "5");
  ["pt r1 2", "r1 fl 2", "fl qk 2 3", "qk qn 3", "qn at 3", "at ex 3 4", "ex s1 4", "r2 ml 5", "ml s2 5"].forEach((e) => {
    const [a, b, ...s] = e.split(" "); down(a, b, w, s.join(" "));
  });
  wire([[148, 488], [148, 508]], w, "4"); wire([[148, 536], [148, 556]], w, "4 5");
  wire([[148, 702], [148, 722]], w, "5"); wire([[148, 750], [148, 778]], w, "5");
  wire([[34, 25], [14, 25], [14, 522], [134, 522]], w + " w-res", "4", { rad: 10 });
  wire([[148, 546], [14, 546], [14, 736], [134, 736]], w + " w-res", "5", { rad: 10 });
  // per-pixel modulation from the patch condition and the time embedding
  card("c1", 300, 8, 140, 46, "am-time", [R`\(\mathrm{SiLU}(\mathbf C_{ij}+\mathbf e_t)\)`, "width 1024"], "1");
  card("c2", 300, 84, 140, 92, "am-time", ["Linear 1024→16384", "reshape: 256 × 64", R`\((\sigma_1,\mu_1,\sigma_2,\mu_2)\)`, "each 256 × 16"], "1");
  down("c1", "c2", "w-time", "1");
  wire([[370, 176], [370, 465], [262, 465]], "w-time", "1 4", { rad: 10 });
  wire([[370, 176], [370, 679], [262, 679]], "w-time", "1 5", { rad: 10 });
  lab(316, 446, R`\(\sigma_1,\mu_1\)`, "c", "1 4", "wl wl-time", 80);
  lab(316, 660, R`\(\sigma_2,\mu_2\)`, "c", "1 5", "wl wl-time", 80);
  return d.render();
}

export default function ({ arg }) {
  if (arg === "b") return dual();
  if (arg === "c") return shared();
  if (arg === "d") return pit();
  throw new Error("arch_blocks: unknown block " + arg);
}
