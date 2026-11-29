#!/usr/bin/env python3
"""Prepare the 'A · Pixel Planet' logo files for the site.

Usage: python3 logo_assets.py <logo_export_dir> <site_assets_logo_dir>
(<logo_export_dir> is the unpacked "SPACE-SET logo" design export, with its assets/ folder.)

The export's SVGs are copied with a tight viewBox (the artwork itself is not changed), a favicon that
follows the browser's light/dark theme is assembled from the two favicon cuts, and PNG fallbacks are rendered.
"""
import io
import os
import re
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

src, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
os.makedirs(out, exist_ok=True)
A = os.path.join(src, "assets")
FILES = {  # name -> export file (from A-Light.dc.html and Main.dc.html, the two artboards of draft A)
    "lockup-light": "018ce155a8547124ccf43ce929d4c551.svg",
    "lockup-dark": "9abd779c6c42bb2a97e7c60921d4152b.svg",
    "lockup-tagline-light": "35a54c30638a72404b1eba54600516f3.svg",
    "lockup-tagline-dark": "8e35c0cc1689742a1d072f9579c90039.svg",
    "mark-light": "6fc9202fa07754e6818a4ea03199915b.svg",
    "mark-dark": "16d5186c77e156628e8d27308d9214ec.svg",
    "favicon-light": "b9709c61e32f8cf4149060ed176f6771.svg",
    "favicon-dark": "f93caa047508805565a93a117bfdfaa6.svg",
}
HEAD = re.compile(r'^<svg xmlns="http://www\.w3\.org/2000/svg" viewBox="0 0 ([\d.]+) ([\d.]+)" width="[\d.]+" height="[\d.]+">')


def read(name):
    s = open(os.path.join(A, FILES[name]), encoding="utf-8").read()
    m = HEAD.match(s)
    assert m, name
    assert "<script" not in s and "<foreignObject" not in s and "href=" not in s, name
    return s, float(m.group(1)), float(m.group(2)), m.end()


def render(page, svg_text, w, h, scale, bg=None):
    html = f'<html><body style="margin:0;background:{bg or "transparent"}">{svg_text}</body></html>'
    page.set_viewport_size({"width": int(w * scale) + 2, "height": int(h * scale) + 2})
    page.set_content(html.replace("<svg ", f'<svg style="display:block;width:{w * scale}px;height:{h * scale}px" ', 1))
    png = page.screenshot(omit_background=bg is None, clip={"x": 0, "y": 0, "width": int(w * scale), "height": int(h * scale)})
    return Image.open(io.BytesIO(png))


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--no-sandbox", "--force-color-profile=srgb"])
    ctx = b.new_context(java_script_enabled=False, device_scale_factor=1)
    page = ctx.new_page()
    boxes = {}
    for name in FILES:
        s, w, h, hend = read(name)
        im = render(page, s, w, h, 4).convert("RGBA")
        l, t, r, btm = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        boxes[name] = (l / 4, t / 4, r / 4, btm / 4, w, h)
    # one crop per family so light and dark stay interchangeable
    def union(*names):
        return (min(boxes[n][0] for n in names), min(boxes[n][1] for n in names), max(boxes[n][2] for n in names), max(boxes[n][3] for n in names))
    crops = {"lockup": union("lockup-light", "lockup-dark")}  # the square mark and the tagline lockup are not used on the site
    for fam, (l, t, r, btm) in crops.items():
        pad = 3
        vb = (round(l - pad, 2), round(t - pad, 2), round(r - l + 2 * pad, 2), round(btm - t + 2 * pad, 2))
        for tone in ("light", "dark"):
            s, w, h, hend = read(f"{fam}-{tone}")
            head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" width="{vb[2]}" height="{vb[3]}" role="img" aria-label="SPACE-SET">'
            open(os.path.join(out, f"space-set-{fam}-{tone}.svg"), "w", encoding="utf-8").write(head + s[hend:])
        print(fam, "viewBox", vb, "aspect", round(vb[2] / vb[3], 3))
    # favicon: both cuts in one file, switched by the browser theme
    sl, w, h, e1 = read("favicon-light")
    sd, _, _, e2 = read("favicon-dark")
    inner_l, inner_d = sl[e1:].rsplit("</svg>", 1)[0], sd[e2:].rsplit("</svg>", 1)[0]
    fav = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}">'
           '<style>.d{display:none}@media (prefers-color-scheme:dark){.l{display:none}.d{display:inline}}</style>'
           f'<g class="l">{inner_l}</g><g class="d">{inner_d}</g></svg>')
    open(os.path.join(out, "favicon.svg"), "w", encoding="utf-8").write(fav)
    # PNG fallbacks from the light cut
    render(page, sl, w, h, 32 / w).convert("RGBA").resize((32, 32), Image.LANCZOS).save(os.path.join(out, "favicon-32.png"), optimize=True)
    # touch icon: opaque white tile with the detailed mark
    sm, mw, mh, _ = read("mark-light")
    tile = Image.new("RGBA", (180, 180), (255, 255, 255, 255))
    mark = render(page, sm, mw, mh, 148 / mw).convert("RGBA").resize((148, 148), Image.LANCZOS)
    tile.alpha_composite(mark, (16, 16))
    tile.convert("RGB").save(os.path.join(out, "apple-touch-icon.png"), optimize=True)
    b.close()
for f in sorted(os.listdir(out)):
    print(f"{os.path.getsize(os.path.join(out, f)):>8}  {f}")
