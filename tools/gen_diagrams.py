"""Generate thesis diagrams as PNGs for the member DOCX files."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import os

OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'diagrams'))
os.makedirs(OUT, exist_ok=True)

C_VIT = '#0EA5E9'   # Vithusan — hardware
C_NIT = '#8B5CF6'   # Nithusan — filtering
C_SAT = '#10B981'   # Sathurshan — twin
C_NEU = '#64748B'
C_WARN = '#F59E0B'
C_ERR = '#EF4444'
C_BG = '#F8FAFC'


def box(ax, x, y, w, h, text, fc, tc='white', fs=9, ec=None, lw=1.2, style='round,pad=0.02,rounding_size=0.02'):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=style,
                 facecolor=fc, edgecolor=ec or fc, linewidth=lw))
    ax.text(x + w / 2, y + h / 2, text, ha='center', va='center',
            fontsize=fs, color=tc, fontweight='bold', wrap=True)


def arrow(ax, x1, y1, x2, y2, color=C_NEU, style='-|>', lw=1.8, ls='-'):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style,
                 mutation_scale=16, color=color, linewidth=lw, linestyle=ls))


def lane(ax, x, y, w, h, label, color):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.01',
                 facecolor=color + '18', edgecolor=color, linewidth=1.4, linestyle='--'))
    ax.text(x + w / 2, y + h + 0.012, label, ha='center', va='bottom',
            fontsize=10, color=color, fontweight='bold')


# ═══════════ 1. System pipeline ═══════════
fig, ax = plt.subplots(figsize=(11, 5.2))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off')
ax.set_facecolor(C_BG)

lane(ax, 0.02, 0.10, 0.27, 0.66, 'INTERVAL 1 — DATA PRODUCTION', C_VIT)
lane(ax, 0.365, 0.10, 0.27, 0.66, 'INTERVAL 2 — FILTERING & QUALITY', C_NIT)
lane(ax, 0.71, 0.10, 0.27, 0.66, 'INTERVAL 3 — DIGITAL TWIN', C_SAT)

box(ax, 0.045, 0.52, 0.22, 0.16, 'ESP32\npH + DS18B20\nmedian-of-5 · fault detect', C_VIT)
box(ax, 0.045, 0.28, 0.10, 0.15, 'ThingSpeak\nMQTT 3497183', C_VIT)
box(ax, 0.17, 0.28, 0.10, 0.15, 'Upstash\nRedis', C_VIT)
box(ax, 0.045, 0.12, 0.22, 0.11, 'simSensor.js\ngateway fallback\n(diurnal walk, tagged)', '#38BDF8')

box(ax, 0.39, 0.52, 0.23, 0.16, 'validateReading.js\n9-gate quality engine', C_NIT)
box(ax, 0.39, 0.30, 0.11, 0.15, 'accept →\npredict DO\n(sensor_update)', C_NIT)
box(ax, 0.51, 0.30, 0.11, 0.15, 'reject/flag →\nhealth FSM\n(sensor_rejected)', C_NIT)
box(ax, 0.39, 0.12, 0.23, 0.11, 'simSensor.js diurnal fallback · heartbeat\nAquavolt dashboard', '#A78BFA')

box(ax, 0.735, 0.52, 0.235, 0.16, 'aqua-twin-BE\nMongoDB + Socket.IO\n/scenario /predict /advisor /readiness', C_SAT)
box(ax, 0.735, 0.28, 0.11, 0.16, 'ML models\njoblib ×4\n(python bridge)', '#34D399')
box(ax, 0.855, 0.28, 0.11, 0.16, 'Gemini\nadvisor +\nmaster plan', '#34D399')
box(ax, 0.735, 0.12, 0.235, 0.11, 'Expo mobile app · 6 tabs + Sim Lab', '#34D399')

arrow(ax, 0.155, 0.52, 0.10, 0.43)
arrow(ax, 0.22, 0.52, 0.22, 0.43)
arrow(ax, 0.265, 0.355, 0.39, 0.56)
arrow(ax, 0.10, 0.43, 0.10, 0.465); arrow(ax, 0.10, 0.465, 0.39, 0.55)
arrow(ax, 0.62, 0.60, 0.735, 0.60, lw=2.2)
arrow(ax, 0.445, 0.30, 0.445, 0.26); arrow(ax, 0.56, 0.30, 0.56, 0.26)
arrow(ax, 0.85, 0.52, 0.85, 0.44); arrow(ax, 0.91, 0.52, 0.91, 0.44)
arrow(ax, 0.85, 0.28, 0.85, 0.23); arrow(ax, 0.91, 0.28, 0.91, 0.23)

ax.text(0.5, 0.045, 'Model training: Vithusan (virtual-DO predict.py) · Sathurshan (water_quality / fish_behavior / scenario) · JOINT tropical retrain',
        ha='center', fontsize=8.5, color=C_NEU, style='italic')
plt.tight_layout(); plt.savefig(f'{OUT}/pipeline.png', dpi=160, facecolor=C_BG); plt.close()


# ═══════════ 2. Vithusan — ESP32 flow ═══════════
fig, ax = plt.subplots(figsize=(9.5, 4.6))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

box(ax, 0.02, 0.60, 0.16, 0.22, 'pH probe\n(analog)\n5 samples', C_VIT)
box(ax, 0.02, 0.30, 0.16, 0.22, 'DS18B20\n(1-wire)\nretry ×3', C_VIT)
box(ax, 0.26, 0.60, 0.16, 0.22, 'sort →\nMEDIAN\noutliers die', C_VIT)
box(ax, 0.26, 0.30, 0.16, 0.22, 'fault check\n-127 / 85\n= probe error', C_VIT)
box(ax, 0.50, 0.44, 0.16, 0.24, 'Edge\nvalidation\nphysically\npossible?', C_VIT)
box(ax, 0.74, 0.60, 0.22, 0.20, 'ThingSpeak MQTT\nfield1=pH field2=temp\n→ archive channel 3497183', '#0284C7')
box(ax, 0.74, 0.30, 0.22, 0.20, 'Upstash Redis\n→ low-latency live path', '#0284C7')
box(ax, 0.74, 0.06, 0.22, 0.16, 'simSensor.js\ngateway fallback\n(tagged synthetic)', '#38BDF8')

arrow(ax, 0.18, 0.71, 0.26, 0.71)
arrow(ax, 0.18, 0.41, 0.26, 0.41)
arrow(ax, 0.42, 0.71, 0.52, 0.66)
arrow(ax, 0.42, 0.41, 0.52, 0.50)
arrow(ax, 0.66, 0.60, 0.74, 0.68, color='#0284C7', lw=2)
arrow(ax, 0.66, 0.48, 0.74, 0.42, color='#0284C7', lw=2)

ax.text(0.5, 0.93, 'VITHUSAN — hardware edge: sensor acquisition, filtering at source, dual publish',
        ha='center', fontsize=11, color=C_VIT, fontweight='bold')
plt.tight_layout(); plt.savefig(f'{OUT}/esp32.png', dpi=160, facecolor=C_BG); plt.close()


# ═══════════ 3. Nithusan — validator gates funnel ═══════════
fig, ax = plt.subplots(figsize=(10, 5.4))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

gates = [
    ('1 Schema', 'finite pH + temp', 'invalid_ph / missing_temp', 0.92),
    ('2 Fault codes', '-127 · 85 · pH=0', 'sensor_fault / sensor_reset', 0.80),
    ('3 Range', 'pH 4–10 · 15–40°C', 'out_of_range', 0.68),
    ('4 Freshness', 'not future · <120s', 'stale_feed / future_ts', 0.56),
    ('5 Spike', 'Δ vs median(5)', 'spike (+reset @5)', 0.44),
    ('6 Stuck', 'identical ×10', 'stuck_sensor', 0.32),
]
for i, (name, rule, rej, y) in enumerate(gates):
    x = 0.04 + i * 0.02
    box(ax, x, y, 0.30, 0.09, f'{name}  —  {rule}', C_NIT, fs=8.5)
    ax.text(0.36 + i * 0.02, y + 0.045, f'reject → {rej}', fontsize=7,
            color=C_ERR, va='center')

box(ax, 0.46, 0.30, 0.24, 0.14, 'ACCEPT\nbaseline.push · health+', '#7C3AED')
box(ax, 0.46, 0.10, 0.24, 0.14, 'FLAGS (soft)\nnight-pH>8.3 · divergence\nimplausible band\n→ low_confidence, kept', C_WARN)
box(ax, 0.78, 0.55, 0.19, 0.13, 'REJECT\nimpossible/corrupt\n→ stats + health', C_ERR)
box(ax, 0.78, 0.30, 0.19, 0.13, 'ACCEPT path\n→ predict.py DO\n→ sync + socket', '#7C3AED')
box(ax, 0.78, 0.10, 0.19, 0.13, 'HEALTH FSM\nok / degraded / offline\n20% of readiness', '#7C3AED')

for i in range(5):
    arrow(ax, 0.22 + i * 0.02, gates[i][3], 0.24 + i * 0.02, gates[i + 1][3] + 0.09, color=C_NIT)
arrow(ax, 0.42, 0.32, 0.46, 0.37, color='#7C3AED', lw=2)
arrow(ax, 0.30, 0.92, 0.78, 0.60, color=C_ERR, ls='--')
arrow(ax, 0.70, 0.37, 0.78, 0.37, color='#7C3AED')
arrow(ax, 0.58, 0.30, 0.58, 0.24, color=C_WARN)
arrow(ax, 0.70, 0.17, 0.78, 0.17, color='#7C3AED')

ax.text(0.04, 0.985, 'NITHUSAN — validateReading.js: ordered 9-gate funnel, three-verdict taxonomy',
        fontsize=11, color=C_NIT, fontweight='bold')
ax.text(0.04, 0.955, 'Hard gates reject · soft gates flag (kept, tagged) · synthetic readings skip 5–6',
        fontsize=8, color=C_NEU)
plt.tight_layout(); plt.savefig(f'{OUT}/validator.png', dpi=160, facecolor=C_BG); plt.close()


# ═══════════ 4. Health FSM ═══════════
fig, ax = plt.subplots(figsize=(7.5, 3.4))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

box(ax, 0.06, 0.42, 0.22, 0.26, 'OK\nrejects < 30%\n(rolling 20)', '#10B981')
box(ax, 0.39, 0.42, 0.22, 0.26, 'DEGRADED\nreject ratio ≥ 30%', C_WARN)
box(ax, 0.72, 0.42, 0.22, 0.26, 'OFFLINE\n8 consec. rejects\nor stale > 5 min', C_ERR)

arrow(ax, 0.28, 0.60, 0.39, 0.60, color=C_WARN, lw=2)
arrow(ax, 0.39, 0.50, 0.28, 0.50, color='#10B981', lw=1.5)
arrow(ax, 0.61, 0.60, 0.72, 0.60, color=C_ERR, lw=2)
arrow(ax, 0.72, 0.50, 0.61, 0.50, color='#10B981', lw=1.5)

ax.text(0.5, 0.16, 'Fault-rejects that get sim-substituted are EXEMPT from the ratio\n(HEALTH_EXEMPT_REASONS) — alternating fault+substitute would pin it degraded',
        ha='center', fontsize=8, color=C_NEU, style='italic')
ax.text(0.5, 0.90, 'Sensor-health state machine (validateReading.js)', ha='center',
        fontsize=11, color=C_NIT, fontweight='bold')
plt.tight_layout(); plt.savefig(f'{OUT}/health_fsm.png', dpi=160, facecolor=C_BG); plt.close()


# ═══════════ 5. Sathurshan — twin architecture ═══════════
fig, ax = plt.subplots(figsize=(10.5, 5.4))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

box(ax, 0.03, 0.40, 0.17, 0.20, 'Aquavolt sync\nPOST /ingest\n(+ health)', C_NEU)
box(ax, 0.26, 0.62, 0.20, 0.26, 'aqua-twin-BE\nExpress + TS\nSocket.IO rooms\nfarm:{id}', C_SAT)
box(ax, 0.26, 0.30, 0.20, 0.20, 'MongoDB\nPondState history\nFarmReadiness\nPondProfile', '#34D399')
box(ax, 0.52, 0.70, 0.20, 0.18, 'scenario_predictor\nadjustment cascade\n→ ScenarioResult', '#059669')
box(ax, 0.52, 0.46, 0.20, 0.18, 'predictors\nwater_quality +\nfish_behavior\n(joblib RF)', '#059669')
box(ax, 0.52, 0.22, 0.20, 0.18, 'Gemini\nadvisor +\nmaster plan', '#059669')
box(ax, 0.76, 0.62, 0.21, 0.26, 'Expo app\nDashboard·Tank·Sim Lab\nScenario→Gemini plan\nAdvisor·Readiness·Auth', C_SAT)
box(ax, 0.76, 0.30, 0.21, 0.18, 'readiness engine\n5 components\nchecklist · throttle', '#34D399')
box(ax, 0.03, 0.10, 0.17, 0.14, 'readiness:update\nsensor:update\nsensor:health', C_NEU)

arrow(ax, 0.20, 0.55, 0.26, 0.68, color=C_NEU, lw=2)
arrow(ax, 0.36, 0.62, 0.36, 0.50)
arrow(ax, 0.46, 0.72, 0.52, 0.76)
arrow(ax, 0.46, 0.60, 0.52, 0.56)
arrow(ax, 0.46, 0.52, 0.52, 0.36)
arrow(ax, 0.72, 0.79, 0.76, 0.79)
arrow(ax, 0.72, 0.55, 0.76, 0.60)
arrow(ax, 0.72, 0.31, 0.76, 0.35)
arrow(ax, 0.26, 0.48, 0.20, 0.20, color=C_NEU, ls='--')

ax.text(0.5, 0.95, 'SATHURSHAN — digital-twin core: ingest → store → predict → advise → pocket',
        ha='center', fontsize=11, color=C_SAT, fontweight='bold')
ax.text(0.5, 0.03, 'python bridge: spawn + stdin/stdout JSON + 30s timeout → every call has heuristic + mock fallback',
        ha='center', fontsize=8, color=C_NEU, style='italic')
plt.tight_layout(); plt.savefig(f'{OUT}/twin.png', dpi=160, facecolor=C_BG); plt.close()


# ═══════════ 6. Model ownership map ═══════════
fig, ax = plt.subplots(figsize=(10, 4.8))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

models = [
    ('predict.py\nvirtual DO sensor\npH+temp → DO%', 'VITHUSAN', C_VIT, 0.03,
     'The pond has no DO probe — this model IS the DO sensor'),
    ('water_quality_model\nnext-state + risk + anomalies', 'SATHURSHAN', C_SAT, 0.27,
     'train_water_quality_model.py → /predict/water-quality'),
    ('fish_behavior_model\nstress · feeding · alerts', 'SATHURSHAN', C_SAT, 0.51,
     'train_fish_behavior_model.py → /predict/fish-behavior'),
    ('scenario_predictor\nadjustment cascade', 'SATHURSHAN', C_SAT, 0.75,
     '→ /scenario/predict → What-If + Gemini plan'),
]
for text, owner, color, x, sub in models:
    box(ax, x, 0.44, 0.21, 0.26, text, color, fs=9)
    box(ax, x, 0.30, 0.21, 0.09, owner, color + 'CC', fs=8.5)
    ax.text(x + 0.105, 0.245, sub, ha='center', fontsize=7, color=C_NEU, wrap=True)

box(ax, 0.27, 0.06, 0.45, 0.14, 'JOINT RETRAIN — tropical DO model\ncold-water bias detected via Nithusan\'s validation stats\n→ retrained on warm-water data', C_NIT)
arrow(ax, 0.24, 0.14, 0.03, 0.14, color=C_NIT)
arrow(ax, 0.495, 0.30, 0.495, 0.20, color=C_NIT)

ax.text(0.5, 0.93, 'Model training — shared deliverable, split by consuming system',
        ha='center', fontsize=11, color=C_NEU, fontweight='bold')
plt.tight_layout(); plt.savefig(f'{OUT}/models.png', dpi=160, facecolor=C_BG); plt.close()

print('diagrams →', OUT)
