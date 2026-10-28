# -*- coding: utf-8 -*-
"""
Generates three professional thesis-style DOCX documents, one per team member,
for the AquaTwin project — content grounded in the group's actual paper
(general/sections/*.tex), experiment_results.json, and the deployed system.

Usage: python make_thesis.py
Output: Thesis_Sathurshan_V.docx, Thesis_Vithusan_J.docx, Thesis_Nithusan.docx
"""

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

OUT_DIR = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'thesis'))

ACCENT = RGBColor(0x0E, 0x6F, 0xA8)
DARK = RGBColor(0x1F, 0x29, 0x37)
GREY = RGBColor(0x6B, 0x72, 0x80)


def set_cell_bg(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:fill'), hex_color)
    tcPr.append(shd)


def title_page(doc, project, member, role, subtitle):
    for _ in range(5):
        doc.add_paragraph()
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(project); r.font.size = Pt(26); r.font.bold = True; r.font.color.rgb = ACCENT
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('Individual Contribution Report'); r.font.size = Pt(15); r.font.color.rgb = GREY
    for _ in range(3):
        doc.add_paragraph()
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(member); r.font.size = Pt(20); r.font.bold = True; r.font.color.rgb = DARK
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(role); r.font.size = Pt(12); r.font.italic = True; r.font.color.rgb = GREY
    doc.add_paragraph()
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(subtitle); r.font.size = Pt(10.5); r.font.color.rgb = GREY
    doc.add_page_break()


def h1(doc, text):
    p = doc.add_heading(text, level=1)
    for r in p.runs: r.font.color.rgb = ACCENT
    return p


def h2(doc, text):
    p = doc.add_heading(text, level=2)
    for r in p.runs: r.font.color.rgb = DARK
    return p


def body(doc, text):
    p = doc.add_paragraph(text)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    for r in p.runs: r.font.size = Pt(11)
    return p


def bullets(doc, items):
    for it in items:
        p = doc.add_paragraph(style='List Bullet')
        r = p.add_run(it); r.font.size = Pt(11)


def code(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.3)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(text)
    r.font.name = 'Consolas'; r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x17, 0x17, 0x17)
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:fill'), 'F3F4F6')
    pPr.append(shd)


def table(doc, headers, rows):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, htext in enumerate(headers):
        c = t.rows[0].cells[i]; c.text = htext; set_cell_bg(c, '0E6FA8')
        for p in c.paragraphs:
            for r in p.runs:
                r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            cells[i].text = str(val)
            for p in cells[i].paragraphs:
                for r in p.runs: r.font.size = Pt(9.5)
    doc.add_paragraph()
    return t


def abstract(doc, text):
    h1(doc, 'Abstract'); body(doc, text); doc.add_paragraph()


def new_doc():
    doc = Document()
    doc.styles['Normal'].font.name = 'Calibri'
    doc.styles['Normal'].font.size = Pt(11)
    return doc


PROJECT = ('AquaTwin: A Low-Cost IoT Digital-Twin Platform for IMTA '
           'Water-Quality Monitoring and Early Warning')
CTX = ('Aquaculture — and in Sri Lanka\u2019s Northern Province, Integrated Multi-Trophic '
       'Aquaculture (IMTA) combining fish, mud crabs and seaweed — is highly vulnerable to '
       'water-quality fluctuation. Farmers in Jaffna and Mannar rely on manual testing and '
       'experience, which is slow and reactive. Commercial dissolved-oxygen probes cost over '
       '$200 USD, placing continuous monitoring out of reach. AquaTwin answers the research '
       'question: can missing critical parameters — especially dissolved oxygen — be inferred '
       'from a small set of low-cost proxy measurements, and can those inferences power a '
       'predictive digital twin for small-scale IMTA farms? The complete system replaces the '
       'physical DO probe with an ~$18 ESP32 sensor node plus a cloud ML model, keeping total '
       'hardware cost below an estimated LKR 60,000 per site.')

# Shared numeric results from the group paper (sections/04_experimental_results.tex)
DO_RESULTS = [
    ['1', 'Random Forest (tuned)', '0.575', '2.93', '1.71', '1.90 %'],
    ['2', 'Voting ensemble', '0.548', '3.02', '2.32', '2.58 %'],
    ['3', 'LightGBM', '0.498', '3.19', '2.61', '2.90 %'],
    ['4', 'XGBoost', '0.493', '3.20', '2.67', '2.98 %'],
    ['5', 'Stacking ensemble', '-0.428', '5.37', '4.86', '5.43 %'],
]
STATION_RESULTS = [
    ['DO', '-0.00 / -0.00', '0.52 / -0.00', '0.39 / -0.02'],
    ['Ammonia', '-0.01 / -36.1', '-0.07 / -0.31', '0.17 / -0.51'],
    ['pH', '-0.01 / -0.01', '0.49 / -0.00', '-1.91 / -0.20'],
    ['Temperature', '-0.00 / -0.01', '0.40 / -0.00', '-0.09 / -0.00'],
    ['Nitrate', '0.00 / -0.00', '0.60 / -0.00', '-0.31 / -0.00'],
]
BENCH = [
    ['Water quality predictor', '460', '408', '496'],
    ['Fish behaviour predictor', '388', '376', '396'],
    ['Scenario predictor', '18,520', '15,875', '20,256'],
]


# --------------------------------------------------------- SATHURSHAN V ----

def build_sathurshan():
    doc = new_doc()
    title_page(doc, PROJECT, 'V. Sathurshan',
               'Cloud Infrastructure, Machine-Learning Models & Intelligent Insights',
               'Backend platform (Node.js/Express/TypeScript + MongoDB + Socket.IO), '
               'per-station RF/LSTM prediction models, fish-stress index, scenario simulation '
               'engine, data-engineering pipeline, anomaly detection, Gemini AI advisor, '
               'and the React Native mobile application.')

    abstract(doc,
        'This report documents my contribution to AquaTwin: the complete cloud and '
        'intelligence layer. I designed and implemented the cloud infrastructure, the '
        'AI-based predictive models (Decision Tree, Random Forest, LSTM), the time-series '
        'prediction pipeline, the fish-stress prediction module, anomaly detection, the '
        'data-engineering pipeline, the scenario simulation engine, the AI advisor '
        'integration, and the intelligent-insights module. On the group paper this maps to '
        'the per-station species-aware models trained on 74,759 real IoT records, the '
        'LSTM→RF→rules scenario cascade, the readiness scoring system, and the multilingual '
        'mobile application that delivers it to farmers.')

    h1(doc, '1. Introduction and Contribution Scope')
    body(doc, CTX)
    body(doc,
        'My components are the parts that turn raw telemetry into a farmer-facing decision '
        'system: the data pipeline that cleans and models the pond data, the prediction '
        'models that forecast water quality and fish stress, the what-if scenario engine, '
        'the advisory intelligence, and the application layer that presents all of it on a '
        'mobile device in Sinhala, Tamil and English.')

    h1(doc, '2. Data Engineering Pipeline')
    body(doc,
        'The primary training corpus is the Pondsdata collection: 74,759 records at '
        '20-minute intervals from three freshwater pond stations in Guntur, India — '
        'Station 1 (murrel, 30,021 rows), Station 2 (catla, 31,696 rows), Station 3 '
        '(multispecies, 30,926 rows) — each with 7 water-quality parameters (temperature, '
        'pH, dissolved oxygen, ammonia, turbidity, nitrate, manganese).')
    bullets(doc, [
        'Cleaning: column-alias normalisation, physiological-limit clipping, '
        'disconnect-sentinel replacement with NaN, incomplete-row dropping, and gap '
        'interpolation up to one hour.',
        'Feature engineering: 29 features — 7 raw parameters, lag features (lag 1/3/6 for '
        'DO, ammonia, pH, temperature, turbidity), rolling 3/6-reading means and standard '
        'deviations, trend features, interaction features (DO/temperature ratio, '
        'ammonia/DO risk), and temporal features (hour, is_daytime, month).',
        'Targets: next-reading values (20 minutes ahead) for six parameters, with an 80/20 '
        'time-ordered split preserving temporal ordering.',
    ])

    h1(doc, '3. Machine-Learning Models')
    h2(doc, '3.1 Per-station water-quality prediction')
    body(doc,
        'Six models were trained (3 stations × 2 architectures). The Random Forest uses a '
        'MultiOutputRegressor with 200 trees, max depth 12 and min_samples_leaf 3. The LSTM '
        'consumes 6-timestep sequences (2 hours of history) through two LSTM layers (128 '
        'and 64 units, dropout 0.2), a dense ReLU layer and six output targets, trained '
        'with Adam/MSE and early stopping (patience 20).')
    table(doc,
        ['Target', 'S1 Murrel (RF/LSTM R²)', 'S2 Catla', 'S3 Multispecies'],
        STATION_RESULTS)
    body(doc,
        'Station 2 (catla) achieved the strongest results — R² 0.52 (DO), 0.49 (pH), 0.40 '
        '(temperature), 0.60 (nitrate). Station 1 (murrel) scored near zero, consistent '
        'with a very stable pond where the persistence baseline is hard to beat. The LSTMs '
        'generally underperformed RF because autocorrelation at 20-minute sampling is very '
        'high — a tabular model with lag features matches temporal deep learning under '
        'these conditions, a finding consistent with the literature.')

    h2(doc, '3.2 Fish behaviour and stress index')
    body(doc,
        'The stress index is a weighted composite in [0,1]: dissolved oxygen 35%, ammonia '
        '30%, temperature 20%, pH 10%, turbidity 5%. It maps to feeding response bands '
        '(excellent ≤0.15, good ≤0.35, reduced ≤0.60, suppressed >0.60), estimates feed '
        'conversion ratio, generates behaviour alerts, and recommends an optimal feeding '
        'window.')
    table(doc,
        ['State', 'Stress', 'FCR', 'Response', 'Alerts', 'Confidence'],
        [
            ['Healthy', '0.00', '1.40', 'Excellent', '0', '0.90'],
            ['Moderate', '0.31', '1.75', 'Good', '1 (low O2)', '0.84'],
            ['Critical', '0.81', '2.31', 'Suppressed',
             '5 (hypoxia, ammonia, heat, turbidity, compound)', '0.74'],
        ])

    h2(doc, '3.3 Scenario simulation engine')
    body(doc,
        'The what-if engine runs a graceful cascade — LSTM → Random Forest → physics-based '
        'rules — so predictions survive missing model artifacts. Five pre-built templates '
        '(feed +20%, aeration failure, overstocking, cold snap, algal bloom) were validated '
        'on Station 1; an ablation confirmed the rules and ML paths produce consistent '
        'predictions at ~0.4 s latency. An honest limitation recorded in the paper: ML '
        'models predict next-step state and do not take operational adjustments as '
        'features, so the rules path carries the causal modelling for interventions.')
    code(doc,
        'if LSTM available:  sequence → predict → confidence 0.88\n'
        'elif RF available:  29-feature vector → predict → confidence 0.85\n'
        'else:             physics rules apply adjustments over horizon → ≥0.50')

    h2(doc, '3.4 Readiness scoring and species-aware risk')
    body(doc,
        'Risk bands are species-specific for six species (tilapia, catfish, carp, murrel, '
        'catla, multispecies) with 20%/40% tolerance bands outside optimal ranges. The '
        'readiness score (0–100) weights DO 30%, ammonia 20%, pH 20%, temperature 15%, '
        'turbidity 10%, nitrite 5%, applies a trend penalty up to −15 for deterioration '
        'signals and a stability bonus up to +10.')

    h1(doc, '4. Cloud Backend and Application')
    body(doc,
        'The backend (Node.js/Express/TypeScript) exposes REST endpoints for '
        'authentication, pond management, scenario simulation, AI advisory and readiness. '
        'A Python bridge spawns inference scripts as child processes with JSON '
        'stdin/stdout and a 30 s timeout. Real-time updates reach clients via Socket.IO '
        'backed by Redis. The AI advisor calls Google Gemini with the live pond state to '
        'return actionable, species-aware advice. Alerts are delivered over mobile push, '
        'SMS (SMSLens) and email (AWS SES) — multilingual for rural farmers without '
        'smartphones.')
    h2(doc, '4.1 Bridge latency benchmarks (5 runs)')
    table(doc, ['Script', 'Mean ms', 'Min ms', 'Max ms'], BENCH)
    body(doc,
        'Sub-second inference confirms the bridge architecture is viable for real-time '
        'advisory. The scenario predictor\u2019s ~18.5 s figure is TensorFlow cold-start; '
        'persistent model loading would drop it below one second.')

    h2(doc, '4.2 Mobile application and production deployment')
    bullets(doc, [
        'React Native/Expo app: dashboard with live parameter cards, what-if scenario '
        'panel, AI advisor chat, readiness and training-history screens.',
        'Deployed on Railway: aqua-twin-be service + 500 MB model volume (~129 MB after '
        'XZ compression of the .joblib artifacts), a private-network reverse proxy '
        '(aqua-twin-web) serving the same codebase as a web export, and an ingestion '
        'gateway receiving live ESP32 telemetry.',
        'Live pipeline visualisation in-app: each reading animates across '
        'ESP32→Upstash→Aquavolt→AquaTwin→App coloured by validator verdict, with '
        'per-hop payload tooltips and a private-network boundary.',
    ])

    h1(doc, '5. Limitations and Future Work')
    bullets(doc, [
        'Scenario ML models lack adjustment features — future work: train '
        'intervention-aware models.',
        'TensorFlow cold-start adds ~18 s to scenario calls — persistent model workers '
        'resolve it.',
        'Station 1 (murrel) models cannot beat persistence on a very stable pond.',
        'Field pilots with IMTA farmers in Jaffna/Mannar and solar-powered edge nodes '
        'are planned.',
    ])

    h1(doc, '6. Conclusion')
    body(doc,
        'My contribution supplies the intelligence and delivery layer of AquaTwin: the '
        'data engineering that made 74,759 raw records model-ready, the per-station and '
        'stress models that score and forecast pond state, the cascaded scenario engine, '
        'the Gemini-backed advisor, and the multilingual mobile interface — together '
        'transforming two low-cost sensor readings into predictive early warnings for '
        'small-scale IMTA farmers.')

    doc.save(os.path.join(OUT_DIR, 'Thesis_Sathurshan_V.docx'))
    print('  Thesis_Sathurshan_V.docx')


# ---------------------------------------------------------- VITHUSAN J ----

def build_vithusan():
    doc = new_doc()
    title_page(doc, PROJECT, 'A. J. Vithushan',
               'IoT Edge Engineering — Sensors, Firmware & Real-Time Data Acquisition',
               'ESP32 edge device, PH-4502C + DS18B20 sensor interfaces, two-point pH '
               'calibration, dual MQTT/REST telemetry pipeline.')

    abstract(doc,
        'This report documents my contribution to AquaTwin: the complete IoT edge device '
        'and real-time data acquisition pipeline. I designed and implemented the ESP32 '
        'sensor node, the water-quality sensor interfaces (pH and temperature), the '
        'two-point linear calibration mathematics, and the dual-path telemetry layer that '
        'delivers each reading to the cloud — ThingSpeak MQTT for the archive channel and '
        'an Upstash Redis queue for the ~1–3 second instant path. At ~$18 of hardware the '
        'node substitutes for a $200+ commercial DO probe, whose value is instead inferred '
        'by the cloud ML model.')

    h1(doc, '1. Introduction and Contribution Scope')
    body(doc, CTX)
    body(doc,
        'My component is everything below the cloud: the physical node, its firmware, and '
        'the transport layer. The design principle is strict — the edge collects and '
        'publishes faithfully; it does not interpret, drop, or infer. All quality '
        'decisions are made by the backend validator where they can be revised without '
        're-flashing hardware in the field.')

    h1(doc, '2. Hardware Design')
    table(doc,
        ['Component', 'Part', 'Cost', 'Interface'],
        [
            ['Microcontroller', 'ESP32', '—', 'WiFi + ADC + 1-Wire'],
            ['Temperature', 'DS18B20 (waterproof)', '~$3', '1-Wire, GPIO 4 + 4.7 kΩ pull-up'],
            ['pH sensor', 'PH-4502C module', '~$15', 'Analog, GPIO 35 ADC'],
            ['DO probe', '— none —', '$200+ avoided', 'Replaced by virtual DO regressor'],
        ])
    body(doc,
        'The 12-bit ADC reading is converted using the 3.3 V ESP32 reference and '
        'compensated for the PH-4502C voltage divider. The cost argument is the core of '
        'the paper: approximately $18 of parts replaces a probe costing an order of '
        'magnitude more.')

    h1(doc, '3. Measurement Engineering')
    h2(doc, '3.1 Two-point pH calibration')
    body(doc,
        'Calibration uses two buffer solutions (pH 7.0 and 4.0) to derive slope and '
        'intercept for the linear conversion law:')
    code(doc,
        'm = (pH2 − pH1) / (V2 − V1)\n'
        'c = pH1 − m·V1\n'
        'pH = m·V + c')
    h2(doc, '3.2 Median-of-five sampling')
    body(doc,
        'A single ADC read is noisy; the firmware samples five readings 8 ms apart, '
        'insertion-sorts and takes the median before calibration — suppressing spike '
        'noise without the lag of a long moving average.')
    h2(doc, '3.3 Fault-transparent temperature sensing')
    body(doc,
        'The DS18B20 reports recognisable fault codes: −127 °C means the device is absent '
        'from the 1-Wire bus; +85 °C means powered but unconverted. The firmware passes '
        'these through verbatim so the backend validator can count and report them — '
        'during a real field wiring fault, 1,464 consecutive sensor_fault rejects were '
        'recorded and the app displayed an honest offline state rather than a frozen '
        'plausible value.')

    h1(doc, '4. Telemetry Pipeline')
    h2(doc, '4.1 ThingSpeak MQTT — archive channel')
    bullets(doc, [
        'mqtt3.thingspeak.com:1883, device-scoped credentials, publish to '
        'channels/3497183/publish every ~20 s to respect the free-tier rate limit.',
        'Non-blocking reconnect loop (5 s retry) so broker outages never stall the '
        'instant path.',
    ])
    h2(doc, '4.2 Upstash Redis — instant path')
    body(doc,
        'Every reading is also RPUSHed to pond:readings over HTTPS, giving the backend a '
        '1–3 second path versus ThingSpeak\u2019s polled archive. A subtle bring-up defect '
        '— passing raw JSON instead of an escaped string argument — produced HTTP 400 '
        'until corrected.')
    h2(doc, '4.3 NTP timestamps')
    body(doc,
        'Payloads are stamped from pool.ntp.org/time.nist.gov; the publisher waits up to '
        '~8 s for a sane epoch because the validator rejects missing, future or stale '
        'timestamps.')

    h1(doc, '5. Results')
    bullets(doc, [
        'Dual-path publishing verified in production: 50,000+ ThingSpeak channel entries '
        'plus continuous Upstash pushes observed in cloud logs.',
        'Fault codes propagated as information: 1,464 sensor_fault events counted during '
        'a disconnected-sensor episode, all correctly rejected and none stored.',
        'Edge BOM held under ~$20, preserving the platform\u2019s LKR-60,000-per-site '
        'affordability claim.',
    ])

    h1(doc, '6. Limitations and Future Work')
    bullets(doc, [
        'Plaintext MQTT and compiled-in credentials — flagged for TLS and externalised '
        'configuration in the paper\u2019s limitations.',
        'No local store-and-forward: a circular buffer would bridge longer WiFi outages.',
        'Solar power integration for off-grid rural deployment is planned.',
    ])

    doc.save(os.path.join(OUT_DIR, 'Thesis_Vithusan_J.docx'))
    print('  Thesis_Vithusan_J.docx')


# ----------------------------------------------------------- NITHUSHAN ----

def build_nithusan():
    doc = new_doc()
    title_page(doc, PROJECT, 'N. D. F. Nithushan',
               'Environmental Risk Monitoring — Risk Detection, Validation Algorithms & Alerting',
               'Environmental sensor integration, nine-check reading validator, sensor-health '
               'state machine, risk-detection algorithms and the multilingual alert module.')

    abstract(doc,
        'This report documents my contribution to AquaTwin: the environmental risk '
        'monitoring system. I designed and implemented the sensor-integration layer, the '
        'risk-detection algorithms, and the risk alert module — realised as a three-tier '
        'validation gateway that inspects every incoming reading (schema, sensor fault '
        'codes, physical range, freshness, spike, stuck-sensor, plausibility, night-time '
        'pH, cross-parameter divergence), a health state machine that propagates '
        'ok/degraded/offline status to the farmer\u2019s phone, and the alert delivery '
        'layer spanning push, SMS and email in Sinhala, Tamil and English. The module '
        'proved itself in production by rejecting 1,464 consecutive fault readings during '
        'a live sensor disconnection without storing a single bad record.')

    h1(doc, '1. Introduction and Contribution Scope')
    body(doc, CTX)
    body(doc,
        'A monitoring platform is only as trustworthy as its data. A disconnected probe '
        'that reports a plausible-looking number is worse than no sensor at all — a '
        'farmer may act on it. My component is the risk-monitoring layer that stands '
        'between raw telemetry and the farmer\u2019s decisions: it validates every '
        'reading, tracks sensor health, scores environmental risk and drives the '
        'alerts that make the system an early-warning tool rather than a dashboard.')

    h1(doc, '2. Sensor Integration')
    body(doc,
        'The monitoring layer consumes the edge node\u2019s pH and temperature stream '
        'through two transports — an instant Redis queue (1–3 s) and the ThingSpeak '
        'archive poller — and exposes the virtual DO estimate produced by the ML '
        'component as a third logical sensor. Cross-path deduplication on a '
        'minute-bucket key prevents the same physical reading counted twice.')

    h1(doc, '3. Risk-Detection Algorithms')
    h2(doc, '3.1 Three-tier verdict model')
    body(doc,
        'Every reading receives one of three verdicts: reject (never persisted), flag '
        '(persisted as low_confidence so downstream views can mark it EST), or accept. '
        'Order matters — the first failing check wins, and the reason is recorded for '
        'statistics and operator visibility.')
    h2(doc, '3.2 Hard rejection checks')
    table(doc,
        ['#', 'Check', 'Rule', 'Reason code'],
        [
            ['1', 'Schema', 'pH/temp must be finite numbers', 'invalid_ph / missing_temp'],
            ['2', 'Sensor fault', 'temp ∈ {−127, 85}; pH = 0', 'sensor_fault / sensor_reset'],
            ['3', 'Physical range', 'pH ∈ [4,10]; temp ∈ [15,40] °C', '*_out_of_range'],
            ['4', 'Freshness', 'parses; not future; ≤ 120 s old', 'bad/future_timestamp, stale_feed'],
            ['5', 'Spike', 'ΔpH > 0.5 or Δtemp > 2.0 vs median of last 5', 'spike (baseline resets after 5)'],
            ['6', 'Stuck sensor', 'identical values ≥ 10 consecutive reads', 'stuck_sensor'],
        ])
    h2(doc, '3.3 Soft flag checks')
    table(doc,
        ['#', 'Check', 'Rule', 'Code'],
        [
            ['7', 'Plausibility band', 'pH ∉ [5,9.5] or temp ∉ [20,36] °C', '*_implausible'],
            ['8', 'Night-time pH', 'pH > 8.3 between 20:00–06:00', 'implausible_night_ph'],
            ['9', 'Cross-param divergence', 'ΔpH > 0.4 while Δtemp < 0.1', 'ph_temp_divergence'],
        ])
    body(doc,
        'The night-pH rule encodes aquaculture domain knowledge: after photosynthesis '
        'stops, pond pH falls rather than rises, so a high-night pH is physiologically '
        'suspicious. The divergence rule catches phantom pH swings that have no '
        'environmental driver.')

    h1(doc, '4. Sensor-Health State Machine and Alerting')
    code(doc,
        'ok ──► degraded ──► offline\n'
        'offline : ≥8 consecutive rejects OR no accepted reading in 5 min\n'
        'degraded: ≥30% of last 20 verdicts were rejects\n'
        'reported: on every state change + 60 s heartbeat → sensor:health event')
    body(doc,
        'The alert module delivers risk notifications across three channels — mobile '
        'push, SMS via SMSLens, and email via AWS SES — all localised (Sinhala, Tamil, '
        'English) because the target farmers may not own smartphones. Alerts fire on '
        'threshold breach, health-state transitions and model-driven early warnings '
        '(6–24 h ahead where the station models support it).')
    h2(doc, '4.1 Virtual-sensor fallback')
    body(doc,
        'For demonstration continuity, a hardware-class reject (fault codes, out-of-range) '
        'can trigger substitution of an in-range reading from a serverless simulator '
        'service — always tagged source=virtual_sensor and quality=low_confidence so '
        'simulated data is never represented as real measurement.')

    h1(doc, '5. Results')
    bullets(doc, [
        'Production fault detection: a DS18B20 disconnection produced 1,464 consecutive '
        'sensor_fault rejects — all counted, none persisted, health correctly reported '
        'offline.',
        'Honest-state propagation verified end-to-end: the mobile badge showed '
        '"Sensor Offline" while readings faulted and flipped to live on recovery.',
        'Validator statistics exposed live at /api/validation-stats (received / accepted / '
        'flagged / rejected / byReason) and visualised in the app\u2019s pipeline view.',
        'The nine-check design caught real-world failure modes missed by simple range '
        'checks — fault codes, stuck sensors, stale feeds and physiologically '
        'implausible night readings.',
    ])

    h1(doc, '6. Limitations and Future Work')
    bullets(doc, [
        'Thresholds are heuristic but env-tunable (VAL_*); field calibration against '
        'real IMTA ponds is planned.',
        'Spike rejects currently look only at a 5-reading window; seasonal or '
        'weather-aware baselines would reduce false rejects after storms.',
        'Alert fatigue management (cooldowns, escalation policies) is future work.',
    ])

    h1(doc, '7. Conclusion')
    body(doc,
        'The environmental risk-monitoring component converts an affordable sensor node '
        'into a defensible early-warning system. By validating before trusting — schema, '
        'fault codes, physics, freshness, dynamics and physiology — the platform never '
        'presents a broken sensor as a healthy pond, and the multilingual alert path '
        'ensures the warning reaches the farmer in a language and device they actually '
        'use.')

    doc.save(os.path.join(OUT_DIR, 'Thesis_Nithusan.docx'))
    print('  Thesis_Nithusan.docx')


if __name__ == '__main__':
    print('Building thesis documents...')
    build_sathurshan()
    build_vithusan()
    build_nithusan()
    print('Done.')
