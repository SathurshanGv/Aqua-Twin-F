"""Generate DOCUMENTATION.docx — well-formatted project documentation."""
import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ACCENT = RGBColor(0x0E, 0x6A, 0x8A)   # teal — matches the water theme
DARK = RGBColor(0x1A, 0x1A, 0x2E)
GRAY = RGBColor(0x55, 0x55, 0x55)

doc = Document()

# ---- Base styles ----
normal = doc.styles['Normal']
normal.font.name = 'Segoe UI'
normal.font.size = Pt(10.5)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.15

for lvl, size in [(1, 20), (2, 15), (3, 12.5)]:
    s = doc.styles[f'Heading {lvl}']
    s.font.name = 'Segoe UI'
    s.font.color.rgb = ACCENT if lvl == 1 else DARK
    s.font.size = Pt(size)
    s.font.bold = True
    s.paragraph_format.space_before = Pt(18 if lvl == 1 else 12)
    s.paragraph_format.space_after = Pt(8 if lvl == 1 else 6)


def p(text, bold=False, size=None, color=None, italic=False, space_after=6):
    para = doc.add_paragraph()
    run = para.add_run(text)
    run.bold = bold
    run.italic = italic
    if size: run.font.size = Pt(size)
    if color: run.font.color.rgb = color
    para.paragraph_format.space_after = Pt(space_after)
    return para


def bullet(text, bold_prefix=None):
    para = doc.add_paragraph(style='List Bullet')
    if bold_prefix:
        r = para.add_run(bold_prefix)
        r.bold = True
    para.add_run(text)
    return para


def mono_block(text):
    """Monospace block (code / diagrams) with light shading."""
    para = doc.add_paragraph()
    run = para.add_run(text)
    run.font.name = 'Consolas'
    run.font.size = Pt(8)
    para.paragraph_format.space_after = Pt(10)
    para.paragraph_format.line_spacing = 1.0
    pPr = para._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:fill'), 'F2F4F5')
    pPr.append(shd)
    return para


def table(headers, rows, col_widths=None):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    # header
    for i, h in enumerate(headers):
        cell = t.rows[0].cells[i]
        cell.text = ''
        run = cell.paragraphs[0].add_run(h)
        run.bold = True
        run.font.size = Pt(9.5)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        shd = OxmlElement('w:shd')
        shd.set(qn('w:val'), 'clear')
        shd.set(qn('w:fill'), '0E6A8A')
        cell._tc.get_or_add_tcPr().append(shd)
    # body
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = t.rows[r + 1].cells[c]
            cell.text = ''
            run = cell.paragraphs[0].add_run(str(val))
            run.font.size = Pt(9)
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in t.rows:
                row.cells[i].width = Inches(w)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


# ══════════════════ TITLE PAGE ══════════════════
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run('\n\nAqua Twin')
run.font.size = Pt(36)
run.font.bold = True
run.font.color.rgb = ACCENT

sub = doc.add_paragraph()
sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = sub.add_run('Integrated Aquaculture Monitoring Platform\nComplete Project Documentation')
run.font.size = Pt(14)
run.font.color.rgb = GRAY

p('', space_after=30)

tag = doc.add_paragraph()
tag.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = tag.add_run('ESP32 Hardware  •  Machine Learning  •  Mobile Application')
run.font.size = Pt(11)
run.font.italic = True
run.font.color.rgb = GRAY

p('', space_after=40)

meta = doc.add_paragraph()
meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = meta.add_run('Team: Sathurshan V  •  Vithusan J  •  Nithusan\nOctober 2026')
run.font.size = Pt(11)
run.font.color.rgb = DARK

doc.add_page_break()

# ══════════════════ 1. OVERVIEW ══════════════════
doc.add_heading('1. Project Overview', level=1)
p('Aqua Twin is an integrated aquaculture monitoring platform combining real-time hardware '
  'sensing on ESP32, machine-learning-based dissolved oxygen prediction, and a React Native '
  'mobile application for pond management. The system fuses two sub-projects:')
bullet('the Aquavolt hardware gateway and web stack (Vithusan J & Nithusan),', 'Aquavolt — ')
bullet('the Aqua Twin TypeScript backend and mobile application (Sathurshan V).', 'Aqua Twin — ')
p('A dedicated integration layer bridges the two: shared validation, DO-unit conversion, '
  'species-aware behaviour, sensor-health propagation, and a dual ingestion path '
  '(ThingSpeak archive + Upstash instant queue).')

doc.add_heading('System Architecture', level=2)
mono_block(
"""ESP32 (esp32_aquavolt.ino)
 ├─ PH-4502C pH probe   → GPIO35 → median-of-5 reads
 └─ DS18B20 temp probe  → GPIO4  → fault retry (-127 / 85)
      gates: pH in [0,14] · temp sane · skip cycle on fault
            │
     ┌──────┴───────┐
     │              │
     ▼ MQTT:1883    ▼ HTTPS:443
 ThingSpeak       Upstash Redis
 ch. 3497183      pond:readings
 (archive)        (instant ~1-2s)
     │              │
     │ poll 20s     │ BRPOP
     │              ▼
     └─────►  AQUAVOLT BACKEND :3001
              validateReading.js  — 3-tier verdict
              predict.py          — RF model → DO% (tropical fallback >20C)
              doConversion.js     — DO% ↔ mg/L
              syncToAquaTwin.js   — POST /api/v1/ingest + /ingest/health
                        │
                        ▼
              AQUATWIN BACKEND :3002
              ingest → updatePondState()
               ├─ PondReading → MongoDB
               ├─ socket pond:update / farm:alert
               └─ sensorHealthService → sensor:health
              Public REST: ponds · history · profile · scenario ·
                           advisor · readiness · training
                        │
              MongoDB ──┴── Socket.IO
                        │
                        ▼
              MOBILE APP (aqua-twin-FE)
              Dashboard · AquaTank · SpeciesPicker · AI status ·
              SensorHealthBadge · farm alerts · trends charts
              Scenario · Advisor · Progress · Readiness""")

doc.add_page_break()

# ══════════════════ 2. MEMBER BREAKDOWN ══════════════════
doc.add_heading('2. Team Breakdown', level=1)
table(
    ['Member', 'Owns', 'Location'],
    [
        ['Sathurshan V', 'Aqua Twin backend + mobile app + datasets', 'Sathurshan V/'],
        ['Vithusan J', 'Aquavolt backend + firmware (ESP32)', 'Vithusan J & Nithusan/Aquavolt/backend, /firmware'],
        ['Nithusan', 'Aquavolt frontend + ML pipeline', 'Vithusan J & Nithusan/Aquavolt/frontend, notebooks'],
    ],
    col_widths=[1.3, 3.0, 2.4],
)
p('Vithusan and Nithusan share the Aquavolt module; the split shown is by subsystem.',
  italic=True, color=GRAY, size=9)

# ══════════════════ 3. PART 1 — BACKEND ══════════════════
doc.add_heading('3. Part 1 — Sathurshan V: Aqua Twin Backend', level=1)
p('Sathurshan V/aqua-twin-BE/ — TypeScript/Express + MongoDB on port 3002. '
  'The persistence and intelligence hub: ingest validation, pond state, alerts, '
  'sensor health, scenario engine, Gemini advisor, and farm-readiness scoring.',
  color=GRAY)

doc.add_heading('Routes (src/routes/)', level=2)
table(['Route file', 'Purpose'],
      [
          ['ingestRoutes.ts', 'POST /api/v1/ingest (readings) + /ingest/health (sensor health)'],
          ['pondRoutes.ts', 'Pond state, history (?days&limit downsampled), profile, sensor-health — /public variants'],
          ['scenarioRoutes.ts', 'POST /scenario/predict — scenario engine'],
          ['advisorRoutes.ts', 'Gemini advisor — /advisor/state/public, /advisor/chat'],
          ['chatSessionRoutes.ts', 'Chat session persistence'],
          ['readinessRoutes.ts', 'Farm readiness score (GET + POST /calculate)'],
          ['trainingRoutes.ts', 'Training sessions + stats'],
          ['predictionRoutes.ts', 'ML predictions'],
          ['storageRoutes.ts / authRoutes.ts', 'File storage, JWT auth'],
      ], col_widths=[2.0, 4.7])

doc.add_heading('Services (src/services/)', level=2)
table(['Service', 'Role'],
      [
          ['pondService.ts', 'updatePondState() — persist + emit + threshold alerts'],
          ['sensorHealthService.ts', 'Health state machine → emitSensorHealth'],
          ['websocketService.ts', 'Socket.IO — join:pond/join:farm, pond:update, farm:alert'],
          ['scenarioService.ts', 'Scenario prediction orchestration'],
          ['geminiService.ts + integrations/gemini.ts', 'Gemini advisor'],
          ['chatSessionService.ts', 'MongoDB chat persistence'],
          ['readinessService.ts', 'Farm readiness scoring'],
          ['trainingSessionService.ts', 'Scenario run history'],
          ['pythonBridgeService.ts', 'Spawn Python predictors'],
          ['queue / email / sms / storage', 'Notifications + storage'],
      ], col_widths=[2.6, 4.1])

doc.add_heading('ML models (ml_models/)', level=2)
table(['Model', 'Type'],
      [
          ['station1-3_{lstm,nn,rf}_model', 'Per-station water-quality predictors'],
          ['tropical_{vannamei,monodon,tilapia,seabass,mudcrab,\nscampi,milkfish,grouper,snapper,pearlspot}_rf_model', '10 species-specific RF predictors'],
          ['fish_behavior_model + predictor.py', 'Behavior classification'],
          ['water_quality_model + predictor.py', 'Composite quality'],
          ['scenario_predictor.py', 'What-if simulation'],
      ], col_widths=[3.2, 3.5])
p('Trained on Sathurshan V/Dataset/ — four research datasets: pond water IoT, tilapia IoT '
  'monitoring, Pondsdata, and aquaponics fish-pond sensor data.', italic=True, color=GRAY, size=9)

# ══════════════════ 4. PART 2 — MOBILE ══════════════════
doc.add_heading('4. Part 2 — Sathurshan V: Mobile App (aqua-twin-FE)', level=1)
p('Sathurshan V/aqua-twin-FE/ — React Native / Expo. The primary user-facing surface: '
  'live dashboard, animated tank, species selection, scenario engine, AI advisor, '
  'readiness, and training history.', color=GRAY)

doc.add_heading('Screens (src/screens/)', level=2)
table(['Screen', 'What it does'],
      [
          ['DashboardScreen', 'Live parameter cards (pH/temp/DO/ammonia/nitrite/turbidity), AquaTank, AI Status, SensorHealthBadge, SpeciesPicker, farm alerts, trend charts (24H–6M)'],
          ['ScenarioScreen', 'What-if controls → /scenario/predict, species station picker'],
          ['AdvisorScreen', 'Gemini chat + session history + markdown rendering'],
          ['PredictionResultScreen', 'Scenario result detail'],
          ['ProgressScreen', 'Training sessions + stats'],
          ['ReadinessScreen', 'Farm readiness score + risk breakdown'],
          ['AuthScreen / ProfileScreen', 'Auth + profile'],
      ], col_widths=[1.9, 4.8])

doc.add_heading('Key components', level=2)
table(['Component', 'Role'],
      [
          ['dashboard/AquaTank.tsx', 'Animated tank — creatures at depth by classifyBehavior state, bubbles, scan line, AI tags, crustacean wall-climbing'],
          ['dashboard/SpeciesPicker.tsx', 'Emoji chip → modal picker → persists PondProfile.speciesKey'],
          ['dashboard/LiveParameterCard.tsx', 'Per-parameter card + EST badge for low-confidence readings'],
          ['dashboard/SensorHealthBadge.tsx', 'Live / Unstable / Offline pill'],
          ['dashboard/ParameterChart.tsx', 'react-native-chart-kit line chart, downsampling-aware'],
          ['advisor · scenario · common', 'Chat UI, scenario cards, shared UI'],
      ], col_widths=[2.4, 4.3])

doc.add_heading('Services & state', level=2)
table(['Module', 'Role'],
      [
          ['services/pondService.ts', 'fetchPondHistory, fetchCurrentPond'],
          ['services/pondProfileService.ts', 'GET/PUT /profile/public — speciesKey'],
          ['services/websocketService.ts', 'Socket.IO — pond:update, sensor:health, farm:alert'],
          ['services/chatService.ts', 'Advisor chat sessions'],
          ['store/usePondStore.ts', 'currentPond, sensorHealth, selectedSpeciesId, pondHistory'],
          ['hooks/useRealTimePond.ts', 'Socket pond:update + 10s poll fallback'],
          ['constants/aquavoltSpecies.ts', '10 species + classifyBehavior + zones'],
          ['utils/doConversion.ts', 'DO mg/L ↔ % saturation'],
      ], col_widths=[2.5, 4.2])

# ══════════════════ 5. PART 3 — AQUAVOLT ══════════════════
doc.add_heading('5. Part 3 — Vithusan J & Nithusan: Aquavolt', level=1)
p('Vithusan J & Nithusan/Aquavolt/ — hardware sensing, gateway backend, DO model, '
  'and a Next.js web frontend.', color=GRAY)

doc.add_heading('Backend gateway (backend/)', level=2)
table(['File', 'Role'],
      [
          ['server.js', 'Express + Socket.IO :3001 — polls ThingSpeak REST (20s) + BRPOPs Upstash → validateReading → predict.py → syncToAquaTwin. Emits sensor_update/sensor_rejected. 60s health heartbeat.'],
          ['validateReading.js', '3-tier validator (accept/flag/reject) — range, spike, stuck, freshness, night-pH, pH-temp divergence, DS18B20 fault codes'],
          ['predict.py', 'RF regressor (virtual_do_regressor.pkl) → DO%; tropical physics fallback for T>20C'],
          ['doConversion.js', 'saturationMgL, doPercentToMgL, doMgLToPercent'],
          ['syncToAquaTwin.js', 'POST /api/v1/ingest + /ingest/health'],
          ['upstashClient.js', 'BRPOP pond:readings consumer — instant path'],
      ], col_widths=[1.8, 4.9])

doc.add_heading('Firmware (firmware/esp32_aquavolt.ino)', level=2)
bullet('PH-4502C on GPIO35 — median-of-5 reads')
bullet('DS18B20 on GPIO4 — fault retry, rejects -127/85')
bullet('pH sanity gate [0,14] — skips impossible values')
bullet('Dual publish — ThingSpeak MQTT (archive) + Upstash HTTPS RPUSH (instant ~2s)')
bullet('NTP configTime for real timestamps in queue payloads')
bullet('Non-blocking MQTT retry — Upstash keeps flowing if MQTT drops')

doc.add_heading('Web frontend (frontend/) — optional/secondary', level=2)
bullet('components/Dashboard.tsx — live sensor_update socket, species dropdown, scenario engine, advisor, readiness, training panels')
bullet('components/AdvancedTank.tsx — the tank spec ported to mobile AquaTank')
bullet('components/speciesConfig.ts — 10-species behaviour model (ported to aquavoltSpecies.ts)')
bullet('lib/api.ts + apiConfig.ts — AquaTwin API client + species→key map')

doc.add_heading('ML pipeline (Aquavolt root)', level=2)
bullet('updated_aquaculture_virtual_sensor_pipeline.ipynb — DO model training')
bullet('virtual_do_regressor.pkl / .joblib — trained model')
bullet('Production cycle 2–5.csv — training data')
bullet('plot_*.png — correlation, residuals, importance, comparison charts')

# ══════════════════ 6. INTEGRATION ══════════════════
doc.add_heading('6. Integration Layer', level=1)
p('The bridge between Aquavolt and Aqua Twin:', color=GRAY)
table(['Piece', 'Owner file', 'What it does'],
      [
          ['Validation', 'backend/validateReading.js', '3-tier verdict before prediction'],
          ['Sync', 'backend/syncToAquaTwin.js', 'POST /api/v1/ingest + /ingest/health'],
          ['Instant path', 'upstashClient.js + firmware publishToUpstash', 'Redis queue → ~2s end-to-end'],
          ['Health propagation', 'validator → sensorHealthService → SensorHealthBadge', 'Live/Unstable/Offline state'],
          ['Species model', 'aquavoltSpecies.ts + PondProfile.speciesKey', 'Shared species awareness'],
          ['DO units', 'doConversion (both sides)', '% (model) ↔ mg/L (storage)'],
          ['dataQuality', 'Whole chain', 'good / low_confidence persisted + EST badge'],
      ], col_widths=[1.4, 2.7, 2.6])

doc.add_heading('Data flow', level=2)
table(['Stage', 'pH', 'Temp', 'DO', 'Quality'],
      [
          ['ESP32', 'analog→median', 'DS18B20', '—', 'gates'],
          ['ThingSpeak', 'field1', 'field2', '—', '—'],
          ['Upstash', '{"ph"}', '{"temp"}', '—', 'instant'],
          ['Aquavolt BE', 'validated', 'validated', '% predicted', '3-tier'],
          ['/ingest', '0–14', '-10..60', '%→mg/L', 'dataQuality'],
          ['MongoDB', 'stored', 'stored', 'stored mg/L', 'stored'],
          ['Mobile', 'card + chart', 'card + chart', 'mg/L + ~%', 'EST badge'],
      ], col_widths=[1.4, 1.3, 1.3, 1.3, 1.4])

# ══════════════════ 7. VERIFICATION ══════════════════
doc.add_heading('7. Verification Status', level=1)
table(['Item', 'Status'],
      [
          ['ESP32 → Upstash → backend → MongoDB → mobile', 'Verified end-to-end (~2s)'],
          ['ESP32 → ThingSpeak MQTT', 'Verified — entry 49396+ after device auth fix'],
          ['Validation (accept/flag/reject)', '21 unit paths + live rejects observed'],
          ['Sensor health propagation', 'offline → ok transitions observed live'],
          ['Species picker → PondProfile', 'PUT/GET verified'],
          ['History ?days + downsampling', 'Verified 1–180d'],
          ['Physical ESP32 flash', 'Flashed, live readings arriving'],
          ['Aquavolt Next.js frontend', 'Dropped — "&" path issue; mobile is primary'],
          ['DO model retraining on tropical data', 'Future — needs real DO labels'],
      ], col_widths=[3.8, 2.9])

doc.add_heading('Known limitations & pending work', level=2)
table(['Item', 'Note'],
      [
          ['ThingSpeak MQTT on SG UNIVERSE 2', 'Port 1883 may be blocked — REST fallback or authorized device works'],
          ['pH probe calibration', 'PH-4502C needs Po-pot + buffer calibration (was ~13.9, now ~8.9)'],
          ['Ammonia / turbidity / nitrite', 'No sensors — displayed as static defaults'],
          ['DO model', 'RF trained on cold-water data — tropical fallback >20C; retrain when real DO labels exist'],
          ['Web frontend', 'Optional; mobile is the product'],
      ], col_widths=[2.6, 4.1])

doc.add_heading('Quick commands', level=2)
table(['Task', 'Command'],
      [
          ['Start all', 'start-all.bat'],
          ['Status', 'status.bat'],
          ['Backfill history', 'npx ts-node src/scripts/backfillThingSpeak.ts  (in aqua-twin-BE)'],
          ['Validation stats', 'curl http://localhost:3001/api/validation-stats'],
          ['Sensor health', 'curl http://localhost:3002/api/v1/farms/aquavolt-farm/ponds/aquavolt-pond-1/sensor-health/public'],
      ], col_widths=[1.9, 4.8])

doc.save(os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'Aqua_Twin_Documentation.docx')))
print('Saved Aqua_Twin_Documentation.docx')
