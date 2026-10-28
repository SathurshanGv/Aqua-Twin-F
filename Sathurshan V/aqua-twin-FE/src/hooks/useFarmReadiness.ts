import { useEffect, useCallback } from 'react';
import { useReadinessStore } from '../store/useReadinessStore';
import { fetchLatestReadiness, FarmReadiness } from '../services/readinessScoreService';
import { getSocket, joinFarmRoom } from '../services/websocketService';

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

  // Live score pushes — the backend recalculates on ingest (throttled) and
  // emits readiness:update on the farm room.
  useEffect(() => {
    if (!farmId) return;
    const socket = getSocket();

    const onReadiness = (readiness: FarmReadiness) => {
      setLatestScore(readiness);
      useReadinessStore.getState().addScoreHistory(readiness);
    };
    const onConnect = () => joinFarmRoom(farmId);

    socket.on('readiness:update', onReadiness);
    socket.on('connect', onConnect);
    if (socket.connected) joinFarmRoom(farmId);

    return () => {
      socket.off('readiness:update', onReadiness);
      socket.off('connect', onConnect);
      // Note: no leaveFarmRoom here — rooms are per-socket server-side, and
      // leaving would drop the Dashboard's sensor:health subscription too.
      // join is idempotent; staying joined costs nothing.
    };
  }, [farmId, setLatestScore]);

  return { latestScore, refresh };
}
