import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { resolveCourseCategoryVisuals } from "@/lib/category-server";
import { assertTeacherOwnsCourse, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("courses:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsCourse(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title !== undefined ? body.title : owned.course.title).trim();
    const duration = String(body.duration !== undefined ? body.duration : owned.course.duration).trim() || "2 Jam";
    const description =
      String(body.description !== undefined ? body.description : owned.course.description).trim() ||
      owned.course.description;
    const vis = await resolveCourseCategoryVisuals(String(body.category || owned.course.category));

    if (!title) return NextResponse.json({ error: "Judul kelas wajib diisi." }, { status: 400 });

    await prisma.course.update({
      where: { id },
      data: {
        title,
        category: vis.category,
        coverBg: vis.coverBg,
        catColor: vis.catColor,
        motifDesktop: vis.motifDesktop,
        motifMobile: vis.motifMobile,
        icon: vis.icon,
        duration,
        description,
      },
    });

    emitRealtimeUpdate("course");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("courses:manage_own");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const owned = await assertTeacherOwnsCourse(auth.session.user.id, id);
  if (!owned.ok) return owned.response;

  await prisma.course.delete({ where: { id } });
  emitRealtimeUpdate("course");
  return NextResponse.json({ ok: true });
}
