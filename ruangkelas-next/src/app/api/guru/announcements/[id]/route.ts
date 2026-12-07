import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertTeacherOwnsAnnouncement, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("announcements:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const annId = Number(id);
  if (!Number.isInteger(annId)) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const owned = await assertTeacherOwnsAnnouncement(auth.session.user.id, annId);
  if (!owned.ok) return owned.response;

  await prisma.announcement.delete({ where: { id: annId } });
  emitRealtimeUpdate("announcement");
  return NextResponse.json({ ok: true });
}
