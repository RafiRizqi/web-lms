"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { getRoleHomePath, ROLE_METADATA } from "@/lib/rbac-policy";
import type { Role } from "@/types/lms";

interface Props {
  currentRole: Role;
  requiredRole: Role;
  userName: string;
}

export function AccessDeniedView({ currentRole, requiredRole, userName }: Props) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const currentMeta = ROLE_METADATA[currentRole];
  const requiredMeta = ROLE_METADATA[requiredRole];
  const homePath = getRoleHomePath(currentRole);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore logout network error
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f5f2e8] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[540px] bg-[#fffdf8] border border-[#dfd9c7] rounded-[20px] overflow-hidden shadow-lg fade-in">
        <div className="chalk-banner px-6 py-5 text-white flex items-center justify-between gap-3">
          <div>
            <p className="font-bold text-[11px] tracking-[1.2px] text-[#f7e49c] uppercase">
              403 · AKSES DITOLAK (RBAC)
            </p>
            <h1 className="font-bold text-[22px] leading-[1.25] mt-1">
              Portal {requiredMeta.label} Terbatas
            </h1>
          </div>
          <span className="px-3 py-1 rounded-[8px] bg-[#f7e49c] text-[#1c3529] font-bold text-[11px] uppercase shrink-0">
            HTTP 403
          </span>
        </div>

        <div className="p-6 flex flex-col gap-4">
          <p className="text-[14px] text-[#1e2c25] leading-[1.5]">
            Halo <strong>{userName}</strong>, akun Anda saat ini masuk dengan peran{" "}
            <span className="inline-block px-2 py-0.5 rounded-[6px] bg-[#e5efe7] text-[#214a38] font-bold text-[12px]">
              {currentMeta.label}
            </span>{" "}
            sehingga tidak memiliki izin membuka portal{" "}
            <span className="inline-block px-2 py-0.5 rounded-[6px] bg-rose-50 text-rose-700 font-bold text-[12px]">
              {requiredMeta.label}
            </span>{" "}
            (<code>{requiredMeta.portalPath}</code>).
          </p>

          <div className="p-3.5 rounded-[12px] bg-[#f3efe2] border border-[#dfd9c7] text-[12px] text-[#56635b] flex flex-col gap-1">
            <p className="font-bold text-[#1e2c25]">Cakupan Hak Akses Anda ({currentMeta.label}):</p>
            <p>{currentMeta.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href={homePath}
              className="px-5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] transition-colors"
            >
              Kembali ke Portal {currentMeta.label}
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-[10px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[13px] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loggingOut ? "Keluar..." : "Keluar & Ganti Akun"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
