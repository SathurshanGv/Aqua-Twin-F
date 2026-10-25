# aqua-twin-BE — Node + Python dual runtime for ml_models predictors
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python deps first (TF is the big layer — cache it separately)
# requirements-ml.txt mirrors ml_models/requirements.txt — ml_models itself is
# excluded from the upload (.railwayignore) because the Railway volume at
# /app/ml_models already carries all predictors + .joblib artifacts.
COPY requirements-ml.txt ./ml_models/requirements.txt
RUN pip3 install --break-system-packages --no-cache-dir -r ml_models/requirements.txt

# Install all deps incl. dev (needed for tsc), build, then prune
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# ml_models is NOT baked into the image — the Railway volume mounted at
# /app/ml_models already contains all predictors + artifacts (uploaded via
# railway ssh). start.sh skips seeding when no baked dir exists.

ENV NODE_ENV=production \
    PYTHON_PATH=python3 \
    ML_MODELS_PATH=/app/ml_models

COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh

# Railway injects PORT at runtime — env.PORT is already read by server.ts
CMD ["/app/start.sh"]
