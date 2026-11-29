# SPACE-SET project page

Static project page for **SPACE-SET: Staged Pixel-Space Adaptation of Conditioning and EO Generation
for Low-Step SAR-to-EO Translation** (Hyunseo Lee, Jeonghyeok Do, Munchurl Kim, KAIST).

The page is one `index.html` (CSS, JavaScript, chart data and pre-rendered math inline) plus `assets/`.
It has no runtime dependencies and makes no third-party requests: the Archivo font files and the KaTeX
stylesheet are served from `assets/`.

## Deploy on GitHub Pages

1. Put the contents of this folder at the root of the `SPACE-SET_site` repository.
2. Repository settings, Pages: deploy from the default branch, folder `/ (root)`.
3. The page is then served at `https://eunoiahyunseo.github.io/SPACE-SET_site/`.

This build is set up for the repository `eunoiahyunseo/SPACE-SET_site`. When the repository moves to the
`KAIST-VICLab` organization, the address becomes `https://kaist-viclab.github.io/SPACE-SET_site/`: change
`url` in `source/site.config.json` to that address and rebuild, so that the canonical link and the
link-preview image point to the new place. Everything else on the page uses relative paths and keeps working.

`.nojekyll` is included, so GitHub serves the files as they are. To preview locally, open `index.html`
or run `python3 -m http.server` in this folder.

## Before you publish

| What | Where | Current state |
| --- | --- | --- |
| arXiv, code and Hugging Face links | `source/site.config.json`, `links.arxiv`, `links.code`, `links.huggingface` | empty, so the three buttons show "(soon)" and are disabled |
| Results on SAR-EO and SpaceNet6 | `source/data/datasets.json` | both marked `"soon": true`: the dataset tabs, an empty table and two scene slots are shown, no numbers (see "Datasets that are still training") |
| Paper link | `source/site.config.json`, `links.paper` | `static/SPACE-SET.pdf`, the PDF in this folder |
| Site URL for the canonical link and the link preview | `source/site.config.json`, `url` | `https://eunoiahyunseo.github.io/SPACE-SET_site/`; change it when the repository moves to another account |
| BibTeX | `source/src/sections/cite.html` | a minimal `@misc` entry with year 2026; replace it once the paper has a venue or an arXiv id |
| Venue | not shown anywhere | add it in `source/src/sections/hero.html` if you want it under the authors |
| Credits | `source/src/sections/credits.html` | ReFlowSET and C-DiffSET with their public links, then L2P, PixelDiT, REPA, DINOv3 and the two datasets; no funding acknowledgment, because the paper has none |

After editing, rebuild (next section). For a quick change without rebuilding you can also edit
`index.html` directly: the link buttons sit near the top of `<main>`, and a disabled one looks like
`<a class="btn ghost" role="link" aria-disabled="true" data-link-pending="arxiv">`. Replace the three
attributes after `class` with `href="https://..."` and delete the `<span class="soon">` inside it.

## What is shown by default

The page leads with the main paper: overview, method, Table 1 with the qualitative comparison, and the
ablation tables 2 to 4. Everything from the supplementary material is still on the page but closed:

- **Supplementary** holds eleven drawers (`<details class="sx" id="sx-...">` in
  `source/src/sections/supplementary.html`). Each shows a title, one line and what is inside. To have one
  open on load, add the `open` attribute to its `<details>`.
- Three supplementary ablation tables are tabs marked "Supp." in **Ablations**, and the four supplementary
  scenes follow a "Supp." mark in the scene viewer.
- In **Architecture** the overall diagram is open; the block diagrams and the paper's own figures are drawers.
- Long captions are cut to one line. The rest sits behind "Details" (`<details class="fold">`): measurement
  setups, how to read a chart, and which thumbnails are illustrations.

A link to a drawer, or to anything inside one, opens it: `index.html#sx-cpd`, `index.html#ch-gate`.

## Datasets that are still training

`source/data/datasets.json` lists the datasets of the results table. An entry with `"soon": true` gets a tab
with a "soon" mark, a table with the two SPACE-SET rows and empty cells, and a slot in the scene viewer.
To publish numbers for one of them:

1. Remove `"soon": true` from its entry. Change `label` there if the dataset should be named differently.
2. Under `results`, add one object per method, keyed by the method keys of `source/data/tables.json`
   (`ours1`, `ours2`, `reflowset`, `cdiffset`, ...):

   ```json
   "results": { "sareo": { "ours2": { "fid": 0, "dists": 0, "lpips": 0, "ssim": 0, "psnr": 0 } } }
   ```

   The zeros stand for your numbers. Methods without an entry for that dataset are left out of its table.
3. Rebuild. The efficiency columns are the same for every dataset, as in the paper's table.

Scenes for the viewer are listed in `SC` in `source/src/js/06-components.js`, with their images under
`assets/img/qual/<scene id>/`.

## Rebuild

Requires Node.js 18 or newer.

```bash
cd source
npm install        # installs KaTeX, the only dependency
npm run build      # writes ../index.html
```

Optional:

- `npm run katex-css` regenerates `assets/katex.css` (KaTeX 0.16.11 with its woff2 fonts embedded).
- `npm run og` re-renders the link-preview image `assets/og.jpg` from `source/build/og.html`
  (needs Python with Playwright, Pillow and Chrome).

## Layout of `source/`

```
site.config.json     title, site URL and the link targets (paper, arXiv, code, Hugging Face)
build/build.mjs      assembles the page: includes, diagrams, KaTeX, inline CSS/JS/data
build/dia.mjs        small layout helper for the diagrams (HTML nodes over SVG wires)
src/page.html        document head and the order of the sections
src/sections/*.html  one file per section; math is written as \( ... \) and \[ ... \]
src/diagrams/*.mjs   diagrams generated at build time
                     pipeline.mjs         the generator at each of the nine training stops
                     roll.mjs             the training schedule grid with the FID curve
                     lfa.mjs              teacher and student trajectories of LFA
                     latent_vs_pixel.mjs  latent model against SPACE-SET
                     arch_overall.mjs     the converted generator, (a) of the architecture figures
                     arch_blocks.mjs      dual-stream, shared and PiT blocks, (b) to (d)
                     film.mjs             image strips
src/css/*.css        styles, concatenated in file-name order
src/js/*.js          behaviour, concatenated in file-name order (04-chart.js is the chart renderer)
data/charts.json     data series behind every chart
data/tables.json     Table 1, the ablations, latency and schedule tables
data/datasets.json   datasets of the results table, including the ones still training
tools/*.py           the one-off scripts that produced assets/ and data/ (see below)
```

## Where each asset slide went

All 22 slides of `project_asset.pptx` are used. Images were cut into single tiles and stored as WebP;
charts are redrawn from their data instead of being embedded as pictures.

| Slide | On the page |
| --- | --- |
| 1 main figure | Method: the animated generator diagram and the training schedule; the static figure sits behind "Show the static pipeline figure from the paper" |
| 2 teaser | Hero: SAR / output divider; the strip of zoomed crops below it |
| 3 latent vs. pixel, quality vs. latency | Overview: the two-generator diagram; Results: the FID / DISTS scatter; Overview: the latency replay |
| 4, 11 to 14 qualitative comparisons | Results: the scene-by-scene comparison viewer. The four scenes of the main figure come first; the four scenes of the supplementary figures follow a "Supp." mark |
| 5 latency breakdown | Overview: stacked latency bars with the 512 / 256 switch |
| 6, 7 CPD analysis | Supplementary, "What Context-Preserving Distillation preserves": token MSE, patch CKA, response cosine and probe charts |
| 8, 9 training loss, test metrics | Supplementary, "Training dynamics over 130k updates"; Method: the FID curve inside the schedule |
| 10 uncertainty maps | Supplementary, "Uncertainty maps from PUFM": the variance viewer with overlay slider |
| 15 patch size | Supplementary, "Larger patches are faster and coarser": P16 / P32 strip and table |
| 16 timestep analysis | Supplementary, "Why appearance losses wait until t ≥ 0.3": predictions over flow time, gradient norm, conflict and weight charts |
| 17 inference steps | Supplementary, "Sampling SPA with fewer steps": the step sweep chart |
| 18 EPT / SPA / LFA outputs | Supplementary, "One scene through EPT, SPA and LFA", including the failure case |
| 19 SAR gate | Supplementary, "The decoder leans on raw SAR pixels early in the flow": learned gate chart |
| 20 smoothing | Supplementary, "PSNR and SSIM reward blur": the smoothing demonstration |
| 21, 22 architecture | Architecture: the overall generator redrawn as a live diagram (forward-pass trace, switch between symbolic and numeric tensor shapes). The three block diagrams and the original figures sit in two drawers below it |

## Logo

`assets/logo/` holds the "A · Pixel Planet" logo from the design export: the lockup for light and dark
backgrounds, a favicon that follows the browser's light or dark theme, a 32 px PNG fallback and a touch icon.
`source/tools/logo_assets.py` produced them from the export's SVG files; it only tightens the viewBox and
combines the two favicon cuts, the artwork itself is unchanged. The lockup is used in the navigation bar,
as the page title, in the footer and on the link-preview image.

To regenerate them after a change to the logo, unzip the design export and run
`python3 source/tools/logo_assets.py <export folder> assets/logo` (needs Python with Playwright, Pillow and
Chrome). The script expects the file names of that export; edit the `FILES` table at its top if a new
export uses different ones.

## How the numbers got here

- Tables are transcribed from the LaTeX source (`tools/build_tables.py`). The script recomputes the
  speedups and the best / second-best marks from the transcribed values and prints the checks.
- Chart data is recovered from the vector charts stored in the PPTX (`tools/mpl_svg.py`,
  `tools/build_chart_data.py`): tick labels give the axis mapping, and the path coordinates are mapped
  back to data values. End points agree with the values printed in the paper's figures.
- Three thumbnails in the diagrams are illustrations made by `tools/process_assets.py` from the paper's
  equations, not model outputs: pure noise, the noisy EO state at t = 0.5, and the SAR input with Gamma
  speckle. The page says so under "Details" below the training schedule.
- Derived values are labelled where they appear, for example the 4.4 ms adapter and decoder share at
  256 x 256, which is the printed total minus the printed DiT time.
- The architecture diagrams repeat the layer names and sizes printed in the two supplementary figures.
  The numeric tensor shapes (256 or 1024 tokens per stream) follow from N = (H/16)(W/16).
- The "Noisy EO" thumbnail in the architecture diagram is the reference EO tile of one QXS-SAROPT scene
  with a grain overlay drawn in CSS. It is an illustration, not a sampled state, and the "Details" note
  under the diagram says so. The other three thumbnails there are the scene's SAR input, two-step output and
  predicted variance from the uncertainty figure.

## Third-party material

- Archivo (Omnibus-Type), SIL Open Font License 1.1, `assets/fonts/OFL.txt`.
- KaTeX 0.16.11, MIT License. Math is rendered at build time; only its stylesheet and fonts ship.
