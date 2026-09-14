import { env } from '../config/env';
import { PondState, ScenarioResult, AdvisorResponse, FarmReadiness, TrainingSession, TrainingStats, RiskLevel } from '../types';

export function isMockMode(): boolean {
  return env.MOCK_MODE;
}

export function mockPondState(pondId = 'aquavolt-pond-1', farmId = 'aquavolt-farm'): PondState {
  return {
    pondId,
    farmId,
    timestamp: new Date(),
    ph: 7.4,
    temperature: 29.1,
    dissolvedOxygen: 6.8,
    ammonia: 0.08,
    nitrite: 0.02,
    turbidity: 22,
    salinity: 15,
    feedRate: 0,
  };
}

export function mockScenarioResult(scenarioId: string): ScenarioResult {
  return {
    scenarioId,
    baseState: {
      ph: 7.4,
      temperature: 29.1,
      dissolvedOxygen: 6.8,
      ammonia: 0.08,
      turbidity: 22,
    },
    predictedState: {
      ph: 7.42,
      temperature: 29.3,
      dissolvedOxygen: 6.5,
      ammonia: 0.12,
      turbidity: 24,
    },
    riskLevel: 'low',
    confidence: 0.86,
    recommendation:
      '✅ This scenario appears safe for the selected species. Standard monitoring applies.',
    projectedEffects: {
      dissolvedOxygen: {
        direction: 'decrease',
        magnitudePercent: 4,
        rationale: 'Decomposing feed consumes oxygen through bacterial respiration.',
      },
    },
    createdAt: new Date(),
    speciesKey: 'vannamei',
  };
}

export function mockAdvisorResponse(): AdvisorResponse {
  return {
    advice:
      'Water quality is within acceptable ranges. Continue regular monitoring and maintain current aeration. Consider a 5% feed reduction if ammonia trends upward over the next 24 hours.',
    riskLevel: 'low',
    actionItems: [
      'Continue regular monitoring',
      'Log daily measurements',
      'Watch ammonia trend over next 24h',
    ],
    confidence: 0.92,
  };
}

export function mockReadiness(farmId = 'aquavolt-farm'): FarmReadiness {
  return {
    farmId,
    score: 87,
    metrics: {
      ph: 7.4,
      temperature: 29.1,
      dissolvedOxygen: 6.8,
      ammonia: 0.08,
    },
    riskFactors: {
      phRisk: 'low',
      oxygenRisk: 'low',
      ammoniaRisk: 'low',
      temperatureRisk: 'low',
      overall: 'low',
    },
    calculatedAt: new Date(),
  };
}

export function mockTrainingSessions(): TrainingSession[] {
  const now = Date.now();
  return [
    {
      sessionId: 'mock-1',
      userId: 'aquavolt-dev',
      scenarioId: 'mock-scenario-1',
      title: 'Feeding +10% / Aeration +1h',
      score: 92,
      durationMinutes: 1440,
      speciesKey: 'vannamei',
      riskLevel: 'low' as RiskLevel,
      source: 'ml-model',
      completedAt: new Date(now - 3600_000),
    },
    {
      sessionId: 'mock-2',
      userId: 'aquavolt-dev',
      scenarioId: 'mock-scenario-2',
      title: 'Temp +2°C',
      score: 71,
      durationMinutes: 1440,
      speciesKey: 'tilapia',
      riskLevel: 'medium' as RiskLevel,
      source: 'rule-based',
      completedAt: new Date(now - 7200_000),
    },
  ];
}

export function mockTrainingStats(): TrainingStats {
  return {
    totalSessions: 2,
    avgScore: 81.5,
    bestScore: 92,
    totalMinutes: 2880,
  };
}
