import { Dia } from "../../build/dia.mjs";

// Latent-space SET model vs SPACE-SET (paper Fig. 2a), with the single-pass latency of each part.
export default function () {
  const d = new Dia({
    W: 1160, H: 300, id: "dia-cmp", cls: "dia-cmp",
    label: "Two generators side by side. The latent model sends SAR and noisy EO through VAE encoders, a DiT and a VAE decoder. SPACE-SET keeps the DiT and replaces the VAE parts with pixel adapters and a pixel decoder.",
  });
  const sar = `<img src="assets/img/diagram/sar_thumb.webp" alt="" loading="lazy">`;
  const eo = `<img src="assets/img/diagram/eo_thumb.webp" alt="" loading="lazy">`;
  const noisy = `<img class="noisy" src="assets/img/diagram/eo_thumb.webp" alt="" loading="lazy"><span class="grain"></span>`;

  // ---- latent lane ----
  d.node("pl", 0, 0, 566, 252, "", { cls: "pn pn-latent", back: true });
  d.text(18, 12, "Latent-space SET model", { cls: "pn-title", w: 300, fs: 15 });
  d.node("l-sar", 22, 52, 62, 62, sar, { cls: "th" });
  d.text(53, 117, "SAR", { anchor: "c", w: 90, cls: "th-cap" });
  d.node("l-eo", 22, 152, 62, 62, noisy, { cls: "th" });
  d.text(53, 217, "Noisy EO", { anchor: "c", w: 90, cls: "th-cap" });
  d.node("l-e1", 124, 46, 104, 74, `<b>VAE</b><span>encoder</span>`, { cls: "mod trap enc k-venc", attrs: `data-part="sar_vae"` });
  d.node("l-e2", 124, 146, 104, 74, `<b>VAE</b><span>encoder</span>`, { cls: "mod trap enc k-train" });
  d.node("l-dit", 268, 60, 62, 146, `<b>DiT</b>`, { cls: "mod k-dit", attrs: `data-part="dit_l"` });
  d.node("l-dec", 366, 86, 104, 94, `<b>VAE</b><span>decoder</span>`, { cls: "mod trap dec k-vdec", attrs: `data-part="eo_vae"` });
  d.node("l-out", 492, 102, 62, 62, eo, { cls: "th" });
  d.text(523, 167, "Generated EO", { anchor: "c", w: 110, cls: "th-cap" });
  d.link("l-sar", "r", "l-e1", "l", { cls: "w-ink" });
  d.link("l-eo", "r", "l-e2", "l", { cls: "w-ink" });
  d.link("l-e1", "r", "l-dit", "l", { cls: "w-ink", offB: -38, via: 248 });
  d.link("l-e2", "r", "l-dit", "l", { cls: "w-ink", offB: 38, via: 248 });
  d.link("l-dit", "r", "l-dec", "l", { cls: "w-ink" });
  d.link("l-dec", "r", "l-out", "l", { cls: "w-ink" });
  d.text(176, 124, `<span class="ms k-venc" data-ms="sar_vae">48.2 ms</span>`, { anchor: "c", w: 120, cls: "ms-wrap" });
  d.text(176, 224, `<span class="ms k-none">training only</span>`, { anchor: "c", w: 130, cls: "ms-wrap" });
  d.text(299, 210, `<span class="ms k-dit" data-ms="dit_l">37.7 ms</span>`, { anchor: "c", w: 120, cls: "ms-wrap" });
  d.text(418, 184, `<span class="ms k-vdec" data-ms="eo_vae">73.4 ms</span>`, { anchor: "c", w: 120, cls: "ms-wrap" });

  // ---- pixel lane ----
  const X = 594;
  d.node("pr", X, 0, 566, 252, "", { cls: "pn pn-pixel", back: true });
  d.text(X + 18, 12, "SPACE-SET", { cls: "pn-title", w: 300, fs: 15 });
  d.node("r-sar", X + 22, 52, 62, 62, sar, { cls: "th" });
  d.text(X + 53, 117, "SAR", { anchor: "c", w: 90, cls: "th-cap" });
  d.node("r-eo", X + 22, 152, 62, 62, noisy, { cls: "th" });
  d.text(X + 53, 217, "Noisy EO", { anchor: "c", w: 90, cls: "th-cap" });
  d.node("r-a1", X + 124, 50, 104, 66, `<b>Pixel</b><span>adapter</span>`, { cls: "mod k-pix", attrs: `data-part="pix"` });
  d.node("r-a2", X + 124, 150, 104, 66, `<b>Pixel</b><span>adapter</span>`, { cls: "mod k-pix", attrs: `data-part="pix"` });
  d.node("r-dit", X + 268, 60, 62, 146, `<b>DiT</b>`, { cls: "mod k-dit", attrs: `data-part="dit_r"` });
  d.node("r-dec", X + 366, 94, 104, 78, `<b>Pixel</b><span>decoder</span>`, { cls: "mod k-pix", attrs: `data-part="pix"` });
  d.node("r-out", X + 492, 102, 62, 62, eo, { cls: "th" });
  d.text(X + 523, 167, "Generated EO", { anchor: "c", w: 110, cls: "th-cap" });
  d.link("r-sar", "r", "r-a1", "l", { cls: "w-ink" });
  d.link("r-eo", "r", "r-a2", "l", { cls: "w-ink" });
  d.link("r-a1", "r", "r-dit", "l", { cls: "w-ink", offB: -38, via: X + 248 });
  d.link("r-a2", "r", "r-dit", "l", { cls: "w-ink", offB: 38, via: X + 248 });
  d.link("r-dit", "r", "r-dec", "l", { cls: "w-ink" });
  d.link("r-dec", "r", "r-out", "l", { cls: "w-ink" });
  d.text(X + 299, 210, `<span class="ms k-dit" data-ms="dit_r">38.6 ms</span>`, { anchor: "c", w: 120, cls: "ms-wrap" });
  d.text(X + 424, 230, `<span class="ms k-pix" data-ms="pix">adapters + decoder 11.9 ms</span>`, { anchor: "c", w: 210, cls: "ms-wrap" });

  // ---- reuse of the pretrained backbone ----
  d.wire([[299, 232], [299, 280], [X + 299, 280], [X + 299, 232]], { cls: "w-reuse dash", flow: true, rad: 10 });
  d.text(580, 262, "pretrained DiT weights carry over", { anchor: "c", w: 300, cls: "reuse-lab" });
  return d.render();
}
