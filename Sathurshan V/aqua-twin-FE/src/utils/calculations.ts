import type { RiskLevel, PondState } from '../types';
import { getRiskLevel } from '../constants/thresholds';

export function calculateOverallRisk(state: Partial<PondState>): RiskLevel {
  const params = ['ph', 'temperature', 'dissolvedOxygen', 'ammonia', 'nitrite'] as const;
  let worst: RiskLevel = 'low';
  for (const p of params) {
    const v = state[p as keyof PondState] as number | undefined;
    if (v === undefined) continue;
    const risk = getRiskLevel(p, v);
    if (riskOrder(risk) > riskOrder(worst)) worst = risk;
  }
  return worst;
}

function riskOrder(r: RiskLevel): number {
  switch (r) {
    case 'low': return 0;
    case 'medium': return 1;
    case 'high': return 2;
    case 'critical': return 3;
  }
}

export function trendDirection(values: number[]): 'up' | 'down' | 'stable' {
  if (values.length < 2) return 'stable';
  const first = values[0];
  const last = values[values.length - 1];
  const diff = last - first;
  if (Math.abs(diff) < 0.01 * first) return 'stable';
  return diff > 0 ? 'up' : 'down';
}

export function readinessScore(state: Partial<PondState>): number {
  const params = ['ph', 'temperature', 'dissolvedOxygen', 'ammonia'] as const;
  let total = 0;
  let count = 0;
  for (const p of params) {
    const v = state[p as keyof PondState] as number | undefined;
    if (v === undefined) continue;
    const risk = getRiskLevel(p, v);
    total += riskOrder(risk);
    count++;
  }
  if (count === 0) return 0;
  const avg = total / count;
  return Math.max(0, Math.round(100 - avg * 33));
}
