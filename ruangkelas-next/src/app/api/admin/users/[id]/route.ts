import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, parseJsonBody } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";
import { isValidEmail, MAX_PASSWORD_LENGTH } from "@/lib/security";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("users:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
  if (!targetUser) return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });

  try {
    const body = await parseJsonBody(req);
    const email = String(body.email !== undefined ? body.email : targetUser.email).trim().toLowerCase();
    const role = String(body.role !== undefined ? body.role : targetUser.role).trim().toLowerCase();
    const name = String(body.name !== undefined ? body.name : targetUser.name).trim();
    const fullName = String(body.fullName !== undefined ? body.fullName : targetUser.fullName).trim();
    const title = String(body.title !== undefined ? body.title : targetUser.title).trim();
    const newPassword = String(body.password || "");

    if (!isValidEmail(email)) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
    if (!["admin", "guru", "siswa"].includes(role)) {
      return NextResponse.json({ error: "Peran harus admin, guru, atau siswa." }, { status: 400 });
    }
    if (!name || !fullName) return NextResponse.json({ error: "Nama wajib diisi." }, { status: 400 });

    if (targetUser.role === "admin" && role !== "admin") {
      const adminCnt = await prisma.user.count({ where: { role: "admin" } });
      if (adminCnt <= 1) {
        return NextResponse.json({ error: "Minimal harus tersisa 1 akun admin di sistem." }, { status: 400 });
      }
    }

    if (targetUser.role === "guru" && role !== "guru") {
      const taught = await prisma.course.count({ where: { teacherId: targetId } });
      if (taught > 0) {
        return NextResponse.json(
          { error: `Pengguna ini masih menjadi pengajar di ${taught} kelas. Pindahkan pengajar kelas terlebih dahulu.` },
          { status: 400 }
        );
      }
    }

    const dup = await prisma.user.findFirst({ where: { email, id: { not: targetId } } });
    if (dup) return NextResponse.json({ error: "Email sudah dipakai pengguna lain." }, { status: 409 });

    if (newPassword && (newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH)) {
      return NextResponse.json({ error: `Kata sandi baru harus 8–${MAX_PASSWORD_LENGTH} karakter.` }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: targetId },
      data: {
        email,
        role,
        name,
        fullName,
        title,
        ...(newPassword ? { passwordHash: hashPassword(newPassword) } : {}),
      },
    });

    if (targetUser.role === "siswa" && role !== "siswa") {
      await prisma.enrollment.deleteMany({ where: { studentId: targetId } });
    }
    if (newPassword || role !== targetUser.role) {
      await prisma.session.deleteMany({ where: { userId: targetId } });
    }

    emitRealtimeUpdate("user");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("users:manage");
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  if (targetId === session.user.id) {
    return NextResponse.json({ error: "Anda tidak dapat menghapus akun yang sedang digunakan." }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
  if (!targetUser) return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });

  const taught = await prisma.course.count({ where: { teacherId: targetId } });
  if (taught > 0) {
    return NextResponse.json(
      { error: `Pengguna ini masih menjadi pengajar di ${taught} kelas. Pindahkan pengajar kelas terlebih dahulu.` },
      { status: 400 }
    );
  }

  await prisma.user.delete({ where: { id: targetId } });
  emitRealtimeUpdate("user");
  return NextResponse.json({ ok: true });
}
