"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { ROLE_METADATA } from "@/lib/rbac-policy";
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
      <div className="flex items-center gap-3 pb-3 border-b border-[#dfd9c7]">
        <div className="w-10 h-10 rounded-[10px] bg-[#1c3529] text-[#f7e49c] font-bold text-[15px] flex items-center justify-center shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="font-bold text-[14px] text-[#1e2c25] truncate">{user.fullName}</p>
          <p className="text-[12px] text-[#56635b] truncate">{user.title}</p>
          <p className="text-[11px] text-[#56635b] truncate">{user.email}</p>
          <span className="inline-block mt-1 px-2 py-0.5 rounded-[6px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">
            Akses: {ROLE_METADATA[user.role].scope}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="profile-name-input" className="text-[11px] font-bold text-[#56635b] uppercase tracking-[0.5px]">
          Nama Panggilan
        </label>
        <div className="flex gap-2">
          <input
            id="profile-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-0 rounded-[8px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-1.5 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
          />
          <button
            type="button"
            disabled={savingName}
            onClick={handleSaveName}
            className="px-3 py-1.5 rounded-[8px] bg-[#214a38] text-white text-[12px] font-bold hover:bg-[#1c3529] disabled:opacity-50 cursor-pointer"
          >
            Simpan
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[#dfd9c7] flex flex-col gap-1.5">
        <span className="text-[11px] font-bold text-[#56635b] uppercase tracking-[0.5px]">Ganti Kata Sandi</span>
        <input
          type="password"
          value={currPass}
          onChange={(e) => setCurrPass(e.target.value)}
          placeholder="Kata sandi saat ini"
          className="w-full rounded-[8px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-1.5 text-[12px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
        <div className="flex gap-2">
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="Sandi baru (min. 8 karakter)"
            className="flex-1 min-w-0 rounded-[8px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-1.5 text-[12px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
          />
          <button
            type="button"
            disabled={savingPass}
            onClick={handleSavePassword}
            className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] text-[12px] font-bold shrink-0 disabled:opacity-50 cursor-pointer"
          >
            Ubah
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[#dfd9c7] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenHelp();
          }}
          className="w-full text-left px-3 py-2 rounded-[8px] hover:bg-[#f3efe2] text-[13px] font-medium text-[#1e2c25] cursor-pointer"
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
