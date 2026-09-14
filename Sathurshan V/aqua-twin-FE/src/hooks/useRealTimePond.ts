import { useEffect, useRef } from 'react';
import api from '../api/axiosInstance';
import { usePondStore } from '../store/usePondStore';
import { getSocket, joinPondRoom, leavePondRoom } from '../services/websocketService';
import type { PondState, PondHistoryPoint } from '../types';

// Generate fallback pond state when backend has no data
function generateFallbackPondState(farmId: string, pondId: string): PondState {
  const now = new Date().toISOString();
  // Match station defaults to ML training data
  const defaults: Record<string, Partial<PondState>> = {
    station1: { temperature: 28.5, ph: 7.2, dissolvedOxygen: 6.5, ammonia: 0.2, turbidity: 15, nitrate: 2.5 },
    station2: { temperature: 29.0, ph: 7.5, dissolvedOxygen: 7.2, ammonia: 0.15, turbidity: 18, nitrate: 2.8 },
    station3: { temperature: 28.8, ph: 7.4, dissolvedOxygen: 6.8, ammonia: 0.18, turbidity: 16, nitrate: 2.6 },
  };
  const stationDefaults = defaults[pondId] || defaults.station1;
  
  return {
    pondId,
    farmId,
    timestamp: now,
    source: 'simulated',
    ...stationDefaults,
  } as PondState;
}

function normalizeTimestamp(ts: unknown): string {
  if (typeof ts === 'string') return ts;
  if (ts instanceof Date) return ts.toISOString();
  return new Date().toISOString();
}

function mapPayloadToPondState(payload: Record<string, unknown>, farmId: string, pondId: string): PondState {
  return {
    pondId: (payload.pondId as string) ?? pondId,
    farmId: (payload.farmId as string) ?? farmId,
    timestamp: normalizeTimestamp(payload.timestamp),
    temperature: (payload.temperature as number) ?? 0,
    ph: (payload.ph as number) ?? 0,
    dissolvedOxygen: (payload.dissolvedOxygen as number) ?? 0,
    ammonia: (payload.ammonia as number) ?? 0,
    turbidity: (payload.turbidity as number) ?? 0,
    nitrate: payload.nitrate as number | undefined,
    salinity: payload.salinity as number | undefined,
    manganese: payload.manganese as number | undefined,
    population: payload.population as number | undefined,
    fishLength: payload.fishLength as number | undefined,
    fishWeight: payload.fishWeight as number | undefined,
    feedRate: payload.feedRate as number | undefined,
    source: ((payload.source as string) === 'simulated' ? 'simulated' : 'real_sensor'),
  };
}

export function useRealTimePond(farmId: string, pondId: string) {
  const { setCurrentPond, setPondHistory, addHistoryPoint, setLoading, setError } =
    usePondStore();
  const fallbackIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsConnectedRef = useRef(false);

  useEffect(() => {
    if (!pondId || !farmId) return;

    setLoading(true);
    setError(null);

    async function fetchLatest() {
      try {
        const { data } = await api.get(`/farms/${farmId}/ponds/${pondId}`);
        const payload = data.data || data;
        const pondState = mapPayloadToPondState(payload, farmId, pondId);
        setCurrentPond(pondState);
        addHistoryPoint(pondState);
        setError(null);
      } catch (err: any) {
        // 404 = no data yet, use fallback without error spam
        if (err?.response?.status === 404) {
          const fallback = generateFallbackPondState(farmId, pondId);
          setCurrentPond(fallback);
          addHistoryPoint(fallback);
          setError(null);
          // Only log once, not on every poll
          if (!fallbackIntervalRef.current) {
            console.log(`[Pond] No backend data for ${pondId}, using fallback`);
          }
        } else {
          setError(err?.response?.data?.error || 'Failed to fetch pond data');
          console.warn('Pond fetch error:', err?.response?.status || err.message);
        }
      } finally {
        setLoading(false);
      }
    }

    async function fetchHistory() {
      try {
        const { data } = await api.get(`/farms/${farmId}/ponds/${pondId}/history?limit=50`);
        const items = (data.data || data) as PondHistoryPoint[];
        const history = items.map((item) => ({
          ...item,
          timestamp: normalizeTimestamp(item.timestamp),
        }));
        setPondHistory(history.reverse());
      } catch (err: any) {
        // 404 = no history yet, use empty
        if (err?.response?.status !== 404) {
          console.warn('Pond history fetch error:', err?.response?.status || err.message);
        }
        setPondHistory([]);
      }
    }

    // Initial HTTP fetch for current state and history
    fetchLatest();
    fetchHistory();

    // Setup Socket.IO real-time updates
    const socket = getSocket();

    function startFallbackPolling() {
      if (fallbackIntervalRef.current) return;
      console.log('[WS] Falling back to 10s polling');
      fallbackIntervalRef.current = setInterval(fetchLatest, 10000);
    }

    function stopFallbackPolling() {
      if (fallbackIntervalRef.current) {
        clearInterval(fallbackIntervalRef.current);
        fallbackIntervalRef.current = null;
      }
    }

    function onPondUpdate(state: PondState) {
      const normalized = mapPayloadToPondState(state as unknown as Record<string, unknown>, farmId, pondId);
      setCurrentPond(normalized);
      addHistoryPoint(normalized);
      setLoading(false);
    }

    function onConnect() {
      wsConnectedRef.current = true;
      joinPondRoom(farmId, pondId);
      stopFallbackPolling();
    }

    function onDisconnect() {
      wsConnectedRef.current = false;
      startFallbackPolling();
    }

    function onConnectError() {
      wsConnectedRef.current = false;
      startFallbackPolling();
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('pond:update', onPondUpdate);

    // If already connected, join the room immediately
    if (socket.connected) {
      joinPondRoom(farmId, pondId);
    } else {
      // Start fallback polling while waiting for WS connection
      startFallbackPolling();
    }

    return () => {
      leavePondRoom(farmId, pondId);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('pond:update', onPondUpdate);
      stopFallbackPolling();
    };
  }, [farmId, pondId, setCurrentPond, setPondHistory, addHistoryPoint, setLoading, setError]);
}
