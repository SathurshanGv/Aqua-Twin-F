import { runPythonModel, PythonBridgeOutput } from '../integrations/pythonBridge';
import { logger } from '../utils/logger';

export async function predictWaterQuality(data: {
  pondState: Record<string, unknown>;
  features: string[];
}): Promise<PythonBridgeOutput> {
  logger.info('Running water quality prediction model');
  return runPythonModel({
    modelScript: 'water_quality_predictor.py',
    data,
  });
}

export async function predictFishBehavior(data: {
  pondState: Record<string, unknown>;
  feedSchedule: unknown;
}): Promise<PythonBridgeOutput> {
  logger.info('Running fish behavior prediction model');
  return runPythonModel({
    modelScript: 'fish_behavior_predictor.py',
    data,
  });
}

export async function predictScenario(data: {
  currentState: Record<string, unknown>;
  adjustments: Record<string, unknown>;
  durationHours: number;
}): Promise<PythonBridgeOutput> {
  logger.info('Running scenario prediction model');
  return runPythonModel({
    modelScript: 'scenario_predictor.py',
    data,
  });
}
