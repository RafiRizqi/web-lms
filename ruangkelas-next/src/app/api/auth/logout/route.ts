import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, getCurrentSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (session) {
    await prisma.session.delete({ where: { token: session.token } }).catch(() => {});
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
