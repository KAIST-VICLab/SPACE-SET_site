// ---------- a small SVG chart renderer (lines, bands, error bars, scatter; linear, log and piecewise axes) ----------
// Charts re-render at their real pixel size, so text never scales away, and draw their lines in once
// when they first enter the viewport. Every value shown comes from the paper's figures or tables.
const SChart = (function () {
  const syncs = {};
  const scaler = (ax, a, b) => {
    if (ax.pieces) {
      const P = ax.pieces;
      return (v) => {
        let i = 0;
        while (i < P.length - 2 && v > P[i + 1][0]) i++;
        const [v0, f0] = P[i], [v1, f1] = P[i + 1];
        const f = f0 + ((v - v0) / (v1 - v0)) * (f1 - f0);
        return a + f * (b - a);
      };
    }
    if (ax.log) {
      const l0 = Math.log(ax.domain[0]), l1 = Math.log(ax.domain[1]);
      return (v) => a + ((Math.log(v) - l0) / (l1 - l0)) * (b - a);
    }
    return (v) => a + ((v - ax.domain[0]) / (ax.domain[1] - ax.domain[0])) * (b - a);
  };
  const marker = (g, shape, x, y, r, attrs) => {
    if (shape === "s") return svg("rect", { x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: 1, ...attrs }, g);
    if (shape === "d") return svg("path", { d: `M${x} ${y - r * 1.25}L${x + r * 1.1} ${y}L${x} ${y + r * 1.25}L${x - r * 1.1} ${y}Z`, ...attrs }, g);
    if (shape === "t") return svg("path", { d: `M${x} ${y - r * 1.2}L${x + r * 1.15} ${y + r * 0.9}L${x - r * 1.15} ${y + r * 0.9}Z`, ...attrs }, g);
    if (shape === "star") {
      let d = "";
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? r * 0.62 : r * 1.5, a = -Math.PI / 2 + (i * Math.PI) / 5;
        d += (i ? "L" : "M") + (x + rr * Math.cos(a)).toFixed(2) + " " + (y + rr * Math.sin(a)).toFixed(2);
      }
      return svg("path", { d: d + "Z", ...attrs }, g);
    }
    return svg("circle", { cx: x, cy: y, r, ...attrs }, g);
  };

  function make(el, cfg) {
    el.classList.add("sc");
    const legendEl = cfg.legend === false ? null : h("ul", { class: "sc-legend" });
    const box = h("div", { class: "sc-box" });
    const tip = h("div", { class: "sc-tip", role: "status" });
    if (legendEl) el.appendChild(legendEl);
    el.appendChild(box);
    box.appendChild(tip);
    let root = null, drawn = false, geom = null, hidden = new Set();

    const fmtX = cfg.x.fmt || ((v) => String(v));
    const fmtY = cfg.y.fmt || ((v) => String(v));

    if (legendEl) {
      cfg.series.filter((s) => s.name && !s.noLegend).forEach((s) => {
        const li = h("li", {}, `<svg viewBox="0 0 26 10" aria-hidden="true"><path d="M1 5H25" stroke="${s.color}" stroke-width="${s.type === "scatter" ? 0 : 2.4}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""} stroke-linecap="round"/></svg><span>${s.name}</span>`);
        if (s.marker || s.type === "scatter") marker($("svg", li), s.marker || "o", 13, 5, 3.4, { fill: s.color });
        legendEl.appendChild(li);
      });
    }

    // bounding box of an SVG text node, or null while the chart is not laid out
    const box2 = (t) => { try { const b = t.getBBox(); return b.width ? b : null; } catch (e) { return null; } };

    function render() {
      const W = Math.max(240, Math.round(box.clientWidth));
      const H = Math.max(cfg.minH || 200, Math.round(W * (cfg.ratio || 0.6)));
      const narrow = W < 420;
      const pad = Object.assign({ l: 50, r: 16, t: 12, b: 40 }, cfg.pad || {});
      if (cfg.y2) pad.r = Math.max(pad.r, 46);
      if (root) root.remove();
      root = svg("svg", { class: "sc-svg", viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": cfg.label || "" });
      box.insertBefore(root, tip);
      const x0 = pad.l, x1 = W - pad.r, y0 = H - pad.b, y1 = pad.t;
      const sx = scaler(cfg.x, x0, x1), sy = scaler(cfg.y, y0, y1);
      const sy2 = cfg.y2 ? scaler(cfg.y2, y0, y1) : null;
      geom = { sx, sy, sy2, x0, x1, y0, y1, W, H };

      // regions behind everything
      (cfg.regions || []).forEach((r) => {
        const a = sx(r.x0), b = sx(r.x1);
        svg("rect", { x: Math.min(a, b), y: y1, width: Math.abs(b - a), height: y0 - y1, fill: r.fill, class: "sc-region" }, root);
        if (r.label) svg("text", { x: (a + b) / 2, y: y1 + 13, class: "sc-rlab", "text-anchor": "middle", fill: r.ink || "currentColor" }, root).textContent = r.label;
      });
      // grid + ticks
      const gx = svg("g", { class: "sc-axis" }, root);
      (cfg.y.ticks || []).forEach((t) => {
        const v = typeof t === "object" ? t.v : t, y = sy(v);
        svg("path", { d: `M${x0} ${y}H${x1}`, class: "sc-grid" }, gx);
        svg("text", { x: x0 - 7, y: y + 3.5, "text-anchor": "end" }, gx).textContent = typeof t === "object" ? t.label : fmtY(v);
      });
      (cfg.x.ticks || []).forEach((t, i) => {
        const v = typeof t === "object" ? t.v : t, x = sx(v);
        if (cfg.x.grid) svg("path", { d: `M${x} ${y0}V${y1}`, class: "sc-grid" }, gx);
        svg("path", { d: `M${x} ${y0}v4`, class: "sc-tick" }, gx);
        if (narrow && cfg.x.thin && i % 2) return;
        svg("text", { x, y: y0 + 16, "text-anchor": "middle", class: "sc-xt" }, gx).textContent = typeof t === "object" ? t.label : fmtX(v);
      });
      // drop x tick labels that would run into their neighbour (the last tick wins over the one before it)
      {
        const xt = $$(".sc-xt", gx), keep = [];
        xt.forEach((t, i) => {
          const b = box2(t);
          if (!b) return;
          const prev = keep[keep.length - 1];
          if (prev && b.x < prev.b.x + prev.b.width + 4) {
            if (i === xt.length - 1) { prev.t.remove(); keep.pop(); keep.push({ t, b }); } else t.remove();
          } else keep.push({ t, b });
        });
      }
      if (cfg.y2) (cfg.y2.ticks || []).forEach((v) => {
        svg("text", { x: x1 + 7, y: sy2(v) + 3.5, "text-anchor": "start", fill: cfg.y2.color || "currentColor" }, gx).textContent = (cfg.y2.fmt || String)(v);
      });
      svg("path", { d: `M${x0} ${y1}V${y0}H${x1}`, class: "sc-frame" }, gx);
      if (cfg.x.label) svg("text", { x: (x0 + x1) / 2, y: H - 6, "text-anchor": "middle", class: "sc-alab" }, gx).textContent = cfg.x.label;
      if (cfg.y.label) svg("text", { transform: `translate(12 ${(y0 + y1) / 2}) rotate(-90)`, "text-anchor": "middle", class: "sc-alab" }, gx).textContent = cfg.y.label;
      if (cfg.y2 && cfg.y2.label) svg("text", { transform: `translate(${W - 5} ${(y0 + y1) / 2}) rotate(90)`, "text-anchor": "middle", class: "sc-alab", fill: cfg.y2.color || "currentColor" }, gx).textContent = cfg.y2.label;
      (cfg.vlines || []).forEach((v) => {
        const x = sx(v.x);
        svg("path", { d: `M${x} ${y0}V${y1}`, class: "sc-vline", stroke: v.color || "currentColor" }, root);
        if (v.label) svg("text", { x: x + (v.side === "l" ? -5 : 5), y: y1 + 11, "text-anchor": v.side === "l" ? "end" : "start", class: "sc-vlab", fill: v.color || "currentColor" }, root).textContent = v.label;
      });

      // series
      const gs = svg("g", { class: "sc-series" }, root);
      cfg.series.forEach((s, si) => {
        if (hidden.has(si)) return;
        const Y = s.axis === "y2" ? sy2 : sy;
        const g = svg("g", { class: "sc-s" + (s.faint ? " faint" : ""), "data-s": si }, gs);
        if (s.type === "scatter") {
          s.pts.forEach((p) => {
            const px = sx(p.x), py = Y(p.y);
            marker(g, p.shape || s.marker || "o", px, py, p.r || s.r || 4.2, { fill: p.color || s.color, class: "sc-pt" });
            if (p.label && !(narrow && p.hideNarrow)) {
              svg("text", { x: px + (p.dx == null ? 8 : p.dx), y: py + (p.dy == null ? 4 : p.dy), "text-anchor": p.anchor || "start", class: "sc-plab" + (p.strong ? " strong" : ""), fill: p.color || s.color }, g).textContent = p.label;
            }
          });
          return;
        }
        if (s.band) {
          let d = "";
          s.pts.forEach((p, i) => { d += (i ? "L" : "M") + sx(p[0]).toFixed(1) + " " + Y(s.band.hi[i]).toFixed(1); });
          for (let i = s.pts.length - 1; i >= 0; i--) d += "L" + sx(s.pts[i][0]).toFixed(1) + " " + Y(s.band.lo[i]).toFixed(1);
          svg("path", { d: d + "Z", fill: s.color, class: "sc-band" }, g);
        }
        if (s.err) s.pts.forEach((p, i) => {
          const x = sx(p[0]) + (s.dx || 0);
          svg("path", { d: `M${x} ${Y(s.err[i][0])}V${Y(s.err[i][1])}M${x - 4} ${Y(s.err[i][0])}h8M${x - 4} ${Y(s.err[i][1])}h8`, stroke: s.color, class: "sc-err" }, g);
        });
        if (!s.noLine) {
          let d = "";
          s.pts.forEach((p, i) => { d += (i ? "L" : "M") + (sx(p[0]) + (s.dx || 0)).toFixed(1) + " " + Y(p[1]).toFixed(1); });
          svg("path", { d, stroke: s.color, "stroke-width": s.width || 2.2, "stroke-dasharray": s.dash || null, class: "sc-line", fill: "none", opacity: s.opacity || null }, g);
        }
        if (s.marker) s.pts.forEach((p) => marker(g, s.marker, sx(p[0]) + (s.dx || 0), Y(p[1]), s.r || 3.6, { fill: s.hollow ? "var(--sheet)" : s.color, stroke: s.color, "stroke-width": s.hollow ? 1.8 : 0, class: "sc-mk" }));
        if (s.end && !narrow) {
          const p = s.pts[s.pts.length - 1];
          svg("text", { x: sx(p[0]) + 7, y: Y(p[1]) + (s.endDy == null ? 4 : s.endDy), class: "sc-end", fill: s.color }, g).textContent = s.end;
        }
        if (s.labels) s.pts.forEach((p, i) => {
          if (s.labels[i] == null) return;
          svg("text", { x: sx(p[0]) + (s.dx || 0), y: Y(p[1]) + (s.labDy == null ? -10 : s.labDy), "text-anchor": "middle", class: "sc-end", fill: s.color }, g).textContent = s.labels[i];
        });
      });

      // point labels: where two would overlap, the emphasised one stays and the other is left to the tooltip
      {
        const labs = $$(".sc-plab", gs).map((t, i) => ({ t, i, b: box2(t), strong: t.classList.contains("strong") })).filter((l) => l.b);
        labs.sort((a, b) => (b.strong - a.strong) || (a.i - b.i));
        const kept = [];
        labs.forEach((l) => {
          const hit = kept.some((k) => l.b.x < k.x + k.width + 2 && k.x < l.b.x + l.b.width + 2 && l.b.y < k.y + k.height && k.y < l.b.y + l.b.height);
          if (hit) l.t.remove(); else kept.push(l.b);
        });
      }

      // hover layer
      const guide = svg("path", { class: "sc-guide", d: "" }, root);
      const dots = svg("g", {}, root);
      const hit = svg("rect", { x: x0, y: y1, width: x1 - x0, height: y0 - y1, fill: "transparent", class: "sc-hit" }, root);
      const hover = (mx, my, fromSync) => {
        dots.textContent = "";
        const rows = [];
        let gxpos = null, title = null;
        if (cfg.scatter) {
          let best = null, bd = 1e9;
          cfg.series.forEach((s) => s.pts.forEach((p) => {
            const dd = Math.hypot(sx(p.x) - mx, sy(p.y) - my);
            if (dd < bd) { bd = dd; best = { s, p }; }
          }));
          if (!best || bd > 34) return leave();
          const px = sx(best.p.x), py = sy(best.p.y);
          svg("circle", { cx: px, cy: py, r: 9, class: "sc-halo", stroke: best.p.color || best.s.color }, dots);
          tip.innerHTML = cfg.tip(best.p, best.s);
          place(px, py);
          return;
        }
        cfg.series.forEach((s, si) => {
          if (hidden.has(si) || s.noTip || s.type === "scatter") return;
          let bi = 0, bd = 1e9;
          s.pts.forEach((p, i) => { const dd = Math.abs(sx(p[0]) + (s.dx || 0) - mx); if (dd < bd) { bd = dd; bi = i; } });
          if (bd > (cfg.snap || 40)) return;
          const p = s.pts[bi], Y = s.axis === "y2" ? sy2 : sy;
          if (gxpos == null || Math.abs(sx(p[0]) - mx) < Math.abs(gxpos - mx)) { gxpos = sx(p[0]); title = p[0]; }
          rows.push({ s, p, i: bi, Y });
        });
        if (!rows.length) return leave();
        // keep only rows at (or nearest to) the guide position
        const near = rows.filter((r) => Math.abs(sx(r.p[0]) - gxpos) <= (cfg.tol == null ? 0.6 : cfg.tol));
        guide.setAttribute("d", `M${gxpos} ${y0}V${y1}`);
        near.forEach((r) => svg("circle", { cx: sx(r.p[0]) + (r.s.dx || 0), cy: r.Y(r.p[1]), r: 4.6, fill: r.s.color, class: "sc-dot" }, dots));
        const yfmt = (r) => (r.s.axis === "y2" ? (cfg.y2.tipFmt || cfg.y2.fmt || String) : (cfg.y.tipFmt || fmtY))(r.p[1]);
        tip.innerHTML = `<b>${(cfg.x.tipFmt || fmtX)(title)}</b>` + near.map((r) => `<span><i style="background:${r.s.color}"></i>${r.s.tipName || r.s.name || ""}<em>${yfmt(r)}${r.s.err ? ` <small>[${fmtY(r.s.err[r.i][0])}, ${fmtY(r.s.err[r.i][1])}]</small>` : ""}</em></span>`).join("");
        place(gxpos, Math.min(...near.map((r) => r.Y(r.p[1]))));
        if (cfg.sync && !fromSync) (syncs[cfg.sync] || []).forEach((f) => f !== syncFn && f(title));
      };
      const place = (px, py) => {
        tip.classList.add("on");
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = px + 12;
        if (left + tw > W - 4) left = px - tw - 12;
        tip.style.left = Math.max(4, left) + "px";
        tip.style.top = clamp(py - th - 8, 2, H - th - 2) + "px";
      };
      const leave = () => { tip.classList.remove("on"); guide.setAttribute("d", ""); dots.textContent = ""; };
      const syncFn = (xv) => { if (xv == null) leave(); else hover(sx(xv), y1 + 10, true); };
      if (cfg.sync) { syncs[cfg.sync] = (syncs[cfg.sync] || []).filter((f) => f.el !== el); syncFn.el = el; syncs[cfg.sync].push(syncFn); }
      hit.addEventListener("pointermove", (e) => { const r = root.getBoundingClientRect(); hover(e.clientX - r.left, e.clientY - r.top); });
      hit.addEventListener("pointerleave", () => { leave(); if (cfg.sync) (syncs[cfg.sync] || []).forEach((f) => f !== syncFn && f(null)); });
      if (cfg.after) cfg.after(root, geom);
    }

    function drawIn() {
      if (drawn || REDUCED) { drawn = true; return; }
      drawn = true;
      $$(".sc-line", root).forEach((p, i) => {
        if (p.getAttribute("stroke-dasharray")) { p.animate([{ opacity: 0 }, { opacity: p.getAttribute("opacity") || 1 }], { duration: 700, delay: 250 + i * 60, fill: "backwards" }); return; }
        const len = p.getTotalLength();
        p.style.strokeDasharray = len;
        p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1300, delay: i * 70, easing: "cubic-bezier(.3,.1,.2,1)", fill: "backwards" }).onfinish = () => { p.style.strokeDasharray = ""; };
      });
      $$(".sc-mk,.sc-pt,.sc-plab,.sc-end,.sc-band,.sc-err", root).forEach((m, i) => m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 500 + Math.min(i, 30) * 18, fill: "backwards" }));
    }

    render();
    let rt = 0, lastW = box.clientWidth;
    if ("ResizeObserver" in window) new ResizeObserver(() => {
      if (Math.abs(box.clientWidth - lastW) < 2) return;
      lastW = box.clientWidth;
      clearTimeout(rt); rt = setTimeout(render, 80);
    }).observe(box);
    onFirstView(el, drawIn, 0.3);
    return {
      update(patch) { Object.assign(cfg, patch); render(); },
      rerender: render,
    };
  }
  return make;
})();
