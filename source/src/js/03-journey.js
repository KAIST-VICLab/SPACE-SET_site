// ---------- method stepper: nine stops through training ----------
(function () {
  const jr = $("#jr");
  if (!jr) return;
  const N = 9, DWELL = 5200;
  const btns = $$("[data-go]", jr), count = $("#jr-count");
  const play = $("#jr-play"), playT = $("#jr-play-t"), playIc = $("#jr-play-ic");
  let cur = Number(jr.dataset.stop) || 0, timer = 0, userTook = false;

  const set = (i) => {
    cur = clamp(i, 0, N - 1);
    jr.dataset.stop = cur;
    jr.style.setProperty("--stop-i", cur);
    btns.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.go) === cur ? "true" : "false"));
    count.textContent = cur + 1 + " / " + N;
    // keep the active column in view when the score scrolls sideways
    const sc = $(".roll-scroll", jr), b = btns[cur];
    if (sc && b && sc.scrollWidth > sc.clientWidth) {
      // the label column is sticky on narrow screens: centre the column in what is left of the viewport
      const lab = $(".rl", sc), pin = lab && getComputedStyle(lab).position === "sticky" ? lab.offsetWidth : 0;
      sc.scrollTo({ left: b.offsetLeft - pin - (sc.clientWidth - pin) / 2 + b.offsetWidth / 2, behavior: REDUCED ? "auto" : "smooth" });
    }
  };
  const stop = () => {
    clearInterval(timer); timer = 0;
    play.setAttribute("aria-pressed", "false");
    playIc.setAttribute("href", "#i-play");
    playT.textContent = cur >= N - 1 ? "Replay the training run" : "Play the training run";
  };
  const start = () => {
    if (cur >= N - 1) set(0);
    play.setAttribute("aria-pressed", "true");
    playIc.setAttribute("href", "#i-pause");
    playT.textContent = "Pause";
    timer = setInterval(() => { if (cur >= N - 1) stop(); else { set(cur + 1); if (cur >= N - 1) stop(); } }, DWELL);
  };
  const take = (i) => { userTook = true; stop(); set(i); };

  btns.forEach((b) => b.addEventListener("click", () => take(Number(b.dataset.go))));
  $("#jr-prev").addEventListener("click", () => take(cur - 1));
  $("#jr-next").addEventListener("click", () => take(cur + 1));
  play.addEventListener("click", () => { userTook = true; if (timer) stop(); else start(); });
  jr.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea")) return;
    if (e.key === "ArrowRight") { take(cur + 1); e.preventDefault(); }
    if (e.key === "ArrowLeft") { take(cur - 1); e.preventDefault(); }
  });
  set(cur);
  // play once when the diagram first comes into view, unless the reader has already taken over
  if (!REDUCED) onFirstView($("#dia-pipe"), () => { if (!userTook) start(); }, 0.6);
})();
