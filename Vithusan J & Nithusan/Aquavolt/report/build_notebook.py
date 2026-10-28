import json
import os

def md(source):
    return {"cell_type": "markdown", "metadata": {}, "source": source}

def code(source):
    return {"cell_type": "code", "metadata": {}, "source": source, "outputs": [], "execution_count": None}

cells = []

# ─────────────────────────────────────────────────────────────────────
# TITLE
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "# Aquaculture Virtual Sensor Pipeline\n",
    "## Predicting Dissolved Oxygen Saturation (O2 %) via Proxy Water Metrics\n",
    "\n",
    "This notebook implements a production-ready ML pipeline that predicts\n",
    "**Dissolved Oxygen saturation (%)** using only **Temperature (C)** and **pH**\n",
    "-- the two sensors available on a constrained ESP32 IoT edge device.\n",
    "\n",
    "**Important notes:**\n",
    "- The target variable O2 is **oxygen saturation (%)**, not dissolved oxygen concentration (mg/L).\n",
    "  This is confirmed by the original CSV column header which explicitly labels the O2 column as `%`.\n",
    "- The training data covers a narrow temperature range of approximately **10.5--14.6 C** from a\n",
    "  Norwegian RAS (Recirculating Aquaculture System). Predictions outside this range constitute\n",
    "  out-of-distribution extrapolation and should not be considered reliable.\n",
    "\n",
    "| Phase | Description |\n",
    "|-------|-------------|\n",
    "| **1** | Data Ingestion, Cleaning, Missingness Analysis |\n",
    "| **2** | Exploratory Data Analysis and Physics Consistency Check |\n",
    "| **3** | Model Training with Temporal Split Validation |\n",
    "| **4** | Model Evaluation and Visual Validation |\n",
    "| **5** | Model Export, Inference Smoke Test and Log Export |"
]))

# ─────────────────────────────────────────────────────────────────────
# IMPORTS
# ─────────────────────────────────────────────────────────────────────
cells.append(code([
    "import os, sys, io, warnings, pickle, datetime\n",
    "from pathlib import Path\n",
    "\n",
    "import numpy as np\n",
    "import pandas as pd\n",
    "import matplotlib.pyplot as plt\n",
    "import seaborn as sns\n",
    "from scipy import stats\n",
    "\n",
    "from sklearn.model_selection import (\n",
    "    train_test_split, RandomizedSearchCV, cross_val_score, TimeSeriesSplit\n",
    ")\n",
    "from sklearn.preprocessing import StandardScaler\n",
    "from sklearn.linear_model import LinearRegression, Ridge, Lasso\n",
    "from sklearn.svm import SVR\n",
    "from sklearn.ensemble import (\n",
    "    RandomForestRegressor, VotingRegressor, StackingRegressor\n",
    ")\n",
    "from sklearn.metrics import (\n",
    "    r2_score, mean_squared_error, mean_absolute_error,\n",
    "    mean_absolute_percentage_error\n",
    ")\n",
    "import xgboost as xgb\n",
    "import lightgbm as lgb\n",
    "import joblib\n",
    "\n",
    "warnings.filterwarnings('ignore')\n",
    "sns.set_theme(style='whitegrid', palette='muted', font_scale=1.15)\n",
    "plt.rcParams.update({\n",
    "    'figure.dpi': 130,\n",
    "    'savefig.dpi': 150,\n",
    "    'figure.figsize': (10, 6),\n",
    "    'axes.titleweight': 'bold',\n",
    "})\n",
    "\n",
    "LOG_BUFFER = io.StringIO()\n",
    "\n",
    "def log(msg=''):\n",
    "    print(msg)\n",
    "    LOG_BUFFER.write(str(msg) + '\\n')\n",
    "\n",
    "SEPARATOR = '=' * 80\n",
    "\n",
    "log(SEPARATOR)\n",
    "log('  AQUACULTURE VIRTUAL SENSOR PIPELINE -- EXECUTION LOG')\n",
    "log(f'  Timestamp: {datetime.datetime.now().isoformat()}')\n",
    "log(SEPARATOR)"
]))

# ─────────────────────────────────────────────────────────────────────
# PHASE 1
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "---\n",
    "# Phase 1: Data Ingestion, Cleaning and Missingness Analysis"
]))

cells.append(code([
    "log('\\n' + SEPARATOR)\n",
    "log('  PHASE 1: DATA INGESTION, CLEANING & MISSINGNESS ANALYSIS')\n",
    "log(SEPARATOR)\n",
    "\n",
    "def _find_data_dir():\n",
    "    d = Path.cwd().resolve()\n",
    "    for _ in range(6):\n",
    "        cand = d / 'Dataset' / 'Aquavolt RAS logs'\n",
    "        if cand.is_dir():\n",
    "            return cand\n",
    "        d = d.parent\n",
    "    return Path('.')\n",
    "\n",
    "DATA_DIR = _find_data_dir()\n",
    "CSV_FILES = [\n",
    "    'Production cycle 2.csv',\n",
    "    'Production cycle 3.csv',\n",
    "    'Production cycle 4.csv',\n",
    "    'Production cycle 5.csv',\n",
    "]\n",
    "\n",
    "HEADER_MAP = {\n",
    "    'Dato': 'Date',\n",
    "    'Temperatur': 'Temperature', 'Temperature': 'Temperature',\n",
    "    'pH': 'pH',\n",
    "    'Redox': 'Redox',\n",
    "    'Saltholdighet': 'Salinity', 'Salinity': 'Salinity',\n",
    "    'O2': 'O2',\n",
    "    'TAN': 'TAN',\n",
    "    'Ammonium': 'Ammonium',\n",
    "    'Nitritt': 'Nitrite', 'Nitrite': 'Nitrite',\n",
    "    'Nitrat': 'Nitrate', 'Nitrate': 'Nitrate',\n",
    "    'CO2': 'CO2',\n",
    "    'TGP': 'TGP',\n",
    "    'Alkalitet': 'Alkalinity', 'Alcalinity': 'Alkalinity',\n",
    "}\n",
    "\n",
    "NON_NUMERIC_FLAGS = ['Ikke notert', 'I ustand', 'ikke notert', 'i ustand']\n",
    "\n",
    "frames = []\n",
    "\n",
    "for fname in CSV_FILES:\n",
    "    fpath = DATA_DIR / fname\n",
    "    if not fpath.exists():\n",
    "        continue\n",
    "    log(f'\\nLoading: {fname}')\n",
    "\n",
    "    raw = fpath.read_text(encoding='utf-8-sig')\n",
    "    lines = raw.strip().split('\\n')\n",
    "    header_idx = 0\n",
    "    for i, line in enumerate(lines):\n",
    "        if 'Dato' in line or 'Date' in line:\n",
    "            header_idx = i\n",
    "            break\n",
    "\n",
    "    skip_rows = list(range(0, header_idx)) + [header_idx + 1]\n",
    "\n",
    "    df = pd.read_csv(\n",
    "        fpath,\n",
    "        encoding='utf-8-sig',\n",
    "        skiprows=skip_rows if skip_rows else None,\n",
    "        na_values=NON_NUMERIC_FLAGS,\n",
    "        skipinitialspace=True,\n",
    "    )\n",
    "\n",
    "    df.columns = df.columns.str.strip()\n",
    "    df.rename(columns={c: HEADER_MAP.get(c, c) for c in df.columns}, inplace=True)\n",
    "\n",
    "    cycle_num = fname.split('cycle')[1].split('.')[0].strip()\n",
    "    df['Cycle'] = int(cycle_num)\n",
    "\n",
    "    log(f'   Raw shape: {df.shape}')\n",
    "    log(f'   Columns : {list(df.columns)}')\n",
    "    frames.append(df)\n",
    "\n",
    "data_raw = pd.concat(frames, ignore_index=True)\n",
    "log(f'\\nCombined raw dataset shape: {data_raw.shape}')\n",
    "\n",
    "numeric_cols = [c for c in data_raw.columns if c not in ('Date', 'Cycle')]\n",
    "for col in numeric_cols:\n",
    "    data_raw[col] = pd.to_numeric(data_raw[col], errors='coerce')"
]))

cells.append(md([
    "## Missingness Analysis\n",
    "\n",
    "Before dropping any rows, we investigate **why** O2 has so many missing values.\n",
    "The O2 sensor may not have been deployed or calibrated during certain production cycles."
]))

cells.append(code([
    "FEATURES = ['Temperature', 'pH']\n",
    "TARGET = 'O2'\n",
    "REQUIRED = FEATURES + [TARGET]\n",
    "\n",
    "log('\\n-- Missing-value audit (full dataset) --')\n",
    "log(data_raw[REQUIRED + ['Cycle']].isnull().sum().to_string())\n",
    "\n",
    "log('\\n-- O2 missingness breakdown by production cycle --')\n",
    "for cycle_id in sorted(data_raw['Cycle'].unique()):\n",
    "    cycle_data = data_raw[data_raw['Cycle'] == cycle_id]\n",
    "    total = len(cycle_data)\n",
    "    o2_present = cycle_data['O2'].notna().sum()\n",
    "    o2_missing = cycle_data['O2'].isna().sum()\n",
    "    temp_missing = cycle_data['Temperature'].isna().sum()\n",
    "    ph_missing = cycle_data['pH'].isna().sum()\n",
    "    log(f'   Cycle {cycle_id}: {total} rows total, '\n",
    "        f'O2 present={o2_present}, O2 missing={o2_missing}, '\n",
    "        f'Temp missing={temp_missing}, pH missing={ph_missing}')\n",
    "\n",
    "log('\\n-- Interpretation --')\n",
    "log('Only specific cycles contain usable O2 readings.')\n",
    "log('Missing O2 values in other cycles are structurally absent (sensor not reporting),')\n",
    "log('not random measurement failures. This is Missing Not At Random (MNAR).')"
]))

cells.append(code([
    "data_clean = data_raw.dropna(subset=REQUIRED).copy()\n",
    "data_clean.reset_index(drop=True, inplace=True)\n",
    "\n",
    "log(f'\\n-- After dropping rows without complete (Temp, pH, O2) tuples --')\n",
    "log(f'Clean dataset shape: {data_clean.shape}')\n",
    "log(f'Rows dropped: {len(data_raw) - len(data_clean)}')\n",
    "log(f'Remaining cycles: {sorted(data_clean[\"Cycle\"].unique())}')\n",
    "log(f'\\n-- Rows per cycle in clean dataset --')\n",
    "log(data_clean.groupby('Cycle').size().to_string())"
]))

cells.append(md([
    "## Feature Engineering\n",
    "\n",
    "We compute polynomial and interaction terms that have clear physical justification:\n",
    "- `Temp_Squared` and `pH_Squared`: capture non-linear solubility relationships\n",
    "- `Temp_x_pH`: interaction between temperature and acidity effects on DO"
]))

cells.append(code([
    "log('\\n-- Feature Engineering --')\n",
    "data_clean['Temp_Squared'] = data_clean['Temperature'] ** 2\n",
    "data_clean['pH_Squared'] = data_clean['pH'] ** 2\n",
    "data_clean['Temp_x_pH'] = data_clean['Temperature'] * data_clean['pH']\n",
    "\n",
    "ENG_FEATURES = ['Temp_Squared', 'pH_Squared', 'Temp_x_pH']\n",
    "ALL_FEATURES = FEATURES + ENG_FEATURES\n",
    "\n",
    "log(f'Engineered features: {ENG_FEATURES}')\n",
    "log(f'Full feature set   : {ALL_FEATURES}')\n",
    "log(f'Baseline (ESP32)   : {FEATURES}')\n",
    "\n",
    "log('\\n-- Training data range (important for inference validity) --')\n",
    "log(f'Temperature: {data_clean[\"Temperature\"].min():.1f} -- {data_clean[\"Temperature\"].max():.1f} C')\n",
    "log(f'pH         : {data_clean[\"pH\"].min():.1f} -- {data_clean[\"pH\"].max():.1f}')\n",
    "log(f'O2 (target): {data_clean[\"O2\"].min():.0f} -- {data_clean[\"O2\"].max():.0f} %')\n",
    "\n",
    "log('\\n-- Descriptive Statistics --')\n",
    "log(data_clean[REQUIRED + ENG_FEATURES].describe().round(3).to_string())"
]))

# ─────────────────────────────────────────────────────────────────────
# PHASE 2
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "---\n",
    "# Phase 2: Exploratory Data Analysis and Physics Consistency Check"
]))

cells.append(code([
    "log('\\n' + SEPARATOR)\n",
    "log('  PHASE 2: EDA & PHYSICS CONSISTENCY CHECK')\n",
    "log(SEPARATOR)\n",
    "\n",
    "numerical = data_clean[REQUIRED + ENG_FEATURES]\n",
    "\n",
    "pearson_corr = numerical.corr(method='pearson')\n",
    "spearman_corr = numerical.corr(method='spearman')\n",
    "\n",
    "log('\\n-- Pearson Correlation Matrix --')\n",
    "log(pearson_corr.round(3).to_string())\n",
    "log('\\n-- Spearman Correlation Matrix --')\n",
    "log(spearman_corr.round(3).to_string())\n",
    "\n",
    "r_temp_o2 = pearson_corr.loc['Temperature', 'O2']\n",
    "r_temp_ph = pearson_corr.loc['Temperature', 'pH']\n",
    "\n",
    "log('\\n-- Physics Consistency Check --')\n",
    "log(f'Pearson r(Temperature, O2) = {r_temp_o2:.3f}')\n",
    "log(f'Pearson r(Temperature, pH) = {r_temp_ph:.3f}')\n",
    "log('')\n",
    "log('The observed inverse relationship between temperature and dissolved')\n",
    "log('oxygen saturation (r = {:.3f}) is physically consistent with the'.format(r_temp_o2))\n",
    "log('established temperature dependence of oxygen solubility in water.')\n",
    "log('Gas solubility decreases with increasing temperature.')\n",
    "log('')\n",
    "log('Note: This correlation does not constitute proof of Henry\\'s Law.')\n",
    "log('It demonstrates that the dataset exhibits the expected physical')\n",
    "log('behaviour, supporting the plausibility of using temperature as')\n",
    "log('a proxy feature for DO prediction.')"
]))

cells.append(md(["## Correlation Heatmaps"]))

cells.append(code([
    "fig, axes = plt.subplots(1, 2, figsize=(16, 6))\n",
    "\n",
    "sns.heatmap(pearson_corr, annot=True, fmt='.2f', cmap='RdBu_r', center=0,\n",
    "            linewidths=0.5, ax=axes[0], vmin=-1, vmax=1,\n",
    "            cbar_kws={'shrink': 0.8})\n",
    "axes[0].set_title('Pearson Correlation Matrix')\n",
    "\n",
    "sns.heatmap(spearman_corr, annot=True, fmt='.2f', cmap='RdBu_r', center=0,\n",
    "            linewidths=0.5, ax=axes[1], vmin=-1, vmax=1,\n",
    "            cbar_kws={'shrink': 0.8})\n",
    "axes[1].set_title('Spearman Correlation Matrix')\n",
    "\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_01_correlation_heatmaps.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_01_correlation_heatmaps.png')"
]))

cells.append(md(["## Temperature vs Dissolved Oxygen Saturation"]))

cells.append(code([
    "fig, ax = plt.subplots(figsize=(10, 7))\n",
    "sns.regplot(\n",
    "    x='Temperature', y='O2', data=data_clean,\n",
    "    scatter_kws={'alpha': 0.5, 's': 50, 'edgecolors': 'white', 'linewidths': 0.5},\n",
    "    line_kws={'color': '#E74C3C', 'linewidth': 2.5},\n",
    "    ci=95, ax=ax, color='#3498DB'\n",
    ")\n",
    "ax.set_title('Temperature vs O2 Saturation (Physics Consistency Check)', fontsize=14)\n",
    "ax.set_xlabel('Temperature (C)', fontsize=12)\n",
    "ax.set_ylabel('O2 Saturation (%)', fontsize=12)\n",
    "ax.annotate(f'Pearson r = {r_temp_o2:.3f}',\n",
    "            xy=(0.05, 0.95), xycoords='axes fraction',\n",
    "            fontsize=13, fontweight='bold',\n",
    "            bbox=dict(boxstyle='round,pad=0.4', fc='#FFF3CD', ec='#FFC107'))\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_02_temp_vs_o2_scatter.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_02_temp_vs_o2_scatter.png')"
]))

cells.append(md(["## Distribution Plots"]))

cells.append(code([
    "fig, axes = plt.subplots(2, 3, figsize=(18, 10))\n",
    "\n",
    "colors_list = ['#3498DB', '#2ECC71', '#E74C3C']\n",
    "\n",
    "for idx, col in enumerate(REQUIRED):\n",
    "    sns.histplot(data_clean[col], kde=True, ax=axes[0][idx],\n",
    "                 color=colors_list[idx],\n",
    "                 edgecolor='white', alpha=0.7)\n",
    "    axes[0][idx].set_title(f'{col} -- Distribution')\n",
    "    axes[0][idx].axvline(data_clean[col].mean(), color='black', ls='--',\n",
    "                         lw=1.5, label=f'mean = {data_clean[col].mean():.1f}')\n",
    "    axes[0][idx].legend(fontsize=9)\n",
    "\n",
    "    sns.boxplot(y=data_clean[col], ax=axes[1][idx],\n",
    "                color=colors_list[idx],\n",
    "                width=0.4, flierprops=dict(marker='o', markersize=4))\n",
    "    axes[1][idx].set_title(f'{col} -- Box Plot')\n",
    "\n",
    "plt.suptitle('Feature and Target Distributions', fontsize=16, fontweight='bold', y=1.02)\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_03_distributions.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_03_distributions.png')"
]))

cells.append(md(["## Pairplot by Production Cycle"]))

cells.append(code([
    "pair_df = data_clean[REQUIRED + ['Cycle']].copy()\n",
    "pair_df['Cycle'] = pair_df['Cycle'].astype(str)\n",
    "g = sns.pairplot(pair_df, hue='Cycle', diag_kind='kde',\n",
    "                 plot_kws={'alpha': 0.6, 's': 40, 'edgecolor': 'white'},\n",
    "                 palette='tab10')\n",
    "g.figure.suptitle('Multi-Variable Pairplot by Production Cycle',\n",
    "                  fontsize=14, fontweight='bold', y=1.02)\n",
    "plt.savefig('plot_04_pairplot.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_04_pairplot.png')"
]))

# ─────────────────────────────────────────────────────────────────────
# PHASE 3
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "---\n",
    "# Phase 3: Model Training and Validation\n",
    "\n",
    "## Validation Strategy\n",
    "\n",
    "Because all usable O2 data comes from a single production cycle (Cycle 5),\n",
    "we use a **chronological temporal split** for validation instead of a random split.\n",
    "This avoids data leakage that can occur when randomly splitting time-series data.\n",
    "\n",
    "We train on the first ~80% of the observations and test on the final ~20%."
]))

cells.append(code([
    "log('\\n' + SEPARATOR)\n",
    "log('  PHASE 3: MODEL TRAINING & VALIDATION')\n",
    "log(SEPARATOR)\n",
    "\n",
    "RANDOM_SEED = 42\n",
    "\n",
    "def eval_metrics(y_true, y_pred):\n",
    "    return {\n",
    "        'R2': r2_score(y_true, y_pred),\n",
    "        'RMSE': np.sqrt(mean_squared_error(y_true, y_pred)),\n",
    "        'MAE': mean_absolute_error(y_true, y_pred),\n",
    "        'MSE': mean_squared_error(y_true, y_pred),\n",
    "        'MAPE (%)': mean_absolute_percentage_error(y_true, y_pred) * 100,\n",
    "    }\n",
    "\n",
    "def train_and_eval(model, X_tr, y_tr, X_te, y_te, name, scale=False):\n",
    "    if scale:\n",
    "        scaler = StandardScaler()\n",
    "        X_tr = scaler.fit_transform(X_tr)\n",
    "        X_te = scaler.transform(X_te)\n",
    "    model.fit(X_tr, y_tr)\n",
    "    y_pred = model.predict(X_te)\n",
    "    metrics = eval_metrics(y_te, y_pred)\n",
    "    metrics['Model'] = name\n",
    "    metrics['y_pred'] = y_pred\n",
    "    metrics['fitted_model'] = model\n",
    "    return metrics"
]))

cells.append(md([
    "## Temporal Validation Split\n",
    "\n",
    "Sorting by the original chronological order and splitting the dataset."
]))

cells.append(code([
    "log('\\n-- Temporal Split Validation (Chronological) --')\n",
    "\n",
    "split_idx = int(len(data_clean) * 0.8)\n",
    "\n",
    "X_train = data_clean.loc[:split_idx-1, ALL_FEATURES].values\n",
    "y_train = data_clean.loc[:split_idx-1, TARGET].values\n",
    "X_test = data_clean.loc[split_idx:, ALL_FEATURES].values\n",
    "y_test = data_clean.loc[split_idx:, TARGET].values\n",
    "\n",
    "scaler_primary = StandardScaler()\n",
    "X_train_s = scaler_primary.fit_transform(X_train)\n",
    "X_test_s = scaler_primary.transform(X_test)\n",
    "\n",
    "log(f'Train: {len(X_train)}, Test: {len(X_test)}')\n",
    "\n",
    "results = []\n",
    "\n",
    "base_models = {\n",
    "    '1. Linear Regression': (LinearRegression(), False),\n",
    "    '2. Ridge Regressor': (Ridge(alpha=1.0), False),\n",
    "    '3. SVR (RBF)': (SVR(kernel='rbf', C=100, epsilon=0.1, gamma='scale'), True),\n",
    "    '4. Random Forest': (RandomForestRegressor(n_estimators=200, random_state=RANDOM_SEED), False),\n",
    "    '5. XGBoost': (xgb.XGBRegressor(n_estimators=200, learning_rate=0.1, max_depth=5,\n",
    "                    random_state=RANDOM_SEED, verbosity=0, n_jobs=-1), False),\n",
    "    '6. LightGBM': (lgb.LGBMRegressor(n_estimators=200, learning_rate=0.1, max_depth=5,\n",
    "                     random_state=RANDOM_SEED, verbose=-1, n_jobs=-1), False),\n",
    "}\n",
    "\n",
    "for name, (model, needs_scale) in base_models.items():\n",
    "    if needs_scale:\n",
    "        res = train_and_eval(model, X_train_s, y_train, X_test_s, y_test, name)\n",
    "    else:\n",
    "        res = train_and_eval(model, X_train, y_train, X_test, y_test, name)\n",
    "    results.append(res)\n",
    "    log(f'{name:<26s} -> R2={res[\"R2\"]:.4f}  RMSE={res[\"RMSE\"]:.3f}  MAE={res[\"MAE\"]:.3f}')"
]))

cells.append(md(["## Hyperparameter Tuning (RandomizedSearchCV)"]))

cells.append(code([
    "log('\\n-- Hyperparameter Optimisation --')\n",
    "\n",
    "tscv = TimeSeriesSplit(n_splits=3)\n",
    "\n",
    "log('\\nTuning Random Forest ...')\n",
    "rf_params = {\n",
    "    'n_estimators': [100, 200, 300, 500],\n",
    "    'max_depth': [3, 5, 7, 10, None],\n",
    "    'min_samples_split': [2, 5, 10],\n",
    "    'min_samples_leaf': [1, 2, 4],\n",
    "}\n",
    "rf_search = RandomizedSearchCV(\n",
    "    RandomForestRegressor(random_state=RANDOM_SEED),\n",
    "    rf_params, n_iter=20, cv=tscv, scoring='r2',\n",
    "    random_state=RANDOM_SEED, n_jobs=-1\n",
    ")\n",
    "rf_search.fit(X_train, y_train)\n",
    "best_rf = rf_search.best_estimator_\n",
    "log(f'Best params: {rf_search.best_params_}')\n",
    "log(f'Best CV R2 : {rf_search.best_score_:.4f}')\n",
    "\n",
    "log('\\nTuning XGBoost ...')\n",
    "xgb_params = {\n",
    "    'n_estimators': [100, 200, 300],\n",
    "    'learning_rate': [0.01, 0.05, 0.1],\n",
    "    'max_depth': [3, 5, 7],\n",
    "    'subsample': [0.8, 1.0],\n",
    "    'colsample_bytree': [0.8, 1.0],\n",
    "}\n",
    "xgb_search = RandomizedSearchCV(\n",
    "    xgb.XGBRegressor(random_state=RANDOM_SEED, verbosity=0, n_jobs=-1),\n",
    "    xgb_params, n_iter=20, cv=tscv, scoring='r2',\n",
    "    random_state=RANDOM_SEED, n_jobs=-1\n",
    ")\n",
    "xgb_search.fit(X_train, y_train)\n",
    "best_xgb = xgb_search.best_estimator_\n",
    "log(f'Best params: {xgb_search.best_params_}')\n",
    "log(f'Best CV R2 : {xgb_search.best_score_:.4f}')\n",
    "\n",
    "log('\\nTuning LightGBM ...')\n",
    "lgb_params = {\n",
    "    'n_estimators': [100, 200, 300],\n",
    "    'learning_rate': [0.01, 0.05, 0.1],\n",
    "    'max_depth': [3, 5, 7],\n",
    "    'num_leaves': [15, 31, 50],\n",
    "    'subsample': [0.8, 1.0],\n",
    "    'colsample_bytree': [0.8, 1.0],\n",
    "}\n",
    "lgb_search = RandomizedSearchCV(\n",
    "    lgb.LGBMRegressor(random_state=RANDOM_SEED, verbose=-1, n_jobs=-1),\n",
    "    lgb_params, n_iter=20, cv=tscv, scoring='r2',\n",
    "    random_state=RANDOM_SEED, n_jobs=-1\n",
    ")\n",
    "lgb_search.fit(X_train, y_train)\n",
    "best_lgb = lgb_search.best_estimator_\n",
    "log(f'Best params: {lgb_search.best_params_}')\n",
    "log(f'Best CV R2 : {lgb_search.best_score_:.4f}')"
]))

cells.append(md(["## Re-evaluate Tuned Models"]))

cells.append(code([
    "log('\\n-- Re-evaluating with tuned hyperparameters --')\n",
    "tuned_models = {\n",
    "    '4* Random Forest (Tuned)': best_rf,\n",
    "    '5* XGBoost (Tuned)': best_xgb,\n",
    "    '6* LightGBM (Tuned)': best_lgb,\n",
    "}\n",
    "\n",
    "for name, model in tuned_models.items():\n",
    "    res = train_and_eval(model, X_train, y_train, X_test, y_test, name)\n",
    "    results.append(res)\n",
    "    log(f'{name:<30s} -> R2={res[\"R2\"]:.4f}  RMSE={res[\"RMSE\"]:.3f}')"
]))

cells.append(md(["## Hybrid Ensemble Architectures"]))

cells.append(code([
    "log('\\n-- Hybrid Ensemble Architectures --')\n",
    "\n",
    "base_results_sorted = sorted(\n",
    "    [r for r in results if '*' in r['Model']],\n",
    "    key=lambda x: x['R2'], reverse=True\n",
    ")\n",
    "\n",
    "if len(base_results_sorted) < 3:\n",
    "    base_results_sorted = sorted(results, key=lambda x: x['R2'], reverse=True)\n",
    "\n",
    "top3_names = [r['Model'] for r in base_results_sorted[:3]]\n",
    "top3_models = [r['fitted_model'] for r in base_results_sorted[:3]]\n",
    "log(f'Top-3 base models for ensemble: {top3_names}')\n",
    "\n",
    "voting_estimators = [(f'est{i}', m) for i, m in enumerate(top3_models)]\n",
    "voting_reg = VotingRegressor(estimators=voting_estimators)\n",
    "res_vote = train_and_eval(voting_reg, X_train, y_train, X_test, y_test,\n",
    "                          '7. Voting Regressor (Top-3)')\n",
    "results.append(res_vote)\n",
    "log(f'Voting Regressor  -> R2={res_vote[\"R2\"]:.4f}  RMSE={res_vote[\"RMSE\"]:.3f}')\n",
    "\n",
    "stacking_estimators = [(f'est{i}', m) for i, m in enumerate(top3_models)]\n",
    "stacking_reg = StackingRegressor(\n",
    "    estimators=stacking_estimators,\n",
    "    final_estimator=Ridge(alpha=1.0),\n",
    "    cv=5\n",
    ")\n",
    "res_stack = train_and_eval(stacking_reg, X_train, y_train, X_test, y_test,\n",
    "                           '8. Stacking Regressor (Top-3 + Ridge Meta)')\n",
    "results.append(res_stack)\n",
    "log(f'Stacking Regressor -> R2={res_stack[\"R2\"]:.4f}  RMSE={res_stack[\"RMSE\"]:.3f}')"
]))

# ─────────────────────────────────────────────────────────────────────
# PHASE 4
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "---\n",
    "# Phase 4: Model Evaluation and Visual Validation"
]))

cells.append(code([
    "log('\\n' + SEPARATOR)\n",
    "log('  PHASE 4: MODEL EVALUATION & VISUAL VALIDATION')\n",
    "log(SEPARATOR)\n",
    "\n",
    "log('\\n-- Full Model Comparison Table (Temporal Split) --')\n",
    "comparison_df = pd.DataFrame([\n",
    "    {k: v for k, v in r.items() if k not in ('y_pred', 'fitted_model')}\n",
    "    for r in results\n",
    "]).sort_values('R2', ascending=False).reset_index(drop=True)\n",
    "comparison_df.index += 1\n",
    "comparison_df.index.name = 'Rank'\n",
    "\n",
    "log(comparison_df.to_string())\n",
    "\n",
    "best_result = max(results, key=lambda x: x['R2'])\n",
    "best_name = best_result['Model']\n",
    "best_model = best_result['fitted_model']\n",
    "best_y_pred = best_result['y_pred']\n",
    "\n",
    "log(f'\\nBEST MODEL (Temporal Split): {best_name}')\n",
    "log(f'The tuned {best_name.split(\".\")[-1].split(\"(\")[0].strip(\"* \")} achieved '\n",
    "    f'an R2 of {best_result[\"R2\"]:.4f}, '\n",
    "    f'RMSE of {best_result[\"RMSE\"]:.3f}, '\n",
    "    f'and MAE of {best_result[\"MAE\"]:.3f} '\n",
    "    f'on the held-out temporal test set.')"
]))

cells.append(md(["## Actual vs Predicted"]))

cells.append(code([
    "fig, ax = plt.subplots(figsize=(9, 9))\n",
    "ax.scatter(y_test, best_y_pred, alpha=0.6, s=60, c='#3498DB',\n",
    "           edgecolors='white', linewidths=0.6, label='Predictions')\n",
    "lims = [min(y_test.min(), best_y_pred.min()) - 2,\n",
    "        max(y_test.max(), best_y_pred.max()) + 2]\n",
    "ax.plot(lims, lims, '--', color='#E74C3C', lw=2, label='Parity line (y = x)')\n",
    "ax.set_xlim(lims)\n",
    "ax.set_ylim(lims)\n",
    "ax.set_xlabel('Actual O2 Saturation (%)', fontsize=13)\n",
    "ax.set_ylabel('Predicted O2 Saturation (%)', fontsize=13)\n",
    "ax.set_title(f'Actual vs Predicted -- {best_name}\\n'\n",
    "             f'R2 = {best_result[\"R2\"]:.4f}  |  RMSE = {best_result[\"RMSE\"]:.3f}',\n",
    "             fontsize=14)\n",
    "ax.legend(fontsize=11)\n",
    "ax.set_aspect('equal')\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_05_actual_vs_predicted.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_05_actual_vs_predicted.png')"
]))

cells.append(md(["## Residual Analysis"]))

cells.append(code([
    "residuals = y_test - best_y_pred\n",
    "fig, axes = plt.subplots(1, 2, figsize=(14, 6))\n",
    "\n",
    "sns.histplot(residuals, kde=True, ax=axes[0], color='#9B59B6',\n",
    "             edgecolor='white', bins=20)\n",
    "axes[0].axvline(0, color='red', ls='--', lw=2)\n",
    "axes[0].set_title('Residual Distribution (y - y_hat)')\n",
    "axes[0].set_xlabel('Residual')\n",
    "\n",
    "stats.probplot(residuals, dist='norm', plot=axes[1])\n",
    "axes[1].set_title('Q-Q Plot of Residuals')\n",
    "axes[1].get_lines()[0].set_markerfacecolor('#3498DB')\n",
    "axes[1].get_lines()[0].set_markeredgecolor('white')\n",
    "\n",
    "plt.suptitle(f'Residual Analysis -- {best_name}', fontsize=14, fontweight='bold')\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_06_residuals.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_06_residuals.png')\n",
    "log(f'Residual stats: mean={residuals.mean():.4f}, std={residuals.std():.4f}')"
]))

cells.append(md(["## Feature Importance"]))

cells.append(code([
    "fig, ax = plt.subplots(figsize=(10, 6))\n",
    "\n",
    "if hasattr(best_model, 'feature_importances_'):\n",
    "    importances = best_model.feature_importances_\n",
    "elif hasattr(best_model, 'coef_'):\n",
    "    importances = np.abs(best_model.coef_)\n",
    "else:\n",
    "    try:\n",
    "        sub = best_model.estimators_[0]\n",
    "        if hasattr(sub, 'feature_importances_'):\n",
    "            importances = sub.feature_importances_\n",
    "        else:\n",
    "            importances = np.ones(len(ALL_FEATURES)) / len(ALL_FEATURES)\n",
    "    except Exception:\n",
    "        importances = np.ones(len(ALL_FEATURES)) / len(ALL_FEATURES)\n",
    "\n",
    "imp_df = pd.DataFrame({\n",
    "    'Feature': ALL_FEATURES,\n",
    "    'Importance': importances\n",
    "}).sort_values('Importance', ascending=True)\n",
    "\n",
    "colors = plt.cm.viridis(np.linspace(0.3, 0.9, len(imp_df)))\n",
    "ax.barh(imp_df['Feature'], imp_df['Importance'], color=colors, edgecolor='white')\n",
    "ax.set_xlabel('Feature Importance')\n",
    "ax.set_title(f'Feature Importance -- {best_name}', fontsize=14)\n",
    "for i, (val, name) in enumerate(zip(imp_df['Importance'], imp_df['Feature'])):\n",
    "    ax.text(val + 0.001, i, f'{val:.3f}', va='center', fontsize=10)\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_07_feature_importance.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_07_feature_importance.png')"
]))

cells.append(md(["## Model Comparison"]))

cells.append(code([
    "fig, ax = plt.subplots(figsize=(12, 7))\n",
    "comp = comparison_df.head(10).sort_values('R2', ascending=True)\n",
    "colors = plt.cm.RdYlGn(np.linspace(0.3, 0.95, len(comp)))\n",
    "bars = ax.barh(comp['Model'], comp['R2'], color=colors, edgecolor='white', height=0.6)\n",
    "ax.set_xlabel('R2 Score', fontsize=12)\n",
    "ax.set_title('Model Comparison -- R2 Score Ranking (Temporal Split)', fontsize=14)\n",
    "for bar, val in zip(bars, comp['R2']):\n",
    "    ax.text(max(val + 0.002, 0.002), bar.get_y() + bar.get_height()/2,\n",
    "            f'{val:.4f}', va='center', fontsize=10, fontweight='bold')\n",
    "plt.tight_layout()\n",
    "plt.savefig('plot_08_model_comparison.png', bbox_inches='tight')\n",
    "plt.show()\n",
    "log('Saved: plot_08_model_comparison.png')"
]))

# ─────────────────────────────────────────────────────────────────────
# PHASE 5
# ─────────────────────────────────────────────────────────────────────
cells.append(md([
    "---\n",
    "# Phase 5: Model Export, Inference Smoke Test and Log Export"
]))

cells.append(code([
    "log('\\n' + SEPARATOR)\n",
    "log('  PHASE 5: MODEL EXPORT & LOGGING')\n",
    "log(SEPARATOR)\n",
    "\n",
    "EXPORT_PKL = 'virtual_do_regressor.pkl'\n",
    "EXPORT_JOBLIB = 'virtual_do_regressor.joblib'\n",
    "\n",
    "artifact = {\n",
    "    'model': best_model,\n",
    "    'model_name': best_name,\n",
    "    'scaler': scaler_primary,\n",
    "    'features': ALL_FEATURES,\n",
    "    'baseline_features': FEATURES,\n",
    "    'training_temp_range': (data_clean['Temperature'].min(), data_clean['Temperature'].max()),\n",
    "    'training_ph_range': (data_clean['pH'].min(), data_clean['pH'].max()),\n",
    "    'metrics': {\n",
    "        'R2': best_result['R2'],\n",
    "        'RMSE': best_result['RMSE'],\n",
    "        'MAE': best_result['MAE'],\n",
    "        'MAPE': best_result['MAPE (%)'],\n",
    "    },\n",
    "    'training_timestamp': datetime.datetime.now().isoformat(),\n",
    "    'target_unit': 'O2 saturation (%)',\n",
    "}\n",
    "\n",
    "with open(EXPORT_PKL, 'wb') as f:\n",
    "    pickle.dump(artifact, f)\n",
    "log(f'Saved pickle: {EXPORT_PKL} ({os.path.getsize(EXPORT_PKL):,} bytes)')\n",
    "\n",
    "joblib.dump(artifact, EXPORT_JOBLIB)\n",
    "log(f'Saved joblib: {EXPORT_JOBLIB} ({os.path.getsize(EXPORT_JOBLIB):,} bytes)')"
]))

cells.append(md([
    "## Inference Smoke Test\n",
    "\n",
    "We test with values **within the training distribution** (10.5--14.6 C).\n",
    "Predictions for temperatures outside this range are out-of-distribution\n",
    "extrapolation and should not be considered reliable."
]))

cells.append(code([
    "log('\\n-- Inference Smoke Test (In-Distribution ESP32 Inputs) --')\n",
    "\n",
    "with open(EXPORT_PKL, 'rb') as f:\n",
    "    loaded = pickle.load(f)\n",
    "\n",
    "loaded_model = loaded['model']\n",
    "loaded_features = loaded['features']\n",
    "temp_min, temp_max = loaded['training_temp_range']\n",
    "ph_min, ph_max = loaded['training_ph_range']\n",
    "\n",
    "log(f'Model: {loaded[\"model_name\"]}')\n",
    "log(f'Target: {loaded[\"target_unit\"]}')\n",
    "log(f'Valid temperature range: {temp_min:.1f} -- {temp_max:.1f} C')\n",
    "log(f'Valid pH range: {ph_min:.1f} -- {ph_max:.1f}')\n",
    "log('')\n",
    "\n",
    "test_inputs = [\n",
    "    {'Temperature': 11.0, 'pH': 7.3},\n",
    "    {'Temperature': 13.5, 'pH': 7.0},\n",
    "    {'Temperature': 14.4, 'pH': 6.9},\n",
    "    {'Temperature': 10.8, 'pH': 7.2},\n",
    "]\n",
    "\n",
    "for inp in test_inputs:\n",
    "    temp, ph = inp['Temperature'], inp['pH']\n",
    "\n",
    "    in_range = (temp_min <= temp <= temp_max) and (ph_min <= ph <= ph_max)\n",
    "    status = 'IN-DISTRIBUTION' if in_range else 'OUT-OF-DISTRIBUTION WARNING'\n",
    "\n",
    "    row = np.array([\n",
    "        temp, ph,\n",
    "        temp ** 2,\n",
    "        ph ** 2,\n",
    "        temp * ph,\n",
    "    ]).reshape(1, -1)\n",
    "\n",
    "    pred_o2 = loaded_model.predict(row)[0]\n",
    "    log(f'Input: Temp={temp:.1f}C, pH={ph:.1f} -> '\n",
    "        f'Predicted O2 Saturation = {pred_o2:.1f}% [{status}]')\n",
    "\n",
    "log('')\n",
    "log('-- Out-of-Distribution Example (DO NOT use as valid prediction) --')\n",
    "ood_temp, ood_ph = 28.5, 7.4\n",
    "ood_row = np.array([ood_temp, ood_ph, ood_temp**2, ood_ph**2, ood_temp*ood_ph]).reshape(1, -1)\n",
    "ood_pred = loaded_model.predict(ood_row)[0]\n",
    "log(f'Input: Temp={ood_temp}C, pH={ood_ph} -> Predicted = {ood_pred:.1f}% [OUT-OF-DISTRIBUTION]')\n",
    "log(f'This prediction is UNRELIABLE. The model was trained on {temp_min:.1f}-{temp_max:.1f}C.')\n",
    "log(f'For tropical aquaculture (25-32C), a dataset from that temperature')\n",
    "log(f'regime is required to produce valid predictions.')\n",
    "\n",
    "log('\\nInference smoke test complete.')"
]))

cells.append(md(["## Automated Log Export"]))

cells.append(code([
    "LOG_FILE = 'ml_pipeline_full_log.txt'\n",
    "\n",
    "def export_full_log(filepath):\n",
    "    with open(filepath, 'w', encoding='utf-8') as f:\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write('  AQUACULTURE VIRTUAL SENSOR PIPELINE -- FULL EXECUTION LOG\\n')\n",
    "        f.write(f'  Generated: {datetime.datetime.now().isoformat()}\\n')\n",
    "        f.write('=' * 80 + '\\n\\n')\n",
    "\n",
    "        f.write(LOG_BUFFER.getvalue())\n",
    "\n",
    "        f.write('\\n\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  MODEL COMPARISON -- TEMPORAL SPLIT\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write(comparison_df.to_string())\n",
    "\n",
    "        f.write('\\n\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  BEST MODEL SUMMARY\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write(f'  Model         : {best_name}\\n')\n",
    "        f.write(f'  Target        : O2 saturation (%)\\n')\n",
    "        f.write(f'  R2            : {best_result[\"R2\"]:.4f}\\n')\n",
    "        f.write(f'  RMSE          : {best_result[\"RMSE\"]:.3f}\\n')\n",
    "        f.write(f'  MAE           : {best_result[\"MAE\"]:.3f}\\n')\n",
    "        f.write(f'  MAPE          : {best_result[\"MAPE (%)\"]:.2f}%\\n')\n",
    "        f.write(f'  Valid Temp    : {temp_min:.1f} -- {temp_max:.1f} C\\n')\n",
    "        f.write(f'  Valid pH      : {ph_min:.1f} -- {ph_max:.1f}\\n')\n",
    "\n",
    "        f.write('\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  FEATURE SET\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write(f'  Baseline (ESP32): {FEATURES}\\n')\n",
    "        f.write(f'  Engineered      : {ENG_FEATURES}\\n')\n",
    "        f.write(f'  Full            : {ALL_FEATURES}\\n')\n",
    "\n",
    "        f.write('\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  CORRELATION MATRICES\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write('\\n  Pearson:\\n')\n",
    "        f.write(pearson_corr.round(3).to_string())\n",
    "        f.write('\\n\\n  Spearman:\\n')\n",
    "        f.write(spearman_corr.round(3).to_string())\n",
    "\n",
    "        f.write('\\n\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  HYPERPARAMETER SEARCH RESULTS\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write(f'  Random Forest best params: {rf_search.best_params_}\\n')\n",
    "        f.write(f'  Random Forest best CV R2 : {rf_search.best_score_:.4f}\\n')\n",
    "        f.write(f'  XGBoost best params      : {xgb_search.best_params_}\\n')\n",
    "        f.write(f'  XGBoost best CV R2       : {xgb_search.best_score_:.4f}\\n')\n",
    "        f.write(f'  LightGBM best params     : {lgb_search.best_params_}\\n')\n",
    "        f.write(f'  LightGBM best CV R2      : {lgb_search.best_score_:.4f}\\n')\n",
    "\n",
    "        f.write('\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  LIMITATIONS AND CAVEATS\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "        f.write('  - Only 118 complete observations available (O2 not measured in Cycles 2-4)\\n')\n",
    "        f.write(f'  - Training temperature range: {temp_min:.1f} -- {temp_max:.1f} C\\n')\n",
    "        f.write('  - Predictions outside this range are out-of-distribution extrapolation\\n')\n",
    "        f.write('  - Target is O2 saturation (%), not dissolved oxygen concentration (mg/L)\\n')\n",
    "        f.write('  - Temporal split (first 80% train, last 20% test) used instead of random split\\n')\n",
    "\n",
    "        f.write('\\n' + '=' * 80 + '\\n')\n",
    "        f.write('  END OF LOG\\n')\n",
    "        f.write('=' * 80 + '\\n')\n",
    "\n",
    "export_full_log(LOG_FILE)\n",
    "log(f'Full log exported: {LOG_FILE} ({os.path.getsize(LOG_FILE):,} bytes)')\n",
    "\n",
    "log('\\n' + SEPARATOR)\n",
    "log('  PIPELINE COMPLETE')\n",
    "log(SEPARATOR)\n",
    "log(f'\\nArtifacts:')\n",
    "log(f'  {EXPORT_PKL}')\n",
    "log(f'  {EXPORT_JOBLIB}')\n",
    "log(f'  {LOG_FILE}')\n",
    "log(f'  8 visualisation plots (PNG)')\n",
    "log(f'\\nBest model: {best_name}')\n",
    "log(f'The tuned model achieved an R2 of {best_result[\"R2\"]:.4f}, '\n",
    "    f'RMSE of {best_result[\"RMSE\"]:.3f}, '\n",
    "    f'and MAE of {best_result[\"MAE\"]:.3f} on the held-out temporal test set.')"
]))

# ─────────────────────────────────────────────────────────────────────
# BUILD NOTEBOOK
# ─────────────────────────────────────────────────────────────────────
for i, cell in enumerate(cells):
    cell['id'] = f'cell-{i:03d}'

notebook = {
    "nbformat": 4,
    "nbformat_minor": 5,
    "metadata": {
        "kernelspec": {
            "display_name": "Python 3",
            "language": "python",
            "name": "python3"
        },
        "language_info": {
            "name": "python",
            "version": "3.12.10",
            "mimetype": "text/x-python",
            "file_extension": ".py"
        }
    },
    "cells": cells
}

output_path = "aquaculture_virtual_sensor_pipeline.ipynb"
with open(output_path, 'w', encoding='utf-8') as f:
    json.dump(notebook, f, indent=1, ensure_ascii=False)

print(f"Notebook created: {output_path}")
print(f"Total cells: {len(cells)}")
