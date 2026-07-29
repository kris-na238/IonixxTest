import express, { type Express, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { responseTimeLogger } from './middleware/responseTime.middleware';
import { errorHandler } from './middleware/errorHandler.middleware';
import { ordersRouter } from './routes/orders.routes';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(responseTimeLogger);

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/v1/orders', ordersRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'NotFoundError', message: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
