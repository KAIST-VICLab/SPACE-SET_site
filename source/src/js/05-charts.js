// ---------- chart definitions: data recovered from the paper's figures ----------
const COL = { fm: "#33475E", perc: "#23876B", gan: "#C4722A", spa: "#7852AC", ctl: "#B25A2B", ept: "#0D8188", lfa1: "#C98A1F", lfa2: "#6F4A0C", ink: "#16202B", mute: "#8A96A6", signal: "#DB1F4B", diff: "#35527A", fmod: "#7B8EA8" };
const CH = DATA("charts"), TB = DATA("tables");
const f2 = (v) => fmt(v, 2), f3 = (v) => fmt(v, 3), f1 = (v) => fmt(v, 1);
const pow10 = (v) => { const e = Math.round(Math.log10(v)); return e === 0 ? "1" : "10" + String(e).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]); };
const zip = (xs, ys) => xs.map((x, i) => [x, ys[i]]);
const GATE_REGION = { x0: 0, x1: 0.3, fill: "#16202b0d", label: "gated off", ink: "#6E7D92" };

(function () {
  if (!CH) return;
  // ----- supervision: gradient diagnostics over flow time -----
  const tTicks = [0, 0.2, 0.4, 0.6, 0.8, 1];
  if ($("#ch-gradnorm")) {
    const g = CH.gradnorm;
    SChart($("#ch-gradnorm"), {
      label: "Gradient norm of flow matching, perceptual and adversarial losses against flow time.",
      ratio: 0.74, minH: 230, sync: "t",
      x: { domain: [-0.03, 1.03], ticks: tTicks, label: "flow time t", fmt: (v) => v.toFixed(1), tipFmt: (v) => "t = " + v.toFixed(1) },
      y: { domain: [7e-4, 1.3], log: true, ticks: [1e-3, 1e-2, 1e-1, 1], fmt: pow10, tipFmt: (v) => v.toPrecision(2) },
      regions: [GATE_REGION],
      series: [
        { name: "Flow matching", color: COL.fm, marker: "o", pts: zip(g.x, g.series[0].y) },
        { name: "Perceptual", color: COL.perc, marker: "s", pts: zip(g.x, g.series[1].y) },
        { name: "Adversarial", color: COL.gan, marker: "t", dash: "6 4", pts: zip(g.x, g.series[2].y) },
      ],
    });
  }
  if ($("#ch-negcos")) {
    const g = CH.negcos;
    SChart($("#ch-negcos"), {
      label: "Share of images with negative gradient cosine relative to flow matching, against flow time.",
      ratio: 0.74, minH: 230, sync: "t",
      x: { domain: [-0.03, 1.03], ticks: tTicks, label: "flow time t", fmt: (v) => v.toFixed(1), tipFmt: (v) => "t = " + v.toFixed(1) },
      y: { domain: [0, 60], ticks: [0, 20, 40, 60], fmt: (v) => v + "%", tipFmt: (v) => v.toFixed(1) + "%" },
      regions: [GATE_REGION],
      series: [
        { name: "FM vs perceptual", color: COL.perc, marker: "s", pts: zip(g.x, g.series[0].y) },
        { name: "FM vs adversarial", color: COL.gan, marker: "t", dash: "6 4", pts: zip(g.x, g.series[1].y) },
      ],
    });
  }
  if ($("#ch-weight")) {
    const on = [], off = [];
    for (let i = 0; i <= 100; i++) {
      const t = i / 100, w = 1 / Math.max(1 - t, 0.05);
      if (t >= 0.3) on.push([t, w]); else off.push([t, w]);
    }
    off.push(on[0]);
    SChart($("#ch-weight"), {
      label: "Effective weight of appearance losses against flow time.",
      ratio: 0.74, minH: 230, sync: "t", snap: 12,
      x: { domain: [-0.03, 1.03], ticks: tTicks, label: "flow time t", fmt: (v) => v.toFixed(1), tipFmt: (v) => "t = " + v.toFixed(2) },
      y: { domain: [0, 21], ticks: [0, 5, 10, 15, 20], tipFmt: (v) => "× " + v.toFixed(2) },
      regions: [GATE_REGION],
      vlines: [{ x: 0.3, label: "τ = 0.3", color: COL.fm }],
      series: [
        { name: "Weight alone, 1 / d(t)", color: COL.mute, dash: "4 4", pts: off, width: 1.8, noTip: true },
        { name: "Gate and weight together", color: COL.ink, pts: [[0, 0], [0.3, 0]].concat(on), width: 2.6 },
      ],
    });
  }

  // ----- supervision: CPD diagnostics -----
  const align = (id, d, yax, ends, label) => {
    if (!$(id)) return;
    const steps = [60].concat(d.x);
    SChart($(id), {
      label, ratio: 0.72, minH: 230,
      x: { domain: [56, 126], ticks: steps.map((v) => ({ v, label: v === 60 ? "init" : v + "k" })), label: "global training step", thin: true, tipFmt: (v) => (v === 60 ? "Shared initialization" : v + "k updates") },
      y: yax,
      series: [
        { name: "SPA", color: COL.spa, marker: "o", pts: zip(d.x, d.spa.y), band: { lo: d.spa.lo, hi: d.spa.hi }, end: ends[0], width: 2.6 },
        { name: "Control without CPD", tipName: "Control", color: COL.ctl, marker: "s", pts: zip(d.x, d.baseline.y), band: { lo: d.baseline.lo, hi: d.baseline.hi }, end: ends[1] },
        { color: COL.spa, dash: "3 4", width: 1.4, pts: [[60, d.init.y], [70, d.spa.y[0]]], noTip: true },
        { color: COL.ctl, dash: "3 4", width: 1.4, pts: [[60, d.init.y], [70, d.baseline.y[0]]], noTip: true },
        { name: "Shared initialization", tipName: "Init", color: COL.fm, marker: "d", hollow: true, noLine: true, pts: [[60, d.init.y]], err: [[d.init.lo, d.init.hi]], r: 4.5 },
      ],
    });
  };
  align("#ch-mse", CH.align.mse, { domain: [0, 10], ticks: [0, 2, 4, 6, 8, 10], label: "token MSE", tipFmt: f2, fmt: String }, ["0.87", "7.41"], "Token MSE to the EPT teacher during SPA training.");
  align("#ch-cka", CH.align.cka, { domain: [0, 1], ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], label: "patch CKA", fmt: (v) => v.toFixed(1), tipFmt: f3 }, ["0.838", "0.487"], "Patch CKA with the EPT teacher during SPA training.");
  if ($("#ch-resp")) {
    const r = CH.response;
    SChart($("#ch-resp"), {
      label: "Cosine between student and teacher SAR-token responses at four flow times.",
      ratio: 0.72, minH: 230, snap: 60, tol: 20,
      x: { domain: [-0.12, 0.87], ticks: [0, 0.25, 0.5, 0.75], label: "flow time t", fmt: (v) => v.toFixed(2).replace(/0$/, "").replace(/\.$/, ""), tipFmt: (v) => "t = " + v },
      y: { domain: [0, 0.8], ticks: [0, 0.2, 0.4, 0.6, 0.8], label: "cosine with teacher response", fmt: (v) => v.toFixed(1), tipFmt: f3 },
      series: [
        { name: "SPA", color: COL.spa, marker: "o", noLine: true, r: 5, dx: -9, pts: zip(r.x, r.spa.y), err: zip(r.spa.lo, r.spa.hi), labels: r.spa.y.map(f3), labDy: -22 },
        { name: "Control without CPD", tipName: "Control", color: COL.ctl, marker: "s", noLine: true, r: 4.6, dx: 9, pts: zip(r.x, r.baseline.y), err: zip(r.baseline.lo, r.baseline.hi), labels: r.baseline.y.map(f3), labDy: 30 },
      ],
    });
  }
  if ($("#ch-probe")) {
    const el = $("#ch-probe"), rows = CH.probe.rows, MAX = 0.045;
    const pc = (v) => ((v / MAX) * 100).toFixed(2) + "%";
    el.classList.add("probe");
    el.innerHTML = `<ul class="sc-legend"><li><i class="dotk" style="background:${COL.spa}"></i>SPA vs the control at 120k</li><li><i class="dotk" style="background:${COL.ept}"></i>SPA vs EPT at 60k</li></ul>` +
      ["Edge density", "Relative luminance"].map((attr) => `<div class="pr-group"><span class="pr-name">${attr}</span><div class="pr-tracks">` +
        rows.filter((r) => r.attr === attr).map((r) => {
          const c = r.ref.includes("Baseline") ? COL.spa : COL.ept;
          return `<div class="pr-track"><span class="pr-ci" style="left:${pc(r.lo)};width:${pc(r.hi - r.lo)};background:${c}"></span><span class="pr-dot" style="left:${pc(r.gain)};background:${c}"></span><span class="pr-val num" style="left:${pc(r.hi)};color:${c}">+${r.gain.toFixed(3)}</span></div>`;
        }).join("") + `</div></div>`).join("") +
      `<div class="pr-axis"><span></span><div class="pr-ticks">${[0, 0.01, 0.02, 0.03, 0.04].map((v) => `<span class="num" style="left:${pc(v)}">${v === 0 ? "0" : "+" + v.toFixed(2)}</span>`).join("")}</div></div><p class="pr-xl">gain in spatial correlation (Pearson r)</p>`;
  }

  // ----- low-step: inference-step sweep of the SPA teacher -----
  if ($("#ch-sweep")) {
    const s = CH.sweep;
    const AX = {
      fid: { domain: [14, 170], log: true, ticks: [15, 25, 50, 100, 150], label: "FID ↓", tipFmt: f1 },
      dists: { domain: [0.21, 0.44], ticks: [0.25, 0.3, 0.35, 0.4], label: "DISTS ↓", fmt: f2, tipFmt: f3 },
      lpips: { domain: [0.505, 0.618], ticks: [0.525, 0.55, 0.575, 0.6], label: "LPIPS ↓", fmt: f3, tipFmt: f3 },
      ssim: { domain: [0.31, 0.49], ticks: [0.32, 0.36, 0.4, 0.44, 0.48], label: "SSIM ↑", fmt: f2, tipFmt: f3 },
      psnr: { domain: [16.1, 18.45], ticks: [16.5, 17, 17.5, 18], label: "PSNR (dB) ↑", fmt: f1, tipFmt: f2 },
    };
    const mk = (m) => ({
      label: "Quality and latency of the SPA model against the number of Euler steps.",
      ratio: 0.62, minH: 240, snap: 50,
      x: { domain: [0.6, 10.4], ticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], label: "Euler steps at inference", tipFmt: (v) => v + (v === 1 ? " step" : " steps") },
      y: AX[m],
      y2: { domain: [0, 380], ticks: [0, 100, 200, 300], color: COL.lfa1, label: "latency (ms)", fmt: String, tipFmt: (v) => v.toFixed(0) + " ms" },
      vlines: [{ x: 4, label: "teacher setting", color: COL.spa }],
      series: [
        { name: AX[m].label.replace(/ [↓↑]/, ""), color: COL.ink, marker: "o", pts: zip(s.x, s.metrics[m]), width: 2.6 },
        { name: "Latency", color: COL.lfa1, dash: "5 4", marker: "s", r: 3, pts: zip(s.x, s.time_ms), axis: "y2", width: 1.8 },
      ],
    });
    let chart = null;
    const draw = (m) => { $("#ch-sweep").innerHTML = ""; chart = SChart($("#ch-sweep"), mk(m)); };
    draw("fid");
    $$("#sweep-pick button").forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); draw(b.dataset.m); }));
  }

  // ----- analysis: training loss -----
  if ($("#ch-loss")) {
    const L = CH.trainloss, el = $("#ch-loss");
    el.classList.add("pair");
    const a = h("div", { class: "chart" }), b = h("div", { class: "chart" });
    el.append(a, b);
    const ser = (part, keys) => keys.flatMap((k) => [
      { color: COL[k], pts: part.raw[k], width: 1, opacity: 0.28, noTip: true, faint: true },
      { name: { ept: "EPT", spa: "SPA", lfa1: "LFA 1-step", lfa2: "LFA 2-step" }[k], color: COL[k], pts: part.med[k], width: 2.4, dash: k === "lfa2" ? "5 3" : null },
    ]);
    SChart(a, {
      label: "Total training loss over 130 thousand updates, log scale.", ratio: 0.52, minH: 250, tol: 14, snap: 30,
      x: { domain: [-2, 133], ticks: [0, 30, 60, 90, 120, 130], label: "training step (×10³)", tipFmt: (v) => v.toFixed(1) + "k" },
      y: { domain: [0.14, 5.2], log: true, ticks: [0.15, 0.3, 0.6, 1, 2, 4], label: "total loss (log)", tipFmt: f3 },
      vlines: [{ x: 60, color: COL.mute }, { x: 120, color: COL.mute }],
      series: ser(L.full, ["ept", "spa", "lfa1", "lfa2"]),
    });
    SChart(b, {
      label: "Total training loss during low-step adaptation, 120 to 130 thousand updates.", ratio: 0.9, minH: 250, tol: 14, snap: 30, legend: false,
      x: { domain: [119.7, 130.3], ticks: [120, 122, 124, 126, 128, 130], label: "120k to 130k detail", tipFmt: (v) => v.toFixed(2) + "k", thin: true },
      y: { domain: [3.98, 4.82], ticks: [4.0, 4.2, 4.4, 4.6, 4.8], fmt: f1, tipFmt: f3 },
      series: ser(L.detail, ["lfa1", "lfa2"]),
    });
  }

  // ----- analysis: test metrics during training -----
  if ($("#ch-test")) {
    const T = CH.testmetrics;
    const AX = {
      fid: { domain: [14, 140], log: true, ticks: [15, 25, 50, 100], label: "FID ↓ (log)", tipFmt: f1, d: 1 },
      dists: { domain: [0.2, 0.37], ticks: [0.2, 0.25, 0.3, 0.35], label: "DISTS ↓", fmt: f2, tipFmt: f3, d: 3 },
      lpips: { domain: [0.49, 0.605], ticks: [0.5, 0.55, 0.6], label: "LPIPS ↓", fmt: f2, tipFmt: f3, d: 3 },
      ssim: { domain: [0.345, 0.46], ticks: [0.35, 0.4, 0.45], label: "SSIM ↑", fmt: f2, tipFmt: f3, d: 3 },
      psnr: { domain: [15.4, 18.1], ticks: [16, 17, 18], label: "PSNR (dB) ↑", tipFmt: f2, d: 2 },
      scc: { domain: [0.8, 6.9], ticks: [2, 4, 6], label: "SCC ×10³ ↑", tipFmt: f2, d: 2 },
    };
    const NAME = { ept: "EPT · 4 steps", spa: "SPA · 4 steps", lfa1: "LFA · 1 step", lfa2: "LFA · 2 steps" };
    const mk = (m) => ({
      label: "Test-set metric on QXS-SAROPT over training.", ratio: 0.4, minH: 260, tol: 10, snap: 30,
      pad: { r: 54 },
      x: { pieces: [[0, 0], [120, 0.7], [130, 1]], domain: [0, 130], ticks: [0, 30, 60, 90, 120, 125, 130], label: "training step (×10³), last 10k stretched", tipFmt: (v) => v.toFixed(1) + "k" },
      y: AX[m],
      regions: [{ x0: 0, x1: 60, fill: "#0D81880f" }, { x0: 60, x1: 120, fill: "#7852AC0f" }, { x0: 120, x1: 130, fill: "#9D6B1D12" }],
      vlines: [{ x: 60, color: COL.mute }, { x: 120, color: COL.mute }],
      series: ["ept", "spa", "lfa1", "lfa2"].map((k) => ({
        name: NAME[k], color: COL[k], pts: T[m][k], width: 2.3, dash: k === "lfa2" ? "5 3" : null,
        end: k.startsWith("lfa") ? fmt(T[m][k][T[m][k].length - 1][1], AX[m].d) : null, endDy: k === "lfa1" ? (m === "scc" || m === "ssim" ? 12 : -4) : (m === "scc" || m === "ssim" ? -4 : 12),
      })),
    });
    const draw = (m) => { $("#ch-test").innerHTML = ""; SChart($("#ch-test"), mk(m)); };
    draw("fid");
    $$("#test-pick button").forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); draw(b.dataset.m); }));
  }

  // ----- analysis: learned SAR gate -----
  if ($("#ch-gate")) {
    const g = CH.gate, ramp = ["#B9A2DC", "#8E6BC2", "#4E2F80"];
    SChart($("#ch-gate"), {
      label: "Learned SAR detail-injection gate against flow time at three SPA checkpoints.",
      ratio: 0.62, minH: 240, snap: 60,
      x: { domain: [-0.05, 0.8], ticks: [0, 0.25, 0.5, 0.75], label: "sampling timestep t", fmt: (v) => String(v), tipFmt: (v) => "t = " + v },
      y: { domain: [0, 0.64], ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], label: "gate g(t)", fmt: (v) => v.toFixed(1), tipFmt: f3 },
      series: g.series.map((s, i) => ({ name: ["80k · Stage I", "100k · Stage II", "120k · Stage III"][i], color: ramp[i], marker: ["o", "s", "t"][i], pts: zip(g.x, s.y), width: 2.4, dash: i === 1 ? "6 3" : i === 2 ? "9 3 2 3" : null })),
    });
  }

  // ----- results: FID vs DISTS on QXS-SAROPT (piecewise axes, plotted from Table 1) -----
  if ($("#ch-scatter") && TB) {
    const LAB = {
      pix2pix: [8, 4], cyclegan: [8, -6], stegogan: [8, 12], pix2pixhd: [-8, -6, "end"], spade: [8, 10],
      e3diff: [9, 4], cbbdm: [0, 18, "middle"], sd21: [-9, -2, "end"], geoset_lora: [-8, 15, "end"], geoset_full: [0, -11, "middle"],
      cdiffset: [-2, 19, "middle"], reflowset: [-9, -7, "end"], ept: [-9, 4, "end"], spa: [-9, 3, "end"], ours1: [-12, 15, "end"], ours2: [-13, 0, "end"],
    };
    const NAME = { sd21: "SD2.1-FT", ours1: "Ours, 1 step", ours2: "Ours, 2 steps", ept: "EPT", spa: "SPA" };
    const pts = (grp, color, shape, r) => TB.main.filter((m) => m.group === grp).map((m) => ({
      x: m.qxs.dists, y: m.qxs.fid, m, color, shape, r,
      label: NAME[m.key] || m.name, dx: (LAB[m.key] || [8, 4])[0], dy: (LAB[m.key] || [8, 4])[1], anchor: (LAB[m.key] || [])[2],
    }));
    const ours = pts("ours", COL.signal, "star", 6).map((p) => (p.m.venue === "intermediate" ? { ...p, shape: "o", r: 3.6, color: "#E77A93" } : { ...p, strong: true }));
    SChart($("#ch-scatter"), {
      label: "Scatter of FID against DISTS on QXS-SAROPT for sixteen methods. SPACE-SET with two steps has the lowest FID and DISTS.",
      ratio: 0.5, minH: 320, scatter: true, legend: false, pad: { l: 50, r: 18, t: 14, b: 42 },
      x: { pieces: [[0.208, 1], [0.26, 0.42], [0.4, 0]], domain: [0.4, 0.208], ticks: [0.4, 0.35, 0.3, 0.26, 0.25, 0.24, 0.23, 0.22, 0.21], label: "DISTS ↓  (better →)", fmt: f2, grid: true, thin: true },
      y: { pieces: [[12.5, 1], [25, 0.5], [190, 0]], domain: [190, 12.5], ticks: [15, 17.5, 20, 22.5, 25, 75, 125, 175], label: "FID ↓  (better ↑)" },
      series: [
        { type: "scatter", color: COL.mute, pts: pts("gan", COL.mute, "o", 4.4) },
        { type: "scatter", color: COL.diff, pts: pts("diff", COL.diff, "d", 4.6) },
        { type: "scatter", color: COL.fmod, pts: pts("fm", COL.fmod, "d", 4.6) },
        { type: "scatter", color: COL.signal, pts: ours },
      ],
      after(root, g) {
        const x = g.sx(0.26), y = g.sy(25);
        const r = svg("rect", { x, y: g.y1, width: g.x1 - x, height: y - g.y1, class: "sc-zoomregion" });
        root.insertBefore(r, root.firstChild);
        const gl = svg("path", { d: `M${g.x0} ${y}H${g.x1}M${x} ${g.y0}V${g.y1}`, class: "sc-break" });
        root.insertBefore(gl, r.nextSibling);
      },
      tip: (p) => `<b>${p.m.name}</b><span>FID<em>${f1(p.m.qxs.fid)}</em></span><span>DISTS<em>${f3(p.m.qxs.dists)}</em></span><span>NFE<em>${p.m.nfe}</em></span>` + (p.m.ms != null ? `<span>Latency<em>${p.m.ms.toLocaleString("en-US")} ms</em></span>` : ""),
    });
  }
})();
