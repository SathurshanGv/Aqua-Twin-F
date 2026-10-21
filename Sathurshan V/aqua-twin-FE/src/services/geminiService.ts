import api from '../api/axiosInstance';
import type { PondState, AdvisorResponse } from '../types';

export async function getAdvisorAdvice(farmId: string, pondId: string, query: string): Promise<AdvisorResponse> {
  const { data } = await api.post('/advisor', { farmId, pondId, query });
  return data.data;
}

export async function getAdvisorAdviceWithState(
  pondState: Partial<PondState>,
  query: string,
  options?: {
    speciesKey?: string;
    conversationHistory?: { role: 'user' | 'assistant'; content: string }[];
    scenarioContext?: { adjustments: string; predictedRisk: string; duration: number };
  }
): Promise<AdvisorResponse> {
  const { data } = await api.post('/advisor/state/public', {
    pondState,
    query,
    speciesKey: options?.speciesKey,
    conversationHistory: options?.conversationHistory,
    scenarioContext: options?.scenarioContext,
  });
  return data.data;
}
