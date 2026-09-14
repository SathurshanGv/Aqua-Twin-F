import type {
  ScenarioResult,
  AdvisorResponse,
  FarmReadiness,
  TrainingSession,
  TrainingStats,
} from './types';

// Canned data matching Sathurshan V's mockMode.ts. Lets the frontend render
// all panels with NEXT_PUBLIC_MOCK_MODE=true and zero backends running.

export function mockScenarioResult(): ScenarioResult {
  return {
    scenarioId: 'mock-scenario',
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
    createdAt: new Date().toISOString(),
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

export function mockReadiness(farmId: string): FarmReadiness {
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
    calculatedAt: new Date().toISOString(),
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
      riskLevel: 'low',
      source: 'ml-model',
      completedAt: new Date(now - 3600_000).toISOString(),
    },
    {
      sessionId: 'mock-2',
      userId: 'aquavolt-dev',
      scenarioId: 'mock-scenario-2',
      title: 'Temp +2°C',
      score: 71,
      durationMinutes: 1440,
      speciesKey: 'tilapia',
      riskLevel: 'medium',
      source: 'rule-based',
      completedAt: new Date(now - 7200_000).toISOString(),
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
