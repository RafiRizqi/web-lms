import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const MODE_ORDER: ThemeMode[] = ['auto', 'light', 'dark'];
const STORAGE_KEY = 'rafihub_theme_mode';
const LEGACY_STORAGE_KEY = 'rafihub_time_mode';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getGreetingFromHour(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

const MODE_META: Record<ThemeMode, { label: string; description: string }> = {
  auto: {
    label: 'Otomatis',
    description: 'Mengikuti tema perangkat',
  },
  light: {
    label: 'Terang',
    description: 'Tampilan terang akademik',
  },
  dark: {
    label: 'Gelap',
    description: 'Tampilan teduh malam hari',
  },
};

interface ThemeContextValue {
  mode: ThemeMode;
  theme: ResolvedTheme;
  greeting: string;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
      if (saved && MODE_ORDER.includes(saved)) return saved;
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy === 'malam') return 'dark';
      return 'auto';
    } catch {
      return 'auto';
    }
  });

  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());
  const [greeting, setGreeting] = useState<string>(() =>
    getGreetingFromHour(new Date().getHours()),
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setGreeting(getGreetingFromHour(new Date().getHours()));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const theme: ResolvedTheme = mode === 'auto' ? systemTheme : mode;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    delete root.dataset.timePhase;
    delete root.dataset.uiHidden;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }, [theme, mode]);

  function cycleMode() {
    setMode((prev) => {
      const idx = MODE_ORDER.indexOf(prev);
      return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
    });
  }

  return (
    <ThemeContext.Provider value={{ mode, theme, greeting, setMode, cycleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

function ThemeModeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === 'dark') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" />
      </svg>
    );
  }
  if (mode === 'light') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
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
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor" />
    </svg>
  );
}

export function ThemeToggleButton({ className = '' }: { className?: string }) {
  const { mode, cycleMode } = useTheme();
  const nextMode = MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length];
  const label = `Tema: ${MODE_META[mode].label}. Klik untuk beralih ke ${MODE_META[nextMode].label}.`;

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors hover:bg-slate-100 sm:px-2.5 ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-default)',
        color: 'var(--text-primary)',
      }}
    >
      <ThemeModeIcon mode={mode} />
      <span className="hidden sm:inline">{MODE_META[mode].label}</span>
    </button>
  );
}
