export type DataSource = 'real_sensor' | 'simulated';

export interface PondState {
  pondId: string;
  farmId?: string;
  timestamp: string;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia: number;
  turbidity: number;
  nitrate?: number;
  salinity?: number;
  manganese?: number;
  population?: number;
  fishLength?: number;
  fishWeight?: number;
  feedRate?: number;
  source: DataSource;
}

export interface PondHistoryPoint extends PondState {
  id?: string;
}

export interface ParameterReading {
  label: string;
  value: number;
  unit: string;
  timestamp: string;
  isSimulated?: boolean;
}

export type ParameterKey =
  | 'ph'
  | 'temperature'
  | 'dissolvedOxygen'
  | 'ammonia'
  | 'nitrate'
  | 'turbidity'
  | 'salinity'
  | 'manganese'
  | 'population'
  | 'fishLength'
  | 'fishWeight'
  | 'feedRate';
