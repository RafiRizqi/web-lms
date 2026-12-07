import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("courses:moderate_all");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await prisma.assignment.delete({ where: { id } }).catch(() => null);
  emitRealtimeUpdate("assignment");
  return NextResponse.json({ ok: true });
}
