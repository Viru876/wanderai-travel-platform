/**
 * HeroScene.jsx — WanderAI "Golden Hour Travel" landing hero Canvas
 *
 * A cinematic sky scene for the landing page hero, replacing the previous
 * tech-looking globe/starfield composition. The scene is fully self-contained
 * (no GlobeScene import) and depicts a stylized sky: a glowing pulsing sun
 * near the horizon, drifting parallax clouds, a faint upper-hemisphere
 * starfield, silhouetted distant mountains, and — as the signature hero
 * element — a small airplane banking gently across the sky while trailing a
 * fading contrail. The whole scene is designed to evoke "plan your next
 * getaway".
 *
 * TIME-OF-DAY THEMING: the scene accepts an optional `skyTheme` prop (an
 * object of color/intensity/visibility fields — see `SKY_THEMES` below) so
 * callers can drive the actual 3D lighting, sun visibility/color, star
 * density/opacity, and mountain tint from the app's time-of-day mode (dawn,
 * day, sunset, dusk, night), not just the CSS backdrop around the canvas.
 * When `skyTheme` is omitted, the scene falls back to `DEFAULT_THEME`, which
 * reproduces the original hardcoded sunset look exactly — so any existing
 * caller that renders `<HeroScene />` with no props keeps pixel-identical
 * behavior. `CloudLayer` and `Airplane` are intentionally left unthemed:
 * clouds and the airplane stay consistent across every time of day, only the
 * sky lighting, sun, stars, and mountains shift.
 *
 * The Canvas host responsibilities (unchanged from the previous version):
 *   - A full-size, absolutely positioned <Canvas> (inset-0) sized to its parent.
 *   - Device pixel ratio capped at [1, 2] to protect high-DPI devices.
 *   - Camera framed to show the sun, plane, and mountain horizon together.
 *   - Smooth gl output (antialias + high-performance power preference).
 *   - Performance/visibility handling: the ENTIRE render loop is paused when
 *     the browser tab is hidden by flipping the Canvas `frameloop` between
 *     'always' and 'never'. Every animated element in this scene is driven by
 *     useFrame, so pausing the loop pauses all motion (sun pulse, cloud drift,
 *     plane flight, star rotation) and everything resumes in sync on return.
 *   - Graceful degradation: if WebGL context creation fails, a lightweight CSS
 *     fallback (a warm sunset gradient) is rendered instead of crashing the app.
 *   - A reduced star/particle count on small (mobile) screens.
 *
 * Requirements: 8.1, 8.3, 8.4, 8.5
 */

import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sphere, Trail } from '@react-three/drei';
import * as THREE from 'three';

// Breakpoint (px) below which we treat the viewport as a small/mobile screen.
const MOBILE_BREAKPOINT = 768;

// Star counts tuned for a smooth 60fps on each class of device.
const DESKTOP_STAR_COUNT = 2000;
const MOBILE_STAR_COUNT = 700;

// Radii of the spherical shell the upper-hemisphere starfield is scattered in.
const STAR_SHELL_INNER = 6;
const STAR_SHELL_OUTER = 14;

/**
 * DEFAULT_THEME — the original hardcoded sunset look. Used whenever a caller
 * renders `<HeroScene />` without a `skyTheme` prop, so existing call sites
 * keep pixel-identical behavior.
 */
const DEFAULT_THEME = {
  ambientColor: '#1e3a5f',
  ambientIntensity: 0.3,
  keyLightColor: '#fbbf24',
  keyLightIntensity: 2,
  fillLightColor: '#f43f5e',
  fillLightIntensity: 0.5,
  sunColor: '#fbbf24',
  sunEmissive: '#f97316',
  sunVisible: true,
  sunEmissiveIntensity: 2,
  horizonColor: '#f97316',
  mountainColor: '#1e3a5f',
  starOpacity: 0.4,
  starCountMultiplier: 1,
};

/**
 * SKY_THEMES — one theme per time-of-day mode (dawn/day/sunset/dusk/night).
 * Callers (e.g. Landing.jsx) look up `SKY_THEMES[mode.id]` from `useTimeOfDay()`
 * and pass the result in as `skyTheme` so the 3D scene itself — lighting, sun
 * visibility/color, star density, mountain tint — reacts to the active mode.
 */
export const SKY_THEMES = {
  dawn: {
    ambientColor: '#3a2a1e',
    ambientIntensity: 0.35,
    keyLightColor: '#ff8f00',
    keyLightIntensity: 1.8,
    fillLightColor: '#7c2d12',
    fillLightIntensity: 0.4,
    sunColor: '#ffb74d',
    sunEmissive: '#ff8f00',
    sunVisible: true,
    sunEmissiveIntensity: 1.6,
    horizonColor: '#ff8f00',
    mountainColor: '#3a2a1e',
    starOpacity: 0.15,
    starCountMultiplier: 0.4,
  },
  day: {
    ambientColor: '#60a5fa',
    ambientIntensity: 0.55,
    keyLightColor: '#fef9c3',
    keyLightIntensity: 2.2,
    fillLightColor: '#38bdf8',
    fillLightIntensity: 0.6,
    sunColor: '#fef9c3',
    sunEmissive: '#fde047',
    sunVisible: true,
    sunEmissiveIntensity: 1.2,
    horizonColor: '#38bdf8',
    mountainColor: '#1e40af',
    starOpacity: 0,
    starCountMultiplier: 0,
  },
  sunset: {
    ambientColor: '#1e3a5f',
    ambientIntensity: 0.3,
    keyLightColor: '#fbbf24',
    keyLightIntensity: 2,
    fillLightColor: '#f43f5e',
    fillLightIntensity: 0.5,
    sunColor: '#fbbf24',
    sunEmissive: '#f97316',
    sunVisible: true,
    sunEmissiveIntensity: 2,
    horizonColor: '#f97316',
    mountainColor: '#1e3a5f',
    starOpacity: 0.4,
    starCountMultiplier: 1,
  },
  dusk: {
    ambientColor: '#4c1d95',
    ambientIntensity: 0.32,
    keyLightColor: '#c084fc',
    keyLightIntensity: 1.2,
    fillLightColor: '#7c3aed',
    fillLightIntensity: 0.5,
    sunColor: '#c084fc',
    sunEmissive: '#7c3aed',
    sunVisible: true,
    sunEmissiveIntensity: 1.0,
    horizonColor: '#7c3aed',
    mountainColor: '#2e1065',
    starOpacity: 0.55,
    starCountMultiplier: 1.3,
  },
  night: {
    ambientColor: '#0f172a',
    ambientIntensity: 0.18,
    keyLightColor: '#818cf8',
    keyLightIntensity: 0.6,
    fillLightColor: '#312e81',
    fillLightIntensity: 0.3,
    sunColor: '#818cf8',
    sunEmissive: '#4338ca',
    sunVisible: false,
    sunEmissiveIntensity: 0.4,
    horizonColor: '#312e81',
    mountainColor: '#020208',
    starOpacity: 0.8,
    starCountMultiplier: 1.6,
  },
};

/**
 * Detect whether the current viewport is a small (mobile) screen. Uses
 * matchMedia when available and keeps the value in sync on resize/orientation
 * changes. Falls back to `window.innerWidth` and finally to `false` on SSR.
 */
function useIsMobile() {
  const getMatch = () => {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`).matches;
    }
    return window.innerWidth <= MOBILE_BREAKPOINT;
  };

  const [isMobile, setIsMobile] = useState(getMatch);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
    const onChange = (e) => setIsMobile(e.matches);

    // addEventListener is the modern API; addListener is the legacy fallback.
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(onChange);
    }

    // Sync once in case it changed between initial render and effect.
    setIsMobile(mql.matches);

    return () => {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', onChange);
      } else if (typeof mql.removeListener === 'function') {
        mql.removeListener(onChange);
      }
    };
  }, []);

  return isMobile;
}

/**
 * Track document visibility so the parent can pause the render loop entirely
 * when the tab is hidden. Listener is cleaned up on unmount.
 */
function usePageVisible() {
  const [visible, setVisible] = useState(() => {
    if (typeof document === 'undefined') return true;
    return document.visibilityState !== 'hidden';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisibilityChange = () => {
      setVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return visible;
}

/**
 * GlowingSun — a pulsing emissive sphere near the horizon with a co-located
 * point light so it casts warm light across the rest of the scene. The pulse
 * is a gentle sine breathing between ~0.95x and ~1.05x scale. The pulse logic
 * (useFrame) always runs regardless of visibility, so the sun resumes mid-pulse
 * seamlessly if the theme changes back to a visible one — only the rendered
 * mesh/light are skipped when `visible` is false (e.g. at night).
 *
 * @param {object} props
 * @param {string} props.color Base (non-emissive) material color.
 * @param {string} props.emissive Emissive material color.
 * @param {number} props.emissiveIntensity Emissive intensity.
 * @param {boolean} props.visible Whether the sun mesh/light should render at all.
 */
function GlowingSun({ color, emissive, emissiveIntensity, visible }) {
  const meshRef = useRef();

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 0.5) * 0.05;
      meshRef.current.scale.setScalar(s);
    }
  });

  if (!visible) return null;

  return (
    <group position={[2, 0.5, -3]}>
      <Sphere ref={meshRef} args={[1.2, 32, 32]}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </Sphere>
      <pointLight color={emissive} intensity={3} distance={15} />
    </group>
  );
}

/**
 * HorizonGlow — a large, mostly-flat translucent disc sitting at the horizon
 * line to soften the transition between sky and ground with a theme-driven
 * glow color. Rotates very slowly around Y for a subtle sense of life.
 *
 * @param {object} props
 * @param {string} props.color Glow disc color, driven by the active theme.
 */
function HorizonGlow({ color }) {
  const meshRef = useRef();

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.02;
    }
  });

  return (
    <mesh ref={meshRef} position={[0, -2, -2]} rotation={[-Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[8, 8, 0.05, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.15} />
    </mesh>
  );
}

/**
 * Cloud — a small group of overlapping soft spheres approximating a puffy
 * cloud. Drifts slowly left-to-right around its base position, with a unique
 * speed/phase per instance so multiple clouds create a parallax effect.
 *
 * @param {object} props
 * @param {[number, number, number]} props.basePosition Starting [x, y, z].
 * @param {number} props.speed Drift angular speed multiplier.
 * @param {number} props.seed Phase offset so clouds don't drift in lockstep.
 * @param {number} props.amplitude Horizontal drift distance.
 */
function Cloud({ basePosition, speed, seed, amplitude }) {
  const groupRef = useRef();

  // Puff layout is randomized once per cloud instance and stays stable.
  const puffs = useMemo(() => {
    const count = 3 + Math.round(Math.random());
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      position: [
        (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 0.5,
      ],
      radius: 0.3 + Math.random() * 0.3,
      opacity: 0.06 + Math.random() * 0.06,
    }));
  }, []);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      const drift = Math.sin(clock.elapsedTime * 0.02 + seed) * amplitude;
      groupRef.current.position.x = basePosition[0] + drift;
    }
  });

  return (
    <group ref={groupRef} position={basePosition}>
      {puffs.map((puff) => (
        <Sphere key={puff.key} args={[puff.radius, 12, 12]} position={puff.position}>
          <meshBasicMaterial color="white" transparent opacity={puff.opacity} />
        </Sphere>
      ))}
    </group>
  );
}

/** Static layout data for the five parallax cloud instances. */
const CLOUD_LAYOUT = [
  { basePosition: [-6, 1.5, -3], speed: 0.6, seed: 0.2, amplitude: 0.8 },
  { basePosition: [-3, 2.5, -1.5], speed: 0.9, seed: 1.4, amplitude: 0.6 },
  { basePosition: [0, 0.5, -4], speed: 0.7, seed: 2.6, amplitude: 1.0 },
  { basePosition: [3, 2, -2], speed: 1.1, seed: 3.8, amplitude: 0.5 },
  { basePosition: [6, 1, -3.5], speed: 0.8, seed: 5.0, amplitude: 0.9 },
];

/**
 * CloudLayer — renders the five drifting cloud instances that give the sky
 * depth and parallax motion.
 */
function CloudLayer() {
  return (
    <>
      {CLOUD_LAYOUT.map((cloud, i) => (
        <Cloud
          key={i}
          basePosition={cloud.basePosition}
          speed={cloud.speed}
          seed={cloud.seed}
          amplitude={cloud.amplitude}
        />
      ))}
    </>
  );
}

/**
 * Airplane — the signature hero element. A small silver plane built from
 * primitives (cylinder body, box wings, box tail) that flies a slow arcing
 * path across the sky on an 8 second loop, banking gently, with a fading
 * white contrail via drei's <Trail>.
 */
function Airplane() {
  const groupRef = useRef();

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = (clock.elapsedTime % 8) / 8;
    groupRef.current.position.x = THREE.MathUtils.lerp(-4, 4, t);
    groupRef.current.position.y = 1 + Math.sin(t * Math.PI) * -0.5;
    groupRef.current.position.z = -1;
    groupRef.current.rotation.z = -0.1;
  });

  return (
    <Trail width={2} length={4} color="white" attenuation={(t) => t * t}>
      <group ref={groupRef}>
        {/* Fuselage */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.08, 0.8, 8]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Wings */}
        <mesh>
          <boxGeometry args={[0.8, 0.02, 0.15]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Tail */}
        <mesh position={[0, 0.08, -0.35]}>
          <boxGeometry args={[0.25, 0.15, 0.02]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
    </Trail>
  );
}

/**
 * NightStars — a THREE.Points cloud constrained to the upper hemisphere
 * (y >= 0) so stars only appear above the horizon glow, fading into the
 * sunset sky. Rotates very slowly via useFrame. Particle count is reduced
 * on mobile.
 *
 * @param {object} props
 * @param {number} props.count Number of star points to render.
 * @param {number} props.opacity Point material opacity, driven by the active theme.
 */
function NightStars({ count, opacity }) {
  const pointsRef = useRef();

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      // Uniform direction on the unit sphere, then clamp to the upper
      // hemisphere by taking the absolute value of Y.
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const radius =
        STAR_SHELL_INNER + Math.random() * (STAR_SHELL_OUTER - STAR_SHELL_INNER);

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      arr[i * 3] = x;
      arr[i * 3 + 1] = Math.abs(y);
      arr[i * 3 + 2] = z;
    }
    return arr;
  }, [count]);

  // Very slow drift — subtler than a typical starfield since this is a
  // background accent behind the sunset, not the focal point.
  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.005;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.01}
        sizeAttenuation
        color="white"
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </points>
  );
}

/** Static layout data for the six silhouetted horizon mountains. */
const MOUNTAIN_LAYOUT = [
  { x: -6, height: 2.6 },
  { x: -3.6, height: 1.8 },
  { x: -1.2, height: 3.2 },
  { x: 1.4, height: 2.1 },
  { x: 3.8, height: 3.5 },
  { x: 6, height: 1.6 },
];

/**
 * Mountains — six angular cone silhouettes spread across the horizon,
 * rendered as flat unlit shapes so they read as a dark ridge against the
 * sky. Tint is theme-driven so the ridge reads correctly against every
 * time-of-day sky (e.g. near-black at night, deep blue at day).
 *
 * @param {object} props
 * @param {string} props.color Silhouette color, driven by the active theme.
 */
function Mountains({ color }) {
  return (
    <>
      {MOUNTAIN_LAYOUT.map((m, i) => {
        const radius = m.height * 0.6;
        return (
          <mesh key={i} position={[m.x, -3, -5]}>
            <coneGeometry args={[radius, m.height, 4]} />
            <meshBasicMaterial color={color} />
          </mesh>
        );
      })}
    </>
  );
}

/**
 * Lightweight, dependency-free fallback shown when WebGL is unavailable or the
 * scene errors out, so a missing GPU context never crashes the landing page.
 * Uses a warm sunset-toned radial gradient to match the new scene's palette.
 */
function SceneFallback() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(circle at 65% 55%, rgba(249,115,22,0.35), rgba(30,58,95,0.9) 70%)',
      }}
    />
  );
}

/**
 * Error boundary that swaps in the CSS fallback if the WebGL scene throws while
 * mounting/rendering (e.g. no WebGL context). Keeps the app resilient.
 */
function WebGLBoundary({ children }) {
  const [failed, setFailed] = useState(false);

  // Detect WebGL support up front; if absent, skip the Canvas entirely.
  const supported = useMemo(() => {
    if (typeof document === 'undefined') return false;
    try {
      const canvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
      );
    } catch {
      return false;
    }
  }, []);

  if (!supported || failed) {
    return <SceneFallback />;
  }

  return <BoundaryCatcher onError={() => setFailed(true)}>{children}</BoundaryCatcher>;
}

/**
 * Minimal class-based error boundary (React requires a class for componentDidCatch).
 */
// eslint-disable-next-line react/prefer-stateless-function
class BoundaryCatcher extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    if (typeof this.props.onError === 'function') {
      this.props.onError();
    }
  }

  render() {
    if (this.state.hasError) {
      return <SceneFallback />;
    }
    return this.props.children;
  }
}

/**
 * HeroScene — the Canvas wrapper for the WanderAI "Golden Hour Travel" landing
 * hero. Renders a cinematic sky with a glowing sun, drifting clouds, a
 * banking airplane trailing a contrail, a faint upper-hemisphere starfield,
 * and silhouetted mountains along the horizon.
 *
 * @param {object}  props
 * @param {string}  [props.className] Optional extra classes for the container.
 * @param {object}  [props.skyTheme]  Optional theme object (see `SKY_THEMES`)
 *                                    driving ambient/key/fill light color and
 *                                    intensity, sun color/visibility, horizon
 *                                    glow color, mountain tint, and star
 *                                    opacity/count. Falls back to
 *                                    `DEFAULT_THEME` (the original hardcoded
 *                                    sunset look) when omitted, so existing
 *                                    callers stay pixel-identical. The caller
 *                                    (e.g. Landing.jsx) is responsible for
 *                                    resolving `SKY_THEMES[mode.id]` from
 *                                    `useTimeOfDay()` and passing it in here.
 */
export default function HeroScene({ className = '', skyTheme }) {
  const isMobile = useIsMobile();
  const visible = usePageVisible();

  const theme = skyTheme ?? DEFAULT_THEME;

  const baseStarCount = isMobile ? MOBILE_STAR_COUNT : DESKTOP_STAR_COUNT;
  const starCount = Math.max(
    0,
    Math.round(baseStarCount * theme.starCountMultiplier),
  );

  // Pause the ENTIRE render loop (sun pulse, cloud drift, plane flight, star
  // rotation) when the tab is hidden; resume in sync on return. 'demand'
  // would still allow one-off renders, so 'never' fully halts work while hidden.
  const frameloop = visible ? 'always' : 'never';

  return (
    <div
      className={className}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    >
      <WebGLBoundary>
        <Canvas
          frameloop={frameloop}
          dpr={[1, 2]}
          camera={{ position: [0, 0.5, 6], fov: 50 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        >
          <Suspense fallback={null}>
            <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
            <directionalLight
              position={[2, 1, -2]}
              color={theme.keyLightColor}
              intensity={theme.keyLightIntensity}
            />
            <directionalLight
              position={[-3, -1, 1]}
              color={theme.fillLightColor}
              intensity={theme.fillLightIntensity}
            />

            <NightStars count={starCount} opacity={theme.starOpacity} />
            <Mountains color={theme.mountainColor} />
            <HorizonGlow color={theme.horizonColor} />
            <GlowingSun
              color={theme.sunColor}
              emissive={theme.sunEmissive}
              emissiveIntensity={theme.sunEmissiveIntensity}
              visible={theme.sunVisible}
            />
            <CloudLayer />
            <Airplane />
          </Suspense>
        </Canvas>
      </WebGLBoundary>
    </div>
  );
}

export { DEFAULT_THEME };
