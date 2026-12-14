import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDateTimeId, getInitials, getRoleLabel } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';
import { ConfirmModal } from './ConfirmModal';
import { IconChat, IconTrash } from './Icons';

interface CommentItem {
  id: number;
  user_id: number;
  author_name: string;
  author_role: string;
  author_identifier: string;
  body: string;
  created_at: string;
}

interface DiscussionBoxProps {
  targetType: 'material' | 'assignment';
  targetId: number;
  canModerate: boolean;
  initialCount?: number;
}

export function DiscussionBox({
  targetType,
  targetId,
  canModerate,
  initialCount = 0,
}: DiscussionBoxProps) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [count, setCount] = useState(initialCount);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CommentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const seenIdsRef = useRef<Set<number>>(new Set());
  const deletedIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!expanded) {
      setCount(initialCount);
    }
  }, [initialCount, expanded]);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ comments: CommentItem[] }>(
        `/comments?targetType=${targetType}&targetId=${targetId}`,
      );
      seenIdsRef.current = new Set(data.comments.map((c) => c.id));
      setComments(data.comments);
      setCount(data.comments.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat komentar.');
    } finally {
      setLoading(false);
    }
  }, [targetType, targetId]);

  useEffect(() => {
    if (expanded) {
      void loadComments();
    }
  }, [expanded, loadComments]);

  useEffect(() => {
    return subscribeRealtime('comment:updated', (payload) => {
      if (payload.targetType !== targetType || Number(payload.targetId) !== targetId) {
        return;
      }
      if (payload.action === 'created' && payload.comment) {
        const incoming = payload.comment as CommentItem;
        if (seenIdsRef.current.has(incoming.id)) {
          return;
        }
        seenIdsRef.current.add(incoming.id);
        setComments((prev) => {
          if (prev.some((c) => c.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        setCount((prev) => prev + 1);
      } else if (payload.action === 'deleted') {
        const deletedId = Number(payload.commentId);
        if (deletedIdsRef.current.has(deletedId)) {
          deletedIdsRef.current.delete(deletedId);
          return;
        }
        seenIdsRef.current.delete(deletedId);
        setComments((prev) => prev.filter((c) => c.id !== deletedId));
        setCount((c) => Math.max(0, c - 1));
      }
    });
  }, [targetType, targetId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;

    setSubmitting(true);
    setError('');
    try {
      const data = await apiRequest<{ comment: CommentItem }>('/comments', {
        method: 'POST',
        body: { targetType, targetId, body: text },
      });
      if (!seenIdsRef.current.has(data.comment.id)) {
        seenIdsRef.current.add(data.comment.id);
        setComments((prev) => {
          if (prev.some((c) => c.id === data.comment.id)) return prev;
          return [...prev, data.comment];
        });
        setCount((c) => c + 1);
      }
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDeleteComment() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      deletedIdsRef.current.add(deleteTarget.id);
      await apiRequest(`/comments/${deleteTarget.id}`, { method: 'DELETE' });
      seenIdsRef.current.delete(deleteTarget.id);
      setComments((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setCount((c) => Math.max(0, c - 1));
      setDeleteTarget(null);
    } catch (err) {
      deletedIdsRef.current.delete(deleteTarget.id);
      setError(err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-default)' }}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium hover:bg-slate-100"
        style={{ color: 'var(--navy)' }}
      >
        <IconChat size={15} />
        <span>Diskusi ({count})</span>
      </button>

      {expanded && (
        <div className="mt-3 space-y-3">
          {loading && (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Memuat komentar diskusi...
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red-text)' }}>
              {error}
            </p>
          )}

          {!loading && comments.length === 0 && (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Belum ada pertanyaan atau komentar. Tulis pesan pertama di bawah ini.
            </p>
          )}

          {comments.length > 0 && (
            <ul className="space-y-2.5">
              {comments.map((cm) => {
                const canDelete = canModerate || cm.user_id === user?.id;
                return (
                  <li
                    key={cm.id}
                    className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5"
                  >
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{
                        backgroundColor: cm.author_role === 'teacher' ? 'var(--navy)' : 'var(--teal)',
                      }}
                      aria-hidden="true"
                    >
                      {getInitials(cm.author_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-slate-900">{cm.author_name}</span>
                          <span className="rf-badge rf-badge-neutral">{getRoleLabel(cm.author_role)}</span>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {formatDateTimeId(cm.created_at)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cm)}
                            aria-label={`Hapus komentar dari ${cm.author_name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <IconTrash size={14} />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{cm.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor={`comment-${targetType}-${targetId}`} className="visually-hidden">
              Tulis komentar diskusi
            </label>
            <input
              id={`comment-${targetType}-${targetId}`}
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis pertanyaan atau tanggapan..."
              className="w-full flex-1"
              maxLength={4000}
              required
            />
            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className="rf-btn rf-btn-primary sm:w-auto"
            >
              {submitting ? 'Mengirim...' : 'Kirim'}
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus Komentar"
        description={
          deleteTarget
            ? `Hapus komentar dari ${deleteTarget.author_name}? Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Hapus Komentar"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteComment()}
      />
    </div>
  );
}
