"""End-to-end data flow diagram — grid layout, no overlaps."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import os

OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'diagrams'))
C_VIT = '#0EA5E9'; C_NIT = '#8B5CF6'; C_SAT = '#059669'
C_WARN = '#F59E0B'; C_ERR = '#EF4444'; C_NEU = '#64748B'; C_BG = '#F8FAFC'
C_STORE = '#475569'


def box(ax, x, y, w, h, text, fc, tc='white', fs=8.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.012,rounding_size=0.015',
                 facecolor=fc, edgecolor=fc, linewidth=1.2))
    ax.text(x + w / 2, y + h / 2, text, ha='center', va='center',
            fontsize=fs, color=tc, fontweight='bold')


def arrow(ax, x1, y1, x2, y2, color=C_NEU, lw=1.8, ls='-', label=None, lx=None, ly=None, fs=6.8, lcolor=None):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle='-|>',
                 mutation_scale=14, color=color, linewidth=lw, linestyle=ls))
    if label:
        ax.text(lx if lx is not None else (x1 + x2) / 2,
                ly if ly is not None else (y1 + y2) / 2 + 0.014,
                label, fontsize=fs, color=lcolor or color, style='italic', va='center')


fig, ax = plt.subplots(figsize=(14, 8.8))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

ax.text(0.5, 0.975, 'AQUA TWIN — complete data flow: pond → pocket',
        ha='center', fontsize=14, color=C_NEU, fontweight='bold')
ax.text(0.5, 0.948, 'Every arrow carries the payload that crosses the wire',
        ha='center', fontsize=8.5, color=C_NEU, style='italic')

# ═══ TOP ROW: sources → transports → gateway → validator → verdicts ═══
box(ax, 0.02, 0.80, 0.13, 0.11, 'ESP32\npH + DS18B20\nmedian-of-5\nfault detect', C_VIT)
box(ax, 0.02, 0.65, 0.13, 0.10, 'aqua-sim (Vercel)\ndiurnal walk\nheartbeat feed', '#38BDF8')

box(ax, 0.20, 0.83, 0.13, 0.08, 'ThingSpeak\nMQTT + REST\nch.3497183', C_VIT)
box(ax, 0.20, 0.71, 0.13, 0.08, 'Upstash Redis', C_VIT)
arrow(ax, 0.15, 0.87, 0.20, 0.87, color=C_VIT, label='field1=pH field2=temp', lx=0.265, ly=0.895, fs=6.5)
arrow(ax, 0.15, 0.84, 0.20, 0.75, color=C_VIT, label='{ph,temp,ts}', lx=0.16, ly=0.815, fs=6.5)
arrow(ax, 0.15, 0.68, 0.20, 0.73, color='#38BDF8', label='synthetic', lx=0.152, ly=0.70, fs=6.5)

box(ax, 0.38, 0.72, 0.14, 0.16, 'Aquavolt gateway\nserver.js\nREST poller +\nRedis consumer\nheartbeat inject', C_NIT)
arrow(ax, 0.33, 0.85, 0.38, 0.83, color=C_VIT)
arrow(ax, 0.33, 0.75, 0.38, 0.77, color=C_VIT)

box(ax, 0.38, 0.46, 0.14, 0.16, 'validateReading.js\n9 gates\nschema·fault·range\nfresh·spike·stuck\nband·night·diverge', C_NIT)
arrow(ax, 0.45, 0.72, 0.45, 0.62, color=C_NIT, label='verdict per reading', lx=0.455, ly=0.665, fs=6.5)

# Verdict boxes
box(ax, 0.58, 0.60, 0.14, 0.09, 'REJECT\nimpossible/corrupt\nstats + sensor_rejected', C_ERR)
box(ax, 0.58, 0.44, 0.14, 0.09, 'ACCEPT\nbaseline.push\npredict.py → DO%', C_SAT)
box(ax, 0.58, 0.28, 0.14, 0.09, 'FLAG\nlow_confidence\nkept, honest', C_WARN)
arrow(ax, 0.52, 0.60, 0.58, 0.63, color=C_ERR, lw=1.5)
arrow(ax, 0.52, 0.55, 0.58, 0.49, color=C_SAT, lw=1.8)
arrow(ax, 0.52, 0.50, 0.58, 0.34, color=C_WARN, lw=1.5)

# Health FSM
box(ax, 0.38, 0.24, 0.14, 0.12, 'sensor-health FSM\nrolling-20 verdicts\nok / degraded / offline', '#7C3AED')
arrow(ax, 0.42, 0.46, 0.42, 0.36, color='#7C3AED', lw=1.5, label='every verdict', lx=0.425, ly=0.41, fs=6.5)
arrow(ax, 0.38, 0.30, 0.20, 0.70, color='#7C3AED', lw=1.3, ls='--', label='fault → sim substitute', lx=0.045, ly=0.42, fs=6.5)

# Sync → BE
box(ax, 0.58, 0.10, 0.14, 0.11, 'aqua-twin-BE\nPOST /ingest\n+ /ingest/health', C_SAT)
arrow(ax, 0.60, 0.44, 0.62, 0.21, color=C_SAT, lw=2,
      label='sync {ph,temp,DO,src,quality}', lx=0.60, ly=0.245, fs=6.5)
arrow(ax, 0.52, 0.27, 0.58, 0.17, color='#7C3AED', lw=1.4, label='health', lx=0.535, ly=0.215, fs=6.5)

# MongoDB
box(ax, 0.76, 0.10, 0.11, 0.11, 'MongoDB\nPondState\nFarmReadiness\nPondProfile', C_STORE)
arrow(ax, 0.72, 0.155, 0.76, 0.155, color=C_SAT, lw=1.8)

# Socket → app
box(ax, 0.38, 0.06, 0.14, 0.11, 'Socket.IO\nfarm:{id} rooms\nsensor:update · health\nreadiness:update', C_SAT)
arrow(ax, 0.58, 0.125, 0.52, 0.125, color=C_SAT, lw=1.8, label='broadcast', lx=0.53, ly=0.145, fs=6.5)

box(ax, 0.20, 0.42, 0.13, 0.11, 'Expo app\nDashboard·Tank\nSim Lab·Advisor\nReadiness·Scenario', C_SAT)
arrow(ax, 0.45, 0.17, 0.30, 0.42, color=C_SAT, lw=1.6, ls='--', label='live push', lx=0.315, ly=0.30, fs=6.5)

# Intelligence column (far right, middle band)
box(ax, 0.90, 0.60, 0.09, 0.09, 'ML models\njoblib ×3\npython bridge', '#34D399', fs=7.5)
box(ax, 0.90, 0.44, 0.09, 0.09, 'Gemini\nadvisor +\nmaster plan', '#34D399', fs=7.5)
box(ax, 0.90, 0.10, 0.09, 0.09, 'readiness\nengine\n5 comp +\nchecklist', '#34D399', fs=7.5)

arrow(ax, 0.33, 0.53, 0.90, 0.64, color=C_SAT, lw=1.3, ls='--', label='app requests → /scenario /predict /advisor', lx=0.58, ly=0.705, fs=6.5)
arrow(ax, 0.87, 0.185, 0.90, 0.185, color='#34D399', lw=1.4)
arrow(ax, 0.90, 0.485, 0.80, 0.47, color='#34D399', lw=1.2, ls=':')

# Legend — top-left free area
ax.text(0.02, 0.60, 'LEGEND', fontsize=8.5, color=C_NEU, fontweight='bold')
for i, (c, t) in enumerate([(C_VIT, 'production — Vithusan'), (C_NIT, 'filtering — Nithusan'),
                            (C_SAT, 'twin — Sathurshan'), (C_ERR, 'reject'), (C_WARN, 'flag')]):
    box(ax, 0.02, 0.555 - i * 0.04, 0.018, 0.026, '', c)
    ax.text(0.052, 0.555 - i * 0.04 + 0.013, t, fontsize=7, color=C_NEU, va='center')

plt.tight_layout()
plt.savefig(f'{OUT}/dataflow.png', dpi=160, facecolor=C_BG)
plt.close()
print('done')
