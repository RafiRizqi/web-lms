import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, hashPassword, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

const DEFAULT_TITLES: Record<string, string> = {
  admin: "Admin · Pengelola Sistem",
  guru: "Guru · Pengajar Aktif",
  siswa: "Siswa · Angkatan 2026",
};

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Khusus peran admin." }, { status: 403 });

  try {
    const body = await parseJsonBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const fullName = String(body.fullName || "").trim() || name;
    const title = String(body.title || "").trim() || DEFAULT_TITLES[role] || "Pengguna";

    if (!email || !email.includes("@")) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
    if (!["admin", "guru", "siswa"].includes(role)) {
      return NextResponse.json({ error: "Peran harus admin, guru, atau siswa." }, { status: 400 });
    }
    if (!name) return NextResponse.json({ error: "Nama panggilan wajib diisi." }, { status: 400 });

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return NextResponse.json({ error: "Email sudah terdaftar." }, { status: 409 });

    const created = await prisma.user.create({
      data: { email, passwordHash: hashPassword(password), role, name, fullName, title },
    });
    emitRealtimeUpdate("user");
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
