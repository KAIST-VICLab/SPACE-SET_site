#!/usr/bin/env python3
"""Recover data series from matplotlib-generated SVG charts.

Usage: python3 -I mpl_svg.py <svg> [--dump]

Every axes group is read for: its frame, tick positions + labels on both axes,
line2d paths (with stroke style and marker positions), collections and texts.
Pixel coordinates are mapped to data coordinates by interpolating between ticks
(in log space when the tick labels are geometric), so linear, log and
piecewise-linear axes are all handled the same way.
"""
import json
import math
import re
import sys
from defusedxml import ElementTree as ET

NS = "{http://www.w3.org/2000/svg}"
XL = "{http://www.w3.org/1999/xlink}"
SUP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻", "0123456789-")


def text_content(el):
    """Concatenate text of a <text> element or a group holding <text>/<tspan>s."""
    parts = []
    for t in el.iter():
        if t.tag in (NS + "text", NS + "tspan") and t.text and t.text.strip():
            parts.append((t.text, t.attrib))
    return parts


def label_string(el):
    return "".join(p[0] for p in text_content(el)).replace("−", "-").strip()


def parse_number(el):
    """Tick label -> float; understands 10^k written with a raised tspan."""
    parts = text_content(el)
    s = "".join(p[0] for p in parts).replace("−", "-").replace(",", "").strip()
    if not s:
        return None
    m = re.fullmatch(r"10([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)", s)
    if m:
        return 10.0 ** float(m.group(1).translate(SUP))
    # "10" followed by a smaller raised exponent (possibly one tspan per character)
    if len(parts) >= 2:
        try:
            sizes = [float(p[1].get("font-size", "0") or 0) for p in parts]
            big = max(sizes)
            base = "".join(p[0] for p, sz in zip(parts, sizes) if sz == big).strip()
            exp = "".join(p[0] for p, sz in zip(parts, sizes) if sz < big).replace("−", "-").strip()
            if base == "10" and exp:
                return 10.0 ** float(exp)
        except ValueError:
            pass
    s2 = s.rstrip("%k")
    try:
        v = float(s2)
    except ValueError:
        return None
    return v


def path_points(d):
    nums = re.findall(r"[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?", d)
    cmds = re.findall(r"[A-Za-z]", d)
    pts = [(float(nums[i]), float(nums[i + 1])) for i in range(0, len(nums) - 1, 2)]
    return pts, "".join(cmds)


def ticks(axis_g, which):
    out = []
    for tg in axis_g:
        gid = tg.attrib.get("id", "")
        if not gid.startswith(("xtick", "ytick")):
            continue
        pos = None
        for u in tg.iter(NS + "use"):
            pos = float(u.attrib["x"]) if which == "x" else float(u.attrib["y"])
            break
        if pos is None:
            # grid line path fallback
            for p in tg.iter(NS + "path"):
                pts, _ = path_points(p.attrib.get("d", ""))
                if pts:
                    pos = pts[0][0] if which == "x" else pts[0][1]
                    break
        val, raw = None, None
        for tx in tg:
            if tx.attrib.get("id", "").startswith("text"):
                val = parse_number(tx)
                raw = label_string(tx)
        if pos is not None and val is not None:
            out.append((pos, val, raw))
    out.sort()
    return out


class Scale:
    def __init__(self, tk):
        self.px = [t[0] for t in tk]
        self.v = [t[1] for t in tk]
        self.log = False
        if len(tk) >= 3 and all(v > 0 for v in self.v):
            # compare linear vs log regularity of spacing
            def resid(vals):
                a = (vals[-1] - vals[0]) / (self.px[-1] - self.px[0])
                return max(abs(vals[0] + a * (p - self.px[0]) - v) for p, v in zip(self.px, vals)) / (abs(vals[-1] - vals[0]) + 1e-12)
            lin = resid(self.v)
            lg = resid([math.log10(v) for v in self.v])
            self.log = lg < 0.02 and lin > 0.05
        self.kind = "log" if self.log else "linear"

    def __call__(self, p):
        px, v = self.px, ([math.log10(x) for x in self.v] if self.log else self.v)
        if len(px) < 2:
            return None
        i = 0
        while i < len(px) - 2 and p > px[i + 1]:
            i += 1
        t = (p - px[i]) / (px[i + 1] - px[i])
        val = v[i] + t * (v[i + 1] - v[i])
        return 10 ** val if self.log else val

    def piecewise(self):
        """True when tick spacing is not uniform in value per pixel (broken/expanded axis)."""
        if self.log or len(self.px) < 3:
            return False
        rates = [(self.v[i + 1] - self.v[i]) / (self.px[i + 1] - self.px[i]) for i in range(len(self.px) - 1)]
        return max(rates) / min(rates) > 1.05 if min(rates) > 0 or max(rates) < 0 else True


def style_of(el):
    keys = ("stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "opacity", "fill", "fill-opacity", "stroke-linecap")
    return {k: el.attrib[k] for k in keys if k in el.attrib}


def read_axes(ax):
    info = {"id": ax.attrib.get("id")}
    axis_groups = [g for g in ax if g.attrib.get("id", "").startswith("matplotlib.axis")]
    xt = yt = []
    for g in axis_groups:
        kinds = {c.attrib.get("id", "")[:5] for c in g}
        if "xtick" in kinds:
            xt = ticks(g, "x")
        if "ytick" in kinds:
            yt = ticks(g, "y")
        for c in g:
            if c.attrib.get("id", "").startswith("text"):
                info.setdefault("axis_labels", []).append(label_string(c))
    sx = Scale(xt) if len(xt) >= 2 else None
    sy = Scale(yt) if len(yt) >= 2 else None
    info["xticks"] = [(round(p, 3), v, r) for p, v, r in xt]
    info["yticks"] = [(round(p, 3), v, r) for p, v, r in yt]
    info["xscale"] = (sx.kind + ("/piecewise" if sx.piecewise() else "")) if sx else None
    info["yscale"] = (sy.kind + ("/piecewise" if sy.piecewise() else "")) if sy else None
    # frame = first closed path among patches
    for g in ax:
        if g.attrib.get("id", "").startswith("patch"):
            p = g.find(NS + "path")
            if p is not None:
                pts, _ = path_points(p.attrib["d"])
                if len(pts) >= 4:
                    xs = [q[0] for q in pts]
                    ys = [q[1] for q in pts]
                    info["frame"] = [min(xs), min(ys), max(xs), max(ys)]
                    break
    lines, colls, texts = [], [], []
    for g in ax:
        gid = g.attrib.get("id", "")
        if gid.startswith("matplotlib.axis") or gid.startswith("legend"):
            continue
        if gid.startswith("text"):
            el = g.find(".//" + NS + "text")
            pos = None
            tr = None
            for e in g.iter():
                if "transform" in e.attrib:
                    tr = e.attrib["transform"]
                if e.tag == NS + "text" and "x" in e.attrib and pos is None:
                    pos = (float(e.attrib["x"]), float(e.attrib["y"]))
            texts.append({"id": gid, "text": label_string(g), "pos": pos, "transform": tr,
                          "fill": (el.attrib.get("fill") if el is not None else None)})
            continue
        paths = [p for p in g.iter(NS + "path") if p.attrib.get("id") is None]
        uses = [u for u in g.iter(NS + "use")]
        entry = {"id": gid}
        if paths:
            segs = []
            for p in paths:
                pts, cmds = path_points(p.attrib.get("d", ""))
                segs.append({"px": pts, "cmds": cmds[:6], "style": style_of(p)})
            entry["paths"] = segs
        if uses:
            entry["markers_px"] = [(float(u.attrib.get("x", 0)), float(u.attrib.get("y", 0))) for u in uses]
            entry["marker_style"] = style_of(uses[0])
        if gid.startswith("line2d"):
            lines.append(entry)
        else:
            colls.append(entry)

    def to_data(pts):
        if sx is None and sy is None:
            return None
        return [((sx(x) if sx else x), (sy(y) if sy else y)) for x, y in pts]

    for e in lines + colls:
        for s in e.get("paths", []):
            s["data"] = to_data(s["px"])
        if "markers_px" in e:
            e["markers"] = to_data(e["markers_px"])
    info["lines"], info["collections"], info["texts"] = lines, colls, texts
    return info


def read_svg(path):
    root = ET.parse(path).getroot()
    out = {"viewBox": root.attrib.get("viewBox"), "axes": [], "figure_texts": [], "legend": []}
    fig = None
    for g in root.iter(NS + "g"):
        if g.attrib.get("id") == "figure_1":
            fig = g
            break
    if fig is None:
        return out
    for g in fig:
        gid = g.attrib.get("id", "")
        if gid.startswith("axes"):
            out["axes"].append(read_axes(g))
            for lg in g:
                if lg.attrib.get("id", "").startswith("legend"):
                    out["legend"] += legend(lg)
        elif gid.startswith("text"):
            out["figure_texts"].append(label_string(g))
        elif gid.startswith("legend"):
            out["legend"] += legend(g)
    return out


def legend(lg):
    items, cur = [], {}
    for c in lg:
        cid = c.attrib.get("id", "")
        if cid.startswith("line2d"):
            p = c.find(".//" + NS + "path")
            u = c.find(".//" + NS + "use")
            if p is not None and p.attrib.get("id") is None:
                cur.setdefault("style", style_of(p))
            if u is not None:
                cur["marker"] = style_of(u)
        elif cid.startswith("text"):
            cur["label"] = label_string(c)
            items.append(cur)
            cur = {}
    return items


if __name__ == "__main__":
    data = read_svg(sys.argv[1])
    if "--dump" in sys.argv:
        json.dump(data, sys.stdout, indent=1)
    else:
        print("viewBox", data["viewBox"])
        print("figure texts:", data["figure_texts"])
        print("legend:", [(l.get("label"), l.get("style", {}).get("stroke"), l.get("style", {}).get("stroke-dasharray")) for l in data["legend"]])
        for ax in data["axes"]:
            print("--", ax["id"], "frame", [round(v, 1) for v in ax.get("frame", [])], "x:", ax["xscale"], "y:", ax["yscale"], "labels", ax.get("axis_labels"))
            print("   xticks", [(t[1], t[2]) for t in ax["xticks"]])
            print("   yticks", [(t[1], t[2]) for t in ax["yticks"]])
            for ln in ax["lines"]:
                for s in ln.get("paths", []):
                    d = s["data"]
                    st = s["style"]
                    head = [(round(a, 4), round(b, 4)) for a, b in d[:3]] if d else s["px"][:3]
                    tail = [(round(a, 4), round(b, 4)) for a, b in d[-2:]] if d else s["px"][-2:]
                    print("   ", ln["id"], "n=%d" % len(s["px"]), st.get("stroke"), "w=" + str(st.get("stroke-width")), "dash=" + str(st.get("stroke-dasharray")), "op=" + str(st.get("stroke-opacity") or st.get("opacity")), head, "...", tail)
                if "markers" in ln and ln["markers"]:
                    print("      markers n=%d" % len(ln["markers"]), [(round(a, 4), round(b, 4)) for a, b in ln["markers"][:12]])
            for c in ax["collections"]:
                if c["id"].startswith("patch"):
                    continue
                for s in c.get("paths", [])[:8]:
                    d = s.get("data") or s["px"]
                    print("   coll", c["id"], "n=%d" % len(s["px"]), "fill=" + str(s["style"].get("fill")), "stroke=" + str(s["style"].get("stroke")), "op=" + str(s["style"].get("fill-opacity") or s["style"].get("opacity")), [(round(a, 4), round(b, 4)) for a, b in (d[:4] if len(d) <= 6 else d[:2] + d[-2:])])
                if "markers" in c and c["markers"]:
                    print("      coll markers", c["id"], [(round(a, 4), round(b, 4)) for a, b in c["markers"][:12]], c.get("marker_style"))
            for t in ax["texts"]:
                print("   text", t["text"], t["pos"], t["transform"])
