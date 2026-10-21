# aqua-twin-BE — Node + Python dual runtime for ml_models predictors
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python deps first (TF is the big layer — cache it separately)
COPY ml_models/requirements.txt ./ml_models/requirements.txt
RUN pip3 install --break-system-packages --no-cache-dir -r ml_models/requirements.txt

# Install all deps incl. dev (needed for tsc), build, then prune
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# Bake the small ml_models files (predictors, scalers, h5) aside — the
# Railway volume mounts over /app/ml_models, so entrypoint seeds it with
# the baked copies on first boot. Large .joblib files are pushed into the
# volume afterwards via `railway ssh`.
COPY ml_models /app/ml_models_baked

ENV NODE_ENV=production \
    PYTHON_PATH=python3 \
    ML_MODELS_PATH=/app/ml_models

COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh

# Railway injects PORT at runtime — env.PORT is already read by server.ts
CMD ["/app/start.sh"]
