import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ConfirmModal } from '../components/ConfirmModal';
import { CardCornerMotif, EditorialHeaderCard } from '../components/CalmOrnaments';
import { IconPlus, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDateTimeId, getRoleLabel } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';

interface AnnouncementItem {
  id: number;
  scope: 'school' | 'class';
  class_id: number | null;
  class_name: string | null;
  title: string;
  body: string;
  created_by: number;
  author_name: string;
  author_role: string;
  created_at: string;
}

interface SimpleClass {
  id: number;
  name: string;
}

export function AnnouncementsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [classes, setClasses] = useState<SimpleClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'school' | 'class'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [scope, setScope] = useState<'school' | 'class'>(user?.role === 'admin' ? 'school' : 'class');
  const [classId, setClassId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [annRes, clsRes] = await Promise.all([
        apiRequest<{ announcements: AnnouncementItem[] }>('/announcements'),
        user?.role !== 'student'
          ? apiRequest<{ classes: SimpleClass[] }>('/classes')
          : Promise.resolve({ classes: [] }),
      ]);
      setItems(annRes.announcements);
      setClasses(clsRes.classes);
      if (clsRes.classes.length > 0 && !classId) {
        setClassId(String(clsRes.classes[0].id));
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat pengumuman.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [user?.role, classId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return subscribeRealtime('announcement:updated', () => {
      void loadData(true);
    });
  }, [loadData]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await apiRequest('/announcements', {
        method: 'POST',
        body: {
          scope,
          classId: scope === 'class' ? Number(classId) : null,
          title: title.trim(),
          body: body.trim(),
        },
      });
      setTitle('');
      setBody('');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menerbitkan pengumuman.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDeleteAnnouncement() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/announcements/${deleteTarget.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus pengumuman.');
    } finally {
      setDeleting(false);
    }
  }

  const visibleItems = items.filter((a) => (filterScope === 'all' ? true : a.scope === filterScope));
  const canCreate = user?.role === 'admin' || (user?.role === 'teacher' && classes.length > 0);

  return (
    <div className="rf-enter space-y-6">
      <EditorialHeaderCard variant="waves">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
            Pengumuman
          </h1>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setScope(user?.role === 'admin' ? 'school' : 'class');
                setModalOpen(true);
              }}
              className="rf-btn rf-btn-primary"
            >
              <IconPlus size={16} />
              <span>Buat Pengumuman</span>
            </button>
          )}
        </div>
      </EditorialHeaderCard>

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter jenis pengumuman">
        {[
          { key: 'all', label: 'Semua' },
          { key: 'school', label: 'Sekolah' },
          { key: 'class', label: 'Kelas' },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilterScope(f.key as 'all' | 'school' | 'class')}
            aria-pressed={filterScope === f.key}
            className={`rf-btn rf-btn-sm ${
              filterScope === f.key ? 'rf-btn-navy' : 'rf-btn-secondary'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Memuat pengumuman..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : visibleItems.length === 0 ? (
        <EmptyState title="Belum ada pengumuman" />
      ) : (
        <div className="rf-stagger space-y-4">
          {visibleItems.map((ann) => {
            const canDelete = user?.role === 'admin' || ann.created_by === user?.id;
            const tone = ann.scope === 'school' ? 'navy' : 'teal';
            return (
              <article
                key={ann.id}
                className="rf-surface rf-card-interactive group relative overflow-hidden p-5"
              >
                <CardCornerMotif tone={tone} />
                <div className="relative flex items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={
                        ann.scope === 'school'
                          ? 'rf-badge rf-badge-sakit'
                          : 'rf-badge rf-badge-neutral'
                      }
                    >
                      {ann.scope === 'school' ? 'Sekolah' : ann.class_name || 'Kelas'}
                    </span>
                    <span className="text-xs text-slate-500">{formatDateTimeId(ann.created_at)}</span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ann)}
                      aria-label={`Hapus pengumuman ${ann.title}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <IconTrash size={16} />
                    </button>
                  )}
                </div>
                <h2 className="relative mt-2.5 text-lg font-bold" style={{ color: 'var(--navy)' }}>
                  {ann.title}
                </h2>
                <p className="relative mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                  {ann.body}
                </p>
                <p className="relative mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {ann.author_name} · {getRoleLabel(ann.author_role)}
                </p>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat Pengumuman"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {user?.role === 'admin' && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-slate-800">Sasaran Pengumuman</legend>
              <div className="flex gap-5">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="ann-scope"
                    checked={scope === 'school'}
                    onChange={() => setScope('school')}
                  />
                  <span>Seluruh Sekolah</span>
                </label>
                {classes.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="ann-scope"
                      checked={scope === 'class'}
                      onChange={() => setScope('class')}
                    />
                    <span>Kelas Tertentu</span>
                  </label>
                )}
              </div>
            </fieldset>
          )}

          {scope === 'class' && (
            <div>
              <label htmlFor="ann-class" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Pilih Kelas <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <select
                id="ann-class"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full"
                required
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="ann-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Judul Pengumuman <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="ann-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Perubahan Jadwal Praktikum"
              className="w-full"
              required
            />
          </div>

          <div>
            <label htmlFor="ann-body" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Isi Pengumuman <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <textarea
              id="ann-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis informasi secara jelas dan lengkap..."
              className="w-full"
              rows={4}
              required
            />
          </div>

          {formError && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="rf-btn rf-btn-primary">
              {submitting ? 'Menerbitkan...' : 'Terbitkan Pengumuman'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus Pengumuman"
        description={
          deleteTarget
            ? `Hapus pengumuman "${deleteTarget.title}"? Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Hapus Pengumuman"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteAnnouncement()}
      />
    </div>
  );
}
