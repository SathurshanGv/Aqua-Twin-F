"""Data flow document — the complete pond→pocket journey in one DOCX."""
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
import os

ROOT = os.path.dirname(__file__)
DOCS = os.path.normpath(os.path.join(ROOT, '..', 'docs'))
DIAG = os.path.join(DOCS, 'diagrams')
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
ACC = RGBColor(0x02, 0x84, 0xC7)

doc = Document()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('\nAQUA TWIN — COMPLETE DATA FLOW')
r.font.size = Pt(24); r.bold = True; r.font.color.rgb = ACC
p2 = doc.add_paragraph(); p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
p2.add_run('Pond → Pocket: every hop a reading takes, with the payload that crosses the wire\n'
           'Aquavolt × AquaTwin — ESP32 · ThingSpeak · Upstash Redis · MongoDB · Socket.IO · Gemini').font.size = Pt(10)
doc.add_page_break()


def h1(t):
    hd = doc.add_heading(level=1)
    r = hd.add_run(t); r.font.color.rgb = SLATE; r.font.size = Pt(16)


def h2(t):
    hd = doc.add_heading(level=2)
    r = hd.add_run(t); r.font.size = Pt(12.5); r.font.color.rgb = SLATE


def para(t, italic=False):
    pr = doc.add_paragraph()
    r = pr.add_run(t); r.font.size = Pt(10.5); r.italic = italic


def bullets(items):
    for it in items:
        pr = doc.add_paragraph(style='List Bullet')
        if isinstance(it, tuple):
            r = pr.add_run(it[0] + ' — '); r.bold = True; r.font.size = Pt(10)
            pr.add_run(it[1]).font.size = Pt(10)
        else:
            pr.add_run(it).font.size = Pt(10)


def table(headers, rows):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Light Grid Accent 1'
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i].paragraphs[0].add_run(h)
        c.bold = True; c.font.size = Pt(9)
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].paragraphs[0].add_run(str(v)).font.size = Pt(9)


h1('1. The complete data flow')
pic = doc.add_paragraph(); pic.alignment = WD_ALIGN_PARAGRAPH.CENTER
pic.add_run().add_picture(os.path.join(DIAG, 'dataflow.png'), width=Inches(6.9))
c = doc.add_paragraph(); c.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = c.add_run('End-to-end flow. Blue = production (Vithusan), purple = filtering (Nithusan), green = digital twin (Sathurshan).')
r.font.size = Pt(8.5); r.italic = True; r.font.color.rgb = MUTED

h1('2. Hop-by-hop — the data contract')
para('Each row is one hop a reading makes. The payload column is the literal shape of the data crossing that boundary.')
table(
    ['#', 'From → To', 'Transport', 'Payload', 'Owner'],
    [
        ['1', 'pH probe → ESP32 ADC', 'analog', '5 raw samples → median', 'Vithusan'],
        ['2', 'DS18B20 → ESP32', '1-wire', 'temp or fault code (-127/85)', 'Vithusan'],
        ['3', 'ESP32 → ThingSpeak', 'MQTT', 'field1=pH, field2=temp → ch.3497183', 'Vithusan'],
        ['4', 'ESP32 → Upstash', 'HTTP/Redis', '{ph, temp, ts}', 'Vithusan'],
        ['5', 'aqua-sim → gateway', 'Vercel cron', '{ph, temp, synthetic:true}', 'Vithusan'],
        ['6', 'ThingSpeak/Redis → gateway', 'REST poll + Redis consumer', 'raw feed entry {entryId, field1, field2, created_at}', 'Nithusan'],
        ['7', 'gateway → validateReading', 'in-process', 'parsed {ph, temp, createdAt}', 'Nithusan'],
        ['8', 'validator → verdict', 'in-process', '{status: accept|flag|reject, quality, reason, detail}', 'Nithusan'],
        ['9', 'accepted → predict.py', 'spawn, stdin/stdout', 'pH+temp → {predicted_do, biological_state}', 'Nithusan'],
        ['10', 'gateway → aqua-twin-BE', 'HTTP POST /ingest', '{ph, temp, dissolvedOxygen, source, quality, recordedAt}', 'Nithusan'],
        ['11', 'gateway → aqua-twin-BE', 'POST /ingest/health', '{status, since, consecutiveRejects, lastReason}', 'Nithusan'],
        ['12', 'BE → MongoDB', 'Mongoose', 'PondState doc + FarmReadiness doc', 'Sathurshan'],
        ['13', 'BE → all clients', 'Socket.IO farm:{id}', 'sensor:update · sensor:health · readiness:update', 'Sathurshan'],
        ['14', 'App → BE', 'REST /api/v1', 'scenario, predict, advisor, readiness requests', 'Sathurshan'],
        ['15', 'BE → ML models', 'python bridge (spawn, stdin/stdout JSON, 30s)', 'water_quality · fish_behavior · scenario results', 'Sathurshan'],
        ['16', 'BE → Gemini', 'HTTPS', 'pond context / scenario output → structured advice', 'Sathurshan'],
    ])

h1('3. The three verdicts — what happens to each reading')
table(
    ['Verdict', 'Meaning', 'Gates that produce it', 'What happens next'],
    [
        ['accept', 'Physically possible, plausible', 'passes all 9', 'predict DO → sync→BE → MongoDB → socket broadcast'],
        ['flag', 'Possible but implausible', '7 plausibility · 8 night-pH · 9 divergence', 'kept, tagged low_confidence — shown honestly, never hidden'],
        ['reject', 'Impossible or corrupt', '1–6 schema/fault/range/fresh/spike/stuck', 'dropped, counted in stats, sensor_rejected event, feeds health FSM'],
    ])

h1('4. Failure paths — where data can die and how it survives')
bullets([
    ('Probe disconnect', 'DS18B20 emits -127 → fault gate rejects → sim substitute injected → health reflects real state → pipeline never starves'),
    ('Sensor jump', 'spike gate rejects vs median baseline — but 5 consecutive rejects means the pond really changed → baseline auto-resets, no deadlock'),
    ('Dead feed', 'heartbeat injector fires after 60s silence → sim readings keep the UI and history alive, tagged synthetic'),
    ('Model timeout', 'python bridge 30s → heuristic fallback inside predictor → mock fallback in route — the app never dead-ends'),
    ('Backend down', 'ThingSpeak archive keeps accumulating → backfilled when connectivity returns'),
])

h1('5. Ownership of the flow')
table(
    ['Interval', 'Owner', 'Hops'],
    [['1 · Production', 'Vithusan', '1–5 — sensors, edge filtering, dual publish, sim feed'],
     ['2 · Filtering', 'Nithusan', '6–11 — consume, validate, health-score, DO predict, sync'],
     ['3 · Twin', 'Sathurshan', '12–16 — persist, broadcast, models, Gemini, app']])
para('A reading is only as trustworthy as every hop. Interval 2 is the quality firewall; '
     'interval 3 trusts nothing until it has passed all nine gates.', italic=True)

doc.save(os.path.join(DOCS, 'AquaTwin_DataFlow.docx'))
print('saved')
