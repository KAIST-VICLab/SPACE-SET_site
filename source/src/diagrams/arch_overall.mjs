import { Dia } from "../../build/dia.mjs";

// (a) The fully converted generator, redrawn from the paper's supplementary figure.
// Every part carries data-s="<stages>" so the "trace one forward pass" control can light up one
// stage at a time: 1 tokenize, 2 dual-stream DiT, 3 shared DiT, 4 decoder condition,
// 5 pixel embedding + SAR detail injection, 6 PiT decoder and heads.
const R = String.raw;
// shape symbols are plain italics in the math font; the shape switch swaps them for numbers
const SYM = { N: "<i>N</i>", "2N": "2<i>N</i>", H: "<i>H</i>", W: "<i>W</i>", Neq: "<i>N</i> = (<i>H</i>/16)(<i>W</i>/16)" };
const shp = (k) => `<span class="shp" data-shp="${k}">${SYM[k]}</span>`;
const img = (src, alt = "") => `<img src="assets/img/${src}.webp" alt="${alt}" loading="lazy">`;
const hw = () => `3 × ${shp("H")} × ${shp("W")}`;

export default function () {
  const d = new Dia({
    W: 1350, H: 644, id: "dia-arch", cls: "dia-arch",
    label: "The converted generator. Noisy EO and SAR images pass through pixel adapters into eight dual-stream DiT blocks with joint attention, are concatenated for sixteen shared DiT blocks, and the EO tokens then condition a four-block PiT pixel decoder. The decoder input is a per-pixel embedding of the noisy EO image plus a gated SAR residual. An RGB head outputs the clean EO prediction and a variance head outputs a per-pixel variance used in training.",
  });
  const N = (id, x, y, w, h, html, cls, s, extra = {}) =>
    d.node(id, x, y, w, h, html, { cls, attrs: `data-s="${s}"`, ...extra });
  const T = (x, y, html, o, s) => d.text(x, y, html, { ...o, attrs: `data-s="${s}"` });
  const Wr = (pts, cls, s, o = {}) => d.wire(pts, { cls, attrs: `data-s="${s}"`, ...o });

  // ---- groups (drawn behind the wires) --------------------------------------------------------------
  N("ds", 410, 36, 232, 264, "", "agrp", "2", { back: true });
  N("sh", 806, 36, 196, 264, "", "agrp", "3", { back: true });
  N("inj", 120, 398, 568, 106, "", "agrp agrp-sar", "5", { back: true });

  // ---- inputs ----------------------------------------------------------------------------------------
  T(58, 26, R`Noisy EO \(\x_t^e\)<small>${hw()}</small>`, { anchor: "c", w: 140, cls: "io" }, "1 5");
  N("in-eo", 20, 62, 76, 76, img("unc/row1_ref") + `<span class="grain"></span>`, "th th-lg th-noisy", "1 5");
  T(58, 152, R`SAR \(\tilde\x^s\)<small>${hw()}</small>`, { anchor: "c", w: 140, cls: "io" }, "1 5");
  N("in-sar", 20, 188, 76, 76, img("unc/row1_sar"), "th th-lg", "1 5");

  // ---- pixel adapters ----------------------------------------------------------------------------------
  N("lpa-eo", 132, 60, 196, 80, R`<b>EO-LPA \(\Ec^{\rm EO}_{\theta_1}\)</b><span>Conv 16×16, stride 16: 3→256</span><span>Conv 1×1: 256→1024</span>`, "am am-eo", "1");
  N("lpa-sar", 132, 178, 196, 96, R`<b>SAR-LPA \(\Ec^{\rm SAR}_{\theta_2}\)</b><span>Conv 16×16, stride 16: 3→256</span><span>Conv 1×1: 256→1024</span><span>null condition if \(c=0\)</span>`, "am am-sar", "1");
  Wr([[96, 100], [132, 100]], "w-eo", "1");
  Wr([[96, 226], [132, 226]], "w-sar", "1");

  // ---- dual-stream DiT ------------------------------------------------------------------------------------
  T(526, 46, "Dual-stream DiT ×8", { anchor: "c", w: 220, cls: "agrp-t" }, "2");
  N("tok-eo", 438, 82, 176, 36, `<b>EO: ${shp("N")} × 1024</b>`, "am am-eo tok", "1 2 3");
  N("tok-sar", 438, 208, 176, 36, `<b>SAR: ${shp("N")} × 1024</b>`, "am am-sar tok", "1 2 3");
  Wr([[526, 118], [526, 208]], "w-mix", "2", { arrow: "both", flow: false });
  T(538, 155, "joint attention", { w: 110, cls: "note" }, "2");
  N(null, 466, 264, 120, 24, `<button type="button" class="blk-link" data-blk="b">Block detail (b)</button>`, "blk-ln", "2");
  Wr([[328, 100], [438, 100]], "w-eo", "1");
  Wr([[328, 226], [438, 226]], "w-sar", "1");

  // ---- concat, shared DiT, select ---------------------------------------------------------------------------
  N("cat", 668, 138, 112, 52, `<b>Token concat</b><span>[EO; SAR]</span>`, "am am-mix", "3");
  Wr([[614, 100], [724, 100], [724, 138]], "w-eo", "3");
  Wr([[614, 226], [724, 226], [724, 190]], "w-sar", "3");
  T(904, 46, "Shared DiT ×16", { anchor: "c", w: 190, cls: "agrp-t" }, "3");
  N("tok-sh", 828, 146, 152, 36, `<b>${shp("2N")} × 1024</b>`, "am am-mix tok", "3 4");
  N(null, 844, 264, 120, 24, `<button type="button" class="blk-link" data-blk="c">Block detail (c)</button>`, "blk-ln", "3");
  Wr([[780, 164], [828, 164]], "w-mix", "3");
  N("sel", 1028, 138, 112, 52, `<b>Select EO</b><span>${shp("N")} × 1024</span>`, "am am-eo", "4");
  Wr([[980, 164], [1028, 164]], "w-eo", "4");

  // ---- flow-time embedding ---------------------------------------------------------------------------------------
  N("t", 132, 328, 96, 36, R`<b>Flow time \(t\)</b>`, "am am-time tok", "2 3 4 5");
  N("temb", 262, 320, 290, 52, `<b>Sinusoidal 256 (1000<i class="mi">t</i>)</b><span>Linear 256→1024 → SiLU → Linear 1024</span>`, "am am-time", "2 3 4 5");
  Wr([[228, 346], [262, 346]], "w-time", "2 3 4 5");
  Wr([[500, 320], [500, 300]], "w-time", "2");                                   // into the dual-stream blocks
  Wr([[552, 346], [904, 346], [904, 300]], "w-time", "3");                       // into the shared blocks
  T(566, 327, R`\(\mathbf e_t\in\mathbb R^{1024}\)`, { w: 120, cls: "wl wl-time" }, "2 3 4 5");
  Wr([[904, 346], [904, 404]], "w-time", "4");                                   // into the decoder condition
  Wr([[540, 372], [540, 422]], "w-time", "5");                                   // into the scalar gate

  // ---- decoder condition ---------------------------------------------------------------------------------------------
  N("cond", 818, 404, 172, 44, R`<b>\(\mathrm{SiLU}(\mathbf C_{ij}+\mathbf e_t)\)</b>`, "am am-time", "4 6");
  Wr([[1084, 190], [1084, 426], [990, 426]], "w-eo", "4");
  T(1094, 296, R`\(\mathbf C=\mathbf H\)`, { w: 80, cls: "wl wl-eo" }, "4");

  // ---- SAR detail injection ---------------------------------------------------------------------------------------------
  T(134, 380, "SAR detail injection", { w: 200, cls: "agrp-t agrp-t-sar" }, "5");
  N("cnn", 132, 414, 196, 78, R`<b>SAR CNN \(\mathcal C_\xi\)</b><span>[Conv 3×3 + SiLU] ×4</span><span>3→64→64→64→64</span><span>Conv 1×1: 64→16</span>`, "am am-sar", "5");
  Wr([[58, 264], [58, 453], [132, 453]], "w-sar", "5");
  T(66, 300, "same SAR<br>pixels", { w: 64, cls: "wl wl-sar" }, "5");
  N("mul", 378, 439, 28, 28, "×", "aop", "5");
  Wr([[328, 453], [378, 453]], "w-sar", "5");
  T(353, 432, R`\(\mathcal C_\xi(\tilde\x^s)\)`, { anchor: "c", w: 60, cls: "wl wl-sar" }, "5");
  T(392, 404, R`\(c\)`, { anchor: "c", w: 30, cls: "wl" }, "5");
  Wr([[392, 421], [392, 439]], "w-mix", "5", { flow: false, head: 5 });
  N("gate", 444, 422, 232, 62, R`<b>Scalar gate \(g(t)\)</b><span>Linear 1024→32 → SiLU</span><span>Linear 32→1 → Sigmoid</span>`, "am am-time", "5");
  Wr([[444, 453], [406, 453]], "w-time", "5");
  T(425, 434, R`\(g(t)\)`, { anchor: "c", w: 40, cls: "wl wl-time" }, "5");

  // ---- pixel embedding and the sum ------------------------------------------------------------------------------------------
  N("pemb", 132, 531, 196, 62, R`<b>Pixel embedding \(\mathcal B_\zeta\)</b><span>pixel-wise Linear 3→16</span><span>+ fixed 2D position embedding</span>`, "am am-pix", "5");
  Wr([[20, 100], [8, 100], [8, 562], [132, 562]], "w-eo", "5");
  N("add", 378, 548, 28, 28, "+", "aop", "5");
  Wr([[328, 562], [378, 562]], "w-pix", "5");
  Wr([[392, 467], [392, 548]], "w-sar", "5");
  T(402, 513, R`\(c\,g(t)\,\mathcal C_\xi(\tilde\x^s)\)`, { w: 130, cls: "wl wl-sar" }, "5");
  Wr([[406, 562], [818, 562]], "w-pix", "5 6");
  T(612, 541, R`\(\mathbf F_t\) <span>packed pixels</span>`, { anchor: "c", w: 200, cls: "wl wl-pix" }, "5 6");

  // ---- PiT decoder and heads ----------------------------------------------------------------------------------------------------
  N("pit", 818, 519, 172, 86, `<b>PiT ×4</b><span>pixel width 16</span><span>attention width 1024</span><button type="button" class="blk-link" data-blk="d">Block detail (d)</button>`, "am am-pix", "6");
  Wr([[904, 448], [904, 519]], "w-time", "6");
  N("rms", 1016, 538, 104, 48, `<b>RMSNorm</b><span>shared, 16</span>`, "am am-pix", "6");
  Wr([[990, 562], [1016, 562]], "w-pix", "6");
  T(1127, 541, R`\(\mathbf f_p\)`, { anchor: "c", w: 22, cls: "wl wl-pix" }, "6");
  N("rgb", 1152, 440, 128, 56, `<b>RGB head</b><span>Linear 16→3 → fold</span>`, "am am-eo", "6");
  N("var", 1152, 519, 128, 86, `<b>Variance head</b><span>Linear 16→1</span><span>shifted Softplus</span><span>→ clip → fold</span>`, "am am-mix", "6");
  Wr([[1120, 562], [1152, 562]], "w-pix", "6");
  Wr([[1136, 562], [1136, 468], [1152, 468]], "w-pix", "6");
  N("o-eo", 1292, 440, 56, 56, img("unc/row1_gen", "Generated EO image"), "th", "6");
  N("o-var", 1292, 534, 56, 56, img("unc/row1_var", "Predicted variance map"), "th", "6");
  Wr([[1280, 468], [1292, 468]], "w-eo", "6", { head: 5 });
  Wr([[1280, 562], [1292, 562]], "w-mix", "6", { head: 5 });
  T(1348, 402, R`\(\hat\x^e\) clean-image prediction<small>${hw()}</small>`, { anchor: "r", w: 220, cls: "io" }, "6");
  T(1348, 610, R`\(q_v\) variance, 1 × ${shp("H")} × ${shp("W")}<small>training and diagnostics</small>`, { anchor: "r", w: 240, cls: "io" }, "6");

  // ---- shape readout (filled in by the shape switch) ------------------------------------------------------------------------------
  d.node("shapes", 1166, 40, 182, 214,
    `<b>Tensor shapes</b>
<dl>
<dt>input image</dt><dd>${hw()}</dd>
<dt>tokens per stream</dt><dd>${shp("Neq")}</dd>
<dt>shared sequence</dt><dd>${shp("2N")} × 1024</dd>
<dt>pixel tokens in PiT</dt><dd>[B·${shp("N")}, 256, 16]</dd>
</dl>`, { cls: "ashapes" });
  return d.render();
}
