import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, parseJsonBody } from "@/lib/auth";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  try {
    const body = await parseJsonBody(req);
    const name = String(body.name || "").trim();
    if (!name || name.length > 40) {
      return NextResponse.json({ error: "Nama panggilan harus 1–40 karakter." }, { status: 400 });
    }
    await prisma.user.update({ where: { id: session.user.id }, data: { name } });
    emitRealtimeUpdate("profile");
    return NextResponse.json({ ok: true, name });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
