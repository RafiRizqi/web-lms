import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, hashPassword, parseJsonBody, verifyPassword } from "@/lib/auth";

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
    if (newPassword.length < 8) {
      return NextResponse.json({ error: "Kata sandi baru minimal 8 karakter." }, { status: 400 });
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
      prisma.session.deleteMany({
        where: { userId: session.user.id, token: { not: session.token } },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
