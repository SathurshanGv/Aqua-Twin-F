import type { RiskLevel } from './scenario';

export interface TrainingSession {
  sessionId: string;
  userId: string;
  scenarioId: string;
  title?: string;
  score: number;
  durationMinutes: number;
  speciesKey?: string;
  riskLevel?: RiskLevel;
  source?: string;
  completedAt: string;
}

export interface TrainingStats {
  totalSessions: number;
  avgScore: number;
  bestScore: number;
  totalMinutes: number;
}
