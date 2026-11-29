import { Dia } from "../../build/dia.mjs";

// Low-Step Flow Adaptation: the frozen four-step teacher and the one- and two-step students on a
// shared flow-time axis. Beats 0-7 build the picture up; beat 8 shows everything (the resting state).
const R = String.raw;
const from = (k) => Array.from({ length: 9 - k }, (_, i) => k + i).join(" ");
const img = (src, alt = "") => `<img src="assets/img/${src}.webp" alt="${alt}" loading="lazy">`;

export default function () {
  const d = new Dia({
    W: 1180, H: 430, id: "dia-lfa", cls: "dia-lfa",
    label: "Flow time runs from noise at t = 0 to the clean image at t = 1. The frozen SPA teacher takes four Euler steps to its endpoint. The one-step student predicts the image directly from noise. The two-step student predicts once, takes an Euler step to t = 0.5 and predicts again. Each prediction is compared with the paired EO image and with the teacher endpoint.",
  });
  const T0 = 250, T1 = 880;               // x of t = 0 and t = 1
  const X = (t) => T0 + (T1 - T0) * t;
  const yT = 88, y1 = 216, y2 = 336;      // lane centers

  // ---- flow-time axis -------------------------------------------------------------------------------
  d.wire([[T0, 400], [T1 + 14, 400]], { cls: "w-axis", flow: false });
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    d.wire([[X(t), 396], [X(t), 404]], { cls: "w-axis", arrow: false, flow: false });
    d.text(X(t), 406, t === 0 ? "t = 0 · noise" : t === 1 ? "t = 1 · clean image" : String(t), { anchor: "c", w: 140, cls: "ax-lab", fs: 11.5 });
    if (t > 0 && t < 1) d.wire([[X(t), 36], [X(t), 394]], { cls: "w-tgrid", arrow: false, flow: false });
  });

  // ---- shared noise ------------------------------------------------------------------------------------
  d.node("eps", 40, 176, 80, 80, img("synth/eo_t00"), { cls: "th th-lg", in: from(0) });
  d.text(80, 152, R`\(\eps\sim\N(\mathbf 0,\mathbf I)\)`, { anchor: "c", w: 170, cls: "io", in: from(0) });
  d.text(80, 260, "one noise draw shared by<br>teacher and students", { anchor: "c", w: 170, cls: "note", fs: 11.5, in: from(0) });
  d.text(T0 + 34, yT - 52, R`<b>SPA teacher</b> <span>frozen EMA, 4 Euler steps</span>`, { cls: "lane-t lane-teach", w: 300, fs: 13 });
  d.text(T0 + 34, y1 - 50, R`<b>1-step student</b> <span>\(\G^{\rm LFA}_{\Theta^{(1)}}\)</span>`, { cls: "lane-t lane-s", w: 230, fs: 13 });
  d.text(T0 + 34, y2 - 50, R`<b>2-step student</b> <span>\(\G^{\rm LFA}_{\Theta^{(2)}}\)</span>`, { cls: "lane-t lane-s", w: 230, fs: 13 });
  d.wire([[120, 200], [176, 200], [176, yT], [X(0) - 21, yT]], { cls: "w-eps", in: from(0), rad: 10 });
  d.wire([[120, 216], [X(0) - 21, y1]], { cls: "w-eps", in: from(0) });
  d.wire([[120, 232], [176, 232], [176, y2], [X(0) - 21, y2]], { cls: "w-eps", in: from(0), rad: 10 });

  // ---- teacher: four Euler steps with guidance on the middle two -----------------------------------------
  const cfg = ["1", "2.5", "2.5", "1"];
  [0, 0.25, 0.5, 0.75].forEach((t, i) => {
    d.node("tc" + i, X(t) - 21, yT - 21, 42, 42, R`<b>\(\Tc\)</b>`, { cls: "call call-t", in: from(1), style: `--k:${i}` });
    d.text(X(t), yT + 25, `CFG ${cfg[i]} · ${cfg[i] === "1" ? "1" : "2"} NFE`, { anchor: "c", w: 120, cls: "note", fs: 11.5, in: from(1) });
    const nx = i < 3 ? X(t + 0.25) - 21 : T1 + 18;
    d.wire([[X(t) + 21, yT], [nx, yT]], { cls: "w-teach2", in: from(1), attrs: `style="--k:${i}"` });
  });
  d.node("tend", T1 + 18, yT - 38, 76, 76, img("stages/row1_spa4", "SPA four-step output"), { cls: "th th-lg", in: from(1) });
  d.text(T1 + 56, yT - 58, R`\(\bar\x_{\Tc}\) teacher endpoint`, { anchor: "c", w: 190, cls: "io", in: from(1) });

  // ---- one-step student -------------------------------------------------------------------------------------
  d.node("s1", X(0) - 21, y1 - 21, 42, 42, R`<b>\(\G\)</b>`, { cls: "call call-s", in: from(2) });
  d.text(X(0), y1 + 25, R`call at \(t=0\)`, { anchor: "c", w: 120, cls: "note", fs: 11.5, in: from(2) });
  d.wire([[X(0) + 21, y1], [T1 + 18, y1]], { cls: "w-stu", in: from(2) });
  d.node("o1", T1 + 18, y1 - 38, 76, 76, img("stages/row1_lfa1", "LFA one-step output"), { cls: "th th-lg", in: from(2) });
  d.text(T1 + 56, y1 + 40, R`\(\hat\x^{e,(1,1)}\)`, { anchor: "c", w: 120, cls: "io", in: from(2) });

  // ---- two-step student ---------------------------------------------------------------------------------------
  d.node("s2a", X(0) - 21, y2 - 21, 42, 42, R`<b>\(\G\)</b>`, { cls: "call call-s", in: from(3) });
  d.text(X(0), y2 + 25, R`call at \(t=0\)`, { anchor: "c", w: 120, cls: "note", fs: 11.5, in: from(3) });
  d.wire([[X(0) + 21, y2], [X(0.26), y2]], { cls: "w-stu", in: from(3) });
  d.node("p21", X(0.26), y2 - 17, 86, 34, R`\(\hat\x^{e,(2,1)}\)`, { cls: "mod pred", in: from(3) });
  d.wire([[X(0.26) + 86, y2], [X(0.5) - 62, y2]], { cls: "w-euler dash", in: from(4), flow: false });
  d.node("u1", X(0.5) - 62, y2 - 17, 40, 34, R`\(\u_1\)`, { cls: "mod state", in: from(4) });
  d.text(X(0.5) - 62, y2 - 36, "Euler step", { anchor: "c", w: 100, cls: "note note-lfa", fs: 11.5, in: from(4) });
  d.wire([[X(0.5) - 22, y2], [X(0.5) - 2, y2]], { cls: "w-stu", in: from(5), flow: false, head: 5 });
  d.node("s2b", X(0.5), y2 - 21, 42, 42, R`<b>\(\G\)</b>`, { cls: "call call-s", in: from(5) });
  d.text(X(0.5) + 21, y2 + 25, R`call at \(t=0.5\)`, { anchor: "c", w: 120, cls: "note", fs: 11.5, in: from(5) });
  d.wire([[X(0.5) + 42, y2], [T1 + 18, y2]], { cls: "w-stu", in: from(5) });
  d.node("o2", T1 + 18, y2 - 38, 76, 76, img("stages/row1_lfa2", "LFA two-step output"), { cls: "th th-lg", in: from(5) });
  d.text(T1 + 56, y2 + 40, R`\(\hat\x^{e,(2,2)}\)`, { anchor: "c", w: 120, cls: "io", in: from(5) });

  // ---- targets and losses ------------------------------------------------------------------------------------------
  d.node("gt", 1084, 232, 80, 80, img("stages/row1_gt", "Paired reference EO"), { cls: "th th-lg", in: from(6) });
  d.text(1124, 316, R`paired EO \(\x^e\)`, { anchor: "c", w: 130, cls: "io", in: from(6) });
  d.wire([[T1 + 94, y1 + 14], [1066, y1 + 14], [1066, 262], [1084, 262]], { cls: "w-curr", in: from(6), flow: false, rad: 8 });
  d.wire([[T1 + 94, y2], [1066, y2], [1066, 286], [1084, 286]], { cls: "w-curr", in: from(6), flow: false, rad: 8 });
  d.node("c-curr", 996, 348, 180, 26, R`\(\Lo_{\rm curr}^{(n,r)}\): Stage-III losses`, { cls: "chip l-flow", in: from(6) });
  d.wire([[T1 + 94, yT], [1040, yT], [1040, y1 - 14], [T1 + 94, y1 - 14]], { cls: "w-tl", in: from(7), flow: false, rad: 8 });
  d.wire([[1040, y1 - 14], [1040, y2 - 22], [T1 + 94, y2 - 22]], { cls: "w-tl", in: from(7), flow: false, rad: 8 });
  d.node("c-tl", 996, yT - 13, 180, 26, R`\(\Lo_{\Tc}^{(n,r)}\): MAE + perceptual`, { cls: "chip l-teach", in: from(7) });
  return d.render();
}
