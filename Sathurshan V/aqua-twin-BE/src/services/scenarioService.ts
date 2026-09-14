import mongoose from 'mongoose';
import { ScenarioModel } from '../models/Scenario';
import { ScenarioInput, ScenarioResult, ScenarioAdjustment, PondState, RiskLevel } from '../types';
import { runPythonModel } from '../integrations/pythonBridge';
import { runRuleBasedScenario, buildScenarioResult } from '../utils/scenarioRules';
import { createTrainingSession } from './trainingSessionService';
import { logger } from '../utils/logger';

export async function createScenario(input: ScenarioInput): Promise<string> {
  const scenarioId = new mongoose.Types.ObjectId().toString();
  await ScenarioModel.create({
    ...input,
    scenarioId,
    createdAt: new Date(),
  });

  logger.info(`Scenario created: ${scenarioId}`);
  return scenarioId;
}

export async function getScenario(scenarioId: string): Promise<ScenarioInput | null> {
  const doc = await ScenarioModel.findOne({ scenarioId }).lean();
  if (!doc) return null;
  return {
    scenarioId: doc.scenarioId,
    farmId: doc.farmId,
    pondId: doc.pondId,
    adjustments: doc.adjustments as Partial<PondState>,
    durationHours: doc.durationHours,
    notes: doc.notes,
    createdBy: doc.createdBy,
  };
}

export async function runScenarioPrediction(
  currentState: PondState,
  adjustments: ScenarioAdjustment,
  durationHours: number,
  userId?: string
): Promise<ScenarioResult> {
  const scenarioId = new mongoose.Types.ObjectId().toString();
  let result: ScenarioResult;
  let modelSource = 'rule-based';

  // Try Python ML model first
  try {
    // Resolve stationId: from adjustments, or derive from pondId convention
    const stationId =
      adjustments.stationId ??
      (currentState.pondId?.toLowerCase().startsWith('station')
        ? currentState.pondId.toLowerCase()
        : 'station1');

    const bridgeResult = await runPythonModel({
      modelScript: 'scenario_predictor.py',
      data: {
        current: { ...currentState, stationId },
        adjustments,
        durationHours,
      },
    });

    if (bridgeResult.success && bridgeResult.result) {
      const mlResult = bridgeResult.result as {
        predictedState: Partial<PondState>;
        riskLevel: 'low' | 'medium' | 'high' | 'critical';
        confidence: number;
        recommendation: string;
        projectedEffects?: Record<string, unknown>;
        speciesKey?: string;
      };
      const speciesKey = mlResult.speciesKey ?? adjustments.speciesKey ?? 'unknown';
      logger.info(`Scenario prediction via Python ML model [${stationId} / ${speciesKey}]: ${scenarioId}`);
      modelSource = 'ml-model';
      result = {
        scenarioId,
        baseState: currentState,
        predictedState: mlResult.predictedState,
        riskLevel: mlResult.riskLevel,
        confidence: mlResult.confidence,
        recommendation: mlResult.recommendation,
        createdAt: new Date(),
        speciesKey: mlResult.speciesKey ?? speciesKey,
      };
    } else {
      throw new Error('ML model returned no result');
    }
  } catch (err) {
    logger.warn('Python model unavailable, falling back to rule-based engine', err);
    const fallbackStationId = adjustments.stationId ?? 'station1';
    const fallbackSpeciesKey = adjustments.speciesKey ?? 'tilapia';
    logger.info(`Scenario prediction via rule-based engine [${fallbackStationId} / ${fallbackSpeciesKey}]: ${scenarioId}`);
    const prediction = runRuleBasedScenario(currentState, adjustments, durationHours);
    const built = buildScenarioResult(prediction, currentState, scenarioId);
    result = { ...built, speciesKey: fallbackSpeciesKey };
    modelSource = 'rule-based';
  }

  // Auto-create a training session if userId is available
  if (userId) {
    try {
      const riskAdjust: Record<RiskLevel, number> = { low: 10, medium: 0, high: -15, critical: -30 };
      const score = Math.max(0, Math.min(100, Math.round(result.confidence * 100) + (riskAdjust[result.riskLevel] ?? 0)));
      const titleParts: string[] = [];
      if (adjustments.feedingRatePercentChange) titleParts.push(`Feeding ${adjustments.feedingRatePercentChange > 0 ? '+' : ''}${adjustments.feedingRatePercentChange}%`);
      if (adjustments.aerationHoursChange) titleParts.push(`Aeration ${adjustments.aerationHoursChange > 0 ? '+' : ''}${adjustments.aerationHoursChange}h`);
      if (adjustments.stockDensityPercentChange) titleParts.push(`Density ${adjustments.stockDensityPercentChange > 0 ? '+' : ''}${adjustments.stockDensityPercentChange}%`);
      if (adjustments.temperatureOffsetCelsius) titleParts.push(`Temp ${adjustments.temperatureOffsetCelsius > 0 ? '+' : ''}${adjustments.temperatureOffsetCelsius}°C`);
      if (adjustments.turbidityOffsetNTU) titleParts.push(`Turbidity ${adjustments.turbidityOffsetNTU > 0 ? '+' : ''}${adjustments.turbidityOffsetNTU} NTU`);
      const title = titleParts.length > 0 ? titleParts.join(' / ') : 'Scenario Run';

      await createTrainingSession({
        userId,
        scenarioId,
        title,
        score,
        durationMinutes: Math.round(durationHours * 60),
        speciesKey: result.speciesKey ?? adjustments.speciesKey,
        riskLevel: result.riskLevel,
        source: modelSource,
      });
    } catch (err) {
      logger.warn('Failed to auto-create training session', err);
    }
  }

  return result;
}

export async function getScenarioHistory(farmId: string): Promise<ScenarioInput[]> {
  const docs = await ScenarioModel
    .find({ farmId })
    .sort({ createdAt: -1 })
    .lean();

  return docs.map((doc) => ({
    scenarioId: doc.scenarioId,
    farmId: doc.farmId,
    pondId: doc.pondId,
    adjustments: doc.adjustments as Partial<PondState>,
    durationHours: doc.durationHours,
    notes: doc.notes,
    createdBy: doc.createdBy,
  }));
}
