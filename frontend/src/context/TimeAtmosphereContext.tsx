import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type TimePhase = 'subuh' | 'pagi' | 'siang' | 'sore' | 'malam';
export type TimeMode = 'auto' | TimePhase;

interface PhaseMeta {
  label: string;
  greeting: string;
  tintColor: string;
  badgeBg: string;
  badgeBorder: string;
}

export const TIME_PHASE_META: Record<TimePhase, PhaseMeta> = {
  subuh: {
    label: 'Subuh',
    greeting: 'Selamat Fajar',
    tintColor: '#4338ca',
    badgeBg: '#eef2ff',
    badgeBorder: '#c7d2fe',
  },
  pagi: {
    label: 'Pagi',
    greeting: 'Selamat Pagi',
    tintColor: '#0f766e',
    badgeBg: '#f0fdfa',
    badgeBorder: '#99f6e4',
  },
  siang: {
    label: 'Siang',
    greeting: 'Selamat Siang',
    tintColor: '#0369a1',
    badgeBg: '#f0f9ff',
    badgeBorder: '#bae6fd',
  },
  sore: {
    label: 'Sore',
    greeting: 'Selamat Sore',
    tintColor: '#c2410c',
    badgeBg: '#fff7ed',
    badgeBorder: '#fed7aa',
  },
  malam: {
    label: 'Malam',
    greeting: 'Selamat Malam',
    tintColor: '#e2e8f0',
    badgeBg: '#1e293b',
    badgeBorder: '#334155',
  },
};

const MODE_ORDER: TimeMode[] = ['auto', 'subuh', 'pagi', 'siang', 'sore', 'malam'];
const STORAGE_KEY = 'rafihub_time_mode';
const PAUSED_STORAGE_KEY = 'rafihub_ambient_paused';

export function getTimePhaseFromHour(hour: number): TimePhase {
  if (hour >= 4 && hour < 6) return 'subuh';
  if (hour >= 6 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

function formatClock24(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

interface TimeAtmosphereValue {
  mode: TimeMode;
  phase: TimePhase;
  timeText: string;
  meta: PhaseMeta;
  ambientPaused: boolean;
  setMode: (mode: TimeMode) => void;
  cycleMode: () => void;
  toggleAmbientPaused: () => void;
}

const TimeAtmosphereContext = createContext<TimeAtmosphereValue | null>(null);

export function TimeAtmosphereProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<TimeMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = window.localStorage.getItem(STORAGE_KEY) as TimeMode | null;
    return saved && MODE_ORDER.includes(saved) ? saved : 'auto';
  });
  const [ambientPaused, setAmbientPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(PAUSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const phase: TimePhase = mode === 'auto' ? getTimePhaseFromHour(now.getHours()) : mode;
  const timeText = formatClock24(now);
  const meta = TIME_PHASE_META[phase];

  useEffect(() => {
    document.documentElement.dataset.timePhase = phase;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  }, [phase, mode]);

  useEffect(() => {
    document.documentElement.dataset.ambientPaused = ambientPaused ? 'true' : 'false';
    try {
      window.localStorage.setItem(PAUSED_STORAGE_KEY, ambientPaused ? 'true' : 'false');
    } catch {
      // Ignore storage failures
    }
  }, [ambientPaused]);

  function cycleMode() {
    setMode((prev) => {
      const idx = MODE_ORDER.indexOf(prev);
      return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
    });
  }

  function toggleAmbientPaused() {
    setAmbientPaused((prev) => !prev);
  }

  return (
    <TimeAtmosphereContext.Provider
      value={{ mode, phase, timeText, meta, ambientPaused, setMode, cycleMode, toggleAmbientPaused }}
    >
      {children}
    </TimeAtmosphereContext.Provider>
  );
}

export function useTimeAtmosphere(): TimeAtmosphereValue {
  const ctx = useContext(TimeAtmosphereContext);
  if (!ctx) {
    throw new Error('useTimeAtmosphere must be used inside TimeAtmosphereProvider');
  }
  return ctx;
}

function PhaseMiniIcon({ phase }: { phase: TimePhase }) {
  if (phase === 'malam' || phase === 'subuh') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" />
      </svg>
    );
  }
  if (phase === 'sore') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M17 18a5 5 0 0 0-10 0" />
        <path d="M12 9V4" />
        <path d="m4.9 10.9 1.4 1.4" />
        <path d="m19.1 10.9-1.4 1.4" />
        <path d="M3 18h18" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.9 4.9 1.4 1.4" />
      <path d="m17.7 17.7 1.4 1.4" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.3 17.7-1.4 1.4" />
      <path d="m19.1 4.9-1.4 1.4" />
    </svg>
  );
}

export function TimeAtmospherePill({ className = '' }: { className?: string }) {
  const { mode, phase, timeText, meta, cycleMode } = useTimeAtmosphere();
  const titleText =
    mode === 'auto'
      ? `Suasana otomatis (${meta.label}, ${timeText}). Klik untuk pratinjau waktu lain.`
      : `Pratinjau suasana ${meta.label}. Klik untuk ganti atau kembali ke otomatis.`;

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={titleText}
      aria-label={titleText}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${className}`}
      style={{
        backgroundColor: meta.badgeBg,
        borderColor: meta.badgeBorder,
        color: meta.tintColor,
      }}
    >
      <PhaseMiniIcon phase={phase} />
      <span>{meta.label}</span>
      {mode === 'auto' ? (
        <span className="font-mono-data hidden opacity-75 sm:inline">{timeText}</span>
      ) : (
        <span className="hidden opacity-80 sm:inline">· Pratinjau</span>
      )}
    </button>
  );
}

export function AmbientMotionToggle({ className = '' }: { className?: string }) {
  const { ambientPaused, meta, toggleAmbientPaused } = useTimeAtmosphere();
  const label = ambientPaused ? 'Putar animasi latar' : 'Jeda animasi latar';

  return (
    <button
      type="button"
      onClick={toggleAmbientPaused}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors hover:opacity-90 ${className}`}
      style={{
        backgroundColor: meta.badgeBg,
        borderColor: meta.badgeBorder,
        color: meta.tintColor,
      }}
    >
      {ambientPaused ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.68-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" rx="1" />
          <rect x="14" y="5" width="4" height="14" rx="1" />
        </svg>
      )}
    </button>
  );
}
