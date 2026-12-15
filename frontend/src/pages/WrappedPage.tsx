import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedNumber } from '../components/AnimatedNumber';
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconPause,
  IconPlay,
  IconRefresh,
} from '../components/Icons';
import { ErrorState, LoadingState } from '../components/StateViews';
import { apiRequest } from '../lib/api';
import { DAY_NAMES, getRoleLabel } from '../lib/format';
import type { UserRole } from '../context/AuthContext';

interface WrappedPayload {
  role: UserRole;
  fullName: string;
  termName: string;
  generatedAt: string;
  persona: {
    title: string;
    subtitle: string;
  };
  highlights: {
    totalClasses: number;
    totalSessions: number;
    attendanceRate: number;
    hadirCount: number;
    izinCount: number;
    sakitCount: number;
    alphaCount: number;
    totalAssignments: number;
    submittedCount: number;
    onTimeCount: number;
    gradedCount: number;
    averageScore: number | null;
    highestScore: number | null;
    totalMaterials: number;
    commentsCount: number;
    announcementsCount: number;
    studentsReached: number;
    teachersCount: number;
    busiestDay: { dayOfWeek: number; count: number } | null;
    topClass: {
      id: number;
      name: string;
      subject: string;
      metricLabel: string;
      metricValue: string;
    } | null;
  };
}

const SLIDE_TITLES = [
  'Pembuka',
  'Kehadiran',
  'Tugas & Nilai',
  'Sorotan',
  'Kartu Kilas Balik',
];

const SLIDE_DURATION_MS = 6000;

const CONFETTI_PIECES = [
  { left: '14%', top: '34%', color: '#0f766e', tx: '-36px', ty: '-52px', rot: '-120deg', w: 10, h: 6 },
  { left: '26%', top: '26%', color: '#1b365d', tx: '-18px', ty: '-64px', rot: '95deg', w: 8, h: 8 },
  { left: '42%', top: '22%', color: '#d97706', tx: '8px', ty: '-58px', rot: '150deg', w: 9, h: 5 },
  { left: '58%', top: '22%', color: '#0f766e', tx: '-10px', ty: '-60px', rot: '-140deg', w: 7, h: 7 },
  { left: '74%', top: '28%', color: '#1b365d', tx: '22px', ty: '-56px', rot: '110deg', w: 10, h: 6 },
  { left: '86%', top: '34%', color: '#d97706', tx: '34px', ty: '-48px', rot: '-90deg', w: 8, h: 8 },
];

export function WrappedPage() {
  const [data, setData] = useState<WrappedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [isPlaying, setIsPlaying] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  });
  const [copied, setCopied] = useState(false);
  const [remainingMs, setRemainingMs] = useState(SLIDE_DURATION_MS);

  const loadWrapped = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<WrappedPayload>('/wrapped');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat Kilas Balik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWrapped();
  }, [loadWrapped]);

  const goToSlide = useCallback(
    (nextIndex: number, pauseAuto = true) => {
      if (nextIndex < 0 || nextIndex >= SLIDE_TITLES.length || nextIndex === slideIndex) return;
      setDirection(nextIndex > slideIndex ? 'forward' : 'backward');
      setSlideIndex(nextIndex);
      setRemainingMs(SLIDE_DURATION_MS);
      if (pauseAuto) {
        setIsPlaying(false);
      }
    },
    [slideIndex],
  );

  // Auto-advance timer (stops on final slide so user can read/copy summary)
  useEffect(() => {
    if (!data || !isPlaying || slideIndex >= SLIDE_TITLES.length - 1) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => {
      setDirection('forward');
      setSlideIndex((prev) => Math.min(SLIDE_TITLES.length - 1, prev + 1));
      setRemainingMs(SLIDE_DURATION_MS);
    }, remainingMs);
    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - startedAt;
      setRemainingMs((prev) => Math.max(200, prev - elapsed));
    };
  }, [data, isPlaying, slideIndex, remainingMs]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToSlide(slideIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSlide(slideIndex - 1);
      } else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        if (slideIndex >= SLIDE_TITLES.length - 1 && !isPlaying) {
          setDirection('backward');
          setSlideIndex(0);
          setRemainingMs(SLIDE_DURATION_MS);
          setIsPlaying(true);
        } else {
          setIsPlaying((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToSlide, slideIndex, isPlaying]);

  function handleTogglePlay() {
    if (slideIndex >= SLIDE_TITLES.length - 1 && !isPlaying) {
      setDirection('backward');
      setSlideIndex(0);
      setRemainingMs(SLIDE_DURATION_MS);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }

  function handleReplay() {
    setDirection('backward');
    setSlideIndex(0);
    setRemainingMs(SLIDE_DURATION_MS);
    setIsPlaying(true);
  }

  async function handleCopySummary() {
    if (!data) return;
    const h = data.highlights;
    const lines = [
      `Kilas Balik RafiHub · ${data.termName}`,
      `${data.fullName} (${getRoleLabel(data.role)})`,
      `Predikat: ${data.persona.title} - ${data.persona.subtitle}`,
      `Kelas: ${h.totalClasses} · Pertemuan: ${h.totalSessions}`,
      `Kehadiran: ${h.attendanceRate}% (Hadir ${h.hadirCount})`,
      data.role === 'student'
        ? `Tugas: ${h.submittedCount}/${h.totalAssignments}${h.averageScore !== null ? ` · Rata-rata: ${h.averageScore}` : ''}`
        : `Tugas: ${h.totalAssignments} · Pengumpulan: ${h.submittedCount} · Dinilai: ${h.gradedCount}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  }

  if (loading) return <LoadingState label="Menyiapkan Kilas Balik..." />;
  if (error || !data) return <ErrorState message={error || 'Data tidak tersedia.'} onRetry={loadWrapped} />;

  const h = data.highlights;
  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(100, h.attendanceRate)) / 100);

  const assignmentProgress =
    data.role === 'student'
      ? h.totalAssignments > 0
        ? Math.min(100, Math.round((h.submittedCount / h.totalAssignments) * 100))
        : 0
      : h.submittedCount > 0
        ? Math.min(100, Math.round((h.gradedCount / h.submittedCount) * 100))
        : 0;

  const slideAnimClass =
    direction === 'forward' ? 'rf-wrapped-slide-forward' : 'rf-wrapped-slide-backward';

  return (
    <div className="rf-enter mx-auto max-w-3xl space-y-5">
      {/* Top Story Progress & Controls */}
      <div className="space-y-3">
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Slide Kilas Balik">
          {SLIDE_TITLES.map((title, idx) => {
            const isPast = idx < slideIndex;
            const isCurrent = idx === slideIndex;
            return (
              <button
                key={title}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Slide ${idx + 1}: ${title}`}
                onClick={() => goToSlide(idx)}
                className="group py-2 text-left"
              >
                <span className="block h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  {isPast ? (
                    <span
                      className="block h-full w-full rounded-full"
                      style={{ backgroundColor: 'var(--teal)' }}
                    />
                  ) : isCurrent ? (
                    idx < SLIDE_TITLES.length - 1 ? (
                      <span
                        key={`prog-${slideIndex}`}
                        className={`rf-wrapped-progress-fill block h-full w-full rounded-full ${
                          !isPlaying ? 'is-paused' : ''
                        }`}
                        style={{ backgroundColor: 'var(--teal)' }}
                      />
                    ) : (
                      <span
                        className="block h-full w-full rounded-full"
                        style={{ backgroundColor: 'var(--teal)' }}
                      />
                    )
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold tracking-tight" style={{ color: 'var(--navy)' }}>
              Kilas Balik
            </h1>
            <span className="font-mono-data rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {slideIndex + 1} / {SLIDE_TITLES.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="rf-btn rf-btn-secondary rf-btn-sm"
            >
              {isPlaying && slideIndex < SLIDE_TITLES.length - 1 ? (
                <>
                  <IconPause size={14} />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <IconPlay size={14} />
                  <span>Putar</span>
                </>
              )}
            </button>
            <Link to="/" className="rf-btn rf-btn-secondary rf-btn-sm">
              Beranda
            </Link>
          </div>
        </div>
      </div>

      {/* Stage */}
      <div className="rf-wrapped-stage" role="region" aria-label={SLIDE_TITLES[slideIndex]}>
        {/* SLIDE 1: PEMBUKA */}
        {slideIndex === 0 && (
          <section
            key="slide-0"
            className={`${slideAnimClass} relative min-h-[420px] p-6 sm:p-10 flex flex-col justify-between text-white`}
            style={{ backgroundColor: '#1b365d' }}
          >
            {/* Gen-Z Wrapped geometric motif */}
            <div
              aria-hidden="true"
              className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
            >
              <div className="absolute -right-8 -top-8 h-48 w-48 opacity-[0.20] sm:-right-6 sm:-top-6 sm:h-60 sm:w-60">
                <svg viewBox="0 0 320 320" className="rf-shape-settle h-full w-full">
                  <g transform="translate(132 16) scale(1.4)">
                    <path
                      d="M 60 8 C 69 8 74 16 81 18 C 88 20 96 17 102 23 C 108 29 105 37 107 44 C 109 51 117 56 117 65 C 117 74 109 79 107 86 C 105 93 108 101 102 107 C 96 113 88 110 81 112 C 74 114 69 122 60 122 C 51 122 46 114 39 112 C 32 110 24 113 18 107 C 12 101 15 93 13 86 C 11 79 3 74 3 65 C 3 56 11 51 13 44 C 15 37 12 29 18 23 C 24 17 32 20 39 18 C 46 16 51 8 60 8 Z"
                      fill="#14b8a6"
                      className="rf-orbit-slow"
                    />
                  </g>
                  <g transform="translate(105 70) scale(0.88)">
                    <path
                      d="M 50 4 C 54 34 66 46 96 50 C 66 54 54 66 50 96 C 46 66 34 54 4 50 C 34 46 46 34 50 4 Z"
                      fill="#ffffff"
                      className="rf-orbit-reverse"
                    />
                  </g>
                  <path
                    d="M 48 190 L 74 164 L 100 190 L 126 164 L 152 190"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="rf-sway-gentle"
                  />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-6 overflow-hidden opacity-[0.16]">
                <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className="rf-ribbon-glide h-full w-[200%]">
                  <path
                    d="M0 24 Q 150 4 300 22 T 600 22 T 900 22 T 1200 22 L 1200 40 L 0 40 Z"
                    fill="#5eead4"
                  />
                </svg>
              </div>
            </div>

            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
                  {data.termName}
                </span>
                <span className="rounded-md bg-teal-500/25 px-2.5 py-1 text-xs font-semibold text-teal-200">
                  {getRoleLabel(data.role)}
                </span>
              </div>
              <h2 className="pt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                {data.fullName}
              </h2>
            </div>

            <div className="rf-stagger relative z-10 mt-10 grid grid-cols-2 gap-4 sm:gap-6">
              <div className="rounded-xl border border-white/15 bg-white/10 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Kelas
                </p>
                <p className="mt-2 text-4xl font-bold sm:text-5xl">
                  <AnimatedNumber value={h.totalClasses} />
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Pertemuan
                </p>
                <p className="mt-2 text-4xl font-bold sm:text-5xl">
                  <AnimatedNumber value={h.totalSessions} />
                </p>
              </div>
            </div>
          </section>
        )}

        {/* SLIDE 2: KEHADIRAN & RITME */}
        {slideIndex === 1 && (
          <section
            key="slide-1"
            className={`${slideAnimClass} relative min-h-[420px] p-6 sm:p-10 flex flex-col justify-between text-white`}
            style={{ backgroundColor: '#0f766e' }}
          >
            <div
              aria-hidden="true"
              className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
            >
              <div className="absolute -bottom-10 -right-8 h-48 w-48 opacity-[0.18] sm:h-60 sm:w-60">
                <svg viewBox="0 0 280 280" className="rf-shape-settle h-full w-full">
                  <g transform="translate(88 86)">
                    <g className="rf-orbit-slow" fill="#1b365d">
                      <rect x="38" y="-20" width="24" height="140" rx="12" />
                      <rect x="38" y="-20" width="24" height="140" rx="12" transform="rotate(60 50 50)" />
                      <rect x="38" y="-20" width="24" height="140" rx="12" transform="rotate(120 50 50)" />
                    </g>
                  </g>
                  <g
                    transform="translate(24 148)"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <g className="rf-chevron-march">
                      <path d="M 8 10 L 28 30 L 8 50" />
                      <path d="M 30 10 L 50 30 L 30 50" />
                      <path d="M 52 10 L 72 30 L 52 50" />
                    </g>
                  </g>
                </svg>
              </div>
            </div>

            <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
                  Kehadiran
                </p>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {data.role === 'student' ? 'Kehadiran Anda' : 'Kehadiran Kelas'}
                </h2>
                {h.busiestDay && (
                  <p className="inline-block rounded-md bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                    Hari Terpadat · {DAY_NAMES[h.busiestDay.dayOfWeek]} ({h.busiestDay.count} sesi)
                  </p>
                )}
              </div>

              {/* Animated Ring Gauge */}
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center self-center sm:self-auto">
                <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    style={{ transition: 'stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                </svg>
                <span className="absolute text-3xl font-bold text-white">
                  <AnimatedNumber value={h.attendanceRate} suffix="%" />
                </span>
              </div>
            </div>

            <div className="rf-stagger relative z-10 mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Hadir', value: h.hadirCount },
                { label: 'Izin', value: h.izinCount },
                { label: 'Sakit', value: h.sakitCount },
                { label: 'Alpha', value: h.alphaCount },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-white/15 bg-white/10 p-4">
                  <p className="text-xs font-medium text-teal-100">{stat.label}</p>
                  <p className="mt-1 text-2xl font-bold">
                    <AnimatedNumber value={stat.value} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SLIDE 3: TUGAS & EVALUASI */}
        {slideIndex === 2 && (
          <section
            key="slide-2"
            className={`${slideAnimClass} relative min-h-[420px] p-6 sm:p-10 flex flex-col justify-between`}
            style={{ backgroundColor: '#fef3c7', color: '#1b365d' }}
          >
            <div
              aria-hidden="true"
              className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
            >
              <div className="absolute -right-8 -top-8 h-44 w-44 opacity-[0.14] sm:h-56 sm:w-56">
                <svg viewBox="0 0 260 260" className="rf-shape-settle h-full w-full">
                  <g className="rf-sway-gentle">
                    <rect x="64" y="34" width="138" height="138" rx="26" transform="rotate(-12 133 103)" fill="#92400e" />
                    <rect
                      x="76"
                      y="48"
                      width="116"
                      height="116"
                      rx="22"
                      transform="rotate(8 134 106)"
                      fill="none"
                      stroke="#1b365d"
                      strokeWidth="4"
                    />
                  </g>
                  <g transform="translate(20 124)">
                    <rect x="0" y="24" width="12" height="54" rx="6" fill="#0f766e" className="rf-eq-1" />
                    <rect x="18" y="10" width="12" height="68" rx="6" fill="#1b365d" className="rf-eq-2" />
                    <rect x="36" y="18" width="12" height="60" rx="6" fill="#92400e" className="rf-eq-3" />
                  </g>
                </svg>
              </div>
            </div>

            <div className="relative z-10 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#92400e' }}>
                Tugas & Nilai
              </p>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {data.role === 'student'
                  ? `${h.submittedCount} dari ${h.totalAssignments} Tugas`
                  : `${h.gradedCount} dari ${h.submittedCount} Dinilai`}
              </h2>
            </div>

            <div className="relative z-10 my-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold" style={{ color: '#92400e' }}>
                <span>{data.role === 'student' ? 'Penyelesaian' : 'Penilaian Selesai'}</span>
                <span className="font-mono-data">{assignmentProgress}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-amber-200/80">
                <div
                  className="rf-bar-fill h-full rounded-full"
                  style={{
                    width: `${assignmentProgress}%`,
                    backgroundColor: '#1b365d',
                  }}
                />
              </div>
            </div>

            <div className="rf-stagger relative z-10 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {data.role === 'student' ? (
                <>
                  <div className="rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Tepat Waktu
                    </p>
                    <p className="mt-1 text-2xl font-bold">
                      <AnimatedNumber value={h.onTimeCount} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Rata-Rata
                    </p>
                    <p className="mt-1 text-2xl font-bold font-mono-data">
                      {h.averageScore !== null ? (
                        <AnimatedNumber value={h.averageScore} decimals={1} />
                      ) : (
                        '-'
                      )}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Tertinggi
                    </p>
                    <p className="mt-1 text-2xl font-bold font-mono-data">
                      {h.highestScore !== null ? (
                        <AnimatedNumber value={h.highestScore} decimals={Number.isInteger(h.highestScore) ? 0 : 1} />
                      ) : (
                        '-'
                      )}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Total Tugas
                    </p>
                    <p className="mt-1 text-2xl font-bold">
                      <AnimatedNumber value={h.totalAssignments} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Pengumpulan
                    </p>
                    <p className="mt-1 text-2xl font-bold">
                      <AnimatedNumber value={h.submittedCount} />
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-amber-300 bg-white/85 p-4">
                    <p className="text-xs font-semibold" style={{ color: '#92400e' }}>
                      Rata-Rata
                    </p>
                    <p className="mt-1 text-2xl font-bold font-mono-data">
                      {h.averageScore !== null ? (
                        <AnimatedNumber value={h.averageScore} decimals={1} />
                      ) : (
                        '-'
                      )}
                    </p>
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* SLIDE 4: SOROTAN & AKTIVITAS */}
        {slideIndex === 3 && (
          <section
            key="slide-3"
            className={`${slideAnimClass} relative min-h-[420px] p-6 sm:p-10 flex flex-col justify-between text-white`}
            style={{ backgroundColor: '#0f172a' }}
          >
            <div
              aria-hidden="true"
              className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
            >
              <div className="absolute -bottom-10 -right-8 h-48 w-48 opacity-[0.18] sm:h-56 sm:w-56">
                <svg viewBox="0 0 260 260" className="rf-shape-settle h-full w-full">
                  <g transform="translate(76 74) scale(1.25)">
                    <path
                      d="M 14 16 L 86 16 L 56 50 L 86 84 L 14 84 L 44 50 Z"
                      fill="#14b8a6"
                      className="rf-orbit-reverse"
                    />
                  </g>
                  <path
                    d="M 24 72 L 50 46 L 76 72 L 102 46 L 128 72"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="rf-sway-gentle"
                  />
                  <g
                    transform="translate(24 148)"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <g className="rf-chevron-march">
                      <path d="M 8 10 L 28 30 L 8 50" />
                      <path d="M 30 10 L 50 30 L 30 50" />
                    </g>
                  </g>
                </svg>
              </div>
            </div>

            <div className="relative z-10 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Sorotan
              </p>

              {h.topClass ? (
                <div className="rounded-xl border border-slate-700 bg-slate-800/80 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-teal-300">{h.topClass.subject}</p>
                      <h2 className="mt-1 text-2xl font-bold text-white">{h.topClass.name}</h2>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-300">{h.topClass.metricLabel}</p>
                      <p className="font-mono-data text-xl font-bold text-teal-300">
                        {h.topClass.metricValue}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <Link
                      to={`/kelas/${h.topClass.id}`}
                      className="text-xs font-semibold text-teal-300 underline hover:text-white"
                    >
                      Buka Kelas
                    </Link>
                  </div>
                </div>
              ) : (
                <h2 className="text-3xl font-bold text-white">Aktivitas Kelas</h2>
              )}
            </div>

            <div className="rf-stagger relative mt-8 grid grid-cols-3 gap-3">
              {data.role === 'student' ? (
                <>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Materi</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.totalMaterials} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Diskusi</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.commentsCount} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Pengumuman</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.announcementsCount} />
                    </p>
                  </div>
                </>
              ) : data.role === 'teacher' ? (
                <>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Siswa</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.studentsReached} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Materi</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.totalMaterials} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Diskusi</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.commentsCount} />
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Siswa</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.studentsReached} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Guru</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.teachersCount} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                    <p className="text-xs text-slate-300">Pengumuman</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      <AnimatedNumber value={h.announcementsCount} />
                    </p>
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* SLIDE 5: KARTU KILAS BALIK */}
        {slideIndex === 4 && (
          <section
            key="slide-4"
            className={`${slideAnimClass} rf-poster-light relative min-h-[420px] bg-white flex flex-col justify-between`}
          >
            {/* One-shot celebratory geometric burst */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className="rf-confetti-piece absolute rounded-xs"
                  style={
                    {
                      left: piece.left,
                      top: piece.top,
                      width: `${piece.w}px`,
                      height: `${piece.h}px`,
                      backgroundColor: piece.color,
                      '--tx': piece.tx,
                      '--ty': piece.ty,
                      '--rot': piece.rot,
                    } as CSSProperties
                  }
                />
              ))}
            </div>

            <div
              className="relative overflow-hidden px-6 py-6 sm:px-10 sm:py-7 text-white"
              style={{ backgroundColor: '#1b365d' }}
            >
              <div
                aria-hidden="true"
                className="rf-ambient pointer-events-none absolute inset-0 overflow-hidden select-none"
              >
                <div
                  className="rf-shimmer-sweep absolute inset-y-0 left-0 w-1/3"
                  style={{
                    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.24), transparent)',
                  }}
                />
              </div>
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                  {data.termName} · {getRoleLabel(data.role)}
                </span>
                <span className="font-mono-data text-xs text-slate-200">{data.fullName}</span>
              </div>
              <h2 className="relative mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                {data.persona.title}
              </h2>
              <p className="relative mt-1 text-sm text-slate-200">{data.persona.subtitle}</p>
            </div>

            <div className="p-6 sm:px-10 sm:py-8 space-y-6">
              <dl className="rf-stagger grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Kelas
                  </dt>
                  <dd className="mt-1 text-2xl font-bold" style={{ color: '#1b365d' }}>
                    <AnimatedNumber value={h.totalClasses} />
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Kehadiran
                  </dt>
                  <dd className="mt-1 text-2xl font-bold" style={{ color: '#0f766e' }}>
                    <AnimatedNumber value={h.attendanceRate} suffix="%" />
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    {data.role === 'student' ? 'Tugas' : 'Dinilai'}
                  </dt>
                  <dd className="mt-1 text-2xl font-bold" style={{ color: '#1b365d' }}>
                    <AnimatedNumber value={data.role === 'student' ? h.submittedCount : h.gradedCount} />
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    {data.role === 'admin' ? 'Siswa' : 'Rata-Rata'}
                  </dt>
                  <dd className="mt-1 text-2xl font-bold font-mono-data" style={{ color: '#1b365d' }}>
                    {data.role === 'admin' ? (
                      <AnimatedNumber value={h.studentsReached} />
                    ) : h.averageScore !== null ? (
                      <AnimatedNumber value={h.averageScore} decimals={1} />
                    ) : (
                      '-'
                    )}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={handleReplay} className="rf-btn rf-btn-secondary rf-btn-sm">
                  <IconRefresh size={15} />
                  <span>Putar Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="rf-btn rf-btn-primary rf-btn-sm"
                >
                  {copied ? <IconCheck size={15} /> : <IconCopy size={15} />}
                  <span>{copied ? 'Tersalin' : 'Salin Ringkasan'}</span>
                </button>
                <Link to="/" className="rf-btn rf-btn-navy rf-btn-sm">
                  Beranda
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Bottom Prev/Next Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={slideIndex === 0}
          onClick={() => goToSlide(slideIndex - 1)}
          className="rf-btn rf-btn-secondary"
        >
          <IconChevronLeft size={16} />
          <span>Sebelumnya</span>
        </button>

        {slideIndex < SLIDE_TITLES.length - 1 ? (
          <button
            type="button"
            onClick={() => goToSlide(slideIndex + 1)}
            className="rf-btn rf-btn-primary"
          >
            <span>Berikutnya</span>
            <IconChevronRight size={16} />
          </button>
        ) : (
          <Link to="/" className="rf-btn rf-btn-primary">
            Selesai
          </Link>
        )}
      </div>
    </div>
  );
}
