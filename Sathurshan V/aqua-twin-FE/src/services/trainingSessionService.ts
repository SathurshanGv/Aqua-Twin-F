import api from '../api/axiosInstance';
import type { TrainingSession, TrainingStats } from '../types/training';

export async function fetchTrainingSessions(limit = 50): Promise<TrainingSession[]> {
  const { data } = await api.get('/training-sessions/public', { params: { limit } });
  return data.data ?? [];
}

export async function fetchTrainingStats(): Promise<TrainingStats> {
  const { data } = await api.get('/training-sessions/public/stats');
  return data.data;
}

export async function deleteTrainingSession(sessionId: string): Promise<void> {
  await api.delete(`/training-sessions/${sessionId}`);
}
