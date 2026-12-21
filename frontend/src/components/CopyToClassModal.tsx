import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';
import { toLocalDateTimeInputValue } from '../lib/format';
import { Modal } from './Modal';
import { LoadingState } from './StateViews';

interface CopyTargetClass {
  id: number;
  name: string;
  subject: string;
  term_name: string;
  term_active: number;
}

interface CopyToClassModalProps {
  open: boolean;
  onClose: () => void;
  sourceClassId: number;
  itemKind: 'material' | 'assignment' | 'quiz';
  itemId: number;
  itemTitle: string;
  defaultDueAt?: string;
  onCopied: (message: string) => void;
}

const KIND_LABELS: Record<'material' | 'assignment' | 'quiz', string> = {
  material: 'Materi',
  assignment: 'Tugas',
  quiz: 'Kuis',
};

export function CopyToClassModal({
  open,
  onClose,
  sourceClassId,
  itemKind,
  itemId,
  itemTitle,
  defaultDueAt,
  onCopied,
}: CopyToClassModalProps) {
  const [targets, setTargets] = useState<CopyTargetClass[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [dueAtInput, setDueAtInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedIds([]);
    setError('');
    if (itemKind === 'assignment' && defaultDueAt) {
      const d = new Date(defaultDueAt);
      setDueAtInput(Number.isNaN(d.getTime()) ? '' : toLocalDateTimeInputValue(d));
    } else {
      setDueAtInput('');
    }

    let active = true;
    setLoading(true);
    apiRequest<{ classes: CopyTargetClass[] }>(`/classes/${sourceClassId}/copy-targets`)
      .then((res) => {
        if (active) setTargets(res.classes);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar kelas tujuan.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, sourceClassId, itemKind, defaultDueAt]);

  function toggleTarget(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAll() {
    if (selectedIds.length === targets.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(targets.map((t) => t.id));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Pilih minimal satu kelas tujuan.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const endpoint =
        itemKind === 'material'
          ? `/materials/${itemId}/copy`
          : itemKind === 'assignment'
            ? `/assignments/${itemId}/copy`
            : `/quizzes/${itemId}/copy`;

      const body: Record<string, unknown> = { targetClassIds: selectedIds };
      if (itemKind === 'assignment' && dueAtInput.trim()) {
        const d = new Date(dueAtInput);
        if (!Number.isNaN(d.getTime())) {
          body.dueAt = d.toISOString();
        }
      }

      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body,
      });
      onCopied(res.message);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyalin ke kelas tujuan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Salin ${KIND_LABELS[itemKind]} ke Kelas Lain`}
      subtitle={itemTitle}
    >
      {loading ? (
        <LoadingState label="Memuat kelas tujuan..." />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {targets.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Tidak ada kelas lain yang dapat Anda kelola saat ini.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Pilih kelas tujuan ({selectedIds.length}/{targets.length})
                </span>
                <button
                  type="button"
                  onClick={toggleAll}
                  className="text-xs font-semibold underline"
                  style={{ color: 'var(--teal)' }}
                >
                  {selectedIds.length === targets.length ? 'Batal Semua' : 'Pilih Semua'}
                </button>
              </div>

              <div className="max-h-56 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
                {targets.map((cls) => {
                  const checked = selectedIds.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className="flex cursor-pointer items-center gap-3 px-3.5 py-3 text-sm transition-colors hover:bg-slate-50"
                      style={checked ? { backgroundColor: 'var(--teal-tint)' } : undefined}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTarget(cls.id)}
                        className="h-4 w-4 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">{cls.name}</p>
                        <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {cls.subject} · {cls.term_name}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {itemKind === 'assignment' && (
                <div>
                  <label htmlFor="copy-due-at" className="mb-1 block text-xs font-semibold text-slate-800">
                    Batas Waktu di Kelas Tujuan (Opsional)
                  </label>
                  <input
                    id="copy-due-at"
                    type="datetime-local"
                    value={dueAtInput}
                    onChange={(e) => setDueAtInput(e.target.value)}
                    className="w-full"
                  />
                </div>
              )}

              {itemKind === 'quiz' && (
                <p
                  className="rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--blue-bg)',
                    borderColor: 'var(--blue-border)',
                    color: 'var(--blue-text)',
                  }}
                >
                  Kuis dan seluruh soalnya akan disalin sebagai <strong>Draf</strong> agar aman dicek sebelum diterbitkan.
                </p>
              )}

              {itemKind === 'material' && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Materi akan ditempatkan pada pertemuan bernomor sama (atau pertemuan terbaru / Pertemuan 1 jika belum ada).
                </p>
              )}
            </>
          )}

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            {targets.length > 0 && (
              <button
                type="submit"
                disabled={submitting || selectedIds.length === 0}
                className="rf-btn rf-btn-primary"
              >
                {submitting ? 'Menyalin...' : `Salin (${selectedIds.length})`}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
