// ---------- hero: SAR / EO reveal ----------
(function () {
  const box = $("#hero-reveal"), range = $("#hero-range");
  if (!box || !range) return;
  const set = (v) => box.style.setProperty("--p", v + "%");
  range.addEventListener("input", () => set(range.value));
  // one sweep on load: start on the SAR image and translate it
  if (!REDUCED) {
    const from = 100, to = Number(range.value), t0 = performance.now(), dur = 1500, delay = 350;
    let touched = false;
    ["pointerdown", "keydown"].forEach((ev) => range.addEventListener(ev, () => { touched = true; }, { once: true }));
    set(from);
    const tick = (now) => {
      if (touched) return;
      const k = clamp((now - t0 - delay) / dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      set(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const img = $("#hero-b"), lab = $("#hero-b-lab");
  $$("[data-hero-b]").forEach((b) => b.addEventListener("click", () => {
    segPress(b.parentElement, b);
    img.src = b.dataset.heroB;
    lab.textContent = b.dataset.lab;
  }));
})();

// ---------- overview: single-pass latency at two resolutions ----------
(function () {
  const root = $("#lat"), T = DATA("tables");
  if (!root || !T) return;
  const capS = $("#lat-cap-s"), capB = $("#lat-cap-b");
  const show = (res) => {
    const d = T.latency[res], rf = d.reflowset, lf = d.lfa;
    const vals = { sar_vae: rf.sar_vae, dit_l: rf.dit, eo_vae: rf.eo_vae, dit_r: lf.dit, pix: lf.pix };
    root.style.setProperty("--max", rf.total);
    $$(".lat-seg", root).forEach((s) => {
      const v = vals[s.dataset.seg];
      s.style.setProperty("--v", v);
      $(".num", s).textContent = fmt(v, 1);
    });
    $('[data-total="reflowset"]', root).textContent = fmt(rf.total, 1) + " ms";
    $('[data-total="lfa"]', root).textContent = fmt(lf.total, 1) + " ms";
    $$("#dia-cmp [data-ms]").forEach((m) => {
      const v = vals[m.dataset.ms];
      m.textContent = (m.dataset.ms === "pix" ? "adapters + decoder " : "") + fmt(v, 1) + " ms";
    });
    const vae = rf.sar_vae + rf.eo_vae;
    capS.innerHTML = `At ${res} × ${res} the VAE takes <b>${fmt(vae, 1)} of ${fmt(rf.total, 1)} ms</b> of a ReFlowSET pass. A complete SPACE-SET pass takes ${fmt(lf.total, 1)} ms.`;
    capB.innerHTML = "<p>Single-pass GPU latency on one RTX A6000. " + (res === "512"
      ? `Encoding the SAR image alone (${fmt(rf.sar_vae, 1)} ms) costs about as much as a complete SPACE-SET pass.`
      : `The adapter and decoder share (${fmt(lf.pix, 1)} ms) is the total minus the DiT path; the figure prints only the other two numbers.`) + "</p>";
  };
  $$("[data-res]", root).forEach((b) => b.addEventListener("click", () => { segPress(b.parentElement, b); show(b.dataset.res); }));
})();

// ---------- overview: latency replay ----------
(function () {
  const root = $("#race");
  if (!root) return;
  const lanes = $$(".lane", root).map((el) => ({
    el, ms: Number(el.dataset.ms), nfe: Number(el.dataset.nfe),
    track: $(".lane-track", el), time: $(".lane-time", el), nfeEl: $(".lane-nfe b", el),
    label: $(".lane-time", el).textContent,
  }));
  const max = Math.max(...lanes.map((l) => l.ms));
  const clock = $("#race-clock"), go = $("#race-go"), goText = $("span", go), goIcon = $("use", go);
  const rest = () => {
    lanes.forEach((l) => {
      l.track.style.setProperty("--f", l.ms / max);
      l.time.textContent = l.label;
      l.nfeEl.textContent = l.nfe;
      l.el.classList.remove("wait");
    });
    clock.textContent = (max / 1000).toFixed(2) + " s";
    goText.textContent = "Replay in real time";
    goIcon.setAttribute("href", "#i-play");
    running = false;
  };
  let running = false, raf = 0;
  const run = () => {
    running = true;
    goText.textContent = "Skip to the end";
    goIcon.setAttribute("href", "#i-next");
    lanes.forEach((l) => { l.el.classList.add("wait"); l.track.style.setProperty("--f", 0); });
    const t0 = performance.now();
    const frame = (now) => {
      const t = now - t0;
      lanes.forEach((l) => {
        const k = Math.min(1, t / l.ms);
        l.track.style.setProperty("--f", (Math.min(t, l.ms) / max).toFixed(5));
        if (k >= 1) {
          if (l.el.classList.contains("wait")) { l.el.classList.remove("wait"); l.time.textContent = l.label; l.nfeEl.textContent = l.nfe; }
        } else {
          l.time.textContent = Math.round(t).toLocaleString("en-US") + " ms";
          l.nfeEl.textContent = Math.max(1, Math.ceil(k * l.nfe));
        }
      });
      clock.textContent = (Math.min(t, max) / 1000).toFixed(2) + " s";
      if (t < max) raf = requestAnimationFrame(frame); else rest();
    };
    raf = requestAnimationFrame(frame);
  };
  rest();
  go.addEventListener("click", () => { if (running) { cancelAnimationFrame(raf); rest(); } else run(); });
})();
