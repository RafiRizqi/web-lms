import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  createSession,
  getCurrentSession,
  hashPassword,
  parseJsonBody,
  verifyPassword,
} from "@/lib/auth";
import { MAX_PASSWORD_LENGTH } from "@/lib/security";

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  try {
    const body = await parseJsonBody(req);
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Kata sandi lama dan baru wajib diisi." }, { status: 400 });
    }
    if (currentPassword.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json({ error: "Kata sandi saat ini tidak sesuai." }, { status: 401 });
    }
    if (newPassword.length < 8 || newPassword.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Kata sandi baru harus 8–${MAX_PASSWORD_LENGTH} karakter.` },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "Kata sandi saat ini tidak sesuai." }, { status: 401 });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: { passwordHash: hashPassword(newPassword) },
      }),
      // Revoke all active sessions including current token prior to issuing rotated session
      prisma.session.deleteMany({
        where: { userId: session.user.id },
      }),
    ]);

    const nextToken = await createSession(session.user.id);
    const res = NextResponse.json({ ok: true });
    attachSessionCookie(res, nextToken, req);
    return res;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
