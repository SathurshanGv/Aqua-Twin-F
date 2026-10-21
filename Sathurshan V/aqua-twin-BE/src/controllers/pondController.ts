import { Response } from 'express';
import { getPondState, getAllPondStates, updatePondState, getPondHistory } from '../services/pondService';
import { getSensorHealth } from '../services/sensorHealthService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { isMockMode, mockPondState } from '../utils/mockMode';
import { ingestReadingSchema } from '../utils/validation';
import { PondState } from '../types';

// Body fields for POST /ponds/:pondId — same contract as ingest minus
// the route-supplied ids (ph/temp/DO still required, the rest optional).
const pondUpdateSchema = ingestReadingSchema.omit({ farmId: true, pondId: true });

export const getPond = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  if (isMockMode()) {
    success(res, mockPondState(pondId, farmId));
    return;
  }
  const state = await getPondState(farmId, pondId);
  if (!state) {
    error(res, 'Pond not found', 404);
    return;
  }
  success(res, state);
});

export const getAllPonds = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (isMockMode()) {
    success(res, [mockPondState('aquavolt-pond-1', req.params.farmId)]);
    return;
  }
  const { farmId } = req.params;
  const states = await getAllPondStates(farmId);
  success(res, states);
});

export const updatePond = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;

  // farmId/pondId come from the route params; validate the reading fields.
  const parsed = pondUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    error(res, `Invalid pond update — ${issue ? `${issue.path.join('.')}: ${issue.message}` : 'bad payload'}`, 400);
    return;
  }

  const state: PondState = {
    pondId,
    farmId,
    ...parsed.data,
    timestamp: parsed.data.timestamp ? new Date(parsed.data.timestamp) : new Date(),
  };
  await updatePondState(state);
  success(res, state, 'Pond state updated');
});

export const getPondHistoryCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  if (isMockMode()) {
    // Return a few mock readings so the mobile app's trend charts render
    const now = Date.now();
    const history = Array.from({ length: 5 }, (_, i) => ({
      ...mockPondState(pondId, farmId),
      timestamp: new Date(now - i * 60000),
    }));
    success(res, history);
    return;
  }
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
  const days = req.query.days ? parseInt(req.query.days as string, 10) : undefined;
  const history = await getPondHistory(farmId, pondId, limit, days);
  success(res, history);
});

export const getSensorHealthCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  success(res, getSensorHealth(farmId, pondId));
});
