import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import { resolveCourseCategoryVisuals } from "@/lib/category-server";
import { requirePermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function POST(req: Request) {
  const auth = await requirePermission("courses:moderate_all");
  if (!auth.ok) return auth.response;

  try {
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const teacherId = Number(body.teacherId);
    const duration = String(body.duration || "").trim() || "2 Jam";
    const description =
      String(body.description || "").trim() || "Kelas pembelajaran terstruktur di Ruangkelas.";
    const vis = await resolveCourseCategoryVisuals(String(body.category || "DESAIN"));

    if (!title) return NextResponse.json({ error: "Judul kelas wajib diisi." }, { status: 400 });
    const teacher = await prisma.user.findFirst({ where: { id: teacherId, role: "guru" } });
    if (!teacher) return NextResponse.json({ error: "Pilih pengajar (guru) yang valid." }, { status: 400 });

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 28) || "kelas";
    const id = `${slug}-${crypto.randomBytes(3).toString("hex")}`;

    await prisma.course.create({
      data: {
        id,
        title,
        category: vis.category,
        coverBg: vis.coverBg,
        catColor: vis.catColor,
        motifDesktop: vis.motifDesktop,
        motifMobile: vis.motifMobile,
        icon: vis.icon,
        duration,
        description,
        teacherId,
      },
    });
    emitRealtimeUpdate("course");
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
