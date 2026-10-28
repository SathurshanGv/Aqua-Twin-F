import api from '../api/axiosInstance';

export interface FarmReadiness {
  farmId: string;
  score: number;
  metrics: {
    ph: number;
    temperature: number;
    dissolvedOxygen: number;
    ammonia: number;
  };
  riskFactors: {
    phRisk: string;
    oxygenRisk: string;
    ammoniaRisk: string;
    temperatureRisk: string;
    overall: string;
  };
  components?: {
    waterQuality: number;
    sensorHealth: number;
    connectivity: number;
    configuration: number;
    stability: number;
  };
  checklist?: { id: string; label: string; passed: boolean; detail?: string }[];
  speciesKey?: string;
  calculatedAt: string;
}

export async function fetchLatestReadiness(farmId: string): Promise<FarmReadiness | null> {
  const { data } = await api.get(`/farms/${farmId}/readiness/public`);
  return data.data ?? null;
}

export async function calculateReadiness(farmId: string): Promise<FarmReadiness> {
  const { data } = await api.post(`/farms/${farmId}/readiness/calculate/public`);
  return data.data;
}

export async function fetchReadinessHistory(farmId: string, limit = 30): Promise<FarmReadiness[]> {
  const { data } = await api.get(`/farms/${farmId}/readiness/history/public`, {
    params: { limit },
  });
  return data.data ?? [];
}
