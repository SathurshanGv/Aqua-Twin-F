import api from '../api/axiosInstance';
import type { ScenarioInput, ScenarioResult, SavedScenario } from '../types';

export async function createScenario(input: ScenarioInput): Promise<string> {
  const { data } = await api.post('/scenarios', input);
  return data.data.scenarioId;
}

export async function getScenario(scenarioId: string): Promise<SavedScenario | null> {
  const { data } = await api.get(`/scenarios/${scenarioId}`);
  return data.data ?? null;
}

export async function runScenarioPrediction(
  farmId: string,
  pondId: string,
  adjustments: Partial<ScenarioInput['adjustments']>,
  durationHours: number
): Promise<ScenarioResult> {
  const { data } = await api.post('/scenarios/run', {
    farmId,
    pondId,
    adjustments,
    durationHours,
  });
  return data.data;
}

export async function getScenarioHistory(farmId: string): Promise<SavedScenario[]> {
  try {
    const { data } = await api.get(`/farms/${farmId}/scenarios`);
    return data.data ?? [];
  } catch {
    // Authed route — returns 401 when auth is bypassed. Return empty so the
    // Scenario screen renders its "no scenarios yet" empty state gracefully.
    return [];
  }
}
