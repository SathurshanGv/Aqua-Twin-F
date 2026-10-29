# Gate 10 — ML Realism Check: Explained
### `gate10_realism.png` companion — English + தமிழ்

---

# 🇬🇧 ENGLISH

## The one-line answer

> *"Gates 1–9 are rules — they catch faults we can name and write an `if`
> statement for. Gate 10 is a machine-learning gate: a per-species Random
> Forest trained on real pond data plus artificially generated fault patterns.
> It answers a question the rules can't: **'does this reading *behave* like a
> real pond reading?'** — and it fails open, so a missing model can never
> block the pipeline."*

## Why this gate exists

Rules are exact but blind. A rule can say "reject pH outside 0–14" or "reject
a reading older than 2 minutes" — but what about a reading that is *inside*
every legal range yet is subtly wrong? A sensor slowly drifting. A probe
reporting crab-pond values on a murrel pond. Jitter that looks legal but
isn't physical. **We can't write `if` statements for faults we haven't named —
so we let a model learn what "real" looks like, and flag everything that
doesn't.**

That is the entire purpose of Gate 10.

## Walking the diagram — top to bottom

### 1. What enters the gate

Two things, per reading:

| Input | Where it comes from | Why it's needed |
|-------|--------------------|-----------------|
| **Accepted reading** | the reading that just survived rule gates 1–9 | Gate 10 only scores readings the rules already passed — it's a second opinion, not a replacement |
| **Baseline** | `getBaseline()` — the previous accepted reading | the model needs the *previous* pH/temp to compute how much values moved |

**The skip rule:** if there is no baseline (very first reading), the gate is
skipped entirely — because `d=0` would look exactly like a "stuck sensor"
pattern and would produce a false rejection.

### 2. The feature vector — 5 numbers

From the two readings we build `[ph, temp, hour, d_ph, d_temp]`:

- `pH`, `temp` — the raw values
- `hour` — hour of day (0–23), because pond chemistry follows a daily cycle;
  a pH pattern normal at 2 PM can be suspicious at 3 AM
- `d_pH = |pH − prev_pH|` — how much pH jumped since last reading
- `d_temp = |temp − prev_temp|` — how much temperature jumped

**This is the clever part:** the two *delta* features are computed, not
measured — and they carry **61% of the model's decision weight**
(`d_temp` 0.33 + `d_ph` 0.28). The model isn't really judging levels; it's
judging **dynamics** — whether the way the numbers are *moving* is how real
pond water actually moves.

### 3. Species → station router

`speciesKey` picks which trained model answers:

| speciesKey | Model file | Learnt band |
|-----------|-----------|-------------|
| `murrel` | `realism_station1.joblib` | *Channa striata* pond |
| `catla` | `realism_station2.joblib` | *Catla catla* pond |
| `mudcrab` / `scylla` | `realism_station4.joblib` | *Scylla* spp. pond |
| anything else | `realism_station3.joblib` | multi-species default |

Why per-species models instead of one global model? **Because "plausible"
is species-specific.** A pH-temperature band that is healthy for a murrel
pond can be abnormal for a mud crab pond — a single shared model would
call good readings bad (or worse, bad readings good) on every station except
the one it was tuned for.

### 4. The Random Forest vote

Each `realism_stationN.joblib` is a **RandomForestClassifier — 200 decision
trees**. Each tree independently votes "realistic" or "unrealistic" on the
5-feature vector; `predict_proba` returns the fraction voting realistic →
`realism_score ∈ [0.00, 1.00]`.

Held-out accuracy (20% test split): **95.4 / 95.6 / 97.4 / 98.4 %** for
stations 1–4 — the mud crab model is the most accurate because its real
crustacean data had the tightest pattern.

### 5. Score zones → three verdicts

| Score | Verdict | What happens |
|-------|---------|--------------|
| `< 0.20` | **REJECT — ml_unrealistic** | reading dropped · `sensor_rejected` emitted · sensor-health FSM counts it toward degradation |
| `0.20–0.44` | **FLAG — low_confidence** | reading **kept** but tagged degraded — shown in the UI with a warning, never hidden |
| `≥ 0.45` | **ACCEPT** | flows to `predict.py` → virtual DO attached → synced to Aqua Twin |

*Flagged ≠ rejected* is deliberate: a borderline reading is more likely
honest-but-unusual than fraudulent, so it stays visible with a quality tag
instead of disappearing.

### 6. What it validates — the 6 fault shapes

The model was trained to catch the faults rules miss, by showing it
generated negatives in this mix:

| Shape | Share | What it looks like |
|-------|------:|-------------------|
| **Out-of-range** | 25% | inside [0,14]/range gates but implausible *for that station* |
| **Spike** | 20% | huge jump vs baseline — a sensor jolt, not chemistry |
| **Stuck** | 12% | identical repeats — frozen sensor readings |
| **Divergence** | 15% | pH & temp moving together in ways real ponds don't |
| **Species-mismatch** | 13% | perfectly valid pond data — for the *wrong* species band |
| **Noise** | 15% | jitter passing range checks but not physically real |

Negatives were generated at 100% of positives per station — a balanced
50/50 classifier, so it can't win by always guessing "real".

### 7. Trained on

**Positives:** real pond rows (PondData Guntur, ~92k rows) + generated
diurnal walks — st1 34,228 · st2 35,923 · st3 46,140 · st4 21,905 (mud crab:
6,705 *real* crustacean rows + live-band augmentation).
**Negatives:** the six fault shapes above. 80/20 split → the accuracies shown.

### 8. Fail-open by design — the most important panel

**Every** failure path emits `{"realism_score": null}` → gate **skipped**:

- joblib/sklearn missing → null
- model file absent (volume not mounted) → null
- spawn error / bad arguments → null
- no baseline → null
- 3 s timeout (`REALISM_TIMEOUT_MS`) → process killed → null

**Why?** A data-quality gate that can drop data must be more reliable than
the data itself. If the ML environment breaks, we prefer passing an
*unscored* reading to dropping a *good* one — **the ML augments the rules;
it never gates alone.**

### 9. Tunable via environment

`REALISM_ENABLED` · `REALISM_REJECT_SCORE=0.20` · `REALISM_FLAG_SCORE=0.45` ·
`REALISM_TIMEOUT_MS=3000` · `POND_SPECIES_KEY` — thresholds live in
`realism_meta.json`, settable per deployment without retraining.

### 10. Live production proof

- realistic murrel (pH 8.0, 29 °C) → **0.96 accept**
- mud crab edge-of-band (pH 8.0 stable) → **0.38 flag**
- absurd input (pH 14.5, 95 °C) → **0.00 reject**
- `POST /api/realism-check` → `{realism_score, verdict}`

---

# 🇮🇳 தமிழ் விளக்கம்

## ஒரே வரியில் பதில்

> *"Gate 1–9 எல்லாம் rules — நம்மால் பெயர் சொல்லி `if` condition எழுத
> முடிந்த faults-ஐ மட்டும் பிடிக்கும். Gate 10 ஒரு machine-learning gate:
> ஒவ்வொரு species-க்கும் தனியாக train செய்யப்பட்ட Random Forest — உண்மையான
> pond data + artificial-ஆக உருவாக்கிய fault patterns-ல் பயிற்சி பெற்றது.
> Rules-ஆல் கேட்க முடியாத கேள்வியை இது கேட்கும்: **'இந்த reading உண்மையான
> pond reading போல *நடக்கிறதா*?'** — மேலும் fail-open design: model
> file இல்லாவிட்டாலும் pipeline ஒருபோதும் நிற்காது."*

## இந்த gate ஏன் தேவை?

Rules துல்லியமானவை, ஆனால் கண்ணுக்கு தெரியாததைப் பிடிக்க முடியாது. "pH 0–14
வரம்புக்கு வெளியே இருந்தால் reject" என்று rule எழுதலாம் — ஆனால் எல்லா
legal range-க்குள்ளும் இருந்தும் மெதுவாக தவறாகும் reading-ஐ எப்படி பிடிப்பது?
Sensor drift. ஒரு murrel pond-ல் crab pond மதிப்புகள் சொல்லும் probe.
Legal போல தெரியும் ஆனால் physical-ஆக இல்லாத jitter. **பெயரிடாத faults-க்கு
`if` statement எழுத முடியாது — அதனால் 'real' எப்படி இருக்கிறது என்பதை
model கற்றுக்கொள்கிறது, பொருந்தாததை flag செய்கிறது.** இதுவே Gate 10-இன்
முழு நோக்கம்.

## Diagram — மேலிருந்து கீழாக

### 1. Gate-க்குள் என்ன வருகிறது

ஒவ்வொரு reading-க்கும் இரண்டு inputs:

| Input | எங்கிருந்து | ஏன் |
|-------|-----------|-----|
| **Accepted reading** | rules gates 1–9-ஐ தாண்டி வந்த reading | rules pass ஆன reading-ஐ மட்டுமே score செய்யும் — இது இரண்டாவது அபிப்ராயம், மாற்று அல்ல |
| **Baseline** | `getBaseline()` — முந்தைய accepted reading | மதிப்புகள் எவ்வளவு அசைந்தன என்பதைக் கணக்கிட முந்தைய pH/temp வேண்டும் |

**Skip rule:** baseline இல்லையென்றால் (முதல் reading) gate skip — ஏனெனில்
`d=0` என்பது "stuck sensor" pattern போலத் தெரிந்து தவறான reject-ஐத் தரும்.

### 2. Feature vector — 5 எண்கள்

இரண்டு readings-லிருந்து `[ph, temp, hour, d_ph, d_temp]` உருவாக்கப்படுகிறது:

- `pH`, `temp` — நேரடி மதிப்புகள்
- `hour` — நாளின் மணி (0–23); pond chemistry daily cycle-ஐப் பின்பற்றும் —
  மதியம் 2 மணிக்கு சாதாரணமான pH நடுக்காலுக்கு சந்தேகமாகலாம்
- `d_pH = |pH − prev_pH|` — pH எவ்வளவு குதித்தது
- `d_temp = |temp − prev_temp|` — வெப்பநிலை எவ்வளவு குதித்தது

**முக்கியமான விஷயம்:** இந்த இரண்டு *delta* features-ஐ நாம் அளவிடவில்லை,
கணக்கிட்டோம் — அவை மட்டும் **decision-ல் 61% செல்வாக்கு** (`d_temp` 0.33 +
`d_ph` 0.28). Model levels-ஐ அல்ல, **dynamics-ஐ** மதிப்பிடுகிறது — எண்கள்
உண்மையான pond நீர் அசைவது போல *அசைகிறதா* என்பதையே பார்க்கிறது.

### 3. Species → station router

`speciesKey` எந்த model பதில் சொல்ல வேண்டும் என்பதைத் தேர்வு செய்கிறது:

| speciesKey | Model | Pond |
|-----------|-------|------|
| `murrel` | `realism_station1.joblib` | *Channa striata* |
| `catla` | `realism_station2.joblib` | *Catla catla* |
| `mudcrab` / `scylla` | `realism_station4.joblib` | *Scylla* spp. |
| மற்றவை | `realism_station3.joblib` | default multi-species |

**ஏன் species-க்கு தனி model?** "Plausible" என்பது species-specific. Murrel
pond-க்கு ஆரோக்கியமான pH-temp band, mud crab pond-க்கு அசாதாரணமாக இருக்கலாம் —
ஒரே model என்றால் நல்ல readings-ஐ கெட்டதாகவும், கெட்ட readings-ஐ நல்லதாகவும்
சொல்லும்.

### 4. Random Forest vote

ஒவ்வொரு model-ம் **RandomForestClassifier — 200 decision trees**. ஒவ்வொரு
tree-ம் தனியாக "realistic" என்றா, "unrealistic" என்றா என வாக்களிக்கும்;
`predict_proba` realistic-க்கு வாக்களித்த பங்கைத் தரும் → `realism_score
∈ [0.00, 1.00]`.

Held-out accuracy (20% test): **station1–4: 95.4 / 95.6 / 97.4 / 98.4%** —
mud crab model மிகத் துல்லியம், ஏனெனில் அதன் உண்மை crustacean data-வின்
pattern மிகக் குறுகியது.

### 5. Score zones → மூன்று தீர்ப்புகள்

| Score | Verdict | என்ன நடக்கிறது |
|-------|---------|----------------|
| `< 0.20` | **REJECT — ml_unrealistic** | reading கைவிடப்படும் · `sensor_rejected` emit · health FSM count செய்யும் |
| `0.20–0.44` | **FLAG — low_confidence** | reading **வைக்கப்படும்** ஆனால் degraded tag — UI-ல் warning-உடன் காட்டும், மறைக்காது |
| `≥ 0.45` | **ACCEPT** | `predict.py`-க்கு → virtual DO attach → Aqua Twin-க்கு sync |

*Flagged ≠ rejected* வேண்டுமென்றே — borderline reading பெரும்பாலும்
உண்மையான-but-அசாதாரணம், மோசடி அல்ல — அதனால் மறைக்காமல் quality tag-உடன்
வைக்கிறோம்.

### 6. என்ன validate செய்கிறது — 6 fault shapes

Rules-ஆல் பிடிக்க முடியாத faults-ஐப் பிடிக்க, இந்த mix-ல் generated
negatives காட்டி train செய்தோம்:

| Shape | % | எப்படி இருக்கும் |
|-------|--:|-----------------|
| **Out-of-range** | 25% | range gates-க்குள் இருந்தும் *அந்த station*-க்கு implausible |
| **Spike** | 20% | baseline-உடன் ஒப்பிட பெரிய குதிப்பு — sensor jolt, chemistry அல்ல |
| **Stuck** | 12% | ஒரே மதிப்புகள் திரும்ப திரும்ப — உறைந்த sensor |
| **Divergence** | 15% | pH-ம் temp-ம் உண்மை ponds-ல் சேராத முறையில் நகர்வது |
| **Species-mismatch** | 13% | சரியான pond data — ஆனால் *தவறான* species band-க்கு |
| **Noise** | 15% | range check தாண்டும் ஆனால் physical-ஆக இல்லாத jitter |

ஒவ்வொரு station-க்கும் negatives = positives-இன் 100% — சமநிலையான 50/50
classifier, எப்போதும் "real" என்று யூகித்து வெல்ல முடியாது.

### 7. எதில் train செய்தது

**Positives:** உண்மை pond rows (PondData Guntur ~92k) + generated diurnal
walks — st1 34,228 · st2 35,923 · st3 46,140 · st4 21,905 (mud crab: 6,705
*உண்மை* crustacean rows + live-band augmentation).
**Negatives:** மேலே உள்ள 6 fault shapes. 80/20 split → காட்டப்பட்ட accuracies.

### 8. Fail-open design — மிக முக்கியமான பகுதி

**ஒவ்வொரு** failure path-ம் `{"realism_score": null}` emit செய்கிறது →
gate **skip**:

- joblib/sklearn இல்லை → null
- model file இல்லை (volume mount ஆகவில்லை) → null
- spawn error / தவறான args → null
- baseline இல்லை → null
- 3 வினாடி timeout → process kill → null

**ஏன்?** Data-ஐ கைவிடும் gate, data-வை விட நம்பகமாக இருக்க வேண்டும். ML
environment உடைந்தால், நல்ல reading-ஐ கைவிடுவதை விட *score இல்லாத* reading-ஐ
கடந்து விடுவது நல்லது — **ML rules-ஐ வலுப்படுத்துகிறது; ஒருபோதும் தனியாக
gate ஆகாது.**

### 9. Environment-ல் மாற்றக்கூடியவை

`REALISM_ENABLED` · `REALISM_REJECT_SCORE=0.20` · `REALISM_FLAG_SCORE=0.45` ·
`REALISM_TIMEOUT_MS=3000` · `POND_SPECIES_KEY` — thresholds
`realism_meta.json`-ல்; மீண்டும் train செய்யாமலே deployment-க்கு ஏற்ப
மாற்றலாம்.

### 10. Production-ல் நிரூபணம்

- சாதாரண murrel (pH 8.0, 29 °C) → **0.96 accept**
- mud crab edge band (pH 8.0 stable) → **0.38 flag**
- அசாத்திய input (pH 14.5, 95 °C) → **0.00 reject**
- `POST /api/realism-check` → `{realism_score, verdict}`

---

*Source files: `Aquavolt/backend/realism_checker.py` · `server.js` (Gate 10 block) ·
`models/realism/realism_meta.json` · `realism_training_log.txt`*
