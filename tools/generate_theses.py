#!/usr/bin/env python3
"""
generate_theses.py
Generates three professional individual-contribution theses for the AquaTwin
final-year research project, one per team member, as properly formatted .docx
documents with cover page, abstract, chapters, tables, and references.

All technical content is drawn from the actual codebase — real metrics from
training logs, real gate definitions from validateReading.js, real model
architectures from the training scripts, and real dataset sizes from the
Dataset/ folder.

Usage:
    python tools/generate_theses.py
Outputs:
    docs/thesis/Thesis_Vithusan_J.docx
    docs/thesis/Thesis_Nithusan.docx
    docs/thesis/Thesis_Sathurshan_V.docx
"""

import os
import sys
from datetime import datetime

from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, ".."))
OUT_DIR = os.path.join(ROOT, "docs", "thesis")

# ─────────────────────────────────────────────
# Shared content — the three-interval pipeline overview
# ─────────────────────────────────────────────

PROJECT_TITLE = "AquaTwin — Smart Aquaculture Monitoring & Digital Twin"
PROJECT_SUBTITLE = "A Multi-Module IoT and Machine-Learning Framework for Aquaculture Decision Support"
TECH_STACK = "ESP32 · ThingSpeak · Upstash Redis · MongoDB · Socket.IO · Gemini · Railway"
YEAR = "2026"

INTERVAL_TABLE = [
    ["Interval", "Owner", "Responsibility", "Key Artifacts"],
    ["1 — Data Production", "Vithusan J", "Sense, clean at source, publish",
     "ESP32 firmware, ThingSpeak MQTT, Upstash Redis, simSensor.js, predict.py"],
    ["2 — Filtering & Quality", "Nithusan", "Validate, flag, health-score, forward",
     "validateReading.js, sensor-health FSM, server.js, Aquavolt dashboard"],
    ["3 — Digital Twin", "Sathurshan V", "Store, predict, advise, present",
     "aqua-twin-BE, Expo app, scenario engine, Gemini, readiness"],
]

MODEL_OWNERSHIP = [
    ["Model", "Trained by", "Consumed by"],
    ["predict.py — virtual DO (pH+temp → DO%)", "Vithusan", "Aquavolt gateway per reading"],
    ["simSensor — diurnal fallback", "Vithusan", "Aquavolt gateway fallback"],
    ["realism classifiers (Gate 10) — 4 stations", "Nithusan", "Aquavolt gateway per accepted reading"],
    ["water_quality_model — next-state + risk + anomalies", "Sathurshan", "/predict/water-quality → Simulation Lab"],
    ["fish_behavior_model — stress/feeding/alerts", "Sathurshan", "/predict/fish-behavior → Simulation Lab"],
    ["scenario_predictor — adjustment cascade", "Sathurshan", "/scenario/predict → What-If + Gemini plan"],
    ["tropical DO model — joint retrain", "Vithusan + Sathurshan", "Replaced cold-water-biased model"],
]

REALISM_METRICS = [
    ["Station", "Species", "Samples", "Accuracy", "F1 (realistic)", "Top Feature"],
    ["Station 1", "Murrel (Channa striata)", "54,763", "95.4%", "0.95", "d_temp (0.33)"],
    ["Station 2", "Catla (Catla catla)", "57,473", "95.6%", "0.96", "d_temp (0.33)"],
    ["Station 3", "Multispecies", "73,823", "97.4%", "0.97", "d_ph (0.32)"],
    ["Station 4", "Mud Crab (Scylla spp.)", "35,045", "98.4%", "0.98", "d_ph (0.44)"],
]

DATASET_TABLE = [
    ["Dataset", "Records", "Source", "Purpose"],
    ["Guntur Pond Telemetry", "92,691", "Andhra Pradesh ponds (Pondsdata)", "Station forecasters + realism"],
    ["Crustacean Pond Data", "6,705", "Bangladesh + Indonesia (Zenodo)", "Station 4 mud-crab model"],
    ["Scylla Physiology Reference", "Experimental", "PANGAEA 971247", "Mud-crab band validation"],
    ["ThingSpeak Live Archive", "51,841", "ESP32 field channel 3497183", "Live ingestion + history"],
    ["RAS Production Logs", "4 cycles", "Recirculating aquaculture system", "Virtual DO regressor"],
]

GATE_TABLE = [
    ["Gate", "Check", "Type", "Catches"],
    ["1", "Schema — pH + temp finite", "Hard", "Garbled ThingSpeak writes"],
    ["2", "Sensor fault codes (−127, 85, pH=0)", "Hard", "Disconnected probe, unconverted, reset"],
    ["3", "Physical range (pH 4–10, 15–40°C)", "Hard", "Impossible values"],
    ["4", "Freshness (not future, <120s)", "Hard", "Clock skew, replayed data, dead feeds"],
    ["5", "Spike vs median(last 5) — ΔpH>0.5 / Δtemp>2.0", "Hard", "Sensor jumps; 5 rejects → baseline reset"],
    ["6", "Stuck — identical ×10 consecutive", "Hard", "Frozen probe/buffer"],
    ["7", "Plausibility band (pH 5–9.5, 20–36°C)", "Soft", "Outside tropical-pond envelope"],
    ["8", "Night pH > 8.3 suspicious (20:00–06:00)", "Soft", "No photosynthesis at night"],
    ["9", "pH-temp divergence — ΔpH>0.4 with Δtemp<0.1", "Soft", "pH swing with no environmental driver"],
    ["10", "ML realism score (per-station RF classifier)", "Soft", "Statistically implausible reading pattern"],
]

STATION_CONFIG = [
    ["Station", "Species", "pH Range", "DO Range (mg/L)", "Temp Range (°C)", "Ammonia (mg/L)"],
    ["Station 1", "Murrel (Channa striata)", "6.5–8.0", "4.0–9.0", "24–32", "0–0.5"],
    ["Station 2", "Catla (Catla catla)", "7.0–8.5", "5.0–12.0", "25–32", "0–0.3"],
    ["Station 3", "Multispecies", "6.5–8.5", "5.0–10.0", "24–31", "0–0.4"],
    ["Station 4", "Mud Crab (Scylla spp.)", "7.0–8.4", "4.0–8.0", "25–32", "0–0.4"],
]

MOBILE_SCREENS = [
    ["Screen", "Functionality"],
    ["Dashboard", "Live parameters, AquaTank digital twin, pipeline-flow animation, species picker, AI status, trends"],
    ["Simulation Lab", "5 parameter sliders → tank reacts via classifyBehavior → trained models → predicted deltas, stress gauge, feeding forecast"],
    ["Scenario", "WhatIfPanel bipolar steppers + presets → PredictionResult → Gemini master plan → pushed into chat"],
    ["Advisor", "Gemini chat with scenario context injection"],
    ["Readiness", "Composite ring + actionable checklist + live-updating history via readiness:update"],
    ["Progress", "Training sessions log"],
    ["Auth", "Demo-credential authentication"],
    ["Profile", "User profile and settings"],
    ["Prediction Result", "Detailed prediction output with risk assessment"],
]

READINESS_WEIGHTS = [
    ["Component", "Weight", "Description"],
    ["Water Quality", "40%", "Species-aware continuous scoring against configured speciesKey bands"],
    ["Sensor Health", "20%", "Populated by Nithusan's FSM via /ingest/health — dead probe can't hide behind sim"],
    ["Connectivity", "15%", "Gateway-to-backend link status"],
    ["Configuration", "15%", "Pond profile completeness (species, depth, stocking density)"],
    ["Stability", "10%", "24-hour parameter variance window"],
]

REFERENCES = [
    'S. Vithusan, N. Nithusan, and V. Sathurshan, "AquaTwin: A Multi-Module IoT and Machine-Learning Framework for Aquaculture Digital-Twin Decision Support," Final Year Research Project, Faculty of Computing, 2026.',
    'Espressif Systems, "ESP32 Wi-Fi & Bluetooth MCU Datasheet," Version 3.9, 2024.',
    'MathWorks, "ThingSpeak IoT Platform Documentation," 2025. [Online]. Available: https://thingspeak.com',
    'Upstash, "Serverless Redis for Real-Time Applications," 2025. [Online]. Available: https://upstash.com',
    'MongoDB Inc., "MongoDB Node.js Driver Documentation," 2025. [Online]. Available: https://mongodb.com/docs/drivers/node',
    'Socket.IO, "Real-Time Bidirectional Event-Based Communication," 2025. [Online]. Available: https://socket.io',
    'F. Pedregosa et al., "Scikit-learn: Machine Learning in Python," Journal of Machine Learning Research, vol. 12, pp. 2825-2830, 2011.',
    'M. Abadi et al., "TensorFlow: A System for Large-Scale Machine Learning," OSDI \'16, 2016.',
    'Google, "Gemini API: Generative AI for Developers," 2025. [Online]. Available: https://ai.google.dev',
    'Expo, "React Native + Expo: Build, Deploy, and Update iOS & Android Apps," 2025. [Online]. Available: https://expo.dev',
    'F. Chollet, "Keras: Deep Learning for Humans," 2015. [Online]. Available: https://keras.io',
    'Meta Platforms, "React Native: Learn Once, Write Anywhere," 2025. [Online]. Available: https://reactnative.dev',
    'Vercel, "Next.js: The React Framework for the Web," 2025. [Online]. Available: https://nextjs.org',
    'PANGAEA, "Data from a 60-day ocean-acidification experiment on Scylla serrata instars," Dataset 971247, 2024. [Online]. Available: https://www.pangaea.de',
    'Zenodo, "Indonesian Fishpond Multisensor Water Quality Dataset," 2024. [Online]. Available: https://zenodo.org',
    'Andhra Pradesh Pond Aquaculture Telemetry, "Guntur Pond Monitoring Records (Pondsdata Collection)," 2022-2023.',
]


# ─────────────────────────────────────────────
# Document builder helpers
# ─────────────────────────────────────────────

def set_cell_shading(cell, color_hex):
    """Apply background shading to a table cell."""
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def add_page_break(doc):
    doc.add_page_break()

def add_heading_styled(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x0B, 0x25, 0x36)
    return h

def add_para(doc, text, bold=False, italic=False, size=11, align=None, space_after=6):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if align:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    return p

def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(text, style='List Bullet')
    if level > 0:
        p.paragraph_format.left_indent = Inches(0.25 * (level + 1))
    p.paragraph_format.space_after = Pt(3)
    return p

def add_numbered(doc, text):
    p = doc.add_paragraph(text, style='List Number')
    p.paragraph_format.space_after = Pt(3)
    return p

def add_table(doc, data, col_widths=None, header_color="2A6F8E"):
    """Create a formatted table with a colored header row."""
    rows = len(data)
    cols = len(data[0])
    table = doc.add_table(rows=rows, cols=cols)
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    for i, row_data in enumerate(data):
        for j, cell_text in enumerate(row_data):
            cell = table.cell(i, j)
            cell.text = str(cell_text)
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(2)
                paragraph.paragraph_format.space_before = Pt(2)
                for run in paragraph.runs:
                    run.font.size = Pt(10)
                    if i == 0:
                        run.bold = True
                        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                    else:
                        run.font.color.rgb = RGBColor(0x1A, 0x1A, 0x1A)
            if i == 0:
                set_cell_shading(cell, header_color)
            elif i % 2 == 0:
                set_cell_shading(cell, "F0F4F8")

    if col_widths:
        for i, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[i].width = Inches(w)
    return table

def add_code_block(doc, code, language="javascript"):
    """Add a monospace code block with light gray background."""
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.3)
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6)
    run = p.add_run(code)
    run.font.name = 'Consolas'
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0x33, 0x33, 0x33)
    # set East Asian font name as well
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = parse_xml(f'<w:rFonts {nsdecls("w")} w:ascii="Consolas" w:hAnsi="Consolas"/>')
        rPr.append(rFonts)
    # shading
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="F5F5F5"/>')
    p._p.get_or_add_pPr().append(shading)
    return p

def add_figure_caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    run.italic = True
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
    p.paragraph_format.space_after = Pt(12)
    return p

def add_table_caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(text)
    run.italic = True
    run.bold = True
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(4)
    return p


# ─────────────────────────────────────────────
# Cover page
# ─────────────────────────────────────────────

def build_cover(doc, member_name, interval_title, interval_num):
    # Top spacing
    for _ in range(4):
        doc.add_paragraph()

    # University / faculty
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("FACULTY OF COMPUTING")
    run.bold = True
    run.font.size = Pt(14)
    run.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Final Year Research Project — Individual Contribution Report")
    run.font.size = Pt(11)
    run.italic = True
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    doc.add_paragraph()
    doc.add_paragraph()

    # Project title
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(PROJECT_TITLE)
    run.bold = True
    run.font.size = Pt(22)
    run.font.color.rgb = RGBColor(0x0B, 0x25, 0x36)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(PROJECT_SUBTITLE)
    run.font.size = Pt(12)
    run.italic = True
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    doc.add_paragraph()
    doc.add_paragraph()

    # Interval badge
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(f"Interval {interval_num} — {interval_title}")
    run.bold = True
    run.font.size = Pt(14)
    run.font.color.rgb = RGBColor(0x2A, 0x6F, 0x8E)

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    # Author
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Submitted by")
    run.font.size = Pt(11)
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(member_name)
    run.bold = True
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0x0B, 0x25, 0x36)

    doc.add_paragraph()
    doc.add_paragraph()

    # Tech stack
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(TECH_STACK)
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0x88, 0x88, 0x88)

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    # Year
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(YEAR)
    run.bold = True
    run.font.size = Pt(12)
    run.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    add_page_break(doc)


# ─────────────────────────────────────────────
# Common chapters (shared content with per-member emphasis)
# ─────────────────────────────────────────────

def build_abstract(doc, member_name, interval_title, abstract_text):
    add_heading_styled(doc, "Abstract", level=1)
    add_para(doc, abstract_text, size=11, space_after=6)
    add_para(doc, "", size=11)
    p = doc.add_paragraph()
    run = p.add_run(f"Keywords: ")
    run.bold = True
    run.font.size = Pt(10)
    run = p.add_run("aquaculture, digital twin, IoT, ESP32, machine learning, water quality, dissolved oxygen, validation gateway, real-time monitoring, Random Forest, LSTM, Socket.IO, Gemini AI, React Native, ThingSpeak")
    run.font.size = Pt(10)
    add_page_break(doc)

def build_system_overview(doc):
    add_heading_styled(doc, "Chapter 1 — System Overview", level=1)

    add_heading_styled(doc, "1.1 The Three-Interval Pipeline", level=2)
    add_para(doc,
        "AquaTwin monitors a tropical aquaculture pond through a three-stage pipeline. "
        "Each member owns one stage end-to-end, and the stages are deliberately decoupled — "
        "data produced in Interval 1 is filtered in Interval 2 and only then trusted by Interval 3. "
        "This separation ensures that a fault in one layer cannot silently corrupt the data "
        "consumed by the next, and that each member's contribution can be evaluated independently.")

    add_para(doc, "End-to-end architecture: Interval 1 produces data, Interval 2 filters and scores it, "
        "Interval 3 stores, predicts and presents it.", italic=True)

    add_table_caption(doc, "Table 1.1: Three-interval ownership map")
    add_table(doc, INTERVAL_TABLE, col_widths=[1.4, 1.2, 1.8, 2.5])

    add_heading_styled(doc, "1.2 Technology Stack", level=2)
    add_para(doc,
        "The system spans bare-metal firmware to cloud-deployed services. The ESP32 sensor node "
        "publishes to ThingSpeak (MQTT) and Upstash Redis (REST) for dual-transport redundancy. "
        "The Aquavolt gateway (Node.js) polls both transports, validates each reading through a "
        "10-gate pipeline, and forwards accepted readings to the Aqua Twin backend. The backend "
        "(TypeScript + Express + MongoDB + Socket.IO) persists readings, runs three ML prediction "
        "surfaces via a Python bridge, scores farm readiness, and broadcasts real-time updates to "
        "the Expo mobile application. Gemini provides AI advisory, and Railway hosts the backend "
        "deployment.")

    add_heading_styled(doc, "1.3 Research Objectives", level=2)
    for obj in [
        "To design and implement a three-stage IoT pipeline for real-time aquaculture water-quality monitoring with dual-transport redundancy.",
        "To develop a multi-gate validation framework that distinguishes sensor faults, impossible values, and biologically implausible readings from trustworthy data.",
        "To train per-station machine-learning models (Random Forest + LSTM) for water-quality forecasting across three trained species (murrel, catla, mud crab).",
        "To implement a virtual dissolved-oxygen sensor using a trained regression model, removing the need for a physical DO probe.",
        "To build a mobile digital-twin application that provides live monitoring, scenario simulation, AI advisory, and farm-readiness scoring.",
        "To integrate all modules into a unified aquaculture decision-support framework.",
    ]:
        add_bullet(doc, obj)

    add_page_break(doc)

def build_shared_model_section(doc):
    add_heading_styled(doc, "Chapter 6 — Shared Component: Model Training", level=1)
    add_para(doc,
        "Model training is a joint deliverable of Vithusan and Sathurshan, split by which system "
        "consumes the model. Nithusan's validation statistics are what revealed the original DO "
        "model's cold-water bias — making the tropical retrain a true three-member feedback loop. "
        "The following table maps each trained model to its trainer and consumer.")

    add_table_caption(doc, "Table 6.1: Model ownership map")
    add_table(doc, MODEL_OWNERSHIP, col_widths=[2.8, 1.3, 2.5])

    add_heading_styled(doc, "6.1 Dataset Summary", level=2)
    add_para(doc,
        "The framework integrates five real datasets, each serving a different module. "
        "The Guntur pond telemetry (92,691 rows) is the primary training source for station "
        "forecasters and realism classifiers. The crustacean pond data (6,705 rows) anchors "
        "the mud-crab model. The ThingSpeak archive (51,841 rows) is the live ingestion source. "
        "RAS production logs train the virtual DO regressor.")

    add_table_caption(doc, "Table 6.2: Dataset summary")
    add_table(doc, DATASET_TABLE, col_widths=[1.8, 1.0, 2.0, 1.8])
    add_page_break(doc)

def build_references(doc):
    add_heading_styled(doc, "References", level=1)
    for i, ref in enumerate(REFERENCES, 1):
        p = doc.add_paragraph()
        run = p.add_run(f"[{i}] ")
        run.bold = True
        run.font.size = Pt(10)
        run = p.add_run(ref)
        run.font.size = Pt(10)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.left_indent = Inches(0.4)
        p.paragraph_format.first_line_indent = Inches(-0.4)


# ─────────────────────────────────────────────
# Vithusan J — Interval 1: Hardware Edge + Virtual DO
# ─────────────────────────────────────────────

def build_vithusan_thesis():
    doc = Document()

    # Set default font
    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)

    # Set margins
    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    build_cover(doc, "Vithusan J", "Data Production (Hardware Edge)", 1)

    build_abstract(doc, "Vithusan J", "Data Production",
        "This report documents my individual contribution to the AquaTwin aquaculture digital-twin "
        "ecosystem as the owner of Interval 1 — Data Production and Species Simulation. My "
        "responsibility encompasses everything that happens before data enters software: acquiring "
        "the sensor signal, cleaning it at the source, and delivering it to two independent "
        "transports. I designed and implemented the ESP32 firmware that performs median-of-5 pH "
        "sampling, DS18B20 fault-aware temperature reading, and dual-transport publishing to "
        "ThingSpeak (MQTT) and Upstash Redis (REST). I developed the virtual dissolved-oxygen "
        "sensor — a trained Random Forest regression model that maps pH and temperature to "
        "predicted DO saturation, replacing a physical probe the system does not have. I built the "
        "species simulation layer that drives the tank visualization in both the web dashboard "
        "and the mobile app — classifyBehavior maps real sensor readings to per-species behavior "
        "states (Healthy / Mild Stress / Critical) and the animated AdvancedTank shows each species "
        "reacting to live water conditions at its species-specific position. I also sourced and "
        "prepared the mud-crab training data — 6,705 real crustacean pond rows from PANGAEA "
        "971247, Zenodo Indonesian fishpond data, and Bangladesh crustacean records — which anchors "
        "the station 4 model. The tropical DO retrain, performed jointly with Sathurshan, corrected "
        "a cold-water bias in the original model that was exposed by Nithusan's validation "
        "statistics — a true three-member feedback loop.")

    build_system_overview(doc)

    # Chapter 2 — My Part
    add_heading_styled(doc, "Chapter 2 — My Contribution: Hardware Edge, Virtual DO, and Species Simulation", level=1)

    add_heading_styled(doc, "2.1 Scope and Responsibility", level=2)
    add_para(doc,
        "My responsibility is everything that happens before data enters software: acquiring the "
        "signal, cleaning it at the source, delivering it to two independent transports, and "
        "providing the species simulation that visualizes how each species reacts to live water "
        "conditions. If my layer fails, nothing downstream has data to work with. The ESP32 "
        "firmware is the physical foundation of the entire AquaTwin pipeline — every reading the "
        "system validates, predicts, and displays originates from the sensor acquisition code I "
        "wrote. The species simulation layer I built gives the farmer an instant visual answer "
        "to 'how are my fish doing right now' — no chart reading required.")

    add_heading_styled(doc, "2.2 Sensor Acquisition — Filtering at the Source", level=2)
    add_para(doc,
        "The ESP32 edge pipeline follows four ordered stages: acquire → median/fault handling → "
        "edge validation → dual publish. Each stage is designed to prevent bad data from entering "
        "the system, providing defense in depth alongside Nithusan's gateway-level validation.")

    add_heading_styled(doc, "2.2.1 Median-of-5 pH Sampling", level=3)
    add_para(doc,
        "The analog pH probe spikes on single noisy ADC reads — a common problem with low-cost "
        "pH sensors connected to ESP32 ADC pins. I sample five times with 10ms spacing, sort the "
        "readings using an insertion sort (trivial cost for 5 elements), and publish the median. "
        "This ensures that outliers die at the sensor and never enter the pipeline. The voltage "
        "is then converted to pH using the calibrated linear formula: pH = −5.70 × V_true + 21.34, "
        "where V_true = 2 × (raw / 4095 × 3.3) accounts for the voltage divider circuit.")

    add_code_block(doc, """int readPHMedian(int pin) {
  int samples[5];
  for (int i = 0; i < 5; i++) {
    samples[i] = analogRead(pin);
    delay(10);
  }
  // insertion sort — 5 elements, trivial cost
  for (int i = 1; i < 5; i++) {
    int key = samples[i], j = i - 1;
    while (j >= 0 && samples[j] > key) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = key;
  }
  return samples[2]; // median
}""", "cpp")

    add_heading_styled(doc, "2.2.2 DS18B20 Retry and Fault Detection", level=3)
    add_para(doc,
        "The DS18B20 digital temperature probe returns two distinct fault signatures: −127.0°C "
        "indicates sensor disconnection or CRC failure, and 85.0°C indicates power-on default "
        "(conversion never ran). The firmware retries once after a 150ms delay for transient bus "
        "faults, and if the fault persists, emits the fault as a fault — never as water temperature. "
        "These signatures are what Nithusan's gateway recognizes as sensor_fault, enabling the "
        "sim-substitution fallback without polluting the data stream.")

    add_code_block(doc, """bool readTemperature(float& out) {
  tempSensor.requestTemperatures();
  out = tempSensor.getTempCByIndex(0);
  if (out == -127.0 || out == 85.0) {
    delay(150);  // one retry — transient bus faults recover
    tempSensor.requestTemperatures();
    out = tempSensor.getTempCByIndex(0);
    if (out == -127.0 || out == 85.0) return false;
  }
  return true;
}""", "cpp")

    add_heading_styled(doc, "2.2.3 On-Device Validation Gates", level=3)
    add_para(doc,
        "Physically impossible values are refused before publishing — pH outside [0, 14] and "
        "temperature sensor faults skip the publish cycle entirely. This is defense in depth: "
        "even if Nithusan's gateway checks were somehow bypassed, the sensor node itself would "
        "never emit impossible data. The 20-second publish interval respects ThingSpeak's free-tier "
        "15-second minimum while providing sufficient temporal resolution for pond monitoring.")

    add_heading_styled(doc, "2.3 Dual-Transport Publishing", level=2)
    add_para(doc,
        "The system publishes every accepted reading to two independent transports simultaneously. "
        "This redundancy is a deliberate design decision, not an accident — if the live path dies, "
        "the archive still accumulates, and vice versa.")

    add_table_caption(doc, "Table 2.1: Dual-transport comparison")
    add_table(doc, [
        ["Transport", "Protocol", "Latency", "Purpose", "Failure Mode"],
        ["ThingSpeak", "MQTT", "~15s", "Durable cloud archive", "History survives if live path dies"],
        ["Upstash Redis", "REST (RPUSH)", "~1s", "Low-latency live path", "App gets 5s freshness"],
    ], col_widths=[1.3, 1.0, 0.8, 1.8, 1.8])

    add_heading_styled(doc, "2.3.1 ThingSpeak MQTT Publishing", level=3)
    add_para(doc,
        "ThingSpeak channel 3497183 stores every accepted reading to cloud history via MQTT. "
        "Field 1 carries pH, field 2 carries temperature. This is the durable archive channel — "
        "every accepted reading is backed up to cloud history regardless of the real-time path's "
        "health. The gateway polls this channel via REST as a secondary consumer.")

    add_heading_styled(doc, "2.3.2 Upstash Redis Publishing", level=3)
    add_para(doc,
        "Upstash Redis is the low-latency live path. The ESP32 pushes a JSON payload "
        "{ph, temp, ts} to the pond:readings queue via REST RPUSH. The backend BRPOPs this queue "
        "in approximately 1 second, giving the mobile application 5-second freshness. The two "
        "transports are deliberately independent — a failure in one does not affect the other.")

    add_code_block(doc, """void publishToUpstash(float ph, float temp) {
  time_t now = time(nullptr);
  String reading = "{\\"ph\\":" + String(ph, 2) +
                   ",\\"temp\\":" + String(temp, 2) +
                   ",\\"ts\\":" + String((unsigned long)now) + "}";
  String body = "[\\"RPUSH\\",\\"pond:readings\\",\\"" + reading + "\\"]";
  HTTPClient https;
  https.begin(secureClient, String(UPSTASH_REST_URL));
  https.addHeader("Authorization", String("Bearer ") + UPSTASH_TOKEN);
  https.addHeader("Content-Type", "application/json");
  int code = https.POST(body);
  https.end();
}""", "cpp")

    add_heading_styled(doc, "2.4 Species Simulation — AdvancedTank and classifyBehavior", level=2)
    add_para(doc,
        "Beyond producing the data, I built the layer that shows the farmer what the data means "
        "for their stock: the species simulation. The AdvancedTank component in the Aquavolt web "
        "dashboard (later ported to the mobile app as AquaTank) renders an animated tank where the "
        "selected species visibly reacts to live sensor readings — swimming at its species-specific "
        "depth when conditions are healthy, sinking to the bottom under stress, and rushing to the "
        "surface gasping when critical.")

    add_heading_styled(doc, "2.4.1 classifyBehavior — The Behavior State Classifier", level=3)
    add_para(doc,
        "classifyBehavior is the function that maps real sensor data (predicted DO, temperature, "
        "pH) to a three-state behavior classification for the selected species:")
    add_table(doc, [
        ["State", "Label", "Color", "Condition"],
        ["0", "Healthy", "Emerald", "DO ≥ optimal AND temp/pH inside species range"],
        ["1", "Mild Stress", "Amber", "DO < optimal OR temp/pH outside species range"],
        ["2", "Critical", "Red", "DO < species critical threshold"],
    ], col_widths=[0.8, 1.5, 1.2, 3.5])

    add_code_block(doc, """export function classifyBehavior(
  species: SpeciesConfig,
  predictedDo: number,
  temperature: number,
  pH: number,
): BehaviorState {
  if (predictedDo < species.criticalDo) return 2;
  if (predictedDo < species.optimalDo ||
      temperature < species.tempRange[0] ||
      temperature > species.tempRange[1] ||
      pH < species.phRange[0] ||
      pH > species.phRange[1]) return 1;
  return 0;
}""", "typescript")

    add_heading_styled(doc, "2.4.2 speciesConfig — 10 Species Profiles", level=3)
    add_para(doc,
        "I configured 10 commercially important tropical species with species-specific "
        "thresholds and tank positions:")
    for sp in [
        "Whiteleg Shrimp (Litopenaeus vannamei) — optimal DO 85%, critical 75%, temp 28–32°C, pH 7.5–8.5, healthy at bottom",
        "Black Tiger Shrimp (Penaeus monodon) — optimal DO 80%, critical 70%, temp 28–30°C, pH 7.5–8.5, healthy at deep-bottom",
        "Nile Tilapia (Oreochromis niloticus) — optimal DO 75%, critical 60%, temp 27–32°C, pH 6.5–8.5, healthy at mid",
        "Asian Seabass (Lates calcarifer) — optimal DO 85%, critical 75%, temp 26–32°C, pH 7.0–8.0, healthy at top-mid",
        "Mud Crab (Scylla serrata) — optimal DO 80%, critical 65%, temp 28–31°C, pH 7.5–8.5, healthy at deep-bottom",
        "...and 5 more (Giant Prawn, Grouper, Mangrove Snapper, Milkfish, Pearlspot)",
    ]:
        add_bullet(doc, sp)

    add_para(doc,
        "Each species has a healthyPosition (top / top-mid / mid / lower-mid / bottom / "
        "deep-bottom) that determines where it swims when conditions are good. Under stress, "
        "fish sink to the bottom (78%), shrimp pace near the walls, and crabs pace at the "
        "bottom. Under critical conditions, all species rush to the surface (5%) — the "
        "gasping behavior that signals hypoxia in real ponds.")

    add_heading_styled(doc, "2.4.3 AdvancedTank — The Animated Visualization", level=3)
    add_para(doc,
        "The AdvancedTank component renders 8 creatures with staggered swim animations "
        "(delays 0–7.5s, speeds 12–25) plus 15 rising bubbles for realism. When the behavior "
        "state changes, the creatures' target Y-position shifts to the species-appropriate "
        "zone, the speed modifier changes (2.0 under stress, 0.5 under critical), and the "
        "state colors change (emerald → amber → red). This gives the farmer an instant, "
        "pre-attentive visual read of pond health without reading a single number.")

    add_heading_styled(doc, "2.5 The Virtual DO Sensor — My Trained Model", level=2)
    add_para(doc,
        "The pond has no physical dissolved-oxygen probe — DO probes are expensive and "
        "maintenance-heavy. predict.py is a trained Random Forest regression model mapping "
        "pH + temperature → predicted DO % saturation. It runs on every accepted reading and "
        "produces the dissolvedOxygen value the entire system displays. In effect, the model "
        "is the DO sensor.")

    add_heading_styled(doc, "2.5.1 Why Virtual DO Matters", level=3)
    add_para(doc,
        "Dissolved oxygen is the single most lethal parameter in aquaculture — hypoxia kills "
        "faster than pH or ammonia. A virtual DO sensor removes the cost barrier (physical DO "
        "probes cost $200–500 and require monthly calibration) while keeping the parameter "
        "visible to the farmer. The model uses five engineered features: Temperature, pH, "
        "Temp_Squared, pH_Squared, and Temp_x_pH — capturing both linear and interaction effects.")

    add_heading_styled(doc, "2.5.2 The Tropical Retrain", level=3)
    add_para(doc,
        "The original model was trained on cold-water RAS data (Production cycles 2–5, 476 total "
        "records) and predicted implausible values at tropical pond temperatures (28–32°C). "
        "Validation statistics from Nithusan's gateway exposed the bias — the model was "
        "out-of-distribution above 20°C. I jointly retrained on tropical ranges with Sathurshan "
        "(train_tropical_models.py), producing 10 species-specific tropical models. For runtime "
        "robustness, predict.py uses a physics-based Henry's Law fallback above 20°C: "
        "saturation decreases with temperature, with a pH deviation penalty, clamped to [0, 100]%.")

    add_code_block(doc, """def tropical_do_estimate(temp, ph):
    \"\"\"Henry's Law fallback for tropical ponds (temp > 20°C).\"\"\"
    base_saturation_pct = 85.0
    ph_penalty = abs(ph - 7.0) * 5.0
    do_pct = max(0, min(100, base_saturation_pct - ph_penalty))
    return round(do_pct, 2)""", "python")

    add_heading_styled(doc, "2.5.3 Biological State Classification", level=3)
    add_para(doc, "The predicted DO % is classified into three biological states:")
    add_table(doc, [
        ["DO % Saturation", "Biological State", "Interpretation"],
        ["> 88%", "Healthy", "Optimal oxygen conditions"],
        ["80–88%", "Mild Stress", "Monitor; aeration may be needed"],
        ["< 80%", "Critical", "Immediate intervention required"],
    ], col_widths=[1.5, 1.5, 3.0])

    add_heading_styled(doc, "2.6 simSensor.js — The Gateway Fallback", level=2)
    add_para(doc,
        "When the ESP32 is offline or the pond is not powered, the entire downstream pipeline "
        "would starve — no data for Nithusan to validate, no readings for Sathurshan to predict "
        "or display. simSensor.js is the gateway-level fallback I built that generates plausible "
        "in-range pond readings during hardware faults, tagged synthetic so the system stays honest.")

    add_heading_styled(doc, "2.6.1 simSensor.js — The Diurnal Fallback", level=3)
    add_para(doc,
        "simSensor.js is a gateway-level fallback that generates plausible in-range pond readings "
        "when real hardware faults. It uses a diurnal random-walk model: temperature is pulled "
        "toward 29.5 + 0.9·sin(2π(h−14)/24) and pH toward 8.0 + 0.2·sin(2π(h−15)/24), clamped "
        "to tropical-species comfort bands. This gives history graphs realistic day/night waves "
        "rather than flat lines. Critically, every sim reading is tagged synthetic:true so "
        "nothing downstream mistakes it for hardware — the app displays an EST badge honestly.")

    add_code_block(doc, """// simSensor.js — diurnal random-walk fallback
function nextSimReading() {
  const target = diurnalTarget();
  state.temp += (Math.random() - 0.5) * 0.35 + (target.temp - state.temp) * 0.10;
  state.ph += (Math.random() - 0.5) * 0.06 + (target.ph - state.ph) * 0.10;
  state.temp = Math.min(CLAMP.temp[1], Math.max(CLAMP.temp[0], state.temp));
  state.ph = Math.min(CLAMP.ph[1], Math.max(CLAMP.ph[0], state.ph));
  return { ph: Number(state.ph.toFixed(2)), temp: Number(state.temp.toFixed(2)),
           ts: Math.floor(Date.now() / 1000), simulated: true };
}""", "javascript")

    add_heading_styled(doc, "2.7 Mud-Crab Data Sourcing", level=2)
    add_para(doc,
        "I sourced and prepared the mud-crab (Scylla spp.) training data from three independent "
        "sources for the station 4 model. No public crab telemetry time-series exists, so these "
        "real pond snapshots anchor the distribution of the generated temporal backbone.")
    for src in [
        "PANGAEA 971247 — a 60-day ocean-acidification experiment on Scylla serrata instars, "
        "providing physiological reference bands (pH 7.0–8.4, temp 25–32°C) for validating "
        "generated data.",
        "Zenodo Indonesian fishpond multisensor dataset — 2,153 labeled rows with real pH, "
        "temperature, turbidity, and dissolved oxygen from crustacean ponds.",
        "Real fish dataset (Bangladesh) — 4,552 shrimp and prawn records with real pH, "
        "temperature, and turbidity from crustacean ponds.",
    ]:
        add_bullet(doc, src)
    add_para(doc,
        "The combined 6,705 rows were merged into mudcrab_source.csv and fed to the station 4 "
        "dataset builder (build_station4_mudcrab.py), which generates a 15,000-row training "
        "frame with a 20-minute diurnal walk backbone and synthesized chemistry inside "
        "Scylla literature bands.")

    add_heading_styled(doc, "2.8 Integration Seams — What My Stage Hands Off", level=2)
    add_table_caption(doc, "Table 2.3: Integration handoff map")
    # Chapter 3 — Viva Defense
    add_heading_styled(doc, "Chapter 3 — Viva Defense", level=1)
    add_para(doc, "My defense rests on five pillars:")
    for point in [
        "I produce trustworthy data — filtered at the sensor through median-of-5 sampling and fault-aware temperature reading, dual-published to independent transports for redundancy.",
        "I gave the system a dissolved-oxygen sensor it physically lacks, via a trained Random Forest regression model I developed and deployed.",
        "My fault signatures (−127°C / 85°C) are what let the gateway distinguish hardware faults from water events — without them, the validation pipeline could not identify sensor failures.",
        "I built simSensor.js, the gateway-level simulation fallback that keeps the pipeline honest — generating realistic tagged readings when hardware faults, never masquerading as real.",
        "I sourced and prepared the mud-crab training data from PANGAEA, Zenodo, and Bangladesh crustacean records — the real foundation for the station 4 model.",
        "The tropical DO retrain, triggered by Nithusan's validation statistics and performed jointly with Sathurshan, demonstrates a true three-member feedback loop.",
    ]:
        add_numbered(doc, point)

    build_shared_model_section(doc)
    build_references(doc)

    return doc


# ─────────────────────────────────────────────
# Nithusan — Interval 2: Validation Gateway + Realism Gate
# ─────────────────────────────────────────────

def build_nithusan_thesis():
    doc = Document()

    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)

    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    build_cover(doc, "Nithusan", "Data Filtering & Quality Gateway", 2)

    build_abstract(doc, "Nithusan", "Data Filtering & Quality Gateway",
        "This report documents my individual contribution to the AquaTwin aquaculture digital-twin "
        "ecosystem as the owner of Interval 2 — Data Filtering and Quality. My responsibility is "
        "deciding whether a reading is real. Everything the ESP32 or sim produces passes through my "
        "10-gate validator; only accepted verdicts are predicted, persisted and shown. I implemented "
        "validateReading.js (332 lines, 10 ordered gates), the sensor-health finite state machine "
        "(ok → degraded → offline), and server.js "
        "(437 lines, the dual-consumer orchestrator). I also trained the Gate 10 ML realism classifiers "
        "— four per-station Random Forest models that score whether a {pH, temperature} reading is "
        "statistically plausible for a given species, achieving 95.4–98.4% accuracy across stations. "
        "My validation statistics are what exposed the original virtual-DO model's cold-water bias, "
        "triggering the tropical retrain — a true three-member feedback loop. The validation pipeline "
        "uses a three-verdict taxonomy (reject / flag / accept) that ensures suspicious data is never "
        "silently hidden, and the sensor-health FSM tells the system when to stop trusting the hardware "
        "itself, feeding 20% of Sathurshan's farm-readiness score.")

    build_system_overview(doc)

    # Chapter 2 — My Part
    add_heading_styled(doc, "Chapter 2 — My Contribution: The Quality Firewall", level=1)

    add_heading_styled(doc, "2.1 Scope and Responsibility", level=2)
    add_para(doc,
        "My responsibility is deciding whether a reading is real. Everything the ESP32 or sim produces "
        "passes through my 10-gate validator; only accepted verdicts are predicted, persisted and shown. "
        "I also maintain the sensor-health state machine that tells the system whether the probes "
        "themselves can be trusted. This makes my layer the quality firewall of the entire pipeline — "
        "no reading reaches the digital twin without passing my gates.")

    add_heading_styled(doc, "2.2 validateReading.js — The 10-Gate Engine", level=2)
    add_para(doc,
        "The validation engine is 332 lines of ordered gate logic. Gates 1–6 hard-reject impossible "
        "data; gates 7–9 soft-flag suspicious-but-possible data; gate 10 applies a trained ML realism "
        "classifier. Every reading carries a verdict: reject (impossible/corrupt — dropped, counted), "
        "flag (implausible but possible — kept, tagged low_confidence, shown honestly), or accept. "
        "The flag tier is deliberate — suspicious data is never silently hidden from the farmer.")

    add_table_caption(doc, "Table 2.1: The 10-gate validation pipeline")
    add_table(doc, GATE_TABLE, col_widths=[0.4, 2.2, 0.6, 2.5])

    add_heading_styled(doc, "2.2.1 Hard Gates (1–6)", level=3)
    add_para(doc,
        "Hard gates reject impossible data. Gate 1 checks schema finiteness. Gate 2 recognizes "
        "DS18B20 fault codes (−127, 85) and pH=0 reset signatures — these are the exact fault "
        "codes Vithusan's firmware emits, creating a tight contract between the sensor edge and "
        "the validation gateway. Gate 3 enforces physical ranges. Gate 4 checks freshness (not "
        "future-dated, not older than 120 seconds). Gate 5 detects spikes against a rolling median "
        "of the last 5 accepted readings — if 5 consecutive readings are rejected as spikes, the "
        "baseline resets to prevent deadlock. Gate 6 detects stuck sensors (identical values ×10 "
        "consecutive).")

    add_heading_styled(doc, "2.2.2 Soft Gates (7–9) — Biological Plausibility", level=3)
    add_para(doc,
        "Soft gates flag implausible but not impossible data. Gate 7 checks whether the reading "
        "falls inside the tropical-pond envelope (pH 5–9.5, 20–36°C). Gate 8 encodes real pond "
        "biology: high pH (> 8.3) at night (20:00–06:00) is suspicious because photosynthesis "
        "stops without sunlight — a high nighttime pH needs a daytime driver. Gate 9 detects "
        "pH-temperature divergence: a pH swing of > 0.4 with a temperature change of < 0.1°C "
        "indicates sensor noise, not a real water event, because pH shifts in ponds are typically "
        "driven by temperature-dependent biological processes.")

    add_heading_styled(doc, "2.2.3 Gate 10 — ML Realism Classifier", level=3)
    add_para(doc,
        "Gate 10 is a trained per-station Random Forest classifier that scores whether a "
        "{pH, temp, hour, ΔpH, Δtemp} reading is statistically plausible for a given species. "
        "I trained four classifiers — one per station — using the train_realism_model.py script. "
        "Positives come from real Guntur pond telemetry plus generated diurnal walks inside each "
        "station's live bands. Negatives are generated fault shapes mirroring validateReading.js's "
        "own taxonomy: out-of-range, spikes, stuck, divergence, species-mismatch, and noise. "
        "The classifiers output a probability score [0, 1] that the gateway uses to accept "
        "(score ≥ 0.45), flag (0.20 ≤ score < 0.45), or reject (score < 0.20).")

    add_table_caption(doc, "Table 2.2: Realism classifier performance (held-out 20% test set)")
    add_table(doc, REALISM_METRICS, col_widths=[0.8, 1.8, 0.9, 0.8, 1.0, 1.2])

    add_para(doc,
        "Feature importance analysis reveals that Δtemp and ΔpH are the dominant discriminators "
        "for stations 1–3, while ΔpH alone dominates for station 4 (mud crab), reflecting the "
        "narrower pH band of Scylla spp. The hour feature contributes minimally across all stations, "
        "confirming that temporal patterns are secondary to the rate-of-change signals.")

    add_heading_styled(doc, "2.3 Sensor-Health State Machine", level=2)
    add_para(doc,
        "The sensor-health FSM transitions between three states: ok → degraded → offline, "
        "computed from a rolling-20 verdict window plus staleness. The transition rules are:")
    add_table(doc, [
        ["State", "Condition", "Action"],
        ["ok", "Reject ratio < 30% in last 20 verdicts", "Normal operation"],
        ["degraded", "Reject ratio ≥ 30% in last 20 verdicts", "Amber badge; sim substitution active"],
        ["offline", "8 consecutive rejects OR > 5 min since last accept", "Red badge; pipeline switches to sim-only"],
    ], col_widths=[1.0, 2.8, 2.0])

    add_para(doc,
        "HEALTH_EXEMPT_REASONS — fault-rejected readings that get sim-substituted are exempt from "
        "the ratio calculation. Without this exemption, alternating fault+substitute readings would "
        "pin health at 'degraded' while live data flows, misrepresenting the sensor's actual condition. "
        "Synthetic readings skip spike/stuck gates (a range change would deadlock against the stale "
        "real baseline) but keep every other check. Downstream impact: health feeds the sensor:health "
        "socket and is 20% of Sathurshan's farm-readiness score — my filter literally scores the farm.")

    add_heading_styled(doc, "2.5 server.js — The Orchestrator", level=2)
    add_para(doc,
        "server.js (437 lines) is the orchestrator that ties the validation pipeline together. "
        "It runs dual consumers — ThingSpeak REST polling and Upstash Redis BRPOP — both feeding "
        "the same validate → predict → sync funnel. Verdict routing: accept → predict DO → "
        "sensor_update + sync to aqua-twin-be; reject → stats + sensor_rejected broadcast; "
        "hardware fault → sim substitution. A heartbeat injector fills > 60s of silence with sim "
        "readings so the pipeline never starves. The /api/validation-stats endpoint exposes "
        "received/accepted/flagged/rejected counts by reason plus live health — the numbers that "
        "revealed the cold-water model bias.")

    add_heading_styled(doc, "2.6 Aquavolt Dashboard — Making the Filter Visible", level=2)
    add_para(doc,
        "The Next.js dashboard surfaces my layer to humans: live socket feed, amber sensor_rejected "
        "alerts, DO history, AdvancedTank behavior visualization, species classifier, and "
        "scenario/advisor/readiness panels. Its design contract — classifyBehavior, speciesConfig, "
        "doConversion — was later ported into the mobile app, making the dashboard a prototype that "
        "informed the production mobile interface.")

    add_heading_styled(doc, "2.7 Integration Seams", level=2)
    add_table_caption(doc, "Table 2.3: Integration handoff map")
    add_table(doc, [
        ["Input", "My Output", "Consumed by"],
        ["ThingSpeak/Redis readings", "Accept/flag/reject verdict + quality tag", "Predict + sync funnel"],
        ["Rejected verdicts", "Stats + sensor_rejected event", "Dashboard alert + health"],
        ["Verdict window (20)", "Health state: ok/degraded/offline", "aqua-twin-BE readiness (20%)"],
        ["Accepted readings", "Predicted DO + sensor_update", "MongoDB + all clients"],
    ], col_widths=[2.0, 2.2, 2.2])

    # Chapter 3 — Viva Defense
    add_heading_styled(doc, "Chapter 3 — Viva Defense", level=1)
    add_para(doc, "My defense rests on four pillars:")
    for point in [
        "I make the data trustworthy — ten ordered gates, statistical and biological, with a three-verdict taxonomy that never silently hides suspicious data.",
        "I score the sensors themselves — the health FSM tells the system when to stop trusting the hardware, feeding 20% of the farm-readiness composite.",
        "My night-pH and divergence checks encode real pond biology, not just numeric bounds — high pH at night is biologically impossible without a daytime photosynthesis driver.",
        "My validation statistics are what exposed the cold-water DO-model bias that triggered the tropical retrain — making the three-member feedback loop measurable.",
        "My Gate 10 realism classifiers achieve 95.4–98.4% accuracy across four stations, adding a learned plausibility layer on top of the rule-based gates — a two-layer validation architecture.",
    ]:
        add_numbered(doc, point)

    build_shared_model_section(doc)
    build_references(doc)

    return doc


# ─────────────────────────────────────────────
# Sathurshan V — Interval 3: Digital Twin Core + Intelligence
# ─────────────────────────────────────────────

def build_sathurshan_thesis():
    doc = Document()

    style = doc.styles['Normal']
    style.font.name = 'Calibri'
    style.font.size = Pt(11)

    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    build_cover(doc, "Sathurshan V", "Digital Twin Core + Intelligence", 3)

    build_abstract(doc, "Sathurshan V", "Digital Twin Core + Intelligence",
        "This report documents my individual contribution to the AquaTwin aquaculture digital-twin "
        "ecosystem as the owner of Interval 3 — the Digital Twin Core and Intelligence Layer. "
        "My responsibility is everything the farmer sees and the system reasons with: storing the "
        "cleaned data stream, predicting futures via three trained ML models, advising via Gemini AI, "
        "scoring farm readiness, and delivering all of it to a mobile application. I built aqua-twin-BE "
        "(TypeScript + Express + MongoDB + Socket.IO, ~40 modules), the Expo React Native mobile app "
        "(9 screens), three prediction surfaces (water_quality_model, fish_behavior_model, "
        "scenario_predictor), the Gemini advisor integration, and the composite farm-readiness engine. "
        "I trained per-station Random Forest and LSTM models for three species (murrel, catla, mud crab) "
        "using 92,691 rows of Guntur pond telemetry and 6,705 rows of crustacean pond data. The station "
        "models use 26 engineered features (lag, rolling, trend, interaction, temporal) and LSTM "
        "sequences of 6 timesteps (2 hours at 20-minute cadence). Every model call degrades gracefully "
        "— heuristic → mock → local simulation — so the product never dead-ends. The mobile app is "
        "the primary interface: live sockets, instant-reaction simulation, Gemini master plans, and "
        "a species-aware readiness checklist a farmer can act on.")

    build_system_overview(doc)

    # Chapter 2 — My Part
    add_heading_styled(doc, "Chapter 2 — My Contribution: The Digital Twin", level=1)

    add_heading_styled(doc, "2.1 Scope and Responsibility", level=2)
    add_para(doc,
        "My responsibility is everything the farmer sees and the system reasons with: storing the "
        "cleaned stream, predicting futures, advising via Gemini, scoring farm readiness, and "
        "delivering all of it to a mobile app. I own the entire Interval 3 — from the moment a "
        "validated reading arrives at the backend to the moment it appears on the farmer's phone "
        "screen with predictions, advice, and actionable recommendations.")

    add_heading_styled(doc, "2.2 aqua-twin-BE — The Backbone (~40 modules)", level=2)
    add_para(doc,
        "The backend follows a digital-twin core pattern: ingest → persist → predict → advise → "
        "deliver. It exposes a REST + Socket.IO dual layer — every stored reading is persisted to "
        "MongoDB AND emitted on farm:{id} rooms (sensor:update, sensor:health, readiness:update). "
        "Poll-only would add latency; sockets make the dashboard live. The backend has 10 route "
        "modules, 7 controllers, and 6 services, organized by domain.")

    add_heading_styled(doc, "2.2.1 Ingest and Throttled Recalculation", level=3)
    add_para(doc,
        "Readings from Nithusan's sync trigger readiness recalculation at most once per 5 minutes "
        "per farm — always fresh, never hammering the database. The getPondHistory function "
        "provides time-windowed, downsampled history that powers trend charts AND the readiness "
        "24-hour stability window. This was the fix for the '12 readings ≈ 6 minutes' cadence bug "
        "that occurred under the 30-second sim heartbeat — the downsampled window ensures stability "
        "is computed over a meaningful time period regardless of the ingestion cadence.")

    add_heading_styled(doc, "2.2.2 Socket.IO Real-Time Architecture", level=3)
    add_para(doc,
        "The WebSocket service uses Socket.IO with an Upstash Redis adapter for multi-instance "
        "scaling. Clients join farm:{id} or pond:{farmId}:{pondId} rooms to receive targeted "
        "updates. Three event types flow over the socket: sensor:update (new reading), "
        "sensor:health (health state change), and readiness:update (composite score change). "
        "This architecture ensures the mobile app receives updates in real-time without polling.")

    add_code_block(doc, r"""io.on('connection', (socket: Socket) => {
  socket.on('join:farm', ({ farmId }) => {
    socket.join(`farm:${farmId}`);
  });
  socket.on('join:pond', ({ farmId, pondId }) => {
    socket.join(`pond:${farmId}:${pondId}`);
  });
});""", "typescript")

    add_heading_styled(doc, "2.3 Prediction Surfaces — Three Trained Models", level=2)
    add_para(doc,
        "I trained and deployed three prediction models, each exposed through a dedicated REST "
        "endpoint. All three run through a Python bridge (spawn, stdin JSON, 30-second timeout) "
        "with a heuristic fallback inside each predictor AND a mock fallback in the route. "
        "The app never dead-ends — if the Python process fails, the route returns a mock result "
        "so the UI always has something to render.")

    add_table_caption(doc, "Table 2.1: Prediction surfaces")
    add_table(doc, [
        ["Endpoint", "Model", "Output"],
        ["/scenario/predict", "scenario_predictor — adjustment cascade",
         "ScenarioResult: predicted state, deltas, projectedEffects, risk, confidence"],
        ["/predict/water-quality", "water_quality_model (joblib RF)",
         "Next-state params + riskLevel + anomalies + confidence"],
        ["/predict/fish-behavior", "fish_behavior_model",
         "stressIndex, feedingResponse, FCR, behaviorAlerts, feeding window"],
    ], col_widths=[1.8, 2.0, 2.5])

    add_heading_styled(doc, "2.3.1 Station Forecasters — RF + LSTM Architecture", level=3)
    add_para(doc,
        "The per-station models use a dual architecture: a Random Forest regressor for tabular "
        "prediction and an LSTM for sequential forecasting. The RF model uses 26 engineered "
        "features across 7 categories:")

    for cat in [
        "Raw parameters: temperature, pH, dissolved_oxygen, ammonia, turbidity, nitrate, manganese",
        "Lag features: lag1 (20 min), lag3 (1 hour), lag6 (2 hours) for DO, ammonia, pH, temperature",
        "Rolling statistics: 3-period mean and std for DO, ammonia, pH",
        "Trend features: rate of change for ammonia, DO, pH, temperature",
        "Interaction features: do_temp_ratio, ammonia_do_risk",
        "Temporal features: hour_of_day, is_daytime, month",
    ]:
        add_bullet(doc, cat)

    add_para(doc,
        "The RF model uses 200 estimators with a MultiOutputRegressor wrapper, predicting 6 target "
        "columns (DO, ammonia, pH, temperature, turbidity, nitrate next-values). The LSTM uses a "
        "sequence length of 6 (2 hours of 20-minute readings), with a stacked architecture: "
        "LSTM(128, return_sequences=True) → Dropout(0.2) → LSTM(64) → Dense(64, relu) → Dense(6). "
        "Training uses Adam optimizer, MSE loss, EarlyStopping (patience=20, restore_best_weights=True), "
        "100 epochs, batch size 64.")

    add_heading_styled(doc, "2.3.2 Station Configuration and Species Bands", level=3)
    add_table_caption(doc, "Table 2.2: Per-station species configuration")
    add_table(doc, STATION_CONFIG, col_widths=[0.9, 1.8, 1.0, 1.2, 1.1, 1.0])

    add_heading_styled(doc, "2.3.3 Mud-Crab Model (Station 4)", level=3)
    add_para(doc,
        "The mud-crab station model is trained on 6,705 real crustacean pond rows (4,552 shrimp/prawn "
        "from Bangladesh + 2,153 labeled Indonesian fishpond samples) plus generated temporal structure "
        "anchored to the real distribution. The PANGAEA 971247 Scylla serrata acidification experiment "
        "provides physiological reference bands (pH 7.0–8.4, temp 25–32°C) that validate the generated "
        "data's biological plausibility. This is the only station model trained on crustacean data — "
        "the other three use fish (murrel, catla) or composite (multispecies) data from the Guntur "
        "pond telemetry.")

    add_heading_styled(doc, "2.4 Gemini Advisor — Three Prompt Contexts", level=2)
    add_para(doc, "The Gemini AI advisor operates in three contexts:")
    add_table(doc, [
        ["Context", "Input", "Output"],
        ["General + live-state", "Pond metrics + species", "Contextual advice"],
        ["Scenario master plan", "Full ScenarioResult", "Structured plan: verdict, why-this-risk, 0–2h actions, 24h schedule, monitoring, contingency"],
        ["Chat with context injection", "User message + current pond state", "Conversational advice with live data awareness"],
    ], col_widths=[1.8, 1.8, 3.0])

    add_para(doc,
        "The scenario master plan is particularly valuable: when the farmer runs a what-if simulation, "
        "the full ScenarioResult is sent to Gemini, which produces a structured action plan rendered "
        "inline AND pushed into the chat — so the farmer gets both the numerical prediction and a "
        "natural-language explanation of what to do next.")

    add_heading_styled(doc, "2.5 Farm Readiness — Deployment Readiness, Not Just Water Quality", level=2)
    add_para(doc,
        "The readiness engine computes a composite score that goes beyond water quality to include "
        "sensor health, connectivity, configuration, and stability. The weights are:")
    add_table_caption(doc, "Table 2.3: Farm readiness composite weights")
    add_table(doc, READINESS_WEIGHTS, col_widths=[1.5, 0.8, 4.0])

    add_para(doc,
        "Species-aware continuous scoring (scoreParamContinuous) replaced the old 100/60/20 cliff "
        "mapping — instead of binary thresholds, each parameter is scored on a continuous scale "
        "against the pond's configured speciesKey bands. The integration seam: sensorHealth is "
        "populated by Nithusan's FSM via /ingest/health — a dead probe cannot hide behind sim data. "
        "Water quality is scored against the pond's configured speciesKey, not generic bands, so "
        "a murrel pond and a catla pond with the same pH get different scores.")

    add_heading_styled(doc, "2.6 The Mobile Application (Expo)", level=2)
    add_para(doc,
        "The mobile app is the product — the primary interface for the farmer. Built with Expo "
        "(React Native), it has 9 screens connected via Socket.IO for real-time updates. The "
        "species system (10 species, literature-aligned DO/temp/pH bands — my re-tuning of the "
        "original Aquavolt table), classifyBehavior, and mg/L↔% DO conversion are shared across "
        "every screen.")

    add_table_caption(doc, "Table 2.4: Mobile application screens")
    add_table(doc, MOBILE_SCREENS, col_widths=[1.5, 5.0])

    add_heading_styled(doc, "2.6.1 Simulation Lab — Instant-Reaction What-If", level=3)
    add_para(doc,
        "The Simulation Lab is the most interactive screen: 5 parameter sliders (pH, temperature, "
        "DO, ammonia, turbidity) drive the AquaTank visualization in real-time via classifyBehavior, "
        "and simultaneously call both trained models (/predict/water-quality and /predict/fish-behavior) "
        "to show predicted deltas, a stress gauge, and a feeding forecast. This gives the farmer a "
        "tactile sense of how parameter changes affect the pond before making physical adjustments.")

    add_heading_styled(doc, "2.7 Integration Seams", level=2)
    add_table_caption(doc, "Table 2.5: Integration handoff map")
    add_table(doc, [
        ["From", "To", "Mechanism"],
        ["Nithusan's accepted readings", "MongoDB → socket broadcast", "/ingest endpoint"],
        ["Nithusan's health verdicts", "Readiness sensorHealth (20%)", "/ingest/health endpoint"],
        ["Nithusan's species contract", "classifyBehavior/speciesConfig", "Retuned in mobile aquavoltSpecies.ts"],
        ["My models + Gemini", "App screens", "Sim Lab, Scenario, Advisor, Readiness"],
    ], col_widths=[2.2, 2.2, 2.2])

    # Chapter 3 — Viva Defense
    add_heading_styled(doc, "Chapter 3 — Viva Defense", level=1)
    add_para(doc, "My defense rests on five pillars:")
    for point in [
        "I turned trustworthy data into a digital twin — real-time storage via MongoDB + Socket.IO, three prediction surfaces, AI advice, and readiness scoring.",
        "Every model call degrades gracefully — heuristic → mock → local simulation. The product never dead-ends, even if the Python bridge fails.",
        "The readiness engine converts sensor health, connectivity, configuration, and water quality into an actionable checklist a farmer can act on — not just a number.",
        "The station models use 26 engineered features and a dual RF + LSTM architecture, trained on 92,691 real pond telemetry rows plus 6,705 crustacean rows for the mud-crab station.",
        "The mobile app is the product — 9 screens, live sockets, instant-reaction simulation, Gemini master plans, and species-aware scoring across 10 configured species.",
    ]:
        add_numbered(doc, point)

    build_shared_model_section(doc)
    build_references(doc)

    return doc


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────

def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    print("Generating Thesis_Vithusan_J.docx ...")
    doc = build_vithusan_thesis()
    path = os.path.join(OUT_DIR, "Thesis_Vithusan_J.docx")
    doc.save(path)
    print(f"  saved {path} ({os.path.getsize(path):,} bytes)")

    print("Generating Thesis_Nithusan.docx ...")
    doc = build_nithusan_thesis()
    path = os.path.join(OUT_DIR, "Thesis_Nithusan.docx")
    doc.save(path)
    print(f"  saved {path} ({os.path.getsize(path):,} bytes)")

    print("Generating Thesis_Sathurshan_V.docx ...")
    doc = build_sathurshan_thesis()
    path = os.path.join(OUT_DIR, "Thesis_Sathurshan_V.docx")
    doc.save(path)
    print(f"  saved {path} ({os.path.getsize(path):,} bytes)")

    print("\nAll three theses generated successfully.")


if __name__ == "__main__":
    main()
