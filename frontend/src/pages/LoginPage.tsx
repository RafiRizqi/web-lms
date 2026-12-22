import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Atmosphere3D } from '../components/Atmosphere3D';
import { CardCornerMotif, CardTopSkyline, LoginBackdropOrnaments } from '../components/CalmOrnaments';
import { IconEye, IconEyeOff } from '../components/Icons';
import { LoginBrand3D } from '../components/LoginBrand3D';
import { useAuth } from '../context/AuthContext';
import { usePortal3D } from '../context/Portal3DContext';
import { AmbientMotionToggle, TimeAtmospherePill } from '../context/TimeAtmosphereContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin Sekolah', identifier: 'admin', password: 'admin123', role: 'Admin' },
  { label: 'Sari Wijaya, S.Pd.', identifier: 'NIP198501', password: 'guru123', role: 'Guru' },
  { label: 'Rafi Ramadhan', identifier: 'NIS202601', password: 'siswa123', role: 'Siswa' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const { beginLoginCharge, cancelLoginCharge, startLoginWarp, stageState } = usePortal3D();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [warpExiting, setWarpExiting] = useState(false);
  const warpTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (warpTimerRef.current !== null) {
        window.clearTimeout(warpTimerRef.current);
      }
    };
  }, []);

  if (user && !launching) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setLaunching(true);
    beginLoginCharge();
    try {
      await login(identifier.trim(), password);
      const warped = startLoginWarp();
      if (warped) {
        setWarpExiting(true);
        warpTimerRef.current = window.setTimeout(() => {
          warpTimerRef.current = null;
          navigate('/', { replace: true });
        }, 140);
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      cancelLoginCharge();
      setLaunching(false);
      setWarpExiting(false);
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
    <div className="relative flex min-h-dvh flex-col justify-center overflow-hidden bg-[var(--bg-page)] px-4 py-10 sm:px-6">
      <Atmosphere3D variant="login" fallback={<LoginBackdropOrnaments />} />
      <div className="fixed right-4 top-4 z-20 flex items-center gap-1.5 sm:right-6 sm:top-6">
        <TimeAtmospherePill />
        <AmbientMotionToggle />
      </div>
      <main
        className={`rf-enter relative z-10 mx-auto w-full max-w-md space-y-6 transition-all duration-200 ease-out ${
          warpExiting
            ? 'pointer-events-none scale-105 opacity-0'
            : stageState === 'logout-warping'
              ? 'pointer-events-none scale-95 opacity-0'
              : ''
        }`}
      >
        <LoginBrand3D />

        <div className="relative">
          <CardTopSkyline align="center" />
          <section className="rf-surface rf-card-accent-navy group relative overflow-hidden p-6 sm:p-7">
          <CardCornerMotif tone="navy" />
          <h1 className="relative z-10 text-xl font-bold" style={{ color: 'var(--navy)' }}>
            Masuk
          </h1>

          <form onSubmit={handleSubmit} className="relative z-10 mt-5 space-y-4" noValidate={false}>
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
                placeholder="NIS / NIP / Username"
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
                  placeholder="Kata sandi"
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
        </div>

        <section className="rf-surface p-4 space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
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
                <span className="font-mono-data mt-0.5 text-xs text-slate-700 truncate w-full">
                  {acc.identifier}
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
