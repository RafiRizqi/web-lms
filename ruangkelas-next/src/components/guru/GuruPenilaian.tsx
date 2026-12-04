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
    <div className="p-4 rounded-[12px] border border-[#dde8e4] bg-[#f7faf9] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[14px] text-[#142c2b]">{sub.studentName}</p>
          <p className="text-[11px] text-[#526965]">Dikumpulkan: {sub.submittedAt}</p>
        </div>
        {isGraded ? (
          <span className="px-2.5 py-1 rounded-[7px] bg-[#ddf1e9] text-[#11614f] font-bold text-[11px]">
            Dinilai: {sub.score}/100
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-[7px] bg-[#fceddd] text-[#805023] font-bold text-[11px]">
            Menunggu nilai
          </span>
        )}
      </div>
      <p className="text-[13px] leading-[1.55] text-[#142c2b] bg-white border border-[#dde8e4] rounded-[10px] p-3">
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
          className="w-full sm:w-[110px] rounded-[8px] border border-[#dde8e4] bg-white px-3 py-2 text-[13px] font-bold text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
        <input
          type="text"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Catatan umpan balik untuk siswa..."
          className="flex-1 min-w-0 rounded-[8px] border border-[#dde8e4] bg-white px-3 py-2 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onGrade(sub.id, Number(score), feedback.trim());
            setSaving(false);
          }}
          className="px-4 py-2 rounded-[8px] bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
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
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">ANTREAN PENILAIAN</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#142c2b] mt-1">Penilaian Tugas</h1>
          <p className="text-[14px] text-[#526965] mt-1">Periksa pengumpulan siswa dan berikan nilai serta umpan balik.</p>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="bg-[#11614f] hover:bg-[#104339] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] self-start transition-colors cursor-pointer"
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
              className={`bg-white border rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isSelected ? "border-[#11614f]" : "border-[#dde8e4]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-[9px] rounded-[8px] shrink-0" style={{ backgroundColor: t.bg }}>
                  <img src={t.iconDesktop} width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-[14px] text-[#142c2b] truncate">{t.title}</h3>
                  <p className="text-[12px] text-[#526965] truncate">
                    {t.courseTitle} · {t.submitted}/{t.total} terkumpul
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {t.pendingCount > 0 ? (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#fceddd] font-semibold text-[11px] text-[#805023]">
                    {t.pendingCount} belum dinilai
                  </span>
                ) : t.submitted > 0 ? (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#ddf1e9] font-semibold text-[11px] text-[#11614f]">
                    Selesai
                  </span>
                ) : (
                  <span className="px-[8px] py-[5px] rounded-[7px] bg-[#f6f8f9] font-semibold text-[11px] text-[#526965]">
                    Belum ada
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectTask(t.id)}
                  className="px-4 py-2 rounded-[9px] bg-[#ddf1e9] hover:bg-[#cde9de] text-[#11614f] font-bold text-[12px] transition-colors cursor-pointer"
                >
                  Nilai
                </button>
                <button
                  type="button"
                  onClick={() => onEditTask(t.id)}
                  className="px-3 py-2 rounded-[9px] border border-[#dde8e4] hover:bg-[#f7faf9] text-[#142c2b] font-bold text-[12px] transition-colors cursor-pointer"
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
        <section className="bg-white border border-[#dde8e4] rounded-[16px] p-[20px] md:p-[24px] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#dde8e4]">
            <div>
              <span className="inline-block bg-[#ddf1e9] text-[#11614f] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                {selectedTask.courseTitle}
              </span>
              <h2 className="font-bold text-[20px] text-[#142c2b] mt-1">{selectedTask.title}</h2>
              <p className="text-[12px] text-[#526965]">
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
              <div className="p-6 text-center text-[13px] text-[#526965] border border-[#dde8e4] rounded-[12px] bg-[#f7faf9]">
                Belum ada siswa yang mengumpulkan tugas ini. Jawaban akan tampil di sini segera setelah siswa mengumpulkannya.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
