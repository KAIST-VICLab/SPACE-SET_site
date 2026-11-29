// Tiny build-time helper for hand-laid diagrams.
// Nodes are absolutely positioned HTML boxes in a fixed W x H unit space; wires are SVG
// paths in the same space. Everything scales with the container through one CSS length
// (--u = container width / W), so no script is needed to lay the diagram out.

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");

export class Dia {
  constructor({ W, H, id, cls = "", label = "" }) {
    this.W = W; this.H = H; this.id = id; this.cls = cls; this.label = label;
    this.nodes = []; this.back = []; this.wires = []; this.rects = {};
  }

  // --- HTML layer ---------------------------------------------------------------------------
  node(id, x, y, w, h, html, o = {}) {
    const r = { id, x, y, w, h, l: x, r: x + w, t: y, b: y + h, cx: x + w / 2, cy: y + h / 2 };
    if (id) this.rects[id] = r;
    const st = `--x:${x};--y:${y};--w:${w};--h:${h}` + (o.fs ? `;--fs:${o.fs}` : "") + (o.style ? ";" + o.style : "");
    const attrs = [
      `class="dn ${o.cls || ""}"`,
      id ? `data-n="${id}"` : "",
      o.in != null ? `data-in="${o.in}"` : "",
      o.attrs || "",
      `style="${st}"`,
    ].filter(Boolean).join(" ");
    (o.back ? this.back : this.nodes).push(`<div ${attrs}>${html}</div>`);
    return r;
  }

  // free text label; anchor: "l" | "c" | "r" (x is the anchor point), y is the top
  text(x, y, html, o = {}) {
    const a = o.anchor || "l";
    const w = o.w || 200;
    const left = a === "l" ? x : a === "c" ? x - w / 2 : x - w;
    const st = `--x:${left};--y:${y};--w:${w}` + (o.fs ? `;--fs:${o.fs}` : "");
    const attrs = [
      `class="dt dt-${a} ${o.cls || ""}"`,
      o.in != null ? `data-in="${o.in}"` : "",
      o.attrs || "",
      `style="${st}"`,
    ].filter(Boolean).join(" ");
    this.nodes.push(`<div ${attrs}>${html}</div>`);
  }

  R(id) {
    const r = this.rects[id];
    if (!r) throw new Error("unknown node " + id);
    return r;
  }

  // anchor point on a node side: "l" | "r" | "t" | "b", with an optional offset along that side
  at(id, side, off = 0) {
    const r = this.R(id);
    if (side === "l") return [r.l, r.cy + off];
    if (side === "r") return [r.r, r.cy + off];
    if (side === "t") return [r.cx + off, r.t];
    return [r.cx + off, r.b];
  }

  // --- SVG layer ----------------------------------------------------------------------------
  // pts: [[x, y], ...] polyline with rounded corners
  wire(pts, o = {}) {
    this.wires.push({ pts, o });
  }

  // orthogonal link between two node sides; `via` optionally fixes the bend coordinate
  link(a, sa, b, sb, o = {}) {
    const p = Array.isArray(a) ? a : this.at(a, sa, o.offA || 0);
    const q = Array.isArray(b) ? b : this.at(b, sb, o.offB || 0);
    let pts;
    const horizA = sa === "l" || sa === "r";
    const horizB = sb === "l" || sb === "r";
    if (horizA && horizB) {
      if (Math.abs(p[1] - q[1]) < 0.01) pts = [p, q];
      else { const mx = o.via != null ? o.via : (p[0] + q[0]) / 2; pts = [p, [mx, p[1]], [mx, q[1]], q]; }
    } else if (!horizA && !horizB) {
      if (Math.abs(p[0] - q[0]) < 0.01) pts = [p, q];
      else { const my = o.via != null ? o.via : (p[1] + q[1]) / 2; pts = [p, [p[0], my], [q[0], my], q]; }
    } else if (horizA) pts = [p, [q[0], p[1]], q];
    else pts = [p, [p[0], q[1]], q];
    this.wire(pts, o);
  }

  static path(pts, rad = 7) {
    if (pts.length < 3) return `M${pts[0][0]} ${pts[0][1]}L${pts[1][0]} ${pts[1][1]}`;
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
      const r = Math.min(rad, l1 / 2, l2 / 2);
      const ax = x1 - ((x1 - x0) / l1) * r, ay = y1 - ((y1 - y0) / l1) * r;
      const bx = x1 + ((x2 - x1) / l2) * r, by = y1 + ((y2 - y1) / l2) * r;
      d += `L${+ax.toFixed(2)} ${+ay.toFixed(2)}Q${x1} ${y1} ${+bx.toFixed(2)} ${+by.toFixed(2)}`;
    }
    const e = pts[pts.length - 1];
    return d + `L${e[0]} ${e[1]}`;
  }

  static head(pts, size = 7) {
    const [x1, y1] = pts[pts.length - 1];
    const [x0, y0] = pts[pts.length - 2];
    const L = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    const bx = x1 - ux * size, by = y1 - uy * size;
    const px = -uy * size * 0.55, py = ux * size * 0.55;
    return `M${x1} ${y1}L${+(bx + px).toFixed(2)} ${+(by + py).toFixed(2)}L${+(bx - px).toFixed(2)} ${+(by - py).toFixed(2)}Z`;
  }

  render() {
    let n = 0;
    const svg = this.wires.map(({ pts, o }) => {
      const hs = o.head == null ? 7 : o.head;
      // stop the line slightly short of the tip so the stroke does not poke through the arrowhead
      let line = pts;
      if (o.arrow !== false) {
        const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2];
        const L = Math.hypot(x1 - x0, y1 - y0) || 1;
        const cut = Math.min(hs * 0.7, L * 0.5);
        line = pts.slice(0, -1).concat([[x1 - ((x1 - x0) / L) * cut, y1 - ((y1 - y0) / L) * cut]]);
      }
      const d = Dia.path(line, o.rad == null ? 7 : o.rad);
      const g = [`<g class="dw ${o.cls || ""}"${o.in != null ? ` data-in="${o.in}"` : ""}${o.attrs ? " " + o.attrs : ""}>`];
      g.push(`<path class="dw-l" d="${d}"/>`);
      if (o.flow !== false) g.push(`<path class="dw-p" pathLength="100" style="--i:${n++}" d="${d}"/>`);
      if (o.arrow !== false) g.push(`<path class="dw-h" d="${Dia.head(pts, hs)}"/>`);
      if (o.arrow === "both") g.push(`<path class="dw-h" d="${Dia.head(pts.slice().reverse(), hs)}"/>`);
      g.push("</g>");
      return g.join("");
    }).join("\n");
    return `<div class="dia-scroll"><div class="dia ${this.cls}" id="${this.id}" style="--W:${this.W};--H:${this.H}"${this.label ? ` role="img" aria-label="${esc(this.label)}"` : ""}>
<div class="dia-stage">
${this.back.join("\n")}
<svg class="dia-wires" viewBox="0 0 ${this.W} ${this.H}" aria-hidden="true" focusable="false">
${svg}
</svg>
${this.nodes.join("\n")}
</div></div></div>`;
  }
}
