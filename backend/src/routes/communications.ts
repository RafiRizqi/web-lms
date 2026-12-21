import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db/connection.js';
import { authenticate, canAccessClass, canManageClass } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';
import { createNotifications, getClassStudentIds } from '../utils/notify.js';
import { emitToAll, emitToClass, emitToUsers, registerSseClient } from '../utils/realtime.js';

export const communicationsRouter = Router();

communicationsRouter.use(authenticate);

// ---- REALTIME SSE STREAM ----

communicationsRouter.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const cleanup = registerSseClient(req.user!.id, res);
  let vercelTimer: ReturnType<typeof setTimeout> | null = null;

  if (process.env.VERCEL === '1') {
    // Gracefully close before Hobby 300s limit so EventSource reconnects cleanly
    vercelTimer = setTimeout(() => {
      cleanup();
      if (!res.writableEnded) {
        res.end();
      }
    }, 240_000);
  }

  req.on('close', () => {
    if (vercelTimer) clearTimeout(vercelTimer);
    cleanup();
  });
});

// ---- ANNOUNCEMENTS ----

communicationsRouter.get(
  '/announcements',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const scopeFilter = typeof req.query.scope === 'string' ? req.query.scope : '';
    const classIdFilter = req.query.classId ? Number(req.query.classId) : null;

    if (classIdFilter && Number.isInteger(classIdFilter)) {
      if (!(await canAccessClass(user, classIdFilter))) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke pengumuman kelas ini.' });
        return;
      }
      const items = await queryAll(
        `SELECT a.*, u.full_name AS author_name, u.role AS author_role, c.name AS class_name
         FROM announcements a
         JOIN users u ON u.id = a.created_by
         LEFT JOIN classes c ON c.id = a.class_id
         WHERE a.scope = 'class' AND a.class_id = ?
         ORDER BY a.created_at DESC`,
        classIdFilter,
      );
      res.json({ announcements: items });
      return;
    }

    if (scopeFilter === 'school') {
      const items = await queryAll(
        `SELECT a.*, u.full_name AS author_name, u.role AS author_role, NULL AS class_name
         FROM announcements a
         JOIN users u ON u.id = a.created_by
         WHERE a.scope = 'school'
         ORDER BY a.created_at DESC`,
      );
      res.json({ announcements: items });
      return;
    }

    if (user.role === 'admin') {
      const items = await queryAll(
        `SELECT a.*, u.full_name AS author_name, u.role AS author_role, c.name AS class_name
         FROM announcements a
         JOIN users u ON u.id = a.created_by
         LEFT JOIN classes c ON c.id = a.class_id
         ORDER BY a.created_at DESC`,
      );
      res.json({ announcements: items });
      return;
    }

    let myClassIds: number[] = [];
    if (user.role === 'teacher') {
      myClassIds = (
        await queryAll<{ id: number }>('SELECT id FROM classes WHERE teacher_id = ?', user.id)
      ).map((r) => r.id);
    } else {
      myClassIds = (
        await queryAll<{ class_id: number }>(
          'SELECT class_id FROM class_enrollments WHERE student_id = ?',
          user.id,
        )
      ).map((r) => r.class_id);
    }

    if (myClassIds.length === 0) {
      const items = await queryAll(
        `SELECT a.*, u.full_name AS author_name, u.role AS author_role, NULL AS class_name
         FROM announcements a
         JOIN users u ON u.id = a.created_by
         WHERE a.scope = 'school'
         ORDER BY a.created_at DESC`,
      );
      res.json({ announcements: items });
      return;
    }

    const placeholders = myClassIds.map(() => '?').join(',');
    const items = await queryAll(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role, c.name AS class_name
       FROM announcements a
       JOIN users u ON u.id = a.created_by
       LEFT JOIN classes c ON c.id = a.class_id
       WHERE a.scope = 'school' OR a.class_id IN (${placeholders})
       ORDER BY a.created_at DESC`,
      ...myClassIds,
    );
    res.json({ announcements: items });
  }),
);

communicationsRouter.post(
  '/announcements',
  asyncHandler(async (req, res) => {
    const scope = req.body?.scope === 'school' ? 'school' : 'class';
    const classId = req.body?.classId ? Number(req.body.classId) : null;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';

    if (!title || !body) {
      res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
      return;
    }

    if (title.length > 200 || body.length > 10000) {
      res
        .status(400)
        .json({ error: 'Judul maksimal 200 karakter dan isi pengumuman maksimal 10000 karakter.' });
      return;
    }

    if (scope === 'school') {
      if (req.user!.role !== 'admin') {
        res.status(403).json({ error: 'Hanya Admin yang dapat membuat pengumuman sekolah.' });
        return;
      }

      const inserted = await execute(
        `INSERT INTO announcements (scope, class_id, title, body, created_by)
         VALUES ('school', NULL, ?, ?, ?)`,
        title,
        body,
        req.user!.id,
      );

      const allUsers = (
        await queryAll<{ id: number }>(
          'SELECT id FROM users WHERE is_active = 1 AND id != ?',
          req.user!.id,
        )
      ).map((u) => u.id);
      await createNotifications(
        allUsers,
        'announcement',
        `Pengumuman Sekolah: ${title}`,
        body.slice(0, 120),
        '/pengumuman',
      );

      const created = await queryOne(
        `SELECT a.*, u.full_name AS author_name, u.role AS author_role
         FROM announcements a JOIN users u ON u.id = a.created_by WHERE a.id = ?`,
        inserted.lastInsertRowid,
      );
      emitToAll('announcement:updated', { scope: 'school', classId: null, action: 'created' });
      res.status(201).json({ announcement: created });
      return;
    }

    if (!classId || !Number.isInteger(classId) || !(await canManageClass(req.user!, classId))) {
      res
        .status(403)
        .json({ error: 'Hanya Guru pengampu atau Admin yang dapat membuat pengumuman kelas.' });
      return;
    }

    const inserted = await execute(
      `INSERT INTO announcements (scope, class_id, title, body, created_by)
       VALUES ('class', ?, ?, ?, ?)`,
      classId,
      title,
      body,
      req.user!.id,
    );

    const cls = await queryOne<{ name: string }>('SELECT name FROM classes WHERE id = ?', classId);
    const studentIds = await getClassStudentIds(classId);
    await createNotifications(
      studentIds,
      'announcement',
      `Pengumuman ${cls?.name || 'Kelas'}: ${title}`,
      body.slice(0, 120),
      `/kelas/${classId}?tab=pengumuman`,
    );

    const created = await queryOne(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role, c.name AS class_name
       FROM announcements a
       JOIN users u ON u.id = a.created_by
       LEFT JOIN classes c ON c.id = a.class_id
       WHERE a.id = ?`,
      inserted.lastInsertRowid,
    );
    await emitToClass(classId, 'announcement:updated', { scope: 'class', action: 'created' });
    res.status(201).json({ announcement: created });
  }),
);

communicationsRouter.delete(
  '/announcements/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{
      id: number;
      scope: string;
      class_id: number | null;
      created_by: number;
    }>('SELECT id, scope, class_id, created_by FROM announcements WHERE id = ?', id);

    if (!existing) {
      res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
      return;
    }

    const allowed =
      req.user!.role === 'admin' ||
      existing.created_by === req.user!.id ||
      (existing.class_id !== null && (await canManageClass(req.user!, existing.class_id)));

    if (!allowed) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus pengumuman ini.' });
      return;
    }

    await execute('DELETE FROM announcements WHERE id = ?', id);
    if (existing.scope === 'school') {
      emitToAll('announcement:updated', { scope: 'school', classId: null, action: 'deleted' });
    } else if (existing.class_id !== null) {
      await emitToClass(existing.class_id, 'announcement:updated', {
        scope: 'class',
        action: 'deleted',
      });
    }
    res.json({ message: 'Pengumuman berhasil dihapus.' });
  }),
);

// ---- COMMENTS (DISKUSI MATERI & TUGAS) ----

async function resolveCommentTarget(
  targetType: string,
  targetId: number,
): Promise<{ classId: number; title: string; teacherId: number; tab: string } | null> {
  if (targetType === 'material') {
    const row = await queryOne<{ class_id: number; title: string; teacher_id: number }>(
      `SELECT m.class_id, m.title, c.teacher_id
       FROM materials m JOIN classes c ON c.id = m.class_id
       WHERE m.id = ?`,
      targetId,
    );
    return row
      ? { classId: row.class_id, title: row.title, teacherId: row.teacher_id, tab: 'pertemuan' }
      : null;
  }
  if (targetType === 'assignment') {
    const row = await queryOne<{ class_id: number; title: string; teacher_id: number }>(
      `SELECT a.class_id, a.title, c.teacher_id
       FROM assignments a JOIN classes c ON c.id = a.class_id
       WHERE a.id = ?`,
      targetId,
    );
    return row
      ? { classId: row.class_id, title: row.title, teacherId: row.teacher_id, tab: 'tugas' }
      : null;
  }
  return null;
}

communicationsRouter.get(
  '/comments',
  asyncHandler(async (req, res) => {
    const targetType = typeof req.query.targetType === 'string' ? req.query.targetType : '';
    const targetId = Number(req.query.targetId);

    if (!['material', 'assignment'].includes(targetType) || !Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Parameter target diskusi tidak valid.' });
      return;
    }

    const target = await resolveCommentTarget(targetType, targetId);
    if (!target) {
      res.status(404).json({ error: 'Konten diskusi tidak ditemukan.' });
      return;
    }

    if (!(await canAccessClass(req.user!, target.classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke diskusi ini.' });
      return;
    }

    const comments = await queryAll(
      `SELECT cm.*, u.full_name AS author_name, u.role AS author_role, u.identifier AS author_identifier
       FROM comments cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.target_type = ? AND cm.target_id = ?
       ORDER BY cm.created_at ASC`,
      targetType,
      targetId,
    );
    res.json({ comments });
  }),
);

communicationsRouter.post(
  '/comments',
  asyncHandler(async (req, res) => {
    const targetType = typeof req.body?.targetType === 'string' ? req.body.targetType : '';
    const targetId = Number(req.body?.targetId);
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';

    if (!['material', 'assignment'].includes(targetType) || !Number.isInteger(targetId) || !body) {
      res.status(400).json({ error: 'Isi komentar tidak boleh kosong.' });
      return;
    }

    if (body.length > 4000) {
      res.status(400).json({ error: 'Komentar maksimal 4000 karakter.' });
      return;
    }

    const target = await resolveCommentTarget(targetType, targetId);
    if (!target) {
      res.status(404).json({ error: 'Konten diskusi tidak ditemukan.' });
      return;
    }

    if (!(await canAccessClass(req.user!, target.classId))) {
      res.status(403).json({ error: 'Anda tidak terdaftar di kelas ini.' });
      return;
    }

    const inserted = await execute(
      `INSERT INTO comments (target_type, target_id, user_id, body)
       VALUES (?, ?, ?, ?)`,
      targetType,
      targetId,
      req.user!.id,
      body,
    );

    const recipients =
      req.user!.role === 'student' ? [target.teacherId] : await getClassStudentIds(target.classId);

    await createNotifications(
      recipients.filter((id) => id !== req.user!.id),
      'comment',
      `Diskusi baru di ${target.title}`,
      `${req.user!.fullName}: ${body.slice(0, 100)}`,
      `/kelas/${target.classId}?tab=${target.tab}`,
    );

    const created = await queryOne(
      `SELECT cm.*, u.full_name AS author_name, u.role AS author_role, u.identifier AS author_identifier
       FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.id = ?`,
      inserted.lastInsertRowid,
    );
    await emitToClass(target.classId, 'comment:updated', {
      targetType,
      targetId,
      action: 'created',
      comment: created,
    });
    res.status(201).json({ comment: created });
  }),
);

communicationsRouter.delete(
  '/comments/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne<{
      id: number;
      user_id: number;
      target_type: string;
      target_id: number;
    }>('SELECT id, user_id, target_type, target_id FROM comments WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Komentar tidak ditemukan.' });
      return;
    }

    const target = await resolveCommentTarget(existing.target_type, existing.target_id);
    const allowed =
      req.user!.role === 'admin' ||
      existing.user_id === req.user!.id ||
      (target !== null && (await canManageClass(req.user!, target.classId)));

    if (!allowed) {
      res.status(403).json({ error: 'Anda tidak memiliki izin menghapus komentar ini.' });
      return;
    }

    await execute('DELETE FROM comments WHERE id = ?', id);
    if (target) {
      await emitToClass(target.classId, 'comment:updated', {
        targetType: existing.target_type,
        targetId: existing.target_id,
        action: 'deleted',
        commentId: id,
      });
    }
    res.json({ message: 'Komentar berhasil dihapus.' });
  }),
);

// ---- NOTIFICATIONS ----

communicationsRouter.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const notifications = await queryAll(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY is_read ASC, created_at DESC
       LIMIT 40`,
      req.user!.id,
    );
    const unread = await queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      req.user!.id,
    );
    res.json({ notifications, unreadCount: unread?.count ?? 0 });
  }),
);

communicationsRouter.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID notifikasi tidak valid.' });
      return;
    }
    await execute(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      id,
      req.user!.id,
    );
    const unread = await queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      req.user!.id,
    );
    const unreadCount = unread?.count ?? 0;
    emitToUsers([req.user!.id], 'notification:updated', {
      action: 'read',
      notificationId: id,
      unreadCount,
    });
    res.json({ message: 'Notifikasi ditandai sudah dibaca.', unreadCount });
  }),
);

communicationsRouter.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await execute(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
      req.user!.id,
    );
    emitToUsers([req.user!.id], 'notification:updated', {
      action: 'read-all',
      unreadCount: 0,
    });
    res.json({ message: 'Semua notifikasi ditandai sudah dibaca.', unreadCount: 0 });
  }),
);

communicationsRouter.delete(
  '/notifications',
  asyncHandler(async (req, res) => {
    await execute('DELETE FROM notifications WHERE user_id = ?', req.user!.id);
    emitToUsers([req.user!.id], 'notification:updated', {
      action: 'cleared',
      unreadCount: 0,
    });
    res.json({ message: 'Semua notifikasi berhasil dibersihkan.', unreadCount: 0 });
  }),
);

communicationsRouter.delete(
  '/notifications/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID notifikasi tidak valid.' });
      return;
    }
    await execute('DELETE FROM notifications WHERE id = ? AND user_id = ?', id, req.user!.id);
    const unread = await queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      req.user!.id,
    );
    const unreadCount = unread?.count ?? 0;
    emitToUsers([req.user!.id], 'notification:updated', {
      action: 'deleted',
      notificationId: id,
      unreadCount,
    });
    res.json({ message: 'Notifikasi dihapus.', unreadCount });
  }),
);
