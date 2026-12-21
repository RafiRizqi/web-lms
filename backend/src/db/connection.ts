import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { Pool, types, type PoolClient } from '@neondatabase/serverless';

// Ensure BIGINT (COUNT(*)) and NUMERIC (SUM/AVG) parse to JS numbers cleanly
types.setTypeParser(20, (val) => Number(val));
types.setTypeParser(1700, (val) => Number(val));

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

export type DatabaseMode = 'neon-postgres' | 'sqlite';

function resolvePostgresUrl(): string | null {
  const url = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    ''
  ).trim();
  return url.length > 0 ? url : null;
}

export function getDatabaseMode(): DatabaseMode {
  return resolvePostgresUrl() ? 'neon-postgres' : 'sqlite';
}

let pgPool: Pool | null = null;
let sqliteDb: DatabaseSync | null = null;
const txContext = new AsyncLocalStorage<PoolClient>();

function getPgPool(): Pool {
  if (!pgPool) {
    const connectionString = resolvePostgresUrl();
    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured for Postgres mode.');
    }
    pgPool = new Pool({ connectionString });
  }
  return pgPool;
}

function getSqliteDb(): DatabaseSync {
  if (!sqliteDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    sqliteDb = new DatabaseSync(DB_PATH);
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
  }
  return sqliteDb;
}

/**
 * Converts positional `?` placeholders to PostgreSQL `$1, $2, ...` while
 * ignoring `?` inside single-quoted string literals (`'...'` with `''` escapes).
 */
export function convertPlaceholdersToPg(sql: string): string {
  let out = '';
  let idx = 0;
  let inString = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inString && sql[i + 1] === "'") {
        out += "'";
        i++;
      } else {
        inString = !inString;
      }
      continue;
    }
    if (ch === '?' && !inString) {
      idx++;
      out += `$${idx}`;
      continue;
    }
    out += ch;
  }

  return out;
}

export async function execDDL(statements: string[]): Promise<void> {
  if (getDatabaseMode() === 'neon-postgres') {
    const client = txContext.getStore();
    const runner = client ?? getPgPool();
    for (const stmt of statements) {
      const trimmed = stmt.trim();
      if (trimmed) {
        await runner.query(trimmed);
      }
    }
    return;
  }

  const db = getSqliteDb();
  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (trimmed) {
      db.exec(trimmed);
    }
  }
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  ...params: SQLInputValue[]
): Promise<T[]> {
  if (getDatabaseMode() === 'neon-postgres') {
    const pgSql = convertPlaceholdersToPg(sql);
    const runner = txContext.getStore() ?? getPgPool();
    const res = await runner.query(pgSql, params);
    return res.rows as T[];
  }
  return getSqliteDb().prepare(sql).all(...params) as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  ...params: SQLInputValue[]
): Promise<T | undefined> {
  if (getDatabaseMode() === 'neon-postgres') {
    const pgSql = convertPlaceholdersToPg(sql);
    const runner = txContext.getStore() ?? getPgPool();
    const res = await runner.query(pgSql, params);
    return res.rows[0] as T | undefined;
  }
  return getSqliteDb().prepare(sql).get(...params) as T | undefined;
}

export async function execute(
  sql: string,
  ...params: SQLInputValue[]
): Promise<{ changes: number; lastInsertRowid: number }> {
  if (getDatabaseMode() === 'neon-postgres') {
    let pgSql = convertPlaceholdersToPg(sql).trim();
    const isInsert = /^INSERT\b/i.test(pgSql);
    const hasReturning = /\bRETURNING\b/i.test(pgSql);
    const hasConflictDoNothing = /\bON\s+CONFLICT\b[\s\S]*\bDO\s+NOTHING\b/i.test(pgSql);
    if (isInsert && !hasReturning && !hasConflictDoNothing) {
      pgSql = `${pgSql.replace(/;+$/, '')} RETURNING id`;
    }
    const runner = txContext.getStore() ?? getPgPool();
    const res = await runner.query(pgSql, params);
    const firstRow = res.rows[0] as { id?: number | string } | undefined;
    return {
      changes: res.rowCount ?? 0,
      lastInsertRowid: firstRow?.id !== undefined ? Number(firstRow.id) : 0,
    };
  }

  const result = getSqliteDb().prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export async function runTransaction<T>(fn: () => Promise<T>): Promise<T> {
  if (getDatabaseMode() === 'neon-postgres') {
    if (txContext.getStore()) {
      return fn();
    }
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const value = await txContext.run(client, fn);
      await client.query('COMMIT');
      return value;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback failure on broken socket
      }
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = await fn();
    db.exec('COMMIT');
    return value;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export async function getSqliteTableColumns(tableName: string): Promise<string[]> {
  if (getDatabaseMode() !== 'sqlite') return [];
  const rows = getSqliteDb()
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name: string }>;
  return rows.map((r) => r.name);
}
