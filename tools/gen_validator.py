import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import os

OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'docs', 'diagrams'))
C_NIT = '#8B5CF6'; C_WARN = '#F59E0B'; C_ERR = '#EF4444'
C_ACC = '#059669'; C_NEU = '#64748B'; C_BG = '#F8FAFC'


def box(ax, x, y, w, h, text, fc, tc='white', fs=9):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.012,rounding_size=0.015',
                 facecolor=fc, edgecolor=fc, linewidth=1.2))
    ax.text(x + w / 2, y + h / 2, text, ha='center', va='center',
            fontsize=fs, color=tc, fontweight='bold')


def arrow(ax, x1, y1, x2, y2, color=C_NEU, lw=1.8, ls='-'):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle='-|>',
                 mutation_scale=15, color=color, linewidth=lw, linestyle=ls))


fig, ax = plt.subplots(figsize=(10.5, 6.8))
ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off'); ax.set_facecolor(C_BG)

ax.text(0.5, 0.97, 'validateReading.js — ordered 9-gate funnel, three-verdict taxonomy',
        ha='center', fontsize=12, color=C_NIT, fontweight='bold')
ax.text(0.5, 0.938, 'Gates 1–6 hard-reject  ·  gates 7–9 soft-flag (kept, tagged low_confidence)  ·  synthetic readings skip 5–6',
        ha='center', fontsize=8.5, color=C_NEU)

gates = [
    ('1  Schema — pH + temp finite', 'reject: invalid_ph / missing_temp', True),
    ('2  Fault codes — -127 · 85 · pH=0', 'reject: sensor_fault / sensor_reset', True),
    ('3  Physical range — pH 4–10 · 15–40°C', 'reject: out_of_range', True),
    ('4  Freshness — not future · <120s old', 'reject: stale_feed / future_ts', True),
    ('5  Spike — Δ vs median(last 5)', 'reject: spike · 5 consec → baseline reset', True),
    ('6  Stuck — identical ×10 rows', 'reject: stuck_sensor', True),
    ('7  Plausibility band — pH 5–9.5 · 20–36°C', 'flag: implausible', False),
    ('8  Night pH — >8.3 only suspicious 20:00–06:00', 'flag: night_ph', False),
    ('9  Divergence — ΔpH>0.4 with Δtemp<0.1', 'flag: divergence', False),
]

top, step, gw, gh, gx = 0.86, 0.09, 0.40, 0.076, 0.04
for i, (rule, outcome, hard) in enumerate(gates):
    y = top - i * step
    box(ax, gx, y - gh, gw, gh, f'{rule}\n{outcome}', C_NIT if hard else C_WARN, fs=7.6)
    if i < len(gates) - 1:
        arrow(ax, gx + gw / 2, y - gh, gx + gw / 2, y - step, color=C_NEU, lw=1.2)

# Verdict routing — router box to the right, verdicts fanned below it
router_x, router_y, rw, rh = 0.63, 0.66, 0.19, 0.10
box(ax, router_x, router_y, rw, rh, 'VERDICT\naccept / flag / reject', C_NIT, fs=9.5)
arrow(ax, gx + gw + 0.02, 0.16, router_x + 0.09, router_y, color=C_NIT, lw=2.2)

box(ax, 0.52, 0.40, 0.20, 0.13, 'REJECT\nimpossible / corrupt\n→ stats + sensor_rejected', C_ERR, fs=8)
box(ax, 0.76, 0.40, 0.20, 0.13, 'ACCEPT\nbaseline.push\n→ predict.py DO\n→ sync + socket', C_ACC, fs=8)
box(ax, 0.52, 0.14, 0.20, 0.13, 'FLAG\nkept · low_confidence\n→ processed honestly', C_WARN, fs=8)
box(ax, 0.76, 0.14, 0.20, 0.13, 'HEALTH FSM\nrolling-20 verdicts\nok / degraded / offline\n→ 20% readiness', C_NIT, fs=8)

arrow(ax, router_x + 0.04, router_y, 0.62, 0.53, color=C_ERR, lw=1.6)
arrow(ax, router_x + 0.16, router_y, 0.86, 0.53, color=C_ACC, lw=1.6)
arrow(ax, 0.62, 0.40, 0.62, 0.27, color=C_WARN, lw=1.6)
arrow(ax, 0.86, 0.40, 0.86, 0.27, color=C_NIT, lw=1.6)

ax.text(0.5, 0.04, 'every verdict feeds the rolling-20 health window → sensor:health socket → readiness component',
        ha='center', fontsize=8, color=C_NEU, style='italic')
plt.tight_layout()
plt.savefig(f'{OUT}/validator.png', dpi=160, facecolor=C_BG)
plt.close()
print('done')
