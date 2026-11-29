#!/usr/bin/env python3
"""Convert extracted tiles to web images and synthesize the few illustrative inputs.

Usage: python3 -I process_assets.py <tiles_dir> <site_assets_img_dir>
"""
import json
import os
import sys

import numpy as np
from PIL import Image

tiles, out = sys.argv[1], sys.argv[2]
man = json.load(open(os.path.join(tiles, "manifest.json")))
Q = 90
sizes = {}


def trim_white(im, thr=243):
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    h, w, _ = a.shape
    white = (a.min(axis=2) >= thr)
    top = 0
    while top < h // 8 and white[top].mean() > 0.9:
        top += 1
    bot = h
    while bot > h - h // 8 and white[bot - 1].mean() > 0.9:
        bot -= 1
    left = 0
    while left < w // 8 and white[:, left].mean() > 0.9:
        left += 1
    right = w
    while right > w - w // 8 and white[:, right - 1].mean() > 0.9:
        right -= 1
    return im.crop((left, top, right, bot)), (left, top, w - right, h - bot)


def save(im, rel, q=Q, lossless=False):
    path = os.path.join(out, rel + ".webp")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=q, method=6, lossless=lossless)
    sizes[rel] = (im.size, os.path.getsize(path))


total = 0
for rel, meta in man.items():
    if rel.split("/")[-1].startswith("_"):
        continue
    im = Image.open(os.path.join(tiles, rel + ".png")).convert("RGB")
    group = rel.split("/")[0]
    if group == "unc":
        im, cut = trim_white(im)
        # equalize to a square so the four panels of a row line up
        s = min(im.size)
        im = im.crop(((im.size[0] - s) // 2, (im.size[1] - s) // 2, (im.size[0] - s) // 2 + s, (im.size[1] - s) // 2 + s))
    if group == "teaser" and rel.endswith("_shot"):
        continue  # superseded by crops from the full-resolution frames
    if group == "teaser":
        im = im.resize((232, 232), Image.LANCZOS)
    if group == "diagram":
        s = min(im.size)
        im = im.crop(((im.size[0] - s) // 2, (im.size[1] - s) // 2, (im.size[0] - s) // 2 + s, (im.size[1] - s) // 2 + s)).resize((256, 256), Image.LANCZOS)
    save(im, rel)

# ---------------------------------------------------------------- illustrative inputs for the diagrams
# These follow the paper's own equations; they are not model outputs.
rng = np.random.default_rng(7)
gt = np.asarray(Image.open(os.path.join(tiles, "stages/row1_gt.png")).convert("RGB")).astype(np.float32) / 127.5 - 1.0
eps = rng.standard_normal(gt.shape).astype(np.float32)


def to_img(x):
    return Image.fromarray(np.clip((x + 1.0) * 127.5, 0, 255).astype(np.uint8))


for t in (0.0, 0.5):
    xt = (1 - t) * eps + t * gt  # Eq. (2): x_t = (1 - t) eps + t x
    save(to_img(xt), "synth/eo_t%02d" % int(round(t * 100)), q=82)

sar = np.asarray(Image.open(os.path.join(tiles, "stages/row1_sar.png")).convert("RGB")).astype(np.float32) / 255.0
L, kappa = 8, 0.5
G = rng.gamma(shape=L, scale=1.0 / L, size=sar.shape[:2]).astype(np.float32)[..., None]  # shared across channels
aug = np.clip(sar + kappa * sar * (G - 1.0), 0, 1)  # Eq. (S: Gamma speckle), mapped back to [0, 1]
save(Image.fromarray((aug * 255).astype(np.uint8)), "synth/sar_speckle", q=88)

tot = sum(v[1] for v in sizes.values())
print(len(sizes), "images", round(tot / 1024), "KB total")
by = {}
for k, v in sizes.items():
    g = k.split("/")[0]
    by.setdefault(g, [0, 0])
    by[g][0] += 1
    by[g][1] += v[1]
for g, (n, b) in sorted(by.items()):
    print("  %-8s %3d files %6d KB" % (g, n, b // 1024))
json.dump({k: {"w": v[0][0], "h": v[0][1], "bytes": v[1]} for k, v in sizes.items()}, open(os.path.join(out, "_sizes.json"), "w"))
