import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { assertTeacherOwnsCourse, requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const auth = await requirePermission("schedules:manage_own");
  if (!auth.ok) return auth.response;

  try {
    const body = await parseJsonBody(req);
    const courseId = String(body.courseId || "").trim();
    const title = String(body.title || "").trim();
    const day = String(body.day || "").trim() || "09";
    const month = String(body.month || "").trim().toUpperCase() || "DES";
    const timeLabel = String(body.timeLabel || "").trim() || "14.00 WIB";
    const type = String(body.type || "").trim() || "Klinik";

    if (!title) return NextResponse.json({ error: "Judul jadwal wajib diisi." }, { status: 400 });
    const owned = await assertTeacherOwnsCourse(auth.session.user.id, courseId);
    if (!owned.ok) return owned.response;
    const cls = owned.course;

    const tone = type === "Diskusi" ? "amber" : type === "Review" ? "indigo" : "teal";
    const id = `sch-${crypto.randomBytes(5).toString("hex")}`;
    await prisma.schedule.create({
      data: {
        id,
        courseId: cls.id,
        day: day.slice(0, 2).padStart(2, "0"),
        month: month.slice(0, 3),
        title,
        timeLabel,
        type,
        tone,
      },
    });
    emitRealtimeUpdate("schedule");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
