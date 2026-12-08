"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { DashboardIcon, DashboardPageHeader } from "@/components/shared/DashboardUI";
import { RoleBadge } from "./AdminDasbor";
import type { AdminBootstrap } from "@/types/lms";

interface Props {
  data: AdminBootstrap;
  onOpenUserModal: (userId: number | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const ROLE_FILTERS = ["Semua", "admin", "guru", "siswa"] as const;

export function AdminUsers({ data, onOpenUserModal, onRefresh, onToast }: Props) {
  const [roleFilter, setRoleFilter] = useState<string>("Semua");
  const [search, setSearch] = useState("");

  const q = search.trim().toLowerCase();
  const filtered = data.users.filter((u) => {
    const matchRole = roleFilter === "Semua" || u.role === roleFilter;
    const matchQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q);
    return matchRole && matchQuery;
  });

  async function handleDelete(userId: number) {
    if (!confirm("Yakin ingin menghapus pengguna ini dari database?")) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, { method: "DELETE" });
      await onRefresh();
      onToast("Pengguna berhasil dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus pengguna.");
    }
  }

  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <DashboardPageHeader
        icon="users"
        title="Pengguna"
        count={data.users.length}
        actions={
          <button
            type="button"
            onClick={() => onOpenUserModal(null)}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Pengguna</span>
          </button>
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {ROLE_FILTERS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3.5 py-2 rounded-[8px] text-[12px] font-semibold transition-colors cursor-pointer ${
                roleFilter === r
                  ? "bg-[#214a38] text-white"
                  : "bg-[#fffdf8] border border-[#dfd9c7] text-[#56635b] hover:bg-[#f3efe2]"
              }`}
            >
              {r === "Semua" ? `Semua (${data.users.length})` : r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau email..."
          className="w-full md:w-[250px] rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] px-3.5 py-2 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
        />
      </div>

      <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
        {filtered.length > 0 ? (
          filtered.map((u) => {
            const isSelf = u.id === data.user.id;
            return (
              <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[9px] bg-[#f3efe2] border border-[#dfd9c7] text-[#214a38] font-bold text-[13px] flex items-center justify-center shrink-0">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[14px] text-[#1e2c25]">{u.fullName}</p>
                      <RoleBadge role={u.role} />
                      {isSelf && <span className="text-[10px] font-semibold text-[#56635b]">(Anda)</span>}
                    </div>
                    <p className="text-[12px] text-[#56635b] truncate">{u.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenUserModal(u.id)}
                    className="px-3 py-1.5 rounded-[8px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] transition-colors cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => handleDelete(u.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-rose-200 bg-[#fffdf8] hover:bg-rose-50 text-rose-700 font-bold text-[12px] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-6 text-center text-[13px] text-[#56635b]">Tidak ada pengguna</div>
        )}
      </div>
    </div>
  );
}
