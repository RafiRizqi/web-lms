import { execute, queryAll, queryOne } from '../db/connection.js';
import { emitToUsers } from './realtime.js';

export type NotificationType =
  | 'assignment_new'
  | 'assignment_revision'
  | 'attendance_open'
  | 'grade_posted'
  | 'announcement'
  | 'comment'
  | 'quiz_new'
  | 'quiz_graded';

export async function getClassStudentIds(classId: number): Promise<number[]> {
  const rows = await queryAll<{ student_id: number }>(
    'SELECT student_id FROM class_enrollments WHERE class_id = ?',
    classId,
  );
  return rows.map((r) => r.student_id);
}

export async function createNotifications(
  userIds: number[],
  type: NotificationType,
  title: string,
  message: string,
  linkUrl: string,
): Promise<void> {
  const uniqueIds = Array.from(new Set(userIds)).filter((id) => Number.isInteger(id) && id > 0);
  for (const userId of uniqueIds) {
    const inserted = await execute(
      `INSERT INTO notifications (user_id, type, title, message, link_url)
       VALUES (?, ?, ?, ?, ?)`,
      userId,
      type,
      title,
      message,
      linkUrl,
    );
    const unread = await queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      userId,
    );
    emitToUsers([userId], 'notification:new', {
      id: inserted.lastInsertRowid,
      type,
      title,
      message,
      linkUrl,
      unreadCount: unread?.count ?? 1,
    });
  }
}
