#!/usr/bin/env python3
"""Cut every picture used on the asset slides into individually named tiles.

Usage: python3 -I extract_tiles.py <shapes_json> <media_dir> <out_dir>

For each slide the pictures are sorted into rows (by y) and columns (by x) and
named from an explicit per-slide table, so a mismatch in counts fails loudly.
"""
import json
import os
import sys
from PIL import Image

shapes_json, media_dir, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
D = json.load(open(shapes_json))


def load(media):
    im = Image.open(os.path.join(media_dir, media))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[3])
        im = bg
    else:
        im = im.convert("RGB")
    return im


def crop_pic(p):
    im = load(p["media"])
    W, H = im.size
    c = p.get("crop") or {}
    l = max(0.0, c.get("l", 0.0)) / 100.0
    t = max(0.0, c.get("t", 0.0)) / 100.0
    r = max(0.0, c.get("r", 0.0)) / 100.0
    b = max(0.0, c.get("b", 0.0)) / 100.0
    box = (round(W * l), round(H * t), round(W * (1 - r)), round(H * (1 - b)))
    return im.crop(box), box, (W, H)


def rows_of(slide, min_w=60, row_tol=30):
    pics = [i for i in D[slide] if i["kind"] == "pic" and i["w"] >= min_w and not i.get("svg")]
    pics.sort(key=lambda i: (i["y"], i["x"]))
    rows = []
    for p in pics:
        if rows and abs(p["y"] - rows[-1][0]["y"]) < row_tol:
            rows[-1].append(p)
        else:
            rows.append([p])
    for r in rows:
        r.sort(key=lambda i: i["x"])
    return rows


manifest = {}


def save(im, rel, meta=None):
    path = os.path.join(out_dir, rel + ".png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)
    manifest[rel] = {"size": im.size, **(meta or {})}


def third(media, k):
    im = load(media)
    W, H = im.size
    w = W // 3
    return im.crop((k * w, 0, (k + 1) * w, H))


def emit_rows(slide, table, prefix, square=None):
    rows = rows_of(slide)
    assert len(rows) == len(table), (slide, len(rows), len(table), [len(r) for r in rows])
    for r, names in zip(rows, table):
        assert len(r) == len(names), (slide, len(r), names, [p["media"] for p in r])
        for p, name in zip(r, names):
            if name is None:
                continue
            im, box, src = crop_pic(p)
            if square and abs(im.size[0] - im.size[1]) <= 3:
                s = min(im.size)
                im = im.crop((0, 0, s, s))
            save(im, prefix + name, {"media": p["media"], "box": box, "src": src})


# ---------------------------------------------------------------- slide 2: teaser
# full frames of the airport scene come from the SAR | GT | ours(2-step) triptych
save(third("image45.png", 0), "hero/airport_sar", {"media": "image45.png"})
save(third("image45.png", 1), "hero/airport_gt", {"media": "image45.png"})
save(third("image45.png", 2), "hero/airport_ours2", {"media": "image45.png"})
emit_rows("slide2.xml", [
    [None, "zoom_gt_shot", "zoom_sd21", "zoom_e3diff", "zoom_cbbdm"],
    [None, "zoom_sar_shot", "zoom_cdiffset", "zoom_reflowset", "zoom_ours2"],
], "teaser/")
# the same zoom window cut from the full-resolution SAR / GT frames
ours = [p for p in D["slide2.xml"] if p.get("media") == "image45.png"][0]
_, box, (W, H) = crop_pic(ours)
zx0, zy0, zx1, zy1 = box[0] - 2 * (W // 3), box[1], box[2] - 2 * (W // 3), box[3]
manifest["teaser/_zoom_box_512"] = {"box": [zx0, zy0, zx1, zy1]}
save(third("image45.png", 0).crop((zx0, zy0, zx1, zy1)), "teaser/zoom_sar")
save(third("image45.png", 1).crop((zx0, zy0, zx1, zy1)), "teaser/zoom_gt")

# ---------------------------------------------------------------- slide 4: main qualitative
rows = rows_of("slide4.xml")
# rows come out as: s2o row A (7 + the lower zoom tile in its own row), s2o row B, qxs A, qxs B
flat = [p for r in rows for p in r]


def find(media, pred=lambda p: True):
    out = [p for p in D["slide4.xml"] if p.get("media") == media and pred(p)]
    assert len(out) == 1, (media, len(out))
    return out[0]


def full(media):
    return load(media)


scenes4 = {
    "s2o_a": {"tri": "image55.png", "sd21": "image57.png", "e3diff": "image56.png",
              "cdiffset": "image54.png", "reflowset": "image53.png"},
    "s2o_b": {"tri": "image58.png", "sd21": "image61.png", "e3diff": "image62.png",
              "cdiffset": "image59.png", "reflowset": "image60.png"},
    "qxs_a": {"tri": "image65.png", "sd21": "image67.png", "e3diff": "image66.png",
              "cdiffset": "image63.png", "reflowset": "image64.png"},
    "qxs_b": {"tri": "image49.png", "sd21": "image51.png", "e3diff": "image52.png",
              "cdiffset": "image50.png", "reflowset": "image48.png"},
}
for sid, m in scenes4.items():
    save(third(m["tri"], 0), f"qual/{sid}/sar", {"media": m["tri"]})
    save(third(m["tri"], 1), f"qual/{sid}/gt", {"media": m["tri"]})
    save(third(m["tri"], 2), f"qual/{sid}/ours2", {"media": m["tri"]})
    for k in ("sd21", "e3diff", "cdiffset", "reflowset"):
        save(full(m[k]), f"qual/{sid}/{k}", {"media": m[k]})
# zoom windows the authors chose for the two SAR2Opt rows (from the SPACE-SET tile crop)
for sid, tri in (("s2o_a", "image55.png"), ("s2o_b", "image58.png")):
    p = find(tri, lambda p: p["w"] > 150 and (p.get("crop") or {}).get("l", 0) > 60)
    _, box, (W, H) = crop_pic(p)
    manifest[f"qual/{sid}/_zoom_box"] = {"box": [box[0] - 2 * (W // 3), box[1], box[2] - 2 * (W // 3), box[3]], "of": H}

# ---------------------------------------------------------------- slides 11-14: additional qualitative
GAN_ROW = ["sar", "cyclegan", "pix2pix", "pix2pixhd", "spade", "sd21", "stegogan"]
DIF_ROW = ["e3diff", "cbbdm", "cdiffset", "reflowset", "ours1", "ours2", "gt"]
for slide, sid in (("slide11.xml", "qxs_c"), ("slide12.xml", "qxs_d"), ("slide13.xml", "s2o_c"), ("slide14.xml", "s2o_d")):
    rows = rows_of(slide)
    assert [len(r) for r in rows] == [7, 7], (slide, [len(r) for r in rows])
    for r, names in zip(rows, (GAN_ROW, DIF_ROW)):
        for p, name in zip(r, names):
            src = load(p["media"])
            W, H = src.size
            if W == 3 * H:  # triptych: take the exact third the crop points at
                c = p.get("crop") or {}
                k = 0 if c.get("r", 0) > 60 else (2 if c.get("l", 0) > 60 else 1)
                im = third(p["media"], k)
            else:
                im = src
            save(im, f"qual/{sid}/{name}", {"media": p["media"]})

# ---------------------------------------------------------------- slide 15: P16 vs P32
rows = rows_of("slide15.xml")
names15 = ["sar", "gt", "p16_spa4", "p16_lfa1", "p32_4", "p32_1"]
assert [len(r) for r in rows] == [6, 6]
for ri, r in enumerate(rows):
    for p, name in zip(r, names15):
        c = p.get("crop") or {}
        k = 0 if c.get("r", 0) > 60 else (2 if c.get("l", 0) > 60 else 1)
        save(third(p["media"], k), f"patch/row{ri+1}_{name}", {"media": p["media"]})

# ---------------------------------------------------------------- slide 16: clean-image predictions over t
rows = rows_of("slide16.xml", min_w=100)
rows = [r for r in rows if len(r) == 8]
assert len(rows) == 2, [len(r) for r in rows_of("slide16.xml", min_w=100)]
names16 = ["sar", "t00", "t01", "t02", "t03", "t08", "t09", "gt"]
for ri, r in enumerate(rows):
    for p, name in zip(r, names16):
        im, _, _ = crop_pic(p)
        save(im, f"tsweep/row{ri+1}_{name}", {"media": p["media"]})

# ---------------------------------------------------------------- slide 18: EPT / SPA / LFA
rows = rows_of("slide18.xml")
names18 = ["sar", "gt", "ept4", "spa4", "lfa1", "lfa2"]
assert [len(r) for r in rows] == [6, 6]
for ri, r in enumerate(rows):
    for p, name in zip(r, names18):
        c = p.get("crop") or {}
        k = 0 if c.get("r", 0) > 60 else (2 if c.get("l", 0) > 60 else 1)
        save(third(p["media"], k), f"stages/row{ri+1}_{name}", {"media": p["media"]})

# ---------------------------------------------------------------- slide 20: smoothing vs metrics
rows = rows_of("slide20.xml")
names20 = ["sar", "gt", "cbbdm", "lfa1", "lfa2", "lfa2_smooth"]
assert [len(r) for r in rows] == [6, 6]
for ri, r in enumerate(rows):
    for p, name in zip(r, names20):
        im, _, _ = crop_pic(p)
        save(im, f"smooth/row{ri+1}_{name}", {"media": p["media"], "descr": p.get("descr")})

# ---------------------------------------------------------------- slide 10: uncertainty maps
pics10 = sorted([p for p in D["slide10.xml"] if p["kind"] == "pic"], key=lambda p: (p["y"], p["x"]))
boxes10 = [s for s in D["slide10.xml"] if s["kind"] == "sp" and s.get("geom") == "rect" and (s.get("ln") or {}).get("color") == "#FF0000"]
names10 = ["sar", "ref", "gen", "var"]
row_groups = []
for p in pics10:
    if row_groups and abs(p["y"] - row_groups[-1][0]["y"]) < 30:
        row_groups[-1].append(p)
    else:
        row_groups.append([p])
assert len(row_groups) == 4, len(row_groups)
unc_meta = {}
for ri, grp in enumerate(row_groups):
    grp.sort(key=lambda p: p["x"])
    panels = []  # (image, x, y, w, h) in slide px
    if len(grp) == 1:  # one strip holding four panels separated by white gutters
        import numpy as np
        p = grp[0]
        im, _, _ = crop_pic(p)
        W, H = im.size
        a = np.asarray(im).astype(int)
        white_col = (a.min(axis=2) >= 243).mean(axis=0) > 0.9
        white_row = (a.min(axis=2) >= 243).mean(axis=1) > 0.9
        runs, start = [], None
        for x in range(W):
            if not white_col[x] and start is None:
                start = x
            if (white_col[x] or x == W - 1) and start is not None:
                end = x if white_col[x] else x + 1
                if end - start > 40:
                    runs.append((start, end))
                start = None
        ys = [y for y in range(H) if not white_row[y]]
        assert len(runs) == 4, runs
        for (x0, x1) in runs:
            panels.append((im.crop((x0, ys[0], x1, ys[-1] + 1)), p["x"] + p["w"] * x0 / W, p["y"], p["w"] * (x1 - x0) / W, p["h"]))
    else:
        assert len(grp) == 4
        for p in grp:
            im, _, _ = crop_pic(p)
            panels.append((im, p["x"], p["y"], p["w"], p["h"]))
    for (im, x, y, w, h), name in zip(panels, names10):
        save(im, f"unc/row{ri+1}_{name}")
        # red boxes that fall on this panel, as fractions of the panel
        bx = []
        for b in boxes10:
            cx, cy = b["x"] + b["w"] / 2, b["y"] + b["h"] / 2
            if x <= cx <= x + w and y <= cy <= y + h:
                bx.append([round((b["x"] - x) / w, 4), round((b["y"] - y) / h, 4), round(b["w"] / w, 4), round(b["h"] / h, 4)])
        unc_meta[f"row{ri+1}_{name}"] = bx
manifest["unc/_boxes"] = unc_meta

# ---------------------------------------------------------------- diagram thumbnails (slide 1 / 3)
save(load("image2.png"), "diagram/sar_thumb", {"media": "image2.png"})
save(load("image1.png"), "diagram/eo_thumb", {"media": "image1.png"})

json.dump(manifest, open(os.path.join(out_dir, "manifest.json"), "w"), indent=1)
print(len([k for k in manifest if not k.split("/")[-1].startswith("_")]), "tiles")
for k, v in manifest.items():
    if k.split("/")[-1].startswith("_"):
        print(k, v)
