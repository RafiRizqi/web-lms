import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { queryOne } from '../db/connection.js';
import type { AuthUser, UserRole } from '../types.js';

const IS_PROD = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;
  if (IS_PROD) {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }
  return 'rafihub-dev-secret-local-only';
}

const JWT_SECRET = resolveJwtSecret();
export const SESSION_COOKIE_NAME = 'rafihub_session';

interface TokenPayload {
  userId: number;
  role: UserRole;
  tokenVersion: number;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawVal);
    } catch {
      result[name] = rawVal;
    }
  }
  return result;
}

export function setSessionCookie(res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=604800',
  ];
  if (IS_PROD) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (IS_PROD) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function signToken(user: AuthUser, tokenVersion: number): string {
  return jwt.sign(
    { userId: user.id, role: user.role, tokenVersion } satisfies TokenPayload,
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  const header = req.headers.authorization;
  let token = '';

  if (cookieToken) {
    token = cookieToken;
  } else if (header && header.startsWith('Bearer ')) {
    token = header.slice(7).trim();
  }

  if (!token) {
    res.status(401).json({ error: 'Sesi login diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    const row = await queryOne<{
      id: number;
      identifier: string;
      full_name: string;
      role: UserRole;
      email: string | null;
      is_active: number;
      token_version: number;
    }>(
      'SELECT id, identifier, full_name, role, email, is_active, token_version FROM users WHERE id = ?',
      decoded.userId,
    );

    if (!row || row.is_active !== 1 || decoded.tokenVersion !== row.token_version) {
      res
        .status(401)
        .json({ error: 'Sesi telah kedaluwarsa atau dicabut. Silakan masuk kembali.' });
      return;
    }

    req.user = {
      id: row.id,
      identifier: row.identifier,
      fullName: row.full_name,
      role: row.role,
      email: row.email,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sesi telah kedaluwarsa. Silakan masuk kembali.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin untuk mengakses fitur ini.' });
      return;
    }
    next();
  };
}

export async function canManageClass(user: AuthUser, classId: number): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  const row = await queryOne<{ id: number }>(
    'SELECT id FROM classes WHERE id = ? AND teacher_id = ?',
    classId,
    user.id,
  );
  return Boolean(row);
}

export async function canAccessClass(user: AuthUser, classId: number): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role === 'teacher') {
    return canManageClass(user, classId);
  }
  const enrollment = await queryOne<{ id: number }>(
    'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
    classId,
    user.id,
  );
  return Boolean(enrollment);
}
