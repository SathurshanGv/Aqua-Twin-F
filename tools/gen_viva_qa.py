#!/usr/bin/env python3
"""
gen_viva_qa.py
Generates docs/presentation/VIVA_QA.docx — a Q&A-style viva preparation
document answering 19 questions across three sections:

  Part A — Species Behaviour Simulation & Machine Learning (Q1–Q8)
  Part B — Datasets, Multi-Species Modelling & Strategy (Q1–Q10)
  Part C — Technologies Used (one comprehensive question)

All answers are grounded in the actual AquaTwin codebase — real file paths,
real algorithms, real dataset names, real metrics.

Usage:  python tools/gen_viva_qa.py
"""

import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, ".."))
OUT_PATH = os.path.join(ROOT, "docs", "presentation", "VIVA_QA.docx")


# ─────────────────────────── helpers ───────────────────────────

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


def question(doc, num, text):
    p = doc.add_paragraph()
    r = p.add_run(f"Q{num}. ")
    r.bold = True
    r.font.size = Pt(13)
    r.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)
    r2 = p.add_run(text)
    r2.bold = True
    r2.font.size = Pt(13)
    r2.font.color.rgb = RGBColor(0x0B, 0x25, 0x36)
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after = Pt(4)
    return p


def short_answer(doc, text):
    """Bold one-line 'short answer' that leads each response."""
    p = doc.add_paragraph()
    r = p.add_run("Short answer — ")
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
    r.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(4)
    return p


def code(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.3)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    r.font.name = 'Consolas'
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(0x33, 0x33, 0x33)
    p._p.get_or_add_pPr().append(
        parse_xml(f'<w:shd {nsdecls("w")} w:fill="F5F5F5"/>'))
    return p


def part_title(doc, text, sub=None):
    doc.add_page_break()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.bold = True
    r.font.size = Pt(18)
    r.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)
    p.paragraph_format.space_before = Pt(12)
    if sub:
        p2 = doc.add_paragraph()
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r2 = p2.add_run(sub)
        r2.italic = True
        r2.font.size = Pt(11)
        r2.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
    doc.add_paragraph()


# ─────────────────────────── cover ───────────────────────────

def cover(doc):
    for _ in range(5):
        doc.add_paragraph()
    para(doc, "FACULTY OF COMPUTING", 14, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "Final Year Research Project — Viva Preparation",
         11, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_paragraph(); doc.add_paragraph()
    para(doc, "AquaTwin — Viva Q&A Handbook", 24, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc,
         "Detailed answers to likely examiner questions on species behaviour, "
         "datasets, machine-learning models and the technology stack",
         12, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_paragraph(); doc.add_paragraph(); doc.add_paragraph()
    para(doc, "Vithusan J · Nithusan · Sathurshan V", 14, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "2026", 11, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_paragraph()
    para(doc, "All answers verified against the actual codebase — real file "
              "paths, algorithms, datasets and metrics.",
         9, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER,
         color=(0x88, 0x88, 0x88))


# ═════════════════════════ PART A ═════════════════════════

def part_a(doc):
    part_title(doc, "Part A — Species Behaviour Simulation & Machine Learning",
               "How the animals respond to live data inside the twin")

    # ── Q1 ──
    question(doc, "A1", "Real-Time Species Behaviour — how do species adapt to "
             "changes in real-time water-quality data in our simulation system? "
             "Is there a trained ML model used to simulate their behaviour?")
    short_answer(doc, "Both — but they're different things. The animated tank "
        "simulation is a rule-based species-behaviour classifier (not ML). "
        "A separate trained Random Forest predicts the quantitative stress "
        "index. The simulation runs the first for instant visuals and the "
        "second for numerical predictions.")

    para(doc, "The distinction examiners will probe is between the visual "
        "simulation and the behaviour prediction — they are two different "
        "systems deliberately designed that way.")

    heading(doc, "A1.1  The visual simulation — classifyBehavior() (rule-based)", 2)
    para(doc, "File: Aquavolt/frontend/src/components/speciesConfig.ts → ported "
        "to aqua-twin-FE/src/constants/aquavoltSpecies.ts")
    para(doc, "classifyBehavior(species, predictedDo%, temperature, pH) returns "
        "a three-state classification:")
    code(doc, """if (predictedDo < species.criticalDo)                    return 2;  // Critical
if (predictedDo < species.optimalDo ||
    temp outside species.tempRange ||
    pH outside species.phRange)                           return 1;  // Mild Stress
                                                          return 0;  // Healthy""")
    para(doc, "Every sensor:update socket event (~20 s real, ~5 s simulated) "
        "re-runs classifyBehavior → the AquaTank/AdvancedTank component "
        "retargets each creature's Y-position, swim speed and colour:")
    caption(doc, "Table A1: Behaviour-state → tank response mapping")
    table(doc, [
        ["State", "Depth behaviour", "Speed", "Colour"],
        ["Healthy (0)", "Species healthyPosition (top → deep-bottom)", "1.0×", "Emerald"],
        ["Mild Stress (1)", "STRESS_POSITIONS[type] = 78% — sink/pace", "2.0×", "Amber"],
        ["Critical (2)", "CRITICAL_POSITIONS[type] = 5% — surface gasping", "0.5×", "Red"],
    ], widths=[1.2, 2.6, 0.9, 1.0])
    for b in [
        ("10 species configured — ", "each with optimalDo, criticalDo, tempRange, phRange and healthyPosition (e.g., catla top-mid 30%, mudcrab deep-bottom 88%)."),
        ("Type-specific postures — ", "fish sink to the bottom under stress, shrimp and crab pace the walls; all types rush to the surface under critical DO — the real gasping behaviour of hypoxia."),
        ("Deliberately rule-based — ", "it must be instant (re-rendered every reading) and interpretable (every posture maps to a biological reason an examiner can trace)."),
    ]:
        bullet(doc, b[1], bold_prefix=b[0])

    heading(doc, "A1.2  The behaviour prediction — fish_behavior_model (trained ML)", 2)
    para(doc, "Files: ml_models/train_fish_behavior_model.py → artifacts/"
        "fish_behavior/fish_behavior_model.joblib + _scaler.joblib "
        "(artifacts exist and load at runtime).")
    caption(doc, "Table A2: The trained behaviour model")
    table(doc, [
        ["Aspect", "Detail"],
        ["Algorithm", "RandomForestRegressor → stress_index (0–1)"],
        ["Features (9)", "ph, dissolved_oxygen, ammonia, temperature, turbidity, nitrate, salinity, dailyRationGrams, feedingTimesPerDay"],
        ["Training data", "Unified Pondsdata (training_sample_10k.csv) + engineered defaults for feed fields"],
        ["Labels", "Computed by the rule-engine stress functions — the RF learns the weighted-stress dynamics"],
        ["Runtime", "fish_behavior_predictor.py: ML → falls back to identical rule engine if artifacts missing"],
    ], widths=[1.4, 4.5])

    para(doc, "", space_after=2)
    p = para(doc, "Viva-safe phrasing: ", 11)
    r = p.add_run("Viva-safe phrasing: ")
    r.bold = True
    p2 = doc.paragraphs[-1]
    para(doc, '"The visual simulation is a deterministic species-behaviour '
        'model from aquaculture literature — not ML — because it must be '
        'instant and interpretable. The trained behaviour model predicts the '
        'stress index quantitatively. The Simulation Lab runs both: sliders '
        'drive the classifier instantly, the trained models compute the '
        'parameter deltas."', 11, italic=True)

    # ── Q2 ──
    question(doc, "A2", "Trained Models and Their Purposes — how many ML models "
             "were trained, what does each do, and which algorithms were used?")
    short_answer(doc, "25 trained artifacts in 6 families — one virtual-sensor "
        "regressor, four realism classifiers, eight station forecasters "
        "(RF+LSTM), ten tropical scenario models, one behaviour model, one "
        "water-quality forecaster.")
    caption(doc, "Table A3: Complete trained-model inventory")
    table(doc, [
        ["#", "Model artifact", "Algorithm", "Purpose", "Trainer"],
        ["1", "virtual_do_regressor.pkl", "RandomForestRegressor",
         "Virtual DO sensor: (temp, pH, temp², pH², temp×pH) → DO% — replaces a physical DO probe", "Vithusan"],
        ["4", "realism_station{1–4}.joblib", "RandomForestClassifier (200)",
         "Gate 10: is {pH, temp, hour, ΔpH, Δtemp} plausible for this station's species?", "Nithusan"],
        ["4", "station{N}_rf_model.joblib", "MultiOutputRegressor(RF, 200)",
         "Next-state forecast: 26 features → 6 *_next targets", "Sathurshan"],
        ["4", "station{N}_lstm_model.h5", "Stacked LSTM (128→64, Dropout 0.2)",
         "Same targets via a 6-timestep sequence (2 h @ 20 min)", "Sathurshan"],
        ["10", "tropical_{species}_rf.joblib", "MultiOutputRegressor(RF, 200, depth 12)",
         "Scenario prediction per display species: 11 features → 5 next-state params", "Vithusan + Sathurshan"],
        ["1", "fish_behavior_model.joblib", "RandomForestRegressor",
         "Pond state → stress index → feeding response / FCR / alerts", "Sathurshan"],
        ["1", "water_quality_model.joblib", "RF regressor",
         "/predict/water-quality next-state + risk + anomalies", "Sathurshan"],
    ], widths=[0.35, 1.7, 1.6, 2.4, 1.0])

    heading(doc, "A2.1  Station forecaster architecture detail", 2)
    bullet(doc, "26 engineered features → MultiOutputRegressor predicting "
        "[do_next, ammonia_next, ph_next, temperature_next, turbidity_next, nitrate_next].", bold_prefix="RF path: ")
    bullet(doc, "SEQ_LENGTH=6 → (batch, 6, 7) sequences; LSTM(128, return_sequences=True) → Dropout(0.2) → LSTM(64) → Dense(64, relu) → Dense(6); Adam+MSE, EarlyStopping patience 20, 100 epochs, batch 64.", bold_prefix="LSTM path: ")
    bullet(doc, "Tropical RF → station LSTM → station RF → physics rules — the predictor picks the best available model per call.", bold_prefix="Runtime priority: ")
    bullet(doc, "Every predictor uses USE_ML_MODEL — missing artifact → heuristic → mock. Nothing dead-ends.", bold_prefix="Fallbacks: ")

    # ── Q3 ──
    question(doc, "A3", "Purpose of the Training Dataset — what does each "
             "dataset do, and which problem does it solve?")
    short_answer(doc, "Five real datasets, each solving a distinct gap — "
        "temporal coherence (Guntur), species coverage (crustacean), DO "
        "ground-truth (RAS), rule-engine distillation (synthetic), fault "
        "taxonomy (generated negatives).")
    caption(doc, "Table A4: Dataset → problem solved")
    table(doc, [
        ["Dataset", "Rows", "Problem it solves"],
        ["Guntur Pondsdata (Ponds data.csv + Ponds.csv → unified v2)", "74,759 + 18,102 → 92,691",
         "Only real temporally-coherent 20-min telemetry → trains station1–3 forecasters' lag/trend features + realism positives. Ponds1/Fish Ponds/Aquaponds skipped — duplicates, no timestamps, different calibration."],
        ["mudcrab_source.csv (Bangladesh 4,552 + Zenodo Indonesia 2,153)", "6,705",
         "Real crustacean anchors — no public crab time-series exists → anchor a generated 15,000-row diurnal frame → station4 RF/LSTM + mudcrab realism."],
        ["RAS production cycles 2–5", "476",
         "Trained the virtual-DO regressor — cold-water (5–20 °C) data → the reason the tropical fallback exists."],
        ["Rule-engine synthetic (1,000 × 10 species via predict_rules)", "10,000",
         "Tropical scenario models learn the physics engine's causal dynamics; mudcrab variant bootstraps states from the real 6,705-row pool."],
        ["Generated negatives", "≈ positives",
         "Realism classifiers learn the fault taxonomy: out-of-range, spikes, stuck, divergence, species-mismatch, noise."],
        ["ThingSpeak archive", "51,841",
         "NOT training — live ingestion + history."],
        ["PANGAEA 971247", "experimental",
         "NOT training — validates generated Scylla bands are physiologically plausible."],
    ], widths=[2.4, 1.4, 3.0])

    # ── Q4 ──
    question(doc, "A4", "Dataset Columns and Their Significance — what does each "
             "column mean and why is it necessary?")
    caption(doc, "Table A5: Raw Pondsdata columns (renamed in build_from_pondsdata.py)")
    table(doc, [
        ["Source column", "Renamed", "Significance"],
        ["Date + Time", "timestamp", "Ordering — required for lag/rolling/trend; without it rows are only snapshots"],
        ["station", "station_id", "Species split — murrel / catla / multispecies have different optimal bands"],
        ["PH", "ph", "Core predictor + target"],
        ["TEMP", "temperature", "Drives DO saturation + metabolic rate"],
        ["DO", "dissolved_oxygen", "Most lethal parameter"],
        ["AMMONIA(mg/l)", "ammonia", "Toxicity proxy"],
        ["TURBIDITY", "turbidity", "Feeding visibility + photosynthesis"],
        ["NITRATE(PPM)", "nitrate", "Eutrophication / productivity"],
        ["MANGANESE(mg/l)", "manganese", "Bottom-water redox indicator"],
        ["label", "health_label", "Original pond-state label (kept, not a target)"],
    ], widths=[1.6, 1.6, 3.6])
    caption(doc, "Table A6: Engineered columns (~50 total)")
    table(doc, [
        ["Group", "Columns", "Why necessary"],
        ["Lag", "{param}_lag1 / lag3 / lag6 / lag18 (20 m / 1 h / 2 h / 6 h)", "Autocorrelation — chemistry is continuous; recent values predict next"],
        ["Rolling", "{param}_roll3_mean, _roll6_mean, _roll3_std", "Noise smoothing + volatility"],
        ["Trend", "ammonia_trend, do_trend, ph_trend, temperature_trend", "Direction of change — the most dangerous signal (falling DO)"],
        ["Interaction", "do_temp_ratio, ammonia_do_risk", "Physiological coupling — DO is temperature-bound; NH₃ toxicity is DO-modulated"],
        ["Temporal", "hour_of_day, day_of_week, is_daytime, is_dawn_dusk, month", "Diurnal photosynthesis — pH/DO swing with daylight"],
        ["Targets", "{param}_next ×6", "The label — the 20-min-ahead state"],
    ], widths=[1.0, 2.6, 3.2])
    para(doc, "Cleaning before features: hard physiological limits → NaN → "
        "per-station linear interpolation (≤3 steps = 1 h) → drop rows missing "
        "core params.")

    # ── Q5 ──
    question(doc, "A5", "Water-Quality Parameters — how many does the system "
             "use, and what are they?")
    short_answer(doc, "7 core parameters — temperature, pH, dissolved oxygen, "
        "ammonia, turbidity, nitrate, manganese. Two more (nitrite, salinity) "
        "appear in generic contexts.")
    caption(doc, "Table A7: Parameter usage split")
    table(doc, [
        ["Context", "Parameters"],
        ["Physical sensors", "2 — pH + temperature (the only real probes)"],
        ["Derived", "DO — via the virtual-DO model (no physical DO probe)"],
        ["Simulation Lab sliders", "5 — pH, temperature, DO, ammonia, turbidity"],
        ["Station models (input → targets)", "7 → 6 *_next columns"],
        ["Legacy/generic contexts", "+ nitrite, salinity (defaults 15.0 — no sensor)"],
    ], widths=[2.4, 4.0])

    # ── Q6 ──
    question(doc, "A6", "Equations for Calculating Parameters — are formulas "
             "used? Which, and how are they applied?")
    short_answer(doc, "Yes — twelve explicit formulas spanning sensor "
        "calibration, oxygen physics, composite scoring, and scenario deltas.")
    caption(doc, "Table A8: Every explicit equation in the system")
    table(doc, [
        ["#", "Formula", "Where applied"],
        ["1", "pH calibration: pH = −5.70·V_true + 21.34; V_true = 2·(ADC/4095·3.3)", "ESP32 — raw ADC → pH; the ×2 undoes the voltage divider"],
        ["2", "DO saturation: sat(T) = 14.76 − 0.41·T + 0.0085·T²", "doConversion.* + station4 builder — freshwater O₂ saturation vs °C"],
        ["3", "mg/L ↔ %: DO_mgL = (DO%/100)·sat(T)", "Same function, both directions"],
        ["4", "Tropical DO: DO% = clamp(85 − |pH−7|·5, 0, 100)", "predict.py when temp > 20 °C (RF out-of-distribution)"],
        ["5", "Readiness: 0.40·WQ + 0.20·sensorHealth + 0.15·connectivity + 0.15·config + 0.10·stability", "readinessService.ts"],
        ["6", "scoreParamContinuous: 100 in band → linear falloff to min−0.75·span / max+0.75·span", "Species-aware continuous readiness"],
        ["7", "Stress: 0.35·s_DO + 0.30·s_NH₃ + 0.20·s_T + 0.10·s_pH + 0.05·s_turb", "fish_behavior_predictor.py — also the RF's training label"],
        ["8", "FCR: base(1.4 pellet / 1.6 powder / 2.0 natural) × (1 + stress·0.8)", "Feeding forecast"],
        ["9", "Scenario deltas: aeration ±0.4·h→DO; feeding 0.03·Δf·period→NH₃; ΔT→ −0.2·ΔT DO, −0.05·ΔT pH", "predict_rules physics engine"],
        ["10", "Confidence: 0.9 − min(duration/24, 0.3) − min(n_adj·0.05, 0.2)", "Scenario confidence degrades with complexity"],
        ["11", "Sim diurnal: temp→29.5+0.9·sin(2π(h−14)/24); pH→8.0+0.2·sin(2π(h−15)/24)", "simSensor.js — peaks ~14:00/~15:00"],
        ["12", "AR(1) synthesis: v[t] = v[t−1] + N(0,0.15σ) + (μ−v[t−1])·0.03", "station4 chemistry fill"],
    ], widths=[0.35, 3.4, 3.0])

    # ── Q7 ──
    question(doc, "A7", "Recommendation System — how does it work when we "
             "adjust parameters, and how does it generate species-appropriate "
             "recommendations?")
    short_answer(doc, "A three-layer cascade — model predicts the change, a "
        "species-aware risk engine rates it, and a recommender converts it "
        "into actions; Gemini then produces a structured plan.")

    heading(doc, "A7.1  Layer 1 — Prediction (what will happen)", 2)
    para(doc, "POST /scenario/predict → scenario_predictor.py resolves a model "
        "in priority order:")
    bullet(doc, "if speciesKey matches a display species — 11 features (5 state + 5 adjustments + duration) → 5 predicted params.", bold_prefix="Tropical species RF: ")
    bullet(doc, "builds a (1, 6, 7) sequence from history lags.", bold_prefix="Station LSTM: ")
    bullet(doc, "26-feature vector → 6 next-state targets.", bold_prefix="Station RF: ")
    bullet(doc, "explicit causal deltas — aeration −6 h → DO −2.4 mg/L; feeding +20% → NH₃ +0.006·period; +ΔT → DO −0.2·ΔT, pH −0.05·ΔT.", bold_prefix="Physics rules: ")

    heading(doc, "A7.2  Layer 2 — Species-aware risk assessment", 2)
    para(doc, "_assess_param_risk_species scores each predicted parameter "
        "against that species' SPECIES_PROFILES band with graduated buffers:")
    caption(doc, "Table A9: Risk-band distances")
    table(doc, [
        ["Distance outside band", "Risk"],
        ["inside band", "low"],
        ["within +20% band", "medium"],
        ["within +40% band", "high"],
        ["beyond +40% band", "critical"],
    ], widths=[3.0, 2.0])
    para(doc, "overall_risk_species: ≥1 critical OR ≥2 high → critical; "
        "≥1 high → high; ≥2 medium → medium.")

    heading(doc, "A7.3  Layer 3 — Recommendation generation", 2)
    bullet(doc, "generate_recommendation_species → risk header (⚠ high-risk for Murrel / ⚡ monitor every 2 h / ✅ safe).", bold_prefix="Header: ")
    bullet(doc, "per-param species-specific lines — 'Increase aeration — oxygen is low for this species', water exchange for ammonia, pH compounds, shading for temperature.", bold_prefix="Lines: ")
    bullet(doc, "density phasing if stockDensityPercentChange > 20.", bold_prefix="Guard: ")
    bullet(doc, "0.9 → ≥0.5 as duration + complexity grow.", bold_prefix="Confidence: ")

    heading(doc, "A7.4  Gemini master plan + behaviour recommendations", 2)
    para(doc, "Full ScenarioResult → Gemini → structured plan (verdict, "
        "why-this-risk, 0–2 h actions, 24 h schedule, monitoring, contingency) "
        "→ pushed into the Advisor chat. The behaviour endpoint adds feeding "
        "actions: suspend/reduce ration 30–50 %, emergency aeration at DO < 5, "
        "20–30 % water exchange at NH₃ > 0.3, temperature-aware feeding windows "
        "(cold → 09:00–11:00; hot → 06:00–08:00), suggested ration 50–70 % of "
        "normal under stress.")
    para(doc, '"Same input, three levels of explanation: the model says what '
        'changes, the risk engine says how dangerous it is for this species, '
        'the recommender says what to do — and Gemini turns it into an ordered '
        'plan."', 11, italic=True)

    # ── Q8 ──
    question(doc, "A8", "How are the behaviours of different species represented "
             "in our simulation system using the dataset? Are separate ML models "
             "trained per species, or is it rule-based, or something else?")
    short_answer(doc, "A hybrid of three layers — literature-derived species "
        "profiles (representation), a shared rule-based classifier (instant "
        "visuals), and per-species trained scenario models + a trained "
        "stress-index model (learned predictions).")
    para(doc, "The honest architecture: no public dataset contains per-species "
        "behavioural labels paired with water-quality telemetry — so a true "
        "'train species behaviour from data' model was not possible. We "
        "built three cooperating layers instead:")
    caption(doc, "Table A10: The three-layer species representation")
    table(doc, [
        ["Layer", "What it is", "Trained?", "Data basis"],
        ["1. Species profiles (speciesConfig / SPECIES_PROFILES)", "10 species × {optimalDo, criticalDo, tempRange, phRange, healthyPosition}", "No — literature", "Aquaculture literature bands (vannamei, monodon, tilapia, seabass, mudcrab, scampi, milkfish, grouper, snapper, pearlspot)"],
        ["2. classifyBehavior()", "Shared rule-based classifier — species profile × live state → 0/1/2", "No — deterministic", "Thresholds from layer 1"],
        ["3a. tropical_{species}_rf (×10)", "Per-species scenario RF — predicts next-state under adjustments", "YES — RF", "Rule-engine synthetic data; mudcrab bootstrapped from real 6,705 crustacean rows"],
        ["3b. fish_behavior_model", "Stress-index regressor → feeding response/FCR", "YES — RF", "Unified Pondsdata + engineered labels"],
        ["3c. station{N}_rf/lstm (×4)", "Per-station next-state dynamics (murrel, catla, multispecies, mudcrab)", "YES — RF + LSTM", "Guntur telemetry + generated crab frame"],
    ], widths=[1.7, 2.4, 1.1, 2.2])
    para(doc, "So: the tank adapts instantly via rules; the numbers adapt via "
        "trained models; and the species-appropriate bands come from "
        "literature — a hybrid precisely because the ideal multi-species "
        "behaviour dataset does not exist (see Part B).")


# ═════════════════════════ PART B ═════════════════════════

def part_b(doc):
    part_title(doc, "Part B — Datasets, Multi-Species Modelling & Strategy",
               "The questions examiners ask when they dig into the data story")

    # ── B1 ──
    question(doc, "B1", "General vs Multi-Species Datasets — what's the "
             "difference, and how are they used in our system?")
    short_answer(doc, "A general dataset records pond conditions without "
        "species-attributed behavioural responses; a multi-species dataset "
        "would need synchronized per-species observations under shared "
        "conditions — which is what our system approximates with station labels.")
    para(doc, "")
    caption(doc, "Table B1: The three dataset grades")
    table(doc, [
        ["Grade", "What it contains", "In our system"],
        ["General / aggregate", "Telemetry + water chemistry, no species attribution — e.g., Fish Ponds.csv, IoTPond*.csv", "Used for band calibration + realism positives"],
        ["Station-labelled", "Telemetry split by pond, each pond = one species — e.g., Pondsdata station1 (murrel), station2 (catla)", "Trains per-station forecasters + realism"],
        ["True multi-species cohabitation", "Multiple species in ONE pond with per-species behaviour labels under shared conditions", "Does not exist publicly — this is the research gap (see B8)"],
    ], widths=[1.7, 3.0, 2.2])
    para(doc, "Our Pondsdata is station-labelled, not multi-species — each "
        "station is a monoculture. That distinction is exactly why the "
        "behaviour layer is profile-driven rather than learned.")

    # ── B2 ──
    question(doc, "B2", "Are there existing ML models designed to simulate "
             "multi-species behaviour under changing water quality?")
    short_answer(doc, "Not in the deployable sense — published aquaculture "
        "behaviour models are single-species (salmon, shrimp); multi-species "
        "coexistence models exist only in ecology (Lotka–Volterra, "
        "agent-based) and not as trained pond-scale ML.")
    para(doc, "The literature splits into two camps:")
    bullet(doc, "single-species response curves — DO/temp/pH tolerance tables and growth models per species (what speciesConfig encodes).", bold_prefix="Aquaculture ML: ")
    bullet(doc, "Lotka–Volterra and agent-based coexistence models — theoretical population dynamics, not trained on pond telemetry and not deployable.", bold_prefix="Ecology: ")
    para(doc, "No published model answers 'how do N species each respond to the "
        "same water-quality time-series in one pond' — because no dataset "
        "supports it (B8).")

    # ── B3 ──
    question(doc, "B3", "How does our system determine each species' behaviour "
             "under real-time parameter changes — separate models, one "
             "multi-species model, rule-based, or combination?")
    short_answer(doc, "Combination — a shared rule engine for instant posture "
        "classification, per-species scenario RF models for predictions, and "
        "a single trained stress-index model for behaviour quantification.")
    para(doc, "")
    caption(doc, "Table B2: The three mechanisms and when each runs")
    table(doc, [
        ["Mechanism", "Runs when", "Species-specific?"],
        ["classifyBehavior (rules)", "Every reading — instant tank reaction", "Yes — via the species profile parameter"],
        ["tropical_{species}_rf", "Scenario Lab what-ifs — per-species next-state", "Yes — a dedicated model per species"],
        ["fish_behavior_model", "/predict/fish-behavior — stress index, feeding", "Partially — trained on one species' bands (vannamei) as a baseline, applied across"],
        ["station{N}_rf/lstm", "Per-pond forecast — murrel/catla/multispecies/mudcrab", "Yes — station = species"],
    ], widths=[1.8, 2.8, 2.2])
    para(doc, "The shared rule engine is the presentation layer; the per-"
        "species models are the learned layer; the profiles are the contract "
        "between them.")

    # ── B4 ──
    question(doc, "B4", "Dataset Requirements — what data would a true "
             "multi-species model need? Does it need all species under the "
             "same conditions?")
    short_answer(doc, "Yes — synchronized water-quality telemetry PLUS "
        "per-species behavioural observations (feeding, activity, posture, "
        "mortality) in the same pond, logged at the same cadence.")
    para(doc, "A trainable multi-species dataset would need:")
    for b in [
        "Shared environmental context — the full water-quality vector at every timestep (same pond, same conditions).",
        "Per-species responses at that timestep — feeding rate, swim activity, depth, oxygen-seeking posture, FCR, mortality.",
        "Interaction terms — because species A's waste affects species B's response (a crab and a fish see the same DO differently).",
        "Long-duration runs — seasonal + diurnal coverage, not snapshots.",
        "Enough scale — >10k rows is a floor; our 92k Guntur rows show what's needed just for three monocultures.",
    ]:
        bullet(doc, b)
    para(doc, "None of the public datasets meet all five — which is why our "
        "system substitutes species profiles + rule-based response + "
        "real-anchored generated frames.")

    # ── B5 ──
    question(doc, "B5", "Model Training and Prediction — given a multi-species "
             "dataset, how should the model be trained, and which algorithms "
             "fit?")
    short_answer(doc, "Multi-task architecture — a shared environmental trunk "
        "with per-species heads: a species-conditioned LSTM/Transformer for "
        "temporal response, or per-species RF heads on shared features. Never "
        "one flat model on a mixed table.")
    caption(doc, "Table B3: Suitable architectures")
    table(doc, [
        ["Approach", "How it works", "Fit"],
        ["Species-conditioned LSTM", "Shared LSTM trunk + species embedding → per-species output heads", "Best — captures temporal response + species variation; our station-LSTM is a per-species special case"],
        ["Multi-task RF / GBM", "One model with species one-hot + per-species output heads", "Good — what our tropical_{species}_rf family approximates"],
        ["Per-species heads on shared trunk", "Shared feature extraction, N small heads", "Strong — mirrors what we built implicitly via station models"],
        ["Agent-based + learned response", "ABM framework with per-species learned response functions", "Research-grade — closest to a 'real' digital twin"],
    ], widths=[1.7, 2.8, 2.4])

    # ── B6 ──
    question(doc, "B6", "Real-Time Simulation — once trained, how does the "
             "model use live sensor data to simulate feeding, movement, "
             "stress, growth, survival?")
    short_answer(doc, "State-space projection: live reading → current state "
        "vector → per-species model → predicted response → mapped to visual "
        "posture and actionable output — repeated every reading.")
    para(doc, "The runtime loop:")
    for i, step in enumerate([
        "Ingest: {pH, temp} reading + derived DO% + station/species key.",
        "Classify: classifyBehavior → instant posture (tank).",
        "Predict: species/station model → next-state vector + stress index.",
        "Map: predicted values → feeding response, FCR, posture, alerts.",
        "Emit: socket update → tank re-render + readiness refresh + advice.",
    ], 1):
        para(doc, f"  {i}.  {step}", 10.5, space_after=2)
    para(doc, "Survival is implicit — sustained 'critical' states are flagged "
        "as mortality risk (hypoxia alert text in fish_behavior_predictor); "
        "growth is implicit in FCR (better conditions → lower FCR → faster "
        "gain).")

    # ── B7 ──
    question(doc, "B7", "Model Validation — how do we evaluate accuracy "
             "across species under different conditions, especially shared ponds?")
    short_answer(doc, "Per-species held-out metrics + domain-expert review of "
        "posture mappings + environmental-strata evaluation + literature "
        "sanity checks. Shared-pond validation would need the cohabitation "
        "dataset that doesn't exist.")
    caption(doc, "Table B4: Validation layers actually used")
    table(doc, [
        ["Layer", "What it validates", "In our system"],
        ["Held-out temporal test", "Next-state MAE/R² per target", "station train scripts — 20% chronological test"],
        ["Classification metrics", "Realism classifier accuracy/F1/confusion", "95.4–98.4% across 4 stations (realism_training_log)"],
        ["Expert/literature review", "Are posture bands biologically plausible?", "Scylla bands checked against PANGAEA physiology"],
        ["Environmental-strata eval", "Does it fail at extremes (cold/hot)?", "Exposed the cold-water DO bias → triggered tropical fallback"],
        ["Runtime honesty checks", "Is a score produced when it shouldn't?", "Gate-10 null-skip; predictor confidence floors"],
    ], widths=[1.7, 2.6, 2.6])

    # ── B8 ──
    question(doc, "B8", "Dataset Availability — are there public multi-species "
             "cohabitation datasets with behaviour labels, >10 k rows?")
    short_answer(doc, "No — and that absence is itself a finding of this "
        "project. Public aquaculture telemetry is monoculture; multi-species "
        "behaviour datasets do not exist at usable scale.")
    para(doc, "The honest landscape:")
    for b in [
        ("Pondsdata — ", "closest to useful: 92k rows, 20-min cadence, 3 stations — but each station is a single species (murrel, catla), not cohabitation."),
        ("IoTPond / Tilapia / fishpond sets — ", "single-species, some >10k rows, no behaviour labels."),
        ("Crustacean sets (our 6,705) — ", "multi-species-adjacent (shrimp+prawn+crab environments) but snapshot-based, no time-series or behaviour."),
        ("Research papers — ", "describe coexistence trials but publish aggregated means, not per-species-per-timestep telemetry."),
    ]:
        bullet(doc, b[1], bold_prefix=b[0])
    para(doc, "Conclusion: >10k-row multi-species cohabitation datasets with "
        "behaviour labels are a genuine research gap — our hybrid architecture "
        "is a pragmatic response to that gap.")

    # ── B9 ──
    question(doc, "B9", "Recommended Approach — separate models per species, "
             "one multi-species model, rule-based, or hybrid? Explain trade-offs.")
    short_answer(doc, "Hybrid — exactly what was built. Per-species models for "
        "learned predictions where data permits; rule-based classification for "
        "instant visuals; literature profiles as the species contract.")
    caption(doc, "Table B5: The four approaches compared")
    table(doc, [
        ["Approach", "Advantages", "Limitations", "Data required"],
        ["Separate model per species", "Accurate per species; clean scope", "N× data cost; needs per-species telemetry that doesn't exist for most species", "Per-species temporal data — unavailable"],
        ["Single multi-species model", "Learns coexistence; shared trunk efficient", "Impossible without the cohabitation dataset (B8); species confusion risk", "The missing dataset"],
        ["Pure rule-based", "Zero data; instant; interpretable; cheap", "Static — never improves; can't predict, only classify", "None — just literature bands"],
        ["HYBRID (built)", "Rules for visuals + trained models for numbers + profiles as contract; degrades gracefully; honest about what's learned vs configured", "Two codepaths to maintain; models still per-station not truly cohab", "What we have — telemetry + literature + generated frames"],
    ], widths=[1.5, 2.6, 2.4, 1.8])

    # ── B10 ──
    question(doc, "B10", "Integration with the Recommendation System — how can "
             "the behaviour simulation feed recommendations?")
    short_answer(doc, "Already integrated — the species key is the shared "
        "contract between the tank classifier, the scenario predictor's "
        "SPECIES_PROFILES, and the readiness engine; a critical behaviour "
        "state is itself a recommendation trigger.")
    para(doc, "The shared-species-key architecture:")
    for b in [
        ("speciesKey everywhere — ", "one value (e.g., 'mudcrab') drives classifyBehavior, SPECIES_PROFILES risk bands, readiness scoring, and tropical-model selection."),
        ("Behaviour state as trigger — ", "classifyBehavior = 2 (critical) is itself the strongest recommendation: the tank showing gasping IS the alert."),
        ("Stress index → feeding recs — ", "the trained behaviour model's stress_index drives ration changes, feeding windows, aeration advice."),
        ("Scenario → recommendation — ", "predicted state → species-aware risk → ordered actions → Gemini master plan in chat."),
        ("Readiness convergence — ", "behaviour/water quality, sensor health, connectivity, config, stability all fold into one actionable checklist."),
    ]:
        bullet(doc, b[1], bold_prefix=b[0])


# ═════════════════════════ PART C ═════════════════════════

def part_c(doc):
    part_title(doc, "Part C — Technologies Used",
               "The full stack, each choice justified, and how it all fits together")

    question(doc, "C1", "What technologies, languages, frameworks, libraries, "
             "databases and ML algorithms are used? Explain each choice, why "
             "it was selected, and how the stack works together end-to-end.")
    short_answer(doc, "A five-layer stack — C++ firmware, Node.js validation "
        "gateway, Python ML, TypeScript backend + Socket.IO + MongoDB, "
        "React Native mobile — with dual transports and three deployment "
        "targets. Each layer chosen for the constraint it solves.")

    heading(doc, "C1.1  Layer-by-layer technology table", 2)

    para(doc, "Hardware & Edge", 12, bold=True, color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C1: The sensing layer")
    table(doc, [
        ["Technology", "Role", "Why chosen"],
        ["ESP32 (C++/Arduino)", "Sensor node firmware", "Cheap ($5), Wi-Fi built-in, dual-core, 12-bit ADC for analog pH probe"],
        ["Analog pH probe + DS18B20", "pH and temperature sensing", "Standard aquaculture sensors; DS18B20 gives clean fault signatures (−127/85 °C)"],
        ["median-of-5 sampling", "Noise rejection at source", "Insertion-sort median kills ADC spikes before they travel"],
        ["NTP time", "Timestamping", "Every reading needs a wall-clock ts for freshness gates and history"],
    ], widths=[1.8, 1.9, 3.0])

    para(doc, "Transports (two, deliberately independent)", 12, bold=True,
         color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C2: Dual-transport design")
    table(doc, [
        ["Transport", "Role", "Why chosen"],
        ["ThingSpeak (MQTT + REST)", "Durable cloud archive", "Free-tier IoT channel, MQTT native to ESP32, REST polling downstream; 51,841 readings archived"],
        ["Upstash Redis (REST RPUSH / BRPOP)", "Low-latency live queue", "Serverless Redis — ~1 s read vs ThingSpeak's 15 s free-tier floor; enables 5 s app freshness"],
    ], widths=[1.8, 1.9, 3.0])

    para(doc, "Validation Gateway (Node.js)", 12, bold=True,
         color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C3: The quality firewall")
    table(doc, [
        ["Technology", "Role", "Why chosen"],
        ["Node.js + Express", "Aquavolt gateway orchestrator", "Same language as the transports' SDKs; single process runs dual consumers + verdict routing + stats"],
        ["validateReading.js", "9-gate rule engine", "Ordered hard/soft gates encode physics + pond biology"],
        ["simSensor.js", "Honest fallback", "Diurnal random-walk keeps pipeline alive, tagged simulated:true"],
        ["Child-process → Python", "ML bridge", "Spawns realism_checker.py + predict.py per reading — Node orchestrates, Python does ML"],
    ], widths=[1.8, 1.9, 3.0])

    para(doc, "Machine Learning (Python)", 12, bold=True,
         color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C4: The model layer")
    table(doc, [
        ["Technology", "Role", "Why chosen"],
        ["scikit-learn — RandomForest (regressor + classifier)", "Every tabular model — virtual DO, realism, station RF, tropical RF, behaviour, water quality", "Robust on tabular data, interpretable via feature importance, no GPU needed, fast inference"],
        ["TensorFlow / Keras — LSTM", "Station sequence forecasters", "Captures temporal structure RF can't (6-timestep windows); EarlyStopping prevents overfit"],
        ["MultiOutputRegressor", "6-target next-state prediction", "One model predicts all six parameters at once — consistent state vectors"],
        ["StandardScaler + joblib", "Feature normalization + artifact persistence", "Required for LSTM/RF stability; joblib loads artifacts fast at spawn"],
        ["pandas + numpy", "Feature engineering + data pipelines", "50-column engineered frames, lag/roll/trend/temporal features"],
    ], widths=[2.3, 2.2, 2.4])

    para(doc, "Backend (TypeScript)", 12, bold=True,
         color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C5: The twin core")
    table(doc, [
        ["Technology", "Role", "Why chosen"],
        ["Express + TypeScript", "aqua-twin-BE REST API (~40 modules)", "Type safety across 10 routes; mature middleware; Railway/Docker-friendly"],
        ["MongoDB + Mongoose", "Source of truth — readings, ponds, readiness, sessions", "Document model fits heterogeneous readings; time-window queries for history"],
        ["Socket.IO + Upstash adapter", "Real-time updates", "Farm/pond rooms broadcast sensor:update, sensor:health, readiness:update; Redis adapter enables horizontal scale"],
        ["JWT + bcrypt", "Auth", "Standard, stateless, mobile-friendly"],
        ["Google Gemini API", "AI advisor", "Natural-language master plans from structured ScenarioResults — the advisory layer"],
        ["Child-process → Python predictors", "ML bridge", "Same pattern as the gateway — Node orchestrates, Python computes, 30 s timeout"],
    ], widths=[1.8, 1.9, 3.0])

    para(doc, "Mobile + Web", 12, bold=True, color=(0x2A, 0x6F, 0x8E))
    caption(doc, "Table C6: The product layer")
    table(doc, [
        ["Technology", "Role", "Why chosen"],
        ["Expo / React Native", "9-screen mobile app — the primary product", "One codebase → iOS + Android + web; farmers use phones, not dashboards"],
        ["socket.io-client", "Live updates", "Pairs with the backend Socket.IO — no polling"],
        ["Animated / Reanimated", "AquaTank creature animation", "Declarative animation for behaviour states"],
        ["Next.js 16 + Tailwind + framer-motion", "Marketing site + Aquavolt dashboard", "Static export for Vercel; proven stack for the web dashboard"],
        ["Vercel / Railway / Docker", "Deployment", "Vercel for static marketing, Railway for Docker backend with baked models"],
    ], widths=[1.8, 1.9, 3.0])

    heading(doc, "C1.2  How the stack works together — one reading's journey", 2)
    para(doc, "")
    for i, step in enumerate([
        "C++/ESP32 samples pH×5 → median → calibrates −5.70·V+21.34; reads DS18B20; publishes MQTT→ThingSpeak + REST→Upstash every 20 s.",
        "Node.js gateway BRPOPs Redis + polls ThingSpeak → validateReading.js runs gates 1–9 → Python realism_checker.py scores Gate 10 → predict.py attaches virtual DO.",
        "Verdict + DO + health → aqua-twin-BE (Express/TS) → Mongoose persists to MongoDB → Socket.IO emits to farm:{id} room.",
        "Expo app receives sensor:update → AquaTank re-classifies behaviour via classifyBehavior → species posture updates instantly; charts extend; readiness recalculates (throttled).",
        "Any model call (scenario / water-quality / behaviour) → Node spawns Python predictor → ML → heuristics → mock — result returns in <30 s.",
        "Gemini consumes the structured result → returns a natural-language plan → rendered in the Advisor chat.",
    ], 1):
        para(doc, f"{i}.  {step}", 10.5, space_after=4)

    heading(doc, "C1.3  Why this stack — the design rationale", 2)
    for b in [
        ("Cheap where it should be — ", "ESP32 + free-tier transports: the whole sensing layer costs <$10. The money went where it mattered (backend + mobile)."),
        ("Python only where ML lives — ", "firmware is C++ (tiny), orchestration is Node (fast IO), ML is Python (sklearn/TF). Each language does the job it's best at."),
        ("Two transports, one contract — ", "ThingSpeak can't be replaced for history; Redis can't be replaced for latency. Both feed the same validate→predict→sync funnel."),
        ("Everything degrades — ", "no probe → sim (tagged). No model → heuristics. No Gemini → static advice. No Redis → single-instance sockets. The system is honest about what it can't do."),
        ("Mobile-first because farmers are — ", "a pond-side farmer has a phone, not a dashboard. Expo put the twin in the hand."),
    ]:
        bullet(doc, b[1], bold_prefix=b[0])


# ─────────────────────────── main ───────────────────────────

def main():
    doc = Document()
    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)
    for s in doc.sections:
        s.top_margin = Cm(2.5); s.bottom_margin = Cm(2.5)
        s.left_margin = Cm(2.5); s.right_margin = Cm(2.5)

    cover(doc)
    part_a(doc)
    part_b(doc)
    part_c(doc)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    doc.save(OUT_PATH)
    print(f"saved {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")


if __name__ == "__main__":
    main()
