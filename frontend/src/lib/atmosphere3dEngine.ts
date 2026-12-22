import * as THREE from 'three';
import type { TimePhase } from '../context/TimeAtmosphereContext';

export type SceneMode =
  | 'login'
  | 'charge'
  | 'warp'
  | 'dock'
  | 'hero'
  | 'logout-warp';

export interface DockTargetNorm {
  cx: number;
  cy: number;
  wNorm: number;
  hNorm: number;
}

export interface Atmosphere3DEngine {
  canvas: HTMLCanvasElement;
  attachTo: (host: HTMLElement | null, mode: SceneMode) => void;
  setMode: (mode: SceneMode) => void;
  setPhase: (phase: TimePhase) => void;
  setPaused: (paused: boolean) => void;
  setDockProgress: (progress: number) => void;
  setDockTarget: (target: DockTargetNorm | null) => void;
  triggerArrivalPulse: () => void;
  resize: (width: number, height: number) => void;
  setVisibleInViewport: (visible: boolean) => void;
  dispose: () => void;
}

interface PhasePalette {
  isNightLike: boolean;
  isLitPhase: boolean;
  keyLightColor: string;
  rimLightColor: string;
  ambientColor: string;
  keyIntensity: number;
  rimIntensity: number;
  ambientIntensity: number;
  sunCore: string;
  sunEmissive: string;
  sunRing: string;
  moonCore: string;
  moonEmissive: string;
  moonRing: string;
  buildingNear: string;
  buildingMid: string;
  buildingFar: string;
  buildingEdge: string;
  windowColor: string;
  windowIntensity: number;
  monasStone: string;
  monasFlame: string;
  monasGlowIntensity: number;
  monasBeamOpacity: number;
  beaconOpacity: number;
  contrailColor: string;
  contrailOpacity: number;
  mrtTrackColor: string;
  mrtGlowColor: string;
  planeBodyColor: string;
  planeAccentColor: string;
  wireColor: string;
  cloudColor: string;
  cloudOpacity: number;
  starColor: string;
  starOpacity: number;
  celestialYOffset: number;
}

const PHASE_PALETTES: Record<TimePhase, PhasePalette> = {
  subuh: {
    isNightLike: true,
    isLitPhase: true,
    keyLightColor: '#a5b4fc',
    rimLightColor: '#fbbf24',
    ambientColor: '#6366f1',
    keyIntensity: 1.5,
    rimIntensity: 1.35,
    ambientIntensity: 0.78,
    sunCore: '#f59e0b',
    sunEmissive: '#fbbf24',
    sunRing: '#fde68a',
    moonCore: '#e0e7ff',
    moonEmissive: '#6366f1',
    moonRing: '#fbbf24',
    buildingNear: '#312e81',
    buildingMid: '#4338ca',
    buildingFar: '#6366f1',
    buildingEdge: '#a5b4fc',
    windowColor: '#fde68a',
    windowIntensity: 0.78,
    monasStone: '#e0e7ff',
    monasFlame: '#fbbf24',
    monasGlowIntensity: 0.9,
    monasBeamOpacity: 0.16,
    beaconOpacity: 0.92,
    contrailColor: '#c7d2fe',
    contrailOpacity: 0.14,
    mrtTrackColor: '#3730a3',
    mrtGlowColor: '#fbbf24',
    planeBodyColor: '#e0e7ff',
    planeAccentColor: '#818cf8',
    wireColor: '#818cf8',
    cloudColor: '#c7d2fe',
    cloudOpacity: 0.42,
    starColor: '#fde68a',
    starOpacity: 0.65,
    celestialYOffset: -0.14,
  },
  pagi: {
    isNightLike: false,
    isLitPhase: false,
    keyLightColor: '#fef3c7',
    rimLightColor: '#14b8a6',
    ambientColor: '#e0f2fe',
    keyIntensity: 1.78,
    rimIntensity: 1.1,
    ambientIntensity: 0.95,
    sunCore: '#fbbf24',
    sunEmissive: '#f59e0b',
    sunRing: '#0f766e',
    moonCore: '#e2e8f0',
    moonEmissive: '#64748b',
    moonRing: '#94a3b8',
    buildingNear: '#1b365d',
    buildingMid: '#2f5d8a',
    buildingFar: '#6fa0bd',
    buildingEdge: '#99f6e4',
    windowColor: '#e0f2fe',
    windowIntensity: 0.1,
    monasStone: '#f8fafc',
    monasFlame: '#f59e0b',
    monasGlowIntensity: 0.48,
    monasBeamOpacity: 0.0,
    beaconOpacity: 0.25,
    contrailColor: '#ffffff',
    contrailOpacity: 0.48,
    mrtTrackColor: '#334155',
    mrtGlowColor: '#0d9488',
    planeBodyColor: '#f8fafc',
    planeAccentColor: '#0f766e',
    wireColor: '#0f766e',
    cloudColor: '#ffffff',
    cloudOpacity: 0.68,
    starColor: '#fcd34d',
    starOpacity: 0.08,
    celestialYOffset: 0.12,
  },
  siang: {
    isNightLike: false,
    isLitPhase: false,
    keyLightColor: '#ffffff',
    rimLightColor: '#38bdf8',
    ambientColor: '#e0f2fe',
    keyIntensity: 1.92,
    rimIntensity: 1.25,
    ambientIntensity: 1.0,
    sunCore: '#facc15',
    sunEmissive: '#eab308',
    sunRing: '#0284c7',
    moonCore: '#e2e8f0',
    moonEmissive: '#64748b',
    moonRing: '#94a3b8',
    buildingNear: '#1d4ed8',
    buildingMid: '#2d6fa3',
    buildingFar: '#7dd3fc',
    buildingEdge: '#bae6fd',
    windowColor: '#f0f9ff',
    windowIntensity: 0.08,
    monasStone: '#f8fafc',
    monasFlame: '#eab308',
    monasGlowIntensity: 0.42,
    monasBeamOpacity: 0.0,
    beaconOpacity: 0.18,
    contrailColor: '#ffffff',
    contrailOpacity: 0.56,
    mrtTrackColor: '#1e3a5f',
    mrtGlowColor: '#0284c7',
    planeBodyColor: '#ffffff',
    planeAccentColor: '#0284c7',
    wireColor: '#0284c7',
    cloudColor: '#ffffff',
    cloudOpacity: 0.72,
    starColor: '#bae6fd',
    starOpacity: 0.06,
    celestialYOffset: 0.24,
  },
  sore: {
    isNightLike: false,
    isLitPhase: true,
    keyLightColor: '#fdba74',
    rimLightColor: '#f97316',
    ambientColor: '#fed7aa',
    keyIntensity: 1.85,
    rimIntensity: 1.4,
    ambientIntensity: 0.88,
    sunCore: '#f97316',
    sunEmissive: '#ea580c',
    sunRing: '#fbbf24',
    moonCore: '#e2e8f0',
    moonEmissive: '#64748b',
    moonRing: '#94a3b8',
    buildingNear: '#2a2438',
    buildingMid: '#4c3549',
    buildingFar: '#9a5a4d',
    buildingEdge: '#fdba74',
    windowColor: '#fde68a',
    windowIntensity: 0.62,
    monasStone: '#fef3c7',
    monasFlame: '#f97316',
    monasGlowIntensity: 0.82,
    monasBeamOpacity: 0.12,
    beaconOpacity: 0.88,
    contrailColor: '#fed7aa',
    contrailOpacity: 0.36,
    mrtTrackColor: '#451a03',
    mrtGlowColor: '#fbbf24',
    planeBodyColor: '#fff7ed',
    planeAccentColor: '#ea580c',
    wireColor: '#ea580c',
    cloudColor: '#fed7aa',
    cloudOpacity: 0.6,
    starColor: '#fde68a',
    starOpacity: 0.32,
    celestialYOffset: -0.18,
  },
  malam: {
    isNightLike: true,
    isLitPhase: true,
    keyLightColor: '#93c5fd',
    rimLightColor: '#2dd4bf',
    ambientColor: '#1e293b',
    keyIntensity: 1.65,
    rimIntensity: 1.5,
    ambientIntensity: 0.72,
    sunCore: '#f59e0b',
    sunEmissive: '#ea580c',
    sunRing: '#fbbf24',
    moonCore: '#fef3c7',
    moonEmissive: '#fbbf24',
    moonRing: '#38bdf8',
    buildingNear: '#0f172a',
    buildingMid: '#1e293b',
    buildingFar: '#273a58',
    buildingEdge: '#38bdf8',
    windowColor: '#fde68a',
    windowIntensity: 1.05,
    monasStone: '#cbd5e1',
    monasFlame: '#fbbf24',
    monasGlowIntensity: 1.15,
    monasBeamOpacity: 0.24,
    beaconOpacity: 1.0,
    contrailColor: '#94a3b8',
    contrailOpacity: 0.08,
    mrtTrackColor: '#0f172a',
    mrtGlowColor: '#2dd4bf',
    planeBodyColor: '#e2e8f0',
    planeAccentColor: '#2dd4bf',
    wireColor: '#38bdf8',
    cloudColor: '#475569',
    cloudOpacity: 0.34,
    starColor: '#fef08a',
    starOpacity: 0.9,
    celestialYOffset: 0.14,
  },
};

function createGlowSpriteTexture(innerColor: string, midColor: string): THREE.CanvasTexture | null {
  const size = 64;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.36, midColor);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(offscreen);
  texture.needsUpdate = true;
  return texture;
}

function createWindowGridTexture(): THREE.CanvasTexture | null {
  const w = 128;
  const h = 256;
  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 28;
  const padX = 3;
  const padY = 3;
  const cellW = w / cols;
  const cellH = h / rows;

  // Deterministic pseudo-random pattern for crisp architectural windows
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 1; r < rows - 1; r++) {
    const floorLitBias = rand() > 0.25 ? 0.58 : 0.22;
    for (let c = 0; c < cols; c++) {
      const v = rand();
      if (v < floorLitBias) {
        const brightness = 0.55 + rand() * 0.45;
        const gVal = Math.round(brightness * 255);
        const warmTint = rand() > 0.35;
        ctx.fillStyle = warmTint
          ? `rgba(${gVal}, ${Math.round(gVal * 0.92)}, ${Math.round(gVal * 0.68)}, 1)`
          : `rgba(${Math.round(gVal * 0.72)}, ${Math.round(gVal * 0.9)}, ${gVal}, 1)`;
        ctx.fillRect(
          c * cellW + padX,
          r * cellH + padY,
          Math.max(2, cellW - padX * 2),
          Math.max(2, cellH - padY * 2),
        );
      }
    }
  }

  const texture = new THREE.CanvasTexture(offscreen);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    ) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else {
        mat.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.dispose();
    }
  });
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function createAtmosphere3DEngine(
  initialPhase: TimePhase,
  onContextLost?: () => void,
): Atmosphere3DEngine | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  let currentPhase: TimePhase = initialPhase;
  let currentMode: SceneMode = 'login';
  let paused = false;
  let dockProgress = 0;
  let dockTarget: DockTargetNorm | null = null;

  const initialPalette = PHASE_PALETTES[currentPhase];
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.set(0, 0, 12.2);

  const scene = new THREE.Scene();
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // Lighting rig
  const ambientLight = new THREE.AmbientLight(
    initialPalette.ambientColor,
    initialPalette.ambientIntensity,
  );
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(
    initialPalette.keyLightColor,
    initialPalette.keyIntensity,
  );
  keyLight.position.set(6, 8, 9);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(
    initialPalette.rimLightColor,
    initialPalette.rimIntensity,
    36,
  );
  rimLight.position.set(-6, 1, 6);
  scene.add(rimLight);

  // Shared procedural textures (disposed in dispose())
  const starTexture = createGlowSpriteTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.72)');
  const flameGlowTexture = createGlowSpriteTexture('rgba(254,240,138,0.95)', 'rgba(245,158,11,0.42)');
  const windowGridTexture = createWindowGridTexture();

  // Celestial group (Sun & Moon + arrival shimmer ring)
  const celestialGroup = new THREE.Group();
  rootGroup.add(celestialGroup);

  const sunGroup = new THREE.Group();
  const sunRadius = 0.88;
  const sunCoreMat = new THREE.MeshStandardMaterial({
    color: initialPalette.sunCore,
    emissive: initialPalette.sunEmissive,
    emissiveIntensity: 0.48,
    roughness: 0.35,
    metalness: 0.12,
    flatShading: true,
  });
  const sunCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(sunRadius, 1), sunCoreMat);
  sunGroup.add(sunCoreMesh);

  const sunRingMat = new THREE.MeshBasicMaterial({
    color: initialPalette.sunRing,
    transparent: true,
    opacity: 0.32,
  });
  const sunRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(sunRadius * 1.42, sunRadius * 0.036, 8, 48),
    sunRingMat,
  );
  sunRing1.rotation.set(Math.PI * 0.38, Math.PI * 0.12, 0);
  sunGroup.add(sunRing1);
  celestialGroup.add(sunGroup);

  const moonGroup = new THREE.Group();
  const moonRadius = 0.78;
  const moonCoreMat = new THREE.MeshStandardMaterial({
    color: initialPalette.moonCore,
    emissive: initialPalette.moonEmissive,
    emissiveIntensity: 0.42,
    roughness: 0.4,
    metalness: 0.2,
    flatShading: true,
  });
  const moonCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(moonRadius, 1), moonCoreMat);
  moonGroup.add(moonCoreMesh);

  const moonRingMat = new THREE.MeshStandardMaterial({
    color: initialPalette.moonRing,
    emissive: initialPalette.moonRing,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.6,
    transparent: true,
    opacity: 0.65,
  });
  const moonRing = new THREE.Mesh(
    new THREE.TorusGeometry(moonRadius * 1.46, moonRadius * 0.034, 8, 48),
    moonRingMat,
  );
  moonRing.rotation.set(Math.PI * 0.4, -Math.PI * 0.16, 0.2);
  moonGroup.add(moonRing);
  celestialGroup.add(moonGroup);

  // Arrival shimmer ring pulse
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: initialPalette.wireColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pulseRingMesh = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.036, 6, 6), pulseRingMat);
  pulseRingMesh.visible = false;
  celestialGroup.add(pulseRingMesh);

  let pulseAge = -1;
  const PULSE_DURATION = 0.44;
  let sunFactor = initialPalette.isNightLike ? 0.001 : 1;
  let moonFactor = initialPalette.isNightLike ? 1 : 0.001;
  let celestialStageScale = 1;

  // =========================================================
  // 3D JAKARTA METROPOLIS GROUP (Monas + Skyscrapers + MRT)
  // =========================================================
  const cityGroup = new THREE.Group();
  rootGroup.add(cityGroup);

  const nearTowerMat = new THREE.MeshStandardMaterial({
    color: initialPalette.buildingNear,
    emissive: initialPalette.windowColor,
    emissiveMap: windowGridTexture,
    emissiveIntensity: initialPalette.windowIntensity,
    roughness: 0.42,
    metalness: 0.28,
    flatShading: true,
  });

  const midTowerMat = new THREE.MeshStandardMaterial({
    color: initialPalette.buildingMid,
    emissive: initialPalette.windowColor,
    emissiveMap: windowGridTexture,
    emissiveIntensity: initialPalette.windowIntensity * 0.85,
    roughness: 0.5,
    metalness: 0.2,
    flatShading: true,
  });

  const farTowerMat = new THREE.MeshStandardMaterial({
    color: initialPalette.buildingFar,
    roughness: 0.72,
    metalness: 0.08,
    transparent: true,
    opacity: 0.74,
    flatShading: true,
  });

  const towerEdgeMat = new THREE.LineBasicMaterial({
    color: initialPalette.buildingEdge,
    transparent: true,
    opacity: 0.34,
  });

  const monasStoneMat = new THREE.MeshStandardMaterial({
    color: initialPalette.monasStone,
    roughness: 0.45,
    metalness: 0.12,
    flatShading: true,
  });

  const monasFlameMat = new THREE.MeshStandardMaterial({
    color: initialPalette.monasFlame,
    emissive: initialPalette.monasFlame,
    emissiveIntensity: initialPalette.monasGlowIntensity,
    roughness: 0.22,
    metalness: 0.65,
  });

  const monasBeamMat = new THREE.MeshBasicMaterial({
    color: initialPalette.monasFlame,
    transparent: true,
    opacity: initialPalette.monasBeamOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: initialPalette.beaconOpacity,
  });

  interface BeaconSpec {
    mesh: THREE.Mesh;
    offset: number;
  }
  const beacons: BeaconSpec[] = [];

  function addBeacon(parent: THREE.Object3D, x: number, y: number, z: number, offset: number, r = 0.055) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), beaconMat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    beacons.push({ mesh, offset });
  }

  function addTower(opts: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    layer: 'near' | 'mid' | 'far';
    style?: 'box' | 'wisma46' | 'autograph' | 'stepped';
    beacon?: boolean;
    beaconOffset?: number;
  }) {
    const mat =
      opts.layer === 'near'
        ? nearTowerMat
        : opts.layer === 'mid'
          ? midTowerMat
          : farTowerMat;
    const g = new THREE.Group();
    g.position.set(opts.x, 0, opts.z);

    const bodyGeo = new THREE.BoxGeometry(opts.w, opts.h, opts.d);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.position.y = opts.h / 2;
    g.add(body);

    if (opts.layer !== 'far') {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), towerEdgeMat);
      edges.position.y = opts.h / 2;
      g.add(edges);
    }

    let topY = opts.h;

    if (opts.style === 'wisma46') {
      // Iconic Wisma 46 sloped fountain-pen nib crown + antenna spire
      const crownH = opts.h * 0.24;
      const crownShape = new THREE.Shape();
      crownShape.moveTo(-opts.w * 0.5, 0);
      crownShape.lineTo(opts.w * 0.5, 0);
      crownShape.quadraticCurveTo(opts.w * 0.22, crownH * 0.55, 0, crownH);
      crownShape.quadraticCurveTo(-opts.w * 0.28, crownH * 0.55, -opts.w * 0.5, 0);

      const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
        depth: opts.d * 0.84,
        bevelEnabled: false,
      });
      crownGeo.translate(0, 0, -opts.d * 0.42);
      const crownMesh = new THREE.Mesh(crownGeo, mat);
      crownMesh.position.y = opts.h;
      g.add(crownMesh);

      const spireH = 0.55;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, spireH, 6), monasStoneMat);
      spire.position.y = opts.h + crownH + spireH / 2 - 0.05;
      g.add(spire);
      topY = opts.h + crownH + spireH;
    } else if (opts.style === 'autograph') {
      // Stepped Thamrin Nine / Autograph slender crown
      const midCapH = opts.h * 0.16;
      const midCap = new THREE.Mesh(
        new THREE.BoxGeometry(opts.w * 0.72, midCapH, opts.d * 0.76),
        mat,
      );
      midCap.position.y = opts.h + midCapH / 2;
      g.add(midCap);

      const topCapH = opts.h * 0.1;
      const topCap = new THREE.Mesh(
        new THREE.BoxGeometry(opts.w * 0.44, topCapH, opts.d * 0.52),
        mat,
      );
      topCap.position.y = opts.h + midCapH + topCapH / 2;
      g.add(topCap);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.45, 6), monasStoneMat);
      spire.position.y = opts.h + midCapH + topCapH + 0.22;
      g.add(spire);
      topY = opts.h + midCapH + topCapH + 0.45;
    } else if (opts.style === 'stepped') {
      const capH = opts.h * 0.14;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(opts.w * 0.68, capH, opts.d * 0.72),
        mat,
      );
      cap.position.y = opts.h + capH / 2;
      g.add(cap);
      topY = opts.h + capH;
    }

    if (opts.beacon) {
      addBeacon(g, 0, topY + 0.03, opts.d * 0.02, opts.beaconOffset ?? opts.x, 0.058);
    }

    cityGroup.add(g);
  }

  // 3D Monas Monument (hero landmark)
  const monasGroup = new THREE.Group();
  monasGroup.position.set(1.25, 0, 0.35);

  const pelataran = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 1.05), monasStoneMat);
  pelataran.position.y = 0.08;
  monasGroup.add(pelataran);

  const cawan = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.26, 0.34, 4), monasStoneMat);
  cawan.rotation.y = Math.PI / 4;
  cawan.position.y = 0.33;
  monasGroup.add(cawan);

  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.19, 2.35, 4), monasStoneMat);
  obelisk.rotation.y = Math.PI / 4;
  obelisk.position.y = 1.65;
  monasGroup.add(obelisk);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), monasStoneMat);
  deck.position.y = 2.86;
  monasGroup.add(deck);

  const flameGroup = new THREE.Group();
  flameGroup.position.y = 3.04;
  const flameCone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.36, 10), monasFlameMat);
  flameCone.position.y = 0.16;
  flameGroup.add(flameCone);
  const flameBase = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), monasFlameMat);
  flameBase.position.y = 0.03;
  flameGroup.add(flameBase);
  monasGroup.add(flameGroup);

  const flameGlowMat = new THREE.SpriteMaterial({
    map: flameGlowTexture,
    color: initialPalette.monasFlame,
    transparent: true,
    opacity: initialPalette.isLitPhase ? 0.92 : 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGlowSprite = new THREE.Sprite(flameGlowMat);
  flameGlowSprite.position.set(0, 3.22, 0.05);
  flameGlowSprite.scale.set(0.95, 0.95, 1);
  monasGroup.add(flameGlowSprite);

  const monasBeam = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.6, 16, 1, true), monasBeamMat);
  monasBeam.position.set(0, 4.18, 0);
  monasBeam.rotation.x = Math.PI;
  monasGroup.add(monasBeam);

  addBeacon(monasGroup, 0, 3.44, 0, 0.6, 0.048);
  cityGroup.add(monasGroup);

  // Iconic Sudirman–Thamrin skyline flanking Monas
  // Left wing
  addTower({ x: -5.4, z: -0.9, w: 0.72, h: 1.9, d: 0.6, layer: 'far' });
  addTower({ x: -4.45, z: -0.35, w: 0.76, h: 2.55, d: 0.65, layer: 'mid', style: 'stepped', beacon: true, beaconOffset: 1.2 });
  addTower({ x: -3.55, z: 0.12, w: 0.84, h: 3.15, d: 0.7, layer: 'near', style: 'wisma46', beacon: true, beaconOffset: 2.1 });
  addTower({ x: -2.55, z: -0.55, w: 0.74, h: 2.25, d: 0.58, layer: 'mid', style: 'box' });
  addTower({ x: -1.65, z: -1.1, w: 0.68, h: 1.75, d: 0.54, layer: 'far' });

  // Center-back & Right wing (next to Monas)
  if (!isMobile) {
    addTower({ x: -0.45, z: -1.15, w: 0.72, h: 1.85, d: 0.52, layer: 'far' });
    addTower({ x: 0.35, z: -0.75, w: 0.66, h: 2.15, d: 0.56, layer: 'mid', style: 'stepped' });
  }
  addTower({ x: 2.45, z: -0.25, w: 0.82, h: 3.3, d: 0.72, layer: 'near', style: 'autograph', beacon: true, beaconOffset: 0.4 });
  addTower({ x: 3.45, z: 0.08, w: 0.78, h: 2.55, d: 0.66, layer: 'near', style: 'stepped' });
  addTower({ x: 4.35, z: -0.42, w: 0.74, h: 2.85, d: 0.62, layer: 'mid', style: 'wisma46', beacon: true, beaconOffset: 2.9 });
  addTower({ x: 5.35, z: -0.95, w: 0.78, h: 1.95, d: 0.6, layer: 'far' });

  if (!isMobile) {
    addTower({ x: -6.25, z: -0.4, w: 0.68, h: 2.1, d: 0.56, layer: 'mid', style: 'box' });
    addTower({ x: 6.25, z: -0.35, w: 0.68, h: 2.2, d: 0.56, layer: 'mid', style: 'stepped' });
  }

  // Elevated MRT Viaduct & Glowing Trains along skyline base
  const mrtGroup = new THREE.Group();
  mrtGroup.position.set(0, 0.24, 0.92);
  const mrtTrackMat = new THREE.MeshStandardMaterial({
    color: initialPalette.mrtTrackColor,
    roughness: 0.7,
    metalness: 0.2,
  });
  const viaduct = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.07, 0.14), mrtTrackMat);
  mrtGroup.add(viaduct);

  const mrtTrainMat = new THREE.MeshBasicMaterial({
    color: initialPalette.mrtGlowColor,
    transparent: true,
    opacity: 0.92,
  });
  const mrtTrain1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.12), mrtTrainMat);
  mrtTrain1.position.set(-4, 0.06, 0.04);
  mrtGroup.add(mrtTrain1);

  const mrtTrain2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.12), mrtTrainMat);
  mrtTrain2.position.set(3.5, 0.06, -0.02);
  mrtGroup.add(mrtTrain2);

  cityGroup.add(mrtGroup);

  // =========================================================
  // 3D DRIFTING CLOUDS (continuous wrap-around)
  // =========================================================
  const cloudGroup = new THREE.Group();
  rootGroup.add(cloudGroup);

  const cloudMat = new THREE.MeshStandardMaterial({
    color: initialPalette.cloudColor,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
    transparent: true,
    opacity: initialPalette.cloudOpacity,
  });

  interface CloudSpec {
    group: THREE.Group;
    xNorm: number; // wraps seamlessly between -1.25 and +1.25
    yRel: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    scale: number;
  }

  const clouds: CloudSpec[] = [];

  function addCloudCluster(opts: {
    puffScale: number;
    xNorm: number;
    yRel: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    scale: number;
  }) {
    const cluster = new THREE.Group();
    const puffs: Array<[number, number, number, number, number]> = [
      [-0.55, -0.06, 0, 0.44, 0.78],
      [-0.12, 0.16, 0.06, 0.56, 0.88],
      [0.36, 0.04, -0.04, 0.48, 0.82],
      [0.72, -0.1, 0.02, 0.34, 0.72],
    ];
    for (const [px, py, pz, r, sy] of puffs) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudMat);
      puff.position.set(px * opts.puffScale, py * opts.puffScale, pz * opts.puffScale);
      puff.scale.set(opts.puffScale * 1.18, opts.puffScale * sy, opts.puffScale * 0.7);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
    clouds.push({
      group: cluster,
      xNorm: opts.xNorm,
      yRel: opts.yRel,
      z: opts.z,
      dir: opts.dir,
      speed: opts.speed,
      scale: opts.scale,
    });
  }

  addCloudCluster({ puffScale: 0.76, xNorm: -0.62, yRel: 0.64, z: -1.8, dir: 1, speed: 0.042, scale: 0.95 });
  addCloudCluster({ puffScale: 0.64, xNorm: 0.25, yRel: 0.44, z: -2.2, dir: 1, speed: 0.031, scale: 0.82 });
  addCloudCluster({ puffScale: 0.7, xNorm: 0.75, yRel: 0.72, z: -2.6, dir: -1, speed: 0.026, scale: 0.86 });
  if (!isMobile) {
    addCloudCluster({ puffScale: 0.6, xNorm: -0.2, yRel: 0.26, z: -2.9, dir: -1, speed: 0.022, scale: 0.78 });
  }

  // =========================================================
  // 3D CRUISING AIRPLANES (fuselage + swept wings + contrail + nav lights)
  // =========================================================
  const airplaneGroup = new THREE.Group();
  rootGroup.add(airplaneGroup);

  const planeBodyMat = new THREE.MeshStandardMaterial({
    color: initialPalette.planeBodyColor,
    roughness: 0.35,
    metalness: 0.25,
  });
  const planeAccentMat = new THREE.MeshStandardMaterial({
    color: initialPalette.planeAccentColor,
    roughness: 0.4,
    metalness: 0.2,
  });
  const contrailMat = new THREE.MeshBasicMaterial({
    color: initialPalette.contrailColor,
    transparent: true,
    opacity: initialPalette.contrailOpacity,
    depthWrite: false,
  });
  const navRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.9 });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.9 });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 });

  interface PlaneSpec {
    group: THREE.Group;
    xNorm: number;
    yRel: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    scale: number;
    climbAmp: number;
    strobeOffset: number;
  }

  const planes: PlaneSpec[] = [];

  function addAirplane(opts: {
    xNorm: number;
    yRel: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    scale: number;
    climbAmp: number;
    strobeOffset: number;
  }) {
    const jet = new THREE.Group();

    // Nose points +X
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 8), planeBodyMat);
    fuselage.rotation.z = -Math.PI / 2;
    jet.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 8), planeBodyMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 0.57;
    jet.add(nose);

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.96), planeBodyMat);
    mainWing.position.set(0.04, -0.02, 0);
    mainWing.rotation.y = 0;
    jet.add(mainWing);

    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.36), planeAccentMat);
    tailWing.position.set(-0.38, 0.02, 0);
    jet.add(tailWing);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.024), planeAccentMat);
    tailFin.position.set(-0.38, 0.14, 0);
    jet.add(tailFin);

    // Subtle tapered contrail wake behind tail
    const contrail = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.075), contrailMat);
    contrail.position.set(-1.62, 0.0, 0);
    jet.add(contrail);

    // Wingtip & tail navigation beacons
    const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), navRedMat);
    redLight.position.set(0.02, -0.01, -0.49);
    jet.add(redLight);

    const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), navGreenMat);
    greenLight.position.set(0.02, -0.01, 0.49);
    jet.add(greenLight);

    const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), navWhiteMat);
    tailStrobe.position.set(-0.46, 0.26, 0);
    jet.add(tailStrobe);

    if (opts.dir === -1) {
      jet.rotation.y = Math.PI;
    }

    airplaneGroup.add(jet);
    planes.push({
      group: jet,
      ...opts,
    });
  }

  addAirplane({ xNorm: -0.4, yRel: 0.54, z: -0.6, dir: 1, speed: 0.115, scale: 0.64, climbAmp: 0.08, strobeOffset: 0.2 });
  addAirplane({ xNorm: 0.62, yRel: 0.28, z: -1.1, dir: -1, speed: 0.088, scale: 0.5, climbAmp: 0.06, strobeOffset: 1.7 });
  if (!isMobile) {
    addAirplane({ xNorm: -0.85, yRel: 0.78, z: -1.9, dir: 1, speed: 0.072, scale: 0.42, climbAmp: 0.05, strobeOffset: 3.1 });
  }

  // Starfield & atmospheric motes (THREE.Points)
  const starCount = isMobile ? 75 : 150;
  const starPositions = new Float32Array(starCount * 3);
  const starBaseX = new Float32Array(starCount);
  const starBaseY = new Float32Array(starCount);
  const starBaseZNorm = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    starBaseX[i] = (Math.random() - 0.5) * 2.15;
    starBaseY[i] = (Math.random() - 0.2) * 1.65;
    starBaseZNorm[i] = Math.random();
  }

  const starGeo = new THREE.BufferGeometry();
  const starPosAttr = new THREE.BufferAttribute(starPositions, 3);
  starGeo.setAttribute('position', starPosAttr);

  const starMat = new THREE.PointsMaterial({
    color: initialPalette.starColor,
    map: starTexture,
    size: 0.18,
    transparent: true,
    opacity: initialPalette.starOpacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  rootGroup.add(starPoints);

  // Hyperspace Light-Speed Starlight Streaks (for Login/Logout warp transition)
  const streakCount = isMobile ? 55 : 120;
  const streakPositions = new Float32Array(streakCount * 6);
  const streakX = new Float32Array(streakCount);
  const streakY = new Float32Array(streakCount);
  const streakZ = new Float32Array(streakCount);
  for (let i = 0; i < streakCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.15 + Math.random() * 6.8;
    streakX[i] = Math.cos(angle) * radius;
    streakY[i] = Math.sin(angle) * radius * 0.72;
    streakZ[i] = -26 + Math.random() * 32;
  }

  const streakGeo = new THREE.BufferGeometry();
  const streakPosAttr = new THREE.BufferAttribute(streakPositions, 3);
  streakGeo.setAttribute('position', streakPosAttr);

  const streakMat = new THREE.LineBasicMaterial({
    color: initialPalette.starColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.visible = false;
  rootGroup.add(streakLines);

  // Hexagonal 3D Portal Tunnel Rings (warp transition)
  const portalRingsGroup = new THREE.Group();
  portalRingsGroup.visible = false;
  rootGroup.add(portalRingsGroup);

  const portalRingMatA = new THREE.MeshBasicMaterial({
    color: initialPalette.wireColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const portalRingMatB = new THREE.MeshBasicMaterial({
    color: initialPalette.monasFlame,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  interface PortalRingSpec {
    mesh: THREE.Mesh;
    z: number;
    spinDir: number;
  }

  const portalRings: PortalRingSpec[] = [];
  const ringCount = 5;
  for (let i = 0; i < ringCount; i++) {
    const mat = i % 2 === 0 ? portalRingMatA : portalRingMatB;
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(2.35 + i * 0.25, 0.032, 6, 6), mat);
    const z = -20 + (i / ringCount) * 24;
    mesh.position.set(0, 0, z);
    mesh.rotation.z = i * 0.4;
    portalRingsGroup.add(mesh);
    portalRings.push({ mesh, z, spinDir: i % 2 === 0 ? 1 : -1 });
  }

  let viewportW = 1;
  let viewportH = 1;
  let halfWidth = 4;
  let halfHeight = 3;
  let starRushPhase = 0;
  let starRushSpeed = 0;
  let streakLen = 0.2;
  let streakSpeed = 0;
  let streakOpacity = 0;
  let ringOpacity = 0;
  let ringSpeed = 0;
  let mrtPhase1 = -4.2;
  let mrtPhase2 = 3.8;

  let curCamZ = 12.2;
  let curFov = 42;
  let curRoll = 0;

  function updateFrustumMetrics(): void {
    camera.fov = curFov;
    camera.aspect = Math.max(viewportW, 1) / Math.max(viewportH, 1);
    camera.updateProjectionMatrix();
    halfHeight = Math.tan(((curFov / 2) * Math.PI) / 180) * curCamZ;
    halfWidth = halfHeight * camera.aspect;
  }

  function resize(width: number, height: number): void {
    viewportW = Math.max(width, 1);
    viewportH = Math.max(height, 1);
    renderer.setSize(viewportW, viewportH, false);
    updateFrustumMetrics();
    if (paused && attachedHost) {
      renderFrame(performance.now(), true);
    }
  }

  const targetPointer = { x: 0, y: 0 };
  const currentPointer = { x: 0, y: 0 };

  const handlePointerMove = (e: PointerEvent) => {
    if (isReducedMotion || paused) return;
    const vw = Math.max(window.innerWidth, 1);
    const vh = Math.max(window.innerHeight, 1);
    targetPointer.x = (e.clientX / vw) * 2 - 1;
    targetPointer.y = -((e.clientY / vh) * 2 - 1);
  };
  window.addEventListener('pointermove', handlePointerMove, { passive: true });

  let attachedHost: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let isTabVisible = !document.hidden;
  let isInViewport = true;
  let rafId: number | null = null;
  let lastTime = performance.now();
  let elapsed = 0;
  let disposed = false;

  const targetColor = new THREE.Color();

  function renderFrame(now: number, snapPalette = false): void {
    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const motionScale = paused || isReducedMotion ? 0 : 1;
    const dt = paused ? 0 : rawDt;
    elapsed += dt * motionScale;

    const lerpCam = snapPalette
      ? 1
      : currentMode === 'warp' || currentMode === 'logout-warp'
        ? Math.min(rawDt * 7.2, 1)
        : currentMode === 'charge'
          ? Math.min(rawDt * 6.5, 1)
          : currentMode === 'dock'
            ? Math.min(rawDt * 14, 1)
            : Math.min(rawDt * 5.2, 1);

    let targetCamZ = 12.2;
    let targetFov = 42;
    let targetRoll = 0;
    let heroBlend = 0;
    let warpWeight = 0;
    let spinBoost = 1;
    let targetCelestialScale = 1;
    let targetStarRushSpeed = 0;
    let targetStarSize = 0.18;
    let targetStreakLen = 0.2;
    let targetStreakSpeed = 0;
    let targetStreakOpacity = 0;
    let targetRingOpacity = 0;
    let targetRingSpeed = 0;

    if (currentMode === 'login') {
      targetCamZ = 12.2;
      targetFov = 42;
      targetRoll = 0;
      heroBlend = 0;
      warpWeight = 0;
    } else if (currentMode === 'charge') {
      targetCamZ = 12.9;
      targetFov = 39.5;
      targetRoll = -0.015;
      heroBlend = 0;
      warpWeight = 0.18;
      spinBoost = 2.0;
      targetCelestialScale = 1.04;
      targetStarRushSpeed = 0.28;
      targetStarSize = 0.22;
      targetStreakLen = 0.65;
      targetStreakSpeed = 7;
      targetStreakOpacity = 0.36;
      targetRingOpacity = 0.26;
      targetRingSpeed = 6;
    } else if (currentMode === 'warp') {
      targetCamZ = 4.9;
      targetFov = 64;
      targetRoll = 0.05;
      heroBlend = 0.45;
      warpWeight = 1;
      spinBoost = 3.6;
      targetCelestialScale = 0.88;
      targetStarRushSpeed = 1.75;
      targetStarSize = 0.28;
      targetStreakLen = 3.6;
      targetStreakSpeed = 34;
      targetStreakOpacity = 0.94;
      targetRingOpacity = 0.72;
      targetRingSpeed = 26;
    } else if (currentMode === 'dock') {
      targetCamZ = lerpNum(4.9, 6.8, dockProgress);
      targetFov = lerpNum(64, 36, dockProgress);
      targetRoll = lerpNum(0.05, 0, dockProgress);
      heroBlend = lerpNum(0.45, 1, dockProgress);
      warpWeight = 1 - dockProgress;
      spinBoost = lerpNum(3.6, 1, dockProgress);
      targetCelestialScale = dockTarget
        ? 0.68 * dockTarget.hNorm
        : lerpNum(0.88, 0.68, dockProgress);
      targetStarRushSpeed = lerpNum(1.75, 0, dockProgress);
      targetStarSize = lerpNum(0.28, 0.15, dockProgress);
      targetStreakLen = lerpNum(3.6, 0.2, dockProgress);
      targetStreakSpeed = lerpNum(34, 1, dockProgress);
      targetStreakOpacity = 0.94 * (1 - dockProgress);
      targetRingOpacity = 0.72 * (1 - dockProgress);
      targetRingSpeed = lerpNum(26, 4, dockProgress);
    } else if (currentMode === 'logout-warp') {
      targetCamZ = 12.8;
      targetFov = 52;
      targetRoll = -0.04;
      heroBlend = 0.1;
      warpWeight = 0.75;
      spinBoost = 2.6;
      targetCelestialScale = 0.94;
      targetStarRushSpeed = -1.25;
      targetStarSize = 0.24;
      targetStreakLen = 2.6;
      targetStreakSpeed = -24;
      targetStreakOpacity = 0.78;
      targetRingOpacity = 0.56;
      targetRingSpeed = -22;
    } else {
      targetCamZ = 6.8;
      targetFov = 36;
      targetRoll = 0;
      heroBlend = 1;
      warpWeight = 0;
      targetCelestialScale = 0.68;
      targetStarSize = 0.15;
    }

    curCamZ = lerpNum(curCamZ, targetCamZ, lerpCam);
    curFov = lerpNum(curFov, targetFov, lerpCam);
    curRoll = lerpNum(curRoll, targetRoll, lerpCam);
    celestialStageScale = lerpNum(celestialStageScale, targetCelestialScale, lerpCam);
    starRushSpeed = lerpNum(starRushSpeed, targetStarRushSpeed, lerpCam);
    starMat.size = lerpNum(starMat.size, targetStarSize, lerpCam);
    streakLen = lerpNum(streakLen, targetStreakLen, lerpCam);
    streakSpeed = lerpNum(streakSpeed, targetStreakSpeed, lerpCam);
    streakOpacity = lerpNum(streakOpacity, targetStreakOpacity, lerpCam);
    ringOpacity = lerpNum(ringOpacity, targetRingOpacity, lerpCam);
    ringSpeed = lerpNum(ringSpeed, targetRingSpeed, lerpCam);
    updateFrustumMetrics();

    // Update phase palette
    const targetPalette = PHASE_PALETTES[currentPhase];
    const colorLerp = snapPalette ? 1 : Math.min(rawDt * 4.0, 1);

    targetColor.set(targetPalette.keyLightColor);
    keyLight.color.lerp(targetColor, colorLerp);
    targetColor.set(targetPalette.rimLightColor);
    rimLight.color.lerp(targetColor, colorLerp);
    targetColor.set(targetPalette.ambientColor);
    ambientLight.color.lerp(targetColor, colorLerp);

    keyLight.intensity += (targetPalette.keyIntensity - keyLight.intensity) * colorLerp;
    rimLight.intensity += (targetPalette.rimIntensity - rimLight.intensity) * colorLerp;
    ambientLight.intensity += (targetPalette.ambientIntensity - ambientLight.intensity) * colorLerp;

    sunCoreMat.color.lerp(targetColor.set(targetPalette.sunCore), colorLerp);
    sunCoreMat.emissive.lerp(targetColor.set(targetPalette.sunEmissive), colorLerp);
    sunRingMat.color.lerp(targetColor.set(targetPalette.sunRing), colorLerp);

    moonCoreMat.color.lerp(targetColor.set(targetPalette.moonCore), colorLerp);
    moonCoreMat.emissive.lerp(targetColor.set(targetPalette.moonEmissive), colorLerp);
    moonRingMat.color.lerp(targetColor.set(targetPalette.moonRing), colorLerp);
    moonRingMat.emissive.lerp(targetColor.set(targetPalette.moonRing), colorLerp);

    nearTowerMat.color.lerp(targetColor.set(targetPalette.buildingNear), colorLerp);
    nearTowerMat.emissive.lerp(targetColor.set(targetPalette.windowColor), colorLerp);
    nearTowerMat.emissiveIntensity += (targetPalette.windowIntensity - nearTowerMat.emissiveIntensity) * colorLerp;

    midTowerMat.color.lerp(targetColor.set(targetPalette.buildingMid), colorLerp);
    midTowerMat.emissive.lerp(targetColor.set(targetPalette.windowColor), colorLerp);
    midTowerMat.emissiveIntensity += (targetPalette.windowIntensity * 0.85 - midTowerMat.emissiveIntensity) * colorLerp;

    farTowerMat.color.lerp(targetColor.set(targetPalette.buildingFar), colorLerp);
    towerEdgeMat.color.lerp(targetColor.set(targetPalette.buildingEdge), colorLerp);

    monasStoneMat.color.lerp(targetColor.set(targetPalette.monasStone), colorLerp);
    monasFlameMat.color.lerp(targetColor.set(targetPalette.monasFlame), colorLerp);
    monasFlameMat.emissive.lerp(targetColor.set(targetPalette.monasFlame), colorLerp);
    const flameShimmer = 0.92 + Math.sin(elapsed * 2.2) * 0.14;
    monasFlameMat.emissiveIntensity += (targetPalette.monasGlowIntensity * flameShimmer - monasFlameMat.emissiveIntensity) * colorLerp;
    monasBeamMat.color.lerp(targetColor.set(targetPalette.monasFlame), colorLerp);
    monasBeamMat.opacity += (targetPalette.monasBeamOpacity * flameShimmer - monasBeamMat.opacity) * colorLerp;
    flameGlowMat.color.lerp(targetColor.set(targetPalette.monasFlame), colorLerp);
    const glowTarget = targetPalette.isLitPhase ? 0.92 * flameShimmer : 0.36;
    flameGlowMat.opacity += (glowTarget - flameGlowMat.opacity) * colorLerp;
    const glowScale = 0.92 + Math.sin(elapsed * 1.9) * 0.08;
    flameGlowSprite.scale.set(glowScale, glowScale, 1);

    mrtTrackMat.color.lerp(targetColor.set(targetPalette.mrtTrackColor), colorLerp);
    mrtTrainMat.color.lerp(targetColor.set(targetPalette.mrtGlowColor), colorLerp);

    planeBodyMat.color.lerp(targetColor.set(targetPalette.planeBodyColor), colorLerp);
    planeAccentMat.color.lerp(targetColor.set(targetPalette.planeAccentColor), colorLerp);
    contrailMat.color.lerp(targetColor.set(targetPalette.contrailColor), colorLerp);
    contrailMat.opacity += (targetPalette.contrailOpacity - contrailMat.opacity) * colorLerp;

    cloudMat.color.lerp(targetColor.set(targetPalette.cloudColor), colorLerp);
    cloudMat.opacity += (targetPalette.cloudOpacity - cloudMat.opacity) * colorLerp;

    starMat.color.lerp(targetColor.set(targetPalette.starColor), colorLerp);
    const twinkle = 0.9 + Math.sin(elapsed * 1.4) * 0.1;
    const baseStarOpacity = Math.max(targetPalette.starOpacity * twinkle, warpWeight * 0.72);
    starMat.opacity += (baseStarOpacity - starMat.opacity) * colorLerp;

    streakMat.color.lerp(targetColor.set(targetPalette.starColor), colorLerp);
    portalRingMatA.color.lerp(targetColor.set(targetPalette.wireColor), colorLerp);
    portalRingMatB.color.lerp(targetColor.set(targetPalette.monasFlame), colorLerp);
    pulseRingMat.color.lerp(targetColor.set(targetPalette.wireColor), colorLerp);

    // Slow aviation beacon pulse (< 0.5 Hz, well under WCAG 2.3.1 limit)
    for (const b of beacons) {
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.1 + b.offset));
      b.mesh.scale.setScalar(0.85 + pulse * 0.4);
    }
    beaconMat.opacity += (targetPalette.beaconOpacity - beaconMat.opacity) * colorLerp;

    // Crossfade Sun <-> Moon smoothly
    const sunTarget = targetPalette.isNightLike ? 0.001 : 1;
    const moonTarget = targetPalette.isNightLike ? 1 : 0.001;
    sunFactor = lerpNum(sunFactor, sunTarget, snapPalette ? 1 : Math.min(rawDt * 4.5, 1));
    moonFactor = lerpNum(moonFactor, moonTarget, snapPalette ? 1 : Math.min(rawDt * 4.5, 1));
    sunGroup.scale.setScalar(sunFactor * celestialStageScale);
    moonGroup.scale.setScalar(moonFactor * celestialStageScale);
    sunGroup.visible = sunFactor > 0.02;
    moonGroup.visible = moonFactor > 0.02;

    // Arrival shimmer pulse animation
    if (pulseAge >= 0) {
      pulseAge += rawDt;
      if (pulseAge >= PULSE_DURATION) {
        pulseAge = -1;
        pulseRingMesh.visible = false;
        pulseRingMat.opacity = 0;
      } else {
        const pt = pulseAge / PULSE_DURATION;
        const pe = 1 - Math.pow(1 - pt, 2);
        pulseRingMesh.visible = true;
        pulseRingMesh.scale.setScalar(lerpNum(0.8, 2.75, pe));
        pulseRingMesh.rotation.z = pe * 0.65;
        pulseRingMat.opacity = 0.65 * (1 - pt);
      }
    }

    // Celestial positioning
    const useProjectedDock = currentMode === 'dock' && dockTarget !== null;
    const loginCelX = Math.max(1.8, Math.min(halfWidth * 0.68, 5.2));
    const loginCelY = halfHeight * 0.56;
    const heroCelX = Math.max(1.7, halfWidth * 0.72);
    const heroCelY = halfHeight * 0.34;

    let targetCelX = lerpNum(loginCelX, heroCelX, heroBlend);
    let targetCelY = lerpNum(loginCelY, heroCelY, heroBlend) + targetPalette.celestialYOffset * 0.38;
    const targetCelZ = lerpNum(-2.4, -1.8, heroBlend) + warpWeight * 0.8;

    if (useProjectedDock && dockTarget) {
      const dockCelX = (dockTarget.cx + dockTarget.wNorm * 0.72) * halfWidth;
      const dockCelY =
        (dockTarget.cy + dockTarget.hNorm * 0.34) * halfHeight +
        targetPalette.celestialYOffset * 0.38 * dockTarget.hNorm;
      targetCelX = lerpNum(targetCelX, dockCelX, dockProgress);
      targetCelY = lerpNum(targetCelY, dockCelY, dockProgress);
    }

    celestialGroup.position.set(
      lerpNum(celestialGroup.position.x, targetCelX, lerpCam),
      lerpNum(celestialGroup.position.y, targetCelY, lerpCam),
      lerpNum(celestialGroup.position.z, targetCelZ, lerpCam),
    );
    sunCoreMesh.rotation.y = elapsed * 0.16 * spinBoost;
    sunRing1.rotation.z = elapsed * 0.24 * spinBoost;
    moonCoreMesh.rotation.y = elapsed * 0.14 * spinBoost;
    moonRing.rotation.z = elapsed * 0.2 * spinBoost;

    // 3D Jakarta City positioning (Login panorama <-> Hero right-side skyline)
    const loginCityScale = Math.min(1.24, Math.max(0.76, (halfWidth * 2) / 11.2));
    const heroCityScale = Math.min(0.62, Math.max(0.4, (halfHeight * 2) / 4.2));
    let targetCityX = lerpNum(0.3, halfWidth * 0.44, heroBlend);
    let targetCityY = lerpNum(-halfHeight * 0.94, -halfHeight * 0.98, heroBlend);
    const targetCityZ = lerpNum(-0.6, -1.2, heroBlend) + warpWeight * 1.4;
    let targetCityScale = lerpNum(loginCityScale, heroCityScale, heroBlend);

    if (useProjectedDock && dockTarget) {
      const dockCityX = (dockTarget.cx + dockTarget.wNorm * 0.44) * halfWidth;
      const dockCityY = (dockTarget.cy - dockTarget.hNorm * 0.98) * halfHeight;
      targetCityX = lerpNum(targetCityX, dockCityX, dockProgress);
      targetCityY = lerpNum(targetCityY, dockCityY, dockProgress);
      targetCityScale = lerpNum(targetCityScale, heroCityScale * dockTarget.hNorm, dockProgress);
    }

    cityGroup.position.set(
      lerpNum(cityGroup.position.x, targetCityX, lerpCam),
      lerpNum(cityGroup.position.y, targetCityY, lerpCam),
      lerpNum(cityGroup.position.z, targetCityZ, lerpCam),
    );
    cityGroup.scale.setScalar(lerpNum(cityGroup.scale.x, targetCityScale, lerpCam));

    // MRT nonstop opposing glides
    mrtPhase1 += dt * 1.9 * motionScale;
    if (mrtPhase1 > 7.8) mrtPhase1 = -7.8;
    mrtTrain1.position.x = mrtPhase1;

    mrtPhase2 -= dt * 1.45 * motionScale;
    if (mrtPhase2 < -7.8) mrtPhase2 = 7.8;
    mrtTrain2.position.x = mrtPhase2;

    // Continuous drifting clouds (monotonic wrap-around)
    const cloudSpan = Math.max(halfWidth * 1.35, 6.2);
    for (const cl of clouds) {
      cl.xNorm += dt * cl.speed * cl.dir * motionScale;
      if (cl.xNorm > 1.25) cl.xNorm = -1.25;
      if (cl.xNorm < -1.25) cl.xNorm = 1.25;

      const sFactor = lerpNum(1, 0.56, heroBlend);
      let cx = cl.xNorm * cloudSpan;
      let cy = cl.yRel * halfHeight;
      if (useProjectedDock && dockTarget) {
        cx = lerpNum(cx, (dockTarget.cx + cl.xNorm * dockTarget.wNorm) * halfWidth, dockProgress);
        cy = lerpNum(cy, (dockTarget.cy + cl.yRel * dockTarget.hNorm) * halfHeight, dockProgress);
      }
      cl.group.position.set(cx, cy, cl.z);
      cl.group.scale.setScalar(cl.scale * sFactor);
    }

    // Continuous cruising airplanes (monotonic wrap-around)
    const planeSpan = Math.max(halfWidth * 1.45, 7.0);
    const strobeVal = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
    navWhiteMat.opacity = (targetPalette.isLitPhase ? 0.95 : 0.4) * (0.3 + 0.7 * strobeVal);
    navRedMat.opacity = targetPalette.isLitPhase ? 0.95 : 0.3;
    navGreenMat.opacity = targetPalette.isLitPhase ? 0.95 : 0.3;

    for (const pl of planes) {
      pl.xNorm += dt * pl.speed * pl.dir * motionScale;
      if (pl.xNorm > 1.28) pl.xNorm = -1.28;
      if (pl.xNorm < -1.28) pl.xNorm = 1.28;

      const sFactor = lerpNum(1, 0.6, heroBlend);
      const px = pl.xNorm * planeSpan;
      const py = pl.yRel * halfHeight + Math.sin(elapsed * 0.7 + pl.strobeOffset) * pl.climbAmp;
      pl.group.position.set(px, py, pl.z);
      pl.group.rotation.z = pl.dir * 0.045;
      pl.group.scale.setScalar(pl.scale * sFactor);
    }

    // Starfield positions & Z-rush
    starRushPhase = (starRushPhase + dt * starRushSpeed + 10) % 1;
    const starHeroBias = heroBlend * 0.2;
    for (let i = 0; i < starCount; i++) {
      const zNorm = (starBaseZNorm[i] + starRushPhase) % 1;
      let sx = (starBaseX[i] + starHeroBias) * halfWidth * 1.06;
      let sy = starBaseY[i] * halfHeight * 1.06;
      if (useProjectedDock && dockTarget) {
        sx = lerpNum(sx, (dockTarget.cx + (starBaseX[i] + 0.2) * dockTarget.wNorm * 1.06) * halfWidth, dockProgress);
        sy = lerpNum(sy, (dockTarget.cy + starBaseY[i] * dockTarget.hNorm * 1.06) * halfHeight, dockProgress);
      }
      starPositions[i * 3] = sx;
      starPositions[i * 3 + 1] = sy;
      starPositions[i * 3 + 2] = -3.8 + zNorm * 5.2;
    }
    starPosAttr.needsUpdate = true;
    starPoints.rotation.z = elapsed * 0.014;

    // Hyperspace Light-Speed Streaks update
    if (streakOpacity > 0.01) {
      streakLines.visible = true;
      streakMat.opacity = streakOpacity;
      for (let i = 0; i < streakCount; i++) {
        let z = streakZ[i] + dt * streakSpeed;
        if (z > 6) z = -26 + ((z - 6) % 32);
        if (z < -26) z = 6 - ((-26 - z) % 32);
        streakZ[i] = z;

        const base = i * 6;
        streakPositions[base] = streakX[i];
        streakPositions[base + 1] = streakY[i];
        streakPositions[base + 2] = z;
        streakPositions[base + 3] = streakX[i];
        streakPositions[base + 4] = streakY[i];
        streakPositions[base + 5] = z - streakLen;
      }
      streakPosAttr.needsUpdate = true;
    } else {
      streakLines.visible = false;
      streakMat.opacity = 0;
    }

    // Hexagonal Portal Tunnel Rings update
    if (ringOpacity > 0.01) {
      portalRingsGroup.visible = true;
      portalRingMatA.opacity = ringOpacity;
      portalRingMatB.opacity = ringOpacity * 0.85;
      const expandFactor = currentMode === 'dock' ? 1 + dockProgress * 1.4 : 1;
      for (const ring of portalRings) {
        let z = ring.z + dt * ringSpeed;
        if (z > 5.5) z = -20 + ((z - 5.5) % 25.5);
        if (z < -20) z = 5.5 - ((-20 - z) % 25.5);
        ring.z = z;
        ring.mesh.position.z = z;
        ring.mesh.rotation.z += dt * 0.9 * ring.spinDir;
        ring.mesh.scale.setScalar((1 + Math.max(0, (z + 6) * 0.05)) * expandFactor);
      }
    } else {
      portalRingsGroup.visible = false;
      portalRingMatA.opacity = 0;
      portalRingMatB.opacity = 0;
    }

    // Smooth pointer parallax
    const pointerLerp = Math.min(rawDt * 4, 1);
    currentPointer.x += (targetPointer.x - currentPointer.x) * pointerLerp;
    currentPointer.y += (targetPointer.y - currentPointer.y) * pointerLerp;

    const parallaxAmp = lerpNum(0.32, 0.16, heroBlend) * (1 - warpWeight * 0.55);
    camera.position.set(
      currentPointer.x * parallaxAmp,
      currentPointer.y * parallaxAmp * 0.5,
      curCamZ,
    );
    camera.lookAt(0, 0, 0);
    camera.rotation.z += curRoll;

    rootGroup.rotation.y = currentPointer.x * 0.04 * (1 - warpWeight * 0.45);
    rootGroup.rotation.x = -currentPointer.y * 0.025 * (1 - warpWeight * 0.45);

    renderer.render(scene, camera);
  }

  function stopLoop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function shouldAnimate(): boolean {
    const activeViewport =
      currentMode === 'warp' || currentMode === 'dock' || currentMode === 'logout-warp'
        ? true
        : isInViewport;
    const isTransitioning =
      currentMode === 'warp' || currentMode === 'dock' || currentMode === 'logout-warp';
    return (
      !disposed &&
      Boolean(attachedHost) &&
      isTabVisible &&
      activeViewport &&
      (!paused || isTransitioning)
    );
  }

  function tick(now: number): void {
    if (!shouldAnimate()) {
      rafId = null;
      return;
    }
    renderFrame(now);
    rafId = requestAnimationFrame(tick);
  }

  function startLoop(): void {
    if (rafId !== null || !shouldAnimate()) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  const handleVisibilityChange = () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) startLoop();
    else stopLoop();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  function setMode(mode: SceneMode): void {
    currentMode = mode;
    if (mode === 'warp') {
      dockProgress = 0;
    }
    if (mode === 'dock' && resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    startLoop();
  }

  function setPaused(nextPaused: boolean): void {
    paused = nextPaused;
    if (paused && currentMode !== 'warp' && currentMode !== 'dock' && currentMode !== 'logout-warp') {
      stopLoop();
      if (attachedHost) renderFrame(performance.now(), true);
    } else {
      startLoop();
    }
  }

  function attachTo(host: HTMLElement | null, mode: SceneMode): void {
    if (disposed) return;

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }

    if (!host) {
      attachedHost = null;
      canvas.parentElement?.removeChild(canvas);
      stopLoop();
      return;
    }

    currentMode = mode;
    if (mode === 'warp') {
      dockProgress = 0;
    }
    attachedHost = host;
    isInViewport = true;

    if (canvas.parentElement !== host) {
      host.appendChild(canvas);
    }

    if (mode !== 'dock') {
      resizeObserver = new ResizeObserver((entries) => {
        if (currentMode === 'dock') return;
        for (const entry of entries) {
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            resize(entry.contentRect.width, entry.contentRect.height);
          }
        }
      });
      resizeObserver.observe(host);
    }

    resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    lastTime = performance.now();
    renderFrame(lastTime, true);
    startLoop();
  }

  function setPhase(phase: TimePhase): void {
    currentPhase = phase;
    if (paused && attachedHost) {
      renderFrame(performance.now(), true);
    }
  }

  function setDockProgress(progress: number): void {
    dockProgress = Math.max(0, Math.min(1, progress));
  }

  function setDockTarget(target: DockTargetNorm | null): void {
    dockTarget = target;
  }

  function triggerArrivalPulse(): void {
    if (isReducedMotion || paused) return;
    pulseAge = 0;
  }

  function setVisibleInViewport(visible: boolean): void {
    isInViewport = visible;
    if (visible) startLoop();
    else stopLoop();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    stopLoop();
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    window.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    canvas.parentElement?.removeChild(canvas);
    starTexture?.dispose();
    flameGlowTexture?.dispose();
    windowGridTexture?.dispose();
    disposeObject3D(scene);
    renderer.dispose();
  }

  return {
    canvas,
    attachTo,
    setMode,
    setPhase,
    setPaused,
    setDockProgress,
    setDockTarget,
    triggerArrivalPulse,
    resize,
    setVisibleInViewport,
    dispose,
  };
}
