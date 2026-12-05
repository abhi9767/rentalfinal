import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { Server as SocketIOServer } from 'socket.io';
import * as db from './server/db.ts';

const PORT = parseInt(process.env.PORT || '3000', 10);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
  });

  // Ensure uploads directory exists
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.jpg';
      cb(null, `vehicle_${Date.now()}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.use(cors());
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));

  // Serve uploaded photos
  app.use('/uploads', express.static(uploadsDir));

  async function broadcastUpdate(action: string, data: unknown = null) {
    try {
      const state = await db.getState();
      io.emit('state_update', {
        action,
        data,
        state,
        timestamp: Date.now(),
      });
    } catch (err) {
      console.error('Broadcast error:', err);
    }
  }

  io.on('connection', async (socket) => {
    try {
      const state = await db.getState();
      socket.emit('state_update', {
        action: 'initial',
        state,
        timestamp: Date.now(),
      });
    } catch (err) {
      console.error('Initial socket sync error:', err);
    }
  });

  // API Routes
  app.get('/api/state', async (_req, res) => {
    try {
      const state = await db.getState();
      const dbStatus = db.getDbStatus();
      res.json({ success: true, ...state, dbStatus });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });

  app.post('/api/upload', upload.single('photo'), (req, res) => {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No file uploaded' });
      return;
    }
    const photoUrl = `/uploads/${req.file.filename}`;
    res.json({ success: true, photoUrl });
  });

  app.post('/api/vehicles', async (req, res) => {
    try {
      const vehicle = await db.addVehicle(req.body);
      await broadcastUpdate('vehicle_added', vehicle);
      res.json({ success: true, vehicle });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to add vehicle',
      });
    }
  });

  app.put('/api/vehicles/:id', async (req, res) => {
    try {
      const vehicle = await db.updateVehicle(req.params.id, req.body);
      if (!vehicle) {
        res.status(404).json({ success: false, message: 'Vehicle not found' });
        return;
      }
      await broadcastUpdate('vehicle_updated', vehicle);
      res.json({ success: true, vehicle });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to update vehicle',
      });
    }
  });

  app.delete('/api/vehicles/:id', async (req, res) => {
    try {
      const ok = await db.deleteVehicle(req.params.id);
      if (!ok) {
        res.status(404).json({ success: false, message: 'Vehicle not found' });
        return;
      }
      await broadcastUpdate('vehicle_deleted', { id: req.params.id });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to delete vehicle',
      });
    }
  });

  app.post('/api/rent', async (req, res) => {
    try {
      const { vehicle_id, ...rentalData } = req.body;
      if (!vehicle_id) {
        res.status(400).json({ success: false, message: 'vehicle_id required' });
        return;
      }
      const result = await db.rentOrBookVehicle(vehicle_id, rentalData);
      if (!result) {
        res.status(404).json({ success: false, message: 'Vehicle not found' });
        return;
      }
      await broadcastUpdate('rental_created', result);
      res.json({
        success: true,
        vehicle: result.vehicle,
        historyItem: result.historyItem,
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to process rental',
      });
    }
  });

  app.post('/api/return', async (req, res) => {
    try {
      const { vehicle_id, ...returnData } = req.body;
      if (!vehicle_id) {
        res.status(400).json({ success: false, message: 'vehicle_id required' });
        return;
      }
      const result = await db.returnVehicle(vehicle_id, returnData);
      if (!result) {
        res.status(404).json({ success: false, message: 'Vehicle not found' });
        return;
      }
      await broadcastUpdate('vehicle_returned', result);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to process return',
      });
    }
  });

  app.delete('/api/history/:id', async (req, res) => {
    try {
      const ok = await db.deleteHistory(req.params.id);
      if (!ok) {
        res.status(404).json({ success: false, message: 'History record not found' });
        return;
      }
      await broadcastUpdate('history_deleted', { id: req.params.id });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to delete history',
      });
    }
  });

  app.get('/api/status', (_req, res) => {
    res.json({
      status: 'online',
      server_time: new Date().toISOString(),
      db: db.getDbStatus(),
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found' });
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use('/src/assets', express.static(path.join(distDir, 'src', 'assets')));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bharatpur Bike & Car Rental Server running at http://localhost:${PORT}`);
  });
}

startServer();
