import crypto from "node:crypto";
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
    const title = String(body.title || "").trim();
    const courseId = String(body.courseId || "").trim();
    const dueLabel = String(body.dueLabel || "").trim() || "Rabu · 23.59 WIB";
    const description =
      String(body.description || "").trim() || "Kerjakan tugas ini dan kumpulkan sebelum tenggat waktu.";

    if (!title) return NextResponse.json({ error: "Judul tugas wajib diisi." }, { status: 400 });
    const cls = await prisma.course.findFirst({ where: { id: courseId, teacherId: session.user.id } });
    if (!cls) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

    const id = `tgs-${crypto.randomBytes(5).toString("hex")}`;
    await prisma.assignment.create({
      data: {
        id,
        courseId: cls.id,
        title,
        type: "Tugas",
        description,
        dueLabel,
        createdBy: session.user.id,
        createdAt: formatNowId(),
      },
    });
    emitRealtimeUpdate("assignment");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
