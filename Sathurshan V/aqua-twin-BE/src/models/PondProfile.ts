import mongoose, { Schema, Document } from 'mongoose';

/**
 * Per-pond configuration. Holds the critical-alert thresholds used by
 * updatePondState (falling back to generic bounds when absent) and is the
 * future home of speciesKey once the stocked species is decided — keeping
 * species off individual readings.
 */
export interface CriticalThresholds {
  phMin: number;
  phMax: number;
  doMinMgL: number;
  ammoniaMaxMgL: number;
  tempMaxC: number;
}

export interface PondProfileDocument extends Document {
  pondId: string;
  farmId: string;
  speciesKey?: string;
  stockingDate?: Date;
  feedSchedule?: {
    dailyRationGrams?: number;
    feedingTimesPerDay?: number;
    feedType?: string;
  };
  criticalThresholds: CriticalThresholds;
}

const DEFAULT_THRESHOLDS: CriticalThresholds = {
  phMin: 6,
  phMax: 9,
  doMinMgL: 3,
  ammoniaMaxMgL: 1,
  tempMaxC: 35,
};

const PondProfileSchema = new Schema<PondProfileDocument>(
  {
    pondId: { type: String, required: true },
    farmId: { type: String, required: true },
    speciesKey: { type: String },
    stockingDate: { type: Date },
    feedSchedule: {
      dailyRationGrams: { type: Number },
      feedingTimesPerDay: { type: Number },
      feedType: { type: String },
    },
    criticalThresholds: {
      phMin: { type: Number, default: DEFAULT_THRESHOLDS.phMin },
      phMax: { type: Number, default: DEFAULT_THRESHOLDS.phMax },
      doMinMgL: { type: Number, default: DEFAULT_THRESHOLDS.doMinMgL },
      ammoniaMaxMgL: { type: Number, default: DEFAULT_THRESHOLDS.ammoniaMaxMgL },
      tempMaxC: { type: Number, default: DEFAULT_THRESHOLDS.tempMaxC },
    },
  },
  { timestamps: true }
);

PondProfileSchema.index({ farmId: 1, pondId: 1 }, { unique: true });

export { DEFAULT_THRESHOLDS };
export const PondProfileModel = mongoose.model<PondProfileDocument>('PondProfile', PondProfileSchema);
