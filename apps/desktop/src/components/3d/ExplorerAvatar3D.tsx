import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AvatarConfig } from '@quasar/shared-contracts';

interface ExplorerAvatar3DProps {
  config: AvatarConfig;
  isMoving?: boolean;
  isSprinting?: boolean;
  isJumping?: boolean;
  celebrating?: boolean;
  scale?: number;
}

/**
 * Smooth, rounded stylized 3D Explorer character (Boy & Girl rigs)
 * with expressive eyes, sculpted hair (zero Z-fighting), futuristic academy space-suit,
 * glowing trims, and bone-socket headgear/backpacks.
 */
export const ExplorerAvatar3D: React.FC<ExplorerAvatar3DProps> = ({
  config,
  isMoving = false,
  isSprinting = false,
  isJumping = false,
  celebrating = false,
  scale = 1,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const speed = isSprinting ? 12 : 8.2;
    const swing = isMoving ? (isSprinting ? 0.72 : 0.48) : 0;

    if (leftLegRef.current && rightLegRef.current) {
      if (isJumping) {
        leftLegRef.current.rotation.x = -0.35;
        rightLegRef.current.rotation.x = 0.25;
      } else {
        leftLegRef.current.rotation.x = Math.sin(t * speed) * swing;
        rightLegRef.current.rotation.x = -Math.sin(t * speed) * swing;
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (celebrating) {
        leftArmRef.current.rotation.z = 2.4 + Math.sin(t * 7) * 0.25;
        rightArmRef.current.rotation.z = -2.4 - Math.sin(t * 7) * 0.25;
      } else if (isJumping) {
        leftArmRef.current.rotation.x = -0.6;
        rightArmRef.current.rotation.x = -0.6;
        leftArmRef.current.rotation.z = 0.25;
        rightArmRef.current.rotation.z = -0.25;
      } else {
        leftArmRef.current.rotation.x = -Math.sin(t * speed) * swing * 0.85;
        rightArmRef.current.rotation.x = Math.sin(t * speed) * swing * 0.85;
        leftArmRef.current.rotation.z = 0.14 + Math.sin(t * 2) * 0.03;
        rightArmRef.current.rotation.z = -0.14 - Math.sin(t * 2) * 0.03;
      }
    }

    if (headRef.current) {
      headRef.current.rotation.y = isMoving ? 0 : Math.sin(t * 1.3) * 0.11;
      headRef.current.rotation.z = isMoving ? 0 : Math.sin(t * 0.9) * 0.03;
    }

    if (wingsRef.current) {
      wingsRef.current.rotation.y = Math.sin(t * 3.5) * 0.06;
      wingsRef.current.scale.setScalar(1 + Math.sin(t * 4) * 0.04);
    }

    if (rootRef.current && !isMoving && !isJumping) {
      rootRef.current.position.y = Math.sin(t * 2.3) * 0.022;
    } else if (rootRef.current) {
      rootRef.current.position.y = 0;
    }
  });

  const suitWhite = '#F1F5FF';
  const accent = config.accentColor || '#36D5F2';
  const isGirl = config.base === 'girl';
  const trimGold = isGirl ? '#FFB547' : accent;

  return (
    <group ref={rootRef} scale={scale}>
      {/* Neck */}
      <mesh position={[0, 1.36, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.085, 0.14, 16]} />
        <meshStandardMaterial color={config.skinTone} roughness={0.55} />
      </mesh>
      {/* Suit Collar Ring */}
      <mesh position={[0, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.125, 0.032, 12, 24]} />
        <meshStandardMaterial color={trimGold} metalness={0.5} roughness={0.25} />
      </mesh>

      {/* Sculpted Rounded Torso */}
      <mesh position={[0, 1.05, 0]} scale={[1.05, 1, 0.78]} castShadow>
        <cylinderGeometry args={[isGirl ? 0.195 : 0.215, isGirl ? 0.16 : 0.175, 0.52, 20]} />
        <meshStandardMaterial color={config.primaryColor} roughness={0.32} metalness={0.22} />
      </mesh>

      {/* White Center V-Panel on Explorer Suit */}
      <mesh position={[0, 1.06, 0.085]} scale={[0.68, 0.95, 0.55]} castShadow>
        <cylinderGeometry args={[0.16, 0.11, 0.48, 16]} />
        <meshStandardMaterial color={suitWhite} roughness={0.3} metalness={0.15} />
      </mesh>

      {/* Glowing Chest Core Emblem */}
      <mesh position={[0, 1.15, 0.178]} rotation={[0, 0, Math.PI / 4]}>
        <octahedronGeometry args={[0.055, 0]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>

      {/* Futuristic Utility Belt */}
      <mesh position={[0, 0.8, 0]} scale={[1.06, 1, 0.82]}>
        <cylinderGeometry args={[0.18, 0.185, 0.085, 20]} />
        <meshStandardMaterial color="#171D38" roughness={0.4} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.8, 0.155]}>
        <boxGeometry args={[0.09, 0.065, 0.03]} />
        <meshStandardMaterial
          color="#FFB547"
          emissive="#FFB547"
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </mesh>

      {/* Pelvis / Hip Joint */}
      <mesh position={[0, 0.72, 0]} scale={[1.02, 0.65, 0.78]}>
        <sphereGeometry args={[0.18, 18, 14]} />
        <meshStandardMaterial color={config.primaryColor} roughness={0.35} />
      </mesh>

      {/* ==================== SMOOTH STYLIZED HEAD ==================== */}
      <group ref={headRef} position={[0, 1.62, 0]}>
        {/* Rounded Head Sphere (zero sharp cube corners!) */}
        <mesh scale={[1.0, 1.05, 0.96]} castShadow>
          <sphereGeometry args={[0.22, 32, 28]} />
          <meshStandardMaterial color={config.skinTone} roughness={0.52} metalness={0.04} />
        </mesh>

        {/* Rounded Ears */}
        <mesh position={[-0.215, -0.01, -0.01]} scale={[0.45, 0.75, 0.55]}>
          <sphereGeometry args={[0.06, 14, 12]} />
          <meshStandardMaterial color={config.skinTone} roughness={0.55} />
        </mesh>
        <mesh position={[0.215, -0.01, -0.01]} scale={[0.45, 0.75, 0.55]}>
          <sphereGeometry args={[0.06, 14, 12]} />
          <meshStandardMaterial color={config.skinTone} roughness={0.55} />
        </mesh>

        {/* Expressive Glossy 3D Eyes */}
        {[-0.076, 0.076].map((xEye, idx) => (
          <group key={idx} position={[xEye, 0.022, 0.192]} rotation={[0, xEye < 0 ? -0.16 : 0.16, 0]}>
            {/* Sclera */}
            <mesh scale={[1, 1.12, 0.45]}>
              <sphereGeometry args={[0.042, 18, 16]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
            </mesh>
            {/* Warm Iris */}
            <mesh position={[0, 0, 0.014]} scale={[1, 1.08, 0.35]}>
              <sphereGeometry args={[0.027, 16, 14]} />
              <meshStandardMaterial color="#4A2511" roughness={0.18} />
            </mesh>
            {/* Pupil */}
            <mesh position={[0, 0, 0.021]} scale={[1, 1.05, 0.25]}>
              <sphereGeometry args={[0.016, 14, 12]} />
              <meshBasicMaterial color="#070913" />
            </mesh>
            {/* Specular Catchlight */}
            <mesh position={[0.009, 0.011, 0.025]}>
              <sphereGeometry args={[0.0065, 10, 10]} />
              <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
            </mesh>
            {/* Eyebrow */}
            <mesh
              position={[0, 0.062, 0.004]}
              rotation={[0, 0, xEye < 0 ? 0.08 : -0.08]}
            >
              <capsuleGeometry args={[0.011, 0.048, 6, 10]} />
              <meshStandardMaterial color={config.hairColor} roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Cute Button Nose */}
        <mesh position={[0, -0.022, 0.214]} scale={[0.9, 0.78, 0.85]}>
          <sphereGeometry args={[0.024, 14, 12]} />
          <meshStandardMaterial color={config.skinTone} roughness={0.5} />
        </mesh>

        {/* Friendly Curved Smile */}
        <mesh position={[0, -0.068, 0.196]} rotation={[0.15, 0, Math.PI]}>
          <torusGeometry args={[0.042, 0.0085, 8, 20, Math.PI * 0.85]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
        </mesh>

        {/* ==================== SCULPTED HAIR (STRICTLY OUTSIDE HEAD — ZERO Z-FIGHTING) ==================== */}
        {isGirl ? (
          <group>
            {/* Base hairline cap cleanly outside head radius */}
            <mesh position={[0, 0.04, -0.02]} scale={[1.04, 1.04, 1.02]}>
              <sphereGeometry args={[0.226, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color={config.hairColor} roughness={0.85} />
            </mesh>
            {/* Lush Volumetric Curly Afro-Crown Puffs */}
            {[
              [0, 0.22, 0.02, 0.125],
              [-0.13, 0.2, 0.02, 0.115],
              [0.13, 0.2, 0.02, 0.115],
              [-0.21, 0.11, -0.02, 0.11],
              [0.21, 0.11, -0.02, 0.11],
              [-0.16, 0.16, -0.12, 0.115],
              [0.16, 0.16, -0.12, 0.115],
              [0, 0.19, -0.14, 0.125],
              [-0.08, 0.25, -0.05, 0.11],
              [0.08, 0.25, -0.05, 0.11],
            ].map(([hx, hy, hz, hr], i) => (
              <mesh key={i} position={[hx, hy, hz]} castShadow>
                <sphereGeometry args={[hr, 16, 14]} />
                <meshStandardMaterial color={config.hairColor} roughness={0.88} />
              </mesh>
            ))}
          </group>
        ) : (
          <group>
            {/* Clean sculpted fade cap sitting strictly outside head radius */}
            <mesh position={[0, 0.035, -0.015]} scale={[1.03, 1.02, 1.02]}>
              <sphereGeometry args={[0.225, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color={config.hairColor} roughness={0.86} />
            </mesh>
            {/* Sculpted textured top fade volume */}
            <mesh position={[0, 0.185, 0.015]} scale={[0.92, 0.52, 0.92]} castShadow>
              <sphereGeometry args={[0.215, 22, 16]} />
              <meshStandardMaterial color={config.hairColor} roughness={0.88} />
            </mesh>
          </group>
        )}

        {/* ==================== HEADGEAR SOCKET ==================== */}
        {config.headgear === 'cyber_visor' && (
          <group position={[0, 0.045, 0.02]}>
            <mesh rotation={[0, -Math.PI * 0.36, 0]}>
              <cylinderGeometry
                args={[0.242, 0.242, 0.095, 24, 1, true, 0, Math.PI * 0.72]}
              />
              <meshStandardMaterial
                color="#36D5F2"
                emissive="#36D5F2"
                emissiveIntensity={1.6}
                transparent
                opacity={0.78}
                roughness={0.1}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            {/* Side Visor Ear Pods */}
            <mesh position={[-0.228, 0, 0.05]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.04, 14]} />
              <meshStandardMaterial color="#8057E5" emissive="#8057E5" emissiveIntensity={1.4} />
            </mesh>
            <mesh position={[0.228, 0, 0.05]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.04, 14]} />
              <meshStandardMaterial color="#8057E5" emissive="#8057E5" emissiveIntensity={1.4} />
            </mesh>
          </group>
        )}

        {config.headgear === 'explorer_cap' && (
          <group position={[0, 0.15, 0.01]} rotation={[-0.1, 0, 0]}>
            <mesh>
              <sphereGeometry args={[0.238, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
              <meshStandardMaterial color="#8057E5" roughness={0.38} />
            </mesh>
            <mesh position={[0, 0.01, 0.17]} rotation={[0.12, 0, 0]} scale={[1.05, 0.18, 0.85]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 20]} />
              <meshStandardMaterial color={suitWhite} roughness={0.35} />
            </mesh>
          </group>
        )}

        {config.headgear === 'star_crown' && (
          <group position={[0, 0.31, 0]} rotation={[0.12, 0, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.21, 0.022, 12, 28]} />
              <meshStandardMaterial
                color="#FFB547"
                emissive="#FFB547"
                emissiveIntensity={2.2}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0.055, 0.2]}>
              <octahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial
                color="#36D5F2"
                emissive="#36D5F2"
                emissiveIntensity={2.6}
                toneMapped={false}
              />
            </mesh>
          </group>
        )}
      </group>

      {/* ==================== BACKPACK SOCKET ==================== */}
      {config.backpack === 'scout_pack' && (
        <group position={[0, 1.07, -0.19]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.13, 0.16, 10, 16]} />
            <meshStandardMaterial color={suitWhite} roughness={0.3} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.02, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.065, 0.018, 10, 20]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {config.backpack === 'star_jetpack' && (
        <group position={[0, 1.08, -0.21]}>
          {[-0.11, 0.11].map((jx, idx) => (
            <group key={idx} position={[jx, 0, 0]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.075, 0.24, 10, 16]} />
                <meshStandardMaterial color={suitWhite} metalness={0.35} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.079, 0.079, 0.07, 16]} />
                <meshStandardMaterial color="#8057E5" roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.24, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.058, 0.18, 12]} />
                <meshBasicMaterial color="#36D5F2" toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {config.backpack === 'holo_wings' && (
        <group ref={wingsRef} position={[0, 1.14, -0.17]}>
          {[-1, 1].map((side) => (
            <group key={side}>
              {[0, 1, 2].map((feather) => (
                <mesh
                  key={feather}
                  position={[
                    side * (0.28 + feather * 0.12),
                    0.12 - feather * 0.09,
                    -0.04,
                  ]}
                  rotation={[0, side * -0.22, side * (0.35 - feather * 0.22)]}
                >
                  <boxGeometry args={[0.42 - feather * 0.06, 0.09, 0.02]} />
                  <meshBasicMaterial
                    color="#36D5F2"
                    transparent
                    opacity={0.85 - feather * 0.12}
                    blending={THREE.AdditiveBlending}
                    toneMapped={false}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* ==================== SMOOTH ROUNDED ARMS ==================== */}
      <group ref={leftArmRef} position={[-0.27, 1.24, 0]}>
        {/* Shoulder Pauldron */}
        <mesh>
          <sphereGeometry args={[0.088, 14, 12]} />
          <meshStandardMaterial color={suitWhite} roughness={0.3} />
        </mesh>
        {/* Sleeve */}
        <mesh position={[0, -0.19, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.26, 8, 14]} />
          <meshStandardMaterial color={config.primaryColor} roughness={0.35} />
        </mesh>
        {/* Glowing Wrist Cuff */}
        <mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.066, 0.014, 8, 18]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
        {/* Rounded Glove */}
        <mesh position={[0, -0.41, 0]}>
          <sphereGeometry args={[0.068, 14, 12]} />
          <meshStandardMaterial color={suitWhite} roughness={0.35} />
        </mesh>
      </group>

      <group ref={rightArmRef} position={[0.27, 1.24, 0]}>
        <mesh>
          <sphereGeometry args={[0.088, 14, 12]} />
          <meshStandardMaterial color={suitWhite} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.19, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.26, 8, 14]} />
          <meshStandardMaterial color={config.primaryColor} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.066, 0.014, 8, 18]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.41, 0]}>
          <sphereGeometry args={[0.068, 14, 12]} />
          <meshStandardMaterial color={suitWhite} roughness={0.35} />
        </mesh>
      </group>

      {/* ==================== SMOOTH ROUNDED LEGS & SPACE BOOTS ==================== */}
      {[-0.105, 0.105].map((lx, idx) => (
        <group key={idx} ref={idx === 0 ? leftLegRef : rightLegRef} position={[lx, 0.68, 0]}>
          {/* Thigh & Shin */}
          <mesh position={[0, -0.22, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.3, 8, 16]} />
            <meshStandardMaterial color={config.primaryColor} roughness={0.36} />
          </mesh>
          {/* Knee Pad */}
          <mesh position={[0, -0.22, 0.068]}>
            <sphereGeometry args={[0.045, 12, 10]} />
            <meshStandardMaterial color="#171D38" roughness={0.4} />
          </mesh>
          {/* Space Boot Cuff */}
          <mesh position={[0, -0.42, 0]}>
            <cylinderGeometry args={[0.088, 0.094, 0.22, 16]} />
            <meshStandardMaterial color={suitWhite} roughness={0.3} metalness={0.2} />
          </mesh>
          {/* Glowing Boot Trim Ring */}
          <mesh position={[0, -0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.088, 0.014, 8, 20]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
          {/* Rounded Boot Foot */}
          <mesh position={[0, -0.54, 0.035]} scale={[0.95, 0.62, 1.35]} castShadow>
            <sphereGeometry args={[0.098, 16, 12]} />
            <meshStandardMaterial color={suitWhite} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
