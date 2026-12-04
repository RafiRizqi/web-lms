import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { formatNowId } from "@/lib/format";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "guru") return NextResponse.json({ error: "Khusus peran guru." }, { status: 403 });

  try {
    const body = await parseJsonBody(req);
    const courseId = String(body.courseId || "").trim();
    const message = String(body.message || "").trim();
    if (!message) return NextResponse.json({ error: "Isi pengumuman tidak boleh kosong." }, { status: 400 });

    const cls = await prisma.course.findFirst({ where: { id: courseId, teacherId: session.user.id } });
    if (!cls) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

    await prisma.announcement.create({
      data: { courseId: cls.id, authorId: session.user.id, message, createdAt: formatNowId() },
    });
    emitRealtimeUpdate("announcement");
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
