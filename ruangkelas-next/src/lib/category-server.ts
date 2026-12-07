import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_CATEGORIES,
  getCategoryTonePreset,
  normalizeCategoryName,
} from "@/lib/category";
import { getCategoryVisuals } from "@/lib/format";

export async function ensureDefaultCategories(client: PrismaClient = prisma): Promise<void> {
  const count = await client.category.count();
  if (count > 0) return;

  for (const def of DEFAULT_CATEGORIES) {
    const preset = getCategoryTonePreset(def.tone);
    await client.category.upsert({
      where: { id: def.id },
      create: {
        id: def.id,
        name: def.name,
        description: def.description,
        tone: def.tone,
        coverBg: preset.coverBg,
        catColor: preset.catColor,
        motifDesktop: preset.motifDesktop,
        motifMobile: preset.motifMobile,
        icon: preset.icon,
        createdBy: null,
      },
      update: {},
    });
  }
}

export async function resolveCourseCategoryVisuals(rawCategory: string) {
  await ensureDefaultCategories(prisma);
  const name = normalizeCategoryName(rawCategory);
  if (name) {
    const found = await prisma.category.findUnique({ where: { name } });
    if (found) {
      return {
        category: found.name,
        coverBg: found.coverBg,
        catColor: found.catColor,
        motifDesktop: found.motifDesktop,
        motifMobile: found.motifMobile,
        icon: found.icon,
      };
    }
  }
  return getCategoryVisuals(rawCategory);
}
