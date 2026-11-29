// ---------- architecture: stage tracing, tensor shapes, links to the block details ----------
(function () {
  const sec = $("#architecture");
  if (!sec) return;

  // one tracer per diagram: a play button, a list of step buttons, and data-trace on the root
  $$("[data-tracer]", sec).forEach((root) => {
    const steps = $$(".tr-steps [data-step]", root), n = steps.length;
    const play = $(".tr-play", root), count = $(".tr-count", root);
    const label = play && $("span", play), icon = play && $("use", play);
    const desc = $(".tr-desc", root), hint = desc ? desc.dataset.hint || "" : "";
    const idle = label ? label.textContent : "";
    let pinned = 0, timer = 0;
    const show = (k) => {
      if (k) root.dataset.trace = k; else delete root.dataset.trace;
      steps.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.step) === k ? "true" : "false"));
      if (count) count.textContent = k ? k + " / " + n : "";
      if (desc) {
        const b = k && steps.find((x) => Number(x.dataset.step) === k), t = b && $("span", b);
        if (t) desc.innerHTML = "<b>" + $("b", b).textContent + ".</b> " + t.innerHTML; else desc.textContent = hint;
        desc.classList.toggle("is-hint", !t);
      }
    };
    show(0);
    const stop = () => {
      clearInterval(timer); timer = 0;
      if (play) { play.setAttribute("aria-pressed", "false"); icon.setAttribute("href", "#i-play"); if (label) label.textContent = idle; }
    };
    const pin = (k) => { pinned = k; show(k); };
    steps.forEach((b) => {
      const k = Number(b.dataset.step);
      b.addEventListener("click", () => { stop(); pin(pinned === k ? 0 : k); });
      b.addEventListener("pointerenter", (e) => { if (!timer && e.pointerType === "mouse") show(k); });
      b.addEventListener("pointerleave", (e) => { if (!timer && e.pointerType === "mouse") show(pinned); });
    });
    if (play) play.addEventListener("click", () => {
      if (timer) { stop(); pin(0); return; }
      play.setAttribute("aria-pressed", "true"); icon.setAttribute("href", "#i-pause"); if (label) label.textContent = "Stop";
      pin(1);
      timer = setInterval(() => { if (pinned >= n) { stop(); pin(0); } else pin(pinned + 1); }, REDUCED ? 3200 : 2600);
    });
    onFirstView(root, () => root.classList.add("seen"), 0.2);
  });

  // "Block detail (b)" inside the overall diagram jumps to that block
  $$(".blk-link", sec).forEach((b) => b.addEventListener("click", () => {
    const t = $("#blk-" + b.dataset.blk);
    if (!t) return;
    reveal(t);
    t.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash");
  }));

  // tensor shapes: symbols, or numbers for the two image sizes used in the paper
  const SHAPES = {
    256: { N: "256", "2N": "512", H: "256", W: "256", Neq: "N = 256" },
    512: { N: "1024", "2N": "2048", H: "512", W: "512", Neq: "N = 1024" },
  };
  const cells = $$(".shp", sec);
  cells.forEach((c) => { c.dataset.sym = c.innerHTML; });
  $$("#shape-pick button").forEach((b) => b.addEventListener("click", () => {
    segPress(b.parentElement, b);
    const m = SHAPES[b.dataset.shape];
    cells.forEach((c) => {
      if (m) c.textContent = m[c.dataset.shp]; else c.innerHTML = c.dataset.sym;
      c.classList.toggle("n", !!m);
    });
  }));
})();
