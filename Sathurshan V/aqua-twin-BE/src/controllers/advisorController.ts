import { Request, Response } from 'express';
import { getAdvisorResponse, getAdvisorResponseWithState, getScenarioPlanResponse } from '../services/geminiService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { PondState, AdvisorResponse, RiskLevel } from '../types';
import { isMockMode } from '../utils/mockMode';
import { calculateRisk, overallRiskLevel } from '../utils/calculations';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export const getAdvice = asyncHandler(async (req: Request, res: Response) => {
  const { farmId, pondId, query } = req.body;

  if (!farmId || !pondId || !query) {
    error(res, 'farmId, pondId, and query are required', 400);
    return;
  }

  const response = await getAdvisorResponse(farmId, pondId, query);
  success(res, response);
});

export const getAdviceWithState = asyncHandler(async (req: Request, res: Response) => {
  const { pondState, query, speciesKey, conversationHistory, scenarioContext } = req.body;

  if (!pondState || !query) {
    error(res, 'pondState and query are required', 400);
    return;
  }

  if (isMockMode()) {
    // If a real Gemini API key is configured, use it even in mock mode.
    // Mock advice is the fallback only when the key is missing or Gemini fails.
    const hasRealGeminiKey = !!env.GEMINI_API_KEY
      && env.GEMINI_API_KEY !== 'your-gemini-api-key'
      && env.GEMINI_API_KEY !== 'your_gemini_api_key';

    if (hasRealGeminiKey) {
      try {
        const state: PondState = {
          ...pondState,
          timestamp: new Date(pondState.timestamp || Date.now()),
        };
        const response = await getAdvisorResponseWithState(state, query, {
          speciesKey,
          conversationHistory,
          scenarioContext,
        });
        success(res, response);
        return;
      } catch (err) {
        logger.warn('Gemini call failed in mock mode, falling back to mock advice', err);
      }
    }

    // Mock fallback (no API key or Gemini failed)
    const state: PondState = {
      ...pondState,
      timestamp: new Date(pondState.timestamp || Date.now()),
    };
    const risk = calculateRisk(state);
    const riskLevel = overallRiskLevel(risk);
    const species = speciesKey ?? 'tilapia';
    const advice = `[Mock mode] For ${species}: pH ${state.ph}, DO ${state.dissolvedOxygen} mg/L, temp ${state.temperature}°C. Risk: ${riskLevel}. In response to "${query}": monitor parameters regularly and adjust feeding/aeration as needed.`;
    const mockResponse: AdvisorResponse = {
      advice,
      riskLevel,
      actionItems: getMockActions(riskLevel),
      confidence: 0.7,
    };
    success(res, mockResponse);
    return;
  }

  const state: PondState = {
    ...pondState,
    timestamp: new Date(pondState.timestamp || Date.now()),
  };

  const response = await getAdvisorResponseWithState(state, query, {
    speciesKey,
    conversationHistory,
    scenarioContext,
  });
  success(res, response);
});

export const getScenarioPlan = asyncHandler(async (req: Request, res: Response) => {
  const { pondState, scenarioResult, adjustments, durationHours, speciesKey } = req.body;

  if (!pondState || !scenarioResult || !adjustments || !durationHours) {
    error(res, 'pondState, scenarioResult, adjustments, and durationHours are required', 400);
    return;
  }

  const state: PondState = {
    ...pondState,
    timestamp: new Date(pondState.timestamp || Date.now()),
  };

  const hasRealGeminiKey = !!env.GEMINI_API_KEY
    && env.GEMINI_API_KEY !== 'your-gemini-api-key'
    && env.GEMINI_API_KEY !== 'your_gemini_api_key';

  if (hasRealGeminiKey) {
    try {
      const response = await getScenarioPlanResponse({
        pondState: state,
        scenarioResult,
        adjustments,
        durationHours,
        speciesKey,
      });
      success(res, response);
      return;
    } catch (err) {
      logger.warn('Gemini scenario-plan call failed, using fallback plan', err);
    }
  }

  // Fallback plan — no API key or Gemini unreachable
  const riskLevel = (scenarioResult.riskLevel as RiskLevel) ?? 'medium';
  const fallback: AdvisorResponse = {
    advice: `[Offline plan] Scenario "${adjustments}" over ${durationHours}h predicts ${riskLevel} risk.\n` +
      `- Monitor pH, temperature and DO every 2-4 hours during the window.\n` +
      `- Keep aeration running if DO trend declines.\n` +
      `- Re-run the scenario after applying the change and compare.\n` +
      `- Consult the AI advisor for a detailed plan when connected.`,
    riskLevel,
    actionItems: getMockActions(riskLevel),
    confidence: 0.6,
  };
  success(res, fallback);
});

function getMockActions(riskLevel: RiskLevel): string[] {
  const actions: Record<RiskLevel, string[]> = {
    low: ['Continue regular monitoring', 'Log daily measurements'],
    medium: ['Increase monitoring frequency', 'Check aeration systems', 'Review feeding schedule'],
    high: ['Immediate water quality check required', 'Activate backup aeration', 'Consider partial water change'],
    critical: ['EMERGENCY: Immediate water change', 'Maximize aeration', 'Contact aquaculture specialist'],
  };
  return actions[riskLevel] || actions.medium;
}
