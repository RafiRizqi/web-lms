import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; studentId: string }> }
) {
  const auth = await requirePermission("courses:moderate_all");
  if (!auth.ok) return auth.response;

  const { id: courseId, studentId } = await context.params;
  const stId = Number(studentId);
  if (!Number.isInteger(stId)) return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });

  await prisma.enrollment
    .delete({ where: { courseId_studentId: { courseId, studentId: stId } } })
    .catch(() => null);
  emitRealtimeUpdate("enrollment");
  return NextResponse.json({ ok: true });
}
