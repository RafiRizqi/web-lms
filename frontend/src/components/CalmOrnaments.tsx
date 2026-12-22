import type { ReactNode } from 'react';
import { usePortal3D } from '../context/Portal3DContext';
import { useTimeAtmosphere, type TimePhase } from '../context/TimeAtmosphereContext';
import { Atmosphere3D } from './Atmosphere3D';

interface JakartaPalette {
  isNightLike: boolean;
  isLitPhase: boolean;
  farSkyline: string;
  midSkyline: string;
  nearSkyline: string;
  monasBody: string;
  monasShade: string;
  monasGold: string;
  monasBeam: string;
  windowLit: string;
  windowLitAlt: string;
  windowDim: string;
  windowOpacity: number;
  beaconColor: string;
  beaconOpacity: number;
  cloudFill: string;
  cloudOpacity: number;
  planeBody: string;
  planeWing: string;
  contrailColor: string;
  contrailOpacity: number;
  mrtTrack: string;
  mrtTrain: string;
  mrtTrainAlt: string;
  sunCore: string;
  sunRay: string;
  sunHalo: string;
  moonFill: string;
  starColor: string;
}

function getJakartaPalette(phase: TimePhase): JakartaPalette {
  switch (phase) {
    case 'subuh':
      return {
        isNightLike: true,
        isLitPhase: true,
        farSkyline: '#6366f1',
        midSkyline: '#4338ca',
        nearSkyline: '#2e2a72',
        monasBody: '#e0e7ff',
        monasShade: '#a5b4fc',
        monasGold: '#fbbf24',
        monasBeam: '#fde68a',
        windowLit: '#fde68a',
        windowLitAlt: '#c7d2fe',
        windowDim: '#818cf8',
        windowOpacity: 0.78,
        beaconColor: '#ef4444',
        beaconOpacity: 0.92,
        cloudFill: '#a5b4fc',
        cloudOpacity: 0.24,
        planeBody: '#e0e7ff',
        planeWing: '#6366f1',
        contrailColor: '#c7d2fe',
        contrailOpacity: 0.16,
        mrtTrack: '#312e81',
        mrtTrain: '#fbbf24',
        mrtTrainAlt: '#a5b4fc',
        sunCore: '#f59e0b',
        sunRay: '#818cf8',
        sunHalo: '#c7d2fe',
        moonFill: '#a5b4fc',
        starColor: '#fde68a',
      };
    case 'pagi':
      return {
        isNightLike: false,
        isLitPhase: false,
        farSkyline: '#7fb3c8',
        midSkyline: '#3a6f8f',
        nearSkyline: '#1b365d',
        monasBody: '#f8fafc',
        monasShade: '#cbd5e1',
        monasGold: '#f59e0b',
        monasBeam: '#fde68a',
        windowLit: '#e0f2fe',
        windowLitAlt: '#bae6fd',
        windowDim: '#94a3b8',
        windowOpacity: 0.34,
        beaconColor: '#ef4444',
        beaconOpacity: 0.3,
        cloudFill: '#0f766e',
        cloudOpacity: 0.16,
        planeBody: '#1b365d',
        planeWing: '#0f766e',
        contrailColor: '#ffffff',
        contrailOpacity: 0.65,
        mrtTrack: '#334155',
        mrtTrain: '#0f766e',
        mrtTrainAlt: '#0284c7',
        sunCore: '#f59e0b',
        sunRay: '#fbbf24',
        sunHalo: '#fde68a',
        moonFill: '#cbd5e1',
        starColor: '#f59e0b',
      };
    case 'siang':
      return {
        isNightLike: false,
        isLitPhase: false,
        farSkyline: '#7dd3fc',
        midSkyline: '#2e6f9e',
        nearSkyline: '#1b365d',
        monasBody: '#ffffff',
        monasShade: '#cbd5e1',
        monasGold: '#eab308',
        monasBeam: '#fef08a',
        windowLit: '#f0f9ff',
        windowLitAlt: '#bae6fd',
        windowDim: '#93c5fd',
        windowOpacity: 0.38,
        beaconColor: '#ef4444',
        beaconOpacity: 0.25,
        cloudFill: '#0284c7',
        cloudOpacity: 0.15,
        planeBody: '#0c4a6e',
        planeWing: '#0284c7',
        contrailColor: '#ffffff',
        contrailOpacity: 0.72,
        mrtTrack: '#1e3a5f',
        mrtTrain: '#0284c7',
        mrtTrainAlt: '#0f766e',
        sunCore: '#eab308',
        sunRay: '#facc15',
        sunHalo: '#fef08a',
        moonFill: '#cbd5e1',
        starColor: '#f59e0b',
      };
    case 'sore':
      return {
        isNightLike: false,
        isLitPhase: true,
        farSkyline: '#c27a66',
        midSkyline: '#6b4252',
        nearSkyline: '#312338',
        monasBody: '#fef3c7',
        monasShade: '#fdba74',
        monasGold: '#f97316',
        monasBeam: '#fbbf24',
        windowLit: '#fde68a',
        windowLitAlt: '#fdba74',
        windowDim: '#9a3412',
        windowOpacity: 0.72,
        beaconColor: '#ef4444',
        beaconOpacity: 0.9,
        cloudFill: '#ea580c',
        cloudOpacity: 0.2,
        planeBody: '#431407',
        planeWing: '#ea580c',
        contrailColor: '#ffedd5',
        contrailOpacity: 0.45,
        mrtTrack: '#431407',
        mrtTrain: '#fbbf24',
        mrtTrainAlt: '#fb923c',
        sunCore: '#ea580c',
        sunRay: '#f97316',
        sunHalo: '#fed7aa',
        moonFill: '#fde68a',
        starColor: '#fde68a',
      };
    case 'malam':
    default:
      return {
        isNightLike: true,
        isLitPhase: true,
        farSkyline: '#1e3352',
        midSkyline: '#162844',
        nearSkyline: '#0c182c',
        monasBody: '#cbd5e1',
        monasShade: '#64748b',
        monasGold: '#fbbf24',
        monasBeam: '#fde68a',
        windowLit: '#fde68a',
        windowLitAlt: '#38bdf8',
        windowDim: '#334155',
        windowOpacity: 0.9,
        beaconColor: '#f87171',
        beaconOpacity: 1.0,
        cloudFill: '#64748b',
        cloudOpacity: 0.18,
        planeBody: '#e2e8f0',
        planeWing: '#38bdf8',
        contrailColor: '#94a3b8',
        contrailOpacity: 0.12,
        mrtTrack: '#0f172a',
        mrtTrain: '#2dd4bf',
        mrtTrainAlt: '#fbbf24',
        sunCore: '#f59e0b',
        sunRay: '#ea580c',
        sunHalo: '#fbbf24',
        moonFill: '#fde68a',
        starColor: '#fde68a',
      };
  }
}

const PRISM_STAR_PATH =
  'M 50 4 C 54 34 66 46 96 50 C 66 54 54 66 50 96 C 46 66 34 54 4 50 C 34 46 46 34 50 4 Z';

const CRESCENT_MOON_PATH =
  'M 78 20 A 38 38 0 1 0 102 82 A 30 30 0 1 1 78 20 Z';

const CLOUD_PATH =
  'M 28 56 L 148 56 C 160 56 168 48 168 38 C 168 29 160 22 150 22 C 147 10 135 4 122 6 C 114 0 98 0 89 8 C 79 2 62 4 55 15 C 44 13 33 19 30 29 C 20 30 14 37 14 44 C 14 51 20 56 28 56 Z';

const STAR_POSITIONS: Array<{ x: number; y: number; s: number; cls: string }> = [
  { x: 96, y: 38, s: 0.22, cls: 'rf-twinkle-1' },
  { x: 228, y: 80, s: 0.16, cls: 'rf-twinkle-2' },
  { x: 374, y: 30, s: 0.26, cls: 'rf-twinkle-3' },
  { x: 515, y: 92, s: 0.16, cls: 'rf-twinkle-1' },
  { x: 660, y: 44, s: 0.22, cls: 'rf-twinkle-2' },
  { x: 810, y: 74, s: 0.24, cls: 'rf-twinkle-3' },
  { x: 955, y: 36, s: 0.18, cls: 'rf-twinkle-1' },
  { x: 165, y: 158, s: 0.17, cls: 'rf-twinkle-3' },
  { x: 745, y: 146, s: 0.2, cls: 'rf-twinkle-2' },
  { x: 1035, y: 154, s: 0.23, cls: 'rf-twinkle-1' },
];

function SunDisc({ palette }: { palette: JakartaPalette }) {
  return (
    <g>
      <circle cx="90" cy="90" r="54" fill={palette.sunHalo} fillOpacity="0.45" className="rf-breathe-soft" />
      <circle cx="90" cy="90" r="36" fill={palette.sunRay} fillOpacity="0.45" />
      <circle cx="90" cy="90" r="24" fill={palette.sunCore} />
    </g>
  );
}

/** Crisp commercial jet silhouette facing right, with fading contrail & night navigation strobe */
function AirplaneSvg({
  palette,
  flip = false,
  className = '',
  showContrail = true,
}: {
  palette: JakartaPalette;
  flip?: boolean;
  className?: string;
  showContrail?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 180 34"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      {showContrail && (
        <g opacity={palette.contrailOpacity}>
          <rect x="0" y="15.5" width="94" height="2.4" rx="1.2" fill={palette.contrailColor} opacity="0.5" />
          <rect x="28" y="15.2" width="68" height="3" rx="1.5" fill={palette.contrailColor} opacity="0.85" />
        </g>
      )}
      <g transform="translate(96 4)">
        {/* Vertical tail fin */}
        <path d="M 4 12 L 0 2 L 10 2 L 18 12 Z" fill={palette.planeWing} />
        {/* Fuselage */}
        <path
          d="M 4 12 L 46 12 C 54 12 60 14 62 15.5 C 60 17.5 54 19 46 19 L 8 19 L 2 16 Z"
          fill={palette.planeBody}
        />
        {/* Swept wing */}
        <path d="M 24 15 L 36 15 L 22 28 L 16 28 Z" fill={palette.planeWing} />
        {/* Subtle top wing */}
        <path d="M 26 12 L 34 12 L 24 5 L 20 5 Z" fill={palette.planeWing} opacity="0.72" />
        {/* Tail & wingtip navigation strobe */}
        {palette.isLitPhase && (
          <>
            <circle cx="4" cy="3" r="1.8" fill="#ffffff" className="rf-nav-strobe" />
            <circle cx="19" cy="27" r="1.8" fill="#ef4444" className="rf-beacon-pulse" />
            <circle cx="52" cy="14" r="1.4" fill="#fde68a" />
          </>
        )}
      </g>
    </svg>
  );
}

/** Crisp architectural Monas landmark inside a 100x200 box (base at y=200) */
function MonasSvg({
  palette,
  x = 0,
  y = 0,
  scale = 1,
  showBeam = true,
}: {
  palette: JakartaPalette;
  x?: number;
  y?: number;
  scale?: number;
  showBeam?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* Night uplight beam behind golden flame */}
      {showBeam && palette.isLitPhase && (
        <path
          d="M 38 42 L 10 0 L 90 0 L 62 42 Z"
          fill={palette.monasBeam}
          opacity="0.18"
          className="rf-breathe-soft"
        />
      )}
      {/* Base plaza (Pelataran Bawah) */}
      <rect x="4" y="186" width="92" height="14" rx="2" fill={palette.monasShade} />
      <rect x="16" y="176" width="68" height="11" rx="1.5" fill={palette.monasBody} />
      {/* Goblet bowl (Cawan) */}
      <path d="M 14 150 L 86 150 L 68 176 L 32 176 Z" fill={palette.monasBody} />
      <path d="M 50 150 L 86 150 L 68 176 L 50 176 Z" fill={palette.monasShade} opacity="0.45" />
      {/* Tapered obelisk */}
      <path d="M 42 56 L 58 56 L 63 150 L 37 150 Z" fill={palette.monasBody} />
      <path d="M 50 56 L 58 56 L 63 150 L 50 150 Z" fill={palette.monasShade} opacity="0.42" />
      {/* Top observation deck (Pelataran Puncak) */}
      <rect x="35" y="48" width="30" height="8" rx="1" fill={palette.monasBody} />
      <rect x="40" y="42" width="20" height="6" rx="1" fill={palette.monasShade} />
      {/* Golden Flame (Lidah Api) */}
      <g className="rf-monas-flame">
        {palette.isLitPhase && (
          <circle cx="50" cy="30" r="14" fill={palette.monasGold} opacity="0.32" />
        )}
        <path
          d="M 50 12 C 56 20 58 28 56 36 C 54 41 46 41 44 36 C 42 28 44 20 50 12 Z"
          fill={palette.monasGold}
        />
      </g>
      {/* Aviation tip beacon */}
      <circle
        cx="50"
        cy="10"
        r="2.4"
        fill={palette.beaconColor}
        opacity={palette.beaconOpacity}
        className="rf-beacon-pulse"
      />
    </g>
  );
}

/** Architectural window matrix helper for Jakarta skyscrapers */
function WindowGrid({
  x,
  y,
  cols,
  rows,
  dx,
  dy,
  w,
  h,
  palette,
  twinkleClass = '',
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  dx: number;
  dy: number;
  w: number;
  h: number;
  palette: JakartaPalette;
  twinkleClass?: string;
}) {
  const rects: Array<{ rx: number; ry: number; alt: boolean }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Deterministic pattern so windows look organically occupied
      if (((r * 7 + c * 13) % 10) < (palette.isLitPhase ? 6 : 4)) {
        rects.push({ rx: x + c * dx, ry: y + r * dy, alt: (r + c) % 5 === 0 });
      }
    }
  }
  return (
    <g opacity={palette.windowOpacity} className={twinkleClass}>
      {rects.map((item, idx) => (
        <rect
          key={idx}
          x={item.rx}
          y={item.ry}
          width={w}
          height={h}
          rx="0.6"
          fill={item.alt ? palette.windowLitAlt : palette.windowLit}
        />
      ))}
    </g>
  );
}

/** Full-width multi-layer Jakarta Sudirman-Thamrin Panorama with Monas & MRT */
function JakartaPanoramaSvg({
  palette,
  monasShiftX = 0,
  className = '',
}: {
  palette: JakartaPalette;
  monasShiftX?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 1440 260"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      {/* Far misty skyline layer */}
      <g fill={palette.farSkyline} opacity="0.48">
        <rect x="0" y="168" width="56" height="92" />
        <rect x="64" y="140" width="48" height="120" />
        <rect x="128" y="156" width="66" height="104" />
        <rect x="218" y="124" width="52" height="136" />
        <rect x="288" y="148" width="70" height="112" />
        <rect x="380" y="132" width="58" height="128" />
        <rect x="462" y="154" width="64" height="106" />
        <rect x="556" y="120" width="46" height="140" />
        <rect x="626" y="144" width="72" height="116" />
        <rect x="720" y="114" width="54" height="146" />
        <rect x="812" y="138" width="64" height="122" />
        <rect x="900" y="122" width="50" height="138" />
        <rect x="976" y="148" width="68" height="112" />
        <rect x="1068" y="118" width="54" height="142" />
        <rect x="1152" y="136" width="62" height="124" />
        <rect x="1238" y="126" width="58" height="134" />
        <rect x="1320" y="146" width="64" height="114" />
        <rect x="1392" y="160" width="48" height="100" />
      </g>

      {/* Mid-ground Sudirman-Thamrin skyscrapers */}
      <g fill={palette.midSkyline}>
        {/* Left block */}
        <rect x="28" y="136" width="62" height="124" />
        <rect x="42" y="122" width="34" height="14" />
        <rect x="112" y="102" width="68" height="158" />
        {/* Wisma 46 (West anchor) */}
        <rect x="242" y="76" width="68" height="184" />
        <path d="M 242 76 L 310 76 C 296 52 284 36 276 26 C 266 36 254 52 242 76 Z" />
        <rect x="274" y="6" width="4" height="24" />
        {/* Center cluster */}
        <rect x="342" y="118" width="62" height="142" />
        <rect x="438" y="96" width="58" height="164" />
        <rect x="448" y="80" width="38" height="16" />
        <rect x="520" y="128" width="66" height="132" />
        <rect x="616" y="104" width="58" height="156" />
        {/* Right cluster flanking Monas */}
        <rect x="942" y="108" width="62" height="152" />
        {/* Autograph-style stepped Thamrin Nine tower */}
        <rect x="1032" y="62" width="74" height="198" />
        <rect x="1044" y="42" width="50" height="20" />
        <rect x="1056" y="26" width="26" height="16" />
        <rect x="1067" y="6" width="4" height="22" />
        {/* Secondary Wisma-inspired spire */}
        <rect x="1142" y="88" width="62" height="172" />
        <path d="M 1142 88 L 1204 88 L 1173 46 Z" />
        <rect x="1171" y="28" width="4" height="20" />
        <rect x="1236" y="114" width="68" height="146" />
        <rect x="1332" y="96" width="72" height="164" />
        <rect x="1348" y="80" width="40" height="16" />
      </g>

      {/* Near silhouette foreground towers */}
      <g fill={palette.nearSkyline}>
        <rect x="76" y="156" width="52" height="104" />
        <rect x="182" y="138" width="48" height="122" />
        <rect x="318" y="148" width="52" height="112" />
        <rect x="492" y="144" width="46" height="116" />
        <rect x="590" y="152" width="48" height="108" />
        <rect x="996" y="142" width="50" height="118" />
        <rect x="1114" y="150" width="44" height="110" />
        <rect x="1212" y="146" width="48" height="114" />
        <rect x="1302" y="154" width="46" height="106" />
      </g>

      {/* Animated twinkling window grids on primary towers */}
      <WindowGrid x={122} y={114} cols={5} rows={10} dx={10} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-1" />
      <WindowGrid x={252} y={88} cols={5} rows={12} dx={10} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-2" />
      <WindowGrid x={446} y={108} cols={4} rows={10} dx={11} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-3" />
      <WindowGrid x={625} y={116} cols={4} rows={9} dx={11} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-1" />
      <WindowGrid x={1044} y={76} cols={5} rows={13} dx={10} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-2" />
      <WindowGrid x={1152} y={100} cols={4} rows={11} dx={11} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-3" />
      <WindowGrid x={1344} y={108} cols={5} rows={10} dx={10} dy={12} w={5} h={6} palette={palette} twinkleClass="rf-window-twinkle-1" />

      {/* Monas Monument (prominent landmark) */}
      <MonasSvg palette={palette} x={754 + monasShiftX} y={12} scale={1.24} />

      {/* Aviation warning beacons on tallest rooftops */}
      <g opacity={palette.beaconOpacity}>
        <circle cx="276" cy="5" r="3" fill={palette.beaconColor} className="rf-beacon-pulse" />
        <circle cx="1069" cy="5" r="3" fill={palette.beaconColor} className="rf-beacon-pulse-alt" />
        <circle cx="1173" cy="27" r="2.6" fill={palette.beaconColor} className="rf-beacon-pulse" />
        <circle cx="467" cy="79" r="2.5" fill={palette.beaconColor} className="rf-beacon-pulse-alt" />
      </g>

      {/* Elevated MRT Jakarta Viaduct & nonstop opposing trains */}
      <g>
        <rect x="0" y="232" width="1440" height="5" fill={palette.mrtTrack} />
        <rect x="0" y="237" width="1440" height="23" fill={palette.nearSkyline} />
        {/* Eastbound MRT sleek light-train */}
        <g className="rf-mrt-ltr">
          <rect x="0" y="227" width="84" height="5" rx="2.5" fill={palette.mrtTrain} />
          <rect x="-46" y="228.5" width="48" height="2.2" rx="1.1" fill={palette.mrtTrain} opacity="0.4" />
        </g>
        {/* Westbound MRT sleek light-train */}
        <g className="rf-mrt-rtl">
          <rect x="0" y="227.5" width="70" height="4.5" rx="2.2" fill={palette.mrtTrainAlt} />
          <rect x="68" y="229" width="44" height="2" rx="1" fill={palette.mrtTrainAlt} opacity="0.38" />
        </g>
      </g>
    </svg>
  );
}

function CelestialSkyLayer({
  phase,
  palette,
}: {
  phase: TimePhase;
  palette: JakartaPalette;
}) {
  const isNight = phase === 'malam';
  const isDawn = phase === 'subuh';
  const isSore = phase === 'sore';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {/* Dynamic real-time Jakarta sky washes */}
      <div className="absolute inset-0 transition-opacity duration-500" style={{ background: 'var(--sky-glow-1)' }} />
      <div className="absolute inset-0 transition-opacity duration-500" style={{ background: 'var(--sky-glow-2)' }} />

      {/* Twinkling starfield & shooting star (Malam, Subuh, Sore twilight) */}
      {(isNight || isDawn || isSore) && (
        <div
          className={`absolute inset-x-0 top-0 h-72 ${
            isNight ? 'opacity-[0.62]' : isDawn ? 'opacity-[0.38]' : 'opacity-[0.24]'
          }`}
        >
          <svg viewBox="0 0 1200 220" className="h-full w-full" preserveAspectRatio="xMidYMin slice">
            {(isSore ? STAR_POSITIONS.slice(0, 4) : STAR_POSITIONS).map((st, idx) => (
              <g key={idx} transform={`translate(${st.x} ${st.y}) scale(${st.s})`}>
                <path d={PRISM_STAR_PATH} fill={palette.starColor} className={st.cls} />
              </g>
            ))}
            {isNight && (
              <g transform="translate(880 34)">
                <rect x="0" y="0" width="90" height="3" rx="1.5" fill="#fde68a" className="rf-shooting-star" />
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Main celestial body (Moon for Malam/Subuh, Sun for Pagi/Siang/Sore) */}
      {palette.isNightLike ? (
        <div
          className={`absolute right-4 top-6 h-36 w-36 sm:right-12 sm:top-8 sm:h-44 sm:w-44 ${
            isNight ? 'opacity-[0.34]' : 'opacity-[0.26]'
          }`}
        >
          <svg viewBox="0 0 160 160" className="h-full w-full">
            <g transform="translate(18 14)">
              <path d={CRESCENT_MOON_PATH} fill={palette.moonFill} className="rf-moon-float" />
            </g>
            <g transform="translate(106 24) scale(0.28)">
              <path d={PRISM_STAR_PATH} fill="#fbbf24" className="rf-twinkle-1" />
            </g>
          </svg>
        </div>
      ) : (
        <div
          className={`absolute ${
            isSore
              ? 'right-2 top-16 h-44 w-44 opacity-[0.32] sm:right-10 sm:h-52 sm:w-52'
              : 'right-4 top-4 h-40 w-40 opacity-[0.28] sm:right-16 sm:h-48 sm:w-48'
          }`}
        >
          <svg viewBox="0 0 180 180" className="h-full w-full">
            <SunDisc palette={palette} />
          </svg>
        </div>
      )}

      {/* Multi-layer continuously transiting clouds (never ping-pong backwards) */}
      <div className="absolute left-0 top-14 h-14 w-48 sm:top-16 sm:w-64" style={{ opacity: palette.cloudOpacity }}>
        <svg viewBox="0 0 180 70" className="rf-cloud-transit-1 h-full w-full">
          <path d={CLOUD_PATH} fill={palette.cloudFill} />
        </svg>
      </div>
      <div className="absolute left-0 top-28 h-12 w-40 sm:top-32 sm:w-52" style={{ opacity: palette.cloudOpacity * 0.85 }}>
        <svg viewBox="0 0 180 70" className="rf-cloud-transit-2 h-full w-full">
          <path d={CLOUD_PATH} fill={palette.cloudFill} />
        </svg>
      </div>
      <div className="absolute left-0 top-8 hidden h-12 w-56 md:block" style={{ opacity: palette.cloudOpacity * 0.72 }}>
        <svg viewBox="0 0 180 70" className="rf-cloud-transit-3 h-full w-full">
          <path d={CLOUD_PATH} fill={palette.cloudFill} />
        </svg>
      </div>
      <div className="absolute left-0 top-44 hidden h-11 w-44 lg:block" style={{ opacity: palette.cloudOpacity * 0.65 }}>
        <svg viewBox="0 0 180 70" className="rf-cloud-transit-4 h-full w-full">
          <path d={CLOUD_PATH} fill={palette.cloudFill} />
        </svg>
      </div>

      {/* Continuously cruising commercial airplanes with contrails & night nav strobes */}
      <div className="absolute left-0 top-[14%] w-36 opacity-[0.62] sm:w-44">
        <AirplaneSvg palette={palette} className="rf-plane-ltr-1 h-auto w-full" />
      </div>
      <div className="absolute left-0 top-[28%] w-28 opacity-[0.50] sm:w-36">
        <AirplaneSvg palette={palette} flip className="rf-plane-rtl-1 h-auto w-full" />
      </div>
      <div className="absolute left-0 top-[42%] hidden w-24 opacity-[0.42] md:block">
        <AirplaneSvg palette={palette} className="rf-plane-ltr-2 h-auto w-full" />
      </div>
    </div>
  );
}

export function CanvasBackdropOrnaments() {
  const { phase } = useTimeAtmosphere();
  const palette = getJakartaPalette(phase);
  const skylineOpacity =
    phase === 'malam' ? 'opacity-[0.50]' : phase === 'sore' || phase === 'subuh' ? 'opacity-[0.38]' : 'opacity-[0.28]';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <CelestialSkyLayer phase={phase} palette={palette} />
      {/* Anchored bottom Jakarta panorama (Monas shifted cleanly rightward on desktop past sidebar) */}
      <div className={`absolute inset-x-0 bottom-0 h-44 sm:h-56 lg:h-64 ${skylineOpacity}`}>
        <JakartaPanoramaSvg palette={palette} monasShiftX={40} className="h-full w-full" />
      </div>
    </div>
  );
}

export function LoginBackdropOrnaments() {
  const { phase } = useTimeAtmosphere();
  const palette = getJakartaPalette(phase);
  const skylineOpacity =
    phase === 'malam' ? 'opacity-[0.62]' : phase === 'sore' || phase === 'subuh' ? 'opacity-[0.48]' : 'opacity-[0.38]';

  return (
    <div
      aria-hidden="true"
      className="rf-ambient pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      <CelestialSkyLayer phase={phase} palette={palette} />
      <div className={`absolute inset-x-0 bottom-0 h-48 sm:h-64 ${skylineOpacity}`}>
        <JakartaPanoramaSvg palette={palette} monasShiftX={180} className="h-full w-full" />
      </div>
    </div>
  );
}

/**
 * Perched miniature Jakarta skyline sitting flush along the top exterior edge of a featured card.
 * Must be placed as a sibling right above the card (never inside overflow-hidden).
 */
export function CardTopSkyline({
  align = 'center',
  className = '',
}: {
  align?: 'center' | 'right';
  className?: string;
}) {
  const { phase } = useTimeAtmosphere();
  const palette = getJakartaPalette(phase);
  const alignClass = align === 'right' ? 'justify-end pr-2 sm:pr-4' : 'justify-center px-3';

  return (
    <div
      aria-hidden="true"
      className={`rf-ambient pointer-events-none relative z-10 -mb-px flex h-10 w-full items-end overflow-hidden select-none sm:h-11 ${alignClass} ${className}`}
    >
      <div className="relative h-full w-full max-w-[300px]">
        {/* Passing miniature jet gliding across the crest */}
        <div className="absolute left-0 top-1 w-14 opacity-80">
          <AirplaneSvg palette={palette} showContrail className="rf-plane-card-ltr h-auto w-full" />
        </div>

        {/* Tiny drifting cloud */}
        <div className="absolute left-0 top-2.5 w-10" style={{ opacity: Math.min(0.45, palette.cloudOpacity + 0.16) }}>
          <svg viewBox="0 0 180 70" className="rf-cloud-local-ltr h-auto w-full">
            <path d={CLOUD_PATH} fill={palette.cloudFill} />
          </svg>
        </div>

        {/* Perched miniature Sudirman towers + Monas */}
        <svg viewBox="0 0 280 42" preserveAspectRatio="xMidYMax meet" className="relative z-10 h-full w-full opacity-[0.82]">
          <g fill={palette.midSkyline}>
            <rect x="26" y="26" width="16" height="16" />
            <rect x="46" y="18" width="20" height="24" />
            <path d="M 46 18 L 66 18 L 56 8 Z" />
            <rect x="70" y="28" width="18" height="14" />
            <rect x="104" y="22" width="16" height="20" />
            <rect x="166" y="15" width="22" height="27" />
            <rect x="172" y="9" width="10" height="6" />
            <rect x="192" y="24" width="18" height="18" />
            <rect x="214" y="19" width="16" height="23" />
            <rect x="234" y="29" width="18" height="13" />
          </g>
          {/* Wisma 46 miniature spire beacon */}
          <rect x="55" y="3" width="1.6" height="6" fill={palette.monasShade} />
          <circle cx="55.8" cy="3" r="1.6" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
          <circle cx="177" cy="7.5" r="1.5" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse-alt" />
          {/* Lit evening/night miniature windows */}
          {palette.isLitPhase && (
            <g fill={palette.windowLit} opacity="0.88" className="rf-window-twinkle-1">
              <rect x="50" y="22" width="2.5" height="2.5" />
              <rect x="56" y="22" width="2.5" height="2.5" />
              <rect x="53" y="28" width="2.5" height="2.5" />
              <rect x="170" y="20" width="2.5" height="2.5" />
              <rect x="176" y="20" width="2.5" height="2.5" />
              <rect x="182" y="26" width="2.5" height="2.5" />
              <rect x="218" y="24" width="2.5" height="2.5" />
              <rect x="108" y="27" width="2.5" height="2.5" />
            </g>
          )}
          {/* Miniature Monas centerpiece */}
          <MonasSvg palette={palette} x={127} y={2} scale={0.2} showBeam={false} />
        </svg>
      </div>
    </div>
  );
}

export function SidebarMotif() {
  const { phase } = useTimeAtmosphere();
  const palette = getJakartaPalette(phase);
  const skyBg =
    phase === 'malam'
      ? 'linear-gradient(180deg, #0b1426 0%, #172742 100%)'
      : phase === 'sore'
        ? 'linear-gradient(180deg, #fed7aa 0%, #fde68a 100%)'
        : phase === 'subuh'
          ? 'linear-gradient(180deg, #c7d2fe 0%, #e0e7ff 100%)'
          : 'linear-gradient(180deg, #e0f2fe 0%, #f0fdfa 100%)';

  return (
    <div aria-hidden="true" className="rf-ambient px-3 pb-2 pointer-events-none select-none overflow-hidden">
      <div
        className="relative h-14 w-full overflow-hidden rounded-lg border border-slate-200/80"
        style={{ background: skyBg }}
      >
        {/* Tiny passing jet */}
        <div className="absolute left-0 top-1.5 w-12 opacity-75">
          <AirplaneSvg palette={palette} showContrail className="rf-plane-card-ltr-slow h-auto w-full" />
        </div>
        {/* Drifting mini cloud */}
        <div className="absolute left-0 top-2 w-10" style={{ opacity: Math.min(0.45, palette.cloudOpacity + 0.16) }}>
          <svg viewBox="0 0 180 70" className="rf-cloud-local-ltr h-auto w-full">
            <path d={CLOUD_PATH} fill={palette.cloudFill} />
          </svg>
        </div>
        {/* Mini Jakarta diorama + MRT */}
        <svg viewBox="0 0 220 52" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
          <g fill={palette.midSkyline}>
            <rect x="8" y="26" width="18" height="26" />
            <rect x="30" y="16" width="22" height="36" />
            <path d="M 30 16 L 52 16 L 41 6 Z" />
            <rect x="58" y="24" width="18" height="28" />
            <rect x="128" y="14" width="24" height="38" />
            <rect x="134" y="8" width="12" height="6" />
            <rect x="158" y="22" width="20" height="30" />
            <rect x="184" y="18" width="26" height="34" />
          </g>
          <MonasSvg palette={palette} x={88} y={6} scale={0.23} showBeam={false} />
          <circle cx="41" cy="5.5" r="1.5" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
          <circle cx="140" cy="7" r="1.5" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse-alt" />
          {palette.isLitPhase && (
            <g fill={palette.windowLit} opacity="0.9" className="rf-window-twinkle-2">
              <rect x="34" y="21" width="2.5" height="2.5" />
              <rect x="42" y="25" width="2.5" height="2.5" />
              <rect x="132" y="20" width="2.5" height="2.5" />
              <rect x="140" y="26" width="2.5" height="2.5" />
              <rect x="190" y="24" width="2.5" height="2.5" />
            </g>
          )}
          {/* Bottom MRT track + gliding light-train */}
          <rect x="0" y="47" width="220" height="5" fill={palette.nearSkyline} />
          <rect x="0" y="44.5" width="220" height="2.5" fill={palette.mrtTrack} />
          <g className="rf-mrt-mini-ltr">
            <rect x="0" y="42.5" width="26" height="2.5" rx="1.25" fill={palette.mrtTrain} />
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
  const palette = getJakartaPalette(phase);
  const accentColor =
    tone === 'teal'
      ? palette.isNightLike
        ? '#2dd4bf'
        : '#0f766e'
      : tone === 'amber'
        ? palette.isNightLike
          ? '#fbbf24'
          : '#d97706'
        : palette.isNightLike
          ? '#38bdf8'
          : '#1b365d';

  const dim =
    size === 'lg'
      ? 'h-24 w-36 right-0 bottom-0 sm:h-28 sm:w-44'
      : 'h-16 w-28 right-0 bottom-0 sm:h-20 sm:w-32';

  return (
    <div
      aria-hidden="true"
      className={`rf-ambient pointer-events-none absolute z-0 overflow-hidden ${dim} ${
        palette.isNightLike ? 'opacity-[0.26]' : 'opacity-[0.16]'
      } select-none`}
    >
      {/* Tiny jet passing inside card corner */}
      <div className="absolute left-0 top-1.5 w-12 opacity-90">
        <AirplaneSvg palette={palette} showContrail className="rf-plane-card-ltr h-auto w-full" />
      </div>

      <svg viewBox="0 0 140 80" preserveAspectRatio="xMaxYMax meet" className="h-full w-full">
        {tone === 'teal' ? (
          <>
            <rect x="44" y="48" width="18" height="32" fill={accentColor} opacity="0.65" />
            <rect x="66" y="34" width="22" height="46" fill={accentColor} opacity="0.85" />
            <path d="M 66 34 L 88 34 L 77 18 Z" fill={accentColor} opacity="0.85" />
            <rect x="92" y="24" width="24" height="56" fill={palette.midSkyline} />
            <rect x="120" y="42" width="18" height="38" fill={accentColor} opacity="0.7" />
            <circle cx="77" cy="16.5" r="2" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
          </>
        ) : tone === 'amber' ? (
          <>
            <rect x="34" y="54" width="20" height="26" fill={accentColor} opacity="0.65" />
            <MonasSvg palette={palette} x={56} y={14} scale={0.33} showBeam={false} />
            <rect x="96" y="32" width="22" height="48" fill={palette.midSkyline} />
            <rect x="122" y="44" width="16" height="36" fill={accentColor} opacity="0.75" />
          </>
        ) : (
          <>
            <rect x="42" y="52" width="18" height="28" fill={accentColor} opacity="0.6" />
            <rect x="64" y="26" width="24" height="54" fill={accentColor} opacity="0.9" />
            <rect x="70" y="18" width="12" height="8" fill={accentColor} opacity="0.9" />
            <rect x="92" y="38" width="20" height="42" fill={palette.midSkyline} />
            <rect x="116" y="22" width="22" height="58" fill={accentColor} opacity="0.8" />
            <circle cx="76" cy="16" r="2" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse-alt" />
          </>
        )}
      </svg>
    </div>
  );
}

type HeaderVariant = 'arcs' | 'ribbons' | 'rings' | 'steps' | 'waves';

function HeaderVariantSvg({ variant }: { variant: HeaderVariant }) {
  const { phase } = useTimeAtmosphere();
  const palette = getJakartaPalette(phase);
  const opacityClass = palette.isNightLike ? 'opacity-[0.52]' : 'opacity-[0.34]';

  return (
    <div
      aria-hidden="true"
      className={`rf-ambient pointer-events-none absolute inset-y-0 right-0 z-0 w-3/4 max-w-[460px] overflow-hidden ${opacityClass} select-none`}
    >
      {/* Drifting mini cloud */}
      <div className="absolute left-0 top-3 w-24" style={{ opacity: Math.min(0.45, palette.cloudOpacity + 0.16) }}>
        <svg viewBox="0 0 180 70" className="rf-cloud-local-ltr-slow h-auto w-full">
          <path d={CLOUD_PATH} fill={palette.cloudFill} />
        </svg>
      </div>

      {/* Cruising plane inside banner */}
      <div className="absolute left-0 top-5 w-24 opacity-90 sm:w-28">
        <AirplaneSvg palette={palette} showContrail className="rf-plane-card-ltr h-auto w-full" />
      </div>

      <svg viewBox="0 0 420 132" preserveAspectRatio="xMaxYMax slice" className="h-full w-full">
        {variant === 'arcs' && (
          <>
            {palette.isNightLike ? (
              <g transform="translate(306 4) scale(0.48)">
                <path d={CRESCENT_MOON_PATH} fill={palette.moonFill} className="rf-moon-float" />
              </g>
            ) : (
              <g transform="translate(310 -8) scale(0.56)">
                <SunDisc palette={palette} />
              </g>
            )}
            <g fill={palette.farSkyline} opacity="0.55">
              <rect x="160" y="84" width="38" height="48" />
              <rect x="210" y="68" width="42" height="64" />
              <rect x="330" y="72" width="44" height="60" />
            </g>
            <g fill={palette.midSkyline}>
              <rect x="188" y="62" width="36" height="70" />
              <rect x="298" y="44" width="42" height="88" />
              <path d="M 298 44 L 340 44 L 319 20 Z" />
              <rect x="352" y="54" width="44" height="78" />
            </g>
            <MonasSvg palette={palette} x={240} y={14} scale={0.59} />
            <circle cx="319" cy="18.5" r="2.2" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
          </>
        )}

        {variant === 'ribbons' && (
          <>
            <g fill={palette.midSkyline}>
              <rect x="150" y="70" width="34" height="62" />
              <rect x="192" y="42" width="42" height="90" />
              <rect x="244" y="58" width="36" height="74" />
              <rect x="292" y="34" width="46" height="98" />
              <rect x="304" y="20" width="22" height="14" />
              <rect x="348" y="52" width="48" height="80" />
            </g>
            <WindowGrid x={200} y={50} cols={3} rows={6} dx={10} dy={11} w={5} h={5} palette={palette} twinkleClass="rf-window-twinkle-1" />
            <WindowGrid x={300} y={44} cols={3} rows={7} dx={11} dy={11} w={5} h={5} palette={palette} twinkleClass="rf-window-twinkle-2" />
            <circle cx="315" cy="18" r="2.2" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse-alt" />
            <rect x="110" y="114" width="310" height="4" fill={palette.mrtTrack} />
            <g className="rf-mrt-mini-ltr">
              <rect x="120" y="110" width="48" height="4" rx="2" fill={palette.mrtTrain} />
            </g>
          </>
        )}

        {variant === 'rings' && (
          <>
            <g fill={palette.farSkyline} opacity="0.5">
              <rect x="180" y="74" width="44" height="58" />
              <rect x="320" y="68" width="48" height="64" />
            </g>
            <g fill={palette.midSkyline}>
              <rect x="218" y="44" width="44" height="88" />
              <path d="M 218 44 L 262 44 C 254 28 246 18 240 12 C 234 18 226 28 218 44 Z" />
              <rect x="276" y="60" width="38" height="72" />
              <rect x="328" y="38" width="46" height="94" />
              <rect x="382" y="66" width="34" height="66" />
            </g>
            <circle cx="240" cy="10" r="2.4" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
            <WindowGrid x={226} y={54} cols={3} rows={6} dx={11} dy={11} w={5} h={5} palette={palette} twinkleClass="rf-window-twinkle-3" />
            <WindowGrid x={338} y={48} cols={3} rows={6} dx={11} dy={11} w={5} h={5} palette={palette} twinkleClass="rf-window-twinkle-1" />
          </>
        )}

        {variant === 'steps' && (
          <>
            <g fill={palette.midSkyline}>
              <rect x="168" y="88" width="32" height="44" />
              <rect x="208" y="68" width="36" height="64" />
              <rect x="252" y="46" width="40" height="86" />
              <rect x="260" y="32" width="24" height="14" />
              <rect x="300" y="30" width="46" height="102" />
              <rect x="310" y="18" width="26" height="12" />
              <rect x="356" y="54" width="42" height="78" />
            </g>
            <WindowGrid x={308} y={40} cols={3} rows={7} dx={11} dy={11} w={5} h={5} palette={palette} twinkleClass="rf-window-twinkle-2" />
            <WindowGrid x={260} y={56} cols={3} rows={6} dx={9} dy={11} w={4.5} h={5} palette={palette} twinkleClass="rf-window-twinkle-1" />
            <circle cx="323" cy="16" r="2.2" fill={palette.beaconColor} opacity={palette.beaconOpacity} className="rf-beacon-pulse" />
          </>
        )}

        {variant === 'waves' && (
          <>
            <g fill={palette.farSkyline} opacity="0.45">
              <rect x="130" y="86" width="38" height="46" />
              <rect x="178" y="72" width="42" height="60" />
              <rect x="276" y="76" width="44" height="56" />
              <rect x="334" y="64" width="48" height="68" />
            </g>
            <MonasSvg palette={palette} x={222} y={24} scale={0.54} />
            <g fill={palette.nearSkyline}>
              <rect x="150" y="92" width="34" height="40" />
              <rect x="306" y="82" width="42" height="50" />
              <rect x="364" y="74" width="40" height="58" />
            </g>
            <WindowGrid x={314} y={90} cols={3} rows={3} dx={10} dy={11} w={4.5} h={5} palette={palette} twinkleClass="rf-window-twinkle-3" />
          </>
        )}
      </svg>
    </div>
  );
}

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
  const { phase } = useTimeAtmosphere();
  const { stageState } = usePortal3D();
  const palette = getJakartaPalette(phase);
  const hideHeroContentForDock =
    use3D &&
    (stageState === 'warping' || stageState === 'docking' || stageState === 'logout-warping');

  return (
    <div className={`rf-editorial-header group relative overflow-hidden p-5 sm:p-6 ${className}`}>
      {use3D ? (
        <Atmosphere3D variant="hero" fallback={<HeaderVariantSvg variant={variant} />} />
      ) : (
        <HeaderVariantSvg variant={variant} />
      )}
      {/* Subtle gliding Jakarta MRT light horizon rail along bottom edge */}
      <div
        aria-hidden="true"
        className="rf-ambient pointer-events-none absolute inset-x-0 bottom-0 z-0 h-2 overflow-hidden opacity-[0.42]"
      >
        <div className="h-[2px] w-full mt-[5px]" style={{ backgroundColor: palette.mrtTrack, opacity: 0.45 }} />
        <div
          className="rf-mrt-ltr absolute top-[3px] h-[3.5px] w-20 rounded-full"
          style={{ backgroundColor: palette.mrtTrain }}
        />
      </div>
      <div
        className={`relative z-10 transition-opacity duration-300 ${
          hideHeroContentForDock ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
