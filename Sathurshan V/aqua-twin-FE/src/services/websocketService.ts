import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from '@env';

const WS_BASE_URL = (API_BASE_URL as string).replace('/api/v1', '');

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(WS_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      autoConnect: true,
    });

    socket.on('connect', () => {
      console.log('[WS] Connected:', socket?.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('[WS] Disconnected:', reason);
    });

    socket.on('connect_error', (err) => {
      console.warn('[WS] Connection error:', err.message);
    });
  }
  return socket;
}

export function joinPondRoom(farmId: string, pondId: string): void {
  getSocket().emit('join:pond', { farmId, pondId });
}

export function leavePondRoom(farmId: string, pondId: string): void {
  getSocket().emit('leave:pond', { farmId, pondId });
}

export function joinFarmRoom(farmId: string): void {
  getSocket().emit('join:farm', { farmId });
}

export function leaveFarmRoom(farmId: string): void {
  getSocket().emit('leave:farm', { farmId });
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
