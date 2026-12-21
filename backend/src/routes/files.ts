import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { Router } from 'express';
import { get } from '@vercel/blob';
import { queryAll, queryOne, UPLOADS_DIR } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass } from '../middleware/auth.js';
import { isBlobStorageEnabled } from '../middleware/upload.js';
import { asyncHandler } from '../utils/errors.js';

export const filesRouter = Router();

filesRouter.use(authenticate);

const ALLOWED_CATEGORIES = new Set([
  'materials',
  'submissions',
  'attendance',
  'assignments',
  'quizzes',
]);

function buildContentDisposition(downloadName: string): string {
  const safeAscii = downloadName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(downloadName);
  return `attachment; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

filesRouter.get(
  '/:category/:filename',
  asyncHandler(async (req, res) => {
    const category = req.params.category;
    const filename = path.basename(req.params.filename);

    if (!ALLOWED_CATEGORIES.has(category) || !filename || filename !== req.params.filename) {
      res.status(400).json({ error: 'Permintaan file tidak valid.' });
      return;
    }

    const storedPath = `${category}/${filename}`;
    const user = req.user!;
    let downloadName = filename;

    if (category === 'materials') {
      const rows = await queryAll<{ class_id: number; file_name: string | null }>(
        'SELECT class_id, file_name FROM materials WHERE file_path = ?',
        storedPath,
      );
      let allowedRow: { class_id: number; file_name: string | null } | null = null;
      for (const r of rows) {
        if (await canAccessClass(user, r.class_id)) {
          allowedRow = r;
          break;
        }
      }
      if (!allowedRow) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses file materi ini.' });
        return;
      }
      downloadName = allowedRow.file_name || filename;
    } else if (category === 'assignments') {
      const rows = await queryAll<{ class_id: number; attachment_name: string | null }>(
        'SELECT class_id, attachment_name FROM assignments WHERE attachment_path = ?',
        storedPath,
      );
      let allowedRow: { class_id: number; attachment_name: string | null } | null = null;
      for (const r of rows) {
        if (await canAccessClass(user, r.class_id)) {
          allowedRow = r;
          break;
        }
      }
      if (!allowedRow) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses lampiran tugas ini.' });
        return;
      }
      downloadName = allowedRow.attachment_name || filename;
    } else if (category === 'quizzes') {
      const rows = await queryAll<{ class_id: number; image_name: string | null }>(
        `SELECT qz.class_id, q.image_name
         FROM quiz_questions q
         JOIN quizzes qz ON qz.id = q.quiz_id
         WHERE q.image_path = ?`,
        storedPath,
      );
      let allowedRow: { class_id: number; image_name: string | null } | null = null;
      for (const r of rows) {
        if (await canAccessClass(user, r.class_id)) {
          allowedRow = r;
          break;
        }
      }
      if (!allowedRow) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses gambar soal ini.' });
        return;
      }
      downloadName = allowedRow.image_name || filename;
    } else if (category === 'submissions') {
      const row = await queryOne<{ student_id: number; class_id: number; file_name: string | null }>(
        `SELECT sub.student_id, a.class_id, sub.file_name
         FROM submissions sub
         JOIN assignments a ON a.id = sub.assignment_id
         WHERE sub.file_path = ?`,
        storedPath,
      );
      if (!row || (row.student_id !== user.id && !(await canManageClass(user, row.class_id)))) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses file pengumpulan ini.' });
        return;
      }
      downloadName = row.file_name || filename;
    } else if (category === 'attendance') {
      const row = await queryOne<{ student_id: number; class_id: number; attachment_name: string | null }>(
        `SELECT ar.student_id, s.class_id, ar.attachment_name
         FROM attendance_records ar
         JOIN sessions s ON s.id = ar.session_id
         WHERE ar.attachment_path = ?`,
        storedPath,
      );
      if (!row || (row.student_id !== user.id && !(await canManageClass(user, row.class_id)))) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses bukti kehadiran ini.' });
        return;
      }
      downloadName = row.attachment_name || filename;
    }

    if (isBlobStorageEnabled()) {
      const blobResult = await get(storedPath, { access: 'private' });
      if (!blobResult || blobResult.statusCode !== 200 || !blobResult.stream) {
        res.status(404).json({ error: 'File tidak ditemukan di penyimpanan.' });
        return;
      }
      res.setHeader('Content-Type', blobResult.blob.contentType || 'application/octet-stream');
      res.setHeader('Content-Disposition', buildContentDisposition(downloadName));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      Readable.fromWeb(blobResult.stream as unknown as NodeReadableStream).pipe(res);
      return;
    }

    const absolutePath = path.join(UPLOADS_DIR, category, filename);
    if (!fs.existsSync(absolutePath)) {
      res.status(404).json({ error: 'File tidak ditemukan di server.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.download(absolutePath, downloadName);
  }),
);
