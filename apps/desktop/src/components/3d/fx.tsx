import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GraphicsPreset } from '@quasar/shared-contracts';

/* ------------------------------------------------------------------ */
/* Shared GLSL noise                                                   */
/* ------------------------------------------------------------------ */

const NOISE_GLSL = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
               mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

/* ------------------------------------------------------------------ */
/* Nebula sky dome (follows the camera so it never clips)              */
/* ------------------------------------------------------------------ */

interface NebulaSkyProps {
  radius?: number;
  base?: string;
  colorA?: string;
  colorB?: string;
  colorC?: string;
}

export const NebulaSky: React.FC<NebulaSkyProps> = ({
  radius = 120,
  base = '#070A1A',
  colorA = '#5B2FB8',
  colorB = '#1C7FB0',
  colorC = '#E05CC0',
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uBase: { value: new THREE.Color(base) },
          uColA: { value: new THREE.Color(colorA) },
          uColB: { value: new THREE.Color(colorB) },
          uColC: { value: new THREE.Color(colorC) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uBase;
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uColC;
          varying vec3 vDir;
          ${NOISE_GLSL}
          void main() {
            vec3 d = normalize(vDir);
            float n = fbm3(d * 2.2 + vec3(uTime * 0.006, 0.0, uTime * 0.004));
            float n2 = fbm3(d * 4.6 - vec3(uTime * 0.01) + n * 1.4);
            vec3 col = uBase;
            col = mix(col, uColA, smoothstep(0.42, 0.82, n) * 0.85);
            col = mix(col, uColB, smoothstep(0.5, 0.9, n2) * 0.6);
            col += uColC * pow(smoothstep(0.55, 1.0, n * n2 * 1.9), 2.0) * 0.55;
            float horizon = smoothstep(-0.35, 0.45, d.y);
            col *= mix(0.45, 1.0, horizon);
            vec3 sp = d * 260.0;
            float s = hash3(floor(sp));
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + s * 60.0);
            col += vec3(step(0.9972, s)) * 1.3 * twinkle;
            vec3 sp2 = d * 90.0;
            float s2 = hash3(floor(sp2));
            col += vec3(0.75, 0.85, 1.0) * step(0.9988, s2) * 2.2;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [base, colorA, colorB, colorC]
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.position.copy(state.camera.position);
    }
  });

  return (
    <mesh ref={meshRef} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 32]} />
    </mesh>
  );
};

/* ------------------------------------------------------------------ */
/* Animated energy waterfall                                           */
/* ------------------------------------------------------------------ */

interface EnergyWaterfallProps {
  width?: number;
  height?: number;
  color?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const EnergyWaterfall: React.FC<EnergyWaterfallProps> = ({
  width = 4,
  height = 18,
  color = '#36D5F2',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(color) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          ${NOISE_GLSL}
          void main() {
            vec2 uv = vUv;
            float flow = noise2(vec2(uv.x * 12.0, uv.y * 3.0 + uTime * 2.1));
            float flow2 = noise2(vec2(uv.x * 28.0, uv.y * 7.0 + uTime * 3.6));
            float streak = smoothstep(0.32, 0.92, flow * 0.6 + flow2 * 0.5);
            float edge = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x);
            float fadeTop = smoothstep(1.0, 0.93, uv.y);
            float fadeBottom = smoothstep(0.0, 0.3, uv.y);
            vec3 col = mix(uColor, vec3(1.0), streak * 0.65) * (1.1 + streak * 1.8);
            float a = edge * fadeTop * fadeBottom * (0.3 + streak * 0.7);
            gl_FragColor = vec4(col * a, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color]
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.getElapsedTime();
  });

  return (
    <mesh position={position} rotation={rotation} material={material}>
      <planeGeometry args={[width, height, 1, 1]} />
    </mesh>
  );
};

/* ------------------------------------------------------------------ */
/* Portal swirl disc                                                   */
/* ------------------------------------------------------------------ */

export const PortalSwirlMaterial = (colorA: string, colorB: string) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color(colorA) },
      uB: { value: new THREE.Color(colorB) },
      uBoost: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uA;
      uniform vec3 uB;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 11.0 - uTime * 2.6) * 0.5 + 0.5;
        float sw2 = sin(a * 6.0 - r * 17.0 + uTime * 4.2) * 0.5 + 0.5;
        vec3 col = mix(uA, uB, sw) * (0.7 + sw2 * 1.3);
        col += vec3(0.85, 0.95, 1.0) * pow(max(0.0, 1.0 - r), 3.0) * 2.4;
        col += uB * smoothstep(0.75, 0.98, r) * 1.8;
        float alpha = smoothstep(1.0, 0.9, r);
        gl_FragColor = vec4(col * uBoost, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

/* ------------------------------------------------------------------ */
/* Hexagonal crystal geometry + cluster                                */
/* ------------------------------------------------------------------ */

let crystalGeometryCache: THREE.BufferGeometry | null = null;

export function getCrystalGeometry(): THREE.BufferGeometry {
  if (crystalGeometryCache) return crystalGeometryCache;
  const body = new THREE.CylinderGeometry(0.3, 0.38, 1.3, 6, 1);
  body.translate(0, 0.65, 0);
  const tip = new THREE.ConeGeometry(0.3, 0.6, 6, 1);
  tip.translate(0, 1.6, 0);
  const merged = mergeGeometries([body, tip]);
  merged.computeVertexNormals();
  crystalGeometryCache = merged;
  return merged;
}

interface CrystalClusterProps {
  position?: [number, number, number];
  color?: string;
  scale?: number;
  count?: number;
  seed?: number;
  glow?: number;
}

function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export { seeded };

export const CrystalCluster: React.FC<CrystalClusterProps> = ({
  position = [0, 0, 0],
  color = '#36D5F2',
  scale = 1,
  count = 5,
  seed = 1,
  glow = 1.6,
}) => {
  const geometry = getCrystalGeometry();
  const crystals = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const r1 = seeded(seed * 13 + i * 7.1);
      const r2 = seeded(seed * 29 + i * 3.7);
      const r3 = seeded(seed * 41 + i * 5.3);
      const angle = (i / count) * Math.PI * 2 + r1;
      const dist = i === 0 ? 0 : 0.25 + r2 * 0.35;
      const s = i === 0 ? 1.15 : 0.45 + r3 * 0.55;
      return {
        pos: [Math.cos(angle) * dist, 0, Math.sin(angle) * dist] as [number, number, number],
        rot: [
          i === 0 ? 0 : Math.cos(angle) * (0.35 + r2 * 0.3),
          r1 * Math.PI,
          i === 0 ? 0 : -Math.sin(angle) * (0.35 + r3 * 0.3),
        ] as [number, number, number],
        scale: [s, s * (0.9 + r1 * 0.6), s] as [number, number, number],
      };
    });
  }, [count, seed]);

  return (
    <group position={position} scale={scale}>
      {crystals.map((c, i) => (
        <mesh key={i} geometry={geometry} position={c.pos} rotation={c.rot} scale={c.scale}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={glow}
            roughness={0.15}
            metalness={0.1}
            flatShading
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Zero-suspense three-point neon lighting rig (instant Frame-1 mount) */
/* ------------------------------------------------------------------ */

export const NeonEnvironment: React.FC = () => (
  <group>
    <hemisphereLight args={['#93C5FD', '#1E1B4B', 0.85]} />
    <directionalLight position={[8, 14, 8]} intensity={1.35} color="#F8FAFC" />
    <directionalLight position={[-8, 6, -6]} intensity={0.95} color="#36D5F2" />
    <directionalLight position={[6, 4, -8]} intensity={0.85} color="#A855F7" />
  </group>
);

/* ------------------------------------------------------------------ */
/* Post-processing: bloom + filmic tone mapping + vignette             */
/* ------------------------------------------------------------------ */

export const PostFX: React.FC<{ preset: GraphicsPreset; bloomIntensity?: number }> = ({
  preset,
  bloomIntensity,
}) => {
  if (preset === 'low' || preset === '2d-fallback') return null;
  return (
    <EffectComposer multisampling={preset === 'high' ? 4 : 0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.85}
        luminanceSmoothing={0.2}
        intensity={bloomIntensity ?? (preset === 'high' ? 1.35 : 1.1)}
        radius={0.72}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.28} darkness={0.62} />
    </EffectComposer>
  );
};

/* ------------------------------------------------------------------ */
/* Radial glow texture (hover under-glow, halos)                       */
/* ------------------------------------------------------------------ */

let radialTextureCache: THREE.Texture | null = null;

export function getRadialGlowTexture(): THREE.Texture {
  if (radialTextureCache) return radialTextureCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  radialTextureCache = tex;
  return tex;
}

export const GlowDisc: React.FC<{
  color: string;
  size?: number;
  opacity?: number;
  position?: [number, number, number];
}> = ({ color, size = 2, opacity = 0.8, position = [0, 0, 0] }) => (
  <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[size, size]} />
    <meshBasicMaterial
      map={getRadialGlowTexture()}
      color={color}
      transparent
      opacity={opacity}
      depthWrite={false}
      blending={THREE.AdditiveBlending}
      toneMapped={false}
    />
  </mesh>
);
