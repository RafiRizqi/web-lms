import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { assertTeacherOwnsCourse, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const auth = await requirePermission("announcements:manage_own");
  if (!auth.ok) return auth.response;

  try {
    const body = await parseJsonBody(req);
    const courseId = String(body.courseId || "").trim();
    const message = String(body.message || "").trim();
    if (!message) return NextResponse.json({ error: "Isi pengumuman tidak boleh kosong." }, { status: 400 });

    const owned = await assertTeacherOwnsCourse(auth.session.user.id, courseId);
    if (!owned.ok) return owned.response;

    await prisma.announcement.create({
      data: { courseId: owned.course.id, authorId: auth.session.user.id, message, createdAt: formatNowId() },
    });
    emitRealtimeUpdate("announcement");
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
