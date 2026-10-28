"""Regenerate the three member thesis DOCXs — deep interval-based analysis + diagrams."""
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
import os

ROOT = os.path.dirname(__file__)
DOCS = os.path.normpath(os.path.join(ROOT, '..', 'docs'))
DIAG = os.path.join(DOCS, 'diagrams')
THESIS = os.path.join(DOCS, 'thesis')

ACCENT = {'vithusan': RGBColor(0x02, 0x84, 0xC7),
          'nithusan': RGBColor(0x7C, 0x3A, 0xED),
          'sathurshan': RGBColor(0x05, 0x96, 0x69)}
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)


def h1(doc, text, color):
    p = doc.add_heading(level=1)
    r = p.add_run(text); r.font.color.rgb = color; r.font.size = Pt(17)
    return p


def h2(doc, text, color=SLATE):
    p = doc.add_heading(level=2)
    r = p.add_run(text); r.font.color.rgb = color; r.font.size = Pt(13)
    return p


def h3(doc, text):
    p = doc.add_heading(level=3)
    r = p.add_run(text); r.font.size = Pt(11); r.font.color.rgb = SLATE
    return p


def para(doc, text, italic=False, size=10.5, color=None):
    p = doc.add_paragraph()
    r = p.add_run(text); r.font.size = Pt(size); r.font.italic = italic
    if color: r.font.color.rgb = color
    return p


def bullets(doc, items, style='List Bullet'):
    for it in items:
        p = doc.add_paragraph(style=style)
        if isinstance(it, tuple):
            r = p.add_run(it[0] + ' — '); r.bold = True; r.font.size = Pt(10)
            r2 = p.add_run(it[1]); r2.font.size = Pt(10)
        else:
            p.add_run(it).font.size = Pt(10)


def table(doc, headers, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Light Grid Accent 1'
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i].paragraphs[0].add_run(h)
        c.bold = True; c.font.size = Pt(9)
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].paragraphs[0].add_run(str(v)).font.size = Pt(9)
    if widths:
        for i, w in enumerate(widths):
            for row in t.rows:
                row.cells[i].width = Inches(w)
    return t


def pic(doc, name, width=6.4, caption=None):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(os.path.join(DIAG, name), width=Inches(width))
    if caption:
        c = doc.add_paragraph(); c.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = c.add_run(caption); r.font.size = Pt(8.5); r.italic = True; r.font.color.rgb = MUTED


def cover(doc, title, subtitle, member, color):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run('\n' + title).font.size = Pt(26)
    for r in p.runs: r.font.color.rgb = color; r.bold = True
    p2 = doc.add_paragraph(); p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p2.add_run(subtitle).font.size = Pt(13)
    for r in p2.runs: r.font.color.rgb = MUTED
    p3 = doc.add_paragraph(); p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p3.add_run('\nIndividual Contribution — ' + member); r.font.size = Pt(12); r.bold = True
    p4 = doc.add_paragraph(); p4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p4.add_run('Aquavolt × AquaTwin — Smart Aquaculture Monitoring & Digital Twin\n'
               'ESP32 · ThingSpeak · Upstash Redis · MongoDB · Socket.IO · Gemini · Railway').font.size = Pt(9)
    for r in p4.runs: r.font.color.rgb = MUTED
    doc.add_page_break()


def shared_intro(doc):
    h1(doc, '1. System Overview — the three-interval pipeline', SLATE)
    para(doc, 'AquaTwin monitors a tropical aquaculture pond through a three-stage pipeline. '
         'Each member owns one stage end-to-end, and the stages are deliberately decoupled — '
         'data produced in stage 1 is filtered in stage 2 and only then trusted by stage 3.')
    pic(doc, 'pipeline.png', caption='End-to-end architecture. Interval 1 produces data, Interval 2 filters and scores it, Interval 3 stores, predicts and presents it.')
    table(doc,
          ['Interval', 'Owner', 'Responsibility', 'Key artifacts'],
          [['1 · Data production', 'Vithusan J', 'Sense, clean at source, publish', 'ESP32 firmware, ThingSpeak MQTT, Upstash Redis, aqua-sim, predict.py'],
           ['2 · Filtering & quality', 'Nithusan', 'Validate, flag, health-score, forward', 'validateReading.js, sensor-health FSM, simSensor.js, server.js, Aquavolt dashboard'],
           ['3 · Digital twin', 'Sathurshan V', 'Store, predict, advise, present', 'aqua-twin-BE, Expo app, scenario engine, Gemini, readiness']])


def shared_models(doc, focus):
    h1(doc, 'Shared component — model training', SLATE)
    para(doc, 'Model training is a joint deliverable of Vithusan and Sathurshan, split by which '
         'system consumes the model. Nithusan\u2019s validation statistics are what revealed the '
         'original DO model\u2019s cold-water bias — making the tropical retrain a true three-member feedback loop.')
    pic(doc, 'models.png', caption='Model ownership map — each trained model and the surface it feeds.')
    table(doc,
          ['Model', 'Trained by', 'Consumed by'],
          [['predict.py — virtual DO (pH+temp→DO%)', 'Vithusan', 'Aquavolt gateway per reading'],
           ['water_quality_model — next-state + risk + anomalies', 'Sathurshan', '/predict/water-quality → Simulation Lab'],
           ['fish_behavior_model — stress/feeding/alerts', 'Sathurshan', '/predict/fish-behavior → Simulation Lab'],
           ['scenario_predictor — adjustment cascade', 'Sathurshan', '/scenario/predict → What-If + Gemini plan'],
           ['tropical DO model — joint retrain', 'Vithusan + Sathurshan', 'replaced cold-water-biased model']])


# ════════════════ VITHUSAN ════════════════
def build_vithusan():
    doc = Document()
    cover(doc, 'VITHUSAN J', 'Interval 1 — Data Production (Hardware Edge)', 'Vithusan J', ACCENT['vithusan'])
    shared_intro(doc)

    h1(doc, '2. My part — the hardware edge', ACCENT['vithusan'])
    para(doc, 'My responsibility is everything that happens before data enters software: '
         'acquiring the signal, cleaning it at the source, and delivering it to two independent '
         'transports. If my layer fails, nothing downstream has data to work with.')

    h2(doc, '2.1 Sensor acquisition — filtering at the source')
    pic(doc, 'esp32.png', caption='ESP32 edge pipeline: acquire → median/fault handling → edge validation → dual publish.')
    bullets(doc, [
        ('Median-of-5 pH sampling', 'the analog pH probe spikes on single noisy ADC reads. I sample five times, sort, and publish the median — outliers die at the sensor and never enter the pipeline.'),
        ('DS18B20 retry + fault detection', 'the probe returns -127°C on disconnect/CRC failure and 85.0°C on power-on unconverted. The firmware retries and emits the fault as a fault — never as water temperature. Those signatures are what Nithusan\u2019s gateway recognizes as sensor_fault.'),
        ('On-device validation gates', 'physically impossible values are refused before publishing — defense in depth alongside the gateway\u2019s checks.'),
    ])

    h2(doc, '2.2 Dual-transport publishing')
    bullets(doc, [
        ('ThingSpeak MQTT — channel 3497183', 'field1=pH, field2=temperature. The durable archive channel — every accepted reading is backed up to cloud history regardless of the real-time path\u2019s health.'),
        ('Upstash Redis', 'the low-latency live path. Redis is where the app gets its 5-second freshness; ThingSpeak is where history survives.'),
    ])
    para(doc, 'The two transports are deliberately independent — if the live path dies the archive '
         'still accumulates, and vice versa. That redundancy is a design decision, not an accident.',
         italic=True)

    h2(doc, '2.3 aqua-sim — the substitute sensor')
    para(doc, 'A serverless Vercel service generating the same {pH, temp} shape the ESP32 emits. '
         'It keeps the whole downstream pipeline exercised when the hardware is offline — the '
         'same validate→predict→sync funnel runs on sim readings marked synthetic, so demos and '
         'testing never depend on a powered pond.')

    h2(doc, '2.4 The virtual DO sensor — my trained model')
    para(doc, 'The pond has no physical dissolved-oxygen probe — DO probes are expensive and '
         'maintenance-heavy. predict.py is a trained model mapping pH + temperature → predicted '
         'DO % saturation. It runs on every accepted reading and produces the dissolvedOxygen '
         'value the entire system displays. In effect the model is the DO sensor.')
    bullets(doc, [
        ('Why it matters', 'DO is the single most lethal parameter in aquaculture — hypoxia kills faster than pH or ammonia. A virtual DO sensor removes the cost barrier while keeping the parameter visible.'),
        ('The tropical retrain', 'the original model was trained on cold-water data and predicted implausible values at 30°C. Validation statistics from Nithusan\u2019s gateway exposed the bias; I jointly retrained on tropical ranges with Sathurshan (train_tropical_models.py).'),
    ])

    h2(doc, '2.5 Integration seams — what my stage hands off')
    table(doc, ['Output', 'Format', 'Consumed by'],
          [['ThingSpeak fields 1/2', 'pH, temp via MQTT + REST', 'Nithusan\u2019s poller'],
           ['Upstash payload', 'pH, temp, timestamp', 'Nithusan\u2019s Redis consumer'],
           ['DS18B20 fault codes', '-127 / 85 / pH=0', 'validator gate 2'],
           ['predicted DO%', 'per accepted reading', 'aqua-twin-BE dissolvedOxygen']])

    h1(doc, '3. Viva defense', ACCENT['vithusan'])
    bullets(doc, [
        'I produce trustworthy data — filtered at the sensor, dual-published to independent transports.',
        'I gave the system a dissolved-oxygen sensor it physically lacks, via a model I trained.',
        'My fault signatures (-127/85) are what let the gateway distinguish hardware faults from water events.',
        'If hardware dies, aqua-sim keeps the pipeline honest — sim readings are tagged, never masquerade as real.',
    ])
    shared_models(doc, 'vithusan')
    doc.save(os.path.join(THESIS, 'Thesis_Vithusan_J.docx'))


# ════════════════ NITHUSAN ════════════════
def build_nithusan():
    doc = Document()
    cover(doc, 'NITHUSAN', 'Interval 2 — Data Filtering & Quality Gateway', 'Nithusan', ACCENT['nithusan'])
    shared_intro(doc)

    h1(doc, '2. My part — the quality firewall', ACCENT['nithusan'])
    para(doc, 'My responsibility is deciding whether a reading is real. Everything the ESP32 or '
         'sim produces passes through my 9-gate validator; only accepted verdicts are predicted, '
         'persisted and shown. I also maintain the sensor-health state machine that tells the '
         'system whether the probes themselves can be trusted.')

    h2(doc, '2.1 validateReading.js — the 9-gate engine (~300 lines)')
    pic(doc, 'validator.png', caption='The ordered gate funnel. Gates 1–6 hard-reject impossible data; 7–9 soft-flag suspicious-but-possible data.')
    para(doc, 'Every reading carries a verdict: reject (impossible/corrupt — dropped, counted), '
         'flag (implausible but possible — kept, tagged low_confidence, shown honestly), or '
         'accept. The flag tier is deliberate — suspicious data is never silently hidden.')

    h3(doc, 'Hard gates')
    table(doc, ['#', 'Check', 'Catches'],
          [['1', 'Schema — pH + temp finite', 'Garbled ThingSpeak writes'],
           ['2', 'Sensor fault codes (-127, 85, pH=0)', 'Disconnected probe, unconverted, reset'],
           ['3', 'Physical range (pH 4–10, 15–40°C)', 'Impossible values'],
           ['4', 'Freshness (not future, <120s)', 'Clock skew, replayed data, dead feeds'],
           ['5', 'Spike vs median(last 5) — ΔpH>0.5 / Δtemp>2.0', 'Sensor jumps; 5 consecutive rejects → baseline reset (no deadlock)'],
           ['6', 'Stuck — identical ×10 consecutive', 'Frozen probe/buffer']])

    h3(doc, 'Soft gates — flag, don\u2019t drop')
    table(doc, ['#', 'Check', 'Why it\u2019s biological'],
          [['7', 'Plausibility band (pH 5–9.5, 20–36°C)', 'Outside the tropical-pond envelope'],
           ['8', 'Night pH > 8.3 only suspicious 20:00–06:00', 'No photosynthesis at night — high pH needs a daytime driver'],
           ['9', 'pH-temp divergence — ΔpH>0.4 with Δtemp<0.1', 'A pH swing with no environmental driver is sensor noise']])

    h2(doc, '2.2 Sensor-health state machine')
    pic(doc, 'health_fsm.png', caption='ok → degraded → offline from a rolling-20 verdict window plus staleness.')
    bullets(doc, [
        ('Rolling-20 window', '≥30% rejects → degraded; 8 consecutive rejects or >5min stale → offline.'),
        ('HEALTH_EXEMPT_REASONS', 'fault-rejected readings that get sim-substituted are exempt from the ratio — otherwise alternating fault+substitute would pin health at degraded while live data flows.'),
        ('Synthetic exemption', 'generated readings skip spike/stuck gates (a range change would deadlock against the stale real baseline) but keep every other check.'),
        ('Downstream impact', 'health feeds the sensor:health socket and is 20% of Sathurshan\u2019s farm-readiness score — my filter literally scores the farm.'),
    ])

    h2(doc, '2.3 simSensor.js — the honest fallback')
    para(doc, 'A diurnal random-walk generator: temperature pulled toward 29.5 + 0.9·sin(2π(h−14)/24), '
         'pH toward 8.0 + 0.2·sin(2π(h−15)/24) — real day/night structure — clamped to tropical-species '
         'comfort bands and tagged synthetic:true so nothing downstream mistakes it for hardware.')

    h2(doc, '2.4 server.js — the orchestrator')
    bullets(doc, [
        ('Dual consumers', 'ThingSpeak REST polling (switched from MQTT after client-ID conflicts — a pragmatic transport tradeoff) + Upstash Redis consumer, both feeding the same validate→predict→sync funnel.'),
        ('Verdict routing', 'accept → predict DO → sensor_update + sync→aqua-twin-be; reject → stats + sensor_rejected broadcast; hardware fault → sim substitution.'),
        ('Heartbeat injector', '>60s of silence → inject sim readings so the pipeline never starves.'),
        ('Observability', '/api/validation-stats exposes received/accepted/flagged/rejected counts by reason plus live health — the numbers that revealed the cold-water model bias.'),
    ])

    h2(doc, '2.5 Aquavolt dashboard — making the filter visible')
    para(doc, 'The Next.js dashboard surfaces my layer to humans: live socket feed, amber '
         'sensor_rejected alerts, DO history, AdvancedTank behavior visualization, species '
         'classifier, scenario/advisor/readiness panels. Its design contract — classifyBehavior, '
         'speciesConfig, doConversion — was later ported into the mobile app.')

    h2(doc, '2.6 Integration seams')
    table(doc, ['Input', 'My output', 'Consumed by'],
          [['ThingSpeak/Redis readings', 'accept/flag/reject verdict + quality tag', 'predict + sync funnel'],
           ['Rejected verdicts', 'stats + sensor_rejected event', 'dashboard alert + health'],
           ['Health state', 'ok/degraded/offline + timestamps', 'aqua-twin-BE readiness (20%)'],
           ['Accepted readings', 'predicted DO + sensor_update', 'MongoDB + all clients']])

    h1(doc, '3. Viva defense', ACCENT['nithusan'])
    bullets(doc, [
        'I make the data trustworthy — nine ordered gates, statistical and biological, with a three-verdict taxonomy.',
        'I score the sensors themselves — the health FSM tells the system when to stop trusting the hardware.',
        'My night-pH and divergence checks encode real pond biology, not just numeric bounds.',
        'My validation stats are what exposed the cold-water DO-model bias that triggered the tropical retrain.',
    ])
    shared_models(doc, 'nithusan')
    doc.save(os.path.join(THESIS, 'Thesis_Nithusan.docx'))


# ════════════════ SATHURSHAN ════════════════
def build_sathurshan():
    doc = Document()
    cover(doc, 'SATHURSHAN V', 'Interval 3 — Digital Twin Core + Intelligence', 'Sathurshan V', ACCENT['sathurshan'])
    shared_intro(doc)

    h1(doc, '2. My part — the digital twin', ACCENT['sathurshan'])
    para(doc, 'My responsibility is everything the farmer sees and the system reasons with: '
         'storing the cleaned stream, predicting futures, advising via Gemini, scoring farm '
         'readiness, and delivering all of it to a mobile app.')

    h2(doc, '2.1 aqua-twin-BE — the backbone (~40 modules)')
    pic(doc, 'twin.png', caption='Digital-twin core: ingest → persist → predict → advise → deliver.')
    bullets(doc, [
        ('REST + Socket.IO dual layer', 'every stored reading is persisted to MongoDB AND emitted on farm:{id} rooms — sensor:update, sensor:health, readiness:update. Poll-only would add latency; sockets make the dashboard live.'),
        ('Ingest + throttled recalc', 'readings from Nithusan\u2019s sync trigger readiness recalculation ≤ once/5min per farm — always fresh, never hammering the DB.'),
        ('getPondHistory', 'time-windowed, downsampled history — powers trend charts AND the readiness 24h stability window (the fix for the "12 readings ≈ 6 minutes" cadence bug under the 30s sim heartbeat).'),
    ])

    h2(doc, '2.2 Prediction surfaces — my three trained models')
    table(doc, ['Endpoint', 'Model', 'Output'],
          [['/scenario/predict', 'scenario_predictor — adjustment cascade', 'ScenarioResult: predicted state, deltas, projectedEffects, risk, confidence'],
           ['/predict/water-quality', 'water_quality_model (joblib RF)', 'next-state params + riskLevel + anomalies + confidence'],
           ['/predict/fish-behavior', 'fish_behavior_model', 'stressIndex, feedingResponse, FCR, behaviorAlerts, feeding window']])
    para(doc, 'All three run through pythonBridge — spawn, stdin JSON, 30s timeout — with a '
         'heuristic fallback inside each predictor AND a mock fallback in the route. The app never dead-ends.',
         italic=True)

    h2(doc, '2.3 Gemini advisor — three prompt contexts')
    bullets(doc, [
        ('General + live-state', 'pond metrics + species → contextual advice'),
        ('Scenario master plan', 'the full ScenarioResult → a structured plan: verdict, why-this-risk, 0–2h actions, 24h schedule, monitoring, contingency — rendered inline AND pushed into the chat'),
    ])

    h2(doc, '2.4 Farm readiness — deployment readiness, not just water quality')
    para(doc, '0.40·waterQuality + 0.20·sensorHealth + 0.15·connectivity + 0.15·configuration + 0.10·stability, '
         'with a per-item checklist persisted to FarmReadiness. Species-aware continuous scoring '
         '(scoreParamContinuous) replaced the old 100/60/20 cliff mapping.')
    bullets(doc, [
        ('The integration seam', 'sensorHealth is populated by Nithusan\u2019s FSM via /ingest/health — a dead probe can\u2019t hide behind sim data.'),
        ('Species-aware', 'water quality is scored against the pond\u2019s configured speciesKey, not generic bands.'),
    ])

    h2(doc, '2.5 The mobile application (Expo)')
    table(doc, ['Screen', 'Substance'],
          [['Dashboard', 'Live params, AquaTank digital twin, pipeline-flow animation, species picker, AI status, trends'],
           ['Simulation Lab', '5 param sliders → tank reacts instantly via classifyBehavior → both trained models → predicted deltas, stress gauge, feeding forecast'],
           ['Scenario', 'WhatIfPanel bipolar steppers + presets → PredictionResult → Gemini master plan → pushed into chat'],
           ['Advisor', 'Gemini chat with scenario context injection'],
           ['Readiness', 'Composite ring + actionable checklist + live-updating history via readiness:update'],
           ['Progress / Profile / Auth', 'Training sessions, demo-credential auth']])
    para(doc, 'The species system (10 species, literature-aligned DO/temp/pH bands — my re-tuning '
         'of the original Aquavolt table), classifyBehavior, and mg/L↔% DO conversion are shared '
         'across every screen.')

    h2(doc, '2.6 Integration seams')
    table(doc, ['From', 'To'],
          [['Nithusan\u2019s accepted readings', '/ingest → MongoDB → socket broadcast'],
           ['Nithusan\u2019s health verdicts', '/ingest/health → readiness sensorHealth (20%)'],
           ['Nithusan\u2019s species contract', 'classifyBehavior/speciesConfig → retuned mobile aquavoltSpecies.ts'],
           ['My models + Gemini', 'app screens — Sim Lab, Scenario, Advisor, Readiness']])

    h1(doc, '3. Viva defense', ACCENT['sathurshan'])
    bullets(doc, [
        'I turned trustworthy data into a digital twin — real-time storage, three prediction surfaces, AI advice, readiness scoring.',
        'Every model call degrades gracefully — heuristic → mock → local simulation. The product never dead-ends.',
        'The readiness engine converts sensor health, connectivity, configuration and water quality into an actionable checklist a farmer can act on.',
        'The mobile app is the product — six tabs, live sockets, instant-reaction simulation, Gemini master plans.',
    ])
    shared_models(doc, 'sathurshan')
    doc.save(os.path.join(THESIS, 'Thesis_Sathurshan_V.docx'))


build_vithusan()
build_nithusan()
build_sathurshan()
print('3 DOCXs written')
