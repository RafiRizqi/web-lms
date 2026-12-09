import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/rbac";
import { SAFE_MIME_BY_EXT } from "@/lib/security";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "submissions");

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const sub = await prisma.submission.findUnique({
    where: { id },
    include: {
      assignment: {
        include: {
          course: { select: { id: true, teacherId: true } },
        },
      },
    },
  });

  if (!sub || !sub.filePath) {
    return NextResponse.json({ error: "File pengumpulan tidak ditemukan." }, { status: 404 });
  }

  const isAdmin = hasPermission(session.user.role, "courses:moderate_all");
  const isCourseTeacher =
    hasPermission(session.user.role, "submissions:grade_own") &&
    sub.assignment.course.teacherId === session.user.id;
  let isEnrolledOwner = false;
  if (hasPermission(session.user.role, "assignments:submit_own") && sub.studentId === session.user.id) {
    const enrolled = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: sub.assignment.course.id, studentId: session.user.id } },
      select: { courseId: true },
    });
    isEnrolledOwner = Boolean(enrolled);
  }

  if (!isEnrolledOwner && !isCourseTeacher && !isAdmin) {
    return NextResponse.json({ error: "Anda tidak memiliki izin mengakses file ini." }, { status: 403 });
  }

  try {
    const safeStoredName = path.basename(sub.filePath);
    const fullPath = path.join(UPLOAD_DIR, safeStoredName);
    const bytes = await fs.readFile(fullPath);
    const downloadName = (sub.fileName || safeStoredName).replace(/["\r\n]/g, "_");
    const ext = path.extname(safeStoredName).toLowerCase();
    const safeMime = SAFE_MIME_BY_EXT[ext] ?? "application/octet-stream";

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": safeMime,
        "Content-Disposition": `attachment; filename="${downloadName}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak tersedia di server." }, { status: 404 });
  }
}
