import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Html } from '@react-three/drei';
import * as THREE from 'three';
import { TRACKS, type GraphicsPreset, type TrackId, type VehicleId } from '@quasar/shared-contracts';
import { HoverRacer3D } from './HoverRacer3D';
import { CrystalCluster, EnergyWaterfall, NebulaSky, NeonEnvironment, PostFX, seeded } from './fx';

export interface OpponentRacerState {
  id: string;
  name: string;
  vehicleId: VehicleId;
  color: string;
  laneOffset: number;
  progress: number; // 0..1
}

interface SpeedwayScene3DProps {
  trackId: TrackId;
  playerVehicle: VehicleId;
  playerProgress: number; // 0..1
  playerBoosting: boolean;
  opponents: OpponentRacerState[];
  graphicsPreset: GraphicsPreset;
  onWebglLost?: () => void;
}

const TRACK_LENGTH = 300;

function trackCurveX(z: number): number {
  return Math.sin(z * 0.024) * 14.0 + Math.cos(z * 0.011) * 4.5;
}

function trackSlopeDx(z: number): number {
  return Math.cos(z * 0.024) * 14.0 * 0.024 - Math.sin(z * 0.011) * 4.5 * 0.011;
}

/**
 * Continuous ribbon geometry for smooth curved futuristic track (no gaps or seams).
 */
function buildRibbonGeometry(
  halfWidth: number,
  xOffset: number,
  yOffset: number,
  thickness: number
): THREE.BufferGeometry {
  const samples = 220;
  const zStart = 20;
  const zEnd = -(TRACK_LENGTH + 45);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const cx = trackCurveX(z);
    const dx = trackSlopeDx(z);
    // Tangent is (dx, 0, -1), normal in XZ plane is (1, 0, dx) normalized
    const invLen = 1 / Math.hypot(1, dx);
    const nx = invLen;
    const nz = dx * invLen;

    const leftX = cx + nx * (xOffset - halfWidth);
    const leftZ = z + nz * (xOffset - halfWidth);
    const rightX = cx + nx * (xOffset + halfWidth);
    const rightZ = z + nz * (xOffset + halfWidth);

    // Top-left, Top-right, Bottom-left, Bottom-right
    positions.push(
      leftX,
      yOffset,
      leftZ,
      rightX,
      yOffset,
      rightZ,
      leftX,
      yOffset - thickness,
      leftZ,
      rightX,
      yOffset - thickness,
      rightZ
    );
    uvs.push(0, t * 40, 1, t * 40, 0, t * 40, 1, t * 40);

    if (i < samples) {
      const b = i * 4;
      // Top surface
      indices.push(b, b + 1, b + 4, b + 1, b + 5, b + 4);
      // Left side
      indices.push(b + 2, b, b + 6, b, b + 4, b + 6);
      // Right side
      indices.push(b + 1, b + 3, b + 5, b + 3, b + 7, b + 5);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function CanyonCliffsAndProps({
  crystalColor,
  waterfallColor,
  trackName,
  lowPreset,
}: {
  crystalColor: string;
  waterfallColor: string;
  trackName: string;
  lowPreset: boolean;
}) {
  const formations = useMemo(() => {
    const items: Array<{
      side: -1 | 1;
      x: number;
      y: number;
      z: number;
      scale: [number, number, number];
      rotY: number;
      hasCrystals: boolean;
      hasWaterfall: boolean;
      floatingPos?: [number, number, number];
      seed: number;
    }> = [];

    for (let i = 0; i < 30; i++) {
      const z = -i * 11 - 6;
      const cx = trackCurveX(z);
      for (const side of [-1, 1] as const) {
        const s1 = seeded(i * 17 + (side > 0 ? 5 : 1));
        const s2 = seeded(i * 31 + (side > 0 ? 9 : 3));
        const dist = 21.5 + s1 * 8.5;
        items.push({
          side,
          x: cx + side * dist,
          y: -4.2 + s2 * 3.5,
          z,
          scale: [5.5 + s1 * 3.8, 7.5 + s2 * 6.5, 6.5 + s1 * 3.5],
          rotY: s1 * Math.PI,
          hasCrystals: i % 2 === 0,
          hasWaterfall: !lowPreset && i % 5 === (side < 0 ? 1 : 3),
          floatingPos:
            i % 3 === 0
              ? [cx + side * (13 + s2 * 10), 4.5 + s1 * 4.5, z - 4]
              : undefined,
          seed: i * 10 + (side > 0 ? 2 : 1),
        });
      }
    }
    return items;
  }, [lowPreset]);

  const signZ = -22;
  const signX = trackCurveX(signZ);

  return (
    <group>
      {/* Overhead Neon Circuit Banner Gate (matches Preview Image 2!) */}
      <group position={[signX - 13.5, 3.2, signZ]} rotation={[0, 0.32, -0.06]}>
        <mesh>
          <boxGeometry args={[8.6, 1.25, 0.22]} />
          <meshStandardMaterial color="#0D1630" roughness={0.3} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.64, 0]}>
          <boxGeometry args={[8.8, 0.08, 0.28]} />
          <meshStandardMaterial
            color={waterfallColor}
            emissive={waterfallColor}
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -0.64, 0]}>
          <boxGeometry args={[8.8, 0.08, 0.28]} />
          <meshStandardMaterial
            color={waterfallColor}
            emissive={waterfallColor}
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
        <Html position={[0, 0, 0.16]} transform distanceFactor={10}>
          <div
            className="select-none whitespace-nowrap text-2xl font-bold tracking-[0.22em] text-[#36D5F2]"
            style={{
              fontFamily: 'var(--font-heading)',
              textShadow: '0 0 16px rgba(54,213,242,0.9)',
            }}
          >
            {trackName.toUpperCase()}
          </div>
        </Html>
      </group>

      {formations.map((f, idx) => (
        <group key={idx}>
          {/* Sculpted Faceted Canyon Cliff Rock */}
          <mesh position={[f.x, f.y, f.z]} scale={f.scale} rotation={[0.1, f.rotY, 0]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#1B2140" roughness={0.85} metalness={0.15} flatShading />
          </mesh>

          {/* Multi-Pronged Glowing Crystal Clusters Growing From Rock Ledges */}
          {f.hasCrystals && (
            <CrystalCluster
              position={[f.x - f.side * (f.scale[0] * 0.55), f.y + f.scale[1] * 0.42, f.z + 1.2]}
              color={crystalColor}
              scale={1.85}
              count={5}
              seed={f.seed}
              glow={2.1}
            />
          )}

          {/* Animated Glowing Energy Waterfall Cascading Down Cliff */}
          {f.hasWaterfall && (
            <EnergyWaterfall
              position={[
                f.x - f.side * (f.scale[0] * 0.62),
                f.y + 0.5,
                f.z,
              ]}
              rotation={[0, f.side < 0 ? 0.42 : -0.42, 0]}
              width={3.8}
              height={16}
              color={waterfallColor}
            />
          )}

          {/* Floating Mid-Air Canyon Rock Islands with Mini Crystals */}
          {f.floatingPos && (
            <Float speed={1.2} rotationIntensity={0.08} floatIntensity={0.55}>
              <group position={f.floatingPos}>
                <mesh scale={[2.4, 0.7, 2.2]}>
                  <cylinderGeometry args={[1, 0.35, 1.4, 7]} />
                  <meshStandardMaterial color="#252B4D" roughness={0.88} flatShading />
                </mesh>
                <CrystalCluster
                  position={[0, 0.45, 0]}
                  color={crystalColor}
                  scale={0.85}
                  count={4}
                  seed={f.seed + 99}
                  glow={1.9}
                />
              </group>
            </Float>
          )}
        </group>
      ))}
    </group>
  );
}

function SpeedwayWorldInner({
  trackId,
  playerVehicle,
  playerProgress,
  playerBoosting,
  opponents,
  graphicsPreset,
}: Omit<SpeedwayScene3DProps, 'onWebglLost'>) {
  const { camera } = useThree();
  const playerGroupRef = useRef<THREE.Group>(null);
  const smoothProgress = useRef(0);
  const bankAngleRef = useRef(0);

  const trackMeta = useMemo(
    () => TRACKS.find((t) => t.id === trackId) ?? TRACKS[0],
    [trackId]
  );

  // Continuous curved ribbons: deck, outer neon rails, inner lane glow lines
  const roadGeo = useMemo(() => buildRibbonGeometry(6.4, 0, 0, 0.38), []);
  const leftRailGeo = useMemo(() => buildRibbonGeometry(0.2, -6.35, 0.16, 0.28), []);
  const rightRailGeo = useMemo(() => buildRibbonGeometry(0.2, 6.35, 0.16, 0.28), []);
  const leftInnerNeonGeo = useMemo(() => buildRibbonGeometry(0.08, -5.85, 0.03, 0.05), []);
  const rightInnerNeonGeo = useMemo(() => buildRibbonGeometry(0.08, 5.85, 0.03, 0.05), []);
  const laneLeftGeo = useMemo(() => buildRibbonGeometry(0.05, -2.1, 0.025, 0.04), []);
  const laneRightGeo = useMemo(() => buildRibbonGeometry(0.05, 2.1, 0.025, 0.04), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    smoothProgress.current = THREE.MathUtils.lerp(
      smoothProgress.current,
      playerProgress,
      Math.min(1, dt * 7.5)
    );

    const z = -smoothProgress.current * TRACK_LENGTH;
    const x = trackCurveX(z);
    const aheadX = trackCurveX(z - 6);
    const furtherX = trackCurveX(z - 14);
    const yaw = Math.atan2(x - aheadX, 6);
    const curvature = (furtherX - aheadX) - (aheadX - x);
    bankAngleRef.current = THREE.MathUtils.clamp(-curvature * 0.22, -0.32, 0.32);

    if (playerGroupRef.current) {
      playerGroupRef.current.position.set(x, 0.12, z);
      playerGroupRef.current.rotation.y = yaw;
    }

    // Framed so the full hover-racer + twin glowing thrusters sit cleanly ABOVE the bottom typing bar
    const camDist = 5.4;
    const camTarget = new THREE.Vector3(
      x + Math.sin(yaw) * camDist,
      2.55,
      z + Math.cos(yaw) * camDist
    );
    camera.position.lerp(camTarget, Math.min(1, dt * 10));
    camera.lookAt(
      THREE.MathUtils.lerp(x, aheadX, 0.7),
      -1.25,
      z - 5.0
    );
  });

  const lowPreset = graphicsPreset === 'low';

  return (
    <>
      <NebulaSky
        radius={150}
        base="#090D24"
        colorA="#7C3AED"
        colorB="#1D8FE1"
        colorC="#EC4899"
      />
      <fog attach="fog" args={['#14183B', 48, 165]} />

      <NeonEnvironment />
      <ambientLight intensity={0.45} color="#C7D2FE" />
      <directionalLight position={[14, 24, 15]} intensity={1.15} color="#F8FAFC" />

      {/* Smooth Continuous Curved Road & Neon Guard Rails */}
      <mesh geometry={roadGeo} receiveShadow>
        <meshStandardMaterial color="#0D1328" roughness={0.32} metalness={0.55} />
      </mesh>
      <mesh geometry={leftRailGeo}>
        <meshStandardMaterial
          color={trackMeta.trackGlow}
          emissive={trackMeta.trackGlow}
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={rightRailGeo}>
        <meshStandardMaterial
          color={trackMeta.trackGlow}
          emissive={trackMeta.trackGlow}
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={leftInnerNeonGeo}>
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>
      <mesh geometry={rightInnerNeonGeo}>
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>
      <mesh geometry={laneLeftGeo}>
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#9D5CFF"
          emissiveIntensity={2.0}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={laneRightGeo}>
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#9D5CFF"
          emissiveIntensity={2.0}
          toneMapped={false}
        />
      </mesh>

      {/* Canyon Cliffs, Crystal Clusters, Floating Islands & Animated Waterfalls */}
      <CanyonCliffsAndProps
        crystalColor={trackMeta.crystalColor}
        waterfallColor={trackMeta.trackGlow}
        trackName={trackMeta.name}
        lowPreset={lowPreset}
      />

      {/* Finish Gate Arch */}
      <group position={[trackCurveX(-TRACK_LENGTH), 0, -TRACK_LENGTH]}>
        <mesh position={[-6.5, 3.8, 0]}>
          <cylinderGeometry args={[0.3, 0.4, 7.6, 10]} />
          <meshStandardMaterial
            color="#FFB547"
            emissive="#FFB547"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[6.5, 3.8, 0]}>
          <cylinderGeometry args={[0.3, 0.4, 7.6, 10]} />
          <meshStandardMaterial
            color="#FFB547"
            emissive="#FFB547"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 7.3, 0]}>
          <boxGeometry args={[13.8, 0.85, 0.6]} />
          <meshStandardMaterial
            color="#43C98B"
            emissive="#43C98B"
            emissiveIntensity={2.5}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Player Hover-Racer (Prominent in foreground above typing bar) */}
      <group ref={playerGroupRef}>
        <pointLight position={[0, 1.5, 1.5]} intensity={2.2} distance={10} color="#36D5F2" />
        <HoverRacer3D
          vehicleId={playerVehicle}
          boosting={playerBoosting}
          bankAngle={bankAngleRef.current}
          scale={1.08}
        />
      </group>

      {/* AI Opponent Hover-Racers */}
      {opponents.map((opp) => {
        const z = -opp.progress * TRACK_LENGTH - 3.5; // slight stagger at start line so visible ahead
        const x = trackCurveX(z) + opp.laneOffset;
        const aheadX = trackCurveX(z - 6) + opp.laneOffset;
        const yaw = Math.atan2(x - aheadX, 6);
        return (
          <group key={opp.id} position={[x, 0.12, z]} rotation={[0, yaw, 0]}>
            <HoverRacer3D
              vehicleId={opp.vehicleId}
              primaryColor={opp.color}
              accentColor={opp.color === '#8057E5' ? '#D8B4FE' : '#FFB547'}
              scale={0.96}
            />
          </group>
        );
      })}

      <PostFX preset={graphicsPreset} bloomIntensity={1.25} />
    </>
  );
}

export const SpeedwayScene3D: React.FC<SpeedwayScene3DProps> = (props) => {
  const dpr: [number, number] =
    props.graphicsPreset === 'low' ? [0.85, 1] : props.graphicsPreset === 'medium' ? [1, 1.35] : [1, 1.75];

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 56, near: 0.1, far: 220, position: [0, 2.8, 6] }}
      gl={{ antialias: props.graphicsPreset !== 'low', toneMapping: THREE.NoToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          props.onWebglLost?.();
        });
      }}
    >
      <SpeedwayWorldInner {...props} />
    </Canvas>
  );
};
