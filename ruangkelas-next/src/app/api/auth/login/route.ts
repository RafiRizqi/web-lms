import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  attachSessionCookie,
  clearLoginFailures,
  createSession,
  isLoginRateLimited,
  parseJsonBody,
  recordLoginFailure,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (isLoginRateLimited(ip)) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login gagal. Coba lagi dalam 5 menit." },
        { status: 429 }
      );
    }

    const body = await parseJsonBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email dan kata sandi wajib diisi." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(ip);
      return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
    }

    clearLoginFailures(ip);
    const token = await createSession(user.id);
    const res = NextResponse.json({
      ok: true,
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
    if (err instanceof Error && err.message === "INVALID_JSON_OBJECT") {
      return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
    }
    return NextResponse.json({ error: "Terjadi kesalahan internal server." }, { status: 500 });
  }
}
