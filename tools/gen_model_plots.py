#!/usr/bin/env python3
"""
gen_model_plots.py — heatmaps & performance charts for every model with
persisted metrics, generated into docs/diagrams/models/.

  gate10_confusion.png       2x2 confusion-matrix heatmaps (all 4 stations)
  gate10_metrics.png         acc / prec / recall / f1 grouped bars
  gate10_feature_importance  4 stations x 5 features importance heatmap
  station_r2_heatmap.png     6 station regressors x 6 targets R2 heatmap
  virtualdo_comparison.png   5-model benchmark (R2 + RMSE)
  virtualdo_pred_vs_actual   real scatter + residuals (model run on RAS data)

All numbers come from the saved training logs — no synthetic metrics.
Usage:  python tools/gen_model_plots.py
"""

import os
import warnings
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

warnings.filterwarnings("ignore")

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "docs", "diagrams", "models")
os.makedirs(OUT, exist_ok=True)

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "axes.edgecolor": "#B0BEC5",
    "axes.labelcolor": "#0B2536",
    "xtick.color": "#37474F",
    "ytick.color": "#37474F",
    "figure.facecolor": "white",
})

NAVY = "#0B2536"; TEAL = "#2A6F8E"; GREEN = "#1E7D4F"


# ── 1 · Gate 10 confusion matrices ──────────────────────────────
def gate10_confusion():
    data = {
        "Station 1 · Murrel":      np.array([[6540, 305], [321, 6525]]),
        "Station 2 · Catla":       np.array([[6852, 332], [300, 6885]]),
        "Station 4 · Mud crab":    np.array([[4331,  50], [ 94, 4287]]),
    }
    fig, axes = plt.subplots(1, 3, figsize=(13.5, 4.6))
    fig.suptitle("Gate 10 Realism Check — Confusion Matrices (held-out 20%)",
                 fontsize=14, fontweight="bold", color=NAVY, y=1.0)
    for ax, (title, cm) in zip(axes.flat, data.items()):
        im = ax.imshow(cm, cmap="Blues")
        ax.set_title(title, fontsize=12, fontweight="bold", color=TEAL)
        ax.set_xticks([0, 1]); ax.set_xticklabels(["unreal", "real"])
        ax.set_yticks([0, 1]); ax.set_yticklabels(["unreal", "real"])
        ax.set_xlabel("Predicted"); ax.set_ylabel("Actual")
        mx = cm.max()
        for i in range(2):
            for j in range(2):
                ax.text(j, i, f"{cm[i,j]:,}", ha="center", va="center",
                        fontsize=13, fontweight="bold",
                        color="white" if cm[i, j] > mx * 0.55 else NAVY)
        fig.colorbar(im, ax=ax, fraction=0.046)
    plt.tight_layout(rect=[0, 0, 1, 0.94])
    p = os.path.join(OUT, "gate10_confusion.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


# ── 2 · Gate 10 metric bars ─────────────────────────────────────
def gate10_metrics():
    stations = ["st1 Murrel", "st2 Catla", "st4 Mud crab"]
    acc  = [0.954, 0.956, 0.984]
    prec = [0.95, 0.96, 0.98]
    rec  = [0.96, 0.95, 0.99]
    f1   = [0.95, 0.96, 0.98]
    x = np.arange(3); w = 0.2
    fig, ax = plt.subplots(figsize=(10, 5.2))
    for i, (vals, lab, col) in enumerate([
        (acc, "Accuracy", TEAL), (prec, "Precision", GREEN),
        (rec, "Recall", "#B45309"), (f1, "F1", "#7C3AED")]):
        bars = ax.bar(x + (i - 1.5) * w, vals, w, label=lab, color=col, alpha=0.9)
        for b, v in zip(bars, vals):
            ax.text(b.get_x() + b.get_width() / 2, v + 0.004, f"{v:.2f}",
                    ha="center", fontsize=8.5, fontweight="bold", color=NAVY)
    ax.set_ylim(0.90, 1.02)
    ax.set_xticks(x); ax.set_xticklabels(stations, fontsize=10)
    ax.set_ylabel("Score")
    ax.set_title("Gate 10 — 'unrealistic' class performance per station",
                 fontsize=13, fontweight="bold", color=NAVY)
    ax.legend(ncol=4, framealpha=0.9, loc="lower right")
    ax.grid(axis="y", alpha=0.3)
    plt.tight_layout()
    p = os.path.join(OUT, "gate10_metrics.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


# ── 3 · Gate 10 feature-importance heatmap ──────────────────────
def gate10_features():
    feats = ["d_temp", "d_ph", "temp", "ph", "hour"]
    imp = np.array([
        [0.33, 0.28, 0.18, 0.17, 0.03],   # st1
        [0.33, 0.27, 0.21, 0.17, 0.02],   # st2
        [0.31, 0.44, 0.12, 0.13, 0.01],   # st4
    ])
    fig, ax = plt.subplots(figsize=(8.5, 3.6))
    im = ax.imshow(imp, cmap="YlGnBu", aspect="auto")
    ax.set_xticks(range(5)); ax.set_xticklabels(feats, fontsize=11)
    ax.set_yticks(range(3))
    ax.set_yticklabels(["st1 Murrel", "st2 Catla", "st4 Mud crab"],
                       fontsize=10)
    for i in range(3):
        for j in range(5):
            ax.text(j, i, f"{imp[i,j]:.2f}", ha="center", va="center",
                    fontsize=12, fontweight="bold",
                    color="white" if imp[i, j] > 0.28 else NAVY)
    ax.set_title("Feature importance — the delta features dominate\n"
                 "(model judges plausibility of movement, not levels)",
                 fontsize=12.5, fontweight="bold", color=NAVY)
    fig.colorbar(im, ax=ax, fraction=0.04, label="importance")
    plt.tight_layout()
    p = os.path.join(OUT, "gate10_feature_importance.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


# ── 4 · Station regressor R2 heatmap — deployed-model eval ──────
def station_r2_heatmap():
    import json as _json
    with open(os.path.join(OUT, "station_metrics.json")) as f:
        m = _json.load(f)
    targets = ["dissolved_oxygen_next", "ph_next", "temperature_next",
               "ammonia_next", "turbidity_next", "nitrate_next"]
    tlabels = ["DO_next", "pH_next", "Temp_next", "Ammonia_next",
               "Turbidity_next", "Nitrate_next"]
    cols = [("station1", "st1"), ("station2", "st2"), ("station4", "st4")]
    kinds = ["rf", "nn", "lstm"]
    colnames = [f"{lab} {k.upper()}" for sid, lab in cols
                for k in kinds if m[sid].get(k)]
    r2 = np.array([
        [m[sid][k][t]["r2"] for sid, _ in cols for k in kinds if m[sid].get(k)]
        for t in targets
    ])
    fig, ax = plt.subplots(figsize=(11.5, 6))
    im = ax.imshow(np.clip(r2, -1, 1), cmap="RdYlGn", vmin=-1, vmax=1,
                   aspect="auto")
    ax.set_xticks(range(len(colnames)))
    ax.set_xticklabels(colnames, fontsize=9.5)
    ax.set_yticks(range(len(tlabels))); ax.set_yticklabels(tlabels, fontsize=10)
    for i in range(len(tlabels)):
        for j in range(len(colnames)):
            v = r2[i, j]
            ax.text(j, i, f"{v:.2f}" if v > -1.5 else f"{v:.0f}*",
                    ha="center", va="center", fontsize=8.5, fontweight="bold",
                    color=NAVY if -0.9 < v < 0.9 else "white")
    ax.set_title("Station next-step regressors — R² per target "
                 "(deployed models, temporal 80/20)\n"
                 "green = beats baseline · red = worse than mean "
                 "(* = below −1.5)", fontsize=12, fontweight="bold", color=NAVY)
    fig.colorbar(im, ax=ax, fraction=0.04, label="R²")
    plt.tight_layout()
    p = os.path.join(OUT, "station_r2_heatmap.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


# ── 5 · Virtual DO model comparison ─────────────────────────────
def virtualdo_comparison():
    models = ["RF (deployed)", "Voting", "LightGBM", "XGBoost", "Stacking"]
    r2   = [0.5751, 0.5481, 0.4981, 0.4925, -0.4280]
    rmse = [2.931, 3.023, 3.186, 3.204, 5.374]
    x = np.arange(5); w = 0.38
    fig, ax1 = plt.subplots(figsize=(9.5, 5))
    b1 = ax1.bar(x - w / 2, r2, w, label="R²", color=TEAL)
    for b, v in zip(b1, r2):
        ax1.text(b.get_x() + b.get_width() / 2,
                 v + (0.04 if v >= 0 else -0.1), f"{v:.3f}",
                 ha="center", fontsize=9, fontweight="bold", color=NAVY)
    ax2 = ax1.twinx()
    b2 = ax2.bar(x + w / 2, rmse, w, label="RMSE", color="#B45309", alpha=0.85)
    for b, v in zip(b2, rmse):
        ax2.text(b.get_x() + b.get_width() / 2, v + 0.15, f"{v:.2f}",
                 ha="center", fontsize=9, fontweight="bold", color="#7C2D12")
    ax1.set_xticks(x); ax1.set_xticklabels(models, fontsize=10)
    ax1.set_ylabel("R²"); ax2.set_ylabel("RMSE (pp O₂ sat)")
    ax1.set_ylim(-0.6, 0.75); ax2.set_ylim(0, 6.5)
    ax1.axhline(0, color="#90A4AE", lw=0.8)
    ax1.set_title("Virtual DO — model comparison (5-fold CV, n=118)",
                  fontsize=13, fontweight="bold", color=NAVY)
    h1, l1 = ax1.get_legend_handles_labels()
    h2, l2 = ax2.get_legend_handles_labels()
    ax1.legend(h1 + h2, l1 + l2, loc="upper left", framealpha=0.9)
    plt.tight_layout()
    p = os.path.join(OUT, "virtualdo_comparison.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


# ── 6 · Virtual DO real pred-vs-actual + residuals ──────────────
def virtualdo_pred_vs_actual():
    import joblib
    bundle = joblib.load(os.path.join(
        ROOT, "Vithusan J & Nithusan", "Aquavolt", "backend",
        "models", "virtual_do", "virtual_do_regressor.joblib"))
    model, scaler, feats = bundle["model"], bundle["scaler"], bundle["features"]

    frames = []
    for cyc in [2, 3, 4, 5]:
        path = os.path.join(ROOT, "Dataset", "Aquavolt RAS logs",
                            f"Production cycle {cyc}.csv")
        df = pd.read_csv(path, skiprows=[1])
        df.columns = [c.strip() for c in df.columns]
        frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    df = df.dropna(subset=["Temperature", "pH", "O2"]).copy()
    for col in ["Temperature", "pH", "O2"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["Temperature", "pH", "O2"])

    X = pd.DataFrame({
        feats[0]: df["Temperature"],
        feats[1]: df["pH"],
        feats[2]: df["Temperature"] ** 2,
        feats[3]: df["pH"] ** 2,
        feats[4]: df["Temperature"] * df["pH"],
    })
    pred = model.predict(scaler.transform(X))
    actual = df["O2"].to_numpy()
    resid = actual - pred

    fig, (a1, a2) = plt.subplots(1, 2, figsize=(11.5, 4.8))
    a1.scatter(actual, pred, s=26, alpha=0.6, color=TEAL, edgecolors="none")
    lo = min(actual.min(), pred.min()); hi = max(actual.max(), pred.max())
    a1.plot([lo, hi], [lo, hi], "--", color="#B45309", lw=1.5, label="ideal")
    a1.annotate("model saturates at ~94 %\n(its learned ceiling)",
                xy=(actual.max(), pred.max()), xytext=(actual.min() + 1, pred.max() - 1.5),
                fontsize=9, color="#B45309",
                arrowprops=dict(arrowstyle="->", color="#B45309"))
    a1.set_xlabel("Actual O₂ saturation (%)"); a1.set_ylabel("Predicted (%)")
    a1.set_title("OOD behaviour — every local O₂ row is at 10.5–14.6 °C,\n"
                 "outside the 28–33 °C training envelope → constant ~94 % output",
                 fontsize=11, fontweight="bold", color=NAVY)
    a1.legend(); a1.grid(alpha=0.3)
    a2.hist(resid, bins=20, color=GREEN, alpha=0.8, edgecolor="white")
    a2.axvline(0, color="#B45309", lw=1.5)
    a2.set_xlabel("Residual (actual − predicted), pp")
    a2.set_ylabel("Count")
    a2.set_title("Three residual clusters = 3 target levels − ceiling\n"
                 "(why predict.py uses the tropical fallback >20 °C)",
                 fontsize=11, fontweight="bold", color=NAVY)
    a2.grid(alpha=0.3)
    plt.tight_layout()
    p = os.path.join(OUT, "virtualdo_pred_vs_actual.png")
    plt.savefig(p, dpi=150); plt.close(); print("saved", p)


if __name__ == "__main__":
    gate10_confusion()
    gate10_metrics()
    gate10_features()
    station_r2_heatmap()
    virtualdo_comparison()
    virtualdo_pred_vs_actual()
    print("done —", OUT)
