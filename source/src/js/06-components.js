// ---------- shared: metric formatting and direction ----------
const MET = {
  fid: { label: "FID ↓", d: 1, up: false },
  dists: { label: "DISTS ↓", d: 3, up: false },
  lpips: { label: "LPIPS ↓", d: 3, up: false },
  ssim: { label: "SSIM ↑", d: 3, up: true },
  psnr: { label: "PSNR ↑", d: 2, up: true },
};
const MKEYS = ["fid", "dists", "lpips", "ssim", "psnr"];
// best / second-best marks for one column of values (ties share a rank)
const ranks = (vals, up) => {
  const uniq = Array.from(new Set(vals.filter((v) => v != null))).sort((a, b) => (up ? b - a : a - b));
  return vals.map((v) => (v == null ? "" : v === uniq[0] ? "best" : v === uniq[1] ? "second" : ""));
};
const tween = (el, from, to, d, dur = 520) => {
  if (REDUCED || from === to) { el.textContent = fmt(to, d); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e, d);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

// datasets of the results table; the ones marked soon are still training (data/datasets.json)
const DSETS = DATA("datasets") || { datasets: [{ key: "qxs", label: "QXS-SAROPT" }, { key: "s2o", label: "SAR2Opt" }], results: {} };

// a one-line note that can carry a longer part behind "Details"
const foldNote = (short, more) => (more
  ? `<details class="fold"><summary><span>${short}</span> <span class="fold-k">Details</span></summary><div class="fold-b"><p>${more}</p></div></details>`
  : `<p>${short}</p>`);

// ---------- supplementary: uncertainty maps ----------
(function () {
  const root = $("#unc");
  if (!root) return;
  // red boxes of the paper's figure, as fractions of each panel: [x, y, w, h]
  const BOX = {
    1: { sar: [0.615, 0.191, 0.257, 0.295], gen: [0.667, 0.209, 0.257, 0.295], var: [0.639, 0.202, 0.258, 0.295] },
    2: { sar: [0.019, 0.013, 0.606, 0.43], gen: [0.07, 0.013, 0.606, 0.43], var: [0.071, 0.013, 0.608, 0.43] },
    3: { sar: [0.124, 0.181, 0.396, 0.61], gen: [0.113, 0.166, 0.396, 0.61], var: [0.118, 0.181, 0.397, 0.61] },
    4: { sar: [0.586, 0.455, 0.399, 0.431], gen: [0.601, 0.454, 0.394, 0.431], var: [0.591, 0.454, 0.394, 0.431] },
  };
  const tiles = $$(".ut", root), mix = $("#unc-mix");
  const show = (r) => {
    tiles.forEach((t) => {
      const k = t.dataset.k, wrap = $(".ut-img", t);
      $("img", wrap).src = `assets/img/unc/row${r}_${k}.webp`;
      const over = $(".ut-over", wrap);
      if (over) over.src = `assets/img/unc/row${r}_var.webp`;
      $$(".ut-box", wrap).forEach((b) => b.remove());
      const b = BOX[r][k];
      if (b) wrap.appendChild(h("span", { class: "ut-box", style: `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%` }));
    });
  };
  $$("#unc-pick button").forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); show(b.dataset.row); }));
  mix.addEventListener("input", () => root.style.setProperty("--mix", mix.value / 100));
  show(1);
})();

// ---------- ablation tables: FID as a zero-based bar, other metrics with their difference to the used setting ----------
function renderAbl(el, key) {
  const S = TB && TB.ablations[key];
  if (!S) return;
  const ours = S.rows[S.ours], maxFid = Math.max(...S.rows.map((r) => r.v.fid));
  const rk = {};
  MKEYS.forEach((m) => { rk[m] = ranks(S.rows.map((r) => r.v[m]), MET[m].up); });
  const delta = (r, m) => {
    if (r === ours) return "";
    const dv = r.v[m] - ours.v[m];
    if (Math.abs(dv) < Math.pow(10, -MET[m].d) / 2) return `<small class="dl same">±0</small>`;
    const worse = MET[m].up ? dv < 0 : dv > 0;
    return `<small class="dl ${worse ? "worse" : "better"}">${dv > 0 ? "+" : "−"}${fmt(Math.abs(dv), MET[m].d)}</small>`;
  };
  el.innerHTML = `<div class="abl-note"><div class="abl-note-t">${foldNote(S.note, S.more)}</div><span class="tag">${S.source}</span></div>
<div class="tbl-wrap"><table class="tbl abl-t"><caption class="vh">${S.title}</caption>
<thead><tr><th scope="col" class="l">${S.cols[0]}</th><th scope="col" class="l">${S.cols[1]}</th><th scope="col" class="l fid-h">FID ↓</th>${MKEYS.slice(1).map((m) => `<th scope="col">${MET[m].label}</th>`).join("")}</tr></thead>
<tbody>${S.rows.map((r, i) => `<tr class="${r === ours ? "ours" : ""}"><th scope="row" class="l">${r.label}</th><td class="l"><span class="tag">${r.tags.join("</span> <span class=\"tag\">")}</span></td>
<td class="l fid-c"><span class="fid-bar" style="--f:${(r.v.fid / maxFid).toFixed(4)}"></span><span class="num ${rk.fid[i]}">${fmt(r.v.fid, 1)}</span>${delta(r, "fid")}</td>
${MKEYS.slice(1).map((m) => `<td><span class="num ${rk[m][i]}">${fmt(r.v[m], MET[m].d)}</span>${delta(r, m)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<p class="abl-key small">Differences are relative to the highlighted row, the setting the paper uses. <span class="dl better">Blue</span> is better, <span class="dl worse">red</span> is worse.</p>`;
}
// Table 4: four low-step training strategies, one bar per sampling budget
function renderLow(el) {
  const L = TB && TB.lowstep;
  if (!L) return;
  el.innerHTML = `<div class="abl-note"><div class="abl-note-t">${foldNote("Four ways to obtain a one- or two-step generator.", "ReFlowSET + DMD2 distills the latent model directly and skips the pixel conversion. Generative FM mixes the LFA and SPA objectives at random. LFA without teacher keeps SPA only as the initialization.")}</div><span class="tag">Table 4</span></div>
<div class="lowabl-head"><div class="seg" role="group" aria-label="Metric">${MKEYS.map((m, i) => `<button type="button" aria-pressed="${i === 0}" data-m="${m}">${MET[m].label}</button>`).join("")}</div><ul class="lowabl-key"><li><i class="lk1"></i>1 NFE</li><li><i class="lk2"></i>2 NFE</li></ul></div>
<div class="lowabl-rows"></div>`;
  const rowsEl = $(".lowabl-rows", el);
  const draw = (m) => {
    const all = L.flatMap((r) => [r.v["1"][m], r.v["2"][m]]), max = Math.max(...all);
    const best = MET[m].up ? Math.max(...all) : Math.min(...all);
    rowsEl.innerHTML = L.map((r) => `<div class="la-row${r.key === "full" ? " ours" : ""}"><div class="la-name"><b>${r.name}</b><small>${r.note}</small></div><div class="la-bars">` +
      ["1", "2"].map((n) => { const v = r.v[n][m]; return `<div class="la-bar k${n}"><span style="--f:${(v / max).toFixed(4)}"></span><b class="num${v === best ? " best" : ""}">${fmt(v, MET[m].d)}</b></div>`; }).join("") + `</div></div>`).join("");
  };
  draw("fid");
  $$(".seg button", el).forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); draw(b.dataset.m); }));
}
(function () {
  $$("[data-abl]").forEach((el) => renderAbl(el, el.dataset.abl));
  const body = $("#abl-body"), tabs = $$("#abl [role=tab]");
  if (!body) return;
  const pick = (b) => {
    tabs.forEach((t) => t.setAttribute("aria-selected", t === b ? "true" : "false"));
    if (b.dataset.k === "lowstep") renderLow(body); else renderAbl(body, b.dataset.k);
  };
  // links elsewhere on the page can ask for one table: <a href="#ablations" data-abl-go="lowstep">
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("[data-abl-go]");
    const t = a && tabs.find((x) => x.dataset.k === a.dataset.ablGo);
    if (t) pick(t);
  });
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => pick(b));
    b.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); pick(n); e.preventDefault();
    });
  });
  pick(tabs[0]);
})();

// ---------- low-step: build-up of the LFA diagram, call weights ----------
(function () {
  const root = $("#lfa");
  if (root) {
    const BEATS = ["One noise draw, shared by teacher and students", "Teacher: four Euler steps to its endpoint", "One-step student: a single call at t = 0", "Two-step student: first call at t = 0",
      "Euler step to t = 0.5, no new noise", "Second call at t = 0.5", "Stage-III losses toward the paired EO image", "Teacher losses toward the endpoint", ""];
    const btn = $("#lfa-play"), lab = $("#lfa-beat"), bt = $("span", btn), bi = $("use", btn);
    let timer = 0, cur = 8;
    const set = (i) => { cur = i; root.dataset.stop = i; lab.textContent = BEATS[i] ? i + 1 + " / 8 · " + BEATS[i] : ""; };
    const stop = () => { clearInterval(timer); timer = 0; bt.textContent = "Build it up step by step"; bi.setAttribute("href", "#i-play"); set(8); };
    btn.addEventListener("click", () => {
      if (timer) return stop();
      set(0); bt.textContent = "Show everything"; bi.setAttribute("href", "#i-next");
      timer = setInterval(() => { if (cur >= 7) stop(); else set(cur + 1); }, REDUCED ? 1800 : 1500);
    });
  }
  const wt = $("#lfa-weights tbody"), E = TB && TB.schedule.lfa_eff;
  if (wt && E) {
    const cls = ["l-flow", "l-repa", "l-perc", "l-gan", "l-teach", "l-teach"];
    wt.innerHTML = E.rows.map((name, i) => `<tr><th scope="row" class="l"><i class="sw ${cls[i]}"></i>${name}</th>` +
      ["(1,1)", "(2,1)", "(2,2)"].map((c) => { const v = E[c][i]; return `<td class="${v ? "" : "off"}"><span class="pip ${cls[i]}" style="--f:${v}"></span><span class="num">${v ? v : "off"}</span></td>`; }).join("") + "</tr>").join("");
  }
})();

// ---------- results: main table ----------
(function () {
  const table = $("#main-table"), body = table && $("tbody", table);
  if (!body || !TB) return;
  const GROUPS = { gan: "GAN-based methods", diff: "Diffusion and flow-based methods", fm: "SET foundation model", ours: "SPACE-SET (ours)" };
  let ds = "qxs", sortKey = "idx", sortDir = 1;
  const all = TB.main.map((m, i) => ({ ...m, idx: i }));
  // datasets beyond the paper's two: quality numbers come from data/datasets.json, keyed by method
  all.forEach((m) => DSETS.datasets.forEach((d) => { if (!m[d.key]) m[d.key] = (DSETS.results && DSETS.results[d.key] && DSETS.results[d.key][m.key]) || null; }));
  const seg = $("#res-ds"), soonEl = $("#ds-soon"), capEl = $("#res-cap");
  seg.innerHTML = DSETS.datasets.map((d, i) => `<button type="button" aria-pressed="${i === 0}" data-ds="${d.key}">${d.label}${d.soon ? ' <span class="tag soon">soon</span>' : ""}</button>`).join("");
  const val = (m, k) => (MKEYS.includes(k) ? m[ds][k] : m[k]);
  const SK = (w) => `<span class="sk" style="--w:${w}ch"></span>`;
  // a dataset that is still training: the SPACE-SET rows with empty cells
  const drawSoon = (d) => {
    soonEl.innerHTML = `<i aria-hidden="true"></i><span><b>${d.label}</b> is still training. The table fills in here once the numbers are final.</span>`;
    body.innerHTML = `<tr class="grp"><th colspan="11" scope="colgroup">${GROUPS.ours}</th></tr>` +
      all.filter((m) => m.key === "ours1" || m.key === "ours2").map((m) => `<tr class="g-ours final"><th scope="row" class="l"><span class="mname">${m.name}</span><small>coming soon</small></th>` +
        [4, 5, 5, 5, 5].map((w) => `<td>${SK(w)}</td>`).join("") + `<td class="sepc">${SK(2)}</td><td>${SK(2)}</td><td>${SK(5)}</td><td>${SK(6)}</td><td>${SK(6)}</td></tr>`).join("");
    $$("th button", table).forEach((b) => b.setAttribute("aria-sort", "none"));
  };
  const draw = () => {
    const d = DSETS.datasets.find((x) => x.key === ds) || {};
    table.classList.toggle("is-soon", !!d.soon);
    if (soonEl) soonEl.hidden = !d.soon;
    if (capEl) capEl.hidden = !!d.soon;
    if (d.soon) return drawSoon(d);
    const rows = all.filter((m) => m[ds]);
    rows.forEach((m, i) => { m.ri = i; });
    const rk = {};
    MKEYS.forEach((k) => { rk[k] = ranks(rows.map((m) => m[ds][k]), MET[k].up); });
    const eff = rows.map((m) => (m.group === "gan" ? null : m.ms));
    rk.ms = ranks(eff, false);
    rk.speedup = ranks(rows.map((m) => (m.group === "gan" ? null : m.speedup)), true);
    const cell = (m, k, d, extra = "") => `<td class="${k === "steps" ? "sepc" : ""}"><span class="num ${(rk[k] || [])[m.ri] || ""}">${m[k] == null && !MKEYS.includes(k) ? "–" : (MKEYS.includes(k) ? fmt(m[ds][k], d) : d == null ? m[k].toLocaleString("en-US") : m[k].toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }))}${extra}</span></td>`;
    const tr = (m) => `<tr class="g-${m.group}${m.key === "ours1" || m.key === "ours2" ? " final" : ""}"><th scope="row" class="l"><span class="mname">${m.name}</span><small>${m.venue === "intermediate" ? "intermediate checkpoint" : m.venue === "final" ? "final model" : m.venue}</small></th>` +
      cell(m, "fid", 1) + cell(m, "dists", 3) + cell(m, "lpips", 3) + cell(m, "ssim", 3) + cell(m, "psnr", 2) + cell(m, "steps") + cell(m, "nfe") + cell(m, "params", 1) + cell(m, "ms", 2) + cell(m, "speedup", 2, m.speedup == null ? "" : "×") + "</tr>";
    let html = "";
    if (sortKey === "idx") {
      let g = null;
      rows.forEach((m) => { if (m.group !== g) { g = m.group; html += `<tr class="grp"><th colspan="11" scope="colgroup">${GROUPS[g]}</th></tr>`; } html += tr(m); });
    } else {
      const sorted = rows.slice().sort((a, b) => {
        const va = val(a, sortKey), vb = val(b, sortKey);
        if (va == null) return 1; if (vb == null) return -1;
        return (va - vb) * sortDir;
      });
      html = sorted.map(tr).join("");
    }
    body.innerHTML = html;
    $$("th button", table).forEach((b) => b.setAttribute("aria-sort", b.dataset.sort === sortKey && sortKey !== "idx" ? (sortDir > 0 ? "ascending" : "descending") : "none"));
  };
  $$("th button", table).forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.sort;
    if (k === "idx") { sortKey = "idx"; }
    else if (k === sortKey) sortDir = -sortDir;
    else { sortKey = k; sortDir = ["ssim", "psnr", "speedup"].includes(k) ? -1 : 1; }
    draw();
  }));
  $$("button", seg).forEach((b) => b.addEventListener("click", () => { segPress(seg, b); ds = b.dataset.ds; draw(); }));
  draw();
})();

// ---------- results: scene-by-scene comparison viewer ----------
(function () {
  const root = $("#viewer");
  if (!root) return;
  const MN = {
    cyclegan: ["CycleGAN", "ICCV'17"], pix2pix: ["pix2pix", "CVPR'17"], pix2pixhd: ["pix2pixHD", "CVPR'18"], spade: ["SPADE", "CVPR'19"], stegogan: ["StegoGAN", "CVPR'24"],
    sd21: ["SD2.1 FT", "CVPR'22"], e3diff: ["E3Diff", "GRSL'24"], cbbdm: ["cBBDM", "GRSL'25"], cdiffset: ["C-DiffSET", "TCSVT'26"], reflowset: ["ReFlowSET", "GRSL'26"],
    ours1: ["SPACE-SET", "1 step"], ours2: ["SPACE-SET", "2 steps"], gt: ["Reference EO", ""],
  };
  const FOUR = ["sd21", "e3diff", "cdiffset", "reflowset"];
  const ALL = ["cyclegan", "pix2pix", "pix2pixhd", "spade", "stegogan", "sd21", "e3diff", "cbbdm", "cdiffset", "reflowset"];
  // the first four scenes are the paper's main qualitative figure; the other four come from the supplementary figures
  const SC = [
    { id: "s2o_a", ds: "SAR2Opt", res: 512, m: FOUR, ours: ["ours2"], zoom: [185, 0, 234], note: "Residential blocks." },
    { id: "s2o_b", ds: "SAR2Opt", res: 512, m: FOUR, ours: ["ours2"], zoom: [132, 274, 238], note: "Forest with a few buildings." },
    { id: "qxs_a", ds: "QXS-SAROPT", res: 256, m: FOUR, ours: ["ours2"], note: "Car park." },
    { id: "qxs_b", ds: "QXS-SAROPT", res: 256, m: FOUR, ours: ["ours2"], note: "Dense housing." },
    { id: "s2o_c", ds: "SAR2Opt", res: 512, m: ALL, ours: ["ours2", "ours1"], supp: true, note: "Stadium. No model recovers the green pitch of the reference." },
    { id: "s2o_d", ds: "SAR2Opt", res: 512, m: ALL, ours: ["ours2", "ours1"], supp: true, note: "Airport apron and terminal." },
    { id: "qxs_c", ds: "QXS-SAROPT", res: 256, m: ALL, ours: ["ours2", "ours1"], supp: true, note: "Yard and buildings." },
    { id: "qxs_d", ds: "QXS-SAROPT", res: 256, m: ALL, ours: ["ours2", "ours1"], supp: true, note: "Compound by a canal." },
  ];
  const src = (s, k) => `assets/img/qual/${s.id}/${k}.webp`;
  const st = { s: SC[0], left: "reflowset", right: "ours2", zoom: false };
  const scenesEl = $("#vw-scenes"), methodsEl = $("#vw-methods"), rightEl = $("#vw-right"), zoomBtn = $("#vw-zoom");
  const A = $("#vw-a"), B = $("#vw-b"), aLab = $("#vw-a-lab"), bLab = $("#vw-b-lab"), cap = $("#vw-cap");
  const rv = $("#vw-reveal"), range = $("#vw-range");
  range.addEventListener("input", () => rv.style.setProperty("--p", range.value + "%"));

  const sceneBtn = (s) => { const i = SC.indexOf(s); return `<button type="button" class="vw-scene" data-i="${i}" aria-pressed="${i === 0}" aria-label="${s.ds}: ${s.note}${s.supp ? " Supplementary scene." : ""}"><img src="${src(s, "sar")}" alt="" width="64" height="64" loading="lazy"><span>${s.ds}</span></button>`; };
  scenesEl.innerHTML = SC.filter((s) => !s.supp).map(sceneBtn).join("") + `<span class="tag supp vw-div">Supp.</span>` + SC.filter((s) => s.supp).map(sceneBtn).join("") +
    DSETS.datasets.filter((d) => d.soon).map((d) => `<span class="vw-soon"><i>soon</i><span>${d.label}</span></span>`).join("");
  const name = (k) => MN[k][0] + (MN[k][1] && k.startsWith("ours") ? ", " + MN[k][1] : "");
  const paint = () => {
    const s = st.s;
    $("#vw-sar").src = src(s, "sar");
    $("#vw-gt").src = src(s, "gt");
    A.src = src(s, st.left); A.alt = name(st.left) + " output";
    B.src = src(s, st.right); B.alt = name(st.right) + (st.right === "gt" ? "" : " output");
    aLab.textContent = name(st.left); bLab.textContent = name(st.right);
    $$(".vw-m", methodsEl).forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === st.left ? "true" : "false"));
    $$("button", rightEl).forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === st.right ? "true" : "false"));
    const z = st.zoom && s.zoom;
    root.style.setProperty("--zs", z ? (512 / s.zoom[2]).toFixed(4) : 1);
    root.style.setProperty("--zx", z ? ((s.zoom[0] / 512) * 100).toFixed(3) : 0);
    root.style.setProperty("--zy", z ? ((s.zoom[1] / 512) * 100).toFixed(3) : 0);
    zoomBtn.setAttribute("aria-pressed", z ? "true" : "false");
    zoomBtn.textContent = z ? "Show the full tile" : "Zoom into the paper's crop";
    cap.textContent = `${s.ds} test scene, ${s.res} × ${s.res}. ${s.note}` + (s.supp ? " From the supplementary figures." : "");
  };
  const scene = (i) => {
    const s = (st.s = SC[i]);
    if (!s.m.includes(st.left) && !s.ours.includes(st.left)) st.left = "reflowset";
    if (st.right !== "gt" && !s.ours.includes(st.right)) st.right = "ours2";
    st.zoom = false;
    zoomBtn.hidden = !s.zoom;
    $$(".vw-scene", scenesEl).forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.i) === i ? "true" : "false"));
    const list = s.m.concat(s.ours.slice().reverse());
    methodsEl.innerHTML = list.map((k) => `<button type="button" class="vw-m${k.startsWith("ours") ? " ours" : ""}" data-k="${k}"><img src="${src(s, k)}" alt="" width="96" height="96" loading="lazy"><span><b>${MN[k][0]}</b><small>${MN[k][1]}</small></span></button>`).join("");
    rightEl.innerHTML = s.ours.concat(["gt"]).map((k) => `<button type="button" data-k="${k}">${name(k)}</button>`).join("");
    paint();
  };
  scenesEl.addEventListener("click", (e) => { const b = e.target.closest(".vw-scene"); if (b) scene(Number(b.dataset.i)); });
  // links elsewhere on the page can ask for one scene: <a href="#viewer" data-scene-go="4">
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-scene-go]"); if (a) scene(Number(a.dataset.sceneGo)); });
  methodsEl.addEventListener("click", (e) => { const b = e.target.closest(".vw-m"); if (b) { st.left = b.dataset.k; paint(); } });
  rightEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { st.right = b.dataset.k; paint(); } });
  zoomBtn.addEventListener("click", () => { st.zoom = !st.zoom; paint(); });
  scene(0);
})();

// ---------- analysis: smoothing against the metrics ----------
(function () {
  const grid = $("#smooth-grid"), S = TB && TB.smooth;
  if (!grid || !S) return;
  const M = [["psnr", "PSNR", 2, true], ["ssim", "SSIM", 3, true], ["dists", "DISTS", 3, false], ["lpips", "LPIPS", 3, false]];
  let row = "2", smooth = false;
  const btn = $("#smooth-toggle");
  const build = () => {
    const d = S["row" + row];
    const tile = (k, name, sub) => `<figure class="sm" data-k="${k}"><div class="sm-img"><img src="assets/img/smooth/row${row}_${k}.webp" alt="${name}" width="256" height="256" loading="lazy">${k === "lfa2" ? `<img class="sm-over" src="assets/img/smooth/row${row}_lfa2_smooth.webp" alt="" width="256" height="256" loading="lazy">` : ""}</div><figcaption><b>${name}</b>${sub ? `<small>${sub}</small>` : ""}</figcaption>` +
      (d[k] ? `<dl class="sm-m">${M.map(([mk, lab, dd, up], i) => `<div><dt>${lab} ${up ? "↑" : "↓"}</dt><dd><span class="num" data-m="${mk}">${fmt(d[k][i], dd)}</span><small class="dl" data-d="${mk}"></small></dd></div>`).join("")}</dl>` : "") + `</figure>`;
    grid.innerHTML = tile("sar", "Input SAR") + tile("gt", "Reference EO") + tile("cbbdm", "cBBDM", "GRSL'25") + tile("lfa1", "LFA", "1 step") + tile("lfa2", "LFA", "2 steps");
    apply(false);
  };
  const apply = (animate) => {
    const d = S["row" + row], t = $('.sm[data-k="lfa2"]', grid);
    t.classList.toggle("is-smooth", smooth);
    $("figcaption small", t).textContent = smooth ? "2 steps, smoothed" : "2 steps";
    M.forEach(([mk, , dd, up], i) => {
      const a = d.lfa2[i], b = d.lfa2_smooth[i], el = $(`[data-m="${mk}"]`, t), dl = $(`[data-d="${mk}"]`, t);
      if (animate) tween(el, smooth ? a : b, smooth ? b : a, dd); else el.textContent = fmt(smooth ? b : a, dd);
      const dv = b - a, worse = up ? dv < 0 : dv > 0;
      dl.textContent = smooth ? (dv > 0 ? "+" : "−") + fmt(Math.abs(dv), dd) : "";
      dl.className = "dl " + (smooth ? (worse ? "worse" : "better") : "");
    });
    btn.setAttribute("aria-pressed", smooth ? "true" : "false");
    $("span", btn).textContent = smooth ? "Show the original 2-step output" : "Smooth the 2-step output";
  };
  btn.addEventListener("click", () => { smooth = !smooth; apply(true); });
  $$("#smooth-pick button").forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); row = b.dataset.row; smooth = false; build(); }));
  build();
})();

// ---------- analysis: larger-patch table ----------
(function () {
  const body = $("#patch-table tbody");
  if (!body || !TB) return;
  const P = TB.patch, rk = {};
  MKEYS.forEach((m) => { rk[m] = ranks(P.map((r) => r.v[m]), MET[m].up); });
  rk.ms = ranks(P.map((r) => r.ms), false);
  body.innerHTML = P.map((r, i) => `<tr class="${i > 1 ? "dim" : ""}"><th scope="row" class="l"><span class="mname">${r.name}</span><small>${r.steps.split(" / ")[0]} ${r.steps.startsWith("1") ? "step" : "steps"}, ${r.steps.split(" / ")[1]} NFE</small></th>` +
    MKEYS.map((m) => `<td><span class="num ${rk[m][i]}">${fmt(r.v[m], MET[m].d)}</span></td>`).join("") + `<td><span class="num ${rk.ms[i]}">${fmt(r.ms, 2)}</span></td><td class="num">${fmt(r.speedup, 2)}×</td></tr>`).join("");
})();

// ---------- architecture figures: tabs and zoom ----------
(function () {
  const view = $("#arch-view"), img = $("#arch-img");
  if (!view) return;
  const CAP = {
    a: "The fully converted SPA generator. The dashed box is the timestep-gated SAR detail-injection branch. The variance head is used in training and for the uncertainty maps above, and is omitted in standard inference.",
    b: "Block details. (b) Dual-stream DiT block with modality-specific transformations and joint attention. (c) Shared DiT block over concatenated EO and SAR tokens. (d) PiT block with attention across patches and pixel-wise refinement within each patch.",
  };
  const ALT = { a: img.alt, b: "Detailed block diagrams of the dual-stream DiT block, the shared DiT block and the PiT block." };
  let z = 1;
  const setZ = (v) => { z = clamp(v, 1, 3); img.style.width = z * 100 + "%"; $("#arch-pct").textContent = Math.round(z * 100) + "%"; };
  $("#arch-in").addEventListener("click", () => setZ(z + 0.5));
  $("#arch-out").addEventListener("click", () => setZ(z - 0.5));
  $$("#arch-tabs button").forEach((b) => b.addEventListener("click", () => {
    $$("#arch-tabs button").forEach((t) => t.setAttribute("aria-selected", t === b ? "true" : "false"));
    img.src = b.dataset.src; img.alt = ALT[b.dataset.cap];
    const [w, hh] = b.dataset.ar.split("/"); img.width = w; img.height = hh;
    $("#arch-cap").textContent = CAP[b.dataset.cap];
    setZ(1); view.scrollTo(0, 0);
  }));
})();

// ---------- cite: copy BibTeX ----------
(function () {
  const btn = $("#bib-copy"), pre = $("#bib");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const text = pre.textContent;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
    if (!ok) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    $("span", btn).textContent = ok ? "Copied" : "Selected: press Ctrl or ⌘ + C";
    setTimeout(() => { $("span", btn).textContent = "Copy BibTeX"; }, 2200);
  });
})();
