import { USE_PONDS_DATA } from '@env';
import type { ScenarioAdjustment } from '../types/scenario';

export const usePondsData = (USE_PONDS_DATA ?? 'true') === 'true';

// Pondsdata properties (when toggle is ON) — matches the CSV columns:
// NITRATE(PPM), PH, AMMONIA(mg/l), TEMP, DO, TURBIDITY, MANGANESE(mg/l)
export interface AdjustmentConfig {
  key: keyof ScenarioAdjustment;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
}

export const PONDS_DATA_ADJUSTMENTS: AdjustmentConfig[] = [
  { key: 'phOffset',                label: 'pH',              unit: '',       step: 0.1,  min: -2,   max: 2 },
  { key: 'temperatureOffsetCelsius', label: 'Temperature',   unit: '°C',     step: 1,    min: -5,   max: 10 },
  { key: 'dissolvedOxygenOffset',   label: 'Dissolved O₂',   unit: ' mg/L',  step: 0.5,  min: -3,   max: 5 },
  { key: 'ammoniaOffset',           label: 'Ammonia',         unit: ' mg/L',  step: 0.05, min: -0.5, max: 1 },
  { key: 'turbidityOffsetNTU',      label: 'Turbidity',       unit: ' NTU',   step: 5,    min: -20,  max: 100 },
  { key: 'nitrateOffset',           label: 'Nitrate',         unit: ' PPM',   step: 5,    min: -20,  max: 50 },
  { key: 'manganeseOffset',         label: 'Manganese',      unit: ' mg/L',  step: 0.1,  min: -1,   max: 2 },
];

// ThingSpeak-only property (when toggle is OFF) — only pH from field1
export const THINGSPEAK_ADJUSTMENTS: AdjustmentConfig[] = [
  { key: 'phOffset', label: 'pH', unit: '', step: 0.1, min: -2, max: 2 },
];

// Species with trained models (Pondsdata mode only)
export const PONDS_DATA_STATIONS = ['station1', 'station2', 'station4'];
