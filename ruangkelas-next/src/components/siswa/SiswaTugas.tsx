"use client";

import { ASSESSMENT_KIND_META } from "@/lib/assessment";
import { DashboardPageHeader, DashboardSectionHeader } from "@/components/shared/DashboardUI";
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
      ? `Nilai ${sub.score}/100 · ${passed ? "✓ Lulus" : "Belum Lulus"}`
      : isDone
      ? "Menunggu nilai"
      : `Tenggat: ${task.dueLabel}`;

    return (
      <div
        key={task.id}
        className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-[6px] font-bold text-[10px] ${kindMeta.badgeCls}`}>
              {kindMeta.shortLabel}
            </span>
            <span className="bg-[#1c3529] text-[#f7e49c] px-2 py-0.5 rounded-[6px] font-bold text-[10px]">
              KKM {task.passingGrade}
            </span>
            <span className="text-[11px] font-medium text-[#56635b] truncate">{task.courseTitle}</span>
          </div>
          <h3 className="font-bold text-[14px] md:text-[15px] text-[#1e2c25] truncate">{task.title}</h3>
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
          className={`px-4 py-2 rounded-[10px] font-bold text-[12px] shrink-0 self-start sm:self-center transition-colors cursor-pointer ${
            isDone ? "bg-[#e5efe7] text-[#214a38] hover:bg-[#d5e5d8]" : "bg-[#214a38] text-white hover:bg-[#1c3529]"
          }`}
        >
          {isDone ? "Detail" : "Kerjakan"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <DashboardPageHeader icon="task" title="Tugas" count={data.assignments.length} />

      {activeTask && (
        <StudentAssessmentRunner
          task={activeTask}
          onClose={() => onSelectAssignment(null)}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}

      <section className="flex flex-col gap-3">
        <DashboardSectionHeader icon="task" title="Belum Dikumpulkan" count={upcomingList.length} />
        {upcomingList.length > 0 ? (
          <div className="flex flex-col gap-2.5">{upcomingList.map((t) => renderCard(t, false))}</div>
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-5 text-center text-[13px] text-[#56635b]">
            Tidak ada tugas
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <DashboardSectionHeader icon="check" title="Sudah Dikumpulkan" count={submittedList.length} />
        {submittedList.length > 0 ? (
          <div className="flex flex-col gap-2.5">{submittedList.map((t) => renderCard(t, true))}</div>
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-5 text-center text-[13px] text-[#56635b]">
            Belum ada pengumpulan
          </div>
        )}
      </section>
    </div>
  );
}
