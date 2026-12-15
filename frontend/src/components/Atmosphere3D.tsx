import { useEffect, useRef, type ReactNode } from 'react';
import { usePortal3D } from '../context/Portal3DContext';

export function Atmosphere3D({
  variant,
  fallback,
}: {
  variant: 'login' | 'hero';
  fallback: ReactNode;
}) {
  const { ready, failed, registerSlot, setViewportVisible } = usePortal3D();
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = slotRef.current;
    registerSlot(variant, el);
    return () => {
      registerSlot(variant, null);
    };
  }, [registerSlot, variant]);

  useEffect(() => {
    const el = slotRef.current;
    if (!el || variant !== 'hero') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setViewportVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [setViewportVisible, variant]);

  return (
    <>
      {variant === 'login' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
        >
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{ background: 'var(--sky-glow-1)' }}
          />
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{ background: 'var(--sky-glow-2)' }}
          />
        </div>
      )}

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-500 ${
          ready && !failed ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {fallback}
      </div>

      <div
        ref={slotRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      />

      {variant === 'hero' && (
        <div
          aria-hidden="true"
          className="rf-hero-scrim pointer-events-none absolute inset-0 z-[1]"
        />
      )}
    </>
  );
}
