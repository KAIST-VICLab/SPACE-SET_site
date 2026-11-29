#!/usr/bin/env python3
"""Turn the matplotlib SVG charts stored in the PPTX into one compact JSON of data series.

Usage: python3 -I build_chart_data.py <media_dir> <out_json>
"""
import json
import math
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mpl_svg  # noqa: E402
from defusedxml import ElementTree as ET  # noqa: E402

media, out_json = sys.argv[1], sys.argv[2]
NS = mpl_svg.NS
XL = mpl_svg.XL


def R(v, nd=4):
    if v is None:
        return None
    if v == 0:
        return 0
    mag = math.floor(math.log10(abs(v)))
    return round(v, max(0, nd - 1 - mag))


def series(ax, color=None, min_pts=3, dash=None, width=None):
    out = []
    for ln in ax["lines"] + ax["collections"]:
        for s in ln.get("paths", []):
            st = s["style"]
            if len(s["px"]) < min_pts or st.get("fill", "none") != "none":
                continue
            if color and st.get("stroke", "").upper() != color.upper():
                continue
            if width is not None and abs(float(st.get("stroke-width", 0)) - width) > 1e-6:
                continue
            if dash is not None and bool(st.get("stroke-dasharray")) != dash:
                continue
            out.append((ln["id"], s))
    return out


def xy(s, nd=4):
    return [[R(a, nd), R(b, nd)] for a, b in s["data"]]


OUT = {}

# ------------------------------------------------------------------ SAR gate g(t)
d = mpl_svg.read_svg(os.path.join(media, "image171.svg"))
ax = d["axes"][0]
OUT["gate"] = {
    "x": [0, 0.25, 0.5, 0.75],
    "series": [
        {"key": "80k", "label": "80k · end of SPA Stage I", "y": [R(p[1]) for p in series(ax, "#00716F")[0][1]["data"]]},
        {"key": "100k", "label": "100k · end of SPA Stage II", "y": [R(p[1]) for p in series(ax, "#AD532B")[0][1]["data"]]},
        {"key": "120k", "label": "120k · end of SPA Stage III", "y": [R(p[1]) for p in series(ax, "#554596")[0][1]["data"]]},
    ],
}

# ------------------------------------------------------------------ gradient norms / negative cosine over t
d = mpl_svg.read_svg(os.path.join(media, "image157.svg"))
ax = d["axes"][0]
ts = [round(i / 10, 1) for i in range(11)]
OUT["gradnorm"] = {
    "x": ts,
    "series": [
        {"key": "fm", "label": "Flow matching", "y": [R(p[1]) for p in series(ax, "#2C455D")[0][1]["data"]]},
        {"key": "perc", "label": "Perceptual", "y": [R(p[1]) for p in series(ax, "#00796D")[0][1]["data"]]},
        {"key": "gan", "label": "Adversarial (generator)", "y": [R(p[1]) for p in series(ax, "#B35427")[0][1]["data"]]},
    ],
    "notes": d["figure_texts"],
}
d = mpl_svg.read_svg(os.path.join(media, "image159.svg"))
ax = d["axes"][0]
OUT["negcos"] = {
    "x": ts,
    "series": [
        {"key": "perc", "label": "FM vs perceptual", "y": [R(p[1], 3) for p in series(ax, "#00796D")[0][1]["data"]]},
        {"key": "gan", "label": "FM vs adversarial", "y": [R(p[1], 3) for p in series(ax, "#B35427")[0][1]["data"]]},
    ],
    "notes": d["figure_texts"],
}


# ------------------------------------------------------------------ alignment to the EPT teacher (token MSE, patch CKA)
def bands(svg_path, axes_index, sx, sy):
    """FillBetween polygons of one axes -> list of (fill, lower[], upper[]) in data coords."""
    root = ET.parse(svg_path).getroot()
    axes = [g for g in root.iter(NS + "g") if g.attrib.get("id", "").startswith("axes_")]
    res = []
    for g in axes[axes_index]:
        if not g.attrib.get("id", "").startswith("FillBetween"):
            continue
        p = g.find(".//" + NS + "path")
        u = g.find(".//" + NS + "use")
        pts, _ = mpl_svg.path_points(p.attrib["d"])
        ox, oy = float(u.attrib.get("x", 0)), float(u.attrib.get("y", 0))
        pts = [(x + ox, y + oy) for x, y in pts]
        # drop the closing duplicate, then split by x direction
        if pts[0] == pts[-1]:
            pts = pts[:-1]
        half = len(pts) // 2
        a, b = pts[:half], pts[half:][::-1]
        da = [(sx(x), sy(y)) for x, y in a]
        db = [(sx(x), sy(y)) for x, y in b]
        lo = [min(p_[1], q_[1]) for p_, q_ in zip(da, db)]
        hi = [max(p_[1], q_[1]) for p_, q_ in zip(da, db)]
        res.append({"fill": u.attrib.get("fill"), "x": [R(p_[0], 4) for p_ in da], "lo": [R(v) for v in lo], "hi": [R(v) for v in hi]})
    return res


svgp = os.path.join(media, "image71.svg")
d = mpl_svg.read_svg(svgp)
align = {}
for i, name in enumerate(("mse", "cka")):
    ax = d["axes"][i]
    sx = mpl_svg.Scale([(p, v, r) for p, v, r in ax["xticks"]])
    sy = mpl_svg.Scale(sorted([(p, v, r) for p, v, r in ax["yticks"]]))
    ck = {c["id"]: c for c in ax["collections"]}
    spa = [c for k, c in ck.items() if "spa-checkpoints" in k][0]
    ctl = [c for k, c in ck.items() if "control-checkpoints" in k][0]
    init_ci = [c for k, c in ck.items() if k.startswith("LineCollection")][0]["paths"][0]["data"]
    init_pts = [ln for ln in ax["lines"] if ln.get("markers") and len(ln["markers"]) == 1]
    init_mean = init_pts[-1]["markers"][0][1]
    bd = bands(svgp, i, sx, sy)
    align[name] = {
        "x": [70, 80, 90, 100, 110, 120],
        "init": {"x": 60, "y": R(init_mean), "lo": R(min(p[1] for p in init_ci)), "hi": R(max(p[1] for p in init_ci))},
        "spa": {"y": [R(p[1]) for p in spa["markers"]], "lo": [b for b in bd if b["fill"].upper() == "#09796F"][0]["lo"], "hi": [b for b in bd if b["fill"].upper() == "#09796F"][0]["hi"]},
        "baseline": {"y": [R(p[1]) for p in ctl["markers"]], "lo": [b for b in bd if b["fill"].upper() == "#AD542C"][0]["lo"], "hi": [b for b in bd if b["fill"].upper() == "#AD542C"][0]["hi"]},
        "labels": [t["text"] for t in ax["texts"]],
    }
align["notes"] = d["figure_texts"]
OUT["align"] = align

# ------------------------------------------------------------------ response cosine to noisy-EO changes
d = mpl_svg.read_svg(os.path.join(media, "image73.svg"))
ax = d["axes"][0]
pts = [ln["markers"][0] for ln in ax["lines"] if ln.get("markers") and len(ln["markers"]) == 1]
# first 16 are CI caps (lo, hi per group), last 8 are the means: SPA x4 then baseline x4
caps, means = pts[:16], pts[16:]
resp = {"x": [0, 0.25, 0.5, 0.75], "spa": {"y": [], "lo": [], "hi": []}, "baseline": {"y": [], "lo": [], "hi": []}}
for k in range(4):
    resp["spa"]["lo"].append(R(caps[2 * k][1]))
    resp["spa"]["hi"].append(R(caps[2 * k + 1][1]))
    resp["baseline"]["lo"].append(R(caps[8 + 2 * k][1]))
    resp["baseline"]["hi"].append(R(caps[8 + 2 * k + 1][1]))
    resp["spa"]["y"].append(R(means[k][1]))
    resp["baseline"]["y"].append(R(means[4 + k][1]))
resp["labels"] = [t["text"] for t in ax["texts"]]
resp["notes"] = d["figure_texts"]
OUT["response"] = resp

# ------------------------------------------------------------------ linear-probe gains
d = mpl_svg.read_svg(os.path.join(media, "image75.svg"))
ax = d["axes"][0]
pts = [ln["markers"][0] for ln in ax["lines"] if ln.get("markers") and len(ln["markers"]) == 1]
caps, means = pts[:8], pts[8:]
rows = []
names = [("Edge density", "vs. 120k Baseline"), ("Edge density", "vs. 60k EPT"), ("Relative luminance", "vs. 120k Baseline"), ("Relative luminance", "vs. 60k EPT")]
for k, (attr, ref) in enumerate(names):
    rows.append({"attr": attr, "ref": ref, "gain": R(means[k][0], 3), "lo": R(caps[2 * k][0], 3), "hi": R(caps[2 * k + 1][0], 3)})
OUT["probe"] = {"rows": rows, "labels": [t["text"] for t in ax["texts"]], "notes": d["figure_texts"]}

# ------------------------------------------------------------------ inference-step sweep of SPA
d = mpl_svg.read_svg(os.path.join(media, "image161.svg"))
sweep = {"x": list(range(1, 11)), "metrics": {}, "note": d["figure_texts"][0]}
for ax, key in zip(d["axes"][:5], ("fid", "dists", "lpips", "ssim", "psnr")):
    ln = [l for l in ax["lines"] if l.get("markers") and len(l["markers"]) == 10][0]
    sweep["metrics"][key] = [R(p[1], 5) for p in ln["markers"]]
ln = [l for l in d["axes"][5]["lines"] if l.get("markers") and len(l["markers"]) == 10][0]
sweep["time_ms"] = [R(p[1], 4) for p in ln["markers"]]
OUT["sweep"] = sweep


# ------------------------------------------------------------------ charts whose tick labels are outlined glyphs: ticks given by hand
def scale_from(px, vals, log=False):
    s = mpl_svg.Scale(sorted(zip(px, vals, [""] * len(px))))
    s.log = log
    return s


def raw_axes(svg_path):
    root = ET.parse(svg_path).getroot()
    res = []
    for g in root.iter(NS + "g"):
        if not g.attrib.get("id", "").startswith("axes_"):
            continue
        lines = []
        for c in g:
            if not c.attrib.get("id", "").startswith("line2d"):
                continue
            p = c.find(NS + "path")
            if p is None:
                continue
            pts, _ = mpl_svg.path_points(p.attrib["d"])
            lines.append({"px": pts, "stroke": p.attrib.get("stroke", "").upper(), "w": float(p.attrib.get("stroke-width", 0)),
                          "dash": p.attrib.get("stroke-dasharray"), "op": p.attrib.get("stroke-opacity") or p.attrib.get("opacity")})
        res.append(lines)
    return res


def decimate(pts, step):
    if step <= 1 or len(pts) <= 2:
        return pts
    out = pts[::step]
    if out[-1] != pts[-1]:
        out.append(pts[-1])
    return out


COL = {"#3565A8": "ept", "#007C70": "spa", "#B45223": "lfa1", "#7951A8": "lfa2"}

# training loss
axes = raw_axes(os.path.join(media, "image77.svg"))
sx = scale_from([49.38, 109.99, 170.6, 231.21, 291.82, 312.02], [0, 30, 60, 90, 120, 130])
sy = scale_from([147.75, 127.11, 106.47, 91.26, 70.62, 49.98], [0.15, 0.3, 0.6, 1, 2, 4], log=True)
full = {"raw": {}, "med": {}}
for ln in axes[0]:
    if ln["stroke"] not in COL or len(ln["px"]) < 5:
        continue
    key = COL[ln["stroke"]]
    data = [[R(sx(x), 5), R(sy(y), 4)] for x, y in ln["px"]]
    if ln["w"] < 1:
        full["raw"][key] = decimate(data, 4 if len(data) > 1500 else 2)
    else:
        full["med"][key] = data
sx2 = scale_from([382.85, 406.7, 430.56, 454.41, 478.26, 502.12], [120, 122, 124, 126, 128, 130])
sy2 = scale_from([145.32, 120.5, 95.69, 70.87, 46.05], [4.0, 4.2, 4.4, 4.6, 4.8])
det = {"raw": {}, "med": {}}
for ln in axes[1]:
    if ln["stroke"] not in COL or len(ln["px"]) < 5:
        continue
    key = COL[ln["stroke"]]
    data = [[R(sx2(x), 6), R(sy2(y), 4)] for x, y in ln["px"]]
    if ln["w"] < 1:
        det["raw"][key] = decimate(data, 2)
    else:
        det["med"][key] = decimate(data, 2)
OUT["trainloss"] = {"full": full, "detail": det}

# test-set metrics during training
axes = raw_axes(os.path.join(media, "image79.svg"))
panels = [
    ("psnr", [93.72, 74.54, 55.35], [16, 17, 18], False),
    ("ssim", [105.85, 82.75, 59.65], [0.35, 0.40, 0.45], False),
    ("lpips", [184.66, 162.51, 140.35], [0.50, 0.55, 0.60], False),
    ("dists", [189.72, 174.92, 160.12, 145.31], [0.20, 0.25, 0.30, 0.35], False),
    ("fid", [270.8, 260.19, 245.8, 231.4], [15, 25, 50, 100], True),
    ("scc", [263.43, 246.91, 230.39], [2, 4, 6], False),
]
xt_left = [48.39, 83.18, 117.97, 152.76, 187.54, 218.47, 249.39]
xt_right = [303.5, 338.29, 373.08, 407.87, 442.66, 473.58, 504.5]
xv = [0, 30, 60, 90, 120, 125, 130]
test = {}
for i, (key, ypx, yv, log) in enumerate(panels):
    sx = scale_from(xt_left if i % 2 == 0 else xt_right, xv)
    sy = scale_from(ypx, yv, log=log)
    ser = {}
    for ln in axes[i]:
        if ln["stroke"] not in COL or len(ln["px"]) < 5:
            continue
        ser[COL[ln["stroke"]]] = [[R(sx(x), 5), R(sy(y), 5)] for x, y in ln["px"]]
    test[key] = ser
OUT["testmetrics"] = test

json.dump(OUT, open(out_json, "w"), separators=(",", ":"))
print("wrote", out_json, os.path.getsize(out_json), "bytes")

# ------------------------------------------------------------------ sanity checks against numbers printed in the paper
print("gate", OUT["gate"]["series"])
print("align mse", OUT["align"]["mse"]["init"], OUT["align"]["mse"]["spa"]["y"], OUT["align"]["mse"]["baseline"]["y"], OUT["align"]["mse"]["labels"])
print("align mse bands spa lo/hi", OUT["align"]["mse"]["spa"]["lo"], OUT["align"]["mse"]["spa"]["hi"])
print("align cka", OUT["align"]["cka"]["init"], OUT["align"]["cka"]["spa"]["y"], OUT["align"]["cka"]["baseline"]["y"], OUT["align"]["cka"]["labels"])
print("response", OUT["response"])
print("probe", OUT["probe"]["rows"])
print("sweep", OUT["sweep"]["metrics"]["fid"], OUT["sweep"]["time_ms"])
for k, v in OUT["testmetrics"].items():
    print("test", k, {s: (len(p), p[0], p[-1]) for s, p in v.items()})
for part in ("full", "detail"):
    for kind in ("raw", "med"):
        print("loss", part, kind, {s: (len(p), p[0], p[-1]) for s, p in OUT["trainloss"][part][kind].items()})
