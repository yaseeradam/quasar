import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleId } from '@quasar/shared-contracts';
import { GlowDisc } from './fx';

interface HoverRacer3DProps {
  vehicleId: VehicleId;
  primaryColor?: string;
  accentColor?: string;
  boosting?: boolean;
  bankAngle?: number;
  scale?: number;
}

/**
 * Sleek, beveled futuristic low-poly hover-racer crafted with extruded aero profiles,
 * swept wings, reflective cockpit canopy, side engine pods, and additive plasma plumes.
 */
export const HoverRacer3D: React.FC<HoverRacer3DProps> = ({
  vehicleId,
  primaryColor,
  accentColor = '#36D5F2',
  boosting = false,
  bankAngle = 0,
  scale = 1,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const plumeLeftRef = useRef<THREE.Group>(null);
  const plumeRightRef = useRef<THREE.Group>(null);

  const hullColor =
    primaryColor ??
    (vehicleId === 'nova_bolt'
      ? '#F1F5F9'
      : vehicleId === 'nebula_wing'
        ? '#7C4DFF'
        : '#FFB547');

  const secondaryColor =
    vehicleId === 'nova_bolt'
      ? '#1E293B'
      : vehicleId === 'nebula_wing'
        ? '#2A1B5E'
        : '#291D12';

  // Sculpted tapered dart hull (top-down silhouette extruded thin, zero blocky rear!)
  const fuselageGeo = useMemo(() => {
    const s = new THREE.Shape();
    // Top-down silhouette: x = width, y = length (-y is nose, +y is tail)
    s.moveTo(0, -1.95); // sharp nose tip
    s.lineTo(0.34, -0.95);
    s.lineTo(0.56, 0.25);
    s.lineTo(0.46, 1.15);
    s.lineTo(0.18, 1.32); // tapered center notch between thrusters
    s.lineTo(0, 1.08);
    s.lineTo(-0.18, 1.32);
    s.lineTo(-0.46, 1.15);
    s.lineTo(-0.56, 0.25);
    s.lineTo(-0.34, -0.95);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.22,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.09,
      bevelThickness: 0.11,
    });
    geo.center();
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Swept delta wing geometry
  const leftWingGeo = useMemo(() => {
    const s = new THREE.Shape();
    if (vehicleId === 'nebula_wing') {
      // Wide forward-swept sci-fi aero wing
      s.moveTo(0, -0.5);
      s.lineTo(-1.25, 0.35);
      s.lineTo(-1.15, 0.95);
      s.lineTo(0, 0.85);
    } else if (vehicleId === 'solar_drift') {
      // Aggressive twin-interceptor blade wing
      s.moveTo(0, -0.85);
      s.lineTo(-1.05, 0.15);
      s.lineTo(-0.85, 1.05);
      s.lineTo(0, 0.75);
    } else {
      // Nova Bolt classic sleek delta wing
      s.moveTo(0, -0.65);
      s.lineTo(-1.15, 0.55);
      s.lineTo(-0.95, 1.05);
      s.lineTo(0, 0.85);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, [vehicleId]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.position.y = 0.46 + Math.sin(t * 5.4) * 0.045;
      rootRef.current.rotation.z = THREE.MathUtils.lerp(
        rootRef.current.rotation.z,
        bankAngle + Math.sin(t * 2.7) * 0.025,
        Math.min(1, delta * 8)
      );
      rootRef.current.rotation.x = boosting ? 0.035 : 0.01;
    }

    const pulse = (boosting ? 1.65 : 1.05) + Math.sin(t * 34) * 0.16;
    if (plumeLeftRef.current) plumeLeftRef.current.scale.set(1, 1, pulse);
    if (plumeRightRef.current) plumeRightRef.current.scale.set(1, 1, pulse);
  });

  return (
    <group ref={rootRef} scale={scale}>
      {/* Hover Underglow */}
      <GlowDisc color={accentColor} size={2.9} opacity={boosting ? 0.85 : 0.55} position={[0, -0.34, 0.1]} />

      {/* Main Sculpted Fuselage */}
      <mesh geometry={fuselageGeo} castShadow receiveShadow>
        <meshStandardMaterial color={hullColor} roughness={0.22} metalness={0.45} />
      </mesh>

      {/* Dark Navy Nose Stripe / Spine */}
      <mesh position={[0, 0.21, -0.55]} rotation={[0.14, 0, 0]} castShadow>
        <boxGeometry args={[0.42, 0.09, 1.35]} />
        <meshStandardMaterial color={secondaryColor} roughness={0.3} metalness={0.5} />
      </mesh>

      {/* Sleek Teardrop Glass Canopy */}
      <mesh position={[0, 0.27, -0.18]} scale={[0.56, 0.34, 1.15]}>
        <sphereGeometry args={[0.62, 20, 16]} />
        <meshStandardMaterial color="#070B19" roughness={0.08} metalness={0.92} envMapIntensity={1.6} />
      </mesh>

      {/* Glowing Front Intake Vents (matches preview!) */}
      <mesh position={[-0.24, -0.02, -1.52]} rotation={[0.2, 0.18, 0]}>
        <boxGeometry args={[0.22, 0.08, 0.18]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.24, -0.02, -1.52]} rotation={[0.2, -0.18, 0]}>
        <boxGeometry args={[0.22, 0.08, 0.18]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>

      {/* Left & Right Swept Aero Wings */}
      <mesh geometry={leftWingGeo} position={[-0.36, 0.02, 0.1]} rotation={[0, 0, -0.06]} castShadow>
        <meshStandardMaterial color={hullColor} roughness={0.25} metalness={0.4} />
      </mesh>
      <mesh
        geometry={leftWingGeo}
        position={[0.36, 0.02, 0.1]}
        rotation={[0, 0, 0.06]}
        scale={[-1, 1, 1]}
        castShadow
      >
        <meshStandardMaterial color={hullColor} roughness={0.25} metalness={0.4} />
      </mesh>

      {/* Glowing Wingtip Neon Strips */}
      <mesh position={[-1.36, 0.0, 0.68]} rotation={[0, 0.24, 0]}>
        <boxGeometry args={[0.08, 0.06, 0.72]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[1.36, 0.0, 0.68]} rotation={[0, -0.24, 0]}>
        <boxGeometry args={[0.08, 0.06, 0.72]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>

      {/* Vertical Stabilizer Fins */}
      <mesh
        position={[-0.58, 0.26, 0.85]}
        rotation={[0.25, 0, vehicleId === 'solar_drift' ? -0.32 : -0.18]}
        castShadow
      >
        <boxGeometry args={[0.07, 0.46, 0.68]} />
        <meshStandardMaterial color={secondaryColor} roughness={0.3} metalness={0.55} />
      </mesh>
      <mesh
        position={[0.58, 0.26, 0.85]}
        rotation={[0.25, 0, vehicleId === 'solar_drift' ? 0.32 : 0.18]}
        castShadow
      >
        <boxGeometry args={[0.07, 0.46, 0.68]} />
        <meshStandardMaterial color={secondaryColor} roughness={0.3} metalness={0.55} />
      </mesh>

      {/* Side Engine Nacelles + Twin Thrusters */}
      {[-0.42, 0.42].map((xPos, idx) => (
        <group key={idx} position={[xPos, -0.02, 0.55]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.21, 0.24, 1.35, 14]} />
            <meshStandardMaterial color={secondaryColor} roughness={0.3} metalness={0.65} />
          </mesh>
          {/* Glowing Thruster Ring */}
          <mesh position={[0, 0, 0.7]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.19, 0.035, 10, 20]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
          {/* Bright Thruster Core Disc */}
          <mesh position={[0, 0, 0.71]}>
            <circleGeometry args={[0.17, 16]} />
            <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
          </mesh>

          {/* Layered Additive Plasma Plume */}
          <group ref={idx === 0 ? plumeLeftRef : plumeRightRef} position={[0, 0, 0.72]}>
            <mesh position={[0, 0, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.2, 1.15, 14, 1, true]} />
              <meshBasicMaterial
                color={accentColor}
                transparent
                opacity={0.72}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.11, 0.72, 12]} />
              <meshBasicMaterial
                color="#FFFFFF"
                transparent
                opacity={0.92}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
};
