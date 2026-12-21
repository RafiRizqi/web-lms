import { queryOne } from '../db/connection.js';
import { removeStoredFile } from '../middleware/upload.js';

export async function removeStoredFileIfUnreferenced(
  storedPath: string | null | undefined,
): Promise<void> {
  if (!storedPath) return;

  const refCount = await queryOne<{ total: number }>(
    `SELECT
       (SELECT COUNT(*) FROM materials WHERE file_path = ?) +
       (SELECT COUNT(*) FROM assignments WHERE attachment_path = ?) +
       (SELECT COUNT(*) FROM quiz_questions WHERE image_path = ?) +
       (SELECT COUNT(*) FROM submissions WHERE file_path = ?) +
       (SELECT COUNT(*) FROM attendance_records WHERE attachment_path = ?) AS total`,
    storedPath,
    storedPath,
    storedPath,
    storedPath,
    storedPath,
  );

  if (!refCount || Number(refCount.total) === 0) {
    await removeStoredFile(storedPath);
  }
}
