import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import {
  getCategoryTonePreset,
  normalizeCategoryName,
  normalizeCategoryTone,
} from "@/lib/category";
import { ensureDefaultCategories } from "@/lib/category-server";
import { requireAnyPermission, requireAuth } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  await ensureDefaultCategories(prisma);
  const [rows, courseGroups] = await Promise.all([
    prisma.category.findMany({
      include: { creator: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.course.groupBy({
      by: ["category"],
      _count: { id: true },
    }),
  ]);

  const countByCat = new Map<string, number>();
  for (const g of courseGroups) {
    countByCat.set(g.category, g._count.id);
  }

  return NextResponse.json({
    categories: rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      tone: normalizeCategoryTone(c.tone),
      coverBg: c.coverBg,
      catColor: c.catColor,
      icon: c.icon,
      createdBy: c.createdBy,
      creatorName: c.creator?.name ?? "Sistem",
      courseCount: countByCat.get(c.name) ?? 0,
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireAnyPermission(["categories:manage_all", "categories:manage_own"]);
  if (!auth.ok) return auth.response;

  await ensureDefaultCategories(prisma);

  try {
    const body = await parseJsonBody(req);
    const name = normalizeCategoryName(body.name);
    const description = String(body.description || "").trim().slice(0, 160);
    const tone = normalizeCategoryTone(body.tone);

    if (name.length < 2) {
      return NextResponse.json({ error: "Nama kategori minimal 2 karakter." }, { status: 400 });
    }

    const dup = await prisma.category.findUnique({ where: { name } });
    if (dup) {
      return NextResponse.json({ error: `Kategori "${name}" sudah terdaftar.` }, { status: 409 });
    }

    const preset = getCategoryTonePreset(tone);
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 20) || "kategori";
    const id = `cat-${slug}-${crypto.randomBytes(3).toString("hex")}`;

    await prisma.category.create({
      data: {
        id,
        name,
        description,
        tone,
        coverBg: preset.coverBg,
        catColor: preset.catColor,
        motifDesktop: preset.motifDesktop,
        motifMobile: preset.motifMobile,
        icon: preset.icon,
        createdBy: auth.session.user.id,
      },
    });

    emitRealtimeUpdate("category");
    return NextResponse.json({ ok: true, id, name }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
