"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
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
  const [answer, setAnswer] = useState(activeTask?.submission?.answer ?? "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setAnswer(activeTask?.submission?.answer ?? "");
  }, [activeTask?.id, activeTask?.submission?.answer]);

  const upcomingList = data.assignments.filter((a) => !a.submission);
  const submittedList = data.assignments.filter((a) => Boolean(a.submission));

  async function handleSubmit() {
    if (!activeTask) return;
    const trimmed = answer.trim();
    if (!trimmed) {
      onToast("Tuliskan jawabanmu terlebih dahulu.");
      return;
    }
    const sub = activeTask.submission;
    if (sub && sub.score !== null) {
      if (!confirm("Tugas ini sudah dinilai. Memperbarui jawaban akan menghapus nilai dan catatan guru sebelumnya. Lanjutkan?")) {
        return;
      }
    }
    setSubmitting(true);
    try {
      await apiFetch(`/api/student/assignments/${encodeURIComponent(activeTask.id)}/submit`, {
        method: "POST",
        body: JSON.stringify({ answer: trimmed }),
      });
      await onRefresh();
      onToast("Tugas berhasil dikirim ke database!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengirim tugas.");
    } finally {
      setSubmitting(false);
    }
  }

  function renderCard(task: SiswaAssignment, isDone: boolean) {
    const sub = task.submission;
    const isGraded = sub !== null && sub.score !== null;
    const statusText = isGraded
      ? `Nilai: ${sub.score}/100`
      : isDone
      ? "Terkumpul · Menunggu penilaian guru"
      : `Tenggat: ${task.dueLabel}`;

    return (
      <div
        key={task.id}
        className="bg-white border border-[#dde8e4] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#ddf1e9] text-[#11614f] px-[7px] py-[4px] rounded-[6px] font-semibold text-[10px]">
              {task.type}
            </span>
            <span className="text-[12px] font-medium text-[#526965]">{task.courseTitle}</span>
          </div>
          <h3 className="font-bold text-[15px] text-[#142c2b]">{task.title}</h3>
          <p className="text-[12px] text-[#526965]">{task.description}</p>
          <p className={`text-[11px] font-semibold ${isGraded ? "text-[#11614f]" : isDone ? "text-[#805023]" : "text-[#11614f]"}`}>
            {statusText}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectAssignment(task.id)}
          className={`px-4 py-2.5 rounded-[10px] font-bold text-[12px] shrink-0 transition-colors cursor-pointer ${
            isDone ? "bg-[#ddf1e9] text-[#11614f] hover:bg-[#cde9de]" : "bg-[#11614f] text-white hover:bg-[#104339]"
          }`}
        >
          {isDone ? "Lihat Jawaban" : "Kerjakan & Kumpulkan"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div>
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">PENUGASAN</p>
        <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#142c2b] mt-1">Tugas</h1>
        <p className="text-[14px] text-[#526965] mt-1">Kumpulkan tugas dari guru dan lihat hasil penilaian secara langsung.</p>
      </div>

      {activeTask && (
        <section className="bg-white border border-[#dde8e4] rounded-[16px] p-[20px] md:p-[24px] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block bg-[#ddf1e9] text-[#11614f] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                PENGUMPULAN TUGAS
              </span>
              <h2 className="font-bold text-[20px] text-[#142c2b] mt-1">{activeTask.title}</h2>
              <p className="text-[13px] text-[#526965]">
                {activeTask.courseTitle} · Tenggat: {activeTask.dueLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectAssignment(null)}
              className="text-[12px] font-bold text-[#526965] hover:text-[#142c2b] cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <p className="text-[14px] leading-[1.6] text-[#142c2b]">{activeTask.description}</p>

          {activeTask.submission && activeTask.submission.score !== null && (
            <div className="bg-[#104339] text-white rounded-[12px] p-4 flex flex-col gap-1">
              <p className="text-[11px] font-bold tracking-[1px] text-[#e3f58e] uppercase">HASIL PENILAIAN GURU</p>
              <p className="text-[20px] font-bold">Nilai: {activeTask.submission.score} / 100</p>
              {activeTask.submission.feedback && (
                <p className="text-[13px] text-[#d7e9e3] mt-1">Catatan guru: {activeTask.submission.feedback}</p>
              )}
            </div>
          )}

          <textarea
            rows={4}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Tulis jawaban tugasmu di sini untuk dikirim ke guru..."
            className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] p-3 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#526965]">
              {activeTask.submission ? `Dikumpulkan pada ${activeTask.submission.submittedAt}` : "Status: Belum dikumpulkan"}
            </span>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white font-bold text-[13px] px-5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
            >
              {activeTask.submission ? "Perbarui Jawaban" : "Kumpulkan Tugas"}
            </button>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[18px] text-[#142c2b]">Tugas mendatang ({upcomingList.length})</h2>
        {upcomingList.length > 0 ? (
          upcomingList.map((t) => renderCard(t, false))
        ) : (
          <div className="bg-white border border-[#dde8e4] rounded-[14px] p-6 text-center text-[13px] text-[#526965]">
            Tidak ada tugas tertunda saat ini.
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[18px] text-[#142c2b]">Sudah dikumpulkan ({submittedList.length})</h2>
        {submittedList.length > 0 ? (
          submittedList.map((t) => renderCard(t, true))
        ) : (
          <div className="bg-white border border-[#dde8e4] rounded-[14px] p-6 text-center text-[13px] text-[#526965]">
            Belum ada tugas yang dikumpulkan.
          </div>
        )}
      </section>
    </div>
  );
}
