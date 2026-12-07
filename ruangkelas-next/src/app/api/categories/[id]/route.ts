import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonBody } from "@/lib/auth";
import {
  getCategoryTonePreset,
  normalizeCategoryName,
  normalizeCategoryTone,
} from "@/lib/category";
import { hasPermission, requireAnyPermission } from "@/lib/rbac";
import { emitRealtimeUpdate } from "@/lib/realtime";

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAnyPermission(["categories:manage_all", "categories:manage_own"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
  }

  const canManageAll = hasPermission(auth.session.user.role, "categories:manage_all");
  if (!canManageAll && existing.createdBy !== auth.session.user.id) {
    return NextResponse.json(
      { error: "Akses ditolak: Guru hanya dapat mengubah kategori yang dibuat sendiri." },
      { status: 403 }
    );
  }

  try {
    const body = await parseJsonBody(req);
    const name = body.name !== undefined ? normalizeCategoryName(body.name) : existing.name;
    const description =
      body.description !== undefined
        ? String(body.description || "").trim().slice(0, 160)
        : existing.description;
    const tone =
      body.tone !== undefined
        ? normalizeCategoryTone(body.tone)
        : normalizeCategoryTone(existing.tone);

    if (name.length < 2) {
      return NextResponse.json({ error: "Nama kategori minimal 2 karakter." }, { status: 400 });
    }

    const dup = await prisma.category.findFirst({
      where: { name, id: { not: id } },
    });
    if (dup) {
      return NextResponse.json({ error: `Kategori "${name}" sudah digunakan.` }, { status: 409 });
    }

    const preset = getCategoryTonePreset(tone);

    await prisma.$transaction([
      prisma.category.update({
        where: { id },
        data: {
          name,
          description,
          tone,
          coverBg: preset.coverBg,
          catColor: preset.catColor,
          motifDesktop: preset.motifDesktop,
          motifMobile: preset.motifMobile,
          icon: preset.icon,
        },
      }),
      prisma.course.updateMany({
        where: { category: existing.name },
        data: {
          category: name,
          coverBg: preset.coverBg,
          catColor: preset.catColor,
          motifDesktop: preset.motifDesktop,
          motifMobile: preset.motifMobile,
          icon: preset.icon,
        },
      }),
    ]);

    emitRealtimeUpdate("category");
    emitRealtimeUpdate("course");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAnyPermission(["categories:manage_all", "categories:manage_own"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
  }

  const canManageAll = hasPermission(auth.session.user.role, "categories:manage_all");
  if (!canManageAll && existing.createdBy !== auth.session.user.id) {
    return NextResponse.json(
      { error: "Akses ditolak: Guru hanya dapat menghapus kategori yang dibuat sendiri." },
      { status: 403 }
    );
  }

  const usedCount = await prisma.course.count({ where: { category: existing.name } });
  if (usedCount > 0) {
    return NextResponse.json(
      { error: `Kategori "${existing.name}" masih digunakan oleh ${usedCount} kelas. Ubah kategori kelas tersebut terlebih dahulu.` },
      { status: 400 }
    );
  }

  await prisma.category.delete({ where: { id } });
  emitRealtimeUpdate("category");
  return NextResponse.json({ ok: true });
}
