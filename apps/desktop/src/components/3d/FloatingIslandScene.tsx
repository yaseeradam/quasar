import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { AvatarConfig, GraphicsPreset } from '@quasar/shared-contracts';
import { ExplorerAvatar3D } from './ExplorerAvatar3D';
import {
  CrystalCluster,
  EnergyWaterfall,
  GlowDisc,
  NebulaSky,
  NeonEnvironment,
  PortalSwirlMaterial,
  PostFX,
} from './fx';

export type HubInteractionTarget = 'typing_speedway' | 'mission_board' | 'avatar_bay' | null;

interface FloatingIslandSceneProps {
  avatar: AvatarConfig;
  graphicsPreset: GraphicsPreset;
  onNearTargetChange: (target: HubInteractionTarget) => void;
  onInteract: (target: NonNullable<HubInteractionTarget>) => void;
  onWebglLost?: () => void;
}

const PORTAL_POS = new THREE.Vector3(0, 0, -9.2);
const ACADEMY_POS = new THREE.Vector3(7.4, 1.35, -6.2);
const AVATAR_BAY_POS = new THREE.Vector3(-7.0, 0, -5.2);

function LowPolyTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.25, 1.5, 7]} />
        <meshStandardMaterial color="#5C4033" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 1.95, 0]} castShadow>
        <icosahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color="#2CA85A" roughness={0.72} flatShading />
      </mesh>
      <mesh position={[0.52, 2.45, 0.18]} castShadow>
        <icosahedronGeometry args={[0.68, 0]} />
        <meshStandardMaterial color="#43C98B" roughness={0.7} flatShading />
      </mesh>
      <mesh position={[-0.46, 2.25, -0.22]} castShadow>
        <icosahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color="#34B868" roughness={0.72} flatShading />
      </mesh>
    </group>
  );
}

function DistantIsland({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <Float speed={1.1} rotationIntensity={0.07} floatIntensity={0.65}>
      <group position={position} scale={scale}>
        <mesh position={[0, -1.35, 0]}>
          <coneGeometry args={[2.5, 3.1, 7]} />
          <meshStandardMaterial color="#262D4D" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[2.55, 2.35, 0.48, 7]} />
          <meshStandardMaterial color="#35AF60" roughness={0.82} flatShading />
        </mesh>
        <LowPolyTree position={[-0.45, 0.55, 0.2]} scale={0.68} />
        <CrystalCluster position={[0.75, 0.55, -0.3]} color="#8057E5" scale={0.58} seed={7} />
      </group>
    </Float>
  );
}

function TypingSpeedwayPortal({ isNear, onEnter }: { isNear: boolean; onEnter: () => void }) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const swirlMat = useMemo(() => PortalSwirlMaterial('#6E38D5', '#36D5F2'), []);

  useFrame((state, delta) => {
    swirlMat.uniforms.uTime.value = state.clock.getElapsedTime();
    swirlMat.uniforms.uBoost.value = isNear ? 1.45 : 1.1;
    if (outerRingRef.current) outerRingRef.current.rotation.z += delta * 0.55;
    if (innerRingRef.current) innerRingRef.current.rotation.z -= delta * 1.1;
  });

  return (
    <group position={[PORTAL_POS.x, 0, PORTAL_POS.z]}>
      <GlowDisc color="#8057E5" size={6.5} opacity={0.55} position={[0, 0.05, 0]} />

      {/* Stepped Stone Pedestal */}
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <cylinderGeometry args={[3.2, 3.55, 0.32, 24]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.75, 0.06, 10, 36]} />
        <meshStandardMaterial
          color="#36D5F2"
          emissive="#36D5F2"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>

      {/* Outer Nebula Energy Ring */}
      <mesh ref={outerRingRef} position={[0, 2.9, 0]} onClick={onEnter}>
        <torusGeometry args={[2.38, 0.2, 16, 48]} />
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#8057E5"
          emissiveIntensity={2.2}
          roughness={0.18}
          toneMapped={false}
        />
      </mesh>

      {/* Inner Cyan Energy Ring */}
      <mesh ref={innerRingRef} position={[0, 2.9, 0.04]}>
        <torusGeometry args={[2.02, 0.09, 14, 42]} />
        <meshStandardMaterial
          color="#36D5F2"
          emissive="#36D5F2"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>

      {/* Animated Swirling Shader Vortex */}
      <mesh position={[0, 2.9, 0]} material={swirlMat} onClick={onEnter}>
        <circleGeometry args={[1.98, 40]} />
      </mesh>

      {/* Neon Portal Sign */}
      <Html position={[0, 5.9, 0]} center distanceFactor={14}>
        <button
          type="button"
          onClick={onEnter}
          className="cursor-pointer rounded-xl border border-[#36D5F2]/60 bg-[#0B1020]/85 px-4 py-1.5 text-center shadow-[0_0_24px_rgba(54,213,242,0.55)] transition hover:scale-105"
        >
          <div className="text-[10px] font-semibold tracking-[0.25em] text-[#A8B3D1]">WORLD 1</div>
          <div
            className="whitespace-nowrap text-lg font-bold tracking-[0.14em] text-[#36D5F2]"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            TYPING SPEEDWAY
          </div>
        </button>
      </Html>
    </group>
  );
}

function AcademyDome({ onOpenMissions }: { onOpenMissions: () => void }) {
  return (
    <group position={[ACADEMY_POS.x, ACADEMY_POS.y, ACADEMY_POS.z]} rotation={[0, -0.58, 0]}>
      {/* Elevated Upper Plateau Rock & Grass */}
      <mesh position={[0, -1.65, 0]}>
        <coneGeometry args={[5.4, 3.4, 10]} />
        <meshStandardMaterial color="#272E4D" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <cylinderGeometry args={[5.4, 5.1, 0.42, 12]} />
        <meshStandardMaterial color="#34B35B" roughness={0.82} flatShading />
      </mesh>

      {/* Stone Steps Leading Up */}
      {[0, 1, 2, 3, 4].map((step) => (
        <mesh
          key={step}
          position={[0, -1.2 + step * 0.28, 5.2 - step * 0.48]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[2.2, 0.24, 0.58]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
        </mesh>
      ))}

      {/* Futuristic White Cylinder Rotunda */}
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow onClick={onOpenMissions}>
        <cylinderGeometry args={[2.85, 3.15, 1.85, 20]} />
        <meshStandardMaterial color="#F1F5FF" roughness={0.28} metalness={0.25} />
      </mesh>

      {/* Glowing Nebula Ring Trim */}
      <mesh position={[0, 1.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.9, 0.09, 12, 36]} />
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#8057E5"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.06, 0.055, 10, 36]} />
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#8057E5"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>

      {/* Translucent Crystal Ribbed Dome */}
      <mesh position={[0, 1.88, 0]} castShadow onClick={onOpenMissions}>
        <sphereGeometry args={[2.72, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#B794F4"
          emissive="#6B3FA0"
          emissiveIntensity={0.85}
          roughness={0.14}
          metalness={0.45}
        />
      </mesh>

      {/* Glowing Arched Doorway */}
      <mesh position={[0, 0.82, 2.96]} onClick={onOpenMissions}>
        <capsuleGeometry args={[0.52, 0.72, 10, 16]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.82, 2.91]}>
        <capsuleGeometry args={[0.66, 0.82, 10, 16]} />
        <meshStandardMaterial
          color="#9D5CFF"
          emissive="#8057E5"
          emissiveIntensity={2.0}
          toneMapped={false}
        />
      </mesh>

      <Html position={[0, 5.2, 0]} center distanceFactor={16}>
        <button
          type="button"
          onClick={onOpenMissions}
          className="cursor-pointer whitespace-nowrap rounded-lg border border-[#8057E5]/60 bg-[#171D38]/90 px-3 py-1 text-xs font-bold tracking-wider text-white transition hover:border-[#36D5F2]"
        >
          ACADEMY MISSION BOARD
        </button>
      </Html>
    </group>
  );
}

function AvatarCustomizerPod({ onOpenAvatar }: { onOpenAvatar: () => void }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((_, d) => {
    if (ringRef.current) ringRef.current.rotation.z += d * 0.9;
  });

  return (
    <group position={[AVATAR_BAY_POS.x, 0, AVATAR_BAY_POS.z]}>
      <GlowDisc color="#FFB547" size={4.2} opacity={0.45} position={[0, 0.04, 0]} />
      <mesh position={[0, 0.2, 0]} onClick={onOpenAvatar}>
        <cylinderGeometry args={[1.9, 2.2, 0.4, 24]} />
        <meshStandardMaterial color="#171D38" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.72, 0.065, 10, 32]} />
        <meshStandardMaterial
          color="#FFB547"
          emissive="#FFB547"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>
      <Html position={[0, 2.45, 0]} center distanceFactor={16}>
        <button
          type="button"
          onClick={onOpenAvatar}
          className="cursor-pointer whitespace-nowrap rounded-lg border border-[#FFB547]/60 bg-[#171D38]/90 px-3 py-1 text-xs font-bold tracking-wider text-[#FFB547] transition hover:scale-105"
        >
          AVATAR CUSTOMIZER
        </button>
      </Html>
    </group>
  );
}

function HubWorldInner({
  avatar,
  graphicsPreset,
  onNearTargetChange,
  onInteract,
}: Omit<FloatingIslandSceneProps, 'onWebglLost'>) {
  const { camera, gl } = useThree();
  const playerGroupRef = useRef<THREE.Group>(null);
  const playerPos = useRef(new THREE.Vector3(0, 0, 5.2));
  const playerYaw = useRef(Math.PI);
  const velY = useRef(0);
  const grounded = useRef(true);
  const camYaw = useRef(0);
  const camPitch = useRef(0.28);
  const dragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const keys = useRef<Record<string, boolean>>({});
  const lastNearRef = useRef<HubInteractionTarget>(null);

  const [animState, setAnimState] = useState({ moving: false, sprinting: false, jumping: false });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      keys.current[code] = true;
      if (code === 'Space' && grounded.current) {
        velY.current = 7.4;
        grounded.current = false;
      }
      if (code === 'KeyE' && lastNearRef.current) {
        onInteract(lastNearRef.current);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    const dom = gl.domElement;
    const onDown = (e: PointerEvent) => {
      dragging.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging.current) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      camYaw.current -= dx * 0.0055;
      camPitch.current = Math.max(0.12, Math.min(0.82, camPitch.current + dy * 0.004));
    };
    const onUp = () => {
      dragging.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl, onInteract]);

  const moveVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    let forward = 0;
    let right = 0;
    if (keys.current['KeyW'] || keys.current['ArrowUp']) forward += 1;
    if (keys.current['KeyS'] || keys.current['ArrowDown']) forward -= 1;
    if (keys.current['KeyD'] || keys.current['ArrowRight']) right += 1;
    if (keys.current['KeyA'] || keys.current['ArrowLeft']) right -= 1;

    const moving = forward !== 0 || right !== 0;
    const sprinting = Boolean(keys.current['ShiftLeft'] || keys.current['ShiftRight']);
    const speed = sprinting ? 9.5 : 6.0;

    if (moving) {
      const sin = Math.sin(camYaw.current);
      const cos = Math.cos(camYaw.current);
      moveVec.set(-sin * forward + cos * right, 0, -cos * forward - sin * right).normalize();
      playerPos.current.x += moveVec.x * speed * dt;
      playerPos.current.z += moveVec.z * speed * dt;

      const distFromCenter = Math.hypot(playerPos.current.x, playerPos.current.z);
      const maxRadius = 13.5;
      if (distFromCenter > maxRadius) {
        playerPos.current.x = (playerPos.current.x / distFromCenter) * maxRadius;
        playerPos.current.z = (playerPos.current.z / distFromCenter) * maxRadius;
      }

      const targetYaw = Math.atan2(moveVec.x, moveVec.z);
      let diff = targetYaw - playerYaw.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerYaw.current += diff * Math.min(1, dt * 12);
    }

    if (!grounded.current) {
      velY.current -= 19.5 * dt;
      playerPos.current.y += velY.current * dt;
      if (playerPos.current.y <= 0) {
        playerPos.current.y = 0;
        velY.current = 0;
        grounded.current = true;
      }
    }

    if (playerGroupRef.current) {
      playerGroupRef.current.position.copy(playerPos.current);
      playerGroupRef.current.rotation.y = playerYaw.current;
    }

    if (
      animState.moving !== moving ||
      animState.sprinting !== sprinting ||
      animState.jumping !== !grounded.current
    ) {
      setAnimState({ moving, sprinting, jumping: !grounded.current });
    }

    const camDist = 6.2;
    const camHeight = 2.3 + Math.sin(camPitch.current) * 3.6;
    const horiz = Math.cos(camPitch.current) * camDist;
    const desiredCam = new THREE.Vector3(
      playerPos.current.x + Math.sin(camYaw.current) * horiz,
      playerPos.current.y + camHeight,
      playerPos.current.z + Math.cos(camYaw.current) * horiz
    );
    camera.position.lerp(desiredCam, Math.min(1, dt * 8));
    camera.lookAt(playerPos.current.x, playerPos.current.y + 1.45, playerPos.current.z - 1.2);

    let near: HubInteractionTarget = null;
    const flatPlayer = new THREE.Vector2(playerPos.current.x, playerPos.current.z);
    if (flatPlayer.distanceTo(new THREE.Vector2(PORTAL_POS.x, PORTAL_POS.z)) < 4.5) {
      near = 'typing_speedway';
    } else if (flatPlayer.distanceTo(new THREE.Vector2(ACADEMY_POS.x, ACADEMY_POS.z)) < 6.2) {
      near = 'mission_board';
    } else if (flatPlayer.distanceTo(new THREE.Vector2(AVATAR_BAY_POS.x, AVATAR_BAY_POS.z)) < 3.6) {
      near = 'avatar_bay';
    }

    if (near !== lastNearRef.current) {
      lastNearRef.current = near;
      onNearTargetChange(near);
    }
  });

  return (
    <>
      <NebulaSky radius={130} base="#060A18" colorA="#4A2585" colorB="#126092" colorC="#9D4EDD" />
      <fog attach="fog" args={['#0B1020', 34, 105]} />

      <NeonEnvironment />
      <ambientLight intensity={0.55} color="#DBEAFE" />
      <hemisphereLight args={['#7DD3FC', '#1E1B4B', 0.65]} />
      <directionalLight
        position={[12, 20, 12]}
        intensity={1.35}
        color="#FFFBEB"
        castShadow={graphicsPreset !== 'low'}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[0, 3.2, -9.0]} intensity={2.6} distance={16} color="#36D5F2" />
      <pointLight position={[7.4, 4.5, -6.2]} intensity={2.2} distance={16} color="#8057E5" />

      {graphicsPreset !== 'low' && (
        <Sparkles count={80} scale={[28, 10, 28]} size={3.2} speed={0.35} color="#36D5F2" />
      )}

      {/* Main Sculpted Floating Island */}
      <group>
        {/* Faceted Rocky Cliff Underside */}
        <mesh position={[0, -5.6, 0]}>
          <coneGeometry args={[15.2, 11.5, 11]} />
          <meshStandardMaterial color="#252C48" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[-5.2, -5.2, 2.5]} rotation={[0.15, 0.4, -0.2]}>
          <dodecahedronGeometry args={[4.4, 0]} />
          <meshStandardMaterial color="#1E253E" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[5.8, -5.3, 1.8]} rotation={[-0.1, -0.5, 0.2]}>
          <dodecahedronGeometry args={[4.2, 0]} />
          <meshStandardMaterial color="#1E253E" roughness={0.92} flatShading />
        </mesh>

        {/* Lush Island Grass Top */}
        <mesh position={[0, -0.32, 0]} receiveShadow>
          <cylinderGeometry args={[15.0, 14.5, 0.68, 18]} />
          <meshStandardMaterial color="#34B85E" roughness={0.8} flatShading />
        </mesh>

        {/* Paved Cream-Stone Main Walkway + Raised Stone Curbs */}
        <mesh position={[0, 0.035, 0.2]} receiveShadow>
          <boxGeometry args={[3.1, 0.09, 17.6]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.55} />
        </mesh>
        <mesh position={[-1.65, 0.08, 0.2]} receiveShadow>
          <boxGeometry args={[0.24, 0.16, 17.6]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
        </mesh>
        <mesh position={[1.65, 0.08, 0.2]} receiveShadow>
          <boxGeometry args={[0.24, 0.16, 17.6]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
        </mesh>

        {/* Side Stone Path to Avatar Bay */}
        <mesh position={[-3.8, 0.03, -3.8]} rotation={[0, 0.42, 0]} receiveShadow>
          <boxGeometry args={[6.8, 0.07, 1.9]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.65} />
        </mesh>

        {/* Energy Waterfall Cascading Off Island Edge */}
        {graphicsPreset !== 'low' && (
          <EnergyWaterfall
            position={[-12.8, -5.2, -5.5]}
            rotation={[0, 0.55, 0]}
            width={3.2}
            height={11.5}
            color="#36D5F2"
          />
        )}
      </group>

      {/* Landmarks & Interactive Portals */}
      <TypingSpeedwayPortal
        isNear={lastNearRef.current === 'typing_speedway'}
        onEnter={() => onInteract('typing_speedway')}
      />
      <AcademyDome onOpenMissions={() => onInteract('mission_board')} />
      <AvatarCustomizerPod onOpenAvatar={() => onInteract('avatar_bay')} />

      {/* Hexagonal Crystal Clusters & Low-Poly Trees */}
      <CrystalCluster position={[-4.4, 0, -7.6]} color="#36D5F2" scale={1.35} count={5} seed={11} glow={2.1} />
      <CrystalCluster position={[4.4, 0, -7.6]} color="#36D5F2" scale={1.4} count={5} seed={22} glow={2.1} />
      <CrystalCluster position={[-9.6, 0, 2.2]} color="#9D5CFF" scale={1.15} count={4} seed={33} glow={1.9} />
      <CrystalCluster position={[9.4, 0, 3.5]} color="#9D5CFF" scale={1.2} count={4} seed={44} glow={1.9} />

      <LowPolyTree position={[-5.6, 0, -9.4]} scale={1.28} />
      <LowPolyTree position={[10.8, 1.35, -5.8]} scale={1.08} />
      <LowPolyTree position={[-10.4, 0, -1.5]} scale={1.1} />
      <LowPolyTree position={[6.8, 0, 7.2]} scale={1.2} />
      <LowPolyTree position={[-6.5, 0, 7.6]} scale={1.12} />

      {/* Distant Floating Islands */}
      <DistantIsland position={[-22, 4, -22]} scale={1.2} />
      <DistantIsland position={[25, 3.2, -19]} scale={1.1} />
      <DistantIsland position={[-19, -1, 14]} scale={0.85} />

      {/* Third-Person Player */}
      <group ref={playerGroupRef} position={[0, 0, 5.2]}>
        <ExplorerAvatar3D
          config={avatar}
          isMoving={animState.moving}
          isSprinting={animState.sprinting}
          isJumping={animState.jumping}
          scale={1.08}
        />
      </group>

      <PostFX preset={graphicsPreset} bloomIntensity={1.15} />
    </>
  );
}

export const FloatingIslandScene: React.FC<FloatingIslandSceneProps> = ({
  avatar,
  graphicsPreset,
  onNearTargetChange,
  onInteract,
  onWebglLost,
}) => {
  const dpr: [number, number] =
    graphicsPreset === 'low' ? [0.85, 1] : graphicsPreset === 'medium' ? [1, 1.35] : [1, 1.75];

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 52, near: 0.1, far: 170, position: [0, 3.8, 11.4] }}
      gl={{ antialias: graphicsPreset !== 'low', toneMapping: THREE.NoToneMapping }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onWebglLost?.();
        });
      }}
    >
      <React.Suspense fallback={null}>
        <HubWorldInner
          avatar={avatar}
          graphicsPreset={graphicsPreset}
          onNearTargetChange={onNearTargetChange}
          onInteract={onInteract}
        />
      </React.Suspense>
    </Canvas>
  );
};
