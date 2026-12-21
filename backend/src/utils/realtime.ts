import type { Response } from 'express';
import { queryAll, queryOne } from '../db/connection.js';

const clientsByUser = new Map<number, Set<Response>>();

function formatSseMessage(eventName: string, payload: unknown): string {
  return `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
}

export function registerSseClient(userId: number, res: Response): () => void {
  let set = clientsByUser.get(userId);
  if (!set) {
    set = new Set();
    clientsByUser.set(userId, set);
  }
  set.add(res);

  res.write(formatSseMessage('connected', { userId, connectedAt: new Date().toISOString() }));

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  return () => {
    clearInterval(heartbeat);
    const current = clientsByUser.get(userId);
    if (current) {
      current.delete(res);
      if (current.size === 0) {
        clientsByUser.delete(userId);
      }
    }
  };
}

export function emitToUsers(
  userIds: number[],
  eventName: string,
  payload: Record<string, unknown>,
): void {
  const uniqueIds = Array.from(new Set(userIds));
  const message = formatSseMessage(eventName, payload);

  for (const userId of uniqueIds) {
    const sockets = clientsByUser.get(userId);
    if (!sockets) continue;
    for (const res of sockets) {
      try {
        res.write(message);
      } catch {
        sockets.delete(res);
      }
    }
  }
}

export async function getClassAudienceIds(classId: number): Promise<number[]> {
  const cls = await queryOne<{ teacher_id: number }>(
    'SELECT teacher_id FROM classes WHERE id = ?',
    classId,
  );
  const students = await queryAll<{ student_id: number }>(
    'SELECT student_id FROM class_enrollments WHERE class_id = ?',
    classId,
  );
  const admins = await queryAll<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' AND is_active = 1",
  );

  const ids: number[] = [];
  if (cls) ids.push(cls.teacher_id);
  for (const s of students) ids.push(s.student_id);
  for (const a of admins) ids.push(a.id);
  return Array.from(new Set(ids));
}

export async function emitToClass(
  classId: number,
  eventName: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const audience = await getClassAudienceIds(classId);
  emitToUsers(audience, eventName, { classId, ...payload });
}

export function emitToAll(eventName: string, payload: Record<string, unknown>): void {
  const message = formatSseMessage(eventName, payload);
  for (const [, sockets] of clientsByUser) {
    for (const res of sockets) {
      try {
        res.write(message);
      } catch {
        sockets.delete(res);
      }
    }
  }
}
