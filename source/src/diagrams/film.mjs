// Build-time filmstrips: rows of labeled image tiles taken from the paper's qualitative figures.
const img = (src, alt) => `<img src="assets/img/${src}.webp" alt="${alt}" width="256" height="256" loading="lazy">`;
const tile = (src, name, meta, cls = "") => `<figure class="ft ${cls}">${img(src, name + (meta ? ", " + meta : ""))}<figcaption><b>${name}</b>${meta ? `<small>${meta}</small>` : ""}</figcaption></figure>`;

const SETS = {
  // clean-image predictions over flow time (two QXS-SAROPT scenes)
  tsweep(row) {
    const w = (t) => (t < 0.3 ? "flow loss only" : "appearance × " + (1 / Math.max(1 - t, 0.05)).toFixed(t === 0.3 ? 2 : 0));
    const ts = [[0, "t00"], [0.1, "t01"], [0.2, "t02"], [0.3, "t03"], null, [0.8, "t08"], [0.9, "t09"]];
    return tile(`tsweep/row${row}_sar`, "Input SAR", "", "ft-ref") +
      ts.map((t) => (t ? tile(`tsweep/row${row}_${t[1]}`, `t = ${t[0].toFixed(1)}`, w(t[0]), t[0] < 0.3 ? "ft-off" : "ft-on") : `<span class="ft-gap" aria-hidden="true">…</span>`)).join("") +
      tile(`tsweep/row${row}_gt`, "Reference EO", "", "ft-ref");
  },
  stages(row) {
    return tile(`stages/row${row}_sar`, "Input SAR", "", "ft-ref") + tile(`stages/row${row}_gt`, "Reference EO", "", "ft-ref") +
      tile(`stages/row${row}_ept4`, "EPT", "4 steps", "ft-ept") + tile(`stages/row${row}_spa4`, "SPA", "4 steps", "ft-spa") +
      tile(`stages/row${row}_lfa1`, "LFA", "1 step", "ft-lfa") + tile(`stages/row${row}_lfa2`, "LFA", "2 steps", "ft-lfa");
  },
  patch(row) {
    return tile(`patch/row${row}_sar`, "Input SAR", "", "ft-ref") + tile(`patch/row${row}_gt`, "Reference EO", "", "ft-ref") +
      tile(`patch/row${row}_p16_spa4`, "P16 SPA", "4 steps", "") + tile(`patch/row${row}_p16_lfa1`, "P16 LFA", "1 step", "") +
      tile(`patch/row${row}_p32_4`, "P16 → P32", "4 steps", "ft-dim") + tile(`patch/row${row}_p32_1`, "P16 → P32", "1 step", "ft-dim");
  },
};

export default function ({ arg }) {
  const [set, row, label] = arg.split("|");
  return `<div class="film-row film-${set}">${label ? `<span class="film-lab">${label}</span>` : ""}<div class="film-strip">${SETS[set](Number(row))}</div></div>`;
}
