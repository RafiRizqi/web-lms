import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { buildBootstrapPayload } from "@/lib/bootstrap";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  const payload = await buildBootstrapPayload(session.user);
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
