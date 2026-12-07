"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { ASSESSMENT_KIND_META, formatFileSize } from "@/lib/assessment";
import type { GuruBootstrap, GuruGradingTask, GuruSubmissionItem } from "@/types/lms";

interface Props {
  data: GuruBootstrap;
  selectedTaskId: string | null;
  onSelectTask: (id: string) => void;
  onCreateTask: () => void;
  onEditTask: (taskId: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

function SubmissionRow({
  task,
  sub,
  onGrade,
}: {
  task: GuruGradingTask;
  sub: GuruSubmissionItem;
  onGrade: (subId: string, score: number, feedback: string) => Promise<void>;
}) {
  const isGraded = sub.score !== null;
  const passed = isGraded ? sub.isPassed ?? (sub.score ?? 0) >= task.passingGrade : null;
  const [score, setScore] = useState(String(isGraded ? sub.score : 85));
  const [feedback, setFeedback] = useState(sub.feedback || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setScore(String(sub.score !== null ? sub.score : 85));
    setFeedback(sub.feedback || "");
  }, [sub.id, sub.score, sub.feedback]);

  const ansMap = new Map(sub.answers.map((a) => [a.questionId, a]));

  return (
    <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[14px] text-[#1e2c25]">{sub.studentName}</p>
          <p className="text-[11px] text-[#56635b]">Dikumpulkan: {sub.submittedAt}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {isGraded ? (
            <>
              <span className="px-2.5 py-1 rounded-[7px] bg-[#1c3529] text-[#f7e49c] font-bold text-[11px]">
                Nilai: {sub.score}/100 (KKM {task.passingGrade})
              </span>
              <span
                className={`px-2.5 py-1 rounded-[7px] font-bold text-[11px] ${
                  passed ? "bg-[#e5efe7] text-[#214a38]" : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {passed ? "✓ Lulus" : "✕ Belum Lulus"}
              </span>
            </>
          ) : (
            <span className="px-2.5 py-1 rounded-[7px] bg-[#faecd6] text-[#8a541e] font-bold text-[11px]">
              Menunggu penilaian
            </span>
          )}
        </div>
      </div>

      {/* File attachment block for file_upload */}
      {sub.hasFile && sub.fileName && (
        <div className="p-3 rounded-[10px] bg-[#fffdf8] border border-[#dfd9c7] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-[13px] text-[#1e2c25] truncate">📎 {sub.fileName}</p>
            <p className="text-[11px] text-[#56635b]">{formatFileSize(sub.fileSize)}</p>
          </div>
          <a
            href={`/api/submissions/${encodeURIComponent(sub.id)}/file`}
            className="px-3.5 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] shrink-0"
          >
            Unduh File
          </a>
        </div>
      )}

      {/* Structured MC / Essay breakdown or plain text answer */}
      {task.assessmentKind === "quiz_mc" && task.questions.length > 0 && sub.answers.length > 0 ? (
        <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] p-3 flex flex-col gap-2">
          {task.questions.map((q, idx) => {
            const entry = ansMap.get(q.id);
            const chosenIdx = entry?.selectedIndex;
            const isCorrect = typeof chosenIdx === "number" && chosenIdx === q.correctIndex;
            const chosenText =
              typeof chosenIdx === "number" && q.options?.[chosenIdx]
                ? `${String.fromCharCode(65 + chosenIdx)}. ${q.options[chosenIdx]}`
                : "Tidak dijawab";
            const keyText =
              typeof q.correctIndex === "number" && q.options?.[q.correctIndex]
                ? `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`
                : "";
            return (
              <div key={q.id} className="text-[12px] pb-1.5 border-b border-[#dfd9c7] last:border-b-0 last:pb-0">
                <p className="font-semibold text-[#1e2c25]">
                  {idx + 1}. {q.prompt}
                </p>
                <p className={isCorrect ? "text-[#214a38] font-medium" : "text-rose-700 font-medium"}>
                  Jawaban siswa: {chosenText} {isCorrect ? "✓" : `✕ (Kunci: ${keyText})`}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[13px] leading-[1.55] text-[#1e2c25] bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] p-3 whitespace-pre-line">
          {sub.answer}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="number"
          min={0}
          max={100}
          value={score}
          onChange={(e) => setScore(e.target.value)}
          placeholder="Nilai (0-100)"
          className="w-full sm:w-[110px] rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] font-bold text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
        <input
          type="text"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Catatan umpan balik untuk siswa..."
          className="flex-1 min-w-0 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onGrade(sub.id, Number(score), feedback.trim());
            setSaving(false);
          }}
          className="px-4 py-2 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
        >
          {isGraded ? "Perbarui Nilai" : "Simpan Nilai"}
        </button>
      </div>
    </div>
  );
}

export function GuruPenilaian({
  data,
  selectedTaskId,
  onSelectTask,
  onCreateTask,
  onEditTask,
  onRefresh,
  onToast,
}: Props) {
  const selectedTask = data.gradingQueue.find((t) => t.id === selectedTaskId) ?? data.gradingQueue[0] ?? null;

  async function handleGrade(subId: string, score: number, feedback: string) {
    try {
      await apiFetch(`/api/guru/submissions/${encodeURIComponent(subId)}/grade`, {
        method: "POST",
        body: JSON.stringify({ score, feedback }),
      });
      await onRefresh();
      onToast("Nilai tersimpan di database!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan nilai.");
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!confirm("Hapus asesmen ini beserta seluruh pengumpulan siswa?")) return;
    try {
      await apiFetch(`/api/guru/assignments/${encodeURIComponent(taskId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Asesmen dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus asesmen.");
    }
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">SISTEM ASESMEN &amp; PENILAIAN</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Kuis &amp; Penilaian Tugas</h1>
          <p className="text-[14px] text-[#56635b] mt-1">
            Kelola kuis pilihan ganda, esai, serta tugas upload file lengkap dengan passing grade (KKM).
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] self-start transition-colors cursor-pointer"
        >
          <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          <span>Buat Asesmen</span>
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {data.gradingQueue.map((t) => {
          const isSelected = selectedTask?.id === t.id;
          const kindMeta = ASSESSMENT_KIND_META[t.assessmentKind];
          return (
            <div
              key={t.id}
              className={`bg-[#fffdf8] border rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isSelected ? "border-[#214a38]" : "border-[#dfd9c7]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-[9px] rounded-[8px] shrink-0" style={{ backgroundColor: t.bg }}>
                  <img src={t.iconDesktop} width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${kindMeta.badgeCls}`}>
                      {kindMeta.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-[5px] bg-[#1c3529] text-[#f7e49c] text-[10px] font-bold">
                      KKM {t.passingGrade}
                    </span>
                  </div>
                  <h3 className="font-bold text-[14px] text-[#1e2c25] truncate mt-1">{t.title}</h3>
                  <p className="text-[12px] text-[#56635b] truncate">
                    {t.courseTitle} · {t.submitted}/{t.total} terkumpul · {t.passedCount} lulus
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {t.pendingCount > 0 ? (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#faecd6] font-semibold text-[11px] text-[#8a541e]">
                    {t.pendingCount} belum dinilai
                  </span>
                ) : t.submitted > 0 ? (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#e5efe7] font-semibold text-[11px] text-[#214a38]">
                    Selesai dinilai
                  </span>
                ) : (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#f5f2e8] font-semibold text-[11px] text-[#56635b]">
                    Belum ada
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectTask(t.id)}
                  className="px-4 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] transition-colors cursor-pointer"
                >
                  Nilai
                </button>
                <button
                  type="button"
                  onClick={() => onEditTask(t.id)}
                  className="px-3 py-2 rounded-[9px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[12px] transition-colors cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTask(t.id)}
                  className="px-3 py-2 rounded-[9px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[12px] transition-colors cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selectedTask && (
        <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[20px] md:p-[24px] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#dfd9c7]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block bg-[#e5efe7] text-[#214a38] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                  {selectedTask.courseTitle}
                </span>
                <span className={`inline-block text-[10px] font-bold px-2 py-1 rounded-[6px] ${ASSESSMENT_KIND_META[selectedTask.assessmentKind].badgeCls}`}>
                  {ASSESSMENT_KIND_META[selectedTask.assessmentKind].label}
                </span>
                <span className="inline-block bg-[#1c3529] text-[#f7e49c] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                  Passing Grade: {selectedTask.passingGrade}
                </span>
              </div>
              <h2 className="font-bold text-[20px] text-[#1e2c25] mt-1.5">{selectedTask.title}</h2>
              <p className="text-[12px] text-[#56635b]">
                {selectedTask.submitted} / {selectedTask.total} terkumpul · {selectedTask.passedCount} lulus · {selectedTask.pendingCount} belum dinilai · Tenggat{" "}
                {selectedTask.dueLabel}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {selectedTask.submissions.length > 0 ? (
              selectedTask.submissions.map((sub) => (
                <SubmissionRow key={sub.id} task={selectedTask} sub={sub} onGrade={handleGrade} />
              ))
            ) : (
              <div className="p-6 text-center text-[13px] text-[#56635b] border border-[#dfd9c7] rounded-[12px] bg-[#f3efe2]">
                Belum ada siswa yang mengumpulkan asesmen ini. Jawaban akan tampil di sini segera setelah siswa mengumpulkannya.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
