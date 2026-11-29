#!/usr/bin/env python3
"""Parse an unpacked PPTX and dump, per slide, every shape/picture with absolute geometry.

Usage: python3 -I parse_pptx.py <unpacked_dir> <out_json>
"""
import json
import os
import re
import sys
from defusedxml import ElementTree as ET

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "asvg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main",
}
A = "{%s}" % NS["a"]
P = "{%s}" % NS["p"]
R = "{%s}" % NS["r"]
EMU = 9525.0  # per px @96dpi


def rels_for(slide_path):
    d, f = os.path.split(slide_path)
    rp = os.path.join(d, "_rels", f + ".rels")
    out = {}
    if os.path.exists(rp):
        root = ET.parse(rp).getroot()
        for rel in root:
            out[rel.attrib["Id"]] = rel.attrib.get("Target", "")
    return out


def xfrm_of(el):
    """Return (off_x, off_y, ext_x, ext_y, chOff_x, chOff_y, chExt_x, chExt_y, rot, flipH, flipV) or None."""
    x = el.find(".//" + A + "xfrm") if el.tag != A + "xfrm" else el
    return x


def get_xfrm(sppr):
    if sppr is None:
        return None
    x = sppr.find(A + "xfrm")
    if x is None:
        return None
    off = x.find(A + "off")
    ext = x.find(A + "ext")
    ch_off = x.find(A + "chOff")
    ch_ext = x.find(A + "chExt")
    d = {
        "x": float(off.attrib["x"]) if off is not None else 0.0,
        "y": float(off.attrib["y"]) if off is not None else 0.0,
        "w": float(ext.attrib["cx"]) if ext is not None else 0.0,
        "h": float(ext.attrib["cy"]) if ext is not None else 0.0,
        "rot": float(x.attrib.get("rot", 0)) / 60000.0,
        "flipH": x.attrib.get("flipH", "0") in ("1", "true"),
        "flipV": x.attrib.get("flipV", "0") in ("1", "true"),
    }
    if ch_off is not None and ch_ext is not None:
        d["chx"] = float(ch_off.attrib["x"])
        d["chy"] = float(ch_off.attrib["y"])
        d["chw"] = float(ch_ext.attrib["cx"])
        d["chh"] = float(ch_ext.attrib["cy"])
    return d


def color_of(el):
    """Extract a color from a fill-ish element."""
    if el is None:
        return None
    srgb = el.find(A + "srgbClr")
    if srgb is not None:
        c = "#" + srgb.attrib["val"]
        al = srgb.find(A + "alpha")
        if al is not None:
            c += "@%d" % (int(al.attrib["val"]) // 1000)
        return c
    sch = el.find(A + "schemeClr")
    if sch is not None:
        mods = "".join("%s%s" % (m.tag.replace(A, ":"), m.attrib.get("val", "")) for m in sch)
        return "scheme:" + sch.attrib["val"] + mods
    return None


def text_of(sp):
    tx = sp.find(P + "txBody")
    if tx is None:
        return None, None
    paras = []
    sizes = []
    for para in tx.findall(A + "p"):
        runs = []
        for node in para.iter():
            if node.tag == A + "t" and node.text:
                runs.append(node.text)
            elif node.tag == A + "br":
                runs.append("\n")
            elif node.tag.endswith("}m") or node.tag.endswith("}oMath"):
                pass
        for rpr in para.iter(A + "rPr"):
            sz = rpr.attrib.get("sz")
            if sz:
                sizes.append(int(sz) / 100.0)
        t = "".join(runs)
        if t.strip():
            paras.append(t)
    info = {}
    if sizes:
        info["sz"] = sorted(set(sizes))
    # first run props
    rpr = tx.find(".//" + A + "rPr")
    if rpr is not None:
        if rpr.attrib.get("b") == "1":
            info["b"] = True
        if rpr.attrib.get("i") == "1":
            info["i"] = True
        fc = color_of(rpr.find(A + "solidFill"))
        if fc:
            info["color"] = fc
        lat = rpr.find(A + "latin")
        if lat is not None:
            info["font"] = lat.attrib.get("typeface")
    return ("\n".join(paras) if paras else None), info


def math_text(sp):
    # collect text inside mc:AlternateContent math (a14:m) as fallback
    out = []
    for node in sp.iter():
        tag = node.tag.split("}")[-1]
        if tag == "t" and node.text and "math" in node.tag:
            out.append(node.text)
    return "".join(out) if out else None


def apply(tr, x, y, w, h):
    """Apply group transform chain to child box."""
    for g in reversed(tr):
        sx = g["w"] / g["chw"] if g.get("chw") else 1.0
        sy = g["h"] / g["chh"] if g.get("chh") else 1.0
        x = g["x"] + (x - g.get("chx", 0.0)) * sx
        y = g["y"] + (y - g.get("chy", 0.0)) * sy
        w *= sx
        h *= sy
    return x, y, w, h


def walk(el, rels, tr, out, depth=0):
    for ch in el:
        tag = ch.tag
        if tag == P + "grpSp":
            g = get_xfrm(ch.find(P + "grpSpPr"))
            nm = ch.find(P + "nvGrpSpPr/" + P + "cNvPr")
            if g is None:
                g = {"x": 0, "y": 0, "w": 1, "h": 1}
            walk(ch, rels, tr + [g], out, depth + 1)
        elif tag in (P + "sp", P + "pic", P + "cxnSp", P + "graphicFrame"):
            item = {"kind": tag.replace(P, "")}
            nv = ch.find(".//" + P + "cNvPr")
            if nv is not None:
                item["name"] = nv.attrib.get("name")
                if nv.attrib.get("descr"):
                    item["descr"] = nv.attrib.get("descr")
            sppr = ch.find(P + "spPr")
            xf = get_xfrm(sppr)
            if xf is None and tag == P + "graphicFrame":
                x = ch.find(P + "xfrm")
                if x is not None:
                    off = x.find(A + "off")
                    ext = x.find(A + "ext")
                    xf = {"x": float(off.attrib["x"]), "y": float(off.attrib["y"]),
                          "w": float(ext.attrib["cx"]), "h": float(ext.attrib["cy"]), "rot": 0,
                          "flipH": False, "flipV": False}
            if xf is not None:
                x, y, w, h = apply(tr, xf["x"], xf["y"], xf["w"], xf["h"])
                item.update({"x": round(x / EMU, 1), "y": round(y / EMU, 1),
                             "w": round(w / EMU, 1), "h": round(h / EMU, 1)})
                if xf.get("rot"):
                    item["rot"] = xf["rot"]
                if xf.get("flipH"):
                    item["flipH"] = True
                if xf.get("flipV"):
                    item["flipV"] = True
            if sppr is not None:
                geom = sppr.find(A + "prstGeom")
                if geom is not None:
                    item["geom"] = geom.attrib.get("prst")
                    av = geom.find(A + "avLst")
                    if av is not None and len(av):
                        item["adj"] = {g.attrib.get("name"): g.attrib.get("fmla") for g in av}
                if sppr.find(A + "custGeom") is not None:
                    item["geom"] = "custom"
                if sppr.find(A + "noFill") is not None:
                    item["fill"] = "none"
                sf = sppr.find(A + "solidFill")
                if sf is not None:
                    item["fill"] = color_of(sf)
                if sppr.find(A + "gradFill") is not None:
                    gs = [color_of(g) for g in sppr.find(A + "gradFill").iter(A + "gs")]
                    item["fill"] = "grad:" + ",".join([c or "?" for c in gs])
                ln = sppr.find(A + "ln")
                if ln is not None:
                    li = {}
                    if ln.attrib.get("w"):
                        li["w"] = round(int(ln.attrib["w"]) / 12700.0, 2)
                    if ln.find(A + "noFill") is not None:
                        li["none"] = True
                    c = color_of(ln.find(A + "solidFill"))
                    if c:
                        li["color"] = c
                    d = ln.find(A + "prstDash")
                    if d is not None:
                        li["dash"] = d.attrib.get("val")
                    if ln.find(A + "custDash") is not None:
                        li["dash"] = "custom"
                    he = ln.find(A + "headEnd")
                    te = ln.find(A + "tailEnd")
                    if he is not None and he.attrib.get("type", "none") != "none":
                        li["head"] = he.attrib.get("type")
                    if te is not None and te.attrib.get("type", "none") != "none":
                        li["tail"] = te.attrib.get("type")
                    if li:
                        item["ln"] = li
            if tag == P + "pic":
                blip = ch.find(P + "blipFill/" + A + "blip")
                if blip is not None:
                    rid = blip.attrib.get(R + "embed")
                    item["media"] = os.path.basename(rels.get(rid, "")) if rid else None
                    for svg in blip.iter("{%s}svgBlip" % NS["asvg"]):
                        srid = svg.attrib.get(R + "embed")
                        item["svg"] = os.path.basename(rels.get(srid, ""))
                    # recolor / alpha effects
                    eff = [c.tag.replace(A, "") for c in blip if c.tag.startswith(A) and c.tag != A + "extLst"]
                    if eff:
                        item["blipfx"] = eff
                src = ch.find(P + "blipFill/" + A + "srcRect")
                if src is not None and src.attrib:
                    item["crop"] = {k: int(v) / 1000.0 for k, v in src.attrib.items()}
            t, info = text_of(ch) if tag == P + "sp" else (None, None)
            if t:
                item["text"] = t
                if info:
                    item["tx"] = info
            out.append(item)


def main():
    root_dir, out_json = sys.argv[1], sys.argv[2]
    slides_dir = os.path.join(root_dir, "ppt", "slides")
    files = sorted([f for f in os.listdir(slides_dir) if f.endswith(".xml")],
                   key=lambda s: int(re.findall(r"\d+", s)[0]))
    # presentation order
    result = {}
    for f in files:
        sp = os.path.join(slides_dir, f)
        rels = rels_for(sp)
        root = ET.parse(sp).getroot()
        tree = root.find(P + "cSld/" + P + "spTree")
        out = []
        walk(tree, rels, [], out)
        result[f] = out
    with open(out_json, "w") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)
    for f in files:
        items = result[f]
        kinds = {}
        for it in items:
            kinds[it["kind"]] = kinds.get(it["kind"], 0) + 1
        print(f, len(items), kinds)


if __name__ == "__main__":
    main()
