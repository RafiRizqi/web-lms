"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { AuthUser } from "@/types/lms";

interface Props {
  user: AuthUser;
  onRefresh: () => Promise<void>;
  onOpenHelp: () => void;
  onLogout: () => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function AccountPopover({ user, onRefresh, onOpenHelp, onLogout, onClose, onToast }: Props) {
  const [name, setName] = useState(user.name);
  const [currPass, setCurrPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  async function handleSaveName() {
    const trimmed = name.trim();
    if (!trimmed) {
      onToast("Nama panggilan tidak boleh kosong.");
      return;
    }
    setSavingName(true);
    try {
      await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: trimmed }),
      });
      onClose();
      await onRefresh();
      onToast("Nama panggilan diperbarui.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal memperbarui nama.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleSavePassword() {
    if (!currPass || !newPass) {
      onToast("Isi kata sandi saat ini dan kata sandi baru.");
      return;
    }
    if (newPass.length < 8) {
      onToast("Kata sandi baru minimal 8 karakter.");
      return;
    }
    setSavingPass(true);
    try {
      await apiFetch("/api/profile/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword: currPass, newPassword: newPass }),
      });
      setCurrPass("");
      setNewPass("");
      onClose();
      onToast("Kata sandi berhasil diperbarui!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengganti kata sandi.");
    } finally {
      setSavingPass(false);
    }
  }

  return (
    <div className="p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3 pb-3 border-b border-[#dde8e4]">
        <div className="w-10 h-10 rounded-[10px] bg-[#104339] text-[#e3f58e] font-bold text-[15px] flex items-center justify-center shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-[14px] text-[#142c2b] truncate">{user.fullName}</p>
          <p className="text-[12px] text-[#526965] truncate">{user.title}</p>
          <p className="text-[11px] text-[#526965] truncate">{user.email}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="profile-name-input" className="text-[11px] font-bold text-[#526965] uppercase tracking-[0.5px]">
          Nama Panggilan
        </label>
        <div className="flex gap-2">
          <input
            id="profile-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-0 rounded-[8px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-1.5 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
          />
          <button
            type="button"
            disabled={savingName}
            onClick={handleSaveName}
            className="px-3 py-1.5 rounded-[8px] bg-[#11614f] text-white text-[12px] font-bold hover:bg-[#104339] disabled:opacity-50 cursor-pointer"
          >
            Simpan
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[#dde8e4] flex flex-col gap-1.5">
        <span className="text-[11px] font-bold text-[#526965] uppercase tracking-[0.5px]">Ganti Kata Sandi</span>
        <input
          type="password"
          value={currPass}
          onChange={(e) => setCurrPass(e.target.value)}
          placeholder="Kata sandi saat ini"
          className="w-full rounded-[8px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-1.5 text-[12px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
        />
        <div className="flex gap-2">
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="Sandi baru (min. 8 karakter)"
            className="flex-1 min-w-0 rounded-[8px] border border-[#dde8e4] bg-[#f7faf9] px-3 py-1.5 text-[12px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
          />
          <button
            type="button"
            disabled={savingPass}
            onClick={handleSavePassword}
            className="px-3 py-1.5 rounded-[8px] border border-[#dde8e4] hover:bg-[#f7faf9] text-[#142c2b] text-[12px] font-bold shrink-0 disabled:opacity-50 cursor-pointer"
          >
            Ubah
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[#dde8e4] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenHelp();
          }}
          className="w-full text-left px-3 py-2 rounded-[8px] hover:bg-[#f7faf9] text-[13px] font-medium text-[#142c2b] cursor-pointer"
        >
          Pusat bantuan
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full text-left px-3 py-2 rounded-[8px] hover:bg-rose-50 text-[13px] font-bold text-rose-700 cursor-pointer"
        >
          Keluar (Ganti Akun)
        </button>
      </div>
    </div>
  );
}
