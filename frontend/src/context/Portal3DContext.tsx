import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTimeAtmosphere } from './TimeAtmosphereContext';
import type { Atmosphere3DEngine, DockTargetNorm } from '../lib/atmosphere3dEngine';

export type PortalStageState =
  | 'idle'
  | 'charging'
  | 'warping'
  | 'docking'
  | 'logout-warping';

interface Portal3DContextValue {
  ready: boolean;
  failed: boolean;
  stageState: PortalStageState;
  dashboardArriving: boolean;
  registerSlot: (kind: 'login' | 'hero', el: HTMLElement | null) => void;
  setViewportVisible: (visible: boolean) => void;
  beginLoginCharge: () => void;
  cancelLoginCharge: () => void;
  startLoginWarp: () => boolean;
  startLogoutWarp: () => boolean;
}

const Portal3DContext = createContext<Portal3DContextValue | null>(null);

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

function rectToDockTarget(rect: DOMRect, vw: number, vh: number): DockTargetNorm {
  const safeW = Math.max(vw, 1);
  const safeH = Math.max(vh, 1);
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  return {
    cx: (centerX / safeW) * 2 - 1,
    cy: -((centerY / safeH) * 2 - 1),
    wNorm: rect.width / safeW,
    hNorm: rect.height / safeH,
  };
}

export function Portal3DProvider({ children }: { children: ReactNode }) {
  const { phase, ambientPaused } = useTimeAtmosphere();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(() => !detectWebGLSupport());
  const [stageState, setStageState] = useState<PortalStageState>('idle');
  const [dashboardArriving, setDashboardArriving] = useState(false);

  const phaseRef = useRef(phase);
  const pausedRef = useRef(ambientPaused);
  const stageStateRef = useRef<PortalStageState>('idle');
  const engineRef = useRef<Atmosphere3DEngine | null>(null);
  const enginePromiseRef = useRef<Promise<Atmosphere3DEngine | null> | null>(null);
  const unmountedRef = useRef(false);

  const loginSlotRef = useRef<HTMLElement | null>(null);
  const heroSlotRef = useRef<HTMLElement | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const overlayBgRef = useRef<HTMLDivElement>(null);

  const warpStartTimeRef = useRef(0);
  const warpDelayTimerRef = useRef<number | null>(null);
  const arrivalResetTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const animRafRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    engineRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    pausedRef.current = ambientPaused;
    engineRef.current?.setPaused(ambientPaused);
  }, [ambientPaused]);

  const cancelTransitions = useCallback(() => {
    if (warpDelayTimerRef.current !== null) {
      window.clearTimeout(warpDelayTimerRef.current);
      warpDelayTimerRef.current = null;
    }
    if (arrivalResetTimerRef.current !== null) {
      window.clearTimeout(arrivalResetTimerRef.current);
      arrivalResetTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  }, []);

  const hideOverlay = useCallback(() => {
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.style.display = 'none';
      overlay.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      overlay.style.opacity = '1';
    }
  }, []);

  const runDockingAnimation = useCallback(() => {
    const engine = engineRef.current;
    const overlay = overlayRef.current;
    const overlayBg = overlayBgRef.current;
    const targetHost = heroSlotRef.current;

    if (!engine || !overlay || !targetHost) {
      cancelTransitions();
      hideOverlay();
      engineRef.current?.setDockTarget(null);
      stageStateRef.current = 'idle';
      setStageState('idle');
      setDashboardArriving(false);
      return;
    }

    stageStateRef.current = 'docking';
    setStageState('docking');
    setDashboardArriving(true);

    const vw = Math.max(window.innerWidth, 1);
    const vh = Math.max(window.innerHeight, 1);
    const initialRect = targetHost.getBoundingClientRect();
    engine.setDockTarget(rectToDockTarget(initialRect, vw, vh));
    engine.setMode('dock');
    engine.setDockProgress(0);

    const startTime = performance.now();
    const duration = 540;

    const step = (now: number) => {
      const host = heroSlotRef.current;
      const curEngine = engineRef.current;
      const curOverlay = overlayRef.current;

      if (unmountedRef.current || !host || !curEngine || !curOverlay) {
        hideOverlay();
        curEngine?.setDockTarget(null);
        stageStateRef.current = 'idle';
        setStageState('idle');
        setDashboardArriving(false);
        animRafRef.current = null;
        return;
      }

      const rawT = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - rawT, 3);

      const curVw = Math.max(window.innerWidth, 1);
      const curVh = Math.max(window.innerHeight, 1);
      const rect = host.getBoundingClientRect();

      const insetTop = rect.top * eased;
      const insetRight = Math.max(0, curVw - rect.right) * eased;
      const insetBottom = Math.max(0, curVh - rect.bottom) * eased;
      const insetLeft = Math.max(0, rect.left) * eased;
      const radius = 12 * eased;

      curOverlay.style.clipPath = `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round ${radius}px)`;
      if (overlayBg) {
        overlayBg.style.opacity = String(Math.max(0, 0.95 * (1 - eased * 1.15)));
      }

      curEngine.setDockTarget(rectToDockTarget(rect, curVw, curVh));
      curEngine.setDockProgress(eased);

      if (rawT < 1) {
        animRafRef.current = requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
        curEngine.setDockTarget(null);
        curEngine.attachTo(host, 'hero');
        curEngine.triggerArrivalPulse();
        hideOverlay();
        stageStateRef.current = 'idle';
        setStageState('idle');
        arrivalResetTimerRef.current = window.setTimeout(() => {
          arrivalResetTimerRef.current = null;
          setDashboardArriving(false);
        }, 140);
      }
    };

    animRafRef.current = requestAnimationFrame(step);
  }, [cancelTransitions, hideOverlay]);

  const scheduleDocking = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    const elapsed = performance.now() - warpStartTimeRef.current;
    const minWarpMs = 300;
    const remaining = Math.max(0, minWarpMs - elapsed);

    if (remaining === 0) {
      runDockingAnimation();
    } else {
      warpDelayTimerRef.current = window.setTimeout(() => {
        warpDelayTimerRef.current = null;
        runDockingAnimation();
      }, remaining);
    }
  }, [runDockingAnimation]);

  const runLogoutSettleAnimation = useCallback(() => {
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    const engine = engineRef.current;
    const overlay = overlayRef.current;
    const overlayBg = overlayBgRef.current;
    const targetLogin = loginSlotRef.current;

    if (!engine || !overlay || !targetLogin) {
      hideOverlay();
      stageStateRef.current = 'idle';
      setStageState('idle');
      return;
    }

    engine.setMode('login');
    const startTime = performance.now();
    const duration = 340;

    const step = (now: number) => {
      const loginHost = loginSlotRef.current;
      const curEngine = engineRef.current;
      const curOverlay = overlayRef.current;
      if (unmountedRef.current || !loginHost || !curEngine || !curOverlay) {
        hideOverlay();
        stageStateRef.current = 'idle';
        setStageState('idle');
        animRafRef.current = null;
        return;
      }

      const rawT = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - rawT, 3);
      if (overlayBg) {
        overlayBg.style.opacity = String(Math.max(0, 0.94 * (1 - eased)));
      }

      if (rawT < 1) {
        animRafRef.current = requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
        curEngine.attachTo(loginHost, 'login');
        hideOverlay();
        stageStateRef.current = 'idle';
        setStageState('idle');
      }
    };

    animRafRef.current = requestAnimationFrame(step);
  }, [hideOverlay]);

  const scheduleLogoutSettle = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    const elapsed = performance.now() - warpStartTimeRef.current;
    const minPullBackMs = 320;
    const remaining = Math.max(0, minPullBackMs - elapsed);

    if (remaining === 0) {
      runLogoutSettleAnimation();
    } else {
      warpDelayTimerRef.current = window.setTimeout(() => {
        warpDelayTimerRef.current = null;
        runLogoutSettleAnimation();
      }, remaining);
    }
  }, [runLogoutSettleAnimation]);

  const ensureEngine = useCallback(() => {
    if (failed) return;
    if (engineRef.current || enginePromiseRef.current) return;

    enginePromiseRef.current = import('../lib/atmosphere3dEngine')
      .then(({ createAtmosphere3DEngine }) => {
        if (unmountedRef.current) return null;
        const engine = createAtmosphere3DEngine(phaseRef.current, () => {
          setFailed(true);
          cancelTransitions();
          hideOverlay();
          stageStateRef.current = 'idle';
          setStageState('idle');
          setDashboardArriving(false);
        });
        if (!engine) {
          setFailed(true);
          return null;
        }
        engineRef.current = engine;
        engine.setPhase(phaseRef.current);
        engine.setPaused(pausedRef.current);
        setReady(true);

        if (stageStateRef.current === 'idle' || stageStateRef.current === 'charging') {
          if (heroSlotRef.current) {
            engine.attachTo(heroSlotRef.current, 'hero');
          } else if (loginSlotRef.current) {
            engine.attachTo(
              loginSlotRef.current,
              stageStateRef.current === 'charging' ? 'charge' : 'login',
            );
          }
        }
        return engine;
      })
      .catch(() => {
        setFailed(true);
        return null;
      });
  }, [cancelTransitions, failed, hideOverlay]);

  const registerSlot = useCallback(
    (kind: 'login' | 'hero', el: HTMLElement | null) => {
      if (kind === 'login') {
        loginSlotRef.current = el;
      } else {
        heroSlotRef.current = el;
      }

      if (el) {
        ensureEngine();
        const engine = engineRef.current;
        if (stageStateRef.current === 'idle') {
          engine?.attachTo(el, kind);
        } else if (kind === 'hero' && stageStateRef.current === 'warping') {
          scheduleDocking();
        } else if (kind === 'login' && stageStateRef.current === 'logout-warping') {
          scheduleLogoutSettle();
        }
      } else if (stageStateRef.current === 'idle' || stageStateRef.current === 'charging') {
        const other = kind === 'login' ? heroSlotRef.current : loginSlotRef.current;
        const otherKind = kind === 'login' ? 'hero' : 'login';
        if (other) {
          engineRef.current?.attachTo(other, otherKind);
        } else {
          engineRef.current?.attachTo(null, kind);
        }
      }
    },
    [ensureEngine, scheduleDocking, scheduleLogoutSettle],
  );

  const setViewportVisible = useCallback((visible: boolean) => {
    if (stageStateRef.current !== 'idle') return;
    engineRef.current?.setVisibleInViewport(visible);
  }, []);

  const beginLoginCharge = useCallback(() => {
    const engine = engineRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!engine || failed || prefersReduced) return;
    if (stageStateRef.current === 'idle') {
      stageStateRef.current = 'charging';
      setStageState('charging');
      engine.setMode('charge');
    }
  }, [failed]);

  const cancelLoginCharge = useCallback(() => {
    if (stageStateRef.current !== 'charging') return;
    stageStateRef.current = 'idle';
    setStageState('idle');
    engineRef.current?.setMode('login');
  }, []);

  const startLoginWarp = useCallback((): boolean => {
    const engine = engineRef.current;
    const overlay = overlayRef.current;
    const overlayBg = overlayBgRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!engine || failed || !overlay || prefersReduced) {
      stageStateRef.current = 'idle';
      setStageState('idle');
      return false;
    }

    cancelTransitions();

    overlay.style.display = 'block';
    overlay.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
    overlay.style.opacity = '1';
    if (overlayBg) {
      overlayBg.style.opacity = '0.95';
    }

    stageStateRef.current = 'warping';
    setStageState('warping');
    warpStartTimeRef.current = performance.now();
    engine.setDockTarget(null);
    engine.attachTo(overlay, 'warp');

    safetyTimerRef.current = window.setTimeout(() => {
      safetyTimerRef.current = null;
      if (stageStateRef.current === 'warping') {
        hideOverlay();
        stageStateRef.current = 'idle';
        setStageState('idle');
        setDashboardArriving(false);
        if (heroSlotRef.current) {
          engine.attachTo(heroSlotRef.current, 'hero');
        } else if (loginSlotRef.current) {
          engine.attachTo(loginSlotRef.current, 'login');
        } else {
          engine.attachTo(null, 'hero');
        }
      }
    }, 2200);

    return true;
  }, [cancelTransitions, failed, hideOverlay]);

  const startLogoutWarp = useCallback((): boolean => {
    const engine = engineRef.current;
    const overlay = overlayRef.current;
    const overlayBg = overlayBgRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!engine || failed || !overlay || prefersReduced) {
      return false;
    }

    cancelTransitions();

    const heroRect = heroSlotRef.current
      ? heroSlotRef.current.getBoundingClientRect()
      : null;

    overlay.style.display = 'block';
    stageStateRef.current = 'logout-warping';
    setStageState('logout-warping');
    setDashboardArriving(false);
    warpStartTimeRef.current = performance.now();
    engine.setDockTarget(null);
    engine.attachTo(overlay, 'logout-warp');

    const startVw = Math.max(window.innerWidth, 1);
    const startVh = Math.max(window.innerHeight, 1);
    const expandStart = performance.now();

    if (heroRect && heroRect.width > 0 && heroRect.height > 0) {
      const startTop = Math.max(0, heroRect.top);
      const startRight = Math.max(0, startVw - heroRect.right);
      const startBottom = Math.max(0, startVh - heroRect.bottom);
      const startLeft = Math.max(0, heroRect.left);

      overlay.style.opacity = '1';
      overlay.style.clipPath = `inset(${startTop}px ${startRight}px ${startBottom}px ${startLeft}px round 12px)`;
      if (overlayBg) overlayBg.style.opacity = '0';

      const expandDuration = 260;
      const expandStep = (now: number) => {
        if (unmountedRef.current || stageStateRef.current !== 'logout-warping') {
          return;
        }
        const rawT = Math.min((now - expandStart) / expandDuration, 1);
        const eased = 1 - Math.pow(1 - rawT, 3);
        const inv = 1 - eased;

        overlay.style.clipPath = `inset(${startTop * inv}px ${startRight * inv}px ${startBottom * inv}px ${startLeft * inv}px round ${12 * inv}px)`;
        if (overlayBg) {
          overlayBg.style.opacity = String(0.94 * eased);
        }

        if (rawT < 1) {
          animRafRef.current = requestAnimationFrame(expandStep);
        } else {
          animRafRef.current = null;
        }
      };
      animRafRef.current = requestAnimationFrame(expandStep);
    } else {
      overlay.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      overlay.style.opacity = '0';
      if (overlayBg) overlayBg.style.opacity = '0.94';

      const fadeDuration = 200;
      const fadeStep = (now: number) => {
        if (unmountedRef.current || stageStateRef.current !== 'logout-warping') {
          return;
        }
        const rawT = Math.min((now - expandStart) / fadeDuration, 1);
        overlay.style.opacity = String(rawT);
        if (rawT < 1) {
          animRafRef.current = requestAnimationFrame(fadeStep);
        } else {
          animRafRef.current = null;
        }
      };
      animRafRef.current = requestAnimationFrame(fadeStep);
    }

    safetyTimerRef.current = window.setTimeout(() => {
      safetyTimerRef.current = null;
      if (stageStateRef.current === 'logout-warping') {
        hideOverlay();
        stageStateRef.current = 'idle';
        setStageState('idle');
        if (loginSlotRef.current) {
          engine.attachTo(loginSlotRef.current, 'login');
        } else {
          engine.attachTo(null, 'login');
        }
      }
    }, 2200);

    return true;
  }, [cancelTransitions, failed, hideOverlay]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cancelTransitions();
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [cancelTransitions]);

  return (
    <Portal3DContext.Provider
      value={{
        ready,
        failed,
        stageState,
        dashboardArriving,
        registerSlot,
        setViewportVisible,
        beginLoginCharge,
        cancelLoginCharge,
        startLoginWarp,
        startLogoutWarp,
      }}
    >
      {children}
      <div
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[40] overflow-hidden select-none"
        style={{
          display: 'none',
          clipPath: 'inset(0px 0px 0px 0px round 0px)',
          willChange: 'clip-path, opacity',
        }}
      >
        <div
          ref={overlayBgRef}
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ backgroundColor: 'var(--bg-page)' }}
        >
          <div className="absolute inset-0" style={{ background: 'var(--sky-glow-1)' }} />
          <div className="absolute inset-0" style={{ background: 'var(--sky-glow-2)' }} />
        </div>
      </div>
    </Portal3DContext.Provider>
  );
}

export function usePortal3D(): Portal3DContextValue {
  const ctx = useContext(Portal3DContext);
  if (!ctx) {
    throw new Error('usePortal3D must be used inside Portal3DProvider');
  }
  return ctx;
}
