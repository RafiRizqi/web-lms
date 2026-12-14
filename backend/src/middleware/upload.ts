import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { UPLOADS_DIR } from '../db/connection.js';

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
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        cb(
          new Error(
            'Format file tidak didukung. Gunakan PDF, DOCX, PPTX, XLSX, TXT, JPG, PNG, atau WEBP.',
          ),
        );
        return;
      }
      cb(null, true);
    },
  });
}
