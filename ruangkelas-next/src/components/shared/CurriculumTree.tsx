"use client";

import { CONTENT_TYPE_META, DRIP_MODE_LABELS, formatUnlockDateId } from "@/lib/drip";
import type { AdminModuleItem, DripMode } from "@/types/lms";

function DripBadge({
  dripMode,
  unlockAt,
}: {
  dripMode: DripMode;
  unlockAt: string | null;
}) {
  if (dripMode === "none") return null;
  const dateLabel = unlockAt ? formatUnlockDateId(unlockAt) : "";
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#faecd6] text-[#8a541e] font-bold text-[10px]">
      <span>🔒 {DRIP_MODE_LABELS[dripMode]}</span>
      {dateLabel && (dripMode === "schedule" || dripMode === "both") ? <span>({dateLabel})</span> : null}
    </span>
  );
}

export function CurriculumTree({
  title,
  subtitle,
  modules,
  onAddModule,
  onEditModule,
  onDeleteModule,
  onAddLesson,
  onEditLesson,
  onDeleteLesson,
}: {
  title: string;
  subtitle?: string;
  modules: AdminModuleItem[];
  onAddModule: () => void;
  onEditModule: (moduleId: string) => void;
  onDeleteModule: (moduleId: string) => void;
  onAddLesson: (moduleId: string) => void;
  onEditLesson: (moduleId: string, lessonId: string) => void;
  onDeleteLesson: (lessonId: string) => void;
}) {
  return (
    <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#dfd9c7]">
        <div>
          <h3 className="font-bold text-[17px] text-[#1e2c25]">{title}</h3>
          {subtitle && <p className="text-[12px] text-[#56635b]">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onAddModule}
          className="px-3.5 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] cursor-pointer"
        >
          + Tambah Modul
        </button>
      </div>

      {modules.length > 0 ? (
        <div className="flex flex-col gap-3">
          {modules.map((m, mIdx) => (
            <div key={m.id} className="rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8]/60 overflow-hidden">
              <div className="px-4 py-3 bg-[#f3efe2] border-b border-[#dfd9c7] flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-[7px] bg-[#1c3529] text-[#f7e49c] font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5">
                    {mIdx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[14px] text-[#1e2c25]">{m.title}</p>
                      <span className="px-2 py-0.5 rounded-[5px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">
                        {m.lessons.length} pelajaran
                      </span>
                      <DripBadge dripMode={m.dripMode} unlockAt={m.unlockAt} />
                    </div>
                    {m.description && <p className="text-[12px] text-[#56635b] mt-0.5">{m.description}</p>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddLesson(m.id)}
                    className="px-2.5 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] cursor-pointer"
                  >
                    + Pelajaran
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditModule(m.id)}
                    className="px-2.5 py-1.5 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteModule(m.id)}
                    className="px-2.5 py-1.5 rounded-[8px] border border-rose-200 bg-[#fffdf8] hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              <div className="p-2.5 flex flex-col gap-2 bg-[#fffdf8]">
                {m.lessons.length > 0 ? (
                  m.lessons.map((l, lIdx) => {
                    const typeMeta = CONTENT_TYPE_META[l.contentType];
                    return (
                      <div
                        key={l.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-2.5 rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2]/45 transition-colors"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-[6px] bg-[#f3efe2] border border-[#dfd9c7] text-[#56635b] font-bold text-[11px] shrink-0">
                            {mIdx + 1}.{lIdx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-[13px] text-[#1e2c25]">{l.title}</p>
                              <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${typeMeta.badgeCls}`}>
                                {typeMeta.label}
                              </span>
                              <DripBadge dripMode={l.dripMode} unlockAt={l.unlockAt} />
                            </div>
                            <p className="text-[11px] text-[#56635b] mt-0.5 truncate">
                              {l.duration}
                              {l.summary ? ` · ${l.summary}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditLesson(m.id, l.id)}
                            className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLesson(l.id)}
                            className="px-2.5 py-1 rounded-[7px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-[12px] text-[#56635b] px-2 py-2">
                    Belum ada pelajaran di modul ini. Klik &quot;+ Pelajaran&quot; untuk menambahkan konten teks, video, PDF, atau embed.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-4 text-[13px] text-[#56635b]">
          Belum ada modul di kelas ini. Klik &quot;+ Tambah Modul&quot; untuk memulai struktur 3 tingkat.
        </p>
      )}
    </section>
  );
}
