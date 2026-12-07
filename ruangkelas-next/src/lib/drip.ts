export type ContentType = "markdown" | "video" | "pdf" | "embed";
export type DripMode = "none" | "schedule" | "prerequisite" | "both";

export const CONTENT_TYPE_META: Record<
  ContentType,
  { label: string; shortLabel: string; badgeCls: string }
> = {
  markdown: {
    label: "Teks / Markdown",
    shortLabel: "Teks",
    badgeCls: "bg-[#e5efe7] text-[#214a38]",
  },
  video: {
    label: "Video",
    shortLabel: "Video",
    badgeCls: "bg-[#faecd6] text-[#8a541e]",
  },
  pdf: {
    label: "Dokumen PDF",
    shortLabel: "PDF",
    badgeCls: "bg-[#eaecf5] text-[#3f467a]",
  },
  embed: {
    label: "Embed Eksternal",
    shortLabel: "Embed",
    badgeCls: "bg-[#eaf0dc] text-[#214a38]",
  },
};

export const DRIP_MODE_LABELS: Record<DripMode, string> = {
  none: "Terbuka Langsung",
  schedule: "Berdasarkan Jadwal",
  prerequisite: "Prasyarat Materi Sebelumnya",
  both: "Jadwal & Prasyarat",
};

export function normalizeContentType(val: unknown): ContentType {
  const s = String(val || "").toLowerCase().trim();
  if (s === "video" || s === "pdf" || s === "embed") return s;
  return "markdown";
}

export function normalizeDripMode(val: unknown): DripMode {
  const s = String(val || "").toLowerCase().trim();
  if (s === "schedule" || s === "prerequisite" || s === "both") return s;
  return "none";
}

export function parseUnlockAt(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (!s) return null;
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatUnlockDateId(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} · ${hh}.${mm} WIB`;
}

export interface DripLessonInput {
  id: string;
  title: string;
  dripMode: string;
  unlockAt: Date | string | null;
  requirePrevious: boolean;
}

export interface DripModuleInput {
  id: string;
  title: string;
  dripMode: string;
  unlockAt: Date | string | null;
  requirePrevious: boolean;
  lessons: DripLessonInput[];
}

export interface ModuleDripStatus {
  isLocked: boolean;
  lockedBySchedule: boolean;
  lockedByPrerequisite: boolean;
  lockReasons: string[];
  unlockAt: string | null;
}

export interface LessonDripStatus {
  isLocked: boolean;
  lockedBySchedule: boolean;
  lockedByPrerequisite: boolean;
  lockReasons: string[];
  unlockAt: string | null;
  prerequisiteLessonId: string | null;
  prerequisiteLessonTitle: string | null;
}

export function evaluateCourseDrip(
  modules: DripModuleInput[],
  completedLessonIds: Iterable<string>,
  now: Date = new Date()
): {
  moduleStatus: Map<string, ModuleDripStatus>;
  lessonStatus: Map<string, LessonDripStatus>;
} {
  const completedSet = new Set(completedLessonIds);
  const moduleStatus = new Map<string, ModuleDripStatus>();
  const lessonStatus = new Map<string, LessonDripStatus>();

  let prevLesson: { id: string; title: string } | null = null;

  for (let mIdx = 0; mIdx < modules.length; mIdx += 1) {
    const mod = modules[mIdx];
    const modMode = normalizeDripMode(mod.dripMode);
    const modUnlockDate = parseUnlockAt(mod.unlockAt);
    const modNeedsSchedule = modMode === "schedule" || modMode === "both";
    const modNeedsPrereq = modMode === "prerequisite" || modMode === "both" || mod.requirePrevious;

    const modLockedBySchedule = Boolean(modNeedsSchedule && modUnlockDate && modUnlockDate.getTime() > now.getTime());

    let prevModuleIncomplete = false;
    let prevModuleLastLesson: { id: string; title: string } | null = null;
    if (mIdx > 0 && modNeedsPrereq) {
      const prevMod = modules[mIdx - 1];
      if (prevMod.lessons.length > 0) {
        prevModuleIncomplete = prevMod.lessons.some((ls) => !completedSet.has(ls.id));
        const lastPrev = prevMod.lessons[prevMod.lessons.length - 1];
        prevModuleLastLesson = { id: lastPrev.id, title: lastPrev.title };
      }
    }

    const modLockedByPrereq = modNeedsPrereq && prevModuleIncomplete;
    const modReasons: string[] = [];
    if (modLockedBySchedule && modUnlockDate) {
      modReasons.push(`Modul terbuka pada ${formatUnlockDateId(modUnlockDate)}`);
    }
    if (modLockedByPrereq) {
      modReasons.push(`Selesaikan semua pelajaran di modul "${modules[mIdx - 1].title}" terlebih dahulu`);
    }

    const modIsLocked = modLockedBySchedule || modLockedByPrereq;
    moduleStatus.set(mod.id, {
      isLocked: modIsLocked,
      lockedBySchedule: modLockedBySchedule,
      lockedByPrerequisite: modLockedByPrereq,
      lockReasons: modReasons,
      unlockAt: modUnlockDate ? modUnlockDate.toISOString() : null,
    });

    for (const lesson of mod.lessons) {
      const lMode = normalizeDripMode(lesson.dripMode);
      const lUnlockDate = parseUnlockAt(lesson.unlockAt);
      const lNeedsSchedule = lMode === "schedule" || lMode === "both";
      const lNeedsPrereq = lMode === "prerequisite" || lMode === "both" || lesson.requirePrevious;

      const lLockedBySchedule = Boolean(lNeedsSchedule && lUnlockDate && lUnlockDate.getTime() > now.getTime());
      const lLockedByPrereq = Boolean(lNeedsPrereq && prevLesson && !completedSet.has(prevLesson.id));

      const reasons: string[] = [...modReasons];
      if (lLockedBySchedule && lUnlockDate) {
        const msg = `Terbuka sesuai jadwal pada ${formatUnlockDateId(lUnlockDate)}`;
        if (!reasons.includes(msg)) reasons.push(msg);
      }
      if (lLockedByPrereq && prevLesson) {
        reasons.push(`Selesaikan pelajaran "${prevLesson.title}" terlebih dahulu`);
      }

      const effectivePrereq = lLockedByPrereq
        ? prevLesson
        : modLockedByPrereq
        ? prevModuleLastLesson
        : null;

      lessonStatus.set(lesson.id, {
        isLocked: modIsLocked || lLockedBySchedule || lLockedByPrereq,
        lockedBySchedule: modLockedBySchedule || modLockedBySchedule,
        lockedByPrerequisite: lLockedByPrereq || modLockedByPrereq,
        lockReasons: reasons,
        unlockAt: (lUnlockDate ?? modUnlockDate)?.toISOString() ?? null,
        prerequisiteLessonId: effectivePrereq?.id ?? null,
        prerequisiteLessonTitle: effectivePrereq?.title ?? null,
      });

      prevLesson = { id: lesson.id, title: lesson.title };
    }
  }

  return { moduleStatus, lessonStatus };
}
