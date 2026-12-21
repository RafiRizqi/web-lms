import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { getDatabaseMode } from './db/connection.js';
import { ensureDatabaseReady } from './db/seed.js';
import { isBlobStorageEnabled } from './middleware/upload.js';
import { authRouter } from './routes/auth.js';
import { adminRouter } from './routes/admin.js';
import { classesRouter } from './routes/classes.js';
import { sessionsRouter } from './routes/sessions.js';
import { assignmentsRouter } from './routes/assignments.js';
import { communicationsRouter } from './routes/communications.js';
import { filesRouter } from './routes/files.js';
import { quizzesRouter } from './routes/quizzes.js';
import { reportsRouter } from './routes/reports.js';
import { asyncHandler, HttpError } from './utils/errors.js';

const IS_VERCEL = process.env.VERCEL === '1';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(
    CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  );
  allowed.add('https://rafihub.vercel.app');
  if (process.env.VERCEL_URL) {
    allowed.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowed.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return allowed;
}

const allowedOrigins = getAllowedOrigins();

export const app = express();

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new HttpError(403, 'Asal permintaan (CORS) tidak diizinkan.'));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'RafiHub API',
    brand: 'RafiLabs',
    runtime: IS_VERCEL ? 'vercel-serverless' : 'local-node',
    database: getDatabaseMode(),
    storage: isBlobStorageEnabled() ? 'vercel-blob' : 'local-disk',
  });
});

app.use(
  '/api',
  asyncHandler(async (_req, _res, next) => {
    await ensureDatabaseReady();
    next();
  }),
);

app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', classesRouter);
app.use('/api', sessionsRouter);
app.use('/api', assignmentsRouter);
app.use('/api', quizzesRouter);
app.use('/api', reportsRouter);
app.use('/api', communicationsRouter);
app.use('/api/files', filesRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const limitMb = IS_VERCEL ? '4 MB' : '10 MB';
      res.status(400).json({ error: `Ukuran file melebihi batas maksimal ${limitMb}.` });
      return;
    }
    res.status(400).json({ error: `Gagal mengunggah file: ${err.message}` });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('Unhandled backend error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
});

export default app;
