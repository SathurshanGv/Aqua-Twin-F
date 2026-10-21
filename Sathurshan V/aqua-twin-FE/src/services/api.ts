/**
 * API service for AquaTwin backend integration
 * Calls Python ML models for scenario predictions
 */

import { API_BASE_URL } from '@env';
import type { PondState, ScenarioAdjustment, ScenarioResult } from '../types';
import { usePondsData } from '../constants/scenarioConfig';

const BASE_URL = API_BASE_URL ?? 'https://aqua-twin-be-production.up.railway.app/api/v1';

// Health endpoint is one level up from /api/v1
const HEALTH_URL = BASE_URL.replace('/api/v1', '/health');

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Run scenario prediction via backend Python ML models
 * Routes to species-specific model based on adjustments.stationId
 */
export async function runScenarioPrediction(
  currentState: PondState,
  adjustments: ScenarioAdjustment,
  durationHours: number
): Promise<ScenarioResult | null> {
  try {
    const response = await fetch(`${BASE_URL}/scenario/predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        current: currentState,
        adjustments,
        durationHours,
        usePondsData,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`Backend prediction failed: ${response.status} ${errorText}`);
      return null;
    }

    const result: ApiResponse<ScenarioResult> = await response.json();

    if (!result.success || !result.data) {
      console.warn('Backend returned unsuccessful prediction:', result.error);
      return null;
    }

    // Tag the result with model source
    return {
      ...result.data,
      source: 'ml-model',
    };
  } catch (err) {
    console.warn('Backend unreachable, will fallback to local simulation:', err);
    return null;
  }
}

/**
 * Health check for backend availability
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`${HEALTH_URL}`, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'ngrok-skip-browser-warning': 'true' },
    });
    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}
