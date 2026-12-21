import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { execute, queryOne } from '../db/connection.js';
import {
  authenticate,
  clearSessionCookie,
  setSessionCookie,
  signToken,
} from '../middleware/auth.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils/errors.js';
import type { UserRole } from '../types.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginRateLimiter,
  asyncHandler(async (req, res) => {
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'NIS/NIP atau username dan kata sandi wajib diisi.' });
      return;
    }

    const userRow = await queryOne<{
      id: number;
      identifier: string;
      full_name: string;
      role: UserRole;
      email: string | null;
      password_hash: string;
      is_active: number;
      token_version: number;
    }>(
      `SELECT id, identifier, full_name, role, email, password_hash, is_active, token_version
       FROM users
       WHERE LOWER(identifier) = LOWER(?)`,
      identifier,
    );

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'NIS/NIP/username atau kata sandi tidak sesuai.' });
      return;
    }

    if (userRow.is_active !== 1) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan. Hubungi Admin sekolah.' });
      return;
    }

    const user = {
      id: userRow.id,
      identifier: userRow.identifier,
      fullName: userRow.full_name,
      role: userRow.role,
      email: userRow.email,
    };

    const token = signToken(user, userRow.token_version);
    setSessionCookie(res, token);
    res.json({ user });
  }),
);

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Berhasil keluar dari RafiHub.' });
});

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const unread = await queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      req.user!.id,
    );
    res.json({
      user: req.user,
      unreadNotifications: unread?.count ?? 0,
    });
  }),
);

authRouter.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Kata sandi saat ini dan kata sandi baru wajib diisi.' });
      return;
    }

    if (newPassword.trim().length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter (bukan hanya spasi).' });
      return;
    }

    const row = await queryOne<{ password_hash: string; token_version: number }>(
      'SELECT password_hash, token_version FROM users WHERE id = ?',
      req.user!.id,
    );

    if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }

    const hash = bcrypt.hashSync(newPassword, 10);
    const nextVersion = row.token_version + 1;
    await execute(
      'UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?',
      hash,
      nextVersion,
      req.user!.id,
    );

    const refreshedToken = signToken(req.user!, nextVersion);
    setSessionCookie(res, refreshedToken);

    res.json({
      message: 'Kata sandi berhasil diperbarui. Sesi lama pada perangkat lain telah dicabut.',
    });
  }),
);

authRouter.patch(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const email = emailRaw.length > 0 ? emailRaw : null;

    if (email && (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }

    await execute('UPDATE users SET email = ? WHERE id = ?', email, req.user!.id);
    res.json({
      user: {
        ...req.user!,
        email,
      },
      message: 'Profil berhasil diperbarui.',
    });
  }),
);
