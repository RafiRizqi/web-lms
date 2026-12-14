import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_VERCEL = process.env.VERCEL === '1';

export const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
export const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'rafihub', 'data')
  : path.join(BACKEND_ROOT, 'data');
export const UPLOADS_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'rafihub', 'uploads')
  : path.join(BACKEND_ROOT, 'uploads');
export const DB_PATH = path.join(DATA_DIR, 'rafihub.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });
for (const sub of ['materials', 'submissions', 'attendance', 'assignments']) {
  fs.mkdirSync(path.join(UPLOADS_DIR, sub), { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function queryAll<T = Record<string, unknown>>(
  sql: string,
  ...params: SQLInputValue[]
): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function queryOne<T = Record<string, unknown>>(
  sql: string,
  ...params: SQLInputValue[]
): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function execute(
  sql: string,
  ...params: SQLInputValue[]
): { changes: number; lastInsertRowid: number } {
  const result = db.prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export function runTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = fn();
    db.exec('COMMIT');
    return value;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
