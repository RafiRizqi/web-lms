import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertTeacherOwnsSchedule, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("schedules:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsSchedule(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  await prisma.schedule.delete({ where: { id } });
  emitRealtimeUpdate("schedule");
  return NextResponse.json({ ok: true });
}
