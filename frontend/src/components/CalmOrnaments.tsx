import type { ReactNode } from 'react';

/**
 * Clean 2px top accent hairline for featured academic cards.
 */
export function CardCornerMotif({
  tone = 'navy',
  size = 'sm',
}: {
  tone?: 'navy' | 'teal' | 'amber';
  size?: 'sm' | 'lg';
}) {
  void size;
  const accent =
    tone === 'teal'
      ? 'var(--teal)'
      : tone === 'amber'
        ? '#d97706'
        : 'var(--brand-navy)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[2px]"
      style={{ backgroundColor: accent }}
    />
  );
}

type HeaderVariant = 'arcs' | 'ribbons' | 'rings' | 'steps' | 'waves';

export function EditorialHeaderCard({
  variant = 'arcs',
  use3D = false,
  children,
  className = '',
}: {
  variant?: HeaderVariant;
  use3D?: boolean;
  children: ReactNode;
  className?: string;
}) {
  void use3D;
  const accentColor =
    variant === 'ribbons' || variant === 'waves'
      ? 'var(--brand-teal)'
      : 'var(--brand-navy)';

  return (
    <div
      className={`rf-editorial-header p-5 sm:p-6 ${className}`}
      style={{ borderTop: `3px solid ${accentColor}` }}
    >
      {children}
    </div>
  );
}
