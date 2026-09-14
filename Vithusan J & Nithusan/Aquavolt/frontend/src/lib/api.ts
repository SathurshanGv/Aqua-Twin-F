import { AQUATWIN_BE_URL, FARM_ID, MOCK_MODE } from './apiConfig';
import type {
  PondState,
  ScenarioAdjustment,
  ScenarioResult,
  AdvisorResponse,
  FarmReadiness,
  TrainingSession,
  TrainingStats,
} from './types';
import {
  mockScenarioResult,
  mockAdvisorResponse,
  mockReadiness,
  mockTrainingSessions,
  mockTrainingStats,
} from './mockData';

// Sathurshan V wraps responses in { success, data, message }. Unwrap `data`.
interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

async function unwrap<T>(res: Response): Promise<T> {
  const json = (await res.json()) as ApiEnvelope<T>;
  if (!json.success) {
    throw new Error(json.error || 'API call failed');
  }
  return json.data;
}

export async function runScenario(
  current: Partial<PondState>,
  adjustments: ScenarioAdjustment,
  durationHours = 24,
): Promise<ScenarioResult> {
  if (MOCK_MODE) return mockScenarioResult();
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/scenario/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current, adjustments, durationHours }),
  });
  return unwrap<ScenarioResult>(res);
}

export async function getAdvisor(
  pondState: Partial<PondState>,
  query: string,
): Promise<AdvisorResponse> {
  if (MOCK_MODE) return mockAdvisorResponse();
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/advisor/state/public`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pondState, query }),
  });
  return unwrap<AdvisorResponse>(res);
}

export async function getReadiness(farmId = FARM_ID): Promise<FarmReadiness> {
  if (MOCK_MODE) return mockReadiness(farmId);
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/farms/${farmId}/readiness/public`);
  return unwrap<FarmReadiness>(res);
}

export async function calculateReadiness(farmId = FARM_ID): Promise<FarmReadiness> {
  if (MOCK_MODE) return mockReadiness(farmId);
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/farms/${farmId}/readiness/calculate/public`, {
    method: 'POST',
  });
  return unwrap<FarmReadiness>(res);
}

export async function getTrainingSessions(userId = 'aquavolt-dev'): Promise<TrainingSession[]> {
  if (MOCK_MODE) return mockTrainingSessions();
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/training-sessions/public?userId=${userId}`);
  return unwrap<TrainingSession[]>(res);
}

export async function getTrainingStats(userId = 'aquavolt-dev'): Promise<TrainingStats> {
  if (MOCK_MODE) return mockTrainingStats();
  const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/training-sessions/public/stats?userId=${userId}`);
  return unwrap<TrainingStats>(res);
}
