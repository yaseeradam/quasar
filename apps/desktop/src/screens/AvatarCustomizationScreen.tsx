import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Check, Lock, Sparkles } from 'lucide-react';
import {
  COSMETIC_ITEMS,
  type AvatarBaseType,
  type AvatarConfig,
  type BackpackId,
  type HeadgearId,
  type StudentProfile,
} from '@quasar/shared-contracts';
import { ExplorerAvatar3D } from '../components/3d/ExplorerAvatar3D';
import { GlowDisc, NebulaSky, NeonEnvironment, PostFX } from '../components/3d/fx';
import { QuasarLogo } from '../components/QuasarLogo';
import { quasarAudio } from '../lib/audio';

interface AvatarCustomizationScreenProps {
  student: StudentProfile;
  onSaveAndEnter: (avatar: AvatarConfig) => Promise<void>;
  onCancel?: () => void;
}

const UNIFORM_COLORS = [
  { name: 'Explorer Blue', hex: '#2563EB' },
  { name: 'Nebula Purple', hex: '#8057E5' },
  { name: 'Stellar Cyan', hex: '#0EA5E9' },
  { name: 'Emerald Nova', hex: '#10B981' },
  { name: 'Solar Gold', hex: '#D97706' },
];

const SKIN_TONES = ['#5C3824', '#7C4D34', '#A66E4E', '#D19A72', '#F0C6A8'];
const HAIR_COLORS = ['#1E1B2E', '#3B2314', '#6D4C41', '#1D4ED8', '#7C3AED'];

/**
 * Curved Futuristic Academy Observation Chamber behind the holographic pedestal
 * (frames panoramic starry nebula windows instead of a bare black void).
 */
function AcademyChamberBackdrop() {
  return (
    <group>
      {/* Reflective Dark Cosmic Chamber Floor */}
      <mesh position={[0, -1.16, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[14, 48]} />
        <meshStandardMaterial color="#0A0F22" roughness={0.18} metalness={0.75} />
      </mesh>

      {/* Curved Upper & Lower Hull Bulkheads Framing Space Observation Windows */}
      <mesh position={[0, 3.65, 0]} rotation={[0, Math.PI * 0.55, 0]}>
        <cylinderGeometry args={[7.8, 7.8, 1.4, 36, 1, true, 0, Math.PI * 0.9]} />
        <meshStandardMaterial color="#141C38" roughness={0.4} metalness={0.6} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, -0.45, 0]} rotation={[0, Math.PI * 0.55, 0]}>
        <cylinderGeometry args={[7.8, 7.8, 1.5, 36, 1, true, 0, Math.PI * 0.9]} />
        <meshStandardMaterial color="#141C38" roughness={0.4} metalness={0.6} side={THREE.BackSide} />
      </mesh>

      {/* Window Frame Neon Sill Strips */}
      <mesh position={[0, 2.94, 0]} rotation={[Math.PI / 2, 0, Math.PI * 0.55]}>
        <torusGeometry args={[7.72, 0.04, 10, 48, Math.PI * 0.9]} />
        <meshStandardMaterial color="#36D5F2" emissive="#36D5F2" emissiveIntensity={2.0} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, Math.PI * 0.55]}>
        <torusGeometry args={[7.72, 0.04, 10, 48, Math.PI * 0.9]} />
        <meshStandardMaterial color="#8057E5" emissive="#8057E5" emissiveIntensity={2.0} toneMapped={false} />
      </mesh>

      {/* Architectural Vertical Window Mullion Pillars */}
      {[-0.85, -0.28, 0.28, 0.85].map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(ang) * 7.65, 1.6, -Math.cos(ang) * 7.65]}
          rotation={[0, -ang, 0]}
        >
          <boxGeometry args={[0.42, 3.6, 0.35]} />
          <meshStandardMaterial color="#182242" roughness={0.35} metalness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

export const AvatarCustomizationScreen: React.FC<AvatarCustomizationScreenProps> = ({
  student,
  onSaveAndEnter,
  onCancel,
}) => {
  const [draft, setDraft] = useState<AvatarConfig>(student.avatar);
  const [tab, setTab] = useState<'explorer' | 'colors' | 'headgear' | 'backpack'>('explorer');
  const [saving, setSaving] = useState(false);

  const isUnlocked = (itemId: string, requiredXp: number) =>
    student.xp >= requiredXp || student.unlockedItems.includes(itemId);

  const handleSetBase = (base: AvatarBaseType) => {
    quasarAudio.click();
    setDraft((prev) => ({
      ...prev,
      base,
      primaryColor: base === 'boy' ? '#2563EB' : '#8057E5',
    }));
  };

  const handleSave = async () => {
    quasarAudio.portal();
    setSaving(true);
    try {
      await onSaveAndEnter(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0B1020] lg:flex-row">
      {/* Left 3D Observation Stage */}
      <div className="relative h-1/2 flex-1 lg:h-full">
        <div className="pointer-events-none absolute left-6 top-5 z-10 flex items-center gap-3">
          <QuasarLogo variant="compact" />
          <span className="rounded-full border border-[#36D5F2]/30 bg-[#171D38]/85 px-3 py-1 text-xs text-[#A8B3D1]">
            Drag to rotate explorer
          </span>
        </div>

        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.55, 3.55], fov: 38 }}
          gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
        >
          <React.Suspense fallback={null}>
          <NebulaSky radius={60} base="#060918" colorA="#4B258A" colorB="#125D8E" colorC="#C246C8" />
          <NeonEnvironment />
          <ambientLight intensity={0.65} color="#DBEAFE" />
          <directionalLight position={[3, 5, 4]} intensity={1.45} color="#FFFFFF" castShadow />
          <pointLight position={[-2.6, 1.6, 2.2]} intensity={2.0} color="#36D5F2" />
          <pointLight position={[2.6, 1.6, 2.0]} intensity={2.0} color="#8057E5" />

          <AcademyChamberBackdrop />

          {/* Glowing Holographic Pedestal + Hero Explorer Stage */}
          <group position={[0, -0.96, 0]}>
            <GlowDisc color="#8057E5" size={3.8} opacity={0.65} position={[0, -0.18, 0]} />
            <mesh position={[0, -0.06, 0]} receiveShadow>
              <cylinderGeometry args={[1.25, 1.48, 0.24, 36]} />
              <meshStandardMaterial color="#131B36" metalness={0.65} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.18, 0.038, 12, 48]} />
              <meshStandardMaterial
                color="#36D5F2"
                emissive="#36D5F2"
                emissiveIntensity={2.6}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.38, 0.032, 12, 48]} />
              <meshStandardMaterial
                color="#9D5CFF"
                emissive="#9D5CFF"
                emissiveIntensity={2.2}
                toneMapped={false}
              />
            </mesh>

            {/* Primary Customized Explorer */}
            <group position={[-0.36, 0.08, 0.14]} rotation={[0, 0.18, 0]}>
              <ExplorerAvatar3D config={draft} scale={1.08} />
            </group>

            {/* Companion Reference Explorer (mirrors opposite style like Preview Image 3!) */}
            <group position={[0.42, 0.08, -0.12]} rotation={[0, -0.25, 0]}>
              <ExplorerAvatar3D
                config={{
                  base: draft.base === 'boy' ? 'girl' : 'boy',
                  primaryColor: draft.base === 'boy' ? '#8057E5' : '#2563EB',
                  accentColor: '#36D5F2',
                  hairColor: '#2B1B17',
                  skinTone: '#8D583C',
                  headgear: draft.base === 'boy' ? 'cyber_visor' : 'none',
                  backpack: 'scout_pack',
                }}
                scale={1.02}
              />
            </group>
          </group>

          <OrbitControls
            target={[0, 0.12, 0]}
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 2.6}
            maxPolarAngle={Math.PI / 1.92}
          />
          <PostFX preset="medium" bloomIntensity={1.05} />
          </React.Suspense>
        </Canvas>
      </div>

      {/* Right Customization Panel */}
      <div className="glass-cosmic z-10 flex h-1/2 w-full flex-col justify-between p-6 lg:h-full lg:w-[440px] lg:border-l lg:border-[#36D5F2]/25">
        <div className="flex flex-col overflow-hidden">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-wide text-white">CUSTOMIZE AVATAR</h2>
              <p className="text-xs text-[#A8B3D1]">
                {student.displayName} •{' '}
                <span className="font-mono-stats text-[#36D5F2]">{student.xp} XP</span>
              </p>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#A8B3D1] hover:text-white"
              >
                Back
              </button>
            )}
          </div>

          {/* Tabs */}
          <div className="mb-5 grid grid-cols-4 gap-1.5 rounded-xl bg-[#0B1020]/80 p-1">
            {(
              [
                ['explorer', 'Explorer'],
                ['colors', 'Colors'],
                ['headgear', 'Headgear'],
                ['backpack', 'Backpack'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  quasarAudio.click();
                  setTab(id);
                }}
                className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-[#36D5F2]/20 text-[#36D5F2] ring-1 ring-[#36D5F2]/50'
                    : 'text-[#A8B3D1] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 space-y-5 overflow-y-auto pr-1">
            {tab === 'explorer' && (
              <>
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                    Reference Explorer Style
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSetBase('boy')}
                      className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                        draft.base === 'boy'
                          ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                          : 'border-white/10 bg-[#0B1020]/70 hover:border-white/30'
                      }`}
                    >
                      <div className="font-bold text-white">Boy Explorer</div>
                      <div className="mt-1 text-xs text-[#A8B3D1]">Blue & White Academy Suit</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetBase('girl')}
                      className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                        draft.base === 'girl'
                          ? 'border-[#8057E5] bg-[#8057E5]/20'
                          : 'border-white/10 bg-[#0B1020]/70 hover:border-white/30'
                      }`}
                    >
                      <div className="font-bold text-white">Girl Explorer</div>
                      <div className="mt-1 text-xs text-[#A8B3D1]">Purple & White Academy Suit</div>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                    Skin Tone
                  </div>
                  <div className="flex gap-2.5">
                    {SKIN_TONES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, skinTone: hex }))}
                        className={`h-9 w-9 cursor-pointer rounded-full border-2 transition ${
                          draft.skinTone === hex ? 'scale-110 border-[#36D5F2]' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Skin tone ${hex}`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                    Hair Color
                  </div>
                  <div className="flex gap-2.5">
                    {HAIR_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, hairColor: hex }))}
                        className={`h-9 w-9 cursor-pointer rounded-full border-2 transition ${
                          draft.hairColor === hex ? 'scale-110 border-[#36D5F2]' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Hair color ${hex}`}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'colors' && (
              <div className="space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                  Explorer Suit Primary Color
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {UNIFORM_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        quasarAudio.click();
                        setDraft((d) => ({ ...d, primaryColor: c.hex }));
                      }}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                        draft.primaryColor === c.hex
                          ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                          : 'border-white/10 bg-[#0B1020]/70 hover:border-white/30'
                      }`}
                    >
                      <span
                        className="h-6 w-6 rounded-full border border-white/40"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="text-xs font-semibold text-white">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(tab === 'headgear' || tab === 'backpack') && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) =>
                      tab === 'headgear' ? { ...d, headgear: 'none' } : { ...d, backpack: 'none' }
                    )
                  }
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
                    (tab === 'headgear' ? draft.headgear : draft.backpack) === 'none'
                      ? 'border-[#36D5F2] bg-[#36D5F2]/15 text-white'
                      : 'border-white/10 bg-[#0B1020]/70 text-[#A8B3D1]'
                  }`}
                >
                  <span>None</span>
                  {(tab === 'headgear' ? draft.headgear : draft.backpack) === 'none' && (
                    <Check className="h-4 w-4 text-[#36D5F2]" />
                  )}
                </button>

                <div className="grid grid-cols-1 gap-2.5">
                  {COSMETIC_ITEMS.filter((i) => i.category === tab).map((item) => {
                    const unlocked = isUnlocked(item.id, item.requiredXp);
                    const equipped =
                      tab === 'headgear' ? draft.headgear === item.id : draft.backpack === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          quasarAudio.click();
                          setDraft((d) =>
                            tab === 'headgear'
                              ? { ...d, headgear: item.id as HeadgearId }
                              : { ...d, backpack: item.id as BackpackId }
                          );
                        }}
                        className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                          equipped
                            ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                            : unlocked
                              ? 'cursor-pointer border-white/10 bg-[#0B1020]/75 hover:border-white/30'
                              : 'cursor-not-allowed border-white/5 bg-[#0B1020]/40 opacity-60'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2 font-bold text-white">
                            <span>{item.name}</span>
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.previewColor }}
                            />
                          </div>
                          <div className="mt-0.5 text-xs text-[#A8B3D1]">{item.description}</div>
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#43C98B]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#43C98B]">
                            {unlocked ? (
                              <>
                                <Sparkles className="h-3 w-3" /> Earned via XP
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3 text-[#FFB547]" />{' '}
                                <span className="text-[#FFB547]">{item.unlockRequirementLabel}</span>
                              </>
                            )}
                          </div>
                        </div>
                        {equipped && <Check className="h-5 w-5 text-[#36D5F2]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="glow-cyan mt-5 w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] py-3.5 text-sm font-bold tracking-wider text-white transition hover:opacity-95 disabled:opacity-50"
        >
          {saving ? 'SAVING AVATAR...' : 'ENTER QUASAR UNIVERSE'}
        </button>
      </div>
    </div>
  );
};
