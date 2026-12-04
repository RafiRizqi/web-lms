"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/api";
import type { AdminModuleItem, GuruClass, GuruGradingTask } from "@/types/lms";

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
  const [description, setDescription] = useState("");
  const [dueLabel, setDueLabel] = useState("Rabu · 23.59 WIB");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setCourseId(existing?.courseId ?? classes[0]?.id ?? "");
    setDescription(existing?.description ?? "");
    setDueLabel(existing?.dueLabel ?? "Rabu · 23.59 WIB");
  }, [open, existing, classes]);

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul tugas tidak boleh kosong.");
      return;
    }
    setSaving(true);
    try {
      if (existing) {
        await apiFetch(`/api/guru/assignments/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify({ title: title.trim(), description: description.trim(), dueLabel: dueLabel.trim() }),
        });
        onClose();
        await onSaved();
        onToast("Tugas diperbarui!");
      } else {
        const res = await apiFetch<{ id: string }>("/api/guru/assignments", {
          method: "POST",
          body: JSON.stringify({ title: title.trim(), courseId, description: description.trim(), dueLabel: dueLabel.trim() }),
        });
        onClose();
        await onSaved(res.id);
        onToast("Tugas baru diterbitkan!");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan tugas.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} eyebrow={existing ? "UBAH TUGAS" : "PENUGASAN BARU"} title={existing ? "Edit tugas" : "Buat tugas"} onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#142c2b]">Judul Tugas</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Studi Kasus Grid Responsif"
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#142c2b]">Pilih Kelas</label>
        <select
          disabled={Boolean(existing)}
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] disabled:opacity-60 focus:outline-none focus:border-[#11614f]"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#142c2b]">Instruksi Tugas</label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tuliskan instruksi singkat untuk siswa..."
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#142c2b]">Tenggat Pengumpulan</label>
        <input
          type="text"
          value={dueLabel}
          onChange={(e) => setDueLabel(e.target.value)}
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-[10px] border border-[#dde8e4] text-[13px] font-bold text-[#526965] hover:bg-[#f7faf9] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmit}
          className="px-5 py-2.5 rounded-[10px] bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white text-[13px] font-bold transition-colors cursor-pointer"
        >
          {existing ? "Simpan Perubahan" : "Terbitkan Tugas"}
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
        <label className="text-[12px] font-bold text-[#142c2b]">Nama Sesi</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Diskusi Hierarki Visual"
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#142c2b]">Tanggal</label>
          <input
            type="text"
            maxLength={2}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#142c2b]">Bulan</label>
          <input
            type="text"
            maxLength={3}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b]"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#142c2b]">Jenis Sesi</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b]"
          >
            <option value="Klinik">Klinik</option>
            <option value="Diskusi">Diskusi</option>
            <option value="Review">Review</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[#142c2b]">Kelas</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b]"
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
        <label className="text-[12px] font-bold text-[#142c2b]">Waktu</label>
        <input
          type="text"
          value={timeLabel}
          onChange={(e) => setTimeLabel(e.target.value)}
          className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b]"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-[10px] border border-[#dde8e4] text-[13px] font-bold text-[#526965] hover:bg-[#f7faf9] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmit}
          className="px-5 py-2.5 rounded-[10px] bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white text-[13px] font-bold transition-colors cursor-pointer"
        >
          Simpan Jadwal
        </button>
      </div>
    </Modal>
  );
}

export function GuruModuleModal({
  open,
  courseId,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  courseId: string;
  existing: AdminModuleItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("30 Menit");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [points, setPoints] = useState("");
  const [tip, setTip] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setDuration(existing?.duration ?? "30 Menit");
    setSummary(existing?.summary ?? "");
    setContent(existing?.paragraphs.join("\n") ?? "");
    setPoints(existing?.points.join("\n") ?? "");
    setTip(existing?.tip ?? "");
  }, [open, existing]);

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul modul wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        duration: duration.trim(),
        summary: summary.trim(),
        content: content.trim(),
        points: points.trim(),
        tip: tip.trim(),
      };
      if (existing) {
        await apiFetch(`/api/guru/modules/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onToast("Modul diperbarui!");
      } else {
        await apiFetch(`/api/guru/courses/${encodeURIComponent(courseId)}/modules`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onToast("Modul baru ditambahkan ke kelas!");
      }
      onClose();
      await onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan modul.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} eyebrow={existing ? "UBAH MODUL" : "MODUL BARU"} title={existing ? "Edit Modul Materi" : "Tambah Modul Materi"} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#142c2b]">Judul Modul</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Misal: Uji Keterpakaian Antarmuka" className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#142c2b]">Durasi</label>
          <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#142c2b]">Ringkasan Singkat</label>
        <input type="text" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Apa yang akan dipelajari siswa?" className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#142c2b]">Isi Materi (tiap baris menjadi paragraf)</label>
        <textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Tulis penjelasan materi modul..." className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#142c2b]">Poin Penting (1 poin per baris, opsional)</label>
        <textarea rows={2} value={points} onChange={(e) => setPoints(e.target.value)} placeholder="Poin ringkas untuk siswa..." className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#142c2b]">Tip Praktis (Opsional)</label>
        <input type="text" value={tip} onChange={(e) => setTip(e.target.value)} placeholder="Tip belajar singkat..." className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-2 text-[13px] text-[#142c2b]" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#dde8e4] text-[13px] font-bold text-[#526965] cursor-pointer">Batal</button>
        <button type="button" disabled={saving} onClick={handleSubmit} className="px-5 py-2 rounded-[10px] bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer">Simpan Modul</button>
      </div>
    </Modal>
  );
}
