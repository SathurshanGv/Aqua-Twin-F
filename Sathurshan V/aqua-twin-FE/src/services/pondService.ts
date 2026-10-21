import api from '../api/axiosInstance';
import type { PondState, PondHistoryPoint } from '../types';

export async function fetchPondState(farmId: string, pondId: string): Promise<PondState | null> {
  const { data } = await api.get(`/farms/${farmId}/ponds/${pondId}/public`);
  return data.data ?? null;
}

export async function fetchAllPonds(farmId: string): Promise<PondState[]> {
  const { data } = await api.get(`/farms/${farmId}/ponds/public`);
  return data.data ?? [];
}

export async function fetchPondHistory(
  farmId: string,
  pondId: string,
  limit = 100,
  days?: number
): Promise<PondHistoryPoint[]> {
  const params: Record<string, number> = { limit };
  if (days !== undefined) params.days = days;
  const { data } = await api.get(`/farms/${farmId}/ponds/${pondId}/history/public`, {
    params,
  });
  return data.data ?? [];
}

export async function updatePondState(state: Partial<PondState>): Promise<void> {
  const { farmId, pondId } = state;
  if (!farmId || !pondId) throw new Error('farmId and pondId required');
  await api.post(`/farms/${farmId}/ponds/${pondId}`, state);
}
