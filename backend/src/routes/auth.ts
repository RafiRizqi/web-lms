import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { execute, queryOne } from '../db/connection.js';
import { authenticate, signToken } from '../middleware/auth.js';
import type { UserRole } from '../types.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!identifier || !password) {
    res.status(400).json({ error: 'NIS/NIP atau username dan kata sandi wajib diisi.' });
    return;
  }

  const userRow = queryOne<{
    id: number;
    identifier: string;
    full_name: string;
    role: UserRole;
    email: string | null;
    password_hash: string;
    is_active: number;
  }>(
    `SELECT id, identifier, full_name, role, email, password_hash, is_active
     FROM users
     WHERE identifier = ?`,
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

  const token = signToken(user);
  res.json({ token, user });
});

authRouter.get('/me', authenticate, (req, res) => {
  const unread = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
    req.user!.id,
  );
  res.json({
    user: req.user,
    unreadNotifications: unread?.count ?? 0,
  });
});

authRouter.post('/change-password', authenticate, (req, res) => {
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: 'Kata sandi saat ini dan kata sandi baru wajib diisi.' });
    return;
  }

  if (newPassword.length < 6) {
    res.status(400).json({ error: 'Kata sandi baru minimal terdiri dari 6 karakter.' });
    return;
  }

  const row = queryOne<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = ?',
    req.user!.id,
  );

  if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
    return;
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  execute('UPDATE users SET password_hash = ? WHERE id = ?', hash, req.user!.id);

  res.json({ message: 'Kata sandi berhasil diperbarui.' });
});

authRouter.patch('/profile', authenticate, (req, res) => {
  const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const email = emailRaw.length > 0 ? emailRaw : null;

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Format alamat email tidak valid.' });
    return;
  }

  execute('UPDATE users SET email = ? WHERE id = ?', email, req.user!.id);
  res.json({
    user: {
      ...req.user!,
      email,
    },
    message: 'Profil berhasil diperbarui.',
  });
});
