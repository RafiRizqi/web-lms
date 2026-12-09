import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRoleHomePath, isValidRole } from "@/lib/rbac-policy";
import {
  attachSessionCookie,
  clearLoginFailures,
  createSession,
  DUMMY_PASSWORD_HASH,
  isLoginRateLimited,
  parseJsonBody,
  recordLoginFailure,
  verifyPassword,
} from "@/lib/auth";
import { MAX_PASSWORD_LENGTH } from "@/lib/security";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip")?.trim() ||
      "local";

    if (isLoginRateLimited(ip, email)) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login gagal. Coba lagi dalam 5 menit." },
        { status: 429 }
      );
    }

    if (!email || !password) {
      return NextResponse.json({ error: "Email dan kata sandi wajib diisi." }, { status: 400 });
    }
    if (email.length > 254 || password.length > MAX_PASSWORD_LENGTH) {
      recordLoginFailure(ip, email);
      return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Execute scrypt dummy check to equalize response timing
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      recordLoginFailure(ip, email);
      return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
    }
    if (!verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(ip, email);
      return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
    }
    if (!isValidRole(user.role)) {
      return NextResponse.json({ error: "Peran akun tidak valid." }, { status: 403 });
    }

    clearLoginFailures(ip, email);
    const token = await createSession(user.id);
    const res = NextResponse.json({
      ok: true,
      redirectTo: getRoleHomePath(user.role),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        fullName: user.fullName,
        title: user.title,
      },
    });
    attachSessionCookie(res, token, req);
    return res;
  } catch (err) {
    if (err instanceof Error && err.message === "PAYLOAD_TOO_LARGE") {
      return NextResponse.json({ error: "Ukuran permintaan melebihi batas." }, { status: 413 });
    }
    if (err instanceof Error && err.message === "INVALID_JSON_OBJECT") {
      return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
    }
    return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
  }
}
