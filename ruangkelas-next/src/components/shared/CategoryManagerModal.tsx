"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { apiFetch } from "@/lib/api";
import {
  CATEGORY_TONE_PRESETS,
  normalizeCategoryTone,
  type CategoryTone,
} from "@/lib/category";
import type { AuthUser, CategoryItem } from "@/types/lms";

const TONE_KEYS: CategoryTone[] = ["teal", "indigo", "amber", "rose", "sage"];

interface Props {
  open: boolean;
  categories: CategoryItem[];
  currentUser: AuthUser;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function CategoryManagerModal({
  open,
  categories,
  currentUser,
  onClose,
  onSaved,
  onToast,
}: Props) {
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tone, setTone] = useState<CategoryTone>("teal");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEditId(null);
    setName("");
    setDescription("");
    setTone("teal");
  }, [open]);

  function startEdit(cat: CategoryItem) {
    setEditId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setTone(normalizeCategoryTone(cat.tone));
  }

  function cancelEdit() {
    setEditId(null);
    setName("");
    setDescription("");
    setTone("teal");
  }

  async function handleSubmit() {
    if (name.trim().length < 2) {
      onToast("Nama kategori minimal 2 karakter.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        tone,
      };
      if (editId) {
        await apiFetch(`/api/categories/${encodeURIComponent(editId)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        onToast("Kategori berhasil diperbarui!");
        cancelEdit();
      } else {
        await apiFetch("/api/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onToast("Kategori baru berhasil ditambahkan!");
        cancelEdit();
      }
      await onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menyimpan kategori.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cat: CategoryItem) {
    if (!confirm(`Hapus kategori "${cat.name}"?`)) return;
    try {
      await apiFetch(`/api/categories/${encodeURIComponent(cat.id)}`, {
        method: "DELETE",
      });
      if (editId === cat.id) cancelEdit();
      await onSaved();
      onToast(`Kategori "${cat.name}" dihapus.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus kategori.");
    }
  }

  const preview = CATEGORY_TONE_PRESETS[tone];

  return (
    <Modal
      open={open}
      eyebrow={editId ? "UBAH KATEGORI" : "MANAJEMEN KATEGORI"}
      title="Kelola Kategori Kelas"
      onClose={onClose}
    >
      <div className="p-3.5 rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8] flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold text-[12px] text-[#1e2c25]">
            {editId ? "Edit Kategori" : "Tambah Kategori Baru"}
          </p>
          <span
            className="px-2.5 py-0.5 rounded-[6px] font-bold text-[10px] uppercase tracking-[0.7px]"
            style={{ backgroundColor: preview.coverBg, color: preview.catColor }}
          >
            {name.trim() ? name.trim().toUpperCase() : "PRATINJAU"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#1e2c25]">Nama Kategori</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Misal: PEMROGRAMAN"
              maxLength={32}
              className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[12px] text-[#1e2c25]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#1e2c25]">Deskripsi Singkat</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Opsional (maks. 160 karakter)"
              maxLength={160}
              className="w-full rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] px-3 py-2 text-[12px] text-[#1e2c25]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold text-[#1e2c25]">Tema Warna Kartu</label>
          <div className="flex flex-wrap gap-1.5">
            {TONE_KEYS.map((key) => {
              const p = CATEGORY_TONE_PRESETS[key];
              const active = tone === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTone(key)}
                  className={`px-2.5 py-1.5 rounded-[8px] border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? "border-[#214a38] ring-1 ring-[#214a38]/30 bg-[#fffdf8]"
                      : "border-[#dfd9c7] bg-[#fffdf8] opacity-80 hover:opacity-100"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: p.catColor }}
                  />
                  <span style={{ color: p.catColor }}>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {editId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="px-3.5 py-2 rounded-[9px] border border-[#dfd9c7] bg-[#fffdf8] text-[12px] font-bold text-[#56635b] cursor-pointer"
            >
              Batal Edit
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="px-4 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white text-[12px] font-bold cursor-pointer"
          >
            {editId ? "Simpan Kategori" : "+ Tambah Kategori"}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="font-bold text-[12px] text-[#1e2c25]">
            Daftar Kategori ({categories.length})
          </p>
          {currentUser.role === "guru" && (
            <span className="text-[11px] text-[#56635b]">
              Guru dapat mengubah/menghapus kategori buatan sendiri.
            </span>
          )}
        </div>

        <div className="border border-[#dfd9c7] rounded-[12px] overflow-hidden bg-[#fffdf8] max-h-[260px] overflow-y-auto custom-scrollbar">
          {categories.length > 0 ? (
            categories.map((cat, idx) => {
              const canManage =
                currentUser.role === "admin" || cat.createdBy === currentUser.id;
              return (
                <div key={cat.id}>
                  {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-[6px] font-bold text-[10px] uppercase tracking-[0.7px]"
                          style={{ backgroundColor: cat.coverBg, color: cat.catColor }}
                        >
                          {cat.name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#56635b]">
                          {cat.courseCount} kelas · Dibuat oleh {cat.creatorName}
                        </span>
                      </div>
                      {cat.description && (
                        <p className="text-[11px] text-[#56635b] mt-1 truncate">{cat.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            className="px-2.5 py-1 rounded-[7px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                          >
                            Hapus
                          </button>
                        </>
                      ) : (
                        <span className="px-2 py-1 rounded-[6px] bg-[#f3efe2] text-[#56635b] font-semibold text-[10px]">
                          {cat.createdBy === null ? "Bawaan Sistem" : "Milik Guru Lain"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="p-4 text-[12px] text-[#56635b]">Belum ada kategori.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
