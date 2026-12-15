import type { ReactNode } from 'react';
import { useTimeAtmosphere, type TimePhase } from '../context/TimeAtmosphereContext';

// Gen-Z / Wrapped geometric vector paths + Celestial shapes
const SCALLOP_FLOWER_PATH =
  'M 60 8 C 69 8 74 16 81 18 C 88 20 96 17 102 23 C 108 29 105 37 107 44 C 109 51 117 56 117 65 C 117 74 109 79 107 86 C 105 93 108 101 102 107 C 96 113 88 110 81 112 C 74 114 69 122 60 122 C 51 122 46 114 39 112 C 32 110 24 113 18 107 C 12 101 15 93 13 86 C 11 79 3 74 3 65 C 3 56 11 51 13 44 C 15 37 12 29 18 23 C 24 17 32 20 39 18 C 46 16 51 8 60 8 Z';

const PRISM_STAR_PATH =
  'M 50 4 C 54 34 66 46 96 50 C 66 54 54 66 50 96 C 46 66 34 54 4 50 C 34 46 46 34 50 4 Z';

const BOWTIE_PRISM_PATH = 'M 14 16 L 86 16 L 56 50 L 86 84 L 14 84 L 44 50 Z';

// Crescent moon path inside 120x120 box
const CRESCENT_MOON_PATH =
  'M 78 20 A 38 38 0 1 0 102 82 A 30 30 0 1 1 78 20 Z';

// Stylized flat-bottom cloud silhouette inside 180x70 box
const CLOUD_PATH =
  'M 28 56 L 148 56 C 160 56 168 48 168 38 C 168 29 160 22 150 22 C 147 10 135 4 122 6 C 114 0 98 0 89 8 C 79 2 62 4 55 15 C 44 13 33 19 30 29 C 20 30 14 37 14 44 C 14 51 20 56 28 56 Z';

function SunBurst({
  coreColor,
  rayColor,
  haloColor,
}: {
  coreColor: string;
  rayColor: string;
  haloColor: string;
}) {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g>
      <g transform="translate(30 30) scale(1.16)">
        <path d={SCALLOP_FLOWER_PATH} fill={haloColor} className="rf-orbit-slow" />
      </g>
      <g className="rf-orbit-reverse">
        {rays.map((deg) => (
          <rect
            key={deg}
            x="95"
            y="14"
            width="10"
            height="24"
            rx="5"
            fill={rayColor}
            transform={`rotate(${deg} 100 100)`}
          />
        ))}
      </g>
      <g transform="translate(56 56) scale(0.88)">
        <path d={PRISM_STAR_PATH} fill={coreColor} className="rf-breathe-soft" />
      </g>
    </g>
  );
}

function GraphicAsterisk({
  cx = 50,
  cy = 50,
  arm = 38,
  thickness = 12,
  fill,
}: {
  cx?: number;
  cy?: number;
  arm?: number;
  thickness?: number;
  fill: string;
}) {
  const halfT = thickness / 2;
  const x = cx - halfT;
  const y = cy - arm;
  const h = arm * 2;
  const r = halfT;
  return (
    <g fill={fill}>
      <rect x={x} y={y} width={thickness} height={h} rx={r} />
      <rect x={x} y={y} width={thickness} height={h} rx={r} transform={`rotate(60 ${cx} ${cy})`} />
      <rect x={x} y={y} width={thickness} height={h} rx={r} transform={`rotate(120 ${cx} ${cy})`} />
    </g>
  );
}

function ChevronStack({
  color,
  strokeWidth = 6,
  className = '',
}: {
  color: string;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M 10 14 L 30 34 L 10 54" />
      <path d="M 32 14 L 52 34 L 32 54" />
      <path d="M 54 14 L 74 34 L 54 54" />
    </g>
  );
}

function EqualizerBars({
  colors,
  className = '',
}: {
  colors: [string, string, string, string];
  className?: string;
}) {
  return (
    <g className={className}>
      <rect x="8" y="24" width="12" height="54" rx="6" fill={colors[0]} className="rf-eq-1" />
      <rect x="26" y="10" width="12" height="68" rx="6" fill={colors[1]} className="rf-eq-2" />
      <rect x="44" y="18" width="12" height="60" rx="6" fill={colors[2]} className="rf-eq-3" />
      <rect x="62" y="28" width="12" height="50" rx="6" fill={colors[3]} className="rf-eq-4" />
    </g>
  );
}

const STAR_POSITIONS: Array<{ x: number; y: number; s: number; cls: string }> = [
  { x: 110, y: 42, s: 0.24, cls: 'rf-twinkle-1' },
  { x: 245, y: 84, s: 0.18, cls: 'rf-twinkle-2' },
  { x: 390, y: 34, s: 0.28, cls: 'rf-twinkle-3' },
  { x: 520, y: 98, s: 0.16, cls: 'rf-twinkle-1' },
  { x: 670, y: 46, s: 0.22, cls: 'rf-twinkle-2' },
  { x: 820, y: 76, s: 0.26, cls: 'rf-twinkle-3' },
  { x: 960, y: 40, s: 0.19, cls: 'rf-twinkle-1' },
  { x: 170, y: 170, s: 0.17, cls: 'rf-twinkle-3' },
  { x: 740, y: 158, s: 0.20, cls: 'rf-twinkle-2' },
  { x: 1030, y: 168, s: 0.24, cls: 'rf-twinkle-1' },
];

function CelestialSkyLayer({ phase }: { phase: TimePhase }) {
  const isNight = phase === 'malam';
  const isDawn = phase === 'subuh';
  const isSore = phase === 'sore';
  const isMorning = phase === 'pagi';

  const cloudFill =
    phase === 'malam'
      ? '#64748b'
      : phase === 'sore'
        ? '#fb923c'
        : phase === 'subuh'
          ? '#a5b4fc'
          : phase === 'pagi'
            ? '#0f766e'
            : '#0284c7';

  const starColor = isNight ? '#fde68a' : isDawn ? '#6366f1' : '#f59e0b';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {/* Dynamic real-time sky lighting washes */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{ background: 'var(--sky-glow-1)' }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{ background: 'var(--sky-glow-2)' }}
      />

      {/* Twinkling starfield & shooting star (Malam, Subuh, Sore twilight) */}
      {(isNight || isDawn || isSore) && (
        <div
          className={`absolute inset-x-0 top-0 h-72 ${
            isNight ? 'opacity-[0.55]' : isDawn ? 'opacity-[0.35]' : 'opacity-[0.22]'
          }`}
        >
          <svg viewBox="0 0 1200 240" className="h-full w-full" preserveAspectRatio="xMidYMin slice">
            {(isSore ? STAR_POSITIONS.slice(0, 4) : STAR_POSITIONS).map((st, idx) => (
              <g key={idx} transform={`translate(${st.x} ${st.y}) scale(${st.s})`}>
                <path d={PRISM_STAR_PATH} fill={starColor} className={st.cls} />
              </g>
            ))}
            {isNight && (
              <g transform="translate(860 36)">
                <rect
                  x="0"
                  y="0"
                  width="92"
                  height="3.5"
                  rx="2"
                  fill="#fde68a"
                  className="rf-shooting-star"
                />
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Main celestial body (Moon for Malam/Subuh, Sun for Pagi/Siang/Sore) */}
      {isNight || isDawn ? (
        <div
          className={`absolute right-4 top-6 h-40 w-40 sm:right-10 sm:top-8 sm:h-48 sm:w-48 ${
            isNight ? 'opacity-[0.28]' : 'opacity-[0.22]'
          }`}
        >
          <svg viewBox="0 0 160 160" className="rf-scroll-drift h-full w-full">
            <g transform="translate(18 14)">
              <path
                d={CRESCENT_MOON_PATH}
                fill={isNight ? '#fde68a' : '#818cf8'}
                className="rf-moon-float"
              />
            </g>
            <g transform="translate(108 26) scale(0.3)">
              <path d={PRISM_STAR_PATH} fill="#fbbf24" className="rf-twinkle-1" />
            </g>
          </svg>
        </div>
      ) : (
        <div
          className={`absolute ${
            isSore
              ? '-right-6 top-20 h-48 w-48 opacity-[0.22] sm:right-4 sm:h-56 sm:w-56'
              : isMorning
                ? 'right-2 top-6 h-44 w-44 opacity-[0.20] sm:right-10 sm:h-52 sm:w-52'
                : 'right-8 top-4 h-44 w-44 opacity-[0.20] sm:right-20 sm:h-52 sm:w-52'
          }`}
        >
          <svg viewBox="0 0 200 200" className="rf-scroll-drift h-full w-full">
            <SunBurst
              coreColor={isSore ? '#fbbf24' : '#f59e0b'}
              rayColor={isSore ? '#ea580c' : isMorning ? '#f59e0b' : '#eab308'}
              haloColor={isSore ? '#fb923c' : '#fde68a'}
            />
          </svg>
        </div>
      )}

      {/* Drifting multi-layer clouds */}
      <div
        className={`absolute left-4 top-20 h-16 w-48 sm:left-64 sm:top-20 sm:w-64 ${
          isNight ? 'opacity-[0.12]' : 'opacity-[0.14]'
        }`}
      >
        <svg viewBox="0 0 180 70" className="rf-cloud-drift h-full w-full">
          <path d={CLOUD_PATH} fill={cloudFill} />
        </svg>
      </div>

      <div
        className={`absolute right-12 top-36 hidden h-14 w-44 md:block ${
          isNight ? 'opacity-[0.10]' : 'opacity-[0.12]'
        }`}
      >
        <svg viewBox="0 0 180 70" className="rf-cloud-drift-mid h-full w-full">
          <path d={CLOUD_PATH} fill={cloudFill} />
        </svg>
      </div>

      {phase === 'siang' && (
        <div className="absolute left-1/3 top-14 hidden h-14 w-52 opacity-[0.11] lg:block">
          <svg viewBox="0 0 180 70" className="rf-cloud-drift-slow h-full w-full">
            <path d={CLOUD_PATH} fill={cloudFill} />
          </svg>
        </div>
      )}
    </div>
  );
}

export function CanvasBackdropOrnaments() {
  const { phase } = useTimeAtmosphere();
  const isNight = phase === 'malam';

  const inkPrimary = isNight ? '#38bdf8' : '#1b365d';
  const inkTeal = isNight ? '#2dd4bf' : '#0f766e';
  const inkAmber = isNight ? '#fbbf24' : '#d97706';
  const inkCoral = isNight ? '#fb923c' : '#ea580c';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <CelestialSkyLayer phase={phase} />

      {/* Mid-right Gen-Z chevrons + rotating bowtie prism + plus-cross */}
      <div className={`absolute right-3 top-[46%] hidden h-44 w-40 md:block ${isNight ? 'opacity-[0.18]' : 'opacity-[0.13]'}`}>
        <svg viewBox="0 0 180 210" className="rf-scroll-drift-reverse h-full w-full">
          <g transform="translate(55 18) scale(0.9)">
            <ChevronStack color={inkTeal} strokeWidth={7} className="rf-chevron-march" />
          </g>
          <g transform="translate(68 94) scale(0.75)">
            <path d={BOWTIE_PRISM_PATH} fill={inkCoral} className="rf-orbit-slow" />
          </g>
          <g transform="translate(26 128)">
            <g className="rf-float-reverse">
              <rect x="16" y="0" width="10" height="42" rx="5" fill={inkPrimary} />
              <rect x="0" y="16" width="42" height="10" rx="5" fill={inkPrimary} />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom-left Gen-Z ribbon + diamond frame + kinetic equalizer bars */}
      <div className={`absolute -bottom-20 -left-8 h-[300px] w-[350px] lg:left-48 ${isNight ? 'opacity-[0.16]' : 'opacity-[0.12]'}`}>
        <svg viewBox="0 0 420 360" className="rf-scroll-drift-reverse rf-ornament-settle h-full w-full">
          <path
            d="M -20 260 Q 45 190 110 250 T 240 245 T 370 290 L 370 360 L -20 360 Z"
            fill={inkAmber}
            fillOpacity="0.6"
            className="rf-sway-gentle"
          />
          <g transform="translate(46 130)">
            <g className="rf-orbit-reverse">
              <rect
                x="24"
                y="24"
                width="92"
                height="92"
                rx="20"
                transform="rotate(45 70 70)"
                fill="none"
                stroke={inkPrimary}
                strokeWidth="3.5"
              />
              <rect
                x="38"
                y="38"
                width="64"
                height="64"
                rx="14"
                transform="rotate(45 70 70)"
                fill={inkTeal}
                fillOpacity="0.65"
              />
            </g>
          </g>
          <g transform="translate(215 195)">
            <g className="rf-float-slow-alt">
              <EqualizerBars colors={[inkTeal, inkPrimary, inkAmber, inkCoral]} />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function LoginBackdropOrnaments() {
  const { phase } = useTimeAtmosphere();
  const isNight = phase === 'malam';

  const inkPrimary = isNight ? '#38bdf8' : '#1b365d';
  const inkTeal = isNight ? '#2dd4bf' : '#0f766e';
  const inkAmber = isNight ? '#fbbf24' : '#d97706';
  const inkCoral = isNight ? '#fb923c' : '#ea580c';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      <CelestialSkyLayer phase={phase} />

      {/* Top-left Gen-Z scalloped badge + 4-point prism */}
      <div className={`absolute -left-20 -top-20 h-72 w-72 sm:h-[380px] sm:w-[380px] ${isNight ? 'opacity-[0.18]' : 'opacity-[0.14]'}`}>
        <svg viewBox="0 0 380 380" className="rf-ornament-settle h-full w-full">
          <g transform="translate(55 45) scale(1.6)">
            <path d={SCALLOP_FLOWER_PATH} fill={inkPrimary} fillOpacity="0.65" className="rf-orbit-slow" />
          </g>
          <g transform="translate(105 95) scale(1.1)">
            <path d={PRISM_STAR_PATH} fill="none" stroke={inkTeal} strokeWidth="3.5" className="rf-orbit-reverse" />
          </g>
        </svg>
      </div>

      {/* Bottom-right tilted offset cards + 6-spoke asterisk + 4-point prism */}
      <div className={`absolute -bottom-16 -right-12 h-72 w-72 sm:h-[360px] sm:w-[360px] ${isNight ? 'opacity-[0.18]' : 'opacity-[0.15]'}`}>
        <svg viewBox="0 0 380 340" className="rf-ornament-settle h-full w-full">
          <g className="rf-sway-gentle">
            <rect
              x="140"
              y="105"
              width="150"
              height="150"
              rx="28"
              transform="rotate(-14 140 105)"
              fill={inkAmber}
              fillOpacity="0.65"
            />
            <rect
              x="162"
              y="124"
              width="126"
              height="126"
              rx="24"
              transform="rotate(8 225 187)"
              fill="none"
              stroke={inkPrimary}
              strokeWidth="3.5"
            />
          </g>
          <g transform="translate(160 130)">
            <g className="rf-orbit-slow">
              <GraphicAsterisk cx={50} cy={50} arm={34} thickness={11} fill={inkTeal} />
            </g>
          </g>
          <g transform="translate(65 180) scale(0.62)">
            <path d={PRISM_STAR_PATH} fill={inkCoral} className="rf-float-slow-alt" />
          </g>
        </svg>
      </div>

      {/* Continuous bottom wave tape */}
      <div className="absolute inset-x-0 bottom-0 h-14 overflow-hidden opacity-[0.14]">
        <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="rf-ribbon-glide h-full w-[200%]">
          <path
            d="M0 36 Q 150 6 300 36 T 600 36 T 900 36 T 1200 36 L 1200 60 L 0 60 Z"
            fill={inkPrimary}
            fillOpacity="0.45"
          />
          <path
            d="M0 44 Q 150 18 300 44 T 600 44 T 900 44 T 1200 44"
            fill="none"
            stroke={inkTeal}
            strokeWidth="2.5"
          />
        </svg>
      </div>
    </div>
  );
}

export function SidebarMotif() {
  const { phase } = useTimeAtmosphere();
  const isNight = phase === 'malam';
  const inkPrimary = isNight ? '#38bdf8' : '#1b365d';
  const inkTeal = isNight ? '#2dd4bf' : '#0f766e';
  const inkAmber = isNight ? '#fbbf24' : '#d97706';
  const inkCoral = isNight ? '#fb923c' : '#ea580c';

  return (
    <div aria-hidden="true" className="rf-ambient px-3 pb-2 pointer-events-none select-none overflow-hidden">
      <div className="relative h-12 w-full overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50/90">
        <svg viewBox="0 0 440 48" preserveAspectRatio="none" className="rf-ribbon-glide h-full w-[200%] opacity-35">
          <path
            d="M0 34 L 28 20 L 56 34 L 84 20 L 112 34 L 140 20 L 168 34 L 196 20 L 220 32 L 248 20 L 276 34 L 304 20 L 332 34 L 360 20 L 388 34 L 416 20 L 440 32"
            fill="none"
            stroke={inkTeal}
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg viewBox="0 0 220 48" className="absolute inset-0 h-full w-full opacity-50">
          <g transform="translate(14 4) scale(0.4)">
            <path
              d={isNight || phase === 'subuh' ? CRESCENT_MOON_PATH : PRISM_STAR_PATH}
              fill={inkPrimary}
              className="rf-orbit-slow"
            />
          </g>
          <g transform="translate(136 6) scale(0.45)">
            <EqualizerBars colors={[inkTeal, inkPrimary, inkAmber, inkCoral]} />
          </g>
        </svg>
      </div>
    </div>
  );
}

export function CardCornerMotif({
  tone = 'navy',
  size = 'sm',
}: {
  tone?: 'navy' | 'teal' | 'amber';
  size?: 'sm' | 'lg';
}) {
  const { phase } = useTimeAtmosphere();
  const isNight = phase === 'malam';

  const palette =
    tone === 'teal'
      ? {
          primary: isNight ? '#2dd4bf' : '#0f766e',
          secondary: isNight ? '#93c5fd' : '#1b365d',
          accent: isNight ? '#fbbf24' : '#d97706',
        }
      : tone === 'amber'
        ? {
            primary: isNight ? '#fbbf24' : '#d97706',
            secondary: isNight ? '#38bdf8' : '#1b365d',
            accent: isNight ? '#2dd4bf' : '#0f766e',
          }
        : {
            primary: isNight ? '#38bdf8' : '#1b365d',
            secondary: isNight ? '#2dd4bf' : '#0f766e',
            accent: isNight ? '#fb923c' : '#ea580c',
          };

  const dim = size === 'lg' ? 'h-28 w-28 -right-4 -top-4 sm:h-36 sm:w-36' : 'h-20 w-20 -right-3 -top-3 sm:h-24 sm:w-24';

  return (
    <div
      aria-hidden="true"
      className={`rf-ambient pointer-events-none absolute z-0 ${dim} ${
        isNight ? 'opacity-[0.20]' : 'opacity-[0.14]'
      } select-none`}
    >
      <svg viewBox="0 0 120 120" className="rf-motif-hover h-full w-full">
        {tone === 'teal' ? (
          <>
            <g transform="translate(40 -4) scale(0.68)">
              <path d={SCALLOP_FLOWER_PATH} fill={palette.primary} className="rf-orbit-slow" />
            </g>
            <path
              d="M 24 28 L 36 16 L 48 28 L 60 16"
              fill="none"
              stroke={palette.secondary}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="rf-sway-gentle"
            />
            <g transform="translate(72 60) scale(0.32)">
              <path d={PRISM_STAR_PATH} fill={palette.accent} className="rf-float-slow" />
            </g>
          </>
        ) : tone === 'amber' ? (
          <>
            <g transform="translate(46 4) scale(0.72)">
              <path d={BOWTIE_PRISM_PATH} fill={palette.primary} className="rf-sway-gentle" />
            </g>
            <g transform="translate(18 14) scale(0.5)">
              <ChevronStack color={palette.secondary} strokeWidth={8} className="rf-chevron-march" />
            </g>
            <g transform="translate(54 60) scale(0.34)">
              <path d={PRISM_STAR_PATH} fill={palette.accent} className="rf-orbit-reverse" />
            </g>
          </>
        ) : (
          <>
            <g transform="translate(46 2) scale(0.7)">
              <path d={PRISM_STAR_PATH} fill={palette.primary} className="rf-orbit-slow" />
            </g>
            <g className="rf-float-slow">
              <rect
                x="24"
                y="18"
                width="26"
                height="26"
                rx="6"
                transform="rotate(45 37 31)"
                fill="none"
                stroke={palette.secondary}
                strokeWidth="3.5"
              />
            </g>
            <rect x="70" y="76" width="24" height="7" rx="3.5" fill={palette.accent} className="rf-sway-gentle" />
          </>
        )}
      </svg>
    </div>
  );
}

type HeaderVariant = 'arcs' | 'ribbons' | 'rings' | 'steps' | 'waves';

function HeaderVariantSvg({ variant }: { variant: HeaderVariant }) {
  const { phase } = useTimeAtmosphere();
  const isNight = phase === 'malam';
  const primary = isNight ? '#38bdf8' : '#1b365d';
  const teal = isNight ? '#2dd4bf' : '#0f766e';
  const amber = isNight ? '#fbbf24' : phase === 'sore' ? '#ea580c' : '#d97706';

  return (
    <div
      aria-hidden="true"
      className={`rf-ambient pointer-events-none absolute -right-4 -top-2 z-0 h-28 w-32 ${
        isNight ? 'opacity-[0.22]' : 'opacity-[0.14]'
      } select-none sm:-right-2 sm:h-32 sm:w-44`}
    >
      <svg viewBox="0 0 180 120" className="rf-ornament-settle rf-motif-hover h-full w-full">
        {variant === 'ribbons' && (
          <>
            <g className="rf-sway-gentle">
              <rect
                x="68"
                y="12"
                width="96"
                height="22"
                rx="6"
                transform="rotate(-14 68 12)"
                fill={teal}
              />
              <rect
                x="56"
                y="50"
                width="110"
                height="18"
                rx="6"
                transform="rotate(-14 56 50)"
                fill={primary}
              />
            </g>
            <g transform="translate(22 52) scale(0.62)">
              <ChevronStack color={amber} strokeWidth={8} className="rf-chevron-march" />
            </g>
          </>
        )}

        {variant === 'rings' && (
          <>
            <g transform="translate(76 6)">
              <g className="rf-orbit-slow">
                <GraphicAsterisk cx={50} cy={50} arm={38} thickness={11} fill={primary} />
              </g>
            </g>
            <g className="rf-orbit-reverse">
              <rect
                x="38"
                y="38"
                width="32"
                height="32"
                rx="8"
                transform="rotate(45 54 54)"
                fill="none"
                stroke={teal}
                strokeWidth="3.5"
              />
            </g>
            <g transform="translate(26 14) scale(0.32)">
              <path d={PRISM_STAR_PATH} fill={amber} className="rf-twinkle-1" />
            </g>
          </>
        )}

        {variant === 'steps' && (
          <>
            <g transform="translate(76 20)">
              <EqualizerBars colors={[teal, primary, amber, '#ea580c']} />
            </g>
            <g transform="translate(30 28) scale(0.4)">
              <path d={PRISM_STAR_PATH} fill={primary} className="rf-float-slow" />
            </g>
          </>
        )}

        {variant === 'waves' && (
          <>
            <g className="rf-sway-gentle">
              <path
                d="M 38 66 L 64 40 L 90 66 L 116 40 L 142 66 L 168 40"
                fill="none"
                stroke={teal}
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 52 90 L 78 64 L 104 90 L 130 64 L 156 90"
                fill="none"
                stroke={primary}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g transform="translate(132 10) scale(0.34)">
              <path d={PRISM_STAR_PATH} fill={amber} className="rf-twinkle-2" />
            </g>
          </>
        )}

        {variant === 'arcs' && (
          <>
            {phase === 'malam' || phase === 'subuh' ? (
              <g transform="translate(66 -4)">
                <path d={CRESCENT_MOON_PATH} fill={amber} className="rf-moon-float" />
              </g>
            ) : (
              <g transform="translate(78 -4) scale(0.84)">
                <path d={SCALLOP_FLOWER_PATH} fill={amber} className="rf-orbit-slow" />
              </g>
            )}
            <g transform="translate(38 22) scale(0.5)">
              <path d={PRISM_STAR_PATH} fill={teal} className="rf-orbit-reverse" />
            </g>
            <path
              d="M 28 84 L 46 66 L 64 84 L 82 66"
              fill="none"
              stroke={primary}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="rf-sway-gentle"
            />
          </>
        )}
      </svg>
    </div>
  );
}

export function EditorialHeaderCard({
  variant = 'arcs',
  children,
  className = '',
}: {
  variant?: HeaderVariant;
  children: ReactNode;
  className?: string;
}) {
  const { phase } = useTimeAtmosphere();
  const waveColor =
    phase === 'malam'
      ? '#2dd4bf'
      : phase === 'sore'
        ? '#ea580c'
        : phase === 'subuh'
          ? '#6366f1'
          : '#0f766e';

  return (
    <div className={`rf-editorial-header group relative overflow-hidden p-5 sm:p-6 ${className}`}>
      <HeaderVariantSvg variant={variant} />
      {/* Subtle flowing bottom wave hairline */}
      <div
        aria-hidden="true"
        className="rf-ambient pointer-events-none absolute inset-x-0 bottom-0 z-0 h-4 overflow-hidden opacity-[0.14]"
      >
        <svg viewBox="0 0 1200 32" preserveAspectRatio="none" className="rf-ribbon-glide h-full w-[200%]">
          <path
            d="M0 22 Q 150 4 300 20 T 600 20 T 900 20 T 1200 20 L 1200 32 L 0 32 Z"
            fill={waveColor}
          />
        </svg>
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function WrappedBannerOrnaments() {
  const { phase } = useTimeAtmosphere();
  const isNightOrDawn = phase === 'malam' || phase === 'subuh';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {/* Calm diagonal sheen sweep */}
      <div
        className="rf-shimmer-sweep absolute inset-y-0 left-0 w-1/3"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)',
        }}
      />

      {/* Right-tucked Gen-Z Wrapped stamp + celestial touch + chevrons */}
      <div className="absolute -right-5 -top-4 h-36 w-36 opacity-[0.22] sm:-right-3 sm:h-40 sm:w-52">
        <svg viewBox="0 0 220 170" className="rf-shape-settle rf-motif-hover h-full w-full">
          {isNightOrDawn ? (
            <g transform="translate(88 12) scale(1.0)">
              <path d={CRESCENT_MOON_PATH} fill="#fde68a" className="rf-moon-float" />
            </g>
          ) : (
            <g transform="translate(96 4) scale(1.0)">
              <path d={SCALLOP_FLOWER_PATH} fill="#14b8a6" className="rf-orbit-slow" />
            </g>
          )}
          <g transform="translate(64 42) scale(0.64)">
            <path d={PRISM_STAR_PATH} fill="#ffffff" className="rf-orbit-reverse" />
          </g>
          <g transform="translate(18 28) scale(0.55)">
            <ChevronStack color="#fbbf24" strokeWidth={8} className="rf-chevron-march" />
          </g>
          <path
            d="M 28 124 L 48 104 L 68 124 L 88 104"
            fill="none"
            stroke="#ffffff"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="rf-sway-gentle"
          />
        </svg>
      </div>

      {/* Bottom continuous flowing wave strip */}
      <div className="absolute inset-x-0 bottom-0 h-5 overflow-hidden opacity-[0.16]">
        <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className="rf-ribbon-glide h-full w-[200%]">
          <path
            d="M0 24 Q 150 4 300 22 T 600 22 T 900 22 T 1200 22 L 1200 40 L 0 40 Z"
            fill="#5eead4"
          />
        </svg>
      </div>
    </div>
  );
}
