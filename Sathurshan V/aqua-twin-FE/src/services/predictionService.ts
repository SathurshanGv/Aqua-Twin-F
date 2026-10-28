import api from '../api/axiosInstance';
import type { PondState } from '../types';

export interface WaterQualityPrediction {
  predictions: {
    ph?: number;
    dissolvedOxygen?: number;
    ammonia?: number;
    temperature?: number;
    turbidity?: number;
    nitrite?: number;
  };
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  anomalies: { param?: string; message?: string }[];
  confidence: number;
}

export interface FishBehaviorPrediction {
  feedingResponse: 'excellent' | 'good' | 'reduced' | 'suppressed';
  feedConversionRatio: number;
  stressIndex: number; // 0-1
  behaviorAlerts: { type?: string; message?: string; severity?: string }[];
  recommendations: string[];
  optimalFeedingWindow?: { start: string; end: string; note?: string };
  confidence: number;
}

// Both routes are public — predictionRoutes mounts without authMiddleware.
export async function predictWaterQuality(
  pondState: Partial<PondState>
): Promise<WaterQualityPrediction> {
  const { data } = await api.post('/predict/water-quality', { pondState, features: [] });
  return data.data;
}

export async function predictFishBehavior(
  pondState: Partial<PondState>,
  feedSchedule?: { dailyRationGrams?: number; feedingTimesPerDay?: number; feedType?: string }
): Promise<FishBehaviorPrediction> {
  const { data } = await api.post('/predict/fish-behavior', { pondState, feedSchedule: feedSchedule ?? {} });
  return data.data;
}
