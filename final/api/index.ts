import express, { type Request, type Response } from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/status', (_req: Request, res: Response) => {
  res.json({
    status: 'online',
    server_time: new Date().toISOString(),
    db: {
      isMysql: false,
      engine: 'vercel-serverless',
      isServerless: true,
    },
  });
});

app.get('/api/state', (_req: Request, res: Response) => {
  res.json({
    success: true,
    vehicles: [],
    history: [],
    isMysql: false,
    dbStatus: {
      isMysql: false,
      engine: 'vercel-serverless',
      isServerless: true,
    },
  });
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    serverless: true,
  });
});

export default app;
