#!/usr/bin/env python3
"""
gen_checklists.py — Check List documents for the AquaTwin project.

Generates FOUR docs (same style as the individual theses):
  docs/CheckList.docx              — group checklist
  docs/CheckList_Sathurshan_V.docx
  docs/CheckList_Vithusan_J.docx
  docs/CheckList_Nithusan.docx
Copies land in marketing/public/docs/ for the site.

Usage:  python tools/gen_checklists.py
"""

import os
import shutil
from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, ".."))
PUBLIC_DIR = os.path.join(ROOT, "marketing", "public", "docs")


def set_cell_shading(cell, color_hex):
    cell._tc.get_or_add_tcPr().append(
        parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>'))


def para(doc, text, size=11, bold=False, align=None, space_after=6, italic=False):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if align:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    return p


def heading(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x0B, 0x25, 0x36)
    return h


def checklist_table(doc, rows, caption=None, widths=None):
    if caption:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(caption)
        r.italic = True
        r.bold = True
        r.font.size = Pt(10)
        r.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(4)

    table = doc.add_table(rows=len(rows) + 1, cols=3)
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    for j, h in enumerate(["Item", "Status", "Remarks"]):
        cell = table.cell(0, j)
        cell.text = h
        for p in cell.paragraphs:
            for run in p.runs:
                run.bold = True
                run.font.size = Pt(10)
                run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        set_cell_shading(cell, "2A6F8E")

    status_style = {
        "done": ("Completed", "1E7D4F", "E8F5EE"),
        "pending": ("Pending", "B45309", "FDF3E3"),
        "in-progress": ("In Progress", "1D4ED8", "E8EFFB"),
    }

    for i, (item, status, remarks) in enumerate(rows, start=1):
        cells = table.rows[i].cells
        cells[0].text = item
        label, color, bg = status_style[status]
        cells[1].text = "\u2713 " + label if status == "done" else label
        cells[2].text = remarks
        set_cell_shading(cells[1], bg)
        for j, cell in enumerate(cells):
            for p in cell.paragraphs:
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.space_before = Pt(2)
                for run in p.runs:
                    run.font.size = Pt(10)
                    if j == 1:
                        run.font.color.rgb = RGBColor.from_string(color)
                        run.bold = True
    if widths:
        for i, w in enumerate(widths):
            for row in table.rows:
                row.cells[i].width = Inches(w)
    return table


def base_doc(member_line):
    doc = Document()
    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)
    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    for _ in range(4):
        doc.add_paragraph()
    para(doc, "FACULTY OF COMPUTING", size=14, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "Final Year Research Project — Check List", size=11,
         align=WD_ALIGN_PARAGRAPH.CENTER, italic=True)
    para(doc, "", size=11)
    para(doc, "AquaTwin — Smart Aquaculture Monitoring & Digital Twin",
         size=20, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "A Multi-Module IoT and Machine-Learning Framework for Aquaculture Decision Support",
         size=12, align=WD_ALIGN_PARAGRAPH.CENTER, italic=True)
    para(doc, "", size=11)
    para(doc, member_line, size=12, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "ESP32 · ThingSpeak · Upstash Redis · MongoDB · Socket.IO · Gemini · Railway",
         size=9, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_page_break()
    return doc


def save(doc, filename):
    path = os.path.join(ROOT, "docs", filename)
    doc.save(path)
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    shutil.copyfile(path, os.path.join(PUBLIC_DIR, filename))
    print(f"saved {path} ({os.path.getsize(path):,} bytes)")


WIDTHS = [2.4, 1.1, 3.2]


# ────────────────────────────────────────────────────────────────
# GROUP
# ────────────────────────────────────────────────────────────────
def build_group():
    doc = base_doc("Team: Vithusan J · Nithusan · Sathurshan V")

    heading(doc, "1. Milestone Deliverables", 1)
    checklist_table(doc, [
        ["Project Proposal (report + presentation)", "done",
         "Submitted and presented — problem statement, objectives, architecture"],
        ["Progress Presentation 1 (50%)", "done",
         "System architecture, initial datasets, preliminary model results"],
        ["Progress Presentation 2 (90%)", "done",
         "Near-complete integration, model evaluations, edge deployment"],
        ["Demonstration (poster + live demo)", "pending",
         "Real-time sensing, validation, and mobile twin on live readings"],
        ["Final Assessment (report + presentation)", "in-progress",
         "Final report, codebase submission, documentation"],
        ["Viva Voce", "in-progress",
         "Commercialization video, user testing, oral defense"],
    ], caption="Table 1: Academic milestone deliverables", widths=WIDTHS)

    heading(doc, "2. Documentation", 1)
    checklist_table(doc, [
        ["Proposal Document", "done", "docs/proposal/Proposal final.pdf"],
        ["System Documentation", "done", "docs/Aqua_Twin_Documentation.docx"],
        ["Data Flow Document", "done", "docs/AquaTwin_DataFlow.docx"],
        ["Models & Stations Report", "done",
         "docs/MODELS_AND_STATIONS.docx — all deployed models evaluated with figures"],
        ["Viva Presentation", "done",
         "docs/AQUA_TWIN_VIVA.pptx — 17 slides, per-member ownership"],
        ["Viva Q&A Document", "done", "docs/VIVA_QA.docx"],
        ["Individual Report — Vithusan J", "done",
         "Interval 1: Data Production + Species Simulation"],
        ["Individual Report — Nithusan", "done",
         "Interval 2: Validation Gateway + Gate 10 Realism"],
        ["Individual Report — Sathurshan V", "done",
         "Interval 3: Digital Twin Core + Intelligence"],
        ["Project Website", "done", "marketing/ — Next.js, deployed to Vercel"],
    ], caption="Table 2: Documentation deliverables", widths=WIDTHS)

    heading(doc, "3. Interval 1 — Data Production (Vithusan J)", 1)
    checklist_table(doc, [
        ["ESP32 firmware", "done",
         "Median-of-5 pH sampling, DS18B20 fault retry, 20s cadence"],
        ["Dual transport", "done",
         "ThingSpeak MQTT (field1 pH, field2 temp) + Upstash Redis (~1s)"],
        ["Virtual DO (predict.py)", "done",
         "RF regressor, R2 0.575 — tropical Henry's-Law fallback above 20C"],
        ["simSensor.js fallback", "done", "Diurnal random-walk, tagged simulated:true"],
        ["Real-time species simulation", "done",
         "Tank behavior driven by live readings — reacts to all 5 params "
         "(DO, pH, temp, ammonia, turbidity)"],
        ["Trained mud-crab model (station4)", "done",
         "6,705 external real rows + generated walk; RF R2 = 0.92 (best in suite)"],
        ["Species-config design contract", "done", "Ported to mobile + web apps"],
    ], caption="Table 3: Interval 1 component checklist", widths=WIDTHS)

    heading(doc, "4. Interval 2 — Validation Gateway (Nithusan)", 1)
    checklist_table(doc, [
        ["validateReading.js — 9 rule gates", "done",
         "Hard gates reject; soft gates flag low_confidence"],
        ["Gate 10 — realism classifiers", "done",
         "Per-station RF: murrel 95.4% · catla 95.6% · mud crab 98.4% accuracy"],
        ["Sensor-health FSM", "done",
         "ok → degraded → offline, rolling-20 window + staleness"],
        ["server.js orchestrator", "done",
         "Dual consumers (ThingSpeak poll + Redis BRPOP), verdict routing"],
        ["Heartbeat injector", "done", ">60s silence → sim substitution"],
        ["Validation stats endpoint", "done", "/api/validation-stats live counts"],
        ["Aquavolt dashboard (Next.js)", "done",
         "Live feed, rejected alerts, tank view, DO history"],
    ], caption="Table 4: Interval 2 component checklist", widths=WIDTHS)

    heading(doc, "5. Interval 3 — Digital Twin (Sathurshan V)", 1)
    checklist_table(doc, [
        ["aqua-twin-BE backend", "done",
         "Express + MongoDB + Socket.IO, ~40 modules, 10 route groups"],
        ["Station forecasters", "done",
         "RF + NN + LSTM per station (deployed-model eval: st4 RF R2 0.92)"],
        ["What-If scenario engine", "done",
         "All 7 param offsets reach the model (fixed: ML path now perturbs input)"],
        ["Water-quality + fish-behavior predictors", "done",
         "Next-state params + risk + anomalies; stress/feeding indices"],
        ["Toxic NH3 (Emerson chemistry)", "done",
         "Weekly TAN test + live pH/temp → per-reading toxic NH3 + alert + readiness"],
        ["Gemini advisor", "done", "3 contexts: general, scenario plan, chat"],
        ["Farm readiness engine", "done",
         "Weighted score + checklist incl. ammonia_tested item"],
        ["Expo mobile app (9 screens)", "done",
         "Dashboard, Sim Lab, What-If, Advisor, Readiness, Progress, Profile, Auth, Result"],
        ["Real-data-only species selection", "done",
         "Dashboard: murrel, catla, multi-species, mud crab · What-If: st1/2/4"],
        ["Real-time sockets", "done",
         "pond:update, sensor:health, readiness:update per farm room"],
        ["Deployment (Railway x3 + Vercel)", "done",
         "aqua-twin-be, aquavolt-backend, aqua-twin-web + marketing site"],
    ], caption="Table 5: Interval 3 component checklist", widths=WIDTHS)

    heading(doc, "6. Integration & Deployment", 1)
    checklist_table(doc, [
        ["End-to-end pipeline", "done",
         "ESP32 → dual transport → 10-gate validation → virtual DO → "
         "MongoDB → sockets → mobile"],
        ["Graceful degradation", "done",
         "Python bridge → heuristic → mock; LSTM → RF → rules; "
         "station → tropical → rules"],
        ["Model artifact deployment", "done",
         "Railway volumes: backend/models/{virtual_do,realism} + "
         "ml_models/artifacts/{stations,tropical,…}"],
        ["Deployed-model evaluation", "done",
         "tools/eval_station_models.py → station_metrics.json — RF/NN "
         "verified bit-exact vs training log"],
        ["Model figures + report", "done",
         "6 heatmaps/charts embedded in MODELS_AND_STATIONS.docx"],
    ], caption="Table 6: Integration and deployment checklist", widths=WIDTHS)

    heading(doc, "7. Summary", 1)
    para(doc,
         "All core development deliverables are complete. The three-interval pipeline is "
         "deployed end-to-end: ESP32 → dual transport → 10-gate validation → virtual DO → "
         "MongoDB → real-time mobile twin. Remaining work is academic: the demonstration "
         "session, final report submission, and viva preparation.")
    p = doc.add_paragraph()
    r = p.add_run("Overall project completion: ")
    r.bold = True; r.font.size = Pt(11)
    r2 = p.add_run("Technical deliverables 100% · Academic milestones 50% complete (3/6 done)")
    r2.font.size = Pt(11); r2.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)

    return doc


# ────────────────────────────────────────────────────────────────
# PER-MEMBER
# ────────────────────────────────────────────────────────────────
def build_member(name, scope_line, sections):
    doc = base_doc(f"Member: {name}")
    heading(doc, "1. Scope of Contribution", 1)
    para(doc, scope_line, size=11)
    for i, (title, rows, caption) in enumerate(sections, start=2):
        heading(doc, f"{i}. {title}", 1)
        checklist_table(doc, rows, caption=caption, widths=WIDTHS)
    return doc


VITHUSAN = [
    ("Hardware & Data Production", [
        ["ESP32 firmware (esp32_aquavolt.ino)", "done",
         "Median-of-5 pH sampling, DS18B20 fault retry, 20s cadence"],
        ["ThingSpeak MQTT publishing", "done", "Channel — field1 pH, field2 temp"],
        ["Upstash Redis publishing", "done", "REST RPUSH, ~1s latency to app"],
        ["On-device validation", "done", "Range + fault rejection before publish"],
        ["simSensor.js gateway fallback", "done",
         "Diurnal random-walk generator, tagged simulated:true"],
    ], "Table 1: ESP32 firmware and transport"),
    ("Virtual DO Sensor", [
        ["Dataset construction", "done",
         "Norwegian RAS logs — 470 rows, 118 clean (Cycle 5 only); "
         "temperature axis rescaled to 28–33C, disclosed as placeholder domain shift"],
        ["Model benchmark (5 algorithms)", "done",
         "RF tuned best: R2 0.5751 · RMSE 2.931 · MAPE 1.90%; stacking collapsed (−0.43)"],
        ["predict.py deployment", "done",
         "5 engineered features [T, pH, T2, pH2, TxPH] → O2% → sat(T) mg/L"],
        ["Tropical fallback", "done",
         "Above 20C envelope → physics clamp; outputs tagged virtual_sensor"],
        ["doConversion.js", "done",
         "DO_sat(T) = 14.76 − 0.41T + 0.0085T2; % ↔ mg/L both ways"],
    ], "Table 2: virtual dissolved-oxygen estimation"),
    ("Real-Time Species Simulation", [
        ["Species behavior classifier", "done",
         "classifyBehavior — DO, pH, temp + ammonia/turbidity bands per species"],
        ["Parameter-change reactions", "done",
         "All 5 sliders drive tank state: ammonia → stress/critical, "
         "turbidity → stress (too muddy AND too clear), verified"],
        ["AdvancedTank visualization", "done",
         "Animated creatures — position/speed by behavior state"],
        ["10-species config", "done",
         "Optimals, feeding zone, stress bands — ported to mobile + web"],
    ], "Table 3: live simulation + parameter response"),
    ("Mud-Crab Model (Station 4)", [
        ["Data sourcing", "done",
         "6,705 external real rows — Bangladesh 4,552 + Indonesia 2,153"],
        ["Station 4 dataset build", "done",
         "14,999 rows — real anchors + generated diurnal walk (no public crab series exists)"],
        ["Trained RF + LSTM", "done",
         "Deployed-model eval: RF overall R2 0.92 (pH 0.997, temp 0.993) — best in suite"],
        ["Species thresholds", "done",
         "pH 7.0–8.4 · DO 4–8 mg/L · ammonia <0.4 · turbidity 10–80 NTU"],
    ], "Table 4: trained mud-crab model artifacts"),
]

NITHUSAN = [
    ("Rule-Based Validation Gates (1–9)", [
        ["Gate: hard range", "done", "pH 4–10, temp 15–40C → reject"],
        ["Gate: hardware faults", "done", "DS18B20 −127 / 85.0 signatures → reject"],
        ["Gate: staleness", "done", "Readings older than 2 min rejected"],
        ["Gate: spike/step", "done", "ΔpH >0.5 or Δtemp >2.0 vs baseline → reject"],
        ["Gate: stuck sensor", "done", "10 identical readings → reject"],
        ["Gates: soft warnings", "done",
         "Comfort bands, night pH anomaly, divergence → flag low_confidence (kept, tagged)"],
        ["Verdict routing", "done", "reject / flag / accept — all env-tunable thresholds"],
    ], "Table 1: validateReading.js rule gates"),
    ("Gate 10 — ML Realism", [
        ["Per-station RF classifiers", "done",
         "200 trees, 5 features [pH, temp, hour, d_pH, d_temp]"],
        ["Accuracy", "done",
         "murrel 0.954 · catla 0.956 · mud crab 0.984 (unreal-class recall 0.96–0.99)"],
        ["Fault-shape training set", "done",
         "Real data + generated spike/stuck/divergence/noise/out-of-range/mismatch"],
        ["Species routing", "done",
         "murrel→st1, catla→st2, mudcrab→st4, else→composite default"],
        ["realism_checker.py spawn", "done",
         "argv→JSON contract; null on any failure — gate skips, never blocks"],
    ], "Table 2: ML realism gate"),
    ("Sensor-Health FSM", [
        ["Rolling health window", "done", "Last 20 verdicts tracked"],
        ["State machine", "done", "ok → degraded (>30% bad) → offline (8 rejects / 5min stale)"],
        ["Health-aware exemptions", "done",
         "Hardware-fault rejects substituted by fallback don't pin health at degraded"],
        ["Live health API", "done", "Stats + last reading + health surfaced to dashboards"],
    ], "Table 3: sensor-health state machine"),
    ("Gateway Orchestration & Dashboard", [
        ["server.js orchestrator", "done",
         "ThingSpeak poll + Redis BRPOP dual consumers, verdict routing, ML spawn"],
        ["Heartbeat injector", "done", ">60s silence → sim substitution keeps pipeline alive"],
        ["Validation stats endpoint", "done", "/api/validation-stats — counts by reason"],
        ["Aquavolt dashboard (Next.js)", "done",
         "Live feed, rejected alerts, tank view, DO history"],
    ], "Table 4: orchestration + monitoring UI"),
]

SATHURSHAN = [
    ("Digital-Twin Backend", [
        ["aqua-twin-BE (~40 modules)", "done",
         "Express + MongoDB + Socket.IO, 10 route groups, zod-validated"],
        ["Ingest pipeline", "done",
         "Gateway-forwarded readings → validation → PondReading persist → pond:update"],
        ["Pond profile service", "done",
         "Per-pond thresholds + tanTest storage; cached config at ingest"],
        ["Public dev routes", "done", "Profile/pond/readiness/TAN-test endpoints for app"],
    ], "Table 1: backend core"),
    ("Prediction & Scenario Engine", [
        ["Station forecasters", "done",
         "RF + NN + LSTM per station; deployed-eval: st4 RF R2 0.92, st2 DO 0.52"],
        ["What-If scenario engine", "done",
         "All 7 param offsets (pH/temp/DO/ammonia/turbidity/nitrate/manganese) "
         "perturb model input — fixed silent-ignore bug"],
        ["Station selection fix", "done",
         "adjustments.stationId honored; station beats tropical fallback"],
        ["Water-quality + fish-behavior models", "done",
         "Risk classification; stress index, feeding response, FCR"],
        ["Graceful degradation", "done",
         "ML → rules → local sim; LSTM → RF; station → tropical"],
    ], "Table 2: prediction stack"),
    ("Toxic NH3 Feature", [
        ["Emerson chemistry", "done",
         "pKa = 0.09018 + 2729.92/T(K); f = 1/(1+10^(pKa−pH)) — 8 unit tests"],
        ["TAN test endpoint", "done",
         "POST /ammonia-test → PondProfile.tanTest with testedAt provenance"],
        ["Per-reading derivation", "done",
         "toxicAmmonia + tanMgL + tanTestedAt persisted + socketed — verified live"],
        ["Alerting + readiness", "done",
         "nh3MaxMgL edge-triggered alert; ammonia_tested checklist item"],
        ["Mobile UI", "done",
         "Toxic NH3 card + TanTestCard input + stale-test indicator"],
    ], "Table 3: unionized ammonia monitoring"),
    ("Mobile Application", [
        ["9 screens (Expo)", "done",
         "Dashboard, Sim Lab, What-If, Advisor, Readiness, Progress, Profile, Auth, Result"],
        ["Real-data species selection", "done",
         "Dashboard: murrel, catla, multi-species, mud crab; What-If: st1/2/4 models"],
        ["Simulation Lab param fix", "done",
         "All 5 sliders now move the tank (was: only DO/pH/temp reached classifier)"],
        ["Socket wiring", "done",
         "pond:update live params, farm:alert popups, readiness:update"],
        ["Gemini advisor", "done",
         "3 contexts — general, scenario master plan, chat; NH3 in prompts"],
        ["Farm readiness UI", "done",
         "Weighted score, 24h trends, checklist with detail text"],
    ], "Table 4: Expo app"),
    ("Deployment & Tooling", [
        ["Railway services", "done",
         "aqua-twin-be + aquavolt-backend + aqua-twin-web (static Expo + proxy)"],
        ["Model volume deployment", "done", "~285MB artifacts at /app/ml_models"],
        ["Model report + figures", "done",
         "MODELS_AND_STATIONS.docx — eval_station_models.py, 6 embedded charts"],
        ["Viva deck", "done", "AQUA_TWIN_VIVA.pptx — 17 slides, per-member badges"],
        ["Marketing site", "done", "Vercel — docs downloadable"],
    ], "Table 5: deployment + evidence"),
]


def main():
    save(build_group(), "CheckList.docx")
    save(build_member(
        "Vithusan J",
        "Interval 1 — Data Production: ESP32 firmware, dual transport (ThingSpeak + Redis), "
        "virtual dissolved-oxygen estimation, real-time species simulation driven by live "
        "readings and parameter changes, and the trained station-4 mud-crab model.",
        VITHUSAN), "CheckList_Vithusan_J.docx")
    save(build_member(
        "Nithusan",
        "Interval 2 — Filtering & Quality Gateway: nine rule-based validation gates, "
        "Gate-10 per-station realism classifiers, sensor-health FSM, and the Aquavolt "
        "orchestration + monitoring dashboard.",
        NITHUSAN), "CheckList_Nithusan.docx")
    save(build_member(
        "Sathurshan V",
        "Interval 3 — Digital Twin Core & Intelligence: aqua-twin backend, prediction and "
        "what-if scenario engine, toxic NH3 monitoring, Gemini advisor, farm readiness, "
        "the Expo mobile application, and deployment.",
        SATHURSHAN), "CheckList_Sathurshan_V.docx")


if __name__ == "__main__":
    main()
