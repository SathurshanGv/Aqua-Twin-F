#!/usr/bin/env python3
"""
gen_checklist.py
Generates the AquaTwin project Check List document — the academic deliverable
tracking which components and milestones are complete, matching the style of
the individual theses.

Output: docs/CheckList.docx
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
OUT_PATH = os.path.join(ROOT, "docs", "CheckList.docx")


def set_cell_shading(cell, color_hex):
    cell._tc.get_or_add_tcPr().append(
        parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>'))


def para(doc, text, size=11, bold=False, align=None, space_after=6):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.bold = bold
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
    """Rows: [item, status, remarks] — status: 'done' | 'pending' | 'in-progress'"""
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

    head = ["Item", "Status", "Remarks"]
    for j, h in enumerate(head):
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


def main():
    doc = Document()
    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)
    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    # Cover heading
    for _ in range(4):
        doc.add_paragraph()
    para(doc, "FACULTY OF COMPUTING", size=14, bold=True,
         align=WD_ALIGN_PARAGRAPH.CENTER)
    p = para(doc, "Final Year Research Project — Check List", size=11,
             align=WD_ALIGN_PARAGRAPH.CENTER)
    p.runs[0].italic = True
    para(doc, "", size=11)
    para(doc, "AquaTwin — Smart Aquaculture Monitoring & Digital Twin",
         size=20, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    p = para(doc,
             "A Multi-Module IoT and Machine-Learning Framework for Aquaculture Decision Support",
             size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
    p.runs[0].italic = True
    para(doc, "", size=11)
    para(doc, "Team: Vithusan J · Nithusan · Sathurshan V",
         size=12, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    para(doc, "ESP32 · ThingSpeak · Upstash Redis · MongoDB · Socket.IO · Gemini · Railway",
         size=9, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_page_break()

    # ── 1. Milestone deliverables ──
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
    ], caption="Table 1: Academic milestone deliverables",
        widths=[2.6, 1.1, 3.0])

    # ── 2. Documentation ──
    heading(doc, "2. Documentation", 1)
    checklist_table(doc, [
        ["Proposal Document", "done", "docs/proposal/Proposal final.pdf"],
        ["System Documentation", "done", "docs/Aqua_Twin_Documentation.docx"],
        ["Data Flow Document", "done", "docs/AquaTwin_DataFlow.docx"],
        ["Individual Report — Vithusan J", "done", "Interval 1: Data Production + Species Simulation"],
        ["Individual Report — Nithusan", "done", "Interval 2: Validation Gateway + Gate 10 Realism"],
        ["Individual Report — Sathurshan V", "done", "Interval 3: Digital Twin Core + Intelligence"],
        ["LaTeX Research Report", "in-progress", "docs/latex-report — sections drafted"],
        ["Project Website", "done", "marketing/ — Next.js 16, deployed to Vercel"],
    ], caption="Table 2: Documentation deliverables",
        widths=[2.4, 1.1, 3.2])

    # ── 3. Interval 1 — Vithusan J ──
    heading(doc, "3. Interval 1 — Data Production (Vithusan J)", 1)
    checklist_table(doc, [
        ["ESP32 firmware (esp32_aquavolt.ino)", "done",
         "Median-of-5 pH sampling, DS18B20 fault retry, 20s cadence"],
        ["ThingSpeak MQTT publishing", "done", "Channel 3497183 — field1 pH, field2 temp"],
        ["Upstash Redis publishing", "done", "REST RPUSH to pond:readings queue (~1s latency)"],
        ["On-device validation gates", "done", "pH 0–14 range + temp fault rejection before publish"],
        ["Virtual DO model (predict.py)", "done", "RF regressor + tropical Henry's-Law fallback >20°C"],
        ["simSensor.js gateway fallback", "done", "Diurnal random-walk, tagged simulated:true"],
        ["Species simulation (classifyBehavior)", "done",
         "10 species profiles → Healthy/Stress/Critical states"],
        ["AdvancedTank visualization", "done",
         "8 animated creatures, position + speed by behavior state"],
        ["Mud-crab data sourcing", "done",
         "PANGAEA 971247 + Zenodo (2,153) + Bangladesh (4,552) = 6,705 rows"],
    ], caption="Table 3: Interval 1 component checklist",
        widths=[2.4, 1.1, 3.2])

    # ── 4. Interval 2 — Nithusan ──
    heading(doc, "4. Interval 2 — Filtering & Quality Gateway (Nithusan)", 1)
    checklist_table(doc, [
        ["validateReading.js — 9 rule gates", "done",
         "Hard gates 1–6 reject; soft gates 7–9 flag low_confidence"],
        ["Gate 10 — realism classifiers", "done",
         "4 station RF models: 95.4% / 95.6% / 97.4% / 98.4% accuracy"],
        ["Sensor-health FSM", "done",
         "ok → degraded → offline, rolling-20 window + staleness"],
        ["server.js orchestrator", "done",
         "Dual consumers (ThingSpeak poll + Redis BRPOP), verdict routing"],
        ["Heartbeat injector", "done", ">60s silence → sim substitution"],
        ["Validation stats endpoint", "done",
         "/api/validation-stats — counts by reason + live health"],
        ["Aquavolt dashboard (Next.js)", "done",
         "Live feed, rejected alerts, tank view, DO history"],
        ["Species contract (speciesConfig)", "done",
         "Design contract ported to mobile app"],
    ], caption="Table 4: Interval 2 component checklist",
        widths=[2.4, 1.1, 3.2])

    # ── 5. Interval 3 — Sathurshan V ──
    heading(doc, "5. Interval 3 — Digital Twin (Sathurshan V)", 1)
    checklist_table(doc, [
        ["aqua-twin-BE backend (~40 modules)", "done",
         "Express + MongoDB + Socket.IO, 10 route modules"],
        ["Station forecasters (RF + LSTM)", "done",
         "3 stations × 2 models, 26 engineered features"],
        ["Scenario predictor", "done",
         "Adjustment cascade → predicted state + projected effects"],
        ["Water-quality predictor", "done",
         "Next-state params + riskLevel + anomalies"],
        ["Fish-behavior predictor", "done",
         "stressIndex, feedingResponse, FCR, feeding window"],
        ["Gemini advisor", "done",
         "3 prompt contexts — general, scenario master plan, chat"],
        ["Farm readiness engine", "done",
         "0.40·waterQuality + 0.20·sensorHealth + 0.15·connectivity + 0.15·config + 0.10·stability"],
        ["Expo mobile app (9 screens)", "done",
         "Dashboard, Sim Lab, Scenario, Advisor, Readiness, Progress, Profile, Auth, Result"],
        ["Real-time sockets", "done",
         "sensor:update, sensor:health, readiness:update per farm room"],
        ["Graceful degradation", "done",
         "Python bridge → heuristic → mock fallback chain"],
    ], caption="Table 5: Interval 3 component checklist",
        widths=[2.4, 1.1, 3.2])

    # ── 6. Integration & deployment ──
    heading(doc, "6. Integration & Deployment", 1)
    checklist_table(doc, [
        ["End-to-end pipeline (ESP32 → app)", "done",
         "validate → realism → predict → persist → socket → mobile"],
        ["Backend deployment (Railway)", "done", "Docker + baked ML artifacts"],
        ["Web deployment (aqua-twin-web)", "done", "Expo static bundle on Railway"],
        ["Marketing site (Vercel)", "done", "Next.js 16, static prerender"],
        ["MongoDB persistence", "done", "Real-mode source of truth"],
        ["ThingSpeak archive", "done", "51,841 readings, 6-month history"],
        ["Model artifact organization", "done",
         "backend/models/{virtual_do,realism} + ml_models/artifacts/{stations,tropical,…}"],
        ["Git repository organization", "done",
         "Dataset/ + docs/ + tools/ + member folders aligned"],
    ], caption="Table 6: Integration and deployment checklist",
        widths=[2.4, 1.1, 3.2])

    # ── Summary ──
    heading(doc, "7. Summary", 1)
    para(doc,
         "All core development deliverables are complete. The three-interval pipeline is "
         "deployed end-to-end: ESP32 → dual transport → 10-gate validation → virtual DO → "
         "MongoDB → real-time mobile twin. Remaining work is academic: the demonstration "
         "session, final report submission, and viva preparation.")

    p = doc.add_paragraph()
    r = p.add_run("Overall project completion: ")
    r.bold = True
    r.font.size = Pt(11)
    r2 = p.add_run("Technical deliverables 100% · Academic milestones 45% complete (3/6 done)")
    r2.font.size = Pt(11)
    r2.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    doc.save(OUT_PATH)
    print(f"saved {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")


if __name__ == "__main__":
    main()
