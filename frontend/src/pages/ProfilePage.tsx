import { useState, type FormEvent } from 'react';
import { CardCornerMotif, EditorialHeaderCard } from '../components/CalmOrnaments';
import { useAuth } from '../context/AuthContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { apiRequest } from '../lib/api';
import { getInitials, getRoleLabel } from '../lib/format';

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'auto', label: 'Otomatis' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
];

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { mode, setMode } = useTheme();
  const [email, setEmail] = useState(user?.email || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  if (!user) return null;

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/profile', {
        method: 'PATCH',
        body: { email: email.trim() },
      });
      await refreshUser();
      setProfileMsg(res.message);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPassword !== confirmPassword) {
      setPwErr('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setPwMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="rf-enter max-w-3xl space-y-8">
      <EditorialHeaderCard variant="arcs">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
          Profil
        </h1>
      </EditorialHeaderCard>

      {/* Identity Summary */}
      <section className="rf-surface group relative overflow-hidden p-6">
        <CardCornerMotif tone="navy" />
        <div className="relative flex items-center gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
            style={{ backgroundColor: 'var(--brand-navy)' }}
            aria-hidden="true"
          >
            {getInitials(user.fullName)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user.fullName}</h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {getRoleLabel(user.role)} |{' '}
              <span className="font-mono-data font-medium text-slate-800">{user.identifier}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 max-w-md space-y-4">
          <div>
            <label htmlFor="profile-email" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Email (Opsional)
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="nama@sekolah.id"
              className="w-full"
            />
          </div>
          {profileErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {profileErr}
            </p>
          )}
          {profileMsg && (
            <p role="status" className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
              {profileMsg}
            </p>
          )}
          <button type="submit" disabled={savingProfile} className="rf-btn rf-btn-primary">
            {savingProfile ? 'Menyimpan...' : 'Simpan'}
          </button>
        </form>
      </section>

      {/* Display Settings */}
      <section className="rf-surface p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
            Pengaturan Tampilan
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Mode Otomatis mengikuti preferensi tema terang atau gelap pada perangkat Anda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {THEME_OPTIONS.map((item) => {
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(item.value)}
                className="min-h-[40px] rounded-lg border px-4 py-1.5 text-sm font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--teal-tint)',
                        borderColor: 'var(--teal)',
                        color: 'var(--teal)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Change Password */}
      <section className="rf-surface p-6">
        <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
          Ganti Kata Sandi
        </h2>

        <form onSubmit={handleChangePassword} className="mt-5 max-w-md space-y-4">
          <div>
            <label htmlFor="pw-current" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Kata Sandi Saat Ini <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="pw-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className="w-full"
              required
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Kata Sandi Baru <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="pw-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              placeholder="Minimal 6 karakter"
              className="w-full"
              required
            />
          </div>
          <div>
            <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Ulangi Kata Sandi Baru <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="pw-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              placeholder="Minimal 6 karakter"
              className="w-full"
              required
            />
          </div>

          {pwErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {pwErr}
            </p>
          )}
          {pwMsg && (
            <p role="status" className="text-sm font-medium" style={{ color: 'var(--teal)' }}>
              {pwMsg}
            </p>
          )}
          <button type="submit" disabled={savingPw} className="rf-btn rf-btn-navy">
            {savingPw ? 'Memperbarui...' : 'Ganti Kata Sandi'}
          </button>
        </form>
      </section>
    </div>
  );
}
