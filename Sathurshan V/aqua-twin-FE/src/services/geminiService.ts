import api from '../api/axiosInstance';
import type { PondState, AdvisorResponse } from '../types';

export async function getAdvisorAdvice(farmId: string, pondId: string, query: string): Promise<AdvisorResponse> {
  const { data } = await api.post('/advisor', { farmId, pondId, query });
  return data.data;
}

export async function getAdvisorAdviceWithState(
  pondState: Partial<PondState>,
  query: string
): Promise<AdvisorResponse> {
  const { data } = await api.post('/advisor/state/public', { pondState, query });
  return data.data;
}
