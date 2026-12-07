"use client";

import { ASSESSMENT_KIND_META } from "@/lib/assessment";
import { StudentAssessmentRunner } from "@/components/shared/StudentAssessmentRunner";
import type { SiswaAssignment, SiswaBootstrap } from "@/types/lms";

interface Props {
  data: SiswaBootstrap;
  activeAssignmentId: string | null;
  onSelectAssignment: (id: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SiswaTugas({ data, activeAssignmentId, onSelectAssignment, onRefresh, onToast }: Props) {
  const activeTask = data.assignments.find((a) => a.id === activeAssignmentId) ?? null;

  const upcomingList = data.assignments.filter((a) => !a.submission);
  const submittedList = data.assignments.filter((a) => Boolean(a.submission));

  function renderCard(task: SiswaAssignment, isDone: boolean) {
    const sub = task.submission;
    const isGraded = sub !== null && sub.score !== null;
    const passed = isGraded ? sub.isPassed ?? (sub.score ?? 0) >= task.passingGrade : null;
    const kindMeta = ASSESSMENT_KIND_META[task.assessmentKind];

    const statusText = isGraded
      ? `Nilai: ${sub.score}/100 · ${passed ? "✓ Lulus" : `Belum Lulus (KKM ${task.passingGrade})`}`
      : isDone
      ? "Terkumpul · Menunggu penilaian guru"
      : `Tenggat: ${task.dueLabel}`;

    return (
      <div
        key={task.id}
        className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-[7px] py-[4px] rounded-[6px] font-semibold text-[10px] ${kindMeta.badgeCls}`}>
              {kindMeta.label}
            </span>
            <span className="bg-[#1c3529] text-[#f7e49c] px-[7px] py-[4px] rounded-[6px] font-bold text-[10px]">
              KKM {task.passingGrade}
            </span>
            <span className="text-[12px] font-medium text-[#56635b]">{task.courseTitle}</span>
          </div>
          <h3 className="font-bold text-[15px] text-[#1e2c25]">{task.title}</h3>
          <p className="text-[12px] text-[#56635b]">{task.description}</p>
          <p
            className={`text-[11px] font-semibold ${
              isGraded
                ? passed
                  ? "text-[#214a38]"
                  : "text-rose-700"
                : isDone
                ? "text-[#8a541e]"
                : "text-[#214a38]"
            }`}
          >
            {statusText}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectAssignment(task.id)}
          className={`px-4 py-2.5 rounded-[10px] font-bold text-[12px] shrink-0 transition-colors cursor-pointer ${
            isDone ? "bg-[#e5efe7] text-[#214a38] hover:bg-[#d5e5d8]" : "bg-[#214a38] text-white hover:bg-[#1c3529]"
          }`}
        >
          {isDone ? "Lihat Hasil / Ubah" : "Kerjakan"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div>
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">SISTEM ASESMEN</p>
        <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Kuis &amp; Tugas</h1>
        <p className="text-[14px] text-[#56635b] mt-1">
          Kerjakan kuis pilihan ganda, esai, atau unggah file tugas dan pantau kelulusan passing grade (KKM).
        </p>
      </div>

      {activeTask && (
        <StudentAssessmentRunner
          task={activeTask}
          onClose={() => onSelectAssignment(null)}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[18px] text-[#1e2c25]">Asesmen mendatang ({upcomingList.length})</h2>
        {upcomingList.length > 0 ? (
          upcomingList.map((t) => renderCard(t, false))
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-6 text-center text-[13px] text-[#56635b]">
            Tidak ada asesmen tertunda saat ini.
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[18px] text-[#1e2c25]">Sudah dikumpulkan ({submittedList.length})</h2>
        {submittedList.length > 0 ? (
          submittedList.map((t) => renderCard(t, true))
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-6 text-center text-[13px] text-[#56635b]">
            Belum ada asesmen yang dikumpulkan.
          </div>
        )}
      </section>
    </div>
  );
}
