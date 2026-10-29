export type DataSource = 'real_sensor' | 'virtual_sensor' | 'manual_test' | 'simulated' | 'upstash' | 'thingspeak';
export type DataQuality = 'good' | 'low_confidence';

export type SensorHealthStatus = 'ok' | 'degraded' | 'offline' | 'unknown';

export interface SensorHealth {
  status: SensorHealthStatus;
  since?: string;
  consecutiveRejects?: number;
  lastReason?: string | null;
  lastAcceptedAt?: string | null;
}

export interface PondState {
  pondId: string;
  farmId?: string;
  timestamp: string;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia?: number;
  toxicAmmonia?: number;
  tanMgL?: number;
  tanTestedAt?: string;
  turbidity?: number;
  nitrite?: number;
  nitrate?: number;
  salinity?: number;
  manganese?: number;
  population?: number;
  fishLength?: number;
  fishWeight?: number;
  feedRate?: number;
  source: DataSource;
  dataQuality?: DataQuality;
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
  | 'nitrite'
  | 'nitrate'
  | 'turbidity'
  | 'salinity'
  | 'manganese'
  | 'population'
  | 'fishLength'
  | 'fishWeight'
  | 'feedRate';
