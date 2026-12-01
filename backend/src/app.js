import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import rentalRoutes from './routes/rentalRoutes.js';
import returnRoutes from './routes/returnRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import { UPLOADS_ROOT } from './middleware/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { queryOne } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_ASSETS_ROOT = path.resolve(__dirname, '../public/assets');

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, true); // Allow localhost dev flexibility
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Static uploaded photos & default SVG equipment/avatar assets
  app.use('/uploads', express.static(UPLOADS_ROOT));
  app.use('/assets', express.static(PUBLIC_ASSETS_ROOT));

  app.get('/api/health', async (_req, res, next) => {
    try {
      const row = await queryOne('SELECT VERSION() AS mysql_version, NOW() AS server_time');
      res.json({ status: 'ok', database: 'connected', ...row });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', authRoutes);
  app.use('/api/admin/dashboard', dashboardRoutes);
  app.use('/api/admin/customers', customerRoutes);
  app.use('/api/admin/categories', categoryRoutes);
  app.use('/api/admin/items', itemRoutes);
  app.use('/api/admin/rentals', rentalRoutes);
  app.use('/api/admin/returns', returnRoutes);
  app.use('/api/admin/payments', paymentRoutes);
  app.use('/api/admin/analytics', analyticsRoutes);
  app.use('/api/admin/settings', settingsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
