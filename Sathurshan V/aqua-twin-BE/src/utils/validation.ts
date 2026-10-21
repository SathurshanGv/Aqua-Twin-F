import { z } from 'zod';

/**
 * Schema for POST /api/v1/ingest payloads (public endpoint used by the
 * Aquavolt backend). Enforces physical limits — pH 0-14, temp -10..60C,
 * DO 0-30 mg/L — so out-of-range sensor garbage can't reach MongoDB or
 * trigger false critical alerts. Aquavolt applies stricter pond-specific
 * ranges upstream; this layer guards against bad data from any client.
 */
export const ingestReadingSchema = z.object({
  farmId: z.string().min(1),
  pondId: z.string().min(1),
  temperature: z.number().finite().min(-10).max(60),
  ph: z.number().finite().min(0).max(14),
  dissolvedOxygen: z.number().finite().min(0).max(30), // mg/L; saturation ~14.6 at 0C
  // Optional params stay absent when the source has no sensor for them —
  // no fabricated defaults stored as real readings.
  ammonia: z.number().finite().min(0).optional(),
  turbidity: z.number().finite().min(0).optional(),
  nitrite: z.number().finite().min(0).optional(),
  salinity: z.number().finite().min(0).optional(),
  timestamp: z.string().datetime({ offset: true }).optional(),
  source: z.enum(['real_sensor', 'virtual_sensor', 'manual_test', 'simulated', 'upstash', 'thingspeak']).optional(),
  dataQuality: z.enum(['good', 'low_confidence']).optional(),
});

export type IngestReading = z.infer<typeof ingestReadingSchema>;

/**
 * POST /api/v1/ingest/health — sensor-health reports from the Aquavolt
 * backend's validator. Ephemeral (not persisted as readings); re-emitted
 * over the farm socket room for the mobile app badge.
 */
export const sensorHealthSchema = z.object({
  farmId: z.string().min(1),
  pondId: z.string().min(1),
  status: z.enum(['ok', 'degraded', 'offline', 'unknown']),
  since: z.string().optional(),
  consecutiveRejects: z.number().int().min(0).optional(),
  lastReason: z.string().nullable().optional(),
  lastAcceptedAt: z.string().nullable().optional(),
});

export type SensorHealthReport = z.infer<typeof sensorHealthSchema>;
