import { useEffect, useCallback } from 'react';
import { useReadinessStore } from '../store/useReadinessStore';
import { fetchLatestReadiness } from '../services/readinessScoreService';

export function useFarmReadiness(farmId: string) {
  const { latestScore, setLatestScore, setLoading, setError } = useReadinessStore();

  const refresh = useCallback(async () => {
    if (!farmId) return;
    setLoading(true);
    setError(null);
    try {
      const score = await fetchLatestReadiness(farmId);
      setLatestScore(score);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to fetch readiness');
    } finally {
      setLoading(false);
    }
  }, [farmId, setLatestScore, setLoading, setError]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { latestScore, refresh };
}
