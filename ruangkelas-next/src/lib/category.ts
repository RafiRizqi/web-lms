export type CategoryTone = "teal" | "indigo" | "amber" | "rose" | "sage";

export interface CategoryPresetVisuals {
  label: string;
  coverBg: string;
  catColor: string;
  motifDesktop: string;
  motifMobile: string;
  icon: string;
}

export const CATEGORY_TONE_PRESETS: Record<CategoryTone, CategoryPresetVisuals> = {
  teal: {
    label: "Hijau Papan",
    coverBg: "#e5efe7",
    catColor: "#214a38",
    motifDesktop: "/assets/motif-desain.svg",
    motifMobile: "/assets/motif-desain-mobile.svg",
    icon: "/assets/ikon-class-design.svg",
  },
  indigo: {
    label: "Biru Nila",
    coverBg: "#eaecf5",
    catColor: "#3f467a",
    motifDesktop: "/assets/motif-data.svg",
    motifMobile: "/assets/motif-data-mobile.svg",
    icon: "/assets/ikon-class-data.svg",
  },
  amber: {
    label: "Kuning Hangat",
    coverBg: "#f7e8cf",
    catColor: "#8a541e",
    motifDesktop: "/assets/motif-softskill.svg",
    motifMobile: "/assets/motif-softskill-mobile.svg",
    icon: "/assets/ikon-class-chat.svg",
  },
  rose: {
    label: "Merah Bata",
    coverBg: "#f8e4e2",
    catColor: "#8b2f24",
    motifDesktop: "/assets/motif-desain.svg",
    motifMobile: "/assets/motif-desain-mobile.svg",
    icon: "/assets/ikon-class-design.svg",
  },
  sage: {
    label: "Zaitun Lembut",
    coverBg: "#eaf0dc",
    catColor: "#3e5725",
    motifDesktop: "/assets/motif-softskill.svg",
    motifMobile: "/assets/motif-softskill-mobile.svg",
    icon: "/assets/ikon-class-chat.svg",
  },
};

export interface DefaultCategoryDef {
  id: string;
  name: string;
  description: string;
  tone: CategoryTone;
}

export const DEFAULT_CATEGORIES: DefaultCategoryDef[] = [
  {
    id: "cat-desain",
    name: "DESAIN",
    description: "UI/UX, desain visual, ilustrasi, dan perancangan produk digital.",
    tone: "teal",
  },
  {
    id: "cat-data",
    name: "DATA",
    description: "Analisis data, statistik, basis data, dan pemrograman analitik.",
    tone: "indigo",
  },
  {
    id: "cat-soft-skill",
    name: "SOFT SKILL",
    description: "Komunikasi efektif, kepemimpinan, kolaborasi, dan manajemen waktu.",
    tone: "amber",
  },
];

export function normalizeCategoryName(raw: unknown): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase()
    .slice(0, 32);
}

export function normalizeCategoryTone(raw: unknown): CategoryTone {
  const s = String(raw || "").toLowerCase().trim();
  if (s === "indigo" || s === "amber" || s === "rose" || s === "sage") {
    return s;
  }
  return "teal";
}

export function getCategoryTonePreset(tone: CategoryTone): CategoryPresetVisuals {
  return CATEGORY_TONE_PRESETS[tone] ?? CATEGORY_TONE_PRESETS.teal;
}
