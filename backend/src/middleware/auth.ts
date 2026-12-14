import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { queryOne } from '../db/connection.js';
import type { AuthUser, UserRole } from '../types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'rafihub-dev-secret-change-in-production';

interface TokenPayload {
  userId: number;
  role: UserRole;
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ userId: user.id, role: user.role } satisfies TokenPayload, JWT_SECRET, {
    expiresIn: '7d',
  });
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  let token = '';

  if (header && header.startsWith('Bearer ')) {
    token = header.slice(7).trim();
  } else if (typeof req.query.token === 'string' && req.query.token.trim()) {
    // Supported for direct browser file downloads and CSV exports
    token = req.query.token.trim();
  }

  if (!token) {
    res.status(401).json({ error: 'Sesi login diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    const row = queryOne<{
      id: number;
      identifier: string;
      full_name: string;
      role: UserRole;
      email: string | null;
      is_active: number;
    }>(
      'SELECT id, identifier, full_name, role, email, is_active FROM users WHERE id = ?',
      decoded.userId,
    );

    if (!row || row.is_active !== 1) {
      res.status(401).json({ error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' });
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

export function canManageClass(user: AuthUser, classId: number): boolean {
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  const row = queryOne<{ id: number }>(
    'SELECT id FROM classes WHERE id = ? AND teacher_id = ?',
    classId,
    user.id,
  );
  return Boolean(row);
}

export function canAccessClass(user: AuthUser, classId: number): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'teacher') {
    return canManageClass(user, classId);
  }
  const enrollment = queryOne<{ id: number }>(
    'SELECT id FROM class_enrollments WHERE class_id = ? AND student_id = ?',
    classId,
    user.id,
  );
  return Boolean(enrollment);
}
