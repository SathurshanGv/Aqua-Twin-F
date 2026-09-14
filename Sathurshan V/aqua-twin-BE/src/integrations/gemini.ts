import axios from 'axios';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { PondState, RiskLevel } from '../types';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

export interface GeminiContext {
  pondState: PondState;
  riskLevel: RiskLevel;
  history?: string[];
  userQuery: string;
}

export async function callGemini(context: GeminiContext): Promise<string> {
  const systemPrompt = buildSystemPrompt(context);

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: systemPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1024,
    },
  };

  try {
    const response = await axios.post(
      `${GEMINI_API_URL}?key=${env.GEMINI_API_KEY}`,
      payload,
      { headers: { 'Content-Type': 'application/json' } }
    );

    const data = response.data as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }
    return text;
  } catch (err) {
    logger.error('Gemini API call failed', err);
    throw new Error('Failed to get advisor response');
  }
}

function buildSystemPrompt(context: GeminiContext): string {
  const { pondState, riskLevel, history, userQuery } = context;

  const historyText = history && history.length > 0
    ? `Recent history: ${history.join('\n')}`
    : '';

  return `
You are AquaTwin Advisor, an expert aquaculture consultant AI.
Current pond state:
- pH: ${pondState.ph}
- Temperature: ${pondState.temperature}°C
- Dissolved Oxygen: ${pondState.dissolvedOxygen} mg/L
- Ammonia: ${pondState.ammonia} mg/L
- Nitrite: ${pondState.nitrite} mg/L
- Turbidity: ${pondState.turbidity} NTU
Risk level: ${riskLevel}
${historyText}

User question: ${userQuery}

Provide actionable, concise advice in bullet points. Include immediate actions if risk is high or critical.
`;
}
