import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { getRedisClient } from '../config/redis';
import { logger } from '../utils/logger';
import { PondState } from '../types';

let io: SocketIOServer | null = null;

export function initWebSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  try {
    const pubClient = getRedisClient();
    const subClient = pubClient.duplicate();

    // Attach error + close handlers on BOTH clients to prevent unhandled crashes
    pubClient.on('error', (err: Error) => logger.warn(`Redis pubClient: ${err.message}`));
    pubClient.on('end', () => logger.warn('Redis pubClient connection closed'));
    subClient.on('error', (err: Error) => logger.warn(`Redis subClient: ${err.message}`));
    subClient.on('end', () => logger.warn('Redis subClient connection closed'));

    // Suppress unhandled rejection from ioredis flushQueue after close
    process.on('unhandledRejection', (reason) => {
      if (reason instanceof Error && reason.message.includes('Connection is closed')) return;
      logger.warn('Unhandled rejection:', reason);
    });

    io.adapter(createAdapter(pubClient, subClient));
    logger.info('Socket.IO Redis adapter attached (Upstash)');
  } catch (err) {
    logger.warn('Redis adapter unavailable - Socket.IO running without Redis (single instance)', err);
  }

  io.on('connection', (socket: Socket) => {
    logger.info(`WebSocket client connected: ${socket.id}`);

    socket.on('join:pond', ({ farmId, pondId }: { farmId: string; pondId: string }) => {
      const room = buildRoom(farmId, pondId);
      socket.join(room);
      logger.debug(`Client ${socket.id} joined room: ${room}`);
    });

    socket.on('leave:pond', ({ farmId, pondId }: { farmId: string; pondId: string }) => {
      const room = buildRoom(farmId, pondId);
      socket.leave(room);
      logger.debug(`Client ${socket.id} left room: ${room}`);
    });

    socket.on('join:farm', ({ farmId }: { farmId: string }) => {
      const room = `farm:${farmId}`;
      socket.join(room);
      logger.debug(`Client ${socket.id} joined room: ${room}`);
    });

    socket.on('leave:farm', ({ farmId }: { farmId: string }) => {
      const room = `farm:${farmId}`;
      socket.leave(room);
      logger.debug(`Client ${socket.id} left room: ${room}`);
    });

    socket.on('disconnect', () => {
      logger.info(`WebSocket client disconnected: ${socket.id}`);
    });
  });

  logger.info('Socket.IO server initialised');
  return io;
}

export function emitPondUpdate(farmId: string, pondId: string, state: PondState): void {
  if (!io) return;
  const room = buildRoom(farmId, pondId);
  io.to(room).emit('pond:update', state);
  logger.debug(`Emitted pond:update to room ${room}`);
}

export function emitSensorHealth(farmId: string, health: Record<string, unknown>): void {
  if (!io) return;
  io.to(`farm:${farmId}`).emit('sensor:health', health);
  logger.debug(`Emitted sensor:health (${health.status}) to farm:${farmId}`);
}

export function emitReadinessUpdate(farmId: string, readiness: Record<string, unknown>): void {
  if (!io) return;
  io.to(`farm:${farmId}`).emit('readiness:update', readiness);
  logger.debug(`Emitted readiness:update (${readiness.score}) to farm:${farmId}`);
}

export function emitFarmAlert(farmId: string, alert: { pondId: string; riskLevel: string; params: Record<string, number> }): void {
  if (!io) return;
  io.to(`farm:${farmId}`).emit('farm:alert', alert);
  logger.debug(`Emitted farm:alert to farm:${farmId}`);
}

export function getIO(): SocketIOServer | null {
  return io;
}

function buildRoom(farmId: string, pondId: string): string {
  return `${farmId}:${pondId}`;
}
