import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandMark, IconEye, IconEyeOff } from '../components/Icons';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin Sekolah', identifier: 'admin', password: 'admin123', role: 'Admin' },
  { label: 'Sari Wijaya, S.Pd.', identifier: 'NIP198501', password: 'guru123', role: 'Guru' },
  { label: 'Rafi Ramadhan', identifier: 'NIS202601', password: 'siswa123', role: 'Siswa' },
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
    <div className="flex min-h-dvh flex-col bg-[var(--bg-page)]">
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Identity Column */}
          <section className="lg:col-span-6 space-y-6">
            <BrandMark />
            <div className="space-y-3">
              <h1
                className="text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ color: 'var(--navy)' }}
              >
                Ruang kelas digital yang tertata untuk sekolah dan angkatan.
              </h1>
              <p className="max-w-lg text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Akses jadwal rutin mingguan, materi tiap pertemuan, pencatatan absensi, serta
                pengumpulan dan rekap nilai tugas dalam satu tempat.
              </p>
            </div>

            <div className="rf-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--navy)' }}>
                  Akun Demo Siap Coba
                </h2>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Klik untuk mengisi formulir
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.identifier}
                    type="button"
                    onClick={() => fillDemo(acc.identifier, acc.password)}
                    className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition-colors hover:border-[#0f766e] hover:bg-teal-50/40"
                  >
                    <span className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                      {acc.role}
                    </span>
                    <span className="mt-0.5 text-sm font-semibold text-slate-900 truncate w-full">
                      {acc.label}
                    </span>
                    <span className="font-mono-data text-xs text-slate-600">{acc.identifier}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Right Sign-in Form */}
          <section className="lg:col-span-6">
            <div className="rf-surface p-6 sm:p-8">
              <h2 className="text-xl font-bold" style={{ color: 'var(--navy)' }}>
                Masuk ke RafiHub
              </h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Gunakan NIS, NIP, atau username yang diberikan oleh Admin sekolah.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate={false}>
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
                    placeholder="Contoh: NIS202601 atau NIP198501"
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
                      placeholder="Masukkan kata sandi Anda"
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
                  {submitting ? 'Memeriksa akun...' : 'Masuk ke Portal Kelas'}
                </button>
              </form>
            </div>
          </section>
        </div>
      </main>
      <footer
        className="border-t bg-white px-4 py-3 text-center text-xs"
        style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}
      >
        RafiHub oleh RafiLabs
      </footer>
    </div>
  );
}
