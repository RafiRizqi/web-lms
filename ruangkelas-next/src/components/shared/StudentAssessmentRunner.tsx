"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { ASSESSMENT_KIND_META, formatFileSize } from "@/lib/assessment";
import { compressImageForUpload, isCompressibleImage } from "@/lib/image-compression";
import { useNetworkQuality } from "@/lib/useNetworkQuality";
import type { SiswaAssignment } from "@/types/lms";

export function StudentAssessmentRunner({
  task,
  onClose,
  onRefresh,
  onToast,
}: {
  task: SiswaAssignment;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const sub = task.submission;
  const kind = task.assessmentKind;
  const kindMeta = ASSESSMENT_KIND_META[kind];

  const [mcSelections, setMcSelections] = useState<Record<string, number>>({});
  const [essayMap, setEssayMap] = useState<Record<string, string>>({});
  const [freeformAnswer, setFreeformAnswer] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compressingFile, setCompressingFile] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{
    originalSize: number;
    compressedSize: number;
    savedPercent: number;
  } | null>(null);
  const [retakingQuiz, setRetakingQuiz] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const network = useNetworkQuality();

  useEffect(() => {
    const nextMc: Record<string, number> = {};
    const nextEssay: Record<string, string> = {};
    if (sub?.answers) {
      for (const entry of sub.answers) {
        if (typeof entry.selectedIndex === "number") {
          nextMc[entry.questionId] = entry.selectedIndex;
        }
        if (typeof entry.text === "string") {
          nextEssay[entry.questionId] = entry.text;
        }
      }
    }
    setMcSelections(nextMc);
    setEssayMap(nextEssay);
    setFreeformAnswer(sub?.answer ?? "");
    setSelectedFile(null);
    setCompressingFile(false);
    setCompressionInfo(null);
    setRetakingQuiz(false);
  }, [task.id, sub?.id, sub?.submittedAt, sub?.answer, sub?.answers]);

  async function handleFileSelect(rawFile: File | null) {
    setCompressionInfo(null);
    if (!rawFile) {
      setSelectedFile(null);
      return;
    }
    if (!isCompressibleImage(rawFile)) {
      setSelectedFile(rawFile);
      return;
    }
    setCompressingFile(true);
    try {
      const allowedExtensions = task.allowedFileTypes
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const res = await compressImageForUpload(rawFile, {
        allowedExtensions,
        maxDimension: network.isConstrained ? 1280 : 1600,
        quality: network.isConstrained ? 0.68 : 0.78,
      });
      setSelectedFile(res.file);
      if (res.compressed) {
        setCompressionInfo({
          originalSize: res.originalSize,
          compressedSize: res.compressedSize,
          savedPercent: res.savedPercent,
        });
      }
    } finally {
      setCompressingFile(false);
    }
  }

  const isGraded = sub !== null && sub.score !== null;
  const passed = isGraded ? sub.isPassed ?? (sub.score ?? 0) >= task.passingGrade : null;

  async function handleSubmit() {
    if (kind === "quiz_mc") {
      const unanswered = task.questions.find((q) => typeof mcSelections[q.id] !== "number");
      if (unanswered) {
        onToast("Harap jawab semua soal pilihan ganda sebelum mengirim.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiFetch<{
          autoGraded?: boolean;
          score?: number;
          isPassed?: boolean;
          correctCount?: number;
          totalQuestions?: number;
        }>(`/api/student/assignments/${encodeURIComponent(task.id)}/submit`, {
          method: "POST",
          body: JSON.stringify({
            answers: task.questions.map((q) => ({
              questionId: q.id,
              selectedIndex: mcSelections[q.id],
            })),
          }),
        });
        setRetakingQuiz(false);
        await onRefresh();
        onToast(
          res.isPassed
            ? `Kuis selesai! Nilai ${res.score}/100 (Lulus KKM ${task.passingGrade}).`
            : `Kuis dikirim. Nilai ${res.score}/100 (Belum mencapai KKM ${task.passingGrade}).`
        );
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Gagal mengirim jawaban kuis.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (kind === "file_upload") {
      if (!selectedFile && !sub?.hasFile) {
        onToast("Pilih file tugas yang akan diunggah terlebih dahulu.");
        return;
      }
      if (isGraded) {
        if (!confirm("Tugas ini sudah dinilai. Mengunggah ulang akan mereset nilai sebelumnya. Lanjutkan?")) {
          return;
        }
      }
      setSubmitting(true);
      try {
        if (selectedFile) {
          const formData = new FormData();
          formData.append("file", selectedFile);
          if (freeformAnswer.trim()) {
            formData.append("note", freeformAnswer.trim());
          }
          const resp = await fetch(`/api/student/assignments/${encodeURIComponent(task.id)}/submit`, {
            method: "POST",
            body: formData,
          });
          const data = (await resp.json().catch(() => ({}))) as { error?: string };
          if (!resp.ok) throw new Error(data.error || "Gagal mengunggah file tugas.");
        } else {
          await apiFetch(`/api/student/assignments/${encodeURIComponent(task.id)}/submit`, {
            method: "POST",
            body: JSON.stringify({ answer: freeformAnswer.trim() }),
          });
        }
        setSelectedFile(null);
        await onRefresh();
        onToast("File tugas berhasil dikumpulkan ke server!");
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Gagal mengunggah file tugas.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Essay submission
    if (task.questions.length > 0) {
      const missing = task.questions.find((q) => !(essayMap[q.id] || "").trim());
      if (missing) {
        onToast("Harap isi jawaban untuk semua pertanyaan esai.");
        return;
      }
    } else if (!freeformAnswer.trim()) {
      onToast("Tuliskan jawabanmu terlebih dahulu.");
      return;
    }

    if (isGraded) {
      if (!confirm("Asesmen ini sudah dinilai. Memperbarui jawaban akan mereset nilai dan catatan guru sebelumnya. Lanjutkan?")) {
        return;
      }
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/student/assignments/${encodeURIComponent(task.id)}/submit`, {
        method: "POST",
        body: JSON.stringify(
          task.questions.length > 0
            ? {
                answers: task.questions.map((q) => ({
                  questionId: q.id,
                  text: (essayMap[q.id] || "").trim(),
                })),
              }
            : { answer: freeformAnswer.trim() }
        ),
      });
      await onRefresh();
      onToast("Jawaban esai berhasil dikirim!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengirim jawaban.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-[#fffdf8] border border-[#214a38]/35 rounded-[16px] p-[20px] md:p-[24px] flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#dfd9c7]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${kindMeta.badgeCls}`}>
              {kindMeta.label}
            </span>
            <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] text-[10px] font-bold">
              Passing Grade (KKM): {task.passingGrade}
            </span>
          </div>
          <h2 className="font-bold text-[20px] text-[#1e2c25] mt-1.5">{task.title}</h2>
          <p className="text-[13px] text-[#56635b]">
            {task.courseTitle} · Tenggat: {task.dueLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] text-[12px] font-bold text-[#56635b] hover:bg-[#f3efe2] cursor-pointer"
        >
          Tutup
        </button>
      </div>

      <p className="text-[14px] leading-[1.6] text-[#1e2c25]">{task.description}</p>

      {/* Banner Hasil Penilaian & Status Kelulusan Passing Grade */}
      {isGraded && sub && (
        <div
          className={`rounded-[12px] p-4 flex flex-col gap-1.5 border ${
            passed
              ? "bg-[#1c3529] text-white border-[#a37e50]/40"
              : "bg-[#4a1c1c] text-white border-rose-300/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold tracking-[1px] text-[#f7e49c] uppercase">
              HASIL PENILAIAN · PASSING GRADE {task.passingGrade}
            </p>
            <span
              className={`px-2.5 py-0.5 rounded-[6px] text-[11px] font-bold ${
                passed ? "bg-[#f7e49c] text-[#1c3529]" : "bg-rose-200 text-rose-900"
              }`}
            >
              {passed ? "✓ LULUS" : `✕ BELUM LULUS (Min. ${task.passingGrade})`}
            </span>
          </div>
          <p className="text-[22px] font-bold">Nilai: {sub.score} / 100</p>
          {sub.feedback && <p className="text-[13px] text-[#f4f2e8]/90">{sub.feedback}</p>}
        </div>
      )}

      {/* MODE 1: KUIS PILIHAN GANDA */}
      {kind === "quiz_mc" && (
        <div className="flex flex-col gap-3">
          {sub && !retakingQuiz ? (
            <div className="flex flex-col gap-3">
              {task.questions.map((q, qIdx) => {
                const chosen = mcSelections[q.id];
                const isCorrect = typeof chosen === "number" && chosen === q.correctIndex;
                return (
                  <div key={q.id} className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-[13px] text-[#1e2c25]">
                        {qIdx + 1}. {q.prompt}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold shrink-0 ${
                          isCorrect ? "bg-[#e5efe7] text-[#214a38]" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {isCorrect ? `✓ Benar (+${q.points})` : "✕ Kurang tepat"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {(q.options ?? []).map((opt, oIdx) => {
                        const isChosen = chosen === oIdx;
                        const isKey = q.correctIndex === oIdx;
                        return (
                          <div
                            key={oIdx}
                            className={`px-3 py-2 rounded-[8px] border text-[12px] flex items-center justify-between gap-2 ${
                              isKey
                                ? "bg-[#e5efe7] border-[#214a38] text-[#1c3529] font-semibold"
                                : isChosen
                                ? "bg-rose-50 border-rose-300 text-rose-800"
                                : "bg-[#fffdf8] border-[#dfd9c7] text-[#56635b]"
                            }`}
                          >
                            <span>
                              {String.fromCharCode(65 + oIdx)}. {opt}
                            </span>
                            {isKey && <span className="text-[10px] font-bold">Kunci Jawaban</span>}
                            {isChosen && !isKey && <span className="text-[10px] font-bold">Pilihan Kamu</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[12px] text-[#56635b]">Dikirim pada {sub.submittedAt}</span>
                <button
                  type="button"
                  onClick={() => setRetakingQuiz(true)}
                  className="px-4 py-2 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] cursor-pointer"
                >
                  Kerjakan Ulang Kuis
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {task.questions.map((q, qIdx) => (
                <div key={q.id} className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[13px] text-[#1e2c25]">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <span className="text-[11px] font-bold text-[#214a38] shrink-0">{q.points} poin</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {(q.options ?? []).map((opt, oIdx) => {
                      const active = mcSelections[q.id] === oIdx;
                      return (
                        <label
                          key={oIdx}
                          className={`px-3 py-2 rounded-[8px] border text-[13px] flex items-center gap-2.5 cursor-pointer transition-colors ${
                            active
                              ? "bg-[#e5efe7] border-[#214a38] text-[#1c3529] font-semibold"
                              : "bg-[#fffdf8] border-[#dfd9c7] text-[#1e2c25] hover:bg-[#f5f2e8]"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`ans-${task.id}-${q.id}`}
                            checked={active}
                            onChange={() => setMcSelections((prev) => ({ ...prev, [q.id]: oIdx }))}
                            className="accent-[#214a38] cursor-pointer"
                          />
                          <span>
                            {String.fromCharCode(65 + oIdx)}. {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[12px] text-[#56635b]">
                  Nilai keluar otomatis setelah Anda menekan tombol kirim.
                </span>
                <div className="flex items-center gap-2">
                  {retakingQuiz && (
                    <button
                      type="button"
                      onClick={() => setRetakingQuiz(false)}
                      className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] text-[12px] font-bold text-[#56635b] cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] px-5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
                  >
                    {submitting ? "Menilai..." : "Kirim & Nilai Otomatis"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: TUGAS UPLOAD FILE */}
      {kind === "file_upload" && (
        <div className="flex flex-col gap-3">
          {sub?.hasFile && sub.fileName && (
            <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#214a38] uppercase">File Terunggah Saat Ini</p>
                <p className="font-bold text-[13px] text-[#1e2c25] truncate mt-0.5">📎 {sub.fileName}</p>
                <p className="text-[11px] text-[#56635b]">
                  {formatFileSize(sub.fileSize)} · Dikumpulkan {sub.submittedAt}
                </p>
              </div>
              <a
                href={`/api/submissions/${encodeURIComponent(sub.id)}/file`}
                className="px-3.5 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] shrink-0"
              >
                Unduh File
              </a>
            </div>
          )}

          <div className="p-4 rounded-[12px] border-2 border-dashed border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-2">
            <label className="text-[12px] font-bold text-[#1e2c25]">
              {sub?.hasFile ? "Ganti File Tugas (Opsional)" : "Unggah File Tugas"}
            </label>
            <input
              type="file"
              accept={task.allowedFileTypes}
              disabled={compressingFile || submitting}
              onChange={(e) => void handleFileSelect(e.target.files?.[0] ?? null)}
              className="text-[12px] text-[#1e2c25] file:mr-3 file:py-2 file:px-3.5 file:rounded-[8px] file:border-0 file:bg-[#214a38] file:text-white file:font-bold file:cursor-pointer cursor-pointer disabled:opacity-50"
            />
            <p className="text-[11px] text-[#56635b]">
              Format diizinkan: {task.allowedFileTypes} · Maksimal 10 MB.
              {compressingFile
                ? " Mengompresi gambar..."
                : selectedFile
                ? ` File dipilih: ${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                : ""}
            </p>
            {compressionInfo && (
              <p className="inline-flex items-center self-start px-2.5 py-1 rounded-[7px] bg-[#e5efe7] text-[#214a38] font-bold text-[11px]">
                Dikompresi otomatis: {formatFileSize(compressionInfo.originalSize)} →{" "}
                {formatFileSize(compressionInfo.compressedSize)} (hemat {compressionInfo.savedPercent}%)
              </p>
            )}
          </div>

          <textarea
            rows={3}
            value={freeformAnswer}
            onChange={(e) => setFreeformAnswer(e.target.value)}
            placeholder="Catatan tambahan untuk guru mengenai file yang diunggah (opsional)..."
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#56635b]">
              {sub ? `Dikumpulkan pada ${sub.submittedAt}` : "Status: Belum dikumpulkan"}
            </span>
            <button
              type="button"
              disabled={submitting || compressingFile}
              onClick={handleSubmit}
              className="bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] px-5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
            >
              {submitting ? "Mengunggah..." : sub ? "Perbarui Pengumpulan" : "Unggah & Kumpulkan"}
            </button>
          </div>
        </div>
      )}

      {/* MODE 3: KUIS / TUGAS ESAI */}
      {kind === "essay" && (
        <div className="flex flex-col gap-3">
          {task.questions.length > 0 ? (
            task.questions.map((q, qIdx) => (
              <div key={q.id} className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-2">
                <p className="font-bold text-[13px] text-[#1e2c25]">
                  {qIdx + 1}. {q.prompt}
                </p>
                <textarea
                  rows={3}
                  value={essayMap[q.id] ?? ""}
                  onChange={(e) => setEssayMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder={`Tuliskan jawaban soal ${qIdx + 1}...`}
                  className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
                />
              </div>
            ))
          ) : (
            <textarea
              rows={4}
              value={freeformAnswer}
              onChange={(e) => setFreeformAnswer(e.target.value)}
              placeholder="Tulis jawaban esai kamu di sini untuk dikirim ke guru..."
              className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#56635b]">
              {sub ? `Dikumpulkan pada ${sub.submittedAt}` : "Status: Belum dikumpulkan"}
            </span>
            <button
              type="button"
              disabled={submitting || compressingFile}
              onClick={handleSubmit}
              className="bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] px-5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
            >
              {submitting ? "Mengirim..." : sub ? "Perbarui Jawaban" : "Kumpulkan Jawaban"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
