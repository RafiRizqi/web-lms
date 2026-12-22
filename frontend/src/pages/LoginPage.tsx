import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandMark, IconEye, IconEyeOff } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { ThemeToggleButton } from '../context/ThemeContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin Sekolah', identifier: 'admin', password: 'admin123', role: 'Admin' },
  { label: 'Sari Wijaya, S.Pd.', identifier: 'NIP198501', password: 'guru123', role: 'Guru' },
  { label: 'Rafi Ramadhan', identifier: 'NIS202601', password: 'siswa123', role: 'Siswa' },
];

const ROLE_GUIDE = [
  {
    role: 'Siswa',
    detail: 'Akses jadwal mingguan, materi kelas, absensi, tugas, kuis, dan rapor digital.',
  },
  {
    role: 'Guru',
    detail: 'Kelola materi, sesi absensi, penugasan, penilaian kuis, dan rekap nilai kelas.',
  },
  {
    role: 'Admin',
    detail: 'Atur data pengguna, tahun semester aktif, pembagian kelas, serta pengumuman sekolah.',
  },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke RafiHub.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(id: string, pass: string) {
    setIdentifier(id);
    setPassword(pass);
    setError('');
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-page)] lg:grid lg:grid-cols-12">
      {/* Left Academic Editorial Panel (Desktop) */}
      <aside
        aria-label="Tentang RafiHub"
        className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:col-span-6 xl:p-14 text-white"
        style={{
          background: 'linear-gradient(160deg, #132847 0%, #1b365d 58%, #163e52 100%)',
        }}
      >
        <BrandMark inverted />

        <div className="max-w-lg space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">
              Portal Pembelajaran Kelas
            </p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white xl:text-[2.35rem]">
              Satu Ruang untuk Jadwal, Materi, dan Evaluasi Belajar
            </h2>
            <p className="text-sm leading-relaxed text-slate-200 xl:text-base">
              RafiHub menyatukan kegiatan belajar mengajar harian sekolah dalam antarmuka yang tenang, terstruktur, dan mudah digunakan di komputer maupun ponsel.
            </p>
          </div>

          <dl className="divide-y divide-white/15 border-t border-b border-white/15">
            {ROLE_GUIDE.map((item) => (
              <div key={item.role} className="grid grid-cols-12 gap-3 py-4">
                <dt className="col-span-3 text-sm font-semibold text-white">{item.role}</dt>
                <dd className="col-span-9 text-sm leading-relaxed text-slate-200">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="text-xs text-slate-300">
          RafiHub · Sistem Pembelajaran Kelas oleh RafiLabs
        </p>
      </aside>

      {/* Right Authentication Column */}
      <div className="flex min-h-dvh flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 xl:col-span-6">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <ThemeToggleButton />
        </div>

        <main className="rf-enter mx-auto my-auto w-full max-w-md space-y-5 py-8">
          <section className="rf-surface rf-card-accent-navy p-6 sm:p-7">
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
              Masuk ke RafiHub
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Gunakan NIS, NIP, atau username akun sekolah Anda.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate={false}>
              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  NIS / NIP / Username <span aria-hidden="true" className="text-red-700">*</span>
                </label>
                <input
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="Contoh: NIS202601"
                  className="w-full"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Kata Sandi <span aria-hidden="true" className="text-red-700">*</span>
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    placeholder="Masukkan kata sandi"
                    className="w-full pr-12"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  >
                    {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-lg border px-3.5 py-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--red-bg)',
                    borderColor: 'var(--red-border)',
                    color: 'var(--red-text)',
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="rf-btn rf-btn-primary w-full"
              >
                {submitting ? 'Memeriksa...' : 'Masuk'}
              </button>
            </form>
          </section>

          <section className="rf-surface p-4 space-y-2.5">
            <h2
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-secondary)' }}
            >
              Akun Demo
            </h2>
            <div className="rf-stagger grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.identifier}
                  type="button"
                  onClick={() => fillDemo(acc.identifier, acc.password)}
                  className="rf-card-interactive flex min-h-[44px] flex-col items-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#0f766e] hover:bg-teal-50/40"
                >
                  <span className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                    {acc.role}
                  </span>
                  <span className="font-mono-data mt-0.5 w-full truncate text-xs text-slate-700">
                    {acc.identifier}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </main>

        <p className="text-center text-xs lg:hidden" style={{ color: 'var(--text-muted)' }}>
          RafiHub · Sistem Pembelajaran Kelas oleh RafiLabs
        </p>
        <div className="hidden h-9 lg:block" aria-hidden="true" />
      </div>
    </div>
  );
}
