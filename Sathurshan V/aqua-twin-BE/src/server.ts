import http from 'node:http';
import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, connectDatabase } from './config';
import { loggerMiddleware } from './middleware/loggerMiddleware';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware';
import { logger } from './utils/logger';
import { initWebSocket } from './services/websocketService';

import authRoutes from './routes/authRoutes';
import pondRoutes from './routes/pondRoutes';
import scenarioRoutes from './routes/scenarioRoutes';
import advisorRoutes from './routes/advisorRoutes';
import chatSessionRoutes from './routes/chatSessionRoutes';
import readinessRoutes from './routes/readinessRoutes';
import storageRoutes from './routes/storageRoutes';
import trainingRoutes from './routes/trainingRoutes';
import ingestRoutes from './routes/ingestRoutes';
import predictionRoutes from './routes/predictionRoutes';

export const app: Application = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(loggerMiddleware);

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1', pondRoutes);
app.use('/api/v1', scenarioRoutes);
app.use('/api/v1', advisorRoutes);
app.use('/api/v1', chatSessionRoutes);
app.use('/api/v1', readinessRoutes);
app.use('/api/v1', storageRoutes);
app.use('/api/v1', trainingRoutes);
app.use('/api/v1', ingestRoutes);
app.use('/api/v1', predictionRoutes);

app.get('/health', (_req: express.Request, res: express.Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export const httpServer = http.createServer(app);

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    initWebSocket(httpServer);
    httpServer.listen(env.PORT, '0.0.0.0', () => {
      logger.info(`AquaTwin BE server running on http://0.0.0.0:${env.PORT} in ${env.NODE_ENV} mode`);
    });
  } catch (err) {
    logger.error('Failed to start server', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}
