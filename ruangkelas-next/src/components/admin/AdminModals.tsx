"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/api";
import { LessonEditorModal, ModuleSectionModal } from "@/components/shared/CurriculumModals";
import type { AdminCourseItem, AdminModuleItem, AuthUser, CategoryItem, LessonItem, Role } from "@/types/lms";

export function AdminUserModal({
  open,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  existing: AuthUser | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("siswa");
  const [title, setTitle] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(existing?.name ?? "");
    setFullName(existing?.fullName ?? "");
    setEmail(existing?.email ?? "");
    setRole(existing?.role ?? "siswa");
    setTitle(existing?.title ?? "");
    setPassword("");
  }, [open, existing]);

  async function handleSubmit() {
    setSaving(true);
    try {
      const payload = { name: name.trim(), fullName: fullName.trim(), email: email.trim(), role, title: title.trim(), password };
      if (existing) {
        await apiFetch(`/api/admin/users/${existing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        onToast("Data pengguna diperbarui!");
      } else {
        await apiFetch("/api/admin/users", { method: "POST", body: JSON.stringify(payload) });
        onToast("Pengguna baru berhasil ditambahkan!");
      }
      onClose();
      await onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan pengguna.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} eyebrow={existing ? "UBAH PENGGUNA" : "PENGGUNA BARU"} title={existing ? "Edit Akun Pengguna" : "Tambah Pengguna"} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Nama Panggilan</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Misal: Budi" className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Nama Lengkap</label>
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Misal: Budi Santoso" className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@ruangkelas.id" className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Peran</label>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]">
            <option value="siswa">Siswa</option>
            <option value="guru">Guru</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Keterangan / Jabatan</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Opsional" className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">
          {existing ? "Kata Sandi Baru (kosongkan jika tidak diubah)" : "Kata Sandi (minimal 8 karakter)"}
        </label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={existing ? "Kosongkan jika tetap" : "Minimal 8 karakter"} className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#dfd9c7] text-[13px] font-bold text-[#56635b] cursor-pointer">Batal</button>
        <button type="button" disabled={saving} onClick={handleSubmit} className="px-5 py-2 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer">Simpan</button>
      </div>
    </Modal>
  );
}

export function AdminCourseModal({
  open,
  teachers,
  categories,
  existing,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  teachers: AuthUser[];
  categories: CategoryItem[];
  existing: AdminCourseItem | null;
  onClose: () => void;
  onSaved: (newId?: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const defaultCat = categories[0]?.name ?? "DESAIN";
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCat);
  const [duration, setDuration] = useState("3 Jam");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? 0);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(existing?.title ?? "");
    setCategory(existing?.category ?? categories[0]?.name ?? "DESAIN");
    setDuration(existing?.duration ?? "3 Jam");
    setTeacherId(existing?.teacherId ?? teachers[0]?.id ?? 0);
    setDescription(existing?.description ?? "");
  }, [open, existing, teachers, categories]);

  const categoryOptions =
    existing && !categories.some((c) => c.name === existing.category)
      ? [existing.category, ...categories.map((c) => c.name)]
      : categories.length > 0
      ? categories.map((c) => c.name)
      : ["DESAIN", "DATA", "SOFT SKILL"];

  async function handleSubmit() {
    setSaving(true);
    try {
      const payload = { title: title.trim(), category, duration: duration.trim(), teacherId, description: description.trim() };
      if (existing) {
        await apiFetch(`/api/admin/courses/${encodeURIComponent(existing.id)}`, { method: "PUT", body: JSON.stringify(payload) });
        onClose();
        await onSaved();
        onToast("Kelas berhasil diperbarui!");
      } else {
        const res = await apiFetch<{ id: string }>("/api/admin/courses", { method: "POST", body: JSON.stringify(payload) });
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
    <Modal open={open} eyebrow={existing ? "UBAH KELAS" : "KELAS BARU"} title={existing ? "Edit Kelas" : "Buat Kelas Baru"} onClose={onClose}>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Judul Kelas</label>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Misal: Pengantar Analisis Data" className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Kategori</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]">
            {categoryOptions.map((catName) => (
              <option key={catName} value={catName}>
                {catName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-bold text-[#1e2c25]">Durasi Estimasi</label>
          <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Pengajar (Guru)</label>
        <select value={teacherId} onChange={(e) => setTeacherId(Number(e.target.value))} className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]">
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName} ({t.email})
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[12px] font-bold text-[#1e2c25]">Deskripsi Kelas</label>
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ringkasan materi yang akan dipelajari..." className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[13px] text-[#1e2c25]" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#dfd9c7] text-[13px] font-bold text-[#56635b] cursor-pointer">Batal</button>
        <button type="button" disabled={saving} onClick={handleSubmit} className="px-5 py-2 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer">Simpan Kelas</button>
      </div>
    </Modal>
  );
}

export function AdminModuleModal(props: {
  open: boolean;
  courseId: string;
  existing: AdminModuleItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  return <ModuleSectionModal rolePrefix="admin" {...props} />;
}

export function AdminLessonModal(props: {
  open: boolean;
  moduleId: string;
  existing: LessonItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  return <LessonEditorModal rolePrefix="admin" {...props} />;
}
