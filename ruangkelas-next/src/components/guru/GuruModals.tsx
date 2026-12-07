"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/api";
import {
  ASSESSMENT_KIND_META,
  clampPassingGrade,
  type AssessmentKind,
  type AssessmentQuestion,
} from "@/lib/assessment";
import { LessonEditorModal, ModuleSectionModal } from "@/components/shared/CurriculumModals";
import type { AdminModuleItem, CategoryItem, GuruClass, GuruGradingTask, LessonItem } from "@/types/lms";

function makeBlankMcQuestion(idx: number): AssessmentQuestion {
  return {
    id: `q-${Date.now()}-${idx}`,
    prompt: "",
    options: ["", "", "", ""],
    correctIndex: 0,
    points: 25,
  };
}

function makeBlankEssayQuestion(idx: number): AssessmentQuestion {
  return {
    id: `q-es-${Date.now()}-${idx}`,
    prompt: "",
    points: 50,
  };
}

export function GuruTaskModal({
  open,
  classes,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  classes: GuruClass[];
  existing: GuruGradingTask | null;
  onClose: () => void;
  onSaved: (taskId?: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(classes[0]?.id ?? "");
  const [assessmentKind, setAssessmentKind] = useState<AssessmentKind>("quiz_mc");
  const [passingGrade, setPassingGrade] = useState("75");
  const [allowedFileTypes, setAllowedFileTypes] = useState(".pdf,.png,.jpg,.jpeg,.zip,.docx");
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([makeBlankMcQuestion(1)]);
  const [description, setDescription] = useState("");
  const [dueLabel, setDueLabel] = useState("Rabu · 23.59 WIB");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const kind: AssessmentKind = existing?.assessmentKind ?? "quiz_mc";
    setTitle(existing?.title ?? "");
    setCourseId(existing?.courseId ?? classes[0]?.id ?? "");
    setAssessmentKind(kind);
    setPassingGrade(String(existing?.passingGrade ?? 75));
    setAllowedFileTypes(existing?.allowedFileTypes ?? ".pdf,.png,.jpg,.jpeg,.zip,.docx");
    if (existing?.questions && existing.questions.length > 0) {
      setQuestions(
        existing.questions.map((q) => ({
          ...q,
          options: kind === "quiz_mc" ? [...(q.options ?? ["", "", "", ""]), "", "", "", ""].slice(0, Math.max(4, q.options?.length ?? 4)) : undefined,
        }))
      );
    } else if (kind === "quiz_mc") {
      setQuestions([makeBlankMcQuestion(1)]);
    } else {
      setQuestions([]);
    }
    setDescription(existing?.description ?? "");
    setDueLabel(existing?.dueLabel ?? "Rabu · 23.59 WIB");
  }, [open, existing, classes]);

  function handleKindChange(nextKind: AssessmentKind) {
    setAssessmentKind(nextKind);
    if (nextKind === "quiz_mc" && (questions.length === 0 || !questions[0]?.options)) {
      setQuestions([makeBlankMcQuestion(1)]);
    } else if (nextKind === "essay" && questions.some((q) => Boolean(q.options))) {
      setQuestions([]);
    } else if (nextKind === "file_upload") {
      setQuestions([]);
    }
  }

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul asesmen tidak boleh kosong.");
      return;
    }
    const cleanKkm = clampPassingGrade(passingGrade, 75);
    if (assessmentKind === "quiz_mc") {
      const validMc = questions.filter(
        (q) => q.prompt.trim() && (q.options ?? []).filter((o) => o.trim()).length >= 2
      );
      if (validMc.length === 0) {
        onToast("Tambahkan minimal 1 soal pilihan ganda dengan minimal 2 pilihan jawaban.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        courseId,
        assessmentKind,
        passingGrade: cleanKkm,
        allowedFileTypes: allowedFileTypes.trim(),
        questions: assessmentKind === "file_upload" ? [] : questions,
        description: description.trim(),
        dueLabel: dueLabel.trim(),
      };
      if (existing) {
        await apiFetch(`/api/guru/assignments/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onClose();
        await onSaved();
        onToast("Asesmen diperbarui!");
      } else {
        const res = await apiFetch<{ id: string }>("/api/guru/assignments", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onClose();
        await onSaved(res.id);
        onToast("Asesmen baru diterbitkan!");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan asesmen.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      eyebrow={existing ? "UBAH ASESMEN" : "ASESMEN BARU"}
      title={existing ? "Edit Kuis / Tugas" : "Buat Kuis atau Tugas"}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Jenis Asesmen</label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(ASSESSMENT_KIND_META) as AssessmentKind[]).map((k) => {
            const active = assessmentKind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleKindChange(k)}
                className={`px-2.5 py-2 rounded-[9px] border text-[12px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1c3529] border-[#1c3529] text-[#f7e49c]"
                    : "bg-[#fffdf8] border-[#dfd9c7] text-[#56635b] hover:bg-[#f3efe2]"
                }`}
              >
                {ASSESSMENT_KIND_META[k].shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Judul Asesmen</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Kuis Pilihan Ganda: Dasar UI & UX"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Pilih Kelas</label>
          <select
            disabled={Boolean(existing)}
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2.5 text-[13px] text-[#1e2c25] disabled:opacity-60 focus:outline-none focus:border-[#214a38]"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Passing Grade (KKM)</label>
          <input
            type="number"
            min={0}
            max={100}
            value={passingGrade}
            onChange={(e) => setPassingGrade(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2.5 text-[13px] font-bold text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Tenggat Pengumpulan</label>
          <input
            type="text"
            value={dueLabel}
            onChange={(e) => setDueLabel(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
          />
        </div>
        {assessmentKind === "file_upload" && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-bold text-[#1e2c25]">Ekstensi File Diizinkan</label>
            <input
              type="text"
              value={allowedFileTypes}
              onChange={(e) => setAllowedFileTypes(e.target.value)}
              placeholder=".pdf,.png,.jpg,.zip,.docx"
              className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Instruksi / Deskripsi</label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tuliskan petunjuk pengerjaan untuk siswa..."
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
      </div>

      {assessmentKind === "quiz_mc" && (
        <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[12px] text-[#1e2c25]">Daftar Soal Pilihan Ganda ({questions.length})</p>
              <p className="text-[11px] text-[#56635b]">Pilih lingkaran radio di sebelah jawaban benar sebagai kunci.</p>
            </div>
            <button
              type="button"
              onClick={() => setQuestions((prev) => [...prev, makeBlankMcQuestion(prev.length + 1)])}
              className="px-2.5 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] shrink-0 cursor-pointer"
            >
              + Tambah Soal
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {questions.map((q, qIdx) => {
              const opts = q.options ?? ["", "", "", ""];
              return (
                <div key={q.id} className="p-3 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px] text-[#214a38]">Soal {qIdx + 1}</span>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] font-bold text-[#56635b]">Poin:</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={q.points}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 10);
                          setQuestions((prev) => prev.map((it, i) => (i === qIdx ? { ...it, points: val } : it)));
                        }}
                        className="w-[58px] rounded-[6px] border border-[#dfd9c7] bg-[#f3efe2] px-2 py-1 text-[11px] font-bold text-[#1e2c25]"
                      />
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                          className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((it, i) => (i === qIdx ? { ...it, prompt: e.target.value } : it))
                      )
                    }
                    placeholder="Tulis pertanyaan..."
                    className="w-full rounded-[8px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-1.5 text-[12px] text-[#1e2c25]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {opts.map((optVal, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name={`correct-${q.id}`}
                          checked={(q.correctIndex ?? 0) === oIdx}
                          onChange={() =>
                            setQuestions((prev) =>
                              prev.map((it, i) => (i === qIdx ? { ...it, correctIndex: oIdx } : it))
                            )
                          }
                          title="Tandai sebagai jawaban benar"
                          className="accent-[#214a38] cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={optVal}
                          onChange={(e) => {
                            const nextOpts = opts.map((o, idx) => (idx === oIdx ? e.target.value : o));
                            setQuestions((prev) =>
                              prev.map((it, i) => (i === qIdx ? { ...it, options: nextOpts } : it))
                            );
                          }}
                          placeholder={`Pilihan ${String.fromCharCode(65 + oIdx)}`}
                          className="flex-1 min-w-0 rounded-[7px] border border-[#dfd9c7] bg-[#f3efe2] px-2.5 py-1 text-[12px] text-[#1e2c25]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {assessmentKind === "essay" && (
        <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[12px] text-[#1e2c25]">Pertanyaan Esai Terstruktur (Opsional)</p>
              <p className="text-[11px] text-[#56635b]">Jika kosong, siswa menjawab berdasarkan deskripsi tugas di atas.</p>
            </div>
            <button
              type="button"
              onClick={() => setQuestions((prev) => [...prev, makeBlankEssayQuestion(prev.length + 1)])}
              className="px-2.5 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] shrink-0 cursor-pointer"
            >
              + Tambah Pertanyaan
            </button>
          </div>
          {questions.map((q, qIdx) => (
            <div key={q.id} className="p-2.5 rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] flex items-center gap-2">
              <span className="font-bold text-[11px] text-[#214a38] shrink-0">{qIdx + 1}.</span>
              <input
                type="text"
                value={q.prompt}
                onChange={(e) =>
                  setQuestions((prev) =>
                    prev.map((it, i) => (i === qIdx ? { ...it, prompt: e.target.value } : it))
                  )
                }
                placeholder="Pertanyaan esai..."
                className="flex-1 min-w-0 rounded-[7px] border border-[#dfd9c7] bg-[#f3efe2] px-2.5 py-1.5 text-[12px] text-[#1e2c25]"
              />
              <button
                type="button"
                onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                className="text-[11px] font-bold text-rose-700 hover:underline shrink-0 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] text-[13px] font-bold text-[#56635b] hover:bg-[#f3efe2] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmit}
          className="px-5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[13px] font-bold transition-colors cursor-pointer"
        >
          {existing ? "Simpan Perubahan" : "Terbitkan Asesmen"}
        </button>
      </div>
    </Modal>
  );
}

export function GuruScheduleModal({
  open,
  classes,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  classes: GuruClass[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("08");
  const [month, setMonth] = useState("DES");
  const [type, setType] = useState("Klinik");
  const [courseId, setCourseId] = useState(classes[0]?.id ?? "");
  const [timeLabel, setTimeLabel] = useState("Selasa · 15.30 WIB");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setCourseId(classes[0]?.id ?? "");
  }, [open, classes]);

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Nama sesi tidak boleh kosong.");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/guru/schedules", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), day: day.trim(), month: month.trim(), type, courseId, timeLabel: timeLabel.trim() }),
      });
      onClose();
      await onSaved();
      onToast("Jadwal mengajar baru ditambahkan!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menambah jadwal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} eyebrow="AGENDA BARU" title="Tambah jadwal" onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Nama Sesi</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Diskusi Hierarki Visual"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Tanggal</label>
          <input
            type="text"
            maxLength={2}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Bulan</label>
          <input
            type="text"
            maxLength={3}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25]"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Jenis Sesi</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25]"
          >
            <option value="Klinik">Klinik</option>
            <option value="Diskusi">Diskusi</option>
            <option value="Review">Review</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#1e2c25]">Kelas</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25]"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Waktu</label>
        <input
          type="text"
          value={timeLabel}
          onChange={(e) => setTimeLabel(e.target.value)}
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25]"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] text-[13px] font-bold text-[#56635b] hover:bg-[#f3efe2] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmit}
          className="px-5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[13px] font-bold transition-colors cursor-pointer"
        >
          Simpan Jadwal
        </button>
      </div>
    </Modal>
  );
}

export function GuruModuleModal(props: {
  open: boolean;
  courseId: string;
  existing: AdminModuleItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  return <ModuleSectionModal rolePrefix="guru" {...props} />;
}

export function GuruLessonModal(props: {
  open: boolean;
  moduleId: string;
  existing: LessonItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  return <LessonEditorModal rolePrefix="guru" {...props} />;
}

export function GuruCourseModal({
  open,
  categories,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  categories: CategoryItem[];
  existing: GuruClass | null;
  onClose: () => void;
  onSaved: (newId?: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const defaultCat = categories[0]?.name ?? "DESAIN";
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCat);
  const [duration, setDuration] = useState("2 Jam");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setCategory(existing?.category ?? categories[0]?.name ?? "DESAIN");
    setDuration(existing?.duration ?? "2 Jam");
    setDescription(existing?.description ?? "");
  }, [open, existing, categories]);

  const categoryOptions =
    existing && !categories.some((c) => c.name === existing.category)
      ? [existing.category, ...categories.map((c) => c.name)]
      : categories.length > 0
      ? categories.map((c) => c.name)
      : ["DESAIN", "DATA", "SOFT SKILL"];

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul kelas wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        duration: duration.trim(),
        description: description.trim(),
      };
      if (existing) {
        await apiFetch(`/api/guru/courses/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onClose();
        await onSaved();
        onToast("Kelas berhasil diperbarui!");
      } else {
        const res = await apiFetch<{ id: string }>("/api/guru/courses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onClose();
        await onSaved(res.id);
        onToast("Kelas baru berhasil dibuat!");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan kelas.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      eyebrow={existing ? "UBAH KELAS MILIK SENDIRI" : "KELAS BARU GURU"}
      title={existing ? "Edit Kelas" : "Buat Kelas Baru"}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Judul Kelas</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Misal: Dasar Desain Grafis"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Kategori</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          >
            {categoryOptions.map((catName) => (
              <option key={catName} value={catName}>
                {catName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Durasi Estimasi</label>
          <input
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Deskripsi Kelas</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ringkasan materi yang akan dipelajari siswa..."
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-[10px] border border-[#dfd9c7] text-[13px] font-bold text-[#56635b] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmit}
          className="px-5 py-2 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer"
        >
          {existing ? "Simpan Perubahan" : "Simpan Kelas"}
        </button>
      </div>
    </Modal>
  );
}
