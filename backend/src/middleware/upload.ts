import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { UPLOADS_DIR } from '../db/connection.js';
import { UploadValidationError } from '../utils/errors.js';

export type UploadCategory = 'materials' | 'submissions' | 'attendance' | 'assignments';

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function createUploader(category: UploadCategory) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(UPLOADS_DIR, category));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const random = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}-${random}${ext}`);
    },
  });

  const maxBytes = process.env.VERCEL === '1' ? 4 * 1024 * 1024 : 10 * 1024 * 1024;

  return multer({
    storage,
    limits: {
      fileSize: maxBytes,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(mime)) {
        cb(
          new UploadValidationError(
            'Format atau tipe file tidak didukung. Gunakan PDF, DOCX, PPTX, XLSX, TXT, JPG, PNG, atau WEBP.',
          ),
        );
        return;
      }
      cb(null, true);
    },
  });
}

export function removeTempFile(file?: Express.Multer.File): void {
  if (!file?.path) return;
  try {
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  } catch {
    // Ignore cleanup errors on temp files
  }
}

export function removeStoredFile(storedPath?: string | null): void {
  if (!storedPath) return;
  const resolvedBase = path.resolve(UPLOADS_DIR);
  const target = path.resolve(UPLOADS_DIR, storedPath);
  if (!target.startsWith(resolvedBase + path.sep)) {
    return;
  }
  try {
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  } catch {
    // Ignore cleanup errors on old files
  }
}
