"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { GuruBootstrap, GuruSubmissionItem } from "@/types/lms";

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
  sub,
  onGrade,
}: {
  sub: GuruSubmissionItem;
  onGrade: (subId: string, score: number, feedback: string) => Promise<void>;
}) {
  const isGraded = sub.score !== null;
  const [score, setScore] = useState(String(isGraded ? sub.score : 90));
  const [feedback, setFeedback] = useState(sub.feedback || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setScore(String(sub.score !== null ? sub.score : 90));
    setFeedback(sub.feedback || "");
  }, [sub.id, sub.score, sub.feedback]);

  return (
    <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[14px] text-[#1e2c25]">{sub.studentName}</p>
          <p className="text-[11px] text-[#56635b]">Dikumpulkan: {sub.submittedAt}</p>
        </div>
        {isGraded ? (
          <span className="px-2.5 py-1 rounded-[7px] bg-[#e5efe7] text-[#214a38] font-bold text-[11px]">
            Dinilai: {sub.score}/100
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-[7px] bg-[#faecd6] text-[#8a541e] font-bold text-[11px]">
            Menunggu nilai
          </span>
        )}
      </div>
      <p className="text-[13px] leading-[1.55] text-[#1e2c25] bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] p-3">
        {sub.answer}
      </p>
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
    if (!confirm("Hapus tugas ini beserta seluruh pengumpulan siswa?")) return;
    try {
      await apiFetch(`/api/guru/assignments/${encodeURIComponent(taskId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Tugas dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus tugas.");
    }
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">ANTREAN PENILAIAN</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Penilaian Tugas</h1>
          <p className="text-[14px] text-[#56635b] mt-1">Periksa pengumpulan siswa dan berikan nilai serta umpan balik.</p>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] self-start transition-colors cursor-pointer"
        >
          <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          <span>Buat tugas</span>
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {data.gradingQueue.map((t) => {
          const isSelected = selectedTask?.id === t.id;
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
                  <h3 className="font-bold text-[14px] text-[#1e2c25] truncate">{t.title}</h3>
                  <p className="text-[12px] text-[#56635b] truncate">
                    {t.courseTitle} · {t.submitted}/{t.total} terkumpul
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
                    Selesai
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
              <span className="inline-block bg-[#e5efe7] text-[#214a38] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                {selectedTask.courseTitle}
              </span>
              <h2 className="font-bold text-[20px] text-[#1e2c25] mt-1">{selectedTask.title}</h2>
              <p className="text-[12px] text-[#56635b]">
                {selectedTask.submitted} / {selectedTask.total} terkumpul · {selectedTask.pendingCount} belum dinilai · Tenggat{" "}
                {selectedTask.dueLabel}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {selectedTask.submissions.length > 0 ? (
              selectedTask.submissions.map((sub) => (
                <SubmissionRow key={sub.id} sub={sub} onGrade={handleGrade} />
              ))
            ) : (
              <div className="p-6 text-center text-[13px] text-[#56635b] border border-[#dfd9c7] rounded-[12px] bg-[#f3efe2]">
                Belum ada siswa yang mengumpulkan tugas ini. Jawaban akan tampil di sini segera setelah siswa mengumpulkannya.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
