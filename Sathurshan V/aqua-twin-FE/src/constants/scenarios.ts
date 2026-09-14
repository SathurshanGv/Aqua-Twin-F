import type { ScenarioAdjustment } from '../types';

export interface PresetScenario {
  id: string;
  name: string;
  description: string;
  icon: string;
  adjustments: ScenarioAdjustment;
  durationHours: number;
}

export const PresetScenarios: PresetScenario[] = [
  {
    id: 'overfeeding',
    name: 'Overfeeding',
    description: 'Feeding rate increases by 50%. Raises ammonia and turbidity.',
    icon: 'utensils',
    adjustments: { feedingRatePercentChange: 50 },
    durationHours: 6,
  },
  {
    id: 'aeration-failure',
    name: 'Aerator Off',
    description: 'Aeration stops for 4 hours. Dissolved oxygen crashes.',
    icon: 'wind',
    adjustments: { aerationHoursChange: -4 },
    durationHours: 4,
  },
  {
    id: 'high-stocking',
    name: 'High Density',
    description: 'Fish stock density doubles. Oxygen and ammonia stressed.',
    icon: 'users',
    adjustments: { stockDensityPercentChange: 100 },
    durationHours: 12,
  },
  {
    id: 'heat-wave',
    name: 'Heat Wave',
    description: 'Temperature rises 5°C above normal. Metabolism spikes.',
    icon: 'sun',
    adjustments: { temperatureOffsetCelsius: 5 },
    durationHours: 8,
  },
  {
    id: 'algae-bloom',
    name: 'Algae Bloom',
    description: 'Turbidity jumps by 30 NTU. Light blocked, oxygen swings.',
    icon: 'droplet',
    adjustments: { turbidityOffsetNTU: 30 },
    durationHours: 24,
  },
];
