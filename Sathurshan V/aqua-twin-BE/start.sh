#!/bin/sh
# Seed the volume-mounted ml_models dir with baked-in files, then start.
mkdir -p "${ML_MODELS_PATH:-/app/ml_models}"
cp -rn /app/ml_models_baked/. "${ML_MODELS_PATH:-/app/ml_models}/" 2>/dev/null || true
exec node dist/server.js
