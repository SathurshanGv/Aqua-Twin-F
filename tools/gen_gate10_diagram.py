#!/usr/bin/env python3
"""docs/diagrams/gate10_realism.png — Gate 10 ML realism check, inside view.

Grid layout:
  top    : reading+baseline -> feature vector -> router -> model registry -> RF -> score bar -> verdicts
  middle : fault shapes it validates | live prod results | fail-open design
  bottom : feature importance | training provenance | env knobs

All numbers lifted from realism_checker.py, server.js, realism_meta.json,
realism_training_log.txt.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import os

OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'diagrams'))
os.makedirs(OUT, exist_ok=True)

C_NIT = '#8B5CF6'
C_ML = '#6D28D9'
C_MLD = '#4C1D95'
C_OK = '#10B981'
C_WARN = '#F59E0B'
C_ERR = '#EF4444'
C_NEU = '#64748B'
C_BLUE = '#0EA5E9'
C_BG = '#F8FAFC'


def box(ax, x, y, w, h, text, fc, tc='white', fs=9, ec=None, lw=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.010,rounding_size=0.012',
                 facecolor=fc, edgecolor=ec or fc, linewidth=lw))
    ax.text(x + w / 2, y + h / 2, text, ha='center', va='center',
            fontsize=fs, color=tc, fontweight='bold', linespacing=1.28)


def panel(ax, x, y, w, h, title, ec, bg):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.006',
                 facecolor=bg, edgecolor=ec, linewidth=1.4, linestyle='--'))
    ax.text(x + w / 2, y + h - 0.018, title, ha='center', va='top',
            fontsize=10, color=ec, fontweight='bold')


def arrow(ax, x1, y1, x2, y2, color=C_NEU, lw=1.8, ls='-', style='-|>'):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style,
                 mutation_scale=15, color=color, linewidth=lw, linestyle=ls))


fig, ax = plt.subplots(figsize=(17.5, 11))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off')
ax.set_facecolor(C_BG)

ax.text(0.5, 0.98, 'Gate 10 — ML Realism Check', ha='center', va='top',
        fontsize=18, fontweight='bold', color='#0B2536')
ax.text(0.5, 0.955, 'rules catch faults we can name — this gate catches faults we can\'t   ·   realism_checker.py · spawned per accepted reading',
        ha='center', va='top', fontsize=10.5, color=C_NEU, style='italic')

# ═══════════ TOP FLOW — y 0.56…0.93 ═══════════
# inputs
box(ax, 0.015, 0.795, 0.165, 0.115, 'ACCEPTED READING\n(gates 1–9 passed)\n\npH · temp · timestamp', C_NIT, fs=9.2)
box(ax, 0.015, 0.665, 0.165, 0.115, 'BASELINE\n(getBaseline)\nprev pH · prev temp\n\nnone → SKIP\n(d=0 looks like stuck)', '#A78BFA', fs=8.4)

# features
box(ax, 0.215, 0.765, 0.16, 0.145, 'FEATURE VECTOR (5)\n\npH                     x₁\ntemp                   x₂\nhour                   x₃\nd_pH = |pH−prev|   x₄\nd_tmp = |T−prev|   x₅', C_ML, fs=8.8)

# router
box(ax, 0.215, 0.585, 0.16, 0.155, 'SPECIES → STATION\nROUTER\n\nmurrel      → station1\ncatla       → station2\nmudcrab/scylla → station4\nother/default  → station3', C_MLD, fs=8.4)

# model registry
panel(ax, 0.415, 0.60, 0.20, 0.31, 'MODELS — models/realism/', C_ML, '#F5F3FF')
models = [
    ('station1 — Murrel', '92 MB', '95.4%'),
    ('station2 — Catla', '101 MB', '95.6%'),
    ('station3 — Multi-spp', '85 MB', '97.4%'),
    ('station4 — Mud crab', '25.8 MB', '98.4%'),
]
for i, (name, size, acc) in enumerate(models):
    yy = 0.845 - i * 0.052
    ax.add_patch(FancyBboxPatch((0.428, yy), 0.174, 0.042, boxstyle='round,pad=0.004',
                 facecolor=C_ML, edgecolor=C_ML))
    ax.text(0.436, yy + 0.021, f'realism_{name.split("—")[0].strip().replace(" ","")}', fontsize=8, color='white', fontweight='bold', va='center')
    ax.text(0.595, yy + 0.021, f'{name.split("—")[1].strip()}\n{size} · {acc}', fontsize=6.6, color='white', va='center', ha='right', linespacing=1.1)

# RF vote box
box(ax, 0.415, 0.455, 0.20, 0.115, 'RandomForestClassifier\n200 trees · joblib.load\n\n200 votes → P(class = 1)\nrealism_score ∈ [0.00, 1.00]', C_MLD, fs=8.6)

# score bar
bx, by, bw, bh = 0.665, 0.80, 0.32, 0.05
for (fx, fw, c, lab) in [(0.00, 0.20, C_ERR, '0.00'), (0.20, 0.25, C_WARN, '0.20–0.44'), (0.45, 0.55, C_OK, '0.45 – 1.00')]:
    ax.add_patch(FancyBboxPatch((bx + bw * fx, by), bw * fw, bh, boxstyle='round,pad=0.003',
                 facecolor=c, edgecolor=c))
    ax.text(bx + bw * (fx + fw / 2), by + bh / 2, lab, ha='center', va='center',
            fontsize=8.5, color='white', fontweight='bold')
ax.text(bx + bw * 0.10, by + bh + 0.014, 'REJECT', ha='center', fontsize=9, color=C_ERR, fontweight='bold')
ax.text(bx + bw * 0.325, by + bh + 0.014, 'FLAG', ha='center', fontsize=9, color=C_WARN, fontweight='bold')
ax.text(bx + bw * 0.72, by + bh + 0.014, 'ACCEPT', ha='center', fontsize=9, color=C_OK, fontweight='bold')
ax.text(0.985, 0.93, 'score thresholds — realism_meta.json', ha='right',
        fontsize=7.5, color=C_NEU, style='italic')

# verdict boxes
box(ax, 0.665, 0.585, 0.098, 0.115, 'REJECT\n\nml_unrealistic\ndropped\nemit sensor_rejected\nFSM counts', C_ERR, fs=7.8)
box(ax, 0.775, 0.585, 0.098, 0.115, 'FLAG\n\nlow_confidence\nkept + marked\ndegraded quality\ntag in UI', C_WARN, fs=7.8)
box(ax, 0.885, 0.585, 0.098, 0.115, 'ACCEPT\n\npredict.py\nvirtual DO attach\nsyncToAquaTwin', C_OK, fs=7.8)

# ═══════════ MIDDLE ROW — y 0.17…0.43 ═══════════
# faults panel
panel(ax, 0.015, 0.175, 0.325, 0.255, 'WHAT IT VALIDATES — 6 fault shapes (negative class)', C_ERR, '#FEF2F2')
faults = [
    ('OUT-OF-RANGE · 25%', 'passes [0,14] range gates but\nimplausible for THIS station'),
    ('SPIKE · 20%', 'huge Δ vs baseline — sensor\njolt, not real chemistry'),
    ('STUCK · 12%', 'repeats, d≈0 — frozen sensor\nrules may tolerate'),
    ('DIVERGENCE · 15%', 'pH & temp move in ways that\ndon\'t co-occur in real ponds'),
    ('SPP-MISMATCH · 13%', 'valid pond data, WRONG\nspecies band — e.g. crab\nrange on a murrel station'),
    ('NOISE · 15%', 'jitter that passes range\nchecks but isn\'t physical'),
]
for i, (name, desc) in enumerate(faults):
    col, row = i % 2, i // 2
    x = 0.027 + col * 0.158
    y = 0.375 - row * 0.065
    ax.text(x, y, name, fontsize=8.4, color='#991B1B', fontweight='bold', va='top')
    ax.text(x + 0.004, y - 0.018, desc, fontsize=6.6, color='#7F1D1D', va='top', linespacing=1.25)
ax.text(0.027, 0.180, 'negatives = 100 % of positives per station (balanced 50/50)',
        fontsize=7.2, color='#991B1B', style='italic')

# live results
box(ax, 0.36, 0.175, 0.255, 0.255, 'LIVE RESULTS — production aquavolt-backend\n\n'
    'realistic murrel  pH 8.0/T 29°C  →  0.96  accept\n\n'
    'mud crab edge band  pH 8.0 stable →  0.38  flag\n\n'
    'absurd  pH 14.5 / T 95 °C  →  0.00  reject\n\n'
    'POST /api/realism-check  →  {realism_score, verdict}',
    '#0B2536', fs=8.8)

# fail-open
panel(ax, 0.65, 0.175, 0.335, 0.255, 'FAIL-OPEN BY DESIGN — can never block the pipeline', '#92400E', '#FFF7ED')
ax.text(0.663, 0.385,
        'every failure path emits {"realism_score": null} → gate SKIPPED\n\n'
        '· joblib / sklearn missing              → null\n'
        '· model file absent (volume missing)   → null\n'
        '· spawn error / bad args                    → null\n'
        '· no baseline (first reading)               → null\n'
        '· 3 s timeout  REALISM_TIMEOUT_MS   → kill → null\n\n'
        'better to pass an unscored reading than drop a good\n'
        'one because a model file was missing — ML augments\n'
        'rules; it never gates alone.',
        fontsize=8.2, color='#92400E', va='top', linespacing=1.5)

# ═══════════ BOTTOM ROW — y 0.01…0.15 ═══════════
# feature importance
panel(ax, 0.015, 0.01, 0.325, 0.145, 'FEATURE IMPORTANCE (station1, typical)', '#0C4A6E', '#EFF6FF')
imp = [('d_temp', 0.33), ('d_ph', 0.28), ('temp', 0.18), ('ph', 0.17), ('hour', 0.03)]
for i, (n, v) in enumerate(imp):
    yy = 0.105 - i * 0.019
    ax.text(0.030, yy + 0.005, n, fontsize=7.6, color='#0C4A6E', va='center')
    ax.add_patch(FancyBboxPatch((0.082, yy), v * 0.60, 0.011,
                 boxstyle='round,pad=0.002', facecolor=C_BLUE, edgecolor=C_BLUE))
    ax.text(0.088 + v * 0.60, yy + 0.005, f'{v:.2f}', fontsize=7.6, color='#0C4A6E', va='center')
ax.text(0.030, 0.013, 'Δ features dominate — it checks plausible dynamics, not levels',
        fontsize=6.6, color='#0C4A6E', style='italic')

# training provenance
panel(ax, 0.36, 0.01, 0.255, 0.145, 'TRAINED ON — realism_training_log.txt', '#14532D', '#F0FDF4')
ax.text(0.372, 0.115,
        'POSITIVES — real pond rows + generated diurnal\nwalks:  st1 34,228 · st2 35,923 · st3 46,140\n· st4 21,905  (st4: 6,705 real crustacean +\nlive-band augmentation)\nNEGATIVES — the 6 fault shapes, 100 % balance\nSplit 80/20 → held-out acc 95.4 / 95.6 / 97.4 / 98.4',
        fontsize=7.5, color='#166534', va='top', linespacing=1.5)

# env knobs
panel(ax, 0.65, 0.01, 0.335, 0.145, 'TUNABLE VIA ENV — server.js', '#92400E', '#FFF7ED')
ax.text(0.663, 0.115,
        'REALISM_ENABLED        on / off\n'
        'REALISM_REJECT_SCORE   0.20\n'
        'REALISM_FLAG_SCORE     0.45\n'
        'REALISM_TIMEOUT_MS     3000\n'
        'POND_SPECIES_KEY       picks the station model',
        fontsize=8.0, color='#92400E', va='top', linespacing=1.5)

# ═══════════ ARROWS ═══════════
arrow(ax, 0.180, 0.85, 0.215, 0.845, C_NIT)                    # reading → features
arrow(ax, 0.180, 0.72, 0.215, 0.79, '#A78BFA')                 # baseline → features
arrow(ax, 0.295, 0.765, 0.295, 0.742, C_MLD)                   # features → router
arrow(ax, 0.375, 0.83, 0.415, 0.87, C_ML)                      # features → registry top
arrow(ax, 0.375, 0.66, 0.415, 0.67, C_ML)                      # router → registry bottom
arrow(ax, 0.515, 0.60, 0.515, 0.572, C_MLD)                    # registry → RF box
arrow(ax, 0.615, 0.51, 0.70, 0.775, C_MLD, lw=2.0)             # RF → score bar
ax.text(0.625, 0.60, 'score', fontsize=8.5, color=C_MLD, style='italic', rotation=48)
arrow(ax, 0.714, 0.80, 0.714, 0.702, C_ERR)                    # bar → reject
arrow(ax, 0.824, 0.80, 0.824, 0.702, C_WARN)                   # bar → flag
arrow(ax, 0.934, 0.80, 0.934, 0.702, C_OK)                     # bar → accept

out = os.path.join(OUT, 'gate10_realism.png')
plt.savefig(out, dpi=160, bbox_inches='tight', facecolor=C_BG)
print(f'saved {out}')
