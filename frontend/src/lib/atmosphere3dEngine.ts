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
  setDockProgress: (progress: number) => void;
  setDockTarget: (target: DockTargetNorm | null) => void;
  triggerArrivalPulse: () => void;
  resize: (width: number, height: number) => void;
  setVisibleInViewport: (visible: boolean) => void;
  dispose: () => void;
}

interface PhasePalette {
  isNightLike: boolean;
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
  crystalA: string;
  crystalB: string;
  crystalC: string;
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
    keyLightColor: '#a5b4fc',
    rimLightColor: '#fbbf24',
    ambientColor: '#818cf8',
    keyIntensity: 1.55,
    rimIntensity: 1.3,
    ambientIntensity: 0.75,
    sunCore: '#f59e0b',
    sunEmissive: '#fbbf24',
    sunRing: '#fde68a',
    moonCore: '#e0e7ff',
    moonEmissive: '#6366f1',
    moonRing: '#fbbf24',
    crystalA: '#6366f1',
    crystalB: '#2dd4bf',
    crystalC: '#f59e0b',
    wireColor: '#818cf8',
    cloudColor: '#c7d2fe',
    cloudOpacity: 0.36,
    starColor: '#fde68a',
    starOpacity: 0.68,
    celestialYOffset: -0.18,
  },
  pagi: {
    isNightLike: false,
    keyLightColor: '#fef3c7',
    rimLightColor: '#14b8a6',
    ambientColor: '#e0f2fe',
    keyIntensity: 1.75,
    rimIntensity: 1.15,
    ambientIntensity: 0.92,
    sunCore: '#fbbf24',
    sunEmissive: '#f59e0b',
    sunRing: '#0f766e',
    moonCore: '#e2e8f0',
    moonEmissive: '#64748b',
    moonRing: '#94a3b8',
    crystalA: '#0f766e',
    crystalB: '#f59e0b',
    crystalC: '#1b365d',
    wireColor: '#0f766e',
    cloudColor: '#ffffff',
    cloudOpacity: 0.56,
    starColor: '#fcd34d',
    starOpacity: 0.14,
    celestialYOffset: 0.12,
  },
  siang: {
    isNightLike: false,
    keyLightColor: '#ffffff',
    rimLightColor: '#38bdf8',
    ambientColor: '#e0f2fe',
    keyIntensity: 1.9,
    rimIntensity: 1.25,
    ambientIntensity: 0.98,
    sunCore: '#facc15',
    sunEmissive: '#eab308',
    sunRing: '#0284c7',
    moonCore: '#e2e8f0',
    moonEmissive: '#64748b',
    moonRing: '#94a3b8',
    crystalA: '#0284c7',
    crystalB: '#0f766e',
    crystalC: '#eab308',
    wireColor: '#0284c7',
    cloudColor: '#ffffff',
    cloudOpacity: 0.62,
    starColor: '#bae6fd',
    starOpacity: 0.12,
    celestialYOffset: 0.28,
  },
  sore: {
    isNightLike: false,
    keyLightColor: '#fdba74',
    rimLightColor: '#f43f5e',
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
    crystalA: '#ea580c',
    crystalB: '#fbbf24',
    crystalC: '#7c3aed',
    wireColor: '#ea580c',
    cloudColor: '#fed7aa',
    cloudOpacity: 0.52,
    starColor: '#fde68a',
    starOpacity: 0.34,
    celestialYOffset: -0.22,
  },
  malam: {
    isNightLike: true,
    keyLightColor: '#93c5fd',
    rimLightColor: '#2dd4bf',
    ambientColor: '#334155',
    keyIntensity: 1.65,
    rimIntensity: 1.45,
    ambientIntensity: 0.68,
    sunCore: '#f59e0b',
    sunEmissive: '#ea580c',
    sunRing: '#fbbf24',
    moonCore: '#fef3c7',
    moonEmissive: '#fbbf24',
    moonRing: '#38bdf8',
    crystalA: '#38bdf8',
    crystalB: '#2dd4bf',
    crystalC: '#fbbf24',
    wireColor: '#38bdf8',
    cloudColor: '#64748b',
    cloudOpacity: 0.32,
    starColor: '#fef08a',
    starOpacity: 0.88,
    celestialYOffset: 0.14,
  },
};

function createStarSpriteTexture(): THREE.CanvasTexture | null {
  const size = 32;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(offscreen);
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
  let dockProgress = 0;
  let dockTarget: DockTargetNorm | null = null;

  const initialPalette = PHASE_PALETTES[currentPhase];
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 70);
  camera.position.set(0, 0, 11.5);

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
  keyLight.position.set(6, 7, 8);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(
    initialPalette.rimLightColor,
    initialPalette.rimIntensity,
    30,
  );
  rimLight.position.set(-5, -3, 5);
  scene.add(rimLight);

  // Celestial group (Sun & Moon + arrival shimmer ring)
  const celestialGroup = new THREE.Group();
  rootGroup.add(celestialGroup);

  const sunGroup = new THREE.Group();
  const sunRadius = 0.98;
  const sunCoreMat = new THREE.MeshStandardMaterial({
    color: initialPalette.sunCore,
    emissive: initialPalette.sunEmissive,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.15,
    flatShading: true,
  });
  const sunCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(sunRadius, 1), sunCoreMat);
  sunGroup.add(sunCoreMesh);

  const sunWireMat = new THREE.MeshBasicMaterial({
    color: initialPalette.sunRing,
    wireframe: true,
    transparent: true,
    opacity: 0.24,
  });
  const sunWireMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(sunRadius * 1.24, 1),
    sunWireMat,
  );
  sunGroup.add(sunWireMesh);

  const sunRingMat = new THREE.MeshStandardMaterial({
    color: initialPalette.sunRing,
    roughness: 0.25,
    metalness: 0.55,
    transparent: true,
    opacity: 0.8,
  });
  const sunRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(sunRadius * 1.48, sunRadius * 0.045, 10, 48),
    sunRingMat,
  );
  sunRing1.rotation.set(Math.PI * 0.36, Math.PI * 0.14, 0);
  sunGroup.add(sunRing1);

  const sunRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(sunRadius * 1.72, sunRadius * 0.032, 10, 48),
    sunRingMat,
  );
  sunRing2.rotation.set(-Math.PI * 0.28, -Math.PI * 0.2, 0.35);
  sunGroup.add(sunRing2);
  celestialGroup.add(sunGroup);

  const moonGroup = new THREE.Group();
  const moonRadius = 0.86;
  const moonCoreMat = new THREE.MeshStandardMaterial({
    color: initialPalette.moonCore,
    emissive: initialPalette.moonEmissive,
    emissiveIntensity: 0.4,
    roughness: 0.4,
    metalness: 0.2,
    flatShading: true,
  });
  const moonCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(moonRadius, 1), moonCoreMat);
  moonGroup.add(moonCoreMesh);

  const moonRingMat = new THREE.MeshStandardMaterial({
    color: initialPalette.moonRing,
    emissive: initialPalette.moonRing,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.6,
    transparent: true,
    opacity: 0.78,
  });
  const moonRing = new THREE.Mesh(
    new THREE.TorusGeometry(moonRadius * 1.5, moonRadius * 0.042, 10, 48),
    moonRingMat,
  );
  moonRing.rotation.set(Math.PI * 0.4, -Math.PI * 0.18, 0.2);
  moonGroup.add(moonRing);

  const satelliteMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(moonRadius * 0.26, 0),
    moonRingMat,
  );
  satelliteMesh.position.set(moonRadius * 1.5, 0, 0);
  moonGroup.add(satelliteMesh);
  celestialGroup.add(moonGroup);

  // Arrival shimmer ring pulse
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: initialPalette.crystalB,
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

  // Gen-Z geometric crystals with dual login & hero anchors
  const crystalGroup = new THREE.Group();
  rootGroup.add(crystalGroup);

  const crystalMatA = new THREE.MeshStandardMaterial({
    color: initialPalette.crystalA,
    roughness: 0.28,
    metalness: 0.35,
    flatShading: true,
  });
  const crystalMatB = new THREE.MeshStandardMaterial({
    color: initialPalette.crystalB,
    roughness: 0.28,
    metalness: 0.35,
    flatShading: true,
  });
  const crystalMatC = new THREE.MeshStandardMaterial({
    color: initialPalette.crystalC,
    roughness: 0.3,
    metalness: 0.32,
    flatShading: true,
  });
  const crystalWireMat = new THREE.LineBasicMaterial({
    color: initialPalette.wireColor,
    transparent: true,
    opacity: 0.45,
  });

  interface CrystalSpec {
    mesh: THREE.Group;
    loginRx: number;
    loginRy: number;
    loginZ: number;
    loginScale: number;
    warpRx: number;
    warpRy: number;
    warpZ: number;
    heroRx: number;
    heroRy: number;
    heroZ: number;
    heroScale: number;
    visibleInHero: boolean;
    curScale: number;
    floatAmp: number;
    floatSpeed: number;
    spinSpeed: number;
    phaseOffset: number;
  }

  const crystals: CrystalSpec[] = [];

  function addCrystal(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    baseScale: [number, number, number],
    opts: {
      loginRx: number;
      loginRy: number;
      loginZ: number;
      loginScale: number;
      warpRx: number;
      warpRy: number;
      warpZ: number;
      heroRx: number;
      heroRy: number;
      heroZ: number;
      heroScale: number;
      visibleInHero: boolean;
      floatAmp: number;
      floatSpeed: number;
      spinSpeed: number;
      phaseOffset: number;
      withWire?: boolean;
    },
  ) {
    const holder = new THREE.Group();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(baseScale[0], baseScale[1], baseScale[2]);
    holder.add(mesh);

    if (opts.withWire) {
      const edges = new THREE.EdgesGeometry(geometry);
      const wire = new THREE.LineSegments(edges, crystalWireMat);
      wire.scale.set(baseScale[0] * 1.12, baseScale[1] * 1.12, baseScale[2] * 1.12);
      holder.add(wire);
    }

    crystalGroup.add(holder);
    crystals.push({
      mesh: holder,
      ...opts,
      curScale: opts.loginScale,
    });
  }

  addCrystal(new THREE.OctahedronGeometry(0.68, 0), crystalMatA, [0.72, 1.32, 0.72], {
    loginRx: -0.68,
    loginRy: 0.48,
    loginZ: -0.6,
    loginScale: 1,
    warpRx: -1.05,
    warpRy: 0.7,
    warpZ: 2.2,
    heroRx: 0.28,
    heroRy: -0.32,
    heroZ: 0.2,
    heroScale: 0.64,
    visibleInHero: true,
    floatAmp: 0.2,
    floatSpeed: 0.85,
    spinSpeed: 0.35,
    phaseOffset: 0.2,
    withWire: true,
  });

  addCrystal(
    new THREE.TorusKnotGeometry(0.42, 0.13, 56, 10, 2, 3),
    crystalMatB,
    [1, 1, 1],
    {
      loginRx: 0.66,
      loginRy: -0.46,
      loginZ: 0.35,
      loginScale: 1,
      warpRx: 1.02,
      warpRy: -0.45,
      warpZ: 2.6,
      heroRx: 0.44,
      heroRy: 0.42,
      heroZ: -0.5,
      heroScale: 0.68,
      visibleInHero: true,
      floatAmp: 0.18,
      floatSpeed: 0.72,
      spinSpeed: -0.28,
      phaseOffset: 1.7,
    },
  );

  addCrystal(new THREE.DodecahedronGeometry(0.55, 0), crystalMatC, [1, 1, 1], {
    loginRx: -0.58,
    loginRy: -0.56,
    loginZ: 0.1,
    loginScale: 1,
    warpRx: -0.95,
    warpRy: -0.68,
    warpZ: 2.3,
    heroRx: 0.14,
    heroRy: 0.45,
    heroZ: -0.85,
    heroScale: isMobile ? 0.001 : 0.6,
    visibleInHero: !isMobile,
    floatAmp: 0.16,
    floatSpeed: 0.92,
    spinSpeed: 0.3,
    phaseOffset: 3.1,
    withWire: true,
  });

  if (!isMobile) {
    addCrystal(new THREE.OctahedronGeometry(0.48, 0), crystalMatB, [0.82, 1.28, 0.82], {
      loginRx: 0.42,
      loginRy: 0.62,
      loginZ: -1.4,
      loginScale: 1,
      warpRx: 0.82,
      warpRy: 0.86,
      warpZ: 1.4,
      heroRx: 0.88,
      heroRy: 0.55,
      heroZ: -1.4,
      heroScale: 0.001,
      visibleInHero: false,
      floatAmp: 0.18,
      floatSpeed: 1.05,
      spinSpeed: -0.4,
      phaseOffset: 2.4,
    });

    addCrystal(new THREE.IcosahedronGeometry(0.44, 0), crystalMatA, [1, 1, 1], {
      loginRx: -0.8,
      loginRy: -0.08,
      loginZ: -1.1,
      loginScale: 1,
      warpRx: -1.16,
      warpRy: 0.1,
      warpZ: 1.5,
      heroRx: -0.95,
      heroRy: -0.3,
      heroZ: -1.2,
      heroScale: 0.001,
      visibleInHero: false,
      floatAmp: 0.18,
      floatSpeed: 0.78,
      spinSpeed: 0.26,
      phaseOffset: 4.2,
    });
  }

  // Low-poly clouds
  const cloudGroup = new THREE.Group();
  rootGroup.add(cloudGroup);

  const cloudMat = new THREE.MeshStandardMaterial({
    color: initialPalette.cloudColor,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
    transparent: true,
    opacity: initialPalette.cloudOpacity,
  });

  interface CloudSpec {
    group: THREE.Group;
    loginRx: number;
    loginRy: number;
    heroRx: number;
    heroRy: number;
    z: number;
    loginScale: number;
    heroScale: number;
    visibleInHero: boolean;
    curScale: number;
    speed: number;
    phaseOffset: number;
  }

  const clouds: CloudSpec[] = [];

  function addCloudCluster(opts: {
    puffScale: number;
    loginRx: number;
    loginRy: number;
    heroRx: number;
    heroRy: number;
    z: number;
    loginScale: number;
    heroScale: number;
    visibleInHero: boolean;
    speed: number;
    phaseOffset: number;
  }) {
    const cluster = new THREE.Group();
    const puffs: Array<[number, number, number, number, number]> = [
      [-0.52, -0.05, 0, 0.44, 0.85],
      [-0.12, 0.16, 0.08, 0.56, 0.92],
      [0.34, 0.04, -0.04, 0.48, 0.88],
      [0.68, -0.1, 0.02, 0.34, 0.78],
    ];
    for (const [px, py, pz, r, sy] of puffs) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudMat);
      puff.position.set(px * opts.puffScale, py * opts.puffScale, pz * opts.puffScale);
      puff.scale.set(opts.puffScale * 1.15, opts.puffScale * sy, opts.puffScale * 0.75);
      cluster.add(puff);
    }
    cluster.position.set(0, 0, opts.z);
    cloudGroup.add(cluster);
    clouds.push({
      group: cluster,
      ...opts,
      curScale: opts.loginScale,
    });
  }

  addCloudCluster({
    puffScale: 0.84,
    loginRx: -0.45,
    loginRy: 0.58,
    heroRx: 0.36,
    heroRy: -0.46,
    z: -1.6,
    loginScale: 1,
    heroScale: 0.74,
    visibleInHero: true,
    speed: 0.22,
    phaseOffset: 0.4,
  });

  addCloudCluster({
    puffScale: 0.74,
    loginRx: 0.28,
    loginRy: -0.62,
    heroRx: 0.08,
    heroRy: 0.52,
    z: -1.9,
    loginScale: 1,
    heroScale: isMobile ? 0.001 : 0.72,
    visibleInHero: !isMobile,
    speed: 0.17,
    phaseOffset: 2.3,
  });

  if (!isMobile) {
    addCloudCluster({
      puffScale: 0.68,
      loginRx: 0.72,
      loginRy: 0.12,
      heroRx: 0.85,
      heroRy: 0.15,
      z: -2.3,
      loginScale: 1,
      heroScale: 0.001,
      visibleInHero: false,
      speed: 0.19,
      phaseOffset: 4.1,
    });
  }

  // Starfield & atmospheric motes (THREE.Points)
  const starCount = isMobile ? 75 : 160;
  const starPositions = new Float32Array(starCount * 3);
  const starBaseX = new Float32Array(starCount);
  const starBaseY = new Float32Array(starCount);
  const starBaseZNorm = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    starBaseX[i] = (Math.random() - 0.5) * 2.15;
    starBaseY[i] = (Math.random() - 0.5) * 2.0;
    starBaseZNorm[i] = Math.random();
  }

  const starGeo = new THREE.BufferGeometry();
  const starPosAttr = new THREE.BufferAttribute(starPositions, 3);
  starGeo.setAttribute('position', starPosAttr);

  const starTexture = createStarSpriteTexture();
  const starMat = new THREE.PointsMaterial({
    color: initialPalette.starColor,
    map: starTexture,
    size: 0.19,
    transparent: true,
    opacity: initialPalette.starOpacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  rootGroup.add(starPoints);

  // Hyperspace Light-Speed Starlight Streaks (THREE.LineSegments)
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

  // Hexagonal 3D Portal Tunnel Rings
  const portalRingsGroup = new THREE.Group();
  portalRingsGroup.visible = false;
  rootGroup.add(portalRingsGroup);

  const portalRingMatA = new THREE.MeshBasicMaterial({
    color: initialPalette.crystalB,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const portalRingMatB = new THREE.MeshBasicMaterial({
    color: initialPalette.wireColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  interface PortalRingSpec {
    mesh: THREE.Mesh;
    z: number;
    spinDir: number;
    baseScale: number;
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
    portalRings.push({
      mesh,
      z,
      spinDir: i % 2 === 0 ? 1 : -1,
      baseScale: 1,
    });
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

  let curCamZ = 11.5;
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
  }

  const targetPointer = { x: 0, y: 0 };
  const currentPointer = { x: 0, y: 0 };

  const handlePointerMove = (e: PointerEvent) => {
    if (isReducedMotion) return;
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

  function renderFrame(now: number): void {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const motionScale = isReducedMotion ? 0.15 : 1;
    elapsed += dt * motionScale;

    const lerpCam =
      currentMode === 'warp' || currentMode === 'logout-warp'
        ? Math.min(dt * 7.2, 1)
        : currentMode === 'charge'
          ? Math.min(dt * 6.5, 1)
          : currentMode === 'dock'
            ? Math.min(dt * 14, 1)
            : Math.min(dt * 5.2, 1);

    // Camera framing & effect targets per mode
    let targetCamZ = 11.5;
    let targetFov = 42;
    let targetRoll = 0;
    let heroBlend = 0;
    let warpWeight = 0;
    let spinBoost = 1;
    let targetCelestialScale = 1;
    let targetStarRushSpeed = 0;
    let targetStarSize = 0.2;
    let targetStreakLen = 0.2;
    let targetStreakSpeed = 0;
    let targetStreakOpacity = 0;
    let targetRingOpacity = 0;
    let targetRingSpeed = 0;

    if (currentMode === 'login') {
      targetCamZ = 11.5;
      targetFov = 42;
      targetRoll = 0;
      heroBlend = 0;
      warpWeight = 0;
      spinBoost = 1;
      targetCelestialScale = 1;
      targetStarRushSpeed = 0;
      targetStarSize = 0.2;
      targetStreakOpacity = 0;
      targetRingOpacity = 0;
    } else if (currentMode === 'charge') {
      targetCamZ = 12.3;
      targetFov = 39.5;
      targetRoll = -0.02;
      heroBlend = 0;
      warpWeight = 0.18;
      spinBoost = 2.1;
      targetCelestialScale = 1.05;
      targetStarRushSpeed = 0.28;
      targetStarSize = 0.22;
      targetStreakLen = 0.65;
      targetStreakSpeed = 7;
      targetStreakOpacity = 0.38;
      targetRingOpacity = 0.28;
      targetRingSpeed = 6;
    } else if (currentMode === 'warp') {
      targetCamZ = 4.6;
      targetFov = 64;
      targetRoll = 0.06;
      heroBlend = 0.45;
      warpWeight = 1;
      spinBoost = 3.8;
      targetCelestialScale = 0.88;
      targetStarRushSpeed = 1.75;
      targetStarSize = 0.28;
      targetStreakLen = 3.6;
      targetStreakSpeed = 34;
      targetStreakOpacity = 0.94;
      targetRingOpacity = 0.72;
      targetRingSpeed = 26;
    } else if (currentMode === 'dock') {
      targetCamZ = lerpNum(4.6, 6.4, dockProgress);
      targetFov = lerpNum(64, 36, dockProgress);
      targetRoll = lerpNum(0.06, 0, dockProgress);
      heroBlend = lerpNum(0.45, 1, dockProgress);
      warpWeight = 1 - dockProgress;
      spinBoost = lerpNum(3.8, 1, dockProgress);
      targetCelestialScale = dockTarget
        ? 0.72 * dockTarget.hNorm
        : lerpNum(0.88, 0.72, dockProgress);
      targetStarRushSpeed = lerpNum(1.75, 0, dockProgress);
      targetStarSize = lerpNum(0.28, 0.16, dockProgress);
      targetStreakLen = lerpNum(3.6, 0.2, dockProgress);
      targetStreakSpeed = lerpNum(34, 1, dockProgress);
      targetStreakOpacity = 0.94 * (1 - dockProgress);
      targetRingOpacity = 0.72 * (1 - dockProgress);
      targetRingSpeed = lerpNum(26, 4, dockProgress);
    } else if (currentMode === 'logout-warp') {
      targetCamZ = 12.6;
      targetFov = 52;
      targetRoll = -0.045;
      heroBlend = 0.1;
      warpWeight = 0.75;
      spinBoost = 2.8;
      targetCelestialScale = 0.94;
      targetStarRushSpeed = -1.25;
      targetStarSize = 0.24;
      targetStreakLen = 2.6;
      targetStreakSpeed = -24;
      targetStreakOpacity = 0.78;
      targetRingOpacity = 0.56;
      targetRingSpeed = -22;
    } else {
      targetCamZ = 6.4;
      targetFov = 36;
      targetRoll = 0;
      heroBlend = 1;
      warpWeight = 0;
      spinBoost = 1;
      targetCelestialScale = 0.72;
      targetStarRushSpeed = 0;
      targetStarSize = 0.16;
      targetStreakOpacity = 0;
      targetRingOpacity = 0;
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
    const colorLerp = Math.min(dt * 3.8, 1);

    targetColor.set(targetPalette.keyLightColor);
    keyLight.color.lerp(targetColor, colorLerp);
    targetColor.set(targetPalette.rimLightColor);
    rimLight.color.lerp(targetColor, colorLerp);
    targetColor.set(targetPalette.ambientColor);
    ambientLight.color.lerp(targetColor, colorLerp);

    keyLight.intensity += (targetPalette.keyIntensity - keyLight.intensity) * colorLerp;
    rimLight.intensity += (targetPalette.rimIntensity - rimLight.intensity) * colorLerp;
    ambientLight.intensity +=
      (targetPalette.ambientIntensity - ambientLight.intensity) * colorLerp;

    sunCoreMat.color.lerp(targetColor.set(targetPalette.sunCore), colorLerp);
    sunCoreMat.emissive.lerp(targetColor.set(targetPalette.sunEmissive), colorLerp);
    sunWireMat.color.lerp(targetColor.set(targetPalette.sunRing), colorLerp);
    sunRingMat.color.lerp(targetColor.set(targetPalette.sunRing), colorLerp);

    moonCoreMat.color.lerp(targetColor.set(targetPalette.moonCore), colorLerp);
    moonCoreMat.emissive.lerp(targetColor.set(targetPalette.moonEmissive), colorLerp);
    moonRingMat.color.lerp(targetColor.set(targetPalette.moonRing), colorLerp);
    moonRingMat.emissive.lerp(targetColor.set(targetPalette.moonRing), colorLerp);

    crystalMatA.color.lerp(targetColor.set(targetPalette.crystalA), colorLerp);
    crystalMatB.color.lerp(targetColor.set(targetPalette.crystalB), colorLerp);
    crystalMatC.color.lerp(targetColor.set(targetPalette.crystalC), colorLerp);
    crystalWireMat.color.lerp(targetColor.set(targetPalette.wireColor), colorLerp);

    cloudMat.color.lerp(targetColor.set(targetPalette.cloudColor), colorLerp);
    cloudMat.opacity += (targetPalette.cloudOpacity - cloudMat.opacity) * colorLerp;

    starMat.color.lerp(targetColor.set(targetPalette.starColor), colorLerp);
    const twinkle = 0.9 + Math.sin(elapsed * 1.4) * 0.1;
    const baseStarOpacity = Math.max(targetPalette.starOpacity * twinkle, warpWeight * 0.72);
    starMat.opacity += (baseStarOpacity - starMat.opacity) * colorLerp;

    streakMat.color.lerp(targetColor.set(targetPalette.starColor), colorLerp);
    portalRingMatA.color.lerp(targetColor.set(targetPalette.crystalB), colorLerp);
    portalRingMatB.color.lerp(targetColor.set(targetPalette.wireColor), colorLerp);
    pulseRingMat.color.lerp(targetColor.set(targetPalette.crystalB), colorLerp);

    // Crossfade Sun <-> Moon smoothly
    const sunTarget = targetPalette.isNightLike ? 0.001 : 1;
    const moonTarget = targetPalette.isNightLike ? 1 : 0.001;
    sunFactor = lerpNum(sunFactor, sunTarget, Math.min(dt * 4.5, 1));
    moonFactor = lerpNum(moonFactor, moonTarget, Math.min(dt * 4.5, 1));
    sunGroup.scale.setScalar(sunFactor * celestialStageScale);
    moonGroup.scale.setScalar(moonFactor * celestialStageScale);
    sunGroup.visible = sunFactor > 0.02;
    moonGroup.visible = moonFactor > 0.02;

    // Arrival shimmer pulse animation
    if (pulseAge >= 0) {
      pulseAge += dt;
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

    // Celestial positioning (uses screen-projected dockTarget when docking!)
    const useProjectedDock = currentMode === 'dock' && dockTarget !== null;
    const loginCelX = Math.max(1.25, Math.min(halfWidth * 0.66, 4.8));
    const loginCelY = halfHeight * 0.48;
    const heroCelX = Math.max(1.5, halfWidth * 0.66);
    const heroCelY = halfHeight * 0.12;

    let targetCelX = lerpNum(loginCelX, heroCelX, heroBlend);
    let targetCelY =
      lerpNum(loginCelY, heroCelY, heroBlend) + targetPalette.celestialYOffset * 0.42;
    const targetCelZ = lerpNum(-1.4, -0.7, heroBlend) + warpWeight * 0.9;

    if (useProjectedDock && dockTarget) {
      const dockCelX = (dockTarget.cx + dockTarget.wNorm * 0.66) * halfWidth;
      const dockCelY =
        (dockTarget.cy + dockTarget.hNorm * 0.12) * halfHeight +
        targetPalette.celestialYOffset * 0.42 * dockTarget.hNorm;
      targetCelX = lerpNum(targetCelX, dockCelX, dockProgress);
      targetCelY = lerpNum(targetCelY, dockCelY, dockProgress);
    }

    celestialGroup.position.set(
      lerpNum(celestialGroup.position.x, targetCelX, lerpCam),
      lerpNum(celestialGroup.position.y, targetCelY, lerpCam),
      lerpNum(celestialGroup.position.z, targetCelZ, lerpCam),
    );

    sunCoreMesh.rotation.y = elapsed * 0.22 * spinBoost;
    sunWireMesh.rotation.y = -elapsed * 0.14 * spinBoost;
    sunRing1.rotation.z = elapsed * 0.36 * spinBoost;
    sunRing2.rotation.x = -Math.PI * 0.28 + Math.sin(elapsed * 0.4) * 0.12;
    sunRing2.rotation.z = -elapsed * 0.28;

    moonCoreMesh.rotation.y = elapsed * 0.18 * spinBoost;
    moonRing.rotation.z = elapsed * 0.3 * spinBoost;
    const satAngle = elapsed * 0.72 * spinBoost;
    satelliteMesh.position.set(
      Math.cos(satAngle) * moonRadius * 1.5,
      Math.sin(satAngle) * moonRadius * 0.38,
      Math.sin(satAngle) * moonRadius * 0.95,
    );
    satelliteMesh.rotation.y = elapsed * 0.9;

    // Crystals travel seamlessly between Login -> Charge -> Warp -> Dock -> Hero -> Logout
    const xExtentLogin = Math.min(halfWidth * 0.92, 6.4);
    const xExtentHero = halfWidth * 0.92;
    const xExtent = lerpNum(xExtentLogin, xExtentHero, heroBlend);
    const dockCrystalScaleFactor = dockTarget ? dockTarget.hNorm : 1;

    for (const c of crystals) {
      let rxTarget = lerpNum(c.loginRx, c.heroRx, heroBlend);
      let ryTarget = lerpNum(c.loginRy, c.heroRy, heroBlend);
      let zTarget = lerpNum(c.loginZ, c.heroZ, heroBlend);

      if (warpWeight > 0.01) {
        rxTarget = lerpNum(rxTarget, c.warpRx, warpWeight);
        ryTarget = lerpNum(ryTarget, c.warpRy, warpWeight);
        zTarget = lerpNum(zTarget, c.warpZ, warpWeight);
      }

      let xTarget = rxTarget * xExtent;
      let yTarget =
        ryTarget * halfHeight * 0.82 +
        Math.sin(elapsed * c.floatSpeed + c.phaseOffset) * c.floatAmp;
      let scaleTarget = lerpNum(c.loginScale, c.heroScale, heroBlend);

      if (useProjectedDock && dockTarget) {
        const dockX = (dockTarget.cx + c.heroRx * dockTarget.wNorm * 0.92) * halfWidth;
        const dockY =
          (dockTarget.cy +
            c.heroRy * dockTarget.hNorm * 0.82) *
            halfHeight +
          Math.sin(elapsed * c.floatSpeed + c.phaseOffset) * c.floatAmp * dockTarget.hNorm;
        xTarget = lerpNum(xTarget, dockX, dockProgress);
        yTarget = lerpNum(yTarget, dockY, dockProgress);
        scaleTarget = lerpNum(scaleTarget, c.heroScale * dockCrystalScaleFactor, dockProgress);
      }

      c.curScale = lerpNum(c.curScale, scaleTarget, lerpCam);
      c.mesh.scale.setScalar(c.curScale);
      c.mesh.visible = c.curScale > 0.03;

      c.mesh.position.set(
        lerpNum(c.mesh.position.x, xTarget, lerpCam),
        lerpNum(c.mesh.position.y, yTarget, lerpCam),
        lerpNum(c.mesh.position.z, zTarget, lerpCam),
      );
      c.mesh.rotation.y = elapsed * c.spinSpeed * spinBoost + c.phaseOffset;
      c.mesh.rotation.x = Math.sin(elapsed * 0.55 + c.phaseOffset) * 0.26;
    }

    // Clouds transition cleanly
    const cloudXExtent = lerpNum(Math.min(halfWidth * 0.88, 6.2), halfWidth * 0.88, heroBlend);
    for (const cl of clouds) {
      let targetCScale = lerpNum(cl.loginScale, cl.heroScale, heroBlend);
      const rx = lerpNum(cl.loginRx, cl.heroRx, heroBlend);
      const ry = lerpNum(cl.loginRy, cl.heroRy, heroBlend);
      const drift = Math.sin(elapsed * cl.speed + cl.phaseOffset) * (heroBlend > 0.5 ? 0.7 : 1.1);
      let cxTarget = rx * cloudXExtent + drift;
      let cyTarget = ry * halfHeight * 0.78;

      if (useProjectedDock && dockTarget) {
        cxTarget = lerpNum(
          cxTarget,
          (dockTarget.cx + cl.heroRx * dockTarget.wNorm * 0.88) * halfWidth +
            drift * dockTarget.hNorm,
          dockProgress,
        );
        cyTarget = lerpNum(
          cyTarget,
          (dockTarget.cy + cl.heroRy * dockTarget.hNorm * 0.78) * halfHeight,
          dockProgress,
        );
        targetCScale = lerpNum(
          targetCScale,
          cl.heroScale * dockCrystalScaleFactor,
          dockProgress,
        );
      }

      cl.curScale = lerpNum(cl.curScale, targetCScale, lerpCam);
      cl.group.scale.setScalar(cl.curScale);
      cl.group.visible = cl.curScale > 0.03;

      cl.group.position.x = lerpNum(cl.group.position.x, cxTarget, lerpCam);
      cl.group.position.y = lerpNum(cl.group.position.y, cyTarget, lerpCam);
    }

    // Starfield positions & Z-rush
    starRushPhase = (starRushPhase + dt * starRushSpeed + 10) % 1;
    const starHeroBias = heroBlend * 0.22;
    for (let i = 0; i < starCount; i++) {
      const zNorm = (starBaseZNorm[i] + starRushPhase) % 1;
      let sx = (starBaseX[i] + starHeroBias) * halfWidth * 1.06;
      let sy = starBaseY[i] * halfHeight * 1.06;
      if (useProjectedDock && dockTarget) {
        const dSx =
          (dockTarget.cx + (starBaseX[i] + 0.22) * dockTarget.wNorm * 1.06) * halfWidth;
        const dSy = (dockTarget.cy + starBaseY[i] * dockTarget.hNorm * 1.06) * halfHeight;
        sx = lerpNum(sx, dSx, dockProgress);
        sy = lerpNum(sy, dSy, dockProgress);
      }
      const sz = -3.8 + zNorm * 5.2;
      starPositions[i * 3] = sx;
      starPositions[i * 3 + 1] = sy;
      starPositions[i * 3 + 2] = sz;
    }
    starPosAttr.needsUpdate = true;
    starPoints.rotation.z = elapsed * 0.018;

    // Hyperspace Light-Speed Streaks update
    if (streakOpacity > 0.01) {
      streakLines.visible = true;
      streakMat.opacity = streakOpacity;
      for (let i = 0; i < streakCount; i++) {
        let z = streakZ[i] + dt * streakSpeed * motionScale;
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
        let z = ring.z + dt * ringSpeed * motionScale;
        if (z > 5.5) z = -20 + ((z - 5.5) % 25.5);
        if (z < -20) z = 5.5 - ((-20 - z) % 25.5);
        ring.z = z;
        ring.mesh.position.z = z;
        ring.mesh.rotation.z += dt * 0.9 * ring.spinDir * motionScale;
        const depthScale = (1 + Math.max(0, (z + 6) * 0.05)) * expandFactor;
        ring.mesh.scale.setScalar(depthScale);
      }
    } else {
      portalRingsGroup.visible = false;
      portalRingMatA.opacity = 0;
      portalRingMatB.opacity = 0;
    }

    // Smooth pointer parallax
    const pointerLerp = Math.min(dt * 4, 1);
    currentPointer.x += (targetPointer.x - currentPointer.x) * pointerLerp;
    currentPointer.y += (targetPointer.y - currentPointer.y) * pointerLerp;

    const parallaxAmp = lerpNum(0.4, 0.22, heroBlend) * (1 - warpWeight * 0.55);
    camera.position.set(
      currentPointer.x * parallaxAmp,
      currentPointer.y * parallaxAmp * 0.6,
      curCamZ,
    );
    camera.lookAt(0, 0, 0);
    camera.rotation.z += curRoll;

    rootGroup.rotation.y = currentPointer.x * 0.055 * (1 - warpWeight * 0.45);
    rootGroup.rotation.x = -currentPointer.y * 0.038 * (1 - warpWeight * 0.45);

    renderer.render(scene, camera);
  }

  function stopLoop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tick(now: number): void {
    const activeViewport =
      currentMode === 'warp' || currentMode === 'dock' || currentMode === 'logout-warp'
        ? true
        : isInViewport;
    if (disposed || !attachedHost || !isTabVisible || !activeViewport) {
      rafId = null;
      return;
    }
    renderFrame(now);
    rafId = requestAnimationFrame(tick);
  }

  function startLoop(): void {
    const activeViewport =
      currentMode === 'warp' || currentMode === 'dock' || currentMode === 'logout-warp'
        ? true
        : isInViewport;
    if (disposed || rafId !== null || !attachedHost || !isTabVisible || !activeViewport) {
      return;
    }
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  const handleVisibilityChange = () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) {
      startLoop();
    } else {
      stopLoop();
    }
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
    renderFrame(lastTime);
    startLoop();
  }

  function setPhase(phase: TimePhase): void {
    currentPhase = phase;
  }

  function setDockProgress(progress: number): void {
    dockProgress = Math.max(0, Math.min(1, progress));
  }

  function setDockTarget(target: DockTargetNorm | null): void {
    dockTarget = target;
  }

  function triggerArrivalPulse(): void {
    if (isReducedMotion) return;
    pulseAge = 0;
  }

  function setVisibleInViewport(visible: boolean): void {
    isInViewport = visible;
    if (visible) {
      startLoop();
    } else {
      stopLoop();
    }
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
    disposeObject3D(scene);
    renderer.dispose();
  }

  return {
    canvas,
    attachTo,
    setMode,
    setPhase,
    setDockProgress,
    setDockTarget,
    triggerArrivalPulse,
    resize,
    setVisibleInViewport,
    dispose,
  };
}
