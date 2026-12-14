import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { authRouter } from './routes/auth.js';
import { adminRouter } from './routes/admin.js';
import { classesRouter } from './routes/classes.js';
import { sessionsRouter } from './routes/sessions.js';
import { assignmentsRouter } from './routes/assignments.js';
import { communicationsRouter } from './routes/communications.js';
import { filesRouter } from './routes/files.js';

const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

seedDatabaseIfEmpty();

const app = express();

app.use(
  cors({
    origin: CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'RafiHub API', brand: 'RafiLabs' });
});

app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', classesRouter);
app.use('/api', sessionsRouter);
app.use('/api', assignmentsRouter);
app.use('/api', communicationsRouter);
app.use('/api/files', filesRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Ukuran file melebihi batas maksimal 10 MB.' });
      return;
    }
    res.status(400).json({ error: `Gagal mengunggah file: ${err.message}` });
    return;
  }
  if (err instanceof Error) {
    res.status(400).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
});

app.listen(PORT, () => {
  console.log(`RafiHub backend running at http://localhost:${PORT}`);
});
