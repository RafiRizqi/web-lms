import type { ReactNode } from 'react';

export function LoadingState({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rf-surface flex flex-col items-center justify-center gap-3 px-5 py-10 text-center"
    >
      <div
        className="h-7 w-7 rounded-full border-2 border-slate-200"
        style={{ borderTopColor: 'var(--teal)' }}
        aria-hidden="true"
      />
      <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[10px] border px-5 py-5"
      style={{
        backgroundColor: 'var(--red-bg)',
        borderColor: 'var(--red-border)',
        color: 'var(--red-text)',
      }}
    >
      <p className="text-sm font-semibold">Gagal memuat data</p>
      <p className="mt-1 text-sm">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rf-btn rf-btn-secondary rf-btn-sm mt-3"
        >
          Coba Muat Ulang
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rf-surface px-5 py-8 text-center">
      <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        {title}
      </p>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
