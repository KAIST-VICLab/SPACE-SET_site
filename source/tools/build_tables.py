#!/usr/bin/env python3
"""Tables transcribed from the paper source (sec/5_experiment.tex and sec/supp/*.tex).

Usage: python3 -I build_tables.py <out_json>
Every row is [FID, DISTS, LPIPS, SSIM, PSNR] unless noted; None marks a value the paper leaves blank.
"""
import json
import sys

M = ["fid", "dists", "lpips", "ssim", "psnr"]

# ---- Table 1: quality on QXS-SAROPT / SAR2Opt, efficiency on SAR2Opt 512x512 (one A6000) -------------
# key, name, venue, group, qxs[5], s2o[5], steps, nfe, params(M), fps, ms, speedup
MAIN = [
    ("pix2pix", "pix2pix", "CVPR'17", "gan", [174.6, .373, .665, .203, 12.33], [261.9, .347, .657, .199, 13.39], 1, 1, 54.5, 460.33, 2.17, 1816.03),
    ("cyclegan", "CycleGAN", "ICCV'17", "gan", [104.4, .376, .653, .262, 12.92], [143.5, .330, .650, .178, 12.90], 1, 1, 11.4, 84.97, 11.77, 335.23),
    ("pix2pixhd", "pix2pixHD", "CVPR'18", "gan", [85.7, .298, .573, .358, 16.13], [146.3, .283, .567, .268, 15.95], 1, 1, 182.4, 90.59, 11.04, 357.39),
    ("spade", "SPADE", "CVPR'19", "gan", [90.7, .292, .599, .320, 14.53], [142.5, .265, .597, .234, 14.47], 1, 1, 92.1, 30.65, 32.62, 120.93),
    ("stegogan", "StegoGAN", "CVPR'24", "gan", [106.8, .384, .658, .254, 12.96], [150.1, .347, .655, .158, 12.47], 1, 1, 11.4, 85.48, 11.70, 337.22),
    ("sd21", "SD2.1 fine-tune", "CVPR'22", "diff", [19.1, .257, .561, .348, 15.40], [71.8, .211, .541, .293, 16.24], 50, 50, 949.6, 0.78, 1280.59, 3.08),
    ("e3diff", "E3Diff", "GRSL'24", "diff", [47.8, .278, .530, .302, 16.44], [104.7, .232, .529, .249, 16.09], 1, 1, 192.1, 6.34, 157.80, 25.00),
    ("cbbdm", "cBBDM", "GRSL'25", "diff", [50.6, .246, .539, .372, 16.02], [222.3, .377, .571, .361, 17.05], 200, 200, 292.4, 0.22, 4601.45, 0.86),
    ("cdiffset", "C-DiffSET", "TCSVT'26", "diff", [19.9, .233, .526, .380, 16.92], [78.1, .214, .529, .314, 16.81], 50, 50, 949.6, 0.78, 1291.12, 3.06),
    ("reflowset", "ReFlowSET", "GRSL'26", "diff", [19.1, .231, .534, .355, 16.09], [66.3, .185, .522, .287, 16.06], 50, 100, 593.4, 0.25, 3945.03, 1.00),
    ("geoset_lora", "GeoSET (LoRA)", "arXiv'26", "fm", [19.3, .254, .564, .326, 14.67], [74.6, .200, .535, .278, 15.50], 50, 100, None, None, None, None),
    ("geoset_full", "GeoSET (Full FT)", "arXiv'26", "fm", [16.9, .244, .553, .332, 15.07], [71.1, .196, .532, .279, 15.66], 50, 100, None, None, None, None),
    ("ept", "EPT (4-step)", "intermediate", "ours", [17.9, .225, .516, .360, 17.02], [72.3, .179, .506, .302, 16.25], 4, 6, 659.4, 3.04, 329.13, 11.99),
    ("spa", "SPA (4-step)", "intermediate", "ours", [16.8, .221, .509, .362, 17.00], [74.3, .182, .508, .300, 16.20], 4, 6, 625.3, 3.23, 309.94, 12.73),
    ("ours1", "LFA (1-step)", "final", "ours", [17.4, .213, .498, .365, 17.12], [80.3, .182, .495, .304, 16.61], 1, 1, 625.3, 19.28, 51.86, 76.07),
    ("ours2", "LFA (2-step)", "final", "ours", [15.5, .212, .496, .369, 17.17], [76.9, .181, .495, .307, 16.55], 2, 2, 625.3, 9.68, 103.33, 38.18),
]
main = [dict(key=k, name=n, venue=v, group=g, qxs=dict(zip(M, q)), s2o=dict(zip(M, s)), steps=st, nfe=nf, params=p, fps=f, ms=ms, speedup=sp)
        for (k, n, v, g, q, s, st, nf, p, f, ms, sp) in MAIN]


def study(title, note, cols, rows, ours, source):
    # note: one line shown above the table; a tuple (line, more) puts the second part behind "Details" on the page
    note, more = note if isinstance(note, tuple) else (note, None)
    d = dict(title=title, note=note, cols=cols, rows=[dict(label=r[0], tags=r[1], v=dict(zip(M, r[2]))) for r in rows], ours=ours, source=source)
    if more:
        d["more"] = more
    return d


ABL = {
    "strategy": study(
        "Conversion strategy",
        ("Three alternatives to staged conversion, each with the same 120k-update budget.",
         "Latent FT keeps both VAE interfaces; Direct Conv. swaps both encoders and the decoder at once; Frozen SAR keeps the SAR VAE encoder."),
        ["Strategy", "VAE left at inference"],
        [
            ("Latent FT", ["SAR enc. + EO dec."], [25.4, .237, .515, .358, 16.75]),
            ("Direct Conv.", ["none"], [19.5, .235, .531, .352, 16.58]),
            ("Frozen SAR", ["SAR enc."], [16.4, .219, .509, .362, 17.00]),
            ("Staged: EPT then SPA", ["none"], [16.8, .221, .509, .362, 17.00]),
        ], 3, "Table 3(a)"),
    "order": study(
        "Which pathway first",
        ("Converting the SAR pathway before the EO pathway, with the same 120k total updates.",
         "EO-first is the paper's schedule (EPT, then SPA). SAR-first freezes the EO pathway in the first phase and distills EO tokens in the second."),
        ["Order", "Checkpoint"],
        [
            ("SAR-first", ["60k teacher"], [20.5, .244, .538, .351, 16.65]),
            ("EO-first (EPT)", ["60k teacher"], [17.9, .225, .516, .360, 17.02]),
            ("SAR-first", ["120k joint"], [17.3, .232, .527, .351, 16.63]),
            ("EO-first (SPA)", ["120k joint"], [16.8, .221, .509, .362, 17.00]),
        ], 3, "Table S (conversion order)"),
    "spa": study(
        "SPA supervision",
        ("Components added one at a time over 60k updates from the same EPT checkpoint.",
         "Baseline freezes the EO pathway and uses standard flow matching."),
        ["Configuration", "Adds"],
        [
            ("Baseline", ["FM, EO pathway frozen"], [17.5, .226, .518, .360, 16.91]),
            ("+ CPD", ["SAR-token distillation"], [17.2, .223, .513, .362, 17.09]),
            ("+ Joint", ["EO pathway unfrozen"], [17.2, .221, .511, .361, 17.07]),
            ("+ PUFM (full SPA)", ["pixel-wise uncertainty"], [16.8, .221, .509, .362, 17.00]),
        ], 3, "Table 3(b)"),
    "curriculum": study(
        "Curriculum stages",
        "Each run gets 60k EPT updates, split equally among its stages (60k, 30k + 30k, or 20k × 3).",
        ["Stages used", "Objective"],
        [
            ("Stage I", ["FM + REPA"], [49.0, .275, .532, .420, 17.45]),
            ("Stage I → II", ["+ perceptual"], [22.7, .236, .502, .403, 17.35]),
            ("Stage I → II → III", ["+ adversarial"], [17.9, .225, .516, .360, 17.02]),
        ], 2, "Table 2(b)"),
    "design": study(
        "EPT training design",
        ("One training choice varied at a time, evaluated at 60k EPT updates.",
         "LN: logit-normal timestep sampling; U: uniform; LN → U: logit-normal in Stage I, uniform afterwards."),
        ["Configuration", "Changed"],
        [
            ("Random init.", ["no ReFlowSET weights"], [20.6, .235, .539, .336, 16.10]),
            ("Uniform sampler only", ["U in every stage"], [19.4, .229, .520, .358, 17.10]),
            ("Logit-normal sampler only", ["LN in every stage"], [18.3, .238, .527, .351, 15.92]),
            ("All losses from step 0", ["no staging"], [20.0, .232, .523, .354, 17.01]),
            ("Pretrained, LN → U, staged", ["EPT as used"], [17.9, .225, .516, .360, 17.02]),
        ], 4, "Table 2(a)"),
    "gate": study(
        "Timestep gate and weight",
        "W: weight the appearance losses by 1 / d(t)<sup>γ</sup>. T: apply them only for t ≥ 0.3. EPT at 60k updates.",
        ["Schedule", "Setting"],
        [
            ("Weight only", ["W on, T off, γ = 1"], [21.7, .242, .526, .319, 16.12]),
            ("Threshold only", ["W off, T on, γ = 0"], [19.1, .226, .521, .361, 17.03]),
            ("Both, steeper weight", ["W on, T on, γ = 2"], [20.0, .229, .525, .332, 16.65]),
            ("Both (used)", ["W on, T on, γ = 1"], [17.9, .225, .516, .360, 17.02]),
        ], 3, "Table S (timestep thresholding and weighting)"),
    "beta": study(
        "PUFM exponent β",
        ("β sets how much the predicted variance reweights the reconstruction gradient.",
         "At β = 1 the gradient equals plain flow matching while the variance head is still trained. 60k SPA updates, four-step evaluation."),
        ["β", "Reconstruction gradient"],
        [
            ("β = 0", ["inverse-variance weighted"], [21.6, .227, .507, .402, 17.50]),
            ("β = 0.5", ["inverse-std weighted"], [17.5, .219, .506, .380, 17.33]),
            ("β = 1 (used)", ["variance-independent"], [16.8, .221, .509, .362, 17.00]),
        ], 2, "Table S (PUFM exponent)"),
    "decoder": study(
        "Pixel decoder",
        ("Pixel decoder swapped under the same EPT protocol.",
         "Decoder-only latency: JiT linear head 0.01 ms, DeCo 1.76 ms, DiP 1.45 ms, PiT 3.41 ms; the VAE decoder reference is 19.49 ms."),
        ["Decoder", "Params / latency"],
        [
            ("JiT linear head", ["0.79 M / 0.01 ms"], [20.6, .234, .524, .359, 17.06]),
            ("DeCo", ["8.42 M / 1.76 ms"], [19.8, .233, .524, .358, 17.00]),
            ("DiP", ["6.90 M / 1.45 ms"], [20.4, .229, .522, .357, 17.00]),
            ("PiT (used)", ["117.54 M / 3.41 ms"], [17.9, .225, .516, .360, 17.02]),
        ], 3, "Table S (pixel decoder comparison)"),
    "aug": study(
        "Gamma speckle augmentation",
        "Probability of perturbing a retained SAR input during SPA. The paper reports these differences as small.",
        ["Setting", "p"],
        [
            ("No speckle augmentation", ["p = 0"], [17.0, .221, .512, .361, 17.03]),
            ("Speckle augmentation (used)", ["p = 0.5"], [16.8, .221, .509, .362, 17.00]),
        ], 1, "Table S (speckle augmentation)"),
}

# ---- Table 4: low-step training strategies (QXS-SAROPT); rows per NFE -----------------------------------
LOW = [
    dict(key="dmd2", name="ReFlowSET + DMD2", note="distill the latent model directly", v={1: [27.2, .247, .566, .308, 15.20], 2: [21.5, .244, .560, .322, 15.20]}),
    dict(key="gfm", name="Generative FM", note="LFA objective with p = 0.1, SPA Stage-III with p = 0.9", v={1: [32.0, .238, .517, .295, 16.28], 2: [26.5, .235, .518, .302, 16.42]}),
    dict(key="noteach", name="LFA without teacher", note="SPA initialization, no teacher losses", v={1: [19.2, .215, .499, .357, 16.94], 2: [17.3, .212, .495, .369, 17.14]}),
    dict(key="full", name="Full LFA", note="SPA initialization + SPA teacher endpoint", v={1: [17.4, .213, .498, .365, 17.12], 2: [15.5, .212, .496, .369, 17.17]}),
]
for r in LOW:
    r["v"] = {str(k): dict(zip(M, v)) for k, v in r["v"].items()}

# ---- Table S: larger-patch adaptation (QXS-SAROPT, 256x256, batch 1) -------------------------------------
PATCH = [
    dict(name="P16 SPA", steps="4 / 6", updates="120k", v=dict(zip(M, [16.8, .221, .509, .362, 17.00])), ms=83.08, speedup=1.00),
    dict(name="P16 LFA", steps="1 / 1", updates="130k", v=dict(zip(M, [17.4, .213, .498, .365, 17.12])), ms=14.00, speedup=5.94),
    dict(name="P16 → P32", steps="4 / 6", updates="180k", v=dict(zip(M, [28.5, .238, .536, .341, 16.42])), ms=60.98, speedup=1.36),
    dict(name="P16 → P32", steps="1 / 1", updates="190k", v=dict(zip(M, [26.1, .232, .519, .335, 16.33])), ms=10.29, speedup=8.08),
]

# ---- Fig. latency breakdown: single pass, ms (values printed on the figure) --------------------------------
LAT = {
    "256": {"reflowset": {"sar_vae": 11.2, "dit": 10.1, "eo_vae": 19.2, "total": 40.5}, "lfa": {"dit": 11.5, "pix": 4.4, "total": 15.9}},
    "512": {"reflowset": {"sar_vae": 48.2, "dit": 37.7, "eo_vae": 73.4, "total": 159.4}, "lfa": {"dit": 38.6, "pix": 11.9, "total": 50.5}},
}

# ---- Loss schedule (Table S: base coefficients by phase and stage) ----------------------------------------
SCHED = {
    "ept": {"flow": "FM", "repa": 0.5, "lp": 0.1, "sat": 0.01, "gan_g": 0.05, "gan_d": 1},
    "spa": {"flow": "PUFM", "repa": 0.5, "lp": 0.1, "sat": 0.01, "gan_g": 0.05, "gan_d": 1, "cpd": 1},
    "lfa_eff": {  # effective generator-loss coefficients per student call (n, r)
        "rows": ["PUFM", "REPA", "Paired LPIPS / SAT", "Adversarial", "Teacher MAE", "Teacher LPIPS / SAT"],
        "(1,1)": [1, 0.25, 1, 0.6, 1, 0.5],
        "(2,1)": [1, 0.25, 0, 0, 0.25, 0],
        "(2,2)": [1, 0.25, 1, 0.6, 1, 0.5],
    },
}

# ---- Per-image metrics printed under the smoothing figure --------------------------------------------------
SMOOTH = {
    "row1": {"scene": "SAR2Opt 3_2880_2400", "res": 512,
             "cbbdm": [22.54, .616, .373, .567], "lfa1": [19.87, .534, .223, .514], "lfa2": [19.21, .450, .257, .538], "lfa2_smooth": [20.10, .649, .567, .764]},
    "row2": {"scene": "QXS-SAROPT 5390", "res": 256,
             "cbbdm": [20.57, .487, .279, .502], "lfa1": [20.21, .467, .259, .471], "lfa2": [19.30, .397, .198, .431], "lfa2_smooth": [20.69, .526, .341, .500]},
    "order": ["psnr", "ssim", "dists", "lpips"],
}

out = dict(metrics=M, main=main, ablations=ABL, lowstep=LOW, patch=PATCH, latency=LAT, schedule=SCHED, smooth=SMOOTH)
json.dump(out, open(sys.argv[1], "w"), separators=(",", ":"), ensure_ascii=False)

# ---- checks: recompute best / second per column and compare with the claims made in the text -------------
better = {"fid": min, "dists": min, "lpips": min, "ssim": max, "psnr": max}
for ds in ("qxs", "s2o"):
    for m in M:
        vals = sorted({r[ds][m] for r in main}, reverse=(better[m] is max))
        best = [r["name"] for r in main if r[ds][m] == vals[0]]
        second = [r["name"] for r in main if r[ds][m] == vals[1]]
        print(f"{ds:4s} {m:6s} best {vals[0]:<7} {best}   second {vals[1]:<7} {second}")
rf = next(r for r in main if r["key"] == "reflowset")
for k in ("ours1", "ours2", "ept", "spa"):
    r = next(x for x in main if x["key"] == k)
    print(k, "speedup check", round(rf["ms"] / r["ms"], 2), "paper", r["speedup"], "| fps check", round(1000 / r["ms"], 2), "paper", r["fps"])
for res, d in LAT.items():
    rs = d["reflowset"]
    print(res, "ReFlowSET sum", round(rs["sar_vae"] + rs["dit"] + rs["eo_vae"], 1), "printed", rs["total"], "VAE share", round((rs["sar_vae"] + rs["eo_vae"]) / rs["total"] * 100, 1), "% | LFA sum", round(d["lfa"]["dit"] + d["lfa"]["pix"], 1), "printed", d["lfa"]["total"])
print("wrote", sys.argv[1])
