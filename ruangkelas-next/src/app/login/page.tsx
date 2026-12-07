"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; redirectTo?: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      router.push(res.redirectTo || "/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chalkboard-bg min-h-screen relative overflow-hidden flex items-center justify-center px-4 py-10">
      {/* Shared SVG filter for authentic chalk-on-slate edge roughness */}
      <svg aria-hidden="true" className="absolute w-0 h-0 overflow-hidden">
        <defs>
          <filter id="chalk-rough" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" />
          </filter>
        </defs>
      </svg>

      {/* Corner Chalkboard Doodles */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-8 left-8 lg:top-10 lg:left-12 opacity-20 lg:opacity-30 -rotate-6"
      >
        <svg width="160" height="120" viewBox="0 0 160 120" fill="none" className="chalk-stroke">
          <path
            d="M18 88 L18 22 L92 88 Z"
            stroke="#f4f2e8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M18 74 L32 74 L32 88" stroke="#f7e49c" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M14 106 Q56 102 112 105"
            stroke="#f4f2e8"
            strokeWidth="1.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        </svg>
        <p className="font-chalk-accent chalk-text-yellow text-[22px] -mt-3 ml-2 tracking-wide">
          a² + b² = c²
        </p>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-8 right-8 lg:top-10 lg:right-14 opacity-20 lg:opacity-30 rotate-6 text-right"
      >
        <div className="flex items-center justify-end gap-3 mb-1">
          <svg width="34" height="34" viewBox="0 0 34 34" fill="none" className="chalk-stroke">
            <path
              d="M17 3 L20.5 12.5 L30.5 13 L22.5 19.5 L25.5 29.5 L17 23.5 L8.5 29.5 L11.5 19.5 L3.5 13 L13.5 12.5 Z"
              stroke="#f7e49c"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="chalk-stroke">
            <path
              d="M12 2 L14 9.5 L21.5 12 L14 14.5 L12 22 L10 14.5 L2.5 12 L10 9.5 Z"
              stroke="#f4f2e8"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="font-chalk-accent chalk-text-yellow text-[26px] leading-none">Selamat Belajar!</p>
        <svg width="150" height="28" viewBox="0 0 150 28" fill="none" className="chalk-stroke ml-auto mt-1">
          <path
            d="M138 6 C100 18, 52 19, 14 12 M22 6 L12 12 L20 20"
            stroke="#bce8d8"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute bottom-8 left-8 lg:bottom-10 lg:left-14 opacity-20 lg:opacity-30 rotate-3"
      >
        <svg width="165" height="95" viewBox="0 0 165 95" fill="none" className="chalk-stroke">
          <path
            d="M16 74 C36 66, 56 66, 74 75 L74 22 C56 13, 36 13, 16 21 Z"
            stroke="#f4f2e8"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M132 74 C112 66, 92 66, 74 75 L74 22 C92 13, 112 13, 132 21 Z"
            stroke="#f4f2e8"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M26 35 Q45 31 62 36 M26 48 Q45 44 62 49" stroke="#bce8d8" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M86 36 Q104 31 122 35 M86 49 Q104 44 122 48" stroke="#f7e49c" strokeWidth="1.4" strokeLinecap="round" />
          <path
            d="M144 38 L144 64 M150 38 L150 64 M156 38 L156 64 M140 58 L160 44"
            stroke="#f4f2e8"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute bottom-8 right-8 lg:bottom-10 lg:right-14 opacity-20 lg:opacity-30 -rotate-3 text-right"
      >
        <p className="font-chalk-accent chalk-text-mint text-[24px] mb-1 pr-2">f(x) = mx + c</p>
        <svg width="170" height="62" viewBox="0 0 170 62" fill="none" className="chalk-stroke">
          <path
            d="M18 36 L122 18 L142 22 L124 31 L20 49 Z"
            stroke="#f7e49c"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M122 18 L124 31 M28 35 L30 47" stroke="#f7e49c" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M14 55 L156 55 M30 55 L30 49 M55 55 L55 51 M80 55 L80 48 M105 55 L105 51 M130 55 L130 49"
            stroke="#f4f2e8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Center Content */}
      <div className="w-full max-w-[490px] relative z-10 flex flex-col gap-5 fade-in">
        {/* Brand Header in Chalk */}
        <div className="flex flex-col items-center">
          <div className="flex items-center justify-center gap-3.5">
            <span className="relative flex items-center justify-center w-[46px] h-[46px]">
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                fill="none"
                className="absolute inset-0 w-full h-full chalk-stroke"
              >
                <path
                  d="M24 3 C36 2.5, 45 11.5, 44.5 24 C44 36.5, 35 45, 23.5 44.5 C11.5 44, 3.5 35.5, 3.5 23.5 C3.5 11.5, 12.5 3.5, 24 3 Z"
                  stroke="#f7e49c"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 19 19"
                fill="none"
                className="chalk-stroke relative z-10"
              >
                <path
                  d="M9.5 15.8333C11.875 14.25 14.25 14.25 16.625 15.0417V3.95833C15.0417 3.16667 11.875 3.16667 9.5 5.54167C7.125 3.16667 3.95833 3.16667 2.375 3.95833V15.0417C4.75 14.25 7.125 14.25 9.5 15.8333ZM9.5 5.54167V15.8333"
                  stroke="#f4f2e8"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="font-chalk-display chalk-text text-[34px] md:text-[38px] leading-none tracking-wide">
              Ruangkelas
            </span>
          </div>
          <svg
            aria-hidden="true"
            width="210"
            height="14"
            viewBox="0 0 210 14"
            fill="none"
            className="chalk-stroke mt-1 opacity-80"
          >
            <path
              d="M8 8 C64 3, 142 4, 202 9"
              stroke="#f7e49c"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Chalk-Framed Login Panel */}
        <div className="chalk-panel relative rounded-[14px] p-6 md:p-8 flex flex-col gap-5">
          {/* Hand-Drawn Double Chalk Frame */}
          <svg
            aria-hidden="true"
            viewBox="0 0 490 540"
            preserveAspectRatio="none"
            fill="none"
            className="pointer-events-none absolute inset-0 w-full h-full chalk-stroke"
          >
            {/* Outer slightly imperfect chalk stroke */}
            <path
              d="M14 9 C140 5, 345 6, 476 10 C482 140, 483 395, 477 529 C340 534, 150 532, 13 530 C8 390, 9 145, 14 9 Z"
              stroke="#f4f2e8"
              strokeOpacity="0.82"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Inner dashed chalk guide */}
            <path
              d="M22 17 C150 14, 340 15, 468 18 C473 145, 474 390, 469 521 C335 524, 155 523, 21 522 C17 390, 18 150, 22 17 Z"
              stroke="#f4f2e8"
              strokeOpacity="0.34"
              strokeWidth="1.3"
              strokeDasharray="9 7"
              strokeLinecap="round"
            />
            {/* Small chalk corner ticks */}
            <path d="M6 26 L26 6 M464 6 L484 26 M6 514 L26 534 M464 534 L484 514" stroke="#f7e49c" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
          </svg>

          {/* Header */}
          <div className="relative z-10 flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <svg aria-hidden="true" width="18" height="6" viewBox="0 0 18 6" fill="none" className="chalk-stroke">
                <path d="M1 3 Q9 1 17 3" stroke="#f7e49c" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <p className="font-chalk-accent chalk-text-yellow text-[17px] font-bold tracking-[1.4px] uppercase leading-none">
                PORTAL MASUK
              </p>
              <svg aria-hidden="true" width="18" height="6" viewBox="0 0 18 6" fill="none" className="chalk-stroke">
                <path d="M1 3 Q9 5 17 3" stroke="#f7e49c" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <h1 className="font-chalk-display chalk-text text-[28px] md:text-[32px] leading-[1.2] tracking-wide">
              Masuk ke Ruangkelas
            </h1>
          </div>

          {/* Chalk Error Alert */}
          {error && (
            <div
              role="alert"
              className="relative z-10 flex items-start gap-2.5 border-2 border-dashed border-[#f7b8b8]/80 bg-[#4a1818]/35 text-[#ffd5d5] font-chalk-body text-[15px] px-3.5 py-2.5 rounded-[8px]"
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                className="chalk-stroke shrink-0 mt-0.5"
              >
                <path
                  d="M12 3 L21.5 19.5 L2.5 19.5 Z"
                  stroke="#f7b8b8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M12 9.5 L12 14 M12 16.8 L12 17.2" stroke="#f7b8b8" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="chalk-text-pink">{error}</span>
            </div>
          )}

          {/* Chalk Form */}
          <form onSubmit={handleSubmit} className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-email"
                className="font-chalk-accent chalk-text text-[20px] font-bold flex items-center gap-2 leading-none"
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="chalk-stroke"
                >
                  <path
                    d="M3.5 6.5 L20.5 6.5 L20.5 17.5 L3.5 17.5 Z"
                    stroke="#bce8d8"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M4 7 L12 13 L20 7"
                    stroke="#bce8d8"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Email</span>
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@ruangkelas.id"
                className="chalk-input font-chalk-body w-full px-3.5 py-2.5 text-[18px] tracking-wide"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="font-chalk-accent chalk-text text-[20px] font-bold flex items-center gap-2 leading-none"
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="chalk-stroke"
                >
                  <path
                    d="M6 11 L18 11 L18 20 L6 20 Z"
                    stroke="#bce8d8"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8.5 11 V7.5 C8.5 5.2, 10 3.8, 12 3.8 C14 3.8, 15.5 5.2, 15.5 7.5 V11"
                    stroke="#bce8d8"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                  <path d="M12 14.5 V16.8" stroke="#f7e49c" strokeWidth="1.9" strokeLinecap="round" />
                </svg>
                <span>Kata Sandi</span>
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="chalk-input font-chalk-body w-full pl-3.5 pr-11 py-2.5 text-[18px] tracking-wide"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  title={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#f4f2e8]/80 hover:text-[#f7e49c] focus-visible:outline-2 focus-visible:outline-dashed focus-visible:outline-[#f7e49c] cursor-pointer transition-colors"
                >
                  {showPassword ? (
                    <svg
                      aria-hidden="true"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="chalk-stroke"
                    >
                      <path
                        d="M2.5 12 C5.5 6.5, 18.5 6.5, 21.5 12 C18.5 17.5, 5.5 17.5, 2.5 12 Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.7" />
                      <path d="M4 19 L20 5" stroke="#f7e49c" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg
                      aria-hidden="true"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="chalk-stroke"
                    >
                      <path
                        d="M2.5 12 C5.5 6.5, 18.5 6.5, 21.5 12 C18.5 17.5, 5.5 17.5, 2.5 12 Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.7" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="chalk-btn w-full mt-2 py-3 px-4 flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 420 54"
                preserveAspectRatio="none"
                fill="none"
                className="pointer-events-none absolute inset-0 w-full h-full chalk-stroke"
              >
                <path
                  d="M6 7 C130 4, 290 5, 414 7 C416 20, 415 35, 413 47 C285 50, 135 49, 7 47 C4 34, 5 20, 6 7 Z"
                  stroke="#f7e49c"
                  strokeOpacity="0.88"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="relative z-10 font-chalk-display chalk-text-yellow text-[20px] tracking-wider">
                {loading ? "Memeriksa..." : "Masuk"}
              </span>
              {!loading && (
                <svg
                  aria-hidden="true"
                  width="22"
                  height="16"
                  viewBox="0 0 22 16"
                  fill="none"
                  className="relative z-10 chalk-stroke"
                >
                  <path
                    d="M2 8.5 Q10 7.5 19 8 M13.5 3 L19.5 8 L13.5 13"
                    stroke="#f7e49c"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
