import { Request, Response } from 'express';
import { z } from 'zod';
import { PondProfileModel } from '../models/PondProfile';
import { clearPondCaches } from '../services/pondService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';

const thresholdsSchema = z.object({
  phMin: z.number().finite().min(0).max(14).optional(),
  phMax: z.number().finite().min(0).max(14).optional(),
  doMinMgL: z.number().finite().min(0).max(30).optional(),
  ammoniaMaxMgL: z.number().finite().min(0).optional(),
  nh3MaxMgL: z.number().finite().min(0).max(1).optional(),
  tempMaxC: z.number().finite().min(-10).max(60).optional(),
});

const tanTestSchema = z.object({
  tanMgL: z.number().finite().min(0).max(100),
  testedAt: z.string().datetime({ offset: true }).optional(),
});

const upsertSchema = z.object({
  speciesKey: z.string().min(1).optional(),
  stockingDate: z.string().datetime({ offset: true }).optional(),
  feedSchedule: z
    .object({
      dailyRationGrams: z.number().finite().min(0).optional(),
      feedingTimesPerDay: z.number().finite().min(0).optional(),
      feedType: z.string().optional(),
    })
    .optional(),
  tanTest: tanTestSchema.optional(),
  criticalThresholds: thresholdsSchema.optional(),
});

export const getPondProfile = asyncHandler(async (req: Request, res: Response) => {
  const { farmId, pondId } = req.params;
  const profile = await PondProfileModel.findOne({ farmId, pondId }).lean();
  if (!profile) {
    error(res, 'Pond profile not found', 404);
    return;
  }
  success(res, profile);
});

export const upsertPondProfile = asyncHandler(async (req: Request, res: Response) => {
  const { farmId, pondId } = req.params;

  const parsed = upsertSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    error(res, `Invalid profile — ${issue ? `${issue.path.join('.')}: ${issue.message}` : 'bad payload'}`, 400);
    return;
  }

  const update: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.stockingDate) update.stockingDate = new Date(parsed.data.stockingDate);
  if (parsed.data.tanTest?.testedAt) {
    update.tanTest = { ...parsed.data.tanTest, testedAt: new Date(parsed.data.tanTest.testedAt) };
  }

  const profile = await PondProfileModel.findOneAndUpdate(
    { farmId, pondId },
    { $set: update, $setOnInsert: { farmId, pondId } },
    { new: true, upsert: true }
  ).lean();

  // Drop cached thresholds so the next reading picks up the new profile.
  clearPondCaches();

  success(res, profile, 'Pond profile saved');
});

/**
 * Record the farmer's periodic TAN test (strip kit / lab). Once stored,
 * every subsequent reading derives toxic unionized NH3 via the Emerson
 * fraction against its live pH + temperature — until the next test.
 */
export const recordTanTest = asyncHandler(async (req: Request, res: Response) => {
  const { farmId, pondId } = req.params;

  const parsed = tanTestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    error(res, `Invalid TAN test — ${issue ? `${issue.path.join('.')}: ${issue.message}` : 'bad payload'}`, 400);
    return;
  }

  const tanTest = {
    tanMgL: parsed.data.tanMgL,
    testedAt: parsed.data.testedAt ? new Date(parsed.data.testedAt) : new Date(),
  };

  const profile = await PondProfileModel.findOneAndUpdate(
    { farmId, pondId },
    { $set: { tanTest }, $setOnInsert: { farmId, pondId } },
    { new: true, upsert: true }
  ).lean();

  clearPondCaches();

  success(res, profile, 'Ammonia test recorded');
});
