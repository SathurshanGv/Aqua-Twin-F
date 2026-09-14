# Machine Learning Report: Virtual Dissolved-Oxygen (DO) Sensor for Low-Cost Aquaculture IoT

**Sub-system:** Phase 1 — Virtual DO Regressor (ML Engineering component of the *Aquaculture Virtual Sensor & Behavior Simulator* project)
**Pipeline run:** 2026-08-19
**Purpose of this document:** consolidated technical basis (methodology, code, and results) for the ML section of the group's IEEE paper.

---

## 1. Problem Statement

Physical dissolved-oxygen (DO) probes (e.g., RS485 Modbus probes) cost upward of **$200 USD**, which is prohibitive for small-scale/low-cost aquaculture IoT deployments. This sub-system replaces the physical DO probe with a **virtual sensor**: a regression model that infers dissolved-oxygen saturation (%) from two low-cost proxy measurements that an ESP32 edge device *can* affordably collect:

- **Temperature** — DS18B20 waterproof sensor (~$3 USD)
- **pH** — analog pH probe module, e.g. PH-4502C (~$15 USD)

The predicted DO value is intended to feed a downstream "Stress & Behavior Classifier" that drives a React Native aquarium simulation (healthy / mild stress / severe stress / critical).

**Target variable clarification:** the modeled quantity is **O₂ saturation (%)**, as explicitly labeled in the source CSV column headers — **not** dissolved oxygen concentration in mg/L. This distinction should be stated explicitly in the paper to avoid a unit-mismatch criticism from reviewers.

---

## 2. Data Sources and Ingestion

Four CSV files from a Norwegian Recirculating Aquaculture System (RAS), one per production cycle, were combined:

| File | Raw shape (rows × cols) |
|---|---|
| Production cycle 2.csv | 121 × 14 |
| Production cycle 3.csv | 121 × 14 |
| Production cycle 4.csv | 102 × 14 |
| Production cycle 5.csv | 126 × 14 |
| **Combined raw dataset** | **470 × 14** |

Columns: `Date, Temperature, pH, Redox, Salinity, O2, TAN, Ammonium, Nitrite, Nitrate, CO2, TGP, Alkalinity, Cycle`.

Ingestion handled: Norwegian↔English header aliasing (`Dato→Date`, `Temperatur→Temperature`, `Saltholdighet→Salinity`, etc.), non-numeric sentinel values (`"Ikke notert"`, `"I ustand"`) coerced to `NaN`, and a per-file `Cycle` id tag.

```python
HEADER_MAP = {
    'Dato': 'Date', 'Temperatur': 'Temperature', 'Temperature': 'Temperature',
    'pH': 'pH', 'Redox': 'Redox', 'Saltholdighet': 'Salinity', 'Salinity': 'Salinity',
    'O2': 'O2', 'TAN': 'TAN', 'Ammonium': 'Ammonium',
    'Nitritt': 'Nitrite', 'Nitrite': 'Nitrite', 'Nitrat': 'Nitrate', 'Nitrate': 'Nitrate',
    'CO2': 'CO2', 'TGP': 'TGP', 'Alkalitet': 'Alkalinity', 'Alcalinity': 'Alkalinity',
}
NON_NUMERIC_FLAGS = ['Ikke notert', 'I ustand', 'ikke notert', 'i ustand']
```

---

## 3. Missingness Analysis (MNAR)

A missing-value audit was run **before** any rows were dropped, to diagnose *why* O₂ was missing rather than assume it was random.

| Column | Missing (of 470) |
|---|---|
| Temperature | 69 |
| pH | 69 |
| **O2** | **352** |

**Breakdown by production cycle:**

| Cycle | Rows | O2 present | O2 missing | Temp missing | pH missing |
|---|---|---|---|---|---|
| 2 | 121 | 0 | 121 | 31 | 31 |
| 3 | 121 | 0 | 121 | 33 | 33 |
| 4 | 102 | 0 | 102 | 0 | 1 |
| 5 | 126 | 118 | 8 | 5 | 4 |

**Interpretation:** the O₂ sensor was simply not deployed/reporting during cycles 2–4 — a structural, not random, absence. This is classified as **Missing Not At Random (MNAR)**, which justifies dropping incomplete cycles rather than imputing O₂ (imputing a sensor reading that was never physically recorded would fabricate ground truth and should be avoided/flagged in the paper's methodology section).

After dropping rows without a complete `(Temperature, pH, O2)` triple:

- **Clean dataset shape: 118 rows** (352 dropped)
- **Remaining cycle: Cycle 5 only**

This is an important limitation to state plainly in the paper: **the final model is trained on a single production cycle (n = 118)**, not the full 470-row corpus.

---

## 4. ⚠️ Temperature Domain Transformation — Must Be Disclosed Explicitly

To adapt the Norwegian RAS data (a cold-water system) toward the tropical aquaculture context the group is targeting (Jaffna, Sri Lanka), the pipeline applies a **linear min–max rescaling** of the `Temperature` column onto a new target range:

```python
min_nordic, max_nordic = data_clean['Temperature'].min(), data_clean['Temperature'].max()
min_jaffna, max_jaffna = 28.0, 33.0
data_clean['Temperature'] = ((data_clean['Temperature'] - min_nordic) /
                              (max_nordic - min_nordic)) * (max_jaffna - min_jaffna) + min_jaffna
```

Result: temperature range becomes **28.0 – 33.0 °C**.

**This must be described accurately in the paper.** This is a *synthetic relabeling/rescaling* of the original cold-water values — it does **not** introduce any new physical measurements from a tropical system, and it does not change the underlying statistical relationship between temperature and O₂ (a linear rescale preserves Pearson/Spearman correlation exactly). Presented without qualification, this could read as "the model was trained on tropical data," which would be a **misleading claim**. Recommended framing for the paper:

> "Because no tropical-climate DO dataset with paired Temperature/pH/O₂ readings was available, the Norwegian cold-water temperature axis was linearly rescaled onto the target Jaffna operating range (28–33 °C) as a **placeholder domain-shift experiment**. This transformation preserves the original correlation structure of the dataset but does **not** constitute real tropical training data. The model's predictive validity for actual tropical deployments has **not** been empirically established and should be listed as future work requiring a locally collected dataset."

This caveat should appear in both the Methodology and Limitations sections of the paper — it materially affects how much can be claimed about real-world applicability.

---

## 5. Feature Engineering

Three physically-motivated engineered features were added to capture non-linear solubility behavior:

```python
data_clean['Temp_Squared'] = data_clean['Temperature'] ** 2
data_clean['pH_Squared']   = data_clean['pH'] ** 2
data_clean['Temp_x_pH']    = data_clean['Temperature'] * data_clean['pH']
```

| Feature set | Columns |
|---|---|
| Baseline (matches ESP32 hardware) | `Temperature`, `pH` |
| Engineered | `Temp_Squared`, `pH_Squared`, `Temp_x_pH` |
| Full (used for training) | `Temperature`, `pH`, `Temp_Squared`, `pH_Squared`, `Temp_x_pH` |

**Training data ranges (define the valid inference domain):**

| Variable | Range |
|---|---|
| Temperature | 28.0 – 33.0 °C |
| pH | 6.6 – 7.5 |
| O2 (target) | 85 – 95 % |

**Descriptive statistics (n = 118):**

| Stat | Temperature | pH | O2 | Temp² | pH² | Temp×pH |
|---|---|---|---|---|---|---|
| mean | 31.343 | 6.996 | 90.339 | 984.943 | 48.972 | 219.086 |
| std | 1.600 | 0.178 | 4.516 | 97.748 | 2.494 | 8.860 |
| min | 28.000 | 6.600 | 85.000 | 784.000 | 43.560 | 199.415 |
| 25% | 30.591 | 6.825 | 85.000 | 935.840 | 46.582 | 213.620 |
| 50% | 31.902 | 7.000 | 90.000 | 1017.766 | 49.000 | 220.968 |
| 75% | 32.634 | 7.100 | 95.000 | 1064.988 | 50.410 | 225.923 |
| max | 33.000 | 7.500 | 95.000 | 1089.000 | 56.250 | 244.756 |

Note the coarse target granularity: O₂ only takes values in {85, 90, 95}%, i.e. the "regression" target is effectively **quasi-categorical with 3 levels** in this cycle's data — worth mentioning in the paper as it affects how R²/RMSE should be interpreted (small absolute errors can look large in percentage terms, and vice versa).

---

## 6. Exploratory Data Analysis & Physics Consistency Check

**Pearson correlation matrix:**

| | Temperature | pH | O2 | Temp² | pH² | Temp×pH |
|---|---|---|---|---|---|---|
| Temperature | 1.000 | −0.653 | **−0.660** | 1.000 | −0.656 | 0.878 |
| pH | −0.653 | 1.000 | 0.444 | −0.650 | 1.000 | −0.212 |
| O2 | −0.660 | 0.444 | 1.000 | −0.665 | 0.444 | −0.568 |

**Spearman correlation:** r(Temperature, O2) = −0.717; r(pH, O2) = 0.473.

**Physics consistency check:** Pearson r(Temp, O2) = **−0.660**. This inverse relationship is consistent with the known temperature-dependence of gas solubility in water (Henry's Law behavior: gas solubility decreases as temperature increases). The paper can cite this as *supporting evidence* that Temperature is a physically plausible proxy feature — but, correctly, **not proof of Henry's Law** itself, since the dataset doesn't isolate partial pressure or salinity effects.

Note also r(Temp, pH) = −0.653, and Temp×pH correlates 0.878 with Temp alone — indicating **multicollinearity** among the engineered features. This is worth a sentence in the paper's limitations (multicollinearity inflates variance in linear-model coefficients, though it has a smaller effect on the tree-based models used here).

Generated figures (available in the notebook output folder):
`plot_01_correlation_heatmaps.png`, `plot_02_temp_vs_o2_scatter.png`, `plot_03_distributions.png`, `plot_04_pairplot.png`.

---

## 7. Model Training & Validation Methodology

**Validation strategy:** 5-fold cross-validation (`KFold(n_splits=5, shuffle=True, random_state=42)`), chosen over a single train/test split because n = 118 is small — a single held-out split risks an unrepresentative test fold. Out-of-fold predictions (`cross_val_predict`) were used to compute a single, defensible metric set per model on the *entire* dataset.

```python
def eval_metrics(y_true, y_pred):
    return {
        'R2': r2_score(y_true, y_pred),
        'RMSE': np.sqrt(mean_squared_error(y_true, y_pred)),
        'MAE': mean_absolute_error(y_true, y_pred),
        'MSE': mean_squared_error(y_true, y_pred),
        'MAPE (%)': mean_absolute_percentage_error(y_true, y_pred) * 100,
    }

def train_and_eval(model, X, y, cv_obj, name, scale=False):
    X_input = StandardScaler().fit_transform(X) if scale else X
    y_pred = cross_val_predict(model, X_input, y, cv=cv_obj, n_jobs=-1)
    metrics = eval_metrics(y, y_pred)
    metrics['Model'] = name
    model.fit(X_input, y)          # final refit on full data for deployment
    metrics['fitted_model'] = model
    return metrics
```

**Candidate algorithms:** Random Forest, XGBoost, LightGBM (each tuned via `RandomizedSearchCV`, 20 iterations, 3-fold inner CV, `scoring='r2'`), plus two hybrid ensembles (Voting Regressor and Stacking Regressor) built from the top-3 tuned base models.

### 7.1 Hyperparameter search spaces and best results

| Model | Search space | Best params | Best inner-CV R² |
|---|---|---|---|
| Random Forest | n_estimators∈{100,200,300,500}, max_depth∈{3,5,7,10,None}, min_samples_split∈{2,5,10}, min_samples_leaf∈{1,2,4} | `n_estimators=100, min_samples_split=10, min_samples_leaf=2, max_depth=5` | −0.4725 |
| XGBoost | n_estimators∈{100,200,300}, lr∈{0.01,0.05,0.1}, max_depth∈{3,5,7}, subsample∈{0.8,1.0}, colsample∈{0.8,1.0} | `subsample=0.8, n_estimators=100, max_depth=3, learning_rate=0.01, colsample_bytree=0.8` | −0.2391 |
| LightGBM | as above + num_leaves∈{15,31,50} | `subsample=1.0, num_leaves=50, n_estimators=100, max_depth=3, learning_rate=0.01, colsample_bytree=0.8` | −0.2409 |

The negative inner-CV R² scores during search (3-fold, on scaled features) reflect the difficulty of this small, coarse-target dataset under aggressive hyperparameter search; the **outer, final 5-fold evaluation with the selected hyperparameters** (below) is the metric that should be quoted as the pipeline's headline result.

---

## 8. Final Results

### 8.1 Full model comparison (out-of-fold, 5-fold CV, n = 118)

| Rank | Model | R² | RMSE | MAE | MSE | MAPE (%) |
|---|---|---|---|---|---|---|
| 1 | **Random Forest (Tuned)** | **0.5751** | **2.931** | **1.709** | 8.594 | 1.901 |
| 2 | Voting Regressor (Top-3) | 0.5481 | 3.023 | 2.318 | 9.139 | 2.580 |
| 3 | LightGBM (Tuned) | 0.4981 | 3.186 | 2.605 | 10.151 | 2.899 |
| 4 | XGBoost (Tuned) | 0.4925 | 3.204 | 2.671 | 10.264 | 2.975 |
| 5 | Stacking Regressor (Top-3 + Ridge meta) | −0.4280 | 5.374 | 4.860 | 28.880 | 5.434 |

**Best model: tuned Random Forest** — R² = 0.5751, RMSE = 2.931 (percentage points of O₂ saturation), MAE = 1.709, MAPE = 1.90%.

The Stacking Regressor's collapse to negative R² on a dataset this small is a useful discussion point for the paper: with n = 118 and 5-fold CV, the meta-learner's own internal CV (`cv=5` inside `StackingRegressor`) has very little data per fold to learn a stable blend, which is a known failure mode of stacking on small datasets and is worth flagging rather than omitting.

### 8.2 Residual and fit diagnostics

- Residuals (Random Forest, y − ŷ): **mean = 0.0811, std = 2.9304** — near-zero mean indicates no strong systematic bias.
- Diagnostic plots produced: `plot_05_actual_vs_predicted.png`, `plot_06_residuals.png` (histogram + Q–Q plot), `plot_07_feature_importance.png`, `plot_08_model_comparison.png`.

### 8.3 Feature importance

Feature-importance extraction logic used for the paper's figure/discussion:

```python
if hasattr(best_model, 'feature_importances_'):
    importances = best_model.feature_importances_
elif hasattr(best_model, 'coef_'):
    importances = np.abs(best_model.coef_)
```

(Exact importance values are in `plot_07_feature_importance.png`; report the ranking of `Temperature`, `pH`, and the three engineered terms from that figure directly, since the raw numeric values were not captured in the text log.)

---

## 9. Model Export & Deployment Artifacts

```python
artifact = {
    'model': best_model, 'model_name': best_name, 'scaler': scaler_primary,
    'features': ALL_FEATURES, 'baseline_features': FEATURES,
    'training_temp_range': (Tmin, Tmax), 'training_ph_range': (pHmin, pHmax),
    'metrics': {'R2': ..., 'RMSE': ..., 'MAE': ..., 'MAPE': ...},
    'target_unit': 'O2 saturation (%)',
}
```

- `virtual_do_regressor.pkl` — 137,854 bytes
- `virtual_do_regressor.joblib` — 145,175 bytes

This artifact is designed to be loaded by the Node.js/Python inference backend (e.g., via FastAPI or ONNX Runtime, per the system architecture) and consumed by the React Native front end over WebSocket, per the project blueprint's data-flow design (ESP32 → MQTT broker → ML engine → app UI).

### 9.1 Inference smoke test and out-of-distribution (OOD) guarding

The pipeline includes an explicit range check so that inference on values outside the training envelope is flagged rather than silently trusted:

```python
in_range = (temp_min <= temp <= temp_max) and (ph_min <= ph <= ph_max)
status = 'IN-DISTRIBUTION' if in_range else 'OUT-OF-DISTRIBUTION WARNING'
```

Smoke-test inputs used values from *before* the Section 4 rescale (10.5–14.6 °C), which is why every logged test case is flagged OOD against the *post-rescale* 28–33 °C training range — this is an internal inconsistency in the notebook (the smoke test was written for the original Nordic range) and should either be corrected before the paper cites it, or explicitly noted as "the smoke test exercises the OOD-guard logic itself, not in-range predictions."

A dedicated OOD example was also logged:

> Input: Temp = 28.5 °C, pH = 7.4 → Predicted = 95.0% **[OUT-OF-DISTRIBUTION]** — flagged unreliable; the log explicitly states that genuine tropical aquaculture (25–32 °C) deployment requires a dataset collected from that regime.

This OOD-guard mechanism is a legitimate, citable engineering contribution for the paper (production-readiness / responsible-deployment angle), independent of the Section 4 caveat.

---

## 10. Summary Table for the Paper (headline numbers)

| Item | Value |
|---|---|
| Raw combined dataset | 470 rows × 14 columns, 4 production cycles |
| Missingness mechanism | MNAR (O2 sensor not deployed in Cycles 2–4) |
| Final clean dataset | 118 rows, single cycle (Cycle 5) |
| Features (deployed/ESP32) | Temperature, pH |
| Engineered features | Temp², pH², Temp×pH |
| Best model | Random Forest (tuned) |
| Best R² (5-fold CV) | 0.5751 |
| Best RMSE | 2.931 (pp O2 saturation) |
| Best MAE | 1.709 |
| Best MAPE | 1.90% |
| Physics check | Pearson r(Temp,O2) = −0.660 (consistent with solubility theory) |
| Training temperature domain | 28.0–33.0 °C (linearly rescaled from Nordic data — **not real tropical measurements**, see §4) |
| Training pH domain | 6.6–7.5 |

---

## 11. Limitations to State in the Paper

1. **Small sample size:** n = 118, from a single production cycle — limits generalization claims.
2. **Synthetic temperature domain (§4):** the "Jaffna" temperature range is a linear rescale of Nordic RAS data, not genuine tropical measurements; real-world validity for Sri Lankan conditions is **unverified**.
3. **Coarse target:** O2 saturation only takes 3 distinct values (85/90/95%) in the clean dataset, making this closer to ordinal classification than continuous regression.
4. **Target unit:** O2 saturation (%), not DO concentration (mg/L) — must not be conflated in the paper's problem statement, which currently (per the project blueprint) frames the target as `Predicted_DO_mg/L`. This mismatch between the blueprint's stated target and the notebook's actual target should be reconciled before writing the paper.
5. **Multicollinearity** among Temperature, Temp², and Temp×pH.
6. **Stacking ensemble instability** on this dataset size (negative R²).
7. **Smoke-test range mismatch** noted in §9.1.
8. Model was tuned with `RandomizedSearchCV` on 3-fold inner CV over a very small n, so inner-CV scores (Section 7.1) are noisy and should not be quoted as final performance — only the outer 5-fold numbers in Section 8.1 should be reported as results.

---

## 12. Suggested Mapping to IEEE Paper Sections

| IEEE section | Source material in this report |
|---|---|
| I. Introduction / Motivation | §1 (cost of physical DO probes, ESP32 constraint) |
| II. Related Work | (add separately — not covered by this pipeline) |
| III. Methodology → Data Collection | §2 |
| III. Methodology → Preprocessing | §3, §4, §5 |
| III. Methodology → Model Design | §7 |
| IV. Experimental Results | §6, §8 |
| V. Deployment / System Integration | §9, plus the hardware/MQTT/React-Native architecture from the project blueprint |
| VI. Limitations & Future Work | §11 |
| VII. Conclusion | §10 |

---

*Source artifacts: `updated_aquaculture_virtual_sensor_pipeline.ipynb` (47 cells, 5 phases) and `ml_pipeline_full_log.txt` (execution log, 2026-08-19).*
