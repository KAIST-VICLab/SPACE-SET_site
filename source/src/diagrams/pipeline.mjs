import { Dia } from "../../build/dia.mjs";

// The generator at every stop of training. One skeleton; parts appear, swap or light up through
// data-in="<stops>". Stops: 0 ReFlowSET, 1-3 EPT stages I-III, 4-6 SPA stages I-III, 7 LFA, 8 inference.
const R = String.raw;
const ic = (kind, stops) => `<svg class="ic ic-${kind}" data-in="${stops}" aria-hidden="true"><use href="#i-${kind}"/></svg>`;
const ring = (stops) => `<span class="ring" data-in="${stops}"><i>new</i></span>`;
const img = (src, stops, alt = "") => `<img src="assets/img/${src}.webp" alt="${alt}" loading="lazy"${stops != null ? ` data-in="${stops}"` : ""}>`;

export default function () {
  const d = new Dia({
    W: 1280, H: 470, id: "dia-pipe", cls: "dia-pipe",
    label: "Generator diagram. SAR and noisy EO inputs pass through input interfaces, a dual-stream DiT with joint attention, shared DiT blocks and a decoder that outputs the clean EO prediction. The interfaces change from VAE modules to pixel adapters and a PiT decoder as training proceeds.",
  });

  // ---- headline: which generator this is --------------------------------------------------------
  d.text(24, 10, R`<b>ReFlowSET</b> <span>pretrained latent generator \(\G_\Theta\)</span>`, { cls: "gen", w: 420, fs: 15, in: "0" });
  d.text(24, 10, R`<b>\(\G_\Theta^{\rm EPT}\)</b> <span>hybrid: EO in pixels, SAR in latents</span>`, { cls: "gen", w: 420, fs: 15, in: "1 2 3" });
  d.text(24, 10, R`<b>\(\G_\Theta^{\rm SPA}\)</b> <span>fully pixel-space generator</span>`, { cls: "gen", w: 420, fs: 15, in: "4 5 6" });
  d.text(24, 10, R`<b>\(\G_{\Theta^{(n)}}^{\rm LFA}\)</b> <span>low-step students, \(n\in\{1,2\}\)</span>`, { cls: "gen", w: 420, fs: 15, in: "7 8" });

  d.node("ds", 336, 84, 270, 300, "", { cls: "grp", back: true });
  // ---- inputs ----------------------------------------------------------------------------------------
  d.text(66, 84, R`SAR \(\x^s\)`, { anchor: "c", w: 150, cls: "io", in: "0 1 2 3 8" });
  d.text(66, 72, R`\(\tilde\x^s\)<small>Gamma speckle, \(p=0.5\)</small>`, { anchor: "c", w: 150, cls: "io", in: "4 5 6 7" });
  d.node("in-sar", 24, 108, 84, 84, img("stages/row1_sar", "0 1 2 3 8") + img("synth/sar_speckle", "4 5 6 7"), { cls: "th th-lg" });
  d.text(66, 252, R`Noisy EO \(\x_t^e\)<small>\((1-t)\,\eps+t\,\x^e\)</small>`, { anchor: "c", w: 150, cls: "io", in: "0 1 2 3 4 5 6" });
  d.text(66, 252, R`State \(\u_{r-1}\)<small>starts at \(\u_0=\eps\)</small>`, { anchor: "c", w: 150, cls: "io", in: "7 8" });
  d.node("in-eo", 24, 288, 84, 84, img("synth/eo_t50", "0 1 2 3 4 5 6") + img("synth/eo_t00", "7 8"), { cls: "th th-lg" });

  // ---- input interfaces --------------------------------------------------------------------------------
  d.node("e-sar", 160, 115, 130, 70, "", { cls: "slot" });
  d.node(null, 160, 115, 130, 70, R`<b>SAR VAE</b><span>encoder \(\Ec^{\rm SAR}_{\theta_2}\)</span>` + ic("snow", "1 2 3"), { cls: "mod vae trap enc", in: "0 1 2 3" });
  d.node(null, 160, 115, 130, 70, R`<b>SAR-LPA</b><span>pixel adapter</span>` + ic("fire", "4 5 6 7") + ring("4"), { cls: "mod pix", in: "4 5 6 7 8" });
  d.node("e-eo", 160, 295, 130, 70, "", { cls: "slot" });
  d.node(null, 160, 295, 130, 70, R`<b>EO VAE</b><span>encoder \(\Ec^{\rm EO}_{\theta_1}\)</span>`, { cls: "mod vae trap enc", in: "0" });
  d.node(null, 160, 295, 130, 70, R`<b>EO-LPA</b><span>pixel adapter</span>` + ic("fire", "1 2 3 4 5 6 7") + ring("1"), { cls: "mod pix", in: "1 2 3 4 5 6 7 8" });

  // ---- dual-stream DiT -----------------------------------------------------------------------------------
  d.text(350, 91, "Dual-stream DiT ×8", { cls: "grp-t", w: 180, fs: 12.5 });
  // ---- frozen SAR pathway band (EPT), drawn over the group box and under the modules ---------------
  d.node("band", 148, 108, 466, 86, "", { cls: "band", in: "1 2 3", back: true });
  d.text(150, 87, R`SAR pathway \(\Hc^{\rm SAR}_{\Theta_S}\): frozen`, { cls: "band-lab", w: 190, fs: 11, in: "1 2 3" });
  d.node("s-sar", 356, 120, 230, 60, R`<b>SAR stream</b><span>\(V^{\rm SAR}_{\theta_4}\)</span>` + ic("snow", "1 2 3") + ic("fire", "4 5 6 7"), { cls: "mod dit" });
  d.node("s-eo", 356, 300, 230, 60, R`<b>EO stream</b><span>\(V^{\rm EO}_{\theta_3}\)</span>` + ic("fire", "1 2 3 4 5 6 7"), { cls: "mod dit" });
  d.text(482, 231, "joint attention", { cls: "note", w: 110, fs: 12 });

  // ---- shared DiT, decoder, output ---------------------------------------------------------------------------
  d.node("cat", 632, 226, 28, 28, R`\(\Vert\)`, { cls: "op" });
  d.node("sh", 690, 205, 144, 70, R`<b>Shared DiT ×16</b><span>\(V^{\rm sh}_{\theta_5}\)</span>` + ic("fire", "1 2 3 4 5 6 7"), { cls: "mod dit" });
  d.node("dec", 866, 205, 130, 70, "", { cls: "slot" });
  d.node(null, 866, 205, 130, 70, R`<b>EO VAE</b><span>decoder \(\Dc_{\theta_6}\)</span>`, { cls: "mod vae trap dec", in: "0" });
  d.node(null, 866, 205, 130, 70, R`<b>PiT ×4</b><span>pixel decoder</span>` + ic("fire", "1 2 3 4 5 6 7") + ring("1"), { cls: "mod pix", in: "1 2 3 4 5 6 7 8" });
  d.text(1072, 172, R`\(\hat\x^e\)`, { anchor: "c", w: 120, cls: "io", in: "0 1 2 4 5" });
  d.text(1072, 158, R`\(\hat\x^e\)<small>EPT checkpoint, 4 steps</small>`, { anchor: "c", w: 180, cls: "io", in: "3" });
  d.text(1072, 158, R`\(\hat\x^e\)<small>SPA checkpoint, 4 steps</small>`, { anchor: "c", w: 180, cls: "io", in: "6" });
  d.text(1072, 158, R`\(\hat\x^{e,(2,2)}\)<small>2-step student</small>`, { anchor: "c", w: 180, cls: "io", in: "7 8" });
  d.node("out", 1030, 198, 84, 84,
    `<span class="ph" data-in="0 1 2 4 5">clean EO<br>prediction</span>` +
    img("stages/row1_ept4", "3", "EPT output, four steps") + img("stages/row1_spa4", "6", "SPA output, four steps") + img("stages/row1_lfa2", "7 8", "LFA two-step output"),
    { cls: "th th-lg th-out" });

  // ---- main wires ----------------------------------------------------------------------------------------------
  d.link("in-sar", "r", "e-sar", "l", { cls: "w-main" });
  d.link("in-eo", "r", "e-eo", "l", { cls: "w-main" });
  d.link("e-sar", "r", "s-sar", "l", { cls: "w-main" });
  d.link("e-eo", "r", "s-eo", "l", { cls: "w-main" });
  d.wire([[586, 150], [646, 150], [646, 226]], { cls: "w-main" });
  d.wire([[586, 330], [646, 330], [646, 254]], { cls: "w-main" });
  d.link("cat", "r", "sh", "l", { cls: "w-main" });
  d.link("sh", "r", "dec", "l", { cls: "w-main" });
  d.link("dec", "r", "out", "l", { cls: "w-main" });
  d.wire([[471, 180], [471, 300]], { cls: "w-joint", arrow: "both", flow: false });

  // ---- supervision ------------------------------------------------------------------------------------------------
  d.wire([[1114, 240], [1140, 240]], { cls: "w-loss", arrow: false, flow: false, in: "1 2 3 4 5 6 7" });
  d.node("c-teach", 1140, 198, 130, 24, R`\(\Lo_{\Tc}\) teacher`, { cls: "chip l-teach", in: "7" });
  d.node("c-flow", 1140, 228, 130, 24, R`\(\Lo_{\rm FM}\)`, { cls: "chip l-flow", in: "1 2 3" });
  d.node(null, 1140, 228, 130, 24, R`\(\Lo_{\rm PUFM}\)`, { cls: "chip l-flow", in: "4 5 6 7" });
  d.node("c-perc", 1140, 258, 130, 24, R`\(\Lo_{\rm perc}\), \(t\ge0.3\)`, { cls: "chip l-perc", in: "2 3 5 6 7" });
  d.node("c-gan", 1140, 288, 130, 24, R`\(\Lo_{\rm GAN}\), \(t\ge0.3\)`, { cls: "chip l-gan", in: "3 6 7" });
  d.wire([[471, 360], [471, 398]], { cls: "w-loss", flow: false, in: "1 2 3 4 5 6 7" });
  d.node("c-repa", 356, 398, 230, 26, R`\(\Lo_{\rm REPA}\) → DINOv3-SAT features`, { cls: "chip l-repa", in: "1 2 3 4 5 6 7" });
  d.wire([[931, 275], [931, 292]], { cls: "w-loss", arrow: false, flow: false, in: "4 5 6 7" });
  d.node("c-var", 866, 292, 130, 24, R`variance head \(q_v\)`, { cls: "chip l-flow", in: "4 5 6 7" });

  // ---- EPT teacher and CPD (SPA) -----------------------------------------------------------------------------------
  d.node("t-ept", 356, 14, 250, 50, R`<b>EPT teacher</b><span>frozen EMA · SAR-stream features \(\h_T^{\rm ds}\)</span>` + ic("snow", "4 5 6"), { cls: "mod teach t-ept", in: "4 5 6" });
  d.wire([[520, 64], [520, 120]], { cls: "w-cpd", arrow: "both", flow: false, in: "4 5 6" });
  d.node("c-cpd", 530, 78, 70, 26, R`\(\Lo_{\rm CPD}\)`, { cls: "chip l-cpd", in: "4 5 6" });
  d.text(620, 18, R`teacher sees the original \(\x^s\),<br>the same \(\x_t^e\) and the same \(t\)`, { cls: "note", w: 280, fs: 12, in: "4 5 6" });
  d.wire([[196, 295], [196, 191]], { cls: "w-new dash", flow: false, in: "4" });
  d.text(204, 228, "initialized from<br>the EO-LPA weights", { cls: "note note-new", w: 130, fs: 11.5, in: "4" });

  // ---- SPA teacher (LFA) ----------------------------------------------------------------------------------------------
  d.node("t-spa", 690, 14, 306, 50, R`<b>SPA teacher</b><span>frozen EMA · 4 Euler steps, same \(\eps\) → \(\bar\x_{\Tc}\)</span>` + ic("snow", "7"), { cls: "mod teach t-spa", in: "7" });
  d.wire([[996, 39], [1205, 39], [1205, 198]], { cls: "w-teach", flow: false, in: "7" });

  // ---- Euler loop (LFA, inference) ----------------------------------------------------------------------------------------
  d.wire([[1072, 282], [1072, 444], [66, 444], [66, 372]], { cls: "w-loop dash", in: "7 8", rad: 12 });
  d.text(790, 424, R`\(\u_r=\mathrm{EulerStep}\big(\u_{r-1},\hat\x^{e,(n,r)}\big)\) <span>for the 2-step student, with \(t\in\{0,\,0.5\}\)</span>`, { anchor: "c", w: 560, cls: "note loop-lab", in: "7 8", fs: 12.5 });
  return d.render();
}
