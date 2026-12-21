import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { del, put } from '@vercel/blob';
import { UPLOADS_DIR } from '../db/connection.js';
import { UploadValidationError } from '../utils/errors.js';

export type UploadCategory = 'materials' | 'submissions' | 'attendance' | 'assignments' | 'quizzes';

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

export function isBlobStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function createUploader(_category: UploadCategory) {
  const maxBytes = process.env.VERCEL === '1' ? 4 * 1024 * 1024 : 10 * 1024 * 1024;

  return multer({
    storage: multer.memoryStorage(),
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

export async function saveUploadedFile(
  category: UploadCategory,
  file: Express.Multer.File,
): Promise<{ storedPath: string; fileName: string; fileMime: string }> {
  const ext = path.extname(file.originalname).toLowerCase();
  const random = crypto.randomBytes(12).toString('hex');
  const filename = `${Date.now()}-${random}${ext}`;
  const storedPath = `${category}/${filename}`;
  const contentType = (file.mimetype || '').split(';')[0].trim() || 'application/octet-stream';

  if (isBlobStorageEnabled()) {
    await put(storedPath, file.buffer, {
      access: 'private',
      contentType,
      addRandomSuffix: false,
    });
  } else {
    const dir = path.join(UPLOADS_DIR, category);
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(path.join(dir, filename), file.buffer);
  }

  return {
    storedPath,
    fileName: file.originalname,
    fileMime: contentType,
  };
}

export function removeTempFile(_file?: Express.Multer.File): void {
  // memoryStorage does not create temporary files on disk
}

export async function removeStoredFile(storedPath?: string | null): Promise<void> {
  if (!storedPath) return;

  if (isBlobStorageEnabled()) {
    try {
      await del(storedPath);
    } catch {
      // Ignore cleanup errors on deleted blobs
    }
    return;
  }

  const resolvedBase = path.resolve(UPLOADS_DIR);
  const target = path.resolve(UPLOADS_DIR, storedPath);
  if (!target.startsWith(resolvedBase + path.sep)) {
    return;
  }
  try {
    if (fs.existsSync(target)) {
      await fs.promises.unlink(target);
    }
  } catch {
    // Ignore cleanup errors on old files
  }
}
