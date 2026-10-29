import api from '../api/axiosInstance';

export interface PondProfile {
  farmId: string;
  pondId: string;
  speciesKey?: string;
  stockingDate?: string;
  feedSchedule?: {
    dailyRationGrams?: number;
    feedingTimesPerDay?: number;
    feedType?: string;
  };
  tanTest?: {
    tanMgL?: number;
    testedAt?: string;
  };
  criticalThresholds?: {
    phMin?: number;
    phMax?: number;
    doMinMgL?: number;
    ammoniaMaxMgL?: number;
    tempMaxC?: number;
  };
}

export async function fetchPondProfile(
  farmId: string,
  pondId: string
): Promise<PondProfile | null> {
  const { data } = await api.get(`/farms/${farmId}/ponds/${pondId}/profile/public`);
  return data.data ?? null;
}

export async function updatePondSpecies(
  farmId: string,
  pondId: string,
  speciesKey: string
): Promise<PondProfile | null> {
  const { data } = await api.put(`/farms/${farmId}/ponds/${pondId}/profile/public`, {
    speciesKey,
  });
  return data.data ?? null;
}

/** Record the farmer's periodic TAN test — drives the derived toxic-NH3 estimate. */
export async function recordTanTest(
  farmId: string,
  pondId: string,
  tanMgL: number,
  testedAt?: string
): Promise<PondProfile | null> {
  const { data } = await api.post(
    `/farms/${farmId}/ponds/${pondId}/ammonia-test/public`,
    { tanMgL, testedAt }
  );
  return data.data ?? null;
}
