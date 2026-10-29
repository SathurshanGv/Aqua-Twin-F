#!/usr/bin/env python3
"""
gen_model_report.py
Generates docs/MODELS_AND_STATIONS.docx — complete reference covering:

  Part A — The 4 Stations (species, data, models, purpose)
  Part B — Gate 10 ML Realism Check (features, faults, metrics, live proof)
  Part C — Virtual DO Sensor (pipeline, model comparison, metrics, OOD)
  Part D — Model usage map + honest limitations

All numbers are pulled from the actual training logs in this repo:
  - Aquavolt/backend/models/realism/realism_training_log.txt
  - Aquavolt/report/ml_pipeline_full_log.txt
  - aqua-twin-BE/ml_models/training_full_log.txt
  - aqua-twin-BE/data/station4_build_log.txt
  - artifacts/*/…_thresholds.json

Usage:  python tools/gen_model_report.py
"""

import os
import shutil
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, ".."))
OUT_PATH = os.path.join(ROOT, "docs", "MODELS_AND_STATIONS.docx")
PUBLIC_PATH = os.path.join(ROOT, "marketing", "public", "docs", "MODELS_AND_STATIONS.docx")


# ─────────────────────────── helpers (same style as gen_viva_qa) ──

def shade(cell, hex_color):
    cell._tc.get_or_add_tcPr().append(
        parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>'))


def para(doc, text, size=11, bold=False, italic=False, align=None,
         space_after=6, color=None):
    p = doc.add_paragraph()
    r = p.add_run(text)
    r.font.size = Pt(size)
    r.bold = bold
    r.italic = italic
    if color:
        r.font.color.rgb = RGBColor(*color)
    if align:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    return p


def heading(doc, text, level=1, color=(0x0B, 0x25, 0x36)):
    h = doc.add_heading(text, level=level)
    for r in h.runs:
        r.font.color.rgb = RGBColor(*color)
    return h


def lead(doc, text):
    """Teal bold lead-in line (same role as 'Short answer' in VIVA_QA)."""
    p = doc.add_paragraph()
    r = p.add_run("In one line — ")
    r.bold = True
    r.italic = True
    r.font.size = Pt(10.5)
    r.font.color.rgb = RGBColor(0x1E, 0x7D, 0x4F)
    r2 = p.add_run(text)
    r2.italic = True
    r2.font.size = Pt(10.5)
    r2.font.color.rgb = RGBColor(0x33, 0x33, 0x33)
    p.paragraph_format.space_after = Pt(6)
    return p


def bullet(doc, text, level=0, bold_prefix=None):
    p = doc.add_paragraph(style='List Bullet')
    if bold_prefix:
        r = p.add_run(bold_prefix)
        r.bold = True
        r.font.size = Pt(10.5)
        r.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    if level > 0:
        p.paragraph_format.left_indent = Inches(0.3 * (level + 1))
    p.paragraph_format.space_after = Pt(3)
    return p


def table(doc, data, widths=None, header="2A6F8E"):
    t = doc.add_table(rows=len(data), cols=len(data[0]))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(data):
        for j, val in enumerate(row):
            cell = t.cell(i, j)
            cell.text = str(val)
            for p in cell.paragraphs:
                p.paragraph_format.space_before = Pt(2)
                p.paragraph_format.space_after = Pt(2)
                for r in p.runs:
                    r.font.size = Pt(9.5)
                    if i == 0:
                        r.bold = True
                        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
            if i == 0:
                shade(cell, header)
            elif i % 2 == 0:
                shade(cell, "F0F4F8")
    if widths:
        for i, w in enumerate(widths):
            for row in t.rows:
                row.cells[i].width = Inches(w)
    return t


def caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.italic = True
    r.bold = True
    r.font.size = Pt(9.5)
    r.font.color.rgb = RGBColor(0x55, 0x66, 0x77)
    p.paragraph_format.space_after = Pt(10)
    return p


def figure(doc, path, width=6.5, caption_text=None):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run()
    r.add_picture(path, width=Inches(width))
    if caption_text:
        caption(doc, caption_text)


def divider(doc):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run("─" * 60)
    r.font.color.rgb = RGBColor(0xC0, 0xCC, 0xD4)
    r.font.size = Pt(9)


# ─────────────────────────── document ───────────────────────────

def build():
    doc = Document()
    for section in doc.sections:
        section.left_margin = Inches(0.9)
        section.right_margin = Inches(0.9)

    # ── Title block ──
    para(doc, "AQUA TWIN × AQUAVOLT", size=10, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER, color=(0x2A, 0x6F, 0x8E), space_after=2)
    para(doc, "Models, Stations & Performance Reference", size=22, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER, color=(0x0B, 0x25, 0x36), space_after=4)
    para(doc, "Every trained model in the system — what it is, what it validates, "
         "and how well it performs. All metrics are quoted verbatim from the "
         "saved training logs; nothing is estimated.",
         size=10.5, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER,
         color=(0x44, 0x44, 0x44), space_after=14)

    # ── Model inventory summary ──
    heading(doc, "Model Inventory — 24 Models Presented", 1)
    lead(doc, "Two services own the ML stack: Aquavolt validates readings "
         "(4 models) and Aqua Twin predicts outcomes (20 models). This "
         "report covers the three live stations — murrel, catla, mud crab. "
         "The station3 multispecies-composite artifacts remain deployed as "
         "legacy (Gate-10 default routing) but are excluded here.")
    table(doc, [
        ["Layer", "Owner", "Models", "What it decides"],
        ["Validation — Gate 10 realism",
         "Aquavolt (Nithusan)",
         "3 RF classifiers (st1, st2, st4)",
         '"Is this sensor reading plausible for this species?"'],
        ["Virtual sensor",
         "Aquavolt (Vithusan)",
         "1 RF regressor",
         '"What is DO% saturation from pH + temperature alone?"'],
        ["Prediction — station suite",
         "Aqua Twin (Sathurshan)",
         "8 models — st1/st2: RF+NN+LSTM · st4: RF+LSTM",
         '"What happens to pond state under this scenario?"'],
        ["Prediction — tropical suite",
         "Aqua Twin (Sathurshan)",
         "10 RF models (one per tropical species)",
         "Species-aware prediction for non-station species"],
        ["Prediction — auxiliaries",
         "Aqua Twin (Sathurshan)",
         "fish_behavior + water_quality",
         "Stress/behavior classification and quality risk"],
    ], widths=[1.5, 1.4, 1.9, 2.2])
    caption(doc, "24 trained model binaries presented · deployed to two "
            "Railway volumes (Aquavolt /app/models, aqua-twin-be "
            "/app/ml_models/artifacts).")

    divider(doc)

    # ═══════════════ PART A — THE 4 STATIONS ═══════════════
    heading(doc, "Part A — The Three Stations", 1)
    lead(doc, "Each station is one real pond with one stocked species, one "
         "trained model suite, and one realism classifier. Stations 1–2 use "
         "61,751 rows of real Guntur telemetry (Feb 2022 – Jan 2023); "
         "station 4 is the mud-crab pond built from 6,705 external real rows "
         "+ 8,294 generated diurnal-walk rows (14,999 total).")

    heading(doc, "A.1 — Station profiles and training data", 2)
    table(doc, [
        ["Station", "Species", "Rows", "Data source", "Model suite"],
        ["station1", "Murrel (Channa striata)", "30,028",
         "Guntur AP real telemetry", "RF + NN + LSTM"],
        ["station2", "Catla (Catla catla)", "31,723",
         "Guntur AP real telemetry", "RF + NN + LSTM"],
        ["station4", "Mud crab (Scylla spp.)", "14,999",
         "6,705 real (Bangladesh 4,552 + Indonesia 2,153) + 8,294 generated",
         "RF + LSTM"],
    ], widths=[0.8, 1.7, 0.7, 2.6, 1.4])
    caption(doc, "Station 4 omits the NN variant — the mud-crab frame is "
            "primarily real-anchored walks, so only the RF + LSTM pair "
            "survived to deployment.")

    heading(doc, "A.2 — Measured parameter bands (training data means)", 2)
    table(doc, [
        ["Parameter", "station1 murrel", "station2 catla",
         "station4 mud crab"],
        ["Temperature °C", "24.7 mean · 20.3–28.7 optimal",
         "25.7 · 21.7–29.4", "26.7 · 25.0–28.1"],
        ["pH", "6.63 · 5.70–7.55", "6.86 · 5.84–7.86", "7.46 · 7.00–7.80"],
        ["Dissolved O₂ mg/L", "9.56 · 6.60–12.59", "9.41 · 6.20–12.87",
         "7.03 · 6.67–7.37"],
        ["Ammonia (TAN) mg/L", "0.095 · 0.023–0.095", "0.121 · 0.025–0.100",
         "0.083 · 0.065–0.096"],
        ["Turbidity NTU", "36.2 · 21.9–36.3", "49.1 · 22.6–37.5",
         "25.0 · 10.0–30.1"],
        ["Nitrate mg/L", "26.2 · 12.0–32.0", "30.2 · 13.2–34.9",
         "1.99 · 1.73–2.26"],
    ], widths=[1.5, 1.8, 1.8, 1.8])
    caption(doc, "Values = mean · optimal band from each station's "
            "*_thresholds.json. Station4 mud crab is narrow-banded and "
            "pH-stable with far lower nitrate — a different chemistry "
            "regime, which is why it gets its own realism model.")

    heading(doc, "A.3 — Station model performance (next-step regression)", 2)
    lead(doc, "All eight deployed models were re-evaluated on their own "
         "chronological 20% holdout (same protocol the trainer used: "
         "temporal split, no shuffle). R² near/below 0 = no better than "
         "predicting the mean. Station4's RF is the best predictor in the "
         "suite (overall R² = 0.92) — honest caveat: 55% of its frame is "
         "generated diurnal walk, so its structure is easier to learn.")
    table(doc, [
        ["Model", "DO", "pH", "Temp", "NH₃", "Turb.", "Nitrate", "Overall R²"],
        ["st1 RF", "−0.00", "−0.01", "−0.00", "−0.01", "−0.00", "0.00", "−0.00"],
        ["st1 NN", "−0.03", "−0.06", "−0.07", "−0.38", "−0.09", "−0.04", "−0.11"],
        ["st1 LSTM", "−0.00", "−0.01", "−0.01", "−36.1*", "−0.00", "−0.00", "−6.02"],
        ["st2 RF", "0.52", "0.49", "0.40", "−0.07", "−1.32", "0.60", "0.10"],
        ["st2 NN", "0.32", "0.47", "−0.13", "0.27", "−0.96", "0.50", "0.08"],
        ["st2 LSTM", "−0.00", "−0.00", "−0.00", "−0.31", "−0.00", "−0.00", "−0.05"],
        ["st4 RF", "0.80", "1.00", "0.99", "0.96", "0.99", "0.80", "0.92"],
        ["st4 LSTM", "0.68", "0.60", "0.91", "0.12", "1.00", "0.68", "0.66"],
    ], widths=[0.9, 0.65, 0.65, 0.65, 0.7, 0.65, 0.7, 0.9])
    caption(doc, "R² per target (last column = overall) from the deployed "
            "artifacts — eval_station_models.py, station_metrics.json. "
            "*st1 LSTM ammonia R² = −36.1 (off-scale outlier). Station4's "
            "RF is near-perfect on the smooth generated walk; station1 "
            "murrel stays at baseline across every model type.")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "station_r2_heatmap.png"),
           caption_text="R² heatmap — station4's column is solid green "
           "across all six targets; stations 1–2 predict only DO/pH/"
           "temp/nitrate partially, and turbidity fails on real data.")

    heading(doc, "A.4 — What the station models are used for", 2)
    bullet(doc, "The ScenarioScreen 'what-if' engine — feeding changes, "
           "aeration failures, overstocking — runs scenario_predictor.py "
           "which loads the station's models and projects next-state values.",
           bold_prefix="Purpose: ")
    bullet(doc, "LSTM preferred at inference, RF fallback, NN as secondary "
           "reference — implemented as a priority chain keyed by stationId.",
           bold_prefix="Inference order: ")
    bullet(doc, "Each prediction carries the station's speciesKey "
           "(murrel / catla / mudcrab) so risk scoring and "
           "recommendations are species-aware.",
           bold_prefix="Species binding: ")

    divider(doc)

    # ═══════════════ PART B — GATE 10 REALISM CHECK ═══════════════
    heading(doc, "Part B — Gate 10: ML Realism Check", 1)
    lead(doc, "Rules 1–9 catch faults you can name. Gate 10 is a per-species "
         "Random Forest trained on real pond data plus generated fault "
         "shapes — it answers what rules can't: 'does this reading behave "
         "like a real pond reading?'")

    heading(doc, "B.1 — How it validates", 2)
    bullet(doc, "Receives a reading that survived gates 1–9 plus the "
           "previous accepted baseline — features "
           "[pH, temp, hour, d_pH, d_temp]. No baseline → gate skipped "
           "(fail-open).", bold_prefix="Input: ")
    bullet(doc, "Species routes to the right model — murrel→station1, "
           "catla→station2, mudcrab/scylla→station4. Unmapped species "
           "fall back to a legacy composite profile (deployed but "
           "excluded from this report).",
           bold_prefix="Routing: ")
    bullet(doc, "RandomForestClassifier(200) → predict_proba → realism "
           "score 0.00–1.00. Zones: <0.20 reject (ml_unrealistic), "
           "0.20–0.44 flag (low_confidence, kept+tagged), ≥0.45 accept.",
           bold_prefix="Verdict: ")
    bullet(doc, "6 fault shapes in the negative class — out-of-range 25% · "
           "spike 20% · stuck 12% · divergence 15% · species-mismatch 13% · "
           "noise 15% — trained balanced 50/50.",
           bold_prefix="Trained to catch: ")

    heading(doc, "B.2 — Performance (held-out 20%)", 2)
    table(doc, [
        ["Station / Species", "Accuracy", "Precision", "Recall", "F1",
         "Confusion [unreal, real]"],
        ["station1 · Murrel", "0.954", "0.95", "0.96", "0.95",
         "[[6540, 305], [321, 6525]]"],
        ["station2 · Catla", "0.956", "0.96", "0.95", "0.96",
         "[[6852, 332], [300, 6885]]"],
        ["station4 · Mud crab", "0.984", "0.98", "0.99", "0.98",
         "[[4331, 50], [94, 4287]]"],
    ], widths=[1.7, 0.8, 0.8, 0.7, 0.6, 2.4])
    caption(doc, "Metrics for the 'unrealistic' class — the one the gate "
            "must catch. Mud crab is best (0.984) because its band is the "
            "narrowest and its faults are most distinctive. Source: "
            "models/realism/realism_training_log.txt.")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "gate10_confusion.png"),
           caption_text="Confusion matrices for the three realism "
           "classifiers — diagonal dominance in every pond, with the "
           "strongest separation on station4 mud crab.")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "gate10_metrics.png"),
           caption_text="Accuracy / precision / recall / F1 side-by-side — "
           "all three stations clear 0.95 on the 'unrealistic' class.")

    heading(doc, "B.3 — Feature importance (what the model judges)", 2)
    table(doc, [
        ["Feature", "st1", "st2", "st4"],
        ["d_temp (Δ temperature)", "0.33", "0.33", "0.31"],
        ["d_ph (Δ pH)", "0.28", "0.27", "0.44"],
        ["temperature", "0.18", "0.21", "0.12"],
        ["pH", "0.17", "0.17", "0.13"],
        ["hour", "0.03", "0.02", "0.01"],
    ], widths=[2.4, 1.2, 1.2, 1.2])
    caption(doc, "The two delta features carry 0.56–0.75 combined weight — "
            "the model scores plausibility of movement, not absolute "
            "levels. That's why it needs the previous baseline and why "
            "a first reading is skipped rather than judged.")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "gate10_feature_importance.png"),
           caption_text="Feature-importance heatmap — d_temp and d_ph own "
           "the decision; raw level features matter far less, and 'hour' "
           "barely registers.")

    heading(doc, "B.4 — Live production results (verified on Railway)", 2)
    table(doc, [
        ["Input", "Score", "Verdict"],
        ["Murrel pond, stable pH 7.2→7.2", "0.96", "ACCEPT — realistic"],
        ["Mud crab, pH 8.0 edge-of-band", "0.38",
         "FLAG — low_confidence, kept + tagged"],
        ["Catla, absurd pH 14.5 / 95 °C", "0.00",
         "REJECT — ml_unrealistic"],
    ], widths=[2.6, 0.7, 3.0])
    caption(doc, "Real scores from the deployed aquavolt-backend "
            "/api/realism-check endpoint — the marginal 0.38 mud-crab case "
            "is the gate working exactly as designed: suspicious but not "
            "necessarily bad.")

    heading(doc, "B.5 — Fail-open design", 2)
    para(doc, "Every failure path returns a null verdict and skips the gate "
         "— missing joblib, absent model file, spawn error, no baseline, "
         "or 3-second timeout. A dropped model can never drop a good "
         "reading. ML augments the rules; it never gates alone.",
         size=10.5)

    divider(doc)

    # ═══════════════ PART C — VIRTUAL DO ═══════════════
    heading(doc, "Part C — Virtual DO Sensor", 1)
    lead(doc, "The hardware measures only pH + temperature. The virtual "
         "sensor estimates DO% saturation from those two using a tuned "
         "Random Forest — a third parameter for free, labeled "
         "virtual_sensor so it's never confused with a real probe.")

    heading(doc, "C.1 — Why it's physically legitimate", 2)
    bullet(doc, "Temperature sets the hard ceiling via Henry's law — "
           "sat(T) = 14.76 − 0.41T + 0.0085T² converts DO% to mg/L with "
           "pure physics.", bold_prefix="Physics: ")
    bullet(doc, "pH tracks the biology — photosynthesis consumes CO₂ → "
           "raises pH while producing O₂; respiration does the reverse. "
           "The Pearson/Spearman correlations are real: O₂↔temp −0.66/−0.72, "
           "O₂↔pH +0.44/+0.47.", bold_prefix="Correlation: ")

    heading(doc, "C.2 — Model comparison (5-fold CV, n=118)", 2)
    table(doc, [
        ["Rank", "Model", "R²", "RMSE", "MAE", "MAPE"],
        ["1 — deployed", "Random Forest (tuned)", "0.5751", "2.931",
         "1.709", "1.90%"],
        ["2", "Voting Regressor (top-3)", "0.5481", "3.023",
         "2.318", "2.58%"],
        ["3", "LightGBM (tuned)", "0.4981", "3.186", "2.605", "2.90%"],
        ["4", "XGBoost (tuned)", "0.4925", "3.204", "2.671", "2.97%"],
        ["5", "Stacking (top-3 + Ridge)", "−0.4280", "5.374",
         "4.860", "5.43%"],
    ], widths=[1.0, 2.4, 0.8, 0.8, 0.8, 0.8])
    caption(doc, "Tuned RF wins on a small, coarse-target dataset. Stacking "
            "collapsed (negative R²) — a documented failure mode of meta-"
            "learners on n=118. Features: [Temp, pH, Temp², pH², T×pH]. "
            "Source: report/ml_pipeline_full_log.txt + "
            "virtual_do_sensor_ml_report.md.")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "virtualdo_comparison.png"),
           caption_text="Five-model benchmark — the tuned Random Forest "
           "leads on both R² and RMSE; the stacking ensemble fails "
           "outright on this dataset size.")

    heading(doc, "C.3 — Operating envelope and the tropical fallback", 2)
    bullet(doc, "Trained on RAS data at 28–33 °C / pH 6.6–7.5 — the "
           "only regime where the RF is trustworthy.",
           bold_prefix="Valid range: ")
    bullet(doc, "The target is quasi-categorical (only {85, 90, 95}% in "
           "the data) — R²/RMSE must be read in that light; the model "
           "was explicitly flagged in the report for this.",
           bold_prefix="Coarse target: ")
    bullet(doc, "predict.py uses the RF only below 20 °C; above that the "
           "physics clamp DO% = 85 − |pH−7|·5 runs — and the mg/L "
           "conversion via sat(T) always applies.",
           bold_prefix="Fallback: ")
    figure(doc, os.path.join(ROOT, "docs", "diagrams", "models",
                             "virtualdo_pred_vs_actual.png"),
           caption_text="Proof the envelope matters — running the model on "
           "the local RAS O₂ rows (all at 10.5–14.6 °C, outside the "
           "28–33 °C training regime) makes it saturate at its ~94 % "
           "ceiling for every input. The tropical fallback exists precisely "
           "for this case.")

    divider(doc)

    # ═══════════════ PART D — USAGE MAP + LIMITATIONS ═══════════════
    heading(doc, "Part D — What Every Model Is Used For", 1)
    table(doc, [
        ["Model", "Layer", "Input", "Output / Purpose"],
        ["realism_station1/2/4", "Gateway Gate 10",
         "[pH, temp, hour, d_pH, d_temp] + baseline",
         "Realism score 0–1 → reject / flag / accept"],
        ["virtual_do_regressor", "Aquavolt edge",
         "[Temp, pH, Temp², pH², T×pH]",
         "DO% saturation → DO mg/L via sat(T)"],
        ["station1/2/4 RF/NN/LSTM", "Twin scenario engine",
         "30 engineered features per station",
         "Next 20-min pond state under scenario adjustments"],
        ["tropical_* ×10", "Twin species predictor",
         "Pond state + species key",
         "Next-state values for non-station species"],
        ["fish_behavior", "Twin behavior",
         "Pond state + feed schedule",
         "Stress index, feeding response, behavior label"],
        ["water_quality", "Twin quality",
         "Pond state vector",
         "Risk classification for /predict/water-quality"],
    ], widths=[1.6, 1.5, 2.1, 2.1])

    heading(doc, "Honest limitations (things the numbers admit)", 2)
    bullet(doc, "Station RF/NN R² is weak-to-negative on pH, turbidity, "
           "ammonia and nitrate — on real Guntur data the models honestly "
           "can't predict those next-step from state alone. DO is the "
           "only consistently predictable target on station2.",
           bold_prefix="Prediction accuracy: ")
    bullet(doc, "The inference chain prefers LSTM but fresh eval shows "
           "st1/st2 LSTMs underperform their RFs — and on station4 the "
           "deployed LSTM (0.66) trails the deployed RF (0.92). The "
           "priority order is a config choice, not a performance ranking.",
           bold_prefix="LSTM vs RF: ")
    bullet(doc, "Tropical, fish_behavior and water_quality metrics were "
           "printed at train time but never persisted — the scripts "
           "report them, the repo doesn't save them.",
           bold_prefix="Missing persisted metrics: ")
    bullet(doc, "Virtual DO was trained on only 118 rows with a 3-level "
           "target — R²=0.5751 is honest, not impressive, and the report "
           "says exactly that.", bold_prefix="Virtual DO caveats: ")
    bullet(doc, "Station4 mud crab is 45% real-anchored — 6,705 of 14,999 "
           "rows are real; the rest is generated diurnal walk because no "
           "public crab time-series exists. Its R²=0.92 partly reflects "
           "that synthetic smoothness.", bold_prefix="Mud crab data: ")
    bullet(doc, "station3 (multispecies composite) is excluded per "
           "presentation scope — its artifacts remain deployed because "
           "Gate-10 default routing still maps unmapped species to it.",
           bold_prefix="Legacy station3: ")

    # ── Footer ──
    divider(doc)
    para(doc, "Generated from the saved training logs plus a fresh "
         "deployed-model evaluation (tools/eval_station_models.py → "
         "station_metrics.json) — every number is either verbatim from a "
         "log or measured against the artifacts on disk.",
         size=9.5, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER,
         color=(0x66, 0x77, 0x88), space_after=0)

    doc.save(OUT_PATH)
    print(f"saved {OUT_PATH}")

    os.makedirs(os.path.dirname(PUBLIC_PATH), exist_ok=True)
    shutil.copy2(OUT_PATH, PUBLIC_PATH)
    print(f"copied to {PUBLIC_PATH}")


if __name__ == "__main__":
    build()
