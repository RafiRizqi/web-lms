"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#f6f8f9]">
      <div className="w-full max-w-[480px] flex flex-col gap-5 fade-in">
        <div className="flex items-center justify-center gap-[10px]">
          <span className="bg-[#11614f] rounded-[12px] p-[9px] flex items-center justify-center">
            <img src="/assets/ikon-book-brand.svg" width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
          </span>
          <span className="font-bold text-[22px] leading-[1.25] text-[#142c2b]">Ruangkelas</span>
        </div>

        <div className="bg-white border border-[#dde8e4] rounded-[20px] p-6 md:p-8 flex flex-col gap-5 shadow-sm">
          <div className="flex flex-col gap-1.5">
            <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">PORTAL MASUK</p>
            <h1 className="font-bold text-[24px] leading-[1.25] text-[#142c2b]">Masuk ke Ruangkelas</h1>
            <p className="text-[13px] text-[#526965]">Gunakan akun Admin, Guru, atau Siswa yang terdaftar di database.</p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-medium px-3.5 py-2.5 rounded-[10px]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-email" className="text-[12px] font-bold text-[#142c2b]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@ruangkelas.id"
                className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] placeholder-[#526965] focus:outline-none focus:border-[#11614f]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-password" className="text-[12px] font-bold text-[#142c2b]">
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] px-3.5 py-2.5 text-[13px] text-[#142c2b] placeholder-[#526965] focus:outline-none focus:border-[#11614f]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#11614f] hover:bg-[#104339] disabled:opacity-60 text-white font-bold text-[13px] py-3 rounded-[10px] transition-colors mt-1 cursor-pointer"
            >
              {loading ? "Memeriksa..." : "Masuk"}
            </button>
          </form>

          <div className="pt-4 border-t border-[#dde8e4] text-center">
            <p className="text-[12px] text-[#526965]">
              Gunakan email dan kata sandi resmi yang terdaftar di sistem Ruangkelas.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
