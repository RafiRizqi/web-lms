import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { IconCheck, IconDownload, IconPlus } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { apiRequest } from '../lib/api';
import { formatDateId, getRoleLabel } from '../lib/format';
import type { UserRole } from '../context/AuthContext';

interface AdminUserRow {
  id: number;
  identifier: string;
  full_name: string;
  role: UserRole;
  email: string | null;
  is_active: number;
  created_at: string;
}

const CSV_TEMPLATE = [
  'identifier,full_name,role,password,email',
  'NIS202605,Budi Santoso,siswa,siswa123,',
  'NIP199003,Rina Marlina S.Pd.,guru,guru123,rina@rafilabs.id',
].join('\n');

export function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [roleFilter, setRoleFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  // Create / Edit User modal
  const [formOpen, setFormOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUserRow | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset Password modal
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [resetting, setResetting] = useState(false);

  // CSV Import modal
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvErr, setCsvErr] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvReport, setCsvReport] = useState<{
    imported: number;
    failed: number;
    errors: Array<{ row: number; identifier: string; reason: string }>;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (roleFilter) qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<{ users: AdminUserRow[] }>(`/admin/users?${qs.toString()}`);
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data akun.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 5000);
  }

  function openCreate() {
    setEditUser(null);
    setIdentifier('');
    setFullName('');
    setRole('student');
    setEmail('');
    setPassword('');
    setFormErr('');
    setFormOpen(true);
  }

  function openEdit(u: AdminUserRow) {
    setEditUser(u);
    setIdentifier(u.identifier);
    setFullName(u.full_name);
    setRole(u.role);
    setEmail(u.email || '');
    setPassword('');
    setFormErr('');
    setFormOpen(true);
  }

  async function handleSaveUser(e: FormEvent) {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      if (editUser) {
        await apiRequest(`/admin/users/${editUser.id}`, {
          method: 'PATCH',
          body: {
            identifier: identifier.trim(),
            fullName: fullName.trim(),
            role,
            email: email.trim(),
          },
        });
        flash(`Data akun ${fullName.trim()} berhasil diperbarui.`);
      } else {
        await apiRequest('/admin/users', {
          method: 'POST',
          body: {
            identifier: identifier.trim(),
            fullName: fullName.trim(),
            role,
            email: email.trim(),
            password,
          },
        });
        flash(`Akun baru ${fullName.trim()} berhasil dibuat.`);
      }
      setFormOpen(false);
      await loadUsers();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(u: AdminUserRow) {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { isActive: u.is_active !== 1 },
      });
      await loadUsers();
      flash(
        u.is_active === 1
          ? `Akun ${u.full_name} dinonaktifkan.`
          : `Akun ${u.full_name} diaktifkan kembali.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetErr('');
    setResetting(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/users/${resetTarget.id}/reset-password`,
        { method: 'POST', body: { newPassword } },
      );
      setResetTarget(null);
      setNewPassword('');
      flash(res.message);
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : 'Gagal mereset kata sandi.');
    } finally {
      setResetting(false);
    }
  }

  function handleCsvFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function downloadTemplate() {
    const blob = new Blob(['\uFEFF' + CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-impor-akun-rafihub.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportCsv(e: FormEvent) {
    e.preventDefault();
    setCsvErr('');
    setCsvReport(null);
    setCsvImporting(true);
    try {
      const res = await apiRequest<{
        imported: number;
        failed: number;
        errors: Array<{ row: number; identifier: string; reason: string }>;
      }>('/admin/users/import-csv', {
        method: 'POST',
        body: { csv: csvText },
      });
      setCsvReport(res);
      if (res.imported > 0) {
        await loadUsers();
      }
    } catch (err) {
      setCsvErr(err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      setCsvImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
            Kelola Pengguna
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Tambah akun Admin, Guru, dan Siswa secara satuan atau impor massal CSV, serta reset kata sandi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCsvErr('');
              setCsvReport(null);
              setCsvOpen(true);
            }}
            className="rf-btn rf-btn-secondary"
          >
            Impor CSV
          </button>
          <button type="button" onClick={openCreate} className="rf-btn rf-btn-primary">
            <IconPlus size={16} />
            <span>Tambah Akun</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--teal-tint)',
            borderColor: 'var(--teal-border)',
            color: 'var(--teal)',
          }}
        >
          <IconCheck size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filter */}
      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="flex-1 max-w-md">
            <label htmlFor="user-search" className="visually-hidden">
              Cari NIS, NIP, nama, atau email
            </label>
            <input
              id="user-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIS/NIP, nama lengkap, atau email..."
              className="w-full"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter peran">
            {[
              { value: '', label: 'Semua Peran' },
              { value: 'student', label: 'Siswa' },
              { value: 'teacher', label: 'Guru' },
              { value: 'admin', label: 'Admin' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setRoleFilter(item.value)}
                aria-pressed={roleFilter === item.value}
                className={`rf-btn rf-btn-sm ${
                  roleFilter === item.value ? 'rf-btn-navy' : 'rf-btn-secondary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </form>
      </search>

      {loading ? (
        <LoadingState label="Memuat daftar pengguna..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadUsers} />
      ) : users.length === 0 ? (
        <EmptyState
          title="Pengguna tidak ditemukan"
          description="Coba ubah filter peran atau kata kunci pencarian Anda."
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabel daftar akun pengguna RafiHub"
          className="rf-table-wrapper"
        >
          <table className="rf-table rf-table-stack">
            <caption>Daftar seluruh akun pengguna RafiHub</caption>
            <thead>
              <tr>
                <th>Nama Lengkap</th>
                <th>NIS / NIP / Username</th>
                <th>Peran</th>
                <th>Email</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <th>{u.full_name}</th>
                  <td data-label="Identifier" className="font-mono-data">
                    {u.identifier}
                  </td>
                  <td data-label="Peran">
                    <span
                      className={
                        u.role === 'admin'
                          ? 'rf-badge rf-badge-sakit'
                          : u.role === 'teacher'
                            ? 'rf-badge rf-badge-hadir'
                            : 'rf-badge rf-badge-neutral'
                      }
                    >
                      {getRoleLabel(u.role)}
                    </span>
                  </td>
                  <td data-label="Email">{u.email || '-'}</td>
                  <td data-label="Status">
                    <span
                      className={
                        u.is_active === 1 ? 'rf-badge rf-badge-hadir' : 'rf-badge rf-badge-alpha'
                      }
                    >
                      {u.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td data-label="Dibuat">{formatDateId(u.created_at)}</td>
                  <td data-label="Aksi">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="rf-btn rf-btn-secondary rf-btn-sm"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(u);
                          setNewPassword('');
                          setResetErr('');
                        }}
                        className="rf-btn rf-btn-secondary rf-btn-sm"
                      >
                        Reset Sandi
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(u)}
                        className={`rf-btn rf-btn-sm ${
                          u.is_active === 1 ? 'rf-btn-danger' : 'rf-btn-primary'
                        }`}
                      >
                        {u.is_active === 1 ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: Create / Edit User */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editUser ? 'Ubah Data Akun' : 'Tambah Akun Baru'}
        subtitle="Email bersifat opsional; pengguna masuk memakai NIS/NIP atau username."
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label htmlFor="u-identifier" className="mb-1.5 block text-sm font-semibold text-slate-800">
              NIS / NIP / Username <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="u-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Contoh: NIS202605"
              className="font-mono-data w-full"
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="u-fullname" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Nama Lengkap <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="u-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama lengkap pengguna"
              className="w-full"
              required
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-slate-800">
              Peran <span aria-hidden="true" className="text-red-700">*</span>
            </legend>
            <div className="flex flex-wrap gap-4">
              {(['student', 'teacher', 'admin'] as const).map((r) => (
                <label key={r} className="inline-flex min-h-[44px] items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="u-role"
                    checked={role === r}
                    onChange={() => setRole(r)}
                  />
                  <span>{getRoleLabel(r)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="u-email" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Email (Opsional)
            </label>
            <input
              id="u-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@sekolah.id"
              className="w-full"
            />
          </div>

          {!editUser && (
            <div>
              <label htmlFor="u-password" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kata Sandi Awal <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <input
                id="u-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                placeholder="Minimal 6 karakter"
                className="w-full"
                required
              />
            </div>
          )}

          {formErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {formErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={saving} className="rf-btn rf-btn-primary">
              {saving ? 'Menyimpan...' : editUser ? 'Simpan Perubahan' : 'Buat Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Reset Password */}
      <Modal
        open={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        title="Reset Kata Sandi Pengguna"
        subtitle={resetTarget ? `${resetTarget.full_name} (${resetTarget.identifier})` : ''}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label htmlFor="reset-pw" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Kata Sandi Baru <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="reset-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              placeholder="Minimal 6 karakter"
              className="w-full"
              required
              autoFocus
            />
          </div>
          {resetErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {resetErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResetTarget(null)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={resetting} className="rf-btn rf-btn-navy">
              {resetting ? 'Mereset...' : 'Simpan Kata Sandi Baru'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CSV Import */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Impor Akun Massal via CSV"
        subtitle="Kolom wajib: identifier, full_name, role (siswa/guru/admin), password. Kolom email opsional."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5">
            <span className="text-xs text-slate-700">Butuh contoh format CSV yang siap diisi?</span>
            <button
              type="button"
              onClick={downloadTemplate}
              className="rf-btn rf-btn-secondary rf-btn-sm"
            >
              <IconDownload size={14} />
              <span>Unduh Template CSV</span>
            </button>
          </div>

          <div>
            <label htmlFor="csv-file" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Pilih File CSV (Opsional)
            </label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileUpload}
              className="block w-full text-sm text-slate-700"
            />
          </div>

          <div>
            <label htmlFor="csv-textarea" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Atau Tempel Isi CSV di Sini <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <textarea
              id="csv-textarea"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={CSV_TEMPLATE}
              className="font-mono-data w-full text-xs"
              rows={6}
              required
            />
          </div>

          {csvErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {csvErr}
            </p>
          )}

          {csvReport && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-2">
              <p className="font-semibold text-slate-900">
                Hasil impor: {csvReport.imported} berhasil, {csvReport.failed} gagal.
              </p>
              {csvReport.errors.length > 0 && (
                <ul className="list-disc pl-5 text-xs space-y-1" style={{ color: 'var(--red-text)' }}>
                  {csvReport.errors.map((e, idx) => (
                    <li key={idx}>
                      Baris {e.row} ({e.identifier}): {e.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCsvOpen(false)} className="rf-btn rf-btn-secondary">
              Tutup
            </button>
            <button type="submit" disabled={csvImporting} className="rf-btn rf-btn-primary">
              {csvImporting ? 'Mengimpor...' : 'Jalankan Impor CSV'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
