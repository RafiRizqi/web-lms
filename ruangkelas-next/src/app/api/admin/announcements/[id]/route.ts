import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("courses:moderate_all");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const annId = Number(id);
  if (!Number.isInteger(annId)) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  await prisma.announcement.delete({ where: { id: annId } }).catch(() => null);
  emitRealtimeUpdate("announcement");
  return NextResponse.json({ ok: true });
}
