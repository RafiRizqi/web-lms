import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { TimePhase } from '../context/TimeAtmosphereContext';

interface LoginBrand3DCanvasProps {
  phase: TimePhase;
  charging: boolean;
  onReady?: () => void;
  onFallback?: () => void;
}

interface BrandPalette {
  rFront: string;
  rSide: string;
  rEmissive: string;
  ringA: string;
  ringB: string;
  prism: string;
  spark: string;
  keyLight: string;
  rimLight: string;
  ambientLight: string;
}

const BRAND_PALETTES: Record<TimePhase, BrandPalette> = {
  subuh: {
    rFront: '#312e81',
    rSide: '#6366f1',
    rEmissive: '#4338ca',
    ringA: '#818cf8',
    ringB: '#2dd4bf',
    prism: '#fbbf24',
    spark: '#fde68a',
    keyLight: '#e0e7ff',
    rimLight: '#2dd4bf',
    ambientLight: '#a5b4fc',
  },
  pagi: {
    rFront: '#1b365d',
    rSide: '#0f766e',
    rEmissive: '#0f766e',
    ringA: '#0f766e',
    ringB: '#f59e0b',
    prism: '#14b8a6',
    spark: '#f59e0b',
    keyLight: '#fffbeb',
    rimLight: '#14b8a6',
    ambientLight: '#e0f2fe',
  },
  siang: {
    rFront: '#1b365d',
    rSide: '#0284c7',
    rEmissive: '#0369a1',
    ringA: '#0284c7',
    ringB: '#14b8a6',
    prism: '#14b8a6',
    spark: '#38bdf8',
    keyLight: '#ffffff',
    rimLight: '#38bdf8',
    ambientLight: '#e0f2fe',
  },
  sore: {
    rFront: '#1e293b',
    rSide: '#ea580c',
    rEmissive: '#c2410c',
    ringA: '#f97316',
    ringB: '#fbbf24',
    prism: '#14b8a6',
    spark: '#fde68a',
    keyLight: '#fed7aa',
    rimLight: '#fb923c',
    ambientLight: '#fde68a',
  },
  malam: {
    rFront: '#38bdf8',
    rSide: '#2dd4bf',
    rEmissive: '#0284c7',
    ringA: '#2dd4bf',
    ringB: '#fbbf24',
    prism: '#fde68a',
    spark: '#7dd3fc',
    keyLight: '#e0f2fe',
    rimLight: '#2dd4bf',
    ambientLight: '#94a3b8',
  },
};

function createMonogramGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.26, 0);
  shape.lineTo(0.26, 0.56);
  shape.lineTo(0.48, 0.56);
  shape.lineTo(0.76, 0);
  shape.lineTo(1.06, 0);
  shape.lineTo(0.72, 0.6);
  shape.bezierCurveTo(0.95, 0.66, 1.03, 0.8, 1.03, 0.96);
  shape.bezierCurveTo(1.03, 1.18, 0.86, 1.32, 0.56, 1.32);
  shape.lineTo(0, 1.32);
  shape.lineTo(0, 0);

  const hole = new THREE.Path();
  hole.moveTo(0.26, 1.08);
  hole.lineTo(0.54, 1.08);
  hole.bezierCurveTo(0.7, 1.08, 0.77, 1.01, 0.77, 0.92);
  hole.bezierCurveTo(0.77, 0.82, 0.7, 0.76, 0.54, 0.76);
  hole.lineTo(0.26, 0.76);
  hole.lineTo(0.26, 1.08);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.036,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

function createMoteTexture(): THREE.CanvasTexture | null {
  const size = 32;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.68)');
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

export default function LoginBrand3DCanvas({
  phase,
  charging,
  onReady,
  onFallback,
}: LoginBrand3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<TimePhase>(phase);
  const chargingRef = useRef<boolean>(charging);
  const onReadyRef = useRef(onReady);
  const onFallbackRef = useRef(onFallback);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    chargingRef.current = charging;
  }, [charging]);

  useEffect(() => {
    onReadyRef.current = onReady;
    onFallbackRef.current = onFallback;
  }, [onReady, onFallback]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initialPalette = BRAND_PALETTES[phaseRef.current];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onFallbackRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0, 4.65);

    const scene = new THREE.Scene();
    const emblemGroup = new THREE.Group();
    scene.add(emblemGroup);

    // Lighting
    const ambientLight = new THREE.AmbientLight(initialPalette.ambientLight, 1.05);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(initialPalette.keyLight, 2.2);
    keyLight.position.set(3.5, 4.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(initialPalette.rimLight, 2.1, 14);
    rimLight.position.set(-3.2, -2.0, 3.2);
    scene.add(rimLight);

    // Sculpted 3D "R" Monogram
    const rHolder = new THREE.Group();
    emblemGroup.add(rHolder);

    const rFrontMat = new THREE.MeshStandardMaterial({
      color: initialPalette.rFront,
      emissive: initialPalette.rEmissive,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.45,
    });
    const rSideMat = new THREE.MeshStandardMaterial({
      color: initialPalette.rSide,
      emissive: initialPalette.rSide,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.65,
    });
    const rGeo = createMonogramGeometry();
    const rMesh = new THREE.Mesh(rGeo, [rFrontMat, rSideMat]);
    rHolder.add(rMesh);

    // Outer hexagonal ring + inner tilted ring
    const ringAMat = new THREE.MeshStandardMaterial({
      color: initialPalette.ringA,
      emissive: initialPalette.ringA,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.6,
      transparent: true,
      opacity: 0.88,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.036, 6, 6), ringAMat);
    ringA.rotation.set(0.45, 0.25, 0);
    emblemGroup.add(ringA);

    const ringBMat = new THREE.MeshStandardMaterial({
      color: initialPalette.ringB,
      emissive: initialPalette.ringB,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.65,
      transparent: true,
      opacity: 0.85,
    });
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.022, 8, 36), ringBMat);
    ringB.rotation.set(-0.55, 0.38, 0.2);
    emblemGroup.add(ringB);

    // Orbiting signature 3D teal prism + wireframe edge
    const prismPivot = new THREE.Group();
    emblemGroup.add(prismPivot);

    const prismMat = new THREE.MeshStandardMaterial({
      color: initialPalette.prism,
      emissive: initialPalette.prism,
      emissiveIntensity: 0.48,
      roughness: 0.18,
      metalness: 0.55,
      flatShading: true,
    });
    const prismGeo = new THREE.OctahedronGeometry(0.16, 0);
    const prismMesh = new THREE.Mesh(prismGeo, prismMat);
    const prismEdgesMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.72,
    });
    const prismWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(prismGeo),
      prismEdgesMat,
    );
    prismWire.scale.setScalar(1.15);
    const prismNode = new THREE.Group();
    prismNode.add(prismMesh);
    prismNode.add(prismWire);
    prismPivot.add(prismNode);

    // Micro energy motes orbiting emblem
    const moteCount = 24;
    const motePos = new Float32Array(moteCount * 3);
    const moteAngles = new Float32Array(moteCount);
    const moteRadii = new Float32Array(moteCount);
    const moteTilts = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      moteAngles[i] = (i / moteCount) * Math.PI * 2 + Math.random() * 0.4;
      moteRadii[i] = 1.05 + Math.random() * 0.55;
      moteTilts[i] = (Math.random() - 0.5) * 1.15;
    }

    const moteGeo = new THREE.BufferGeometry();
    const motePosAttr = new THREE.BufferAttribute(motePos, 3);
    moteGeo.setAttribute('position', motePosAttr);

    const moteTexture = createMoteTexture();
    const moteMat = new THREE.PointsMaterial({
      color: initialPalette.spark,
      map: moteTexture,
      size: 0.18,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    emblemGroup.add(motePoints);

    function resize(width: number, height: number): void {
      const safeW = Math.max(width, 1);
      const safeH = Math.max(height, 1);
      camera.aspect = safeW / safeH;
      camera.updateProjectionMatrix();
      renderer.setSize(safeW, safeH, false);
    }

    resize(container.clientWidth || 86, container.clientHeight || 86);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          resize(entry.contentRect.width, entry.contentRect.height);
        }
      }
    });
    resizeObserver.observe(container);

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

    let isTabVisible = !document.hidden;
    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;
    let spinAccum = 0;
    let readyNotified = false;
    const targetColor = new THREE.Color();

    function renderFrame(now: number): void {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const speedMult = chargingRef.current ? 3.2 : 1;
      const motionScale = isReducedMotion ? 0.12 : speedMult;
      elapsed += dt * motionScale;

      // Smoothly lerp palette by phase
      const p = BRAND_PALETTES[phaseRef.current];
      const cLerp = Math.min(dt * 4, 1);
      rFrontMat.color.lerp(targetColor.set(p.rFront), cLerp);
      rFrontMat.emissive.lerp(targetColor.set(p.rEmissive), cLerp);
      rSideMat.color.lerp(targetColor.set(p.rSide), cLerp);
      rSideMat.emissive.lerp(targetColor.set(p.rSide), cLerp);
      ringAMat.color.lerp(targetColor.set(p.ringA), cLerp);
      ringAMat.emissive.lerp(targetColor.set(p.ringA), cLerp);
      ringBMat.color.lerp(targetColor.set(p.ringB), cLerp);
      ringBMat.emissive.lerp(targetColor.set(p.ringB), cLerp);
      prismMat.color.lerp(targetColor.set(p.prism), cLerp);
      prismMat.emissive.lerp(targetColor.set(p.prism), cLerp);
      moteMat.color.lerp(targetColor.set(p.spark), cLerp);
      keyLight.color.lerp(targetColor.set(p.keyLight), cLerp);
      rimLight.color.lerp(targetColor.set(p.rimLight), cLerp);
      ambientLight.color.lerp(targetColor.set(p.ambientLight), cLerp);

      // Periodic 360 glint spin every 6.5s + continuous showcase pendulum & levitation
      const cyclePos = elapsed % 6.5;
      let glintSpin = 0;
      if (cyclePos < 1.15) {
        const gt = cyclePos / 1.15;
        const ge = gt < 0.5 ? 4 * gt * gt * gt : 1 - Math.pow(-2 * gt + 2, 3) / 2;
        glintSpin = ge * Math.PI * 2;
      }

      if (chargingRef.current) {
        spinAccum += dt * 7.5;
      } else {
        spinAccum *= Math.max(0, 1 - dt * 5);
      }

      rHolder.position.y = Math.sin(elapsed * 1.9) * 0.085;
      rHolder.rotation.y = Math.sin(elapsed * 1.15) * 0.36 + glintSpin + spinAccum;
      rHolder.rotation.x = Math.cos(elapsed * 1.45) * 0.1;
      rHolder.rotation.z = Math.sin(elapsed * 0.95) * 0.05;

      // Counter-rotating orbital rings
      ringA.rotation.z = elapsed * 0.62;
      ringA.rotation.x = 0.45 + Math.sin(elapsed * 0.7) * 0.14;
      ringB.rotation.z = -elapsed * 0.84;
      ringB.rotation.y = 0.38 + Math.cos(elapsed * 0.85) * 0.18;

      // Orbiting 3D signature prism
      const orbitAngle = elapsed * 1.35;
      prismNode.position.set(
        Math.cos(orbitAngle) * 1.08,
        Math.sin(orbitAngle * 1.5) * 0.44,
        Math.sin(orbitAngle) * 0.82,
      );
      prismNode.rotation.y = elapsed * 2.1;
      prismNode.rotation.x = elapsed * 1.4;

      // Swirling energy motes
      for (let i = 0; i < moteCount; i++) {
        const a = moteAngles[i] + elapsed * (0.45 + (i % 4) * 0.12);
        const rad = moteRadii[i] + Math.sin(elapsed * 1.5 + i) * 0.08;
        motePos[i * 3] = Math.cos(a) * rad;
        motePos[i * 3 + 1] = Math.sin(a) * rad * 0.72 + Math.sin(elapsed * 1.8 + i) * 0.12;
        motePos[i * 3 + 2] = Math.sin(a + moteTilts[i]) * rad * 0.65;
      }
      motePosAttr.needsUpdate = true;

      // Pointer tilt
      const pLerp = Math.min(dt * 6, 1);
      currentPointer.x += (targetPointer.x - currentPointer.x) * pLerp;
      currentPointer.y += (targetPointer.y - currentPointer.y) * pLerp;
      emblemGroup.rotation.y = currentPointer.x * 0.24;
      emblemGroup.rotation.x = -currentPointer.y * 0.18;

      renderer.render(scene, camera);

      if (!readyNotified) {
        readyNotified = true;
        onReadyRef.current?.();
      }
    }

    function stopLoop(): void {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function tick(now: number): void {
      if (!isTabVisible) {
        rafId = null;
        return;
      }
      renderFrame(now);
      rafId = requestAnimationFrame(tick);
    }

    function startLoop(): void {
      if (rafId !== null || !isTabVisible) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    const handleVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    renderFrame(performance.now());
    startLoop();

    return () => {
      stopLoop();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibility);
      resizeObserver.disconnect();
      moteTexture?.dispose();
      disposeObject3D(scene);
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-visible select-none"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
