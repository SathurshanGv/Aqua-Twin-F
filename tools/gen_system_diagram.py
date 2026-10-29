#!/usr/bin/env python3
"""Generate docs/diagrams/system_complete.png — the full AquaTwin architecture
on one canvas: hardware edge -> transports -> validation gateway -> twin
backend -> clients, plus datasets/models and deployment infra.

Numbered badges 01-10 mark the live flow; the matching legend is written to
docs/diagrams/system_complete_legend.md for copy-paste into the report/slides.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'docs', 'diagrams'))
os.makedirs(OUT, exist_ok=True)

C_VIT = '#0EA5E9'   # Vithusan — hardware edge
C_NIT = '#8B5CF6'   # Nithusan — quality gateway
C_SAT = '#10B981'   # Sathurshan — digital twin
C_NEU = '#64748B'
C_TRA = '#F59E0B'   # transports
C_CLI = '#EC4899'   # clients
C_DATA = '#0D9488'  # datasets
C_BG = '#F8FAFC'
C_ERR = '#EF4444'


def box(ax, x, y, w, h, text, fc, tc='white', fs=8.2, ec=None, lw=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.006,rounding_size=0.012',
                 facecolor=fc, edgecolor=ec or fc, linewidth=lw))
    ax.text(x + w / 2, y + h / 2, text, ha='center', va='center',
            fontsize=fs, color=tc, fontweight='bold', linespacing=1.25)


def arrow(ax, x1, y1, x2, y2, color=C_NEU, lw=1.7, ls='-', style='-|>', rad=0.0):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style,
                 connectionstyle=f'arc3,rad={rad}',
                 mutation_scale=15, color=color, linewidth=lw, linestyle=ls))


def num(ax, x, y, n, color=C_NEU):
    ax.add_patch(Circle((x, y), 0.0135, facecolor='white', edgecolor=color,
                 linewidth=1.6, zorder=10))
    ax.text(x, y, str(n), ha='center', va='center', fontsize=8.5,
            color=color, fontweight='bold', zorder=11)


def lane(ax, x, y, w, h, label, sub, color):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.004',
                 facecolor=color + '14', edgecolor=color, linewidth=1.5, linestyle='--'))
    ax.text(x + w / 2, y + h + 0.008, label, ha='center', va='bottom',
            fontsize=11, color=color, fontweight='bold')
    if sub:
        ax.text(x + w / 2, y + h - 0.012, sub, ha='center', va='top',
                fontsize=8, color=color, style='italic')


fig, ax = plt.subplots(figsize=(21, 12))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off')
ax.set_facecolor(C_BG)

ax.text(0.5, 0.985, 'AquaTwin — Complete System Architecture',
        ha='center', va='top', fontsize=17, fontweight='bold', color='#0B2536')
ax.text(0.5, 0.962, 'one reading\'s journey: probe → validation → twin → phone',
        ha='center', va='top', fontsize=10.5, color=C_NEU, style='italic')

LY, LH = 0.235, 0.66   # main lane y / height

# ═══ Lane 1 — HARDWARE EDGE ═══
lane(ax, 0.008, LY, 0.145, LH, 'INTERVAL 1 · EDGE', 'Vithusan J', C_VIT)
box(ax, 0.018, 0.72, 0.125, 0.145, 'ESP32 FIRMWARE\n\npH probe (analog)\nDS18B20 (1-wire)\n\nmedian-of-5 pH\nfault sigs −127 / 85 °C\npH = −5.70·V + 21.34\n20 s cadence', C_VIT, fs=8.6)
box(ax, 0.018, 0.60, 0.125, 0.095, 'ON-DEVICE GATES\npH outside [0,14]\nrefused at source', C_VIT, fs=8.2)
box(ax, 0.018, 0.50, 0.125, 0.085, 'simSensor fallback\nsimulated:true tag', '#7DD3FC', tc='#0B2536', fs=8.2)
box(ax, 0.018, 0.27, 0.125, 0.20, 'VIRTUAL DO  (Vithusan)\npredict.py @ gateway\n\nRF: (T, pH, T², pH², T×pH)\n→ DO % saturation\n\ntropical fallback (> 20 °C)\n85 − |pH−7|·5  Henry-band', '#0369A1', fs=8.2)

# ═══ Lane 2 — TRANSPORTS ═══
lane(ax, 0.165, LY, 0.115, LH, 'TRANSPORTS', 'deliberate redundancy', C_TRA)
box(ax, 0.172, 0.66, 0.10, 0.13, 'ThingSpeak\n\nMQTT publish\nchannel 3497183\n\nDURABLE ARCHIVE\n51,841 readings', C_TRA, fs=8.2)
box(ax, 0.172, 0.47, 0.10, 0.13, 'Upstash Redis\n\nREST RPUSH\npond:readings\n\nLIVE PATH ~1 s', C_TRA, fs=8.2)
ax.text(0.222, 0.42, 'if one dies,\nthe other still\ndelivers', ha='center',
        va='center', fontsize=7.5, color=C_NEU, style='italic')

# ═══ Lane 3 — VALIDATION GATEWAY ═══
lane(ax, 0.295, LY, 0.235, LH, 'INTERVAL 2 · QUALITY GATEWAY', 'Nithusan — Node.js aquavolt-backend', C_NIT)
box(ax, 0.302, 0.70, 0.103, 0.115, 'DUAL CONSUMERS\nThingSpeak REST poll 20 s\nUpstash BRPOP', C_NIT, fs=8.4)
box(ax, 0.302, 0.545, 0.103, 0.145, 'validateReading.js\nGATES 1–6 hard\nschema·faults·range·\nfresh<120 s·spike·stuck\nGATES 7–9 soft\nplausib·night-pH·divergence', C_NIT, fs=7.8)
box(ax, 0.302, 0.435, 0.103, 0.10, 'VERDICTS\naccept · flag · reject\nflagged ≠ hidden', C_NIT, fs=8.0)
box(ax, 0.418, 0.70, 0.105, 0.115, 'GATE 10 — ML REALISM\nrealism_checker.py\nrealism_station{1–4}\nRF classifiers\n95.4 – 98.4 % acc', '#6D28D9', fs=8.0)
box(ax, 0.418, 0.555, 0.105, 0.125, 'SENSOR-HEALTH FSM\n\nok → degraded → offline\nroll-20 · ≥30 % rejects\n×8 consec · 5 min stale', '#6D28D9', fs=8.0)
box(ax, 0.418, 0.435, 0.105, 0.10, 'syncToAquaTwin.js\nPOST /ingest\nPOST /ingest/health', C_NIT, fs=8.0)
box(ax, 0.302, 0.265, 0.221, 0.14, 'MODELS ON VOLUME  (aquavolt-backend)\n\nmodels/realism/  realism_station1-4.joblib  292 MB\nmodels/virtual_do/  virtual_do_regressor.pkl  280 KB', '#4C1D95', fs=7.8)

# ═══ Lane 4 — TWIN BACKEND ═══
lane(ax, 0.545, LY, 0.255, LH, 'INTERVAL 3 · DIGITAL TWIN CORE', 'Sathurshan V — TypeScript aqua-twin-be', C_SAT)
box(ax, 0.552, 0.735, 0.115, 0.085, 'Express API (~40 modules)\n/auth /ponds /predict /scenario /readiness', C_SAT, fs=7.8)
box(ax, 0.552, 0.625, 0.115, 0.095, 'MongoDB Atlas\nsource of truth\nreadings · ponds ·\nreadiness · sessions', '#059669', fs=8.0)
box(ax, 0.552, 0.51, 0.115, 0.10, 'Socket.IO + Redis adapter\nfarm:{id} rooms\nsensor:update · sensor:health\nreadiness:update', '#059669', fs=7.8)
box(ax, 0.552, 0.405, 0.115, 0.095, 'READINESS COMPOSITE\n0.40·WQ + 0.20·sensorHealth\n+ 0.15·conn + 0.15·cfg\n+ 0.10·stability', '#059669', fs=7.6)
box(ax, 0.680, 0.735, 0.098, 0.085, 'PYTHON BRIDGE\n(spawn) scenario ·\nwater-quality ·\nfish-behavior', C_SAT, fs=7.4)
box(ax, 0.680, 0.555, 0.098, 0.165, 'MODELS VOL\n(aqua-twin-be)\n\nartifacts/stations/\nstation{1–4}\nRF + LSTM\nartifacts/tropical/\n10 species RF\nfish_behavior\nwater_quality', '#047857', fs=7.2)
box(ax, 0.680, 0.425, 0.098, 0.115, 'GEMINI\nADVISOR\nplan + chat\nverdict · why\n0–2 h · 24 h', '#047857', fs=7.4)
box(ax, 0.552, 0.265, 0.243, 0.12, 'PRIORITY CHAIN  (scenario_predictor.py)\ntropical-RF → station-LSTM → station-RF → physics rules\nconf 0.85 / 0.88 / 0.82 / rules', '#065F46', fs=7.8)

# ═══ Lane 5 — CLIENTS ═══
lane(ax, 0.815, LY, 0.178, LH, 'CLIENTS', 'mobile-first', C_CLI)
box(ax, 0.822, 0.645, 0.164, 0.185, 'EXPO MOBILE — 9 screens\n\nDashboard · AquaTank\nclassifyBehavior → posture\nHealthy/stress/critical\n\nSimulation Lab (5 sliders)\nScenario · Advisor (Gemini)\nReadiness · Progress\nProfile · Auth · Result', C_CLI, fs=7.9)
box(ax, 0.822, 0.535, 0.164, 0.09, 'aqua-twin-web\nExpo static bundle\nsame screens in browser', C_CLI, fs=8.0)
box(ax, 0.822, 0.415, 0.164, 0.10, 'AQUAVOLT DASHBOARD (Next.js)\nlive feed · gate verdicts\nhealth FSM · validation stats', '#BE185D', fs=7.8)
box(ax, 0.822, 0.285, 0.164, 0.115, 'MARKETING SITE (Vercel)\nresearch pages · milestones\ndatasets · resources\ntheses + checklist downloads', '#BE185D', fs=7.8)

# ═══ DATASET STRIP ═══
lane(ax, 0.008, 0.105, 0.978, 0.105,
     'TRAINING DATA & MODEL PROVENANCE — offline feeds → the two Railway volumes',
     None, C_DATA)
for x, txt in [
    (0.020, 'PondData Guntur\n74,759 + 18,102 → 92,691\nstation1–3 forecasters\n+ realism positives'),
    (0.180, 'Mud crab sources\n6,705 real crustacean\n→ 15,000-row frame\nstation4 + realism4'),
    (0.340, 'RAS cycles 2–5\n476 rows, 5–20 °C\nvirtual DO regressor\n(cold-water → fallback)'),
    (0.500, 'Rule-engine synthetic\n1,000 × 10 species\ntropical scenario models\nmudcrab = real pool'),
    (0.660, 'Generated negatives\nfault taxonomy:\nrange·spike·stuck·\ndivergence·mismatch'),
    (0.820, 'ThingSpeak archive\n51,841 live readings\nNOT training data —\nreal-time ingestion'),
]:
    box(ax, x, 0.115, 0.150, 0.085, txt, 'white', tc=C_DATA, fs=7.4, ec=C_DATA, lw=1.2)

# ═══ INFRA STRIP ═══
lane(ax, 0.008, 0.008, 0.978, 0.075, 'DEPLOYMENT', None, C_NEU)
for x, txt in [
    (0.020, 'Railway\naqua-twin-be\n+ volume /app/ml_models'),
    (0.180, 'Railway\naquavolt-backend\n+ volume /app/models'),
    (0.340, 'Vercel\nmarketing site\nstatic export'),
    (0.500, 'MongoDB Atlas\nreadings + state'),
    (0.660, 'Upstash Redis\nqueue + socket adapter'),
    (0.820, 'Gemini API\nadvisor'),
]:
    box(ax, x, 0.016, 0.150, 0.058, txt, '#334155', fs=7.6)

# ═══ FLOW ARROWS + NUMBERS ═══
# 1+2 firmware -> transports (dual publish)
arrow(ax, 0.143, 0.79, 0.172, 0.725, C_VIT)
num(ax, 0.157, 0.762, 1, C_VIT)
arrow(ax, 0.143, 0.645, 0.172, 0.535, C_VIT)
num(ax, 0.157, 0.60, 2, C_VIT)

# 3 transports -> gateway consumers
arrow(ax, 0.272, 0.725, 0.302, 0.757, C_TRA); num(ax, 0.287, 0.745, 3, C_TRA)
arrow(ax, 0.272, 0.535, 0.302, 0.70, C_TRA)
# consumers -> validator
arrow(ax, 0.353, 0.70, 0.353, 0.695, C_NIT)
# validator -> gate10
arrow(ax, 0.405, 0.62, 0.418, 0.72, C_NIT); num(ax, 0.412, 0.665, 4, C_NIT)
# 5 gate10 -> models-on-volume — dashed drop through the x=0.4115 corridor
ax.plot([0.425, 0.4115], [0.697, 0.685], ls='--', lw=1.3, color='#0369A1')
arrow(ax, 0.4115, 0.685, 0.4115, 0.407, '#0369A1', ls='--', lw=1.3)
num(ax, 0.4115, 0.425, 5, '#0369A1')
# edge virtual-DO box -> volume box (model internals reference)
arrow(ax, 0.143, 0.37, 0.302, 0.36, '#0369A1', ls=':', lw=1.1)
# health fsm -> sync
arrow(ax, 0.470, 0.555, 0.470, 0.535, C_NIT)
# 6 sync -> backend ingest
arrow(ax, 0.523, 0.485, 0.552, 0.62, C_NIT); num(ax, 0.538, 0.555, 6, C_NIT)
# 7 backend persist + broadcast
arrow(ax, 0.61, 0.735, 0.61, 0.72, C_SAT)
num(ax, 0.625, 0.727, 7, C_SAT)
arrow(ax, 0.61, 0.625, 0.61, 0.61, C_SAT)
# 8 socket -> clients — L-route through the right corridor
ax.plot([0.667, 0.79], [0.547, 0.547], lw=1.7, color=C_CLI)
ax.plot([0.79, 0.79], [0.547, 0.75], lw=1.7, color=C_CLI)
arrow(ax, 0.79, 0.75, 0.822, 0.75, C_CLI)
num(ax, 0.79, 0.65, 8, C_CLI)
ax.text(0.797, 0.64, 'sensor:update /\nsensor:health', ha='left', fontsize=6.4,
        color=C_CLI, style='italic', rotation=90)
# bridge -> models
arrow(ax, 0.729, 0.735, 0.729, 0.72, C_SAT)
# 9 bridge -> gemini
arrow(ax, 0.729, 0.555, 0.729, 0.54, C_SAT); num(ax, 0.743, 0.548, 9, C_SAT)
# predictors + gemini -> clients
arrow(ax, 0.778, 0.485, 0.822, 0.47, C_SAT)
arrow(ax, 0.778, 0.78, 0.822, 0.77, C_SAT); num(ax, 0.80, 0.775, 10, C_SAT)

# fallback dashed arrows
arrow(ax, 0.143, 0.57, 0.302, 0.63, C_VIT, ls=':')
ax.text(0.222, 0.608, 'simulated:true path', ha='center',
        fontsize=6.6, color='#0369A1', style='italic')

# dataset feed-in arrows (dotted, from strip to lanes)
for x in [0.095, 0.255, 0.415, 0.585, 0.755, 0.905]:
    arrow(ax, x, 0.235, x, 0.21, C_DATA, ls=':', lw=1.1)

out = os.path.join(OUT, 'system_complete.png')
plt.savefig(out, dpi=160, bbox_inches='tight', facecolor=C_BG)
print(f'saved {out}')

# ── legend ──
legend = """# system_complete.png — numbered flow legend

1. **ESP32 dual publish** — median-filtered pH + fault-checked temp leaves the
   edge every 20 s on TWO independent transports.
2. **Upstash live path** — Redis REST `pond:readings` is the ~1 s low-latency
   queue; ThingSpeak MQTT is the durable archive (51,841 rows).
3. **Gateway consumption** — Node BRPOPs Redis and polls ThingSpeak; the same
   reading schema enters both paths.
4. **Gates 1-9 then Gate 10** — rule gates produce accept/flag/reject; accepted
   readings are scored by `realism_checker.py` against the per-station RF
   classifier (95.4-98.4 % held-out accuracy).
5. **Virtual DO attach** — `predict.py` (Vithusan's RF) attaches DO% to every
   accepted reading; above 20 °C the tropical Henry-band fallback takes over.
6. **Sync contract** — reading + verdict + realism score + virtual DO + sensor
   health cross to aqua-twin-BE via POST /ingest + /ingest/health.
7. **Persist + broadcast** — Mongoose writes to MongoDB; Socket.IO fans out
   `sensor:update`, `sensor:health`, `readiness:update` to farm rooms.
8. **Live twin render** — the mobile app re-classifies species behaviour
   (`classifyBehavior`), repositions the tank creatures, extends charts, and
   refreshes readiness (throttled 5 min).
9. **Intelligence layer** — scenario / water-quality / fish-behavior predictors
   spawn Python; priority chain tropical-RF → station-LSTM → station-RF →
   physics rules; confidence degrades honestly.
10. **Advisory** — Gemini turns structured results into ordered action plans in
    the Advisor chat.
"""
with open(os.path.join(OUT, 'system_complete_legend.md'), 'w', encoding='utf-8') as f:
    f.write(legend)
print('saved legend md')
