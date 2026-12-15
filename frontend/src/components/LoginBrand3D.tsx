import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { usePortal3D } from '../context/Portal3DContext';
import { useTimeAtmosphere } from '../context/TimeAtmosphereContext';
import { BrandMark } from './Icons';

const LazyLoginBrand3DCanvas = lazy(() => import('./LoginBrand3DCanvas'));

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

interface BoundaryProps {
  onError: () => void;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class BrandErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const BRAND_TITLE_CHARS = 'RafiHub'.split('');

export function LoginBrand3D() {
  const { phase } = useTimeAtmosphere();
  const { stageState } = usePortal3D();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(() => !detectWebGLSupport());

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleFallback = useCallback(() => {
    setFailed(true);
  }, []);

  if (failed) {
    return (
      <div className="flex justify-center">
        <BrandMark />
      </div>
    );
  }

  const charging = stageState === 'charging' || stageState === 'warping';

  return (
    <div className="flex justify-center">
      <div className="inline-flex items-center gap-3.5 sm:gap-4">
        {/* 3D Sculpted "R" Emblem Stage */}
        <div
          className="relative h-[78px] w-[78px] shrink-0 sm:h-[88px] sm:w-[88px]"
          aria-hidden="true"
        >
          <div className="rf-brand-aura pointer-events-none absolute -inset-2 rounded-full" />

          {/* Crisp initial badge before WebGL first frame */}
          <div
            className={`absolute inset-2 flex items-center justify-center rounded-xl font-bold text-white shadow-sm transition-opacity duration-300 ${
              ready ? 'opacity-0' : 'opacity-100'
            }`}
            style={{ backgroundColor: 'var(--brand-navy)' }}
          >
            <span className="text-2xl tracking-tight">R</span>
            <span
              className="absolute right-2 top-2 h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: '#14b8a6' }}
            />
          </div>

          <BrandErrorBoundary onError={handleFallback}>
            <Suspense fallback={null}>
              <LazyLoginBrand3DCanvas
                phase={phase}
                charging={charging}
                onReady={handleReady}
                onFallback={handleFallback}
              />
            </Suspense>
          </BrandErrorBoundary>
        </div>

        {/* Nonstop Living Typography: RafiHub + RafiLabs */}
        <div className="min-w-0 leading-none">
          <div
            aria-label="RafiHub"
            className="flex items-baseline text-3xl font-extrabold tracking-tight sm:text-[2rem]"
          >
            {BRAND_TITLE_CHARS.map((ch, idx) => (
              <span
                key={`${ch}-${idx}`}
                aria-hidden="true"
                className="rf-brand-letter"
                style={{ '--char-i': idx } as CSSProperties}
              >
                {ch}
              </span>
            ))}
          </div>

          {/* Continuous gliding shimmer bar */}
          <div
            aria-hidden="true"
            className="relative mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-slate-300/60"
          >
            <span className="rf-brand-bar block h-full w-1/2 rounded-full" />
          </div>

          {/* Tracked RafiLabs badge with nonstop spinning diamond spark */}
          <div className="mt-2 flex items-center gap-2">
            <span
              aria-hidden="true"
              className="rf-brand-spark inline-block h-2 w-2 shrink-0 rounded-[2px]"
            />
            <span
              className="text-[11px] font-bold uppercase tracking-[0.22em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              RafiLabs
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
