#!/usr/bin/env python3
"""
gen_viva_pptx.py — builds docs/AQUA_TWIN_VIVA.pptx (17 slides, 16:9).
Embeds the model figures from docs/diagrams/models/ (run
tools/gen_model_plots.py first).

Usage:  python tools/gen_viva_pptx.py
"""

import os
import shutil
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
FIG = os.path.join(ROOT, "docs", "diagrams", "models")
OUT_PATH = os.path.join(ROOT, "docs", "AQUA_TWIN_VIVA.pptx")
PUBLIC_PATH = os.path.join(ROOT, "marketing", "public", "docs", "AQUA_TWIN_VIVA.pptx")

NAVY = RGBColor(0x0B, 0x25, 0x36)
TEAL = RGBColor(0x2A, 0x6F, 0x8E)
AQUA = RGBColor(0x4F, 0xC3, 0xD9)
GREEN = RGBColor(0x1E, 0x7D, 0x4F)
AMBER = RGBColor(0xB4, 0x53, 0x09)
LIGHT = RGBColor(0xEE, 0xF5, 0xF8)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GREY = RGBColor(0x45, 0x55, 0x60)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
W, H = prs.slide_width, prs.slide_height


# ── helpers ─────────────────────────────────────────────────────
def rect(slide, x, y, w, h, fill, line=None):
    s = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, x, y, w, h)
    s.fill.solid(); s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
    s.shadow.inherit = False
    return s


def text(slide, x, y, w, h, content, size=18, bold=False, color=NAVY,
         align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, font="Segoe UI"):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame; tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    lines = content if isinstance(content, list) else [content]
    for i, ln in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run(); r.text = ln
        r.font.size = Pt(size); r.font.bold = bold
        r.font.color.rgb = color; r.font.name = font
    return tb


def bullets(slide, x, y, w, h, items, size=18, color=NAVY, gap=10):
    """items: str or (bold_head, rest) tuples."""
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame; tf.word_wrap = True
    for i, it in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(gap)
        r0 = p.add_run(); r0.text = "▸  "
        r0.font.size = Pt(size); r0.font.color.rgb = AQUA; r0.font.bold = True
        if isinstance(it, tuple):
            head, rest = it
            r1 = p.add_run(); r1.text = head
            r1.font.bold = True; r1.font.size = Pt(size); r1.font.color.rgb = TEAL
            r2 = p.add_run(); r2.text = rest
            r2.font.size = Pt(size); r2.font.color.rgb = color
        else:
            r1 = p.add_run(); r1.text = it
            r1.font.size = Pt(size); r1.font.color.rgb = color
        for r in p.runs:
            r.font.name = "Segoe UI"
    return tb


def table(slide, x, y, w, rows, col_w=None, size=14, row_h=0.45,
          highlight_row=None):
    nr, nc = len(rows), len(rows[0])
    shp = slide.shapes.add_table(nr, nc, x, y, w, Inches(row_h * nr))
    t = shp.table
    if col_w:
        for i, cw in enumerate(col_w):
            t.columns[i].width = Inches(cw)
    for r in range(nr):
        t.rows[r].height = Inches(row_h)
        for c in range(nc):
            cell = t.cell(r, c)
            cell.text = rows[r][c]
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Inches(0.08)
            p = cell.text_frame.paragraphs[0]
            run = p.runs[0]
            run.font.size = Pt(size); run.font.name = "Segoe UI"
            cell.fill.solid()
            if r == 0:
                cell.fill.fore_color.rgb = NAVY
                run.font.bold = True; run.font.color.rgb = WHITE
            elif highlight_row is not None and r == highlight_row:
                cell.fill.fore_color.rgb = RGBColor(0xD8, 0xF0, 0xE4)
                run.font.bold = True; run.font.color.rgb = GREEN
            else:
                cell.fill.fore_color.rgb = LIGHT if r % 2 else WHITE
                run.font.color.rgb = NAVY
    return t


def header(slide, n, title, subtitle=None, owner=None):
    rect(slide, 0, 0, W, Inches(1.25), NAVY)
    rect(slide, 0, Inches(1.25), W, Inches(0.06), AQUA)
    text(slide, Inches(0.6), Inches(0.18), Inches(10.5), Inches(0.6),
         title, size=30, bold=True, color=WHITE)
    if subtitle:
        text(slide, Inches(0.6), Inches(0.74), Inches(11), Inches(0.45),
             subtitle, size=16, color=AQUA)
    if owner:
        b = rect(slide, Inches(10.9), Inches(0.35), Inches(2.1), Inches(0.5), TEAL)
        tf = b.text_frame; tf.text = owner
        p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
        p.runs[0].font.size = Pt(13); p.runs[0].font.bold = True
        p.runs[0].font.color.rgb = WHITE; p.runs[0].font.name = "Segoe UI"
    # footer
    text(slide, Inches(0.6), Inches(7.05), Inches(8), Inches(0.35),
         "Aqua Twin · Smart Aquaculture Digital Twin", size=11, color=GREY)
    text(slide, Inches(11.8), Inches(7.05), Inches(1), Inches(0.35),
         f"{n} / 17", size=11, color=GREY, align=PP_ALIGN.RIGHT)


def callout(slide, x, y, w, h, msg, fill=TEAL, size=17):
    b = rect(slide, x, y, w, h, fill)
    tf = b.text_frame; tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = tf.margin_right = Inches(0.2)
    tf.text = msg
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.runs[0]; r.font.size = Pt(size); r.font.bold = True
    r.font.color.rgb = WHITE; r.font.name = "Segoe UI"


def picture(slide, name, x, y, w=None, h=None):
    path = os.path.join(FIG, name)
    if os.path.exists(path):
        slide.shapes.add_picture(path, x, y, width=w, height=h)


def small_formula(slide, x, y, w, lines):
    """Compact equation footnote — light box, mono teal text."""
    box = rect(slide, x, y, w, Inches(0.75), LIGHT, line=TEAL)
    tf = box.text_frame; tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = Inches(0.15); tf.margin_right = Inches(0.1)
    tf.margin_top = tf.margin_bottom = Inches(0.04)
    for i, (txt, mono) in enumerate(lines):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = PP_ALIGN.LEFT
        r = para.add_run(); r.text = txt
        r.font.size = Pt(11); r.font.bold = mono
        r.font.color.rgb = TEAL if mono else GREY
        r.font.name = "Consolas" if mono else "Segoe UI"


def new(n, title, subtitle=None, owner=None):
    s = prs.slides.add_slide(BLANK)
    header(s, n, title, subtitle, owner)
    return s


# ── 1 · Title ───────────────────────────────────────────────────
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, W, H, NAVY)
rect(s, 0, Inches(4.55), W, Inches(0.08), AQUA)
text(s, Inches(0.9), Inches(1.6), Inches(11.5), Inches(1.2),
     "Aqua Twin", size=60, bold=True, color=WHITE)
text(s, Inches(0.9), Inches(2.65), Inches(11.5), Inches(0.8),
     "Smart Aquaculture Digital Twin", size=30, color=AQUA)
text(s, Inches(0.9), Inches(3.45), Inches(11.5), Inches(0.9),
     "Real-time water-quality validation, virtual sensing & AI prediction "
     "for fish and mud-crab ponds", size=18, color=WHITE)
text(s, Inches(0.9), Inches(4.95), Inches(11.5), Inches(0.5),
     "Sathurshan V  ·  Vithusan J  ·  Nithusan", size=22, bold=True, color=WHITE)
text(s, Inches(0.9), Inches(5.6), Inches(11.5), Inches(0.5),
     "ESP32  →  ThingSpeak  →  Aquavolt Gateway  →  Aqua Twin  →  Mobile App",
     size=16, color=AQUA)

# ── 2 · Problem ─────────────────────────────────────────────────
s = new(2, "The Problem", "Fish farmers can't see trouble until fish are dying")
bullets(s, Inches(0.7), Inches(1.7), Inches(7.4), Inches(5), [
    ("Slow testing — ", "water changes hourly, but farmers test weekly by hand"),
    ("Invisible faults — ", "a stuck or drifting sensor looks exactly like a healthy pond"),
    ("Expensive sensors — ", "pH + temp are cheap; DO and ammonia probes are not, so most ponds run blind"),
    ("Wrong signal — ", "the raw ammonia number hides how toxic it really is"),
], size=20, gap=18)
callout(s, Inches(8.5), Inches(2.0), Inches(4.2), Inches(3.4),
        "Same TAN 0.8 mg/L\n\nsafe at pH 7.0 / 25°C\n\nlethal at pH 8.5 / 30°C",
        fill=AMBER, size=20)

# ── 3 · Solution ────────────────────────────────────────────────
s = new(3, "Our Solution",
        "A digital twin that sees the pond, judges the sensor, predicts the outcome")
cards = [
    ("SEE", "Real ESP32 streams pH + temperature every ~20 s"),
    ("JUDGE", "10-gate gateway decides if each reading is trustworthy"),
    ("ESTIMATE", "Virtual DO — oxygen without an oxygen probe"),
    ("PREDICT", "Per-species ML: murrel, catla, mud crab"),
    ("ADVISE", "One mobile app — live data, toxic NH₃, Gemini advice"),
]
cw = Inches(2.35)
for i, (h, b) in enumerate(cards):
    x = Inches(0.55) + i * (cw + Inches(0.15))
    rect(s, x, Inches(2.0), cw, Inches(0.8), TEAL)
    text(s, x, Inches(2.0), cw, Inches(0.8), h, size=22, bold=True,
         color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, x, Inches(2.8), cw, Inches(2.6), LIGHT)
    text(s, x + Inches(0.15), Inches(3.0), cw - Inches(0.3), Inches(2.3),
         b, size=17, color=NAVY, align=PP_ALIGN.CENTER)
callout(s, Inches(0.55), Inches(5.8), Inches(12.2), Inches(0.8),
        "No extra hardware — just pH + temperature, chemistry, and ML", size=18)

# ── 4 · Architecture ────────────────────────────────────────────
s = new(4, "System Architecture", "Hardware to app — one pipeline")
stages = [("ESP32", "pH + temp\nsensors"),
          ("ThingSpeak", "historical\narchive"),
          ("Aquavolt\nGateway", "validate →\nvirtual DO"),
          ("aqua-twin-BE", "MongoDB · Socket.IO\nML · Gemini"),
          ("Mobile App", "React Native\n+ web proxy")]
bw, gap = Inches(2.1), Inches(0.42)
for i, (h, b) in enumerate(stages):
    x = Inches(0.55) + i * (bw + gap)
    rect(s, x, Inches(1.9), bw, Inches(1.0), NAVY if i != 2 else TEAL)
    text(s, x, Inches(1.9), bw, Inches(1.0), h, size=17, bold=True,
         color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, x, Inches(3.0), bw, Inches(0.9), b, size=14, color=GREY,
         align=PP_ALIGN.CENTER)
    if i < len(stages) - 1:
        a = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, x + bw + Inches(0.05),
                               Inches(2.25), gap - Inches(0.1), Inches(0.3))
        a.fill.solid(); a.fill.fore_color.rgb = AQUA; a.line.fill.background()
bullets(s, Inches(0.7), Inches(4.25), Inches(12), Inches(2.6), [
    ("ThingSpeak ", "= archive only, never the source of truth"),
    ("Aquavolt gateway ", "= quality gate + virtual sensor at the edge"),
    ("MongoDB ", "= source of truth; Socket.IO pushes live updates to the app"),
    ("Web export ", "proxies to the same backends — no duplicated logic"),
], size=17, gap=8)

# ── 5 · Stations ────────────────────────────────────────────────
s = new(5, "The Three Stations", "One pond = one station = one species = one model suite")
table(s, Inches(0.6), Inches(1.75), Inches(12.1), [
    ["Station", "Species", "Training data", "Models"],
    ["Station 1", "Murrel (Channa striata)", "30,028 real Guntur rows", "RF + NN + LSTM"],
    ["Station 2", "Catla (Catla catla)", "31,723 real Guntur rows", "RF + NN + LSTM"],
    ["Station 4", "Mud crab (Scylla spp.)", "6,705 real external + 8,294 generated", "RF + LSTM"],
], col_w=[1.8, 3.3, 4.4, 2.6], size=16, row_h=0.6)
bullets(s, Inches(0.7), Inches(4.5), Inches(12), Inches(2.4), [
    ("Species-aware — ", "murrel is air-breathing (low-DO tolerant); mud crab is bottom-dwelling"),
    ("Station 4 was the hard build — ", "no public crab time-series exists, so real "
     "Bangladesh (4,552) + Indonesia (2,153) water-quality rows anchor the data"),
], size=17)

# ── 6 · Validation ──────────────────────────────────────────────
s = new(6, "Validation — The 10-Gate Pipeline",
        "Every reading must earn its way in", owner="Nithusan")
bullets(s, Inches(0.7), Inches(1.7), Inches(7.6), Inches(5), [
    ("Gates 1–9 (rules): ", "range, spike, stuck-sensor, freshness, duplicates"),
    ("Gate 10 (ML): ", "per-species RandomForest — \"could this movement really "
     "happen in this pond?\""),
    ("Dynamics, not levels: ", "Δtemp + ΔpH carry ~70% of the decision weight"),
    ("Sensor-health FSM: ", "HEALTHY → DEGRADED → OFFLINE — the app warns about "
     "the sensor itself"),
], size=18, gap=16)
picture(s, "gate10_feature_importance.png", Inches(8.4), Inches(2.0), w=Inches(4.6))
text(s, Inches(8.4), Inches(4.1), Inches(4.6), Inches(0.5),
     "Feature importance — delta features dominate", size=12, color=GREY,
     align=PP_ALIGN.CENTER)

# ── 7 · Gate 10 results ─────────────────────────────────────────
s = new(7, "Gate 10 Results", "95–98% accuracy catching fake readings",
        owner="Nithusan")
picture(s, "gate10_confusion.png", Inches(0.5), Inches(1.6), w=Inches(7.6))
table(s, Inches(8.4), Inches(1.8), Inches(4.4), [
    ["Station", "Accuracy", "Recall"],
    ["Murrel", "0.954", "0.96"],
    ["Catla", "0.956", "0.95"],
    ["Mud crab", "0.984", "0.99"],
], col_w=[1.8, 1.3, 1.3], size=15, row_h=0.5, highlight_row=3)
bullets(s, Inches(8.4), Inches(4.05), Inches(4.5), Inches(2), [
    "Real data + 6 synthetic fault shapes",
    "Mud crab best — narrowest band, faults stand out",
], size=14, gap=6)
callout(s, Inches(0.5), Inches(5.95), Inches(12.3), Inches(0.75),
        "The gate is better at catching lies than at annoying the truth", size=17)

# ── 8 · Virtual DO ──────────────────────────────────────────────
s = new(8, "Virtual DO Sensor", "pH + temp in, dissolved oxygen out — no hardware",
        owner="Vithusan")
bullets(s, Inches(0.7), Inches(1.7), Inches(6.2), Inches(4.2), [
    ("Model: ", "tuned RandomForest on [T, pH, T², pH², T×pH]"),
    ("Best of 5 algorithms: ", "R² 0.575 · RMSE 2.93 · MAPE 1.9%"),
    ("Safe envelope: ", "28–33 °C, pH 6.6–7.5 — outside it, a tropical physics fallback takes over"),
    ("Honest labeling: ", "tagged virtual_sensor everywhere — never claims a real measurement"),
], size=17, gap=14)
picture(s, "virtualdo_comparison.png", Inches(7.1), Inches(1.65), w=Inches(5.9))
small_formula(s, Inches(0.7), Inches(5.05), Inches(6.2), [
    ("Virtual DO mg/L conversion", False),
    ("DO_sat(T) = 14.76 - 0.41·T + 0.0085·T^2   (0-40°C)", True),
    ("DO_mgL = (DO% / 100) x DO_sat(T)", True),
])
callout(s, Inches(0.7), Inches(5.95), Inches(12.2), Inches(0.75),
        "0.575 is honest, not impressive — n=118, 3-level target. That's why the fallback exists.",
        fill=AMBER, size=15)

# ── 9 · Real-time simulation + mud-crab model (Vithusan) ────────
s = new(9, "Real-Time Simulation & Mud-Crab Model",
        "The species tank comes alive from real readings", owner="Vithusan")
for i, (h, body) in enumerate([
    ("REAL-TIME SIMULATION",
     ["Tank creature reacts to actual sensor readings",
      "Sinks under low DO · panics under high ammonia",
      "Climbs walls at wrong pH or temperature",
      "All 5 sliders drive behavior: DO, pH, temp, ammonia, turbidity"]),
    ("TRAINED MUD-CRAB MODEL",
     ["No public crab time-series existed",
      "6,705 real rows (Bangladesh + Indonesia) anchor the data",
      "14,999-row station 4 dataset built and trained",
      "RF + LSTM — Scylla bands: pH 7–8.4 · DO 4–8 mg/L"]),
]):
    x = Inches(0.6) + i * Inches(6.2)
    rect(s, x, Inches(1.7), Inches(5.9), Inches(0.65), TEAL)
    text(s, x, Inches(1.7), Inches(5.9), Inches(0.65), h, size=19, bold=True,
         color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, x, Inches(2.35), Inches(5.9), Inches(3.3), LIGHT)
    bullets(s, x + Inches(0.2), Inches(2.55), Inches(5.5), Inches(3.1), body,
            size=16, gap=8)
callout(s, Inches(0.6), Inches(5.95), Inches(12.1), Inches(0.75),
        "Trained mud-crab (station 4) RF: R² = 0.92 — the best predictor in the suite",
        fill=GREEN, size=17)

# ── 10 · What-If scenario (Sathurshan) ──────────────────────────
s = new(10, "What-If Scenario Engine",
        "\"What if I change this?\" — the model answers before the pond does",
        owner="Sathurshan")
flow = [("Pick station", "Murrel · Catla\n· Mud crab"),
        ("Adjust 7 params", "pH · temp · DO\nammonia · turbidity\nnitrate · manganese"),
        ("Model predicts", "LSTM → RF → rules\nnext pond state"),
        ("Risk + plan", "species-aware risk\n+ Gemini action plan")]
bw, gap = Inches(2.7), Inches(0.45)
for i, (h, b) in enumerate(flow):
    x = Inches(0.6) + i * (bw + gap)
    rect(s, x, Inches(1.75), bw, Inches(0.75), NAVY)
    text(s, x, Inches(1.75), bw, Inches(0.75), h, size=18, bold=True,
         color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, x, Inches(2.5), bw, Inches(1.3), LIGHT)
    text(s, x, Inches(2.6), bw, Inches(1.2), b, size=15, color=NAVY,
         align=PP_ALIGN.CENTER)
    if i < len(flow) - 1:
        a = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, x + bw + Inches(0.07),
                               Inches(1.97), gap - Inches(0.14), Inches(0.3))
        a.fill.solid(); a.fill.fore_color.rgb = AQUA; a.line.fill.background()
bullets(s, Inches(0.7), Inches(4.1), Inches(12), Inches(1.8), [
    ("Every slider reaches the model — ", "the pond state is adjusted before "
     "prediction, so each change moves the output"),
    ("Station-specific — ", "the selected station's trained model runs "
     "(station 4 uses the mud-crab model)"),
    ("Never blank — ", "backend down → local simulation keeps the screen working"),
], size=16, gap=8)
callout(s, Inches(0.6), Inches(5.95), Inches(12.1), Inches(0.75),
        "Feeds the Advisor: every scenario result becomes Gemini context",
        size=17)

# ── 11 · Honest accuracy ────────────────────────────────────────
s = new(11, "Honest Accuracy", "Not everything is predictable — and we show it")
picture(s, "station_r2_heatmap.png", Inches(0.4), Inches(1.55), w=Inches(7.9))
bullets(s, Inches(8.5), Inches(1.8), Inches(4.5), Inches(5), [
    ("Station 4: ", "green across all 6 targets"),
    ("DO next-step: ", "R² 0.4–0.52 on real data — genuinely useful"),
    ("Turbidity: ", "negative R² on real data — the sensor is too volatile"),
    ("Station 1: ", "near baseline — a stable pond is hard to beat"),
    ("We show the red ", "— hiding it would mean we didn't measure"),
], size=15, gap=12)

# ── 11 · Toxic NH3 ──────────────────────────────────────────────
s = new(12, "Toxic NH₃ — Real-Time Toxicity",
        "One weekly strip test → continuous monitoring", owner="Sathurshan")
bullets(s, Inches(0.7), Inches(1.7), Inches(7.2), Inches(4.2), [
    ("Chemistry: ", "Emerson 1975 — f = 1 / (1 + 10^(pKa − pH))"),
    ("Farmer enters TAN weekly ", "→ app derives toxic NH₃ on every reading"),
    ("Alert ", "when NH₃ exceeds the pond's limit (default 0.05 mg/L)"),
    ("Honest: ", "we derive the toxic fraction — we never claim to measure TAN"),
], size=18, gap=16)
small_formula(s, Inches(0.7), Inches(4.55), Inches(6.9), [
    ("Unionized fraction — Emerson et al. (1975)", False),
    ("pKa(T) = 0.09018 + 2729.92 / T(K)", True),
    ("f_NH3 = 1 / (1 + 10^(pKa - pH))   ->   NH3 = TAN x f_NH3", True),
])
rect(s, Inches(8.3), Inches(1.8), Inches(4.5), Inches(4.4), LIGHT)
text(s, Inches(8.3), Inches(1.95), Inches(4.5), Inches(0.5),
     "Same TAN 0.8 mg/L", size=18, bold=True, color=NAVY, align=PP_ALIGN.CENTER)
callout(s, Inches(8.6), Inches(2.6), Inches(3.9), Inches(1.2),
        "pH 7.0 · 25°C\n0.005 mg/L — SAFE", fill=GREEN, size=17)
callout(s, Inches(8.6), Inches(4.0), Inches(3.9), Inches(1.2),
        "pH 8.0 · 28°C\n0.052 mg/L — DANGER", fill=AMBER, size=17)
text(s, Inches(8.3), Inches(5.4), Inches(4.5), Inches(0.6),
     "10× swing from pH + heat alone", size=16, bold=True, color=TEAL,
     align=PP_ALIGN.CENTER)

# ── 12 · Mobile app ─────────────────────────────────────────────
s = new(13, "The Mobile App", "Everything lives in one app — web is just a proxy")
screens = [
    ("Dashboard", "Live params · species tank · Toxic NH₃ card · TAN input"),
    ("What-If Lab", "7 sliders → model prediction + AI action plan"),
    ("Simulation Lab", "Tank reacts to all 5 sliders in real time"),
    ("Advisor", "Gemini sees live readings, species, ammonia test age"),
    ("Readiness", "Is this pond ready to stock? Score + checklist"),
]
for i, (h, b) in enumerate(screens):
    y = Inches(1.7) + i * Inches(1.0)
    rect(s, Inches(0.7), y, Inches(2.8), Inches(0.82), TEAL)
    text(s, Inches(0.7), y, Inches(2.8), Inches(0.82), h, size=18, bold=True,
         color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, Inches(3.5), y, Inches(9.1), Inches(0.82), LIGHT)
    text(s, Inches(3.75), y, Inches(8.8), Inches(0.82), b, size=17,
         color=NAVY, anchor=MSO_ANCHOR.MIDDLE)

# ── 13 · Deployment ─────────────────────────────────────────────
s = new(14, "Deployment", "Production, not localhost")
table(s, Inches(0.6), Inches(1.75), Inches(12.1), [
    ["Service", "Platform", "Role"],
    ["aqua-twin-be", "Railway", "Node + Python container · ~285 MB model volume"],
    ["aquavolt-backend", "Railway", "Validation gateway + realism models"],
    ["aqua-twin-web", "Railway", "Static Expo export + nginx proxy"],
    ["Marketing / docs", "Vercel", "Site + downloadable reports"],
], col_w=[3.0, 2.0, 7.1], size=16, row_h=0.55)
callout(s, Inches(0.6), Inches(5.0), Inches(12.1), Inches(1.4),
        "Graceful degradation everywhere\nbackend down → local sim   ·   "
        "model missing → rules   ·   LSTM fails → RF", size=17)

# ── 14 · Who built what ─────────────────────────────────────────
s = new(15, "Who Built What", "Clear ownership")
team = [
    ("Vithusan", ["Real-time species simulation — tank driven by live readings",
                  "Parameter-change reactions (all sliders)",
                  "Trained mud-crab model (station 4 data + RF/LSTM)",
                  "ESP32 firmware · ThingSpeak transport · Virtual DO"]),
    ("Nithusan", ["10-gate validation pipeline",
                  "9 rule gates + Gate-10 realism models",
                  "Sensor-health FSM",
                  "Gateway orchestration + Aquavolt dashboard"]),
    ("Sathurshan", ["Aqua Twin backend + mobile app",
                    "What-If scenario engine",
                    "MongoDB / Socket.IO layer",
                    "Toxic NH₃ · readiness · Gemini advisor",
                    "Deployment"]),
]
for i, (name, items) in enumerate(team):
    x = Inches(0.55) + i * Inches(4.15)
    rect(s, x, Inches(1.7), Inches(3.95), Inches(0.75), NAVY)
    text(s, x, Inches(1.7), Inches(3.95), Inches(0.75), name, size=22,
         bold=True, color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, x, Inches(2.45), Inches(3.95), Inches(4.2), LIGHT)
    bullets(s, x + Inches(0.15), Inches(2.65), Inches(3.7), Inches(4), items,
            size=15, gap=10)

# ── 15 · Limitations ────────────────────────────────────────────
s = new(16, "Limitations", "Said before the examiner asks")
bullets(s, Inches(0.7), Inches(1.7), Inches(12), Inches(5), [
    ("Virtual DO: ", "118 rows, 3-level target — honest R² 0.575, used only in-envelope"),
    ("Station 1: ", "near-baseline — a stable pond is hard to beat; we report it"),
    ("Station 4's 0.92: ", "partly reflects generated structure — no public crab data existed"),
    ("LSTM vs RF: ", "station 4's RF beats its LSTM — inference priority is config, not ranking"),
    ("Runtime: ", "station 4 artifacts exceed the spawn budget → tropical fallback (by design)"),
], size=19, gap=18)

# ── 16 · Conclusion ─────────────────────────────────────────────
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, W, H, NAVY)
text(s, Inches(0.8), Inches(0.6), Inches(11.5), Inches(0.9),
     "What the system proves", size=38, bold=True, color=WHITE)
rect(s, Inches(0.8), Inches(1.5), Inches(2.5), Inches(0.07), AQUA)
proofs = [
    "Sensor readings can be validated before trusted — 95–98% fake-catching accuracy",
    "pH + temp + chemistry + ML = DO estimate + real-time toxicity — no extra hardware",
    "One real pond, one app — the station/species pattern scales to any pond",
    "Every metric is verifiable — traced to a saved log or a deployed-model eval",
]
bullets(s, Inches(0.8), Inches(1.9), Inches(11.8), Inches(3.4), proofs,
        size=20, color=WHITE, gap=16)
callout(s, Inches(0.8), Inches(5.4), Inches(11.8), Inches(1.2),
        "LIVE DEMO   ammonia slider → prediction changes   ·   gateway off → "
        "sensor OFFLINE   ·   TAN test → Toxic NH₃ updates", fill=TEAL, size=16)
text(s, Inches(0.8), Inches(6.8), Inches(11.8), Inches(0.5),
     "Thank you — questions?", size=18, bold=True, color=AQUA,
     align=PP_ALIGN.RIGHT)

prs.save(OUT_PATH)
print("saved", OUT_PATH)
os.makedirs(os.path.dirname(PUBLIC_PATH), exist_ok=True)
shutil.copyfile(OUT_PATH, PUBLIC_PATH)
print("copied to", PUBLIC_PATH)
