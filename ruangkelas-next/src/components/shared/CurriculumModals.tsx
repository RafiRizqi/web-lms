"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/api";
import { CONTENT_TYPE_META, DRIP_MODE_LABELS } from "@/lib/drip";
import type { AdminModuleItem, ContentType, DripMode, LessonItem } from "@/types/lms";

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function ModuleSectionModal({
  rolePrefix,
  open,
  courseId,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  rolePrefix: "admin" | "guru";
  open: boolean;
  courseId: string;
  existing: AdminModuleItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dripMode, setDripMode] = useState<DripMode>("none");
  const [unlockLocal, setUnlockLocal] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setDescription(existing?.description ?? "");
    setDripMode(existing?.dripMode ?? "none");
    setUnlockLocal(toDatetimeLocalValue(existing?.unlockAt));
  }, [open, existing]);

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul modul/bagian wajib diisi.");
      return;
    }
    if ((dripMode === "schedule" || dripMode === "both") && !unlockLocal) {
      onToast("Tentukan tanggal & jam buka untuk mode drip jadwal.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        dripMode,
        unlockAt: dripMode === "schedule" || dripMode === "both" ? fromDatetimeLocalValue(unlockLocal) : null,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both",
      };
      if (existing) {
        await apiFetch(`/api/${rolePrefix}/modules/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onToast("Modul diperbarui!");
      } else {
        await apiFetch(`/api/${rolePrefix}/courses/${encodeURIComponent(courseId)}/modules`, {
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
    <Modal
      open={open}
      eyebrow={existing ? "UBAH MODUL / BAGIAN" : "MODUL / BAGIAN BARU"}
      title={existing ? "Edit Modul" : "Tambah Modul"}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Judul Modul / Bagian</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Misal: Modul 2 — Grid, Layout & Komponen"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Deskripsi Singkat (Opsional)</label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Topik utama yang dibahas dalam modul ini..."
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
        />
      </div>

      <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-3">
        <div>
          <p className="font-bold text-[12px] text-[#1e2c25]">Aturan Drip Content (Pembukaan Bertahap)</p>
          <p className="text-[11px] text-[#56635b]">Atur kapan seluruh pelajaran di dalam modul ini mulai terbuka bagi siswa.</p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold text-[#56635b] uppercase">Mode Pembukaan</label>
          <select
            value={dripMode}
            onChange={(e) => setDripMode(e.target.value as DripMode)}
            className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] text-[#1e2c25]"
          >
            {(Object.keys(DRIP_MODE_LABELS) as DripMode[]).map((m) => (
              <option key={m} value={m}>
                {DRIP_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        {(dripMode === "schedule" || dripMode === "both") && (
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#56635b] uppercase">Jadwal Terbuka (Tanggal &amp; Jam)</label>
            <input
              type="datetime-local"
              value={unlockLocal}
              onChange={(e) => setUnlockLocal(e.target.value)}
              className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] text-[#1e2c25]"
            />
          </div>
        )}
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
          Simpan Modul
        </button>
      </div>
    </Modal>
  );
}

export function LessonEditorModal({
  rolePrefix,
  open,
  moduleId,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  rolePrefix: "admin" | "guru";
  open: boolean;
  moduleId: string;
  existing: LessonItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("20 Menit");
  const [summary, setSummary] = useState("");
  const [contentType, setContentType] = useState<ContentType>("markdown");
  const [mediaUrl, setMediaUrl] = useState("");
  const [contentBody, setContentBody] = useState("");
  const [points, setPoints] = useState("");
  const [tip, setTip] = useState("");
  const [dripMode, setDripMode] = useState<DripMode>("none");
  const [unlockLocal, setUnlockLocal] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setDuration(existing?.duration ?? "20 Menit");
    setSummary(existing?.summary ?? "");
    setContentType(existing?.contentType ?? "markdown");
    setMediaUrl(existing?.mediaUrl ?? "");
    setContentBody(existing?.contentBody ?? "");
    setPoints(existing?.points.join("\n") ?? "");
    setTip(existing?.tip ?? "");
    setDripMode(existing?.dripMode ?? "none");
    setUnlockLocal(toDatetimeLocalValue(existing?.unlockAt));
  }, [open, existing]);

  async function handleSubmit() {
    if (!title.trim()) {
      onToast("Judul pelajaran wajib diisi.");
      return;
    }
    if (contentType !== "markdown" && !mediaUrl.trim()) {
      onToast("URL media atau dokumen wajib diisi untuk tipe konten ini.");
      return;
    }
    if ((dripMode === "schedule" || dripMode === "both") && !unlockLocal) {
      onToast("Tentukan tanggal & jam buka untuk mode drip jadwal.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        duration: duration.trim(),
        summary: summary.trim(),
        contentType,
        mediaUrl: contentType === "markdown" ? "" : mediaUrl.trim(),
        contentBody: contentBody.trim(),
        points: points.trim(),
        tip: tip.trim(),
        dripMode,
        unlockAt: dripMode === "schedule" || dripMode === "both" ? fromDatetimeLocalValue(unlockLocal) : null,
        requirePrevious: dripMode === "prerequisite" || dripMode === "both",
      };
      if (existing) {
        await apiFetch(`/api/${rolePrefix}/lessons/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onToast("Pelajaran berhasil diperbarui!");
      } else {
        await apiFetch(`/api/${rolePrefix}/modules/${encodeURIComponent(moduleId)}/lessons`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onToast("Pelajaran baru ditambahkan!");
      }
      onClose();
      await onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan pelajaran.");
    } finally {
      setSaving(false);
    }
  }

  const mediaFieldMeta: Record<Exclude<ContentType, "markdown">, { label: string; placeholder: string; hint: string }> = {
    video: {
      label: "URL Video (HLS Terenkripsi Bunny/Mux/Cloudflare, private://, YouTube, Vimeo)",
      placeholder: "https://vz-xxxx.b-cdn.net/.../playlist.m3u8 atau private://hls/demo/index.m3u8",
      hint: "Dilarang menaruh .mp4 mentah di folder publik (/assets/). Gunakan HLS terenkripsi atau vault private:// bertanda tangan.",
    },
    pdf: {
      label: "URL Dokumen PDF",
      placeholder: "/assets/panduan-grid-12-kolom.pdf atau https://...",
      hint: "Siswa dapat membaca PDF langsung di layar atau mengunduhnya.",
    },
    embed: {
      label: "URL Embed Eksternal (HTTPS)",
      placeholder: "https://codepen.io/... atau https://www.figma.com/embed?...",
      hint: "Ditampilkan dalam iframe sandboxed dengan tombol buka tab baru.",
    },
  };

  return (
    <Modal
      open={open}
      eyebrow={existing ? "UBAH PELAJARAN (LEVEL 3)" : "PELAJARAN BARU (LEVEL 3)"}
      title={existing ? "Edit Pelajaran" : "Tambah Pelajaran"}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Judul Pelajaran</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Misal: Video Prinsip Hierarki Visual"
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Durasi</label>
          <input
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[12px] font-bold text-[#1e2c25]">Tipe Konten</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(CONTENT_TYPE_META) as ContentType[]).map((ct) => {
            const active = contentType === ct;
            return (
              <button
                key={ct}
                type="button"
                onClick={() => setContentType(ct)}
                className={`px-2.5 py-2 rounded-[9px] border text-[12px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1c3529] border-[#1c3529] text-[#f7e49c]"
                    : "bg-[#fffdf8] border-[#dfd9c7] text-[#56635b] hover:bg-[#f3efe2]"
                }`}
              >
                {CONTENT_TYPE_META[ct].label}
              </button>
            );
          })}
        </div>
      </div>

      {contentType !== "markdown" && (
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">{mediaFieldMeta[contentType].label}</label>
          <input
            type="text"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder={mediaFieldMeta[contentType].placeholder}
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
          <p className="text-[11px] text-[#56635b]">{mediaFieldMeta[contentType].hint}</p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Ringkasan Singkat</label>
        <input
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Apa yang dipelajari siswa di pelajaran ini?"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">
          {contentType === "markdown"
            ? "Isi Materi (Mendukung Markdown: ## Judul, **tebal**, - daftar, > catatan)"
            : "Catatan / Penjelasan Pendamping (Markdown, Opsional)"}
        </label>
        <textarea
          rows={4}
          value={contentBody}
          onChange={(e) => setContentBody(e.target.value)}
          placeholder="Tulis materi dalam format teks atau Markdown..."
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25] font-mono"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Poin Penting (1 per baris)</label>
          <textarea
            rows={2}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
            placeholder="Poin ringkas untuk siswa..."
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Tip Praktis (Opsional)</label>
          <textarea
            rows={2}
            value={tip}
            onChange={(e) => setTip(e.target.value)}
            placeholder="Tip belajar singkat..."
            className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]"
          />
        </div>
      </div>

      <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-3">
        <p className="font-bold text-[12px] text-[#1e2c25]">Drip Content Pelajaran</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#56635b] uppercase">Mode Pembukaan</label>
            <select
              value={dripMode}
              onChange={(e) => setDripMode(e.target.value as DripMode)}
              className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] text-[#1e2c25]"
            >
              {(Object.keys(DRIP_MODE_LABELS) as DripMode[]).map((m) => (
                <option key={m} value={m}>
                  {DRIP_MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          {(dripMode === "schedule" || dripMode === "both") && (
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#56635b] uppercase">Jadwal Terbuka</label>
              <input
                type="datetime-local"
                value={unlockLocal}
                onChange={(e) => setUnlockLocal(e.target.value)}
                className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[13px] text-[#1e2c25]"
              />
            </div>
          )}
        </div>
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
          Simpan Pelajaran
        </button>
      </div>
    </Modal>
  );
}
