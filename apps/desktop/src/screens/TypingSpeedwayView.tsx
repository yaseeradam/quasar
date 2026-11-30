import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Car,
  Flag,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  TRACKS,
  TYPING_PROMPTS,
  VEHICLES,
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  computeKeystrokeStats,
  createTypingSession,
  processKeystroke,
  type Assignment,
  type DesktopSettings,
  type StudentProfile,
  type TrackId,
  type TypingGameMode,
  type TypingPrompt,
  type TypingRaceResult,
  type TypingSessionState,
  type VehicleId,
} from '@quasar/shared-contracts';
import { HoverRacer3D } from '../components/3d/HoverRacer3D';
import { NeonEnvironment } from '../components/3d/fx';
import { SpeedwayScene3D, type OpponentRacerState } from '../components/3d/SpeedwayScene3D';
import { SpeedwayFallback2D } from '../components/SpeedwayFallback2D';
import { getQuasarBridge } from '../lib/bridge';
import { quasarAudio } from '../lib/audio';

interface TypingSpeedwayViewProps {
  student: StudentProfile;
  settings: DesktopSettings;
  assignments: Assignment[];
  focusLocked: boolean;
  onStudentUpdated: (updated: StudentProfile) => void;
  onExitToHub: () => void;
}

type SpeedwaySubScreen =
  | 'menu'
  | 'vehicle'
  | 'track'
  | 'records'
  | 'howto'
  | 'countdown'
  | 'racing'
  | 'results';

const HOME_ROW_KEYS = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';'];

function formatTimer(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function ordinal(pos: number): string {
  if (pos === 1) return '1st';
  if (pos === 2) return '2nd';
  if (pos === 3) return '3rd';
  return `${pos}th`;
}

export const TypingSpeedwayView: React.FC<TypingSpeedwayViewProps> = ({
  student,
  settings,
  assignments,
  focusLocked,
  onStudentUpdated,
  onExitToHub,
}) => {
  const bridge = getQuasarBridge();
  const [subScreen, setSubScreen] = useState<SpeedwaySubScreen>('menu');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleId>(student.selectedVehicle);
  const [selectedTrack, setSelectedTrack] = useState<TrackId>('galaxy_circuit');
  const [selectedPrompt, setSelectedPrompt] = useState<TypingPrompt>(TYPING_PROMPTS[2]);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [isPracticeMode, setIsPracticeMode] = useState(false);
  const [forgivingMode, setForgivingMode] = useState(settings.forgivingPunctuationDefault);
  const [use2DFallback, setUse2DFallback] = useState(settings.graphicsPreset === '2d-fallback');
  const [countdownNum, setCountdownNum] = useState(3);
  const [paused, setPaused] = useState(false);

  // Typing engine & race state
  const [typingState, setTypingState] = useState<TypingSessionState>(() =>
    createTypingSession(TYPING_PROMPTS[2].text)
  );
  const typingStateRef = useRef<TypingSessionState>(typingState);
  typingStateRef.current = typingState;

  const raceStartMsRef = useRef<number>(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [opponents, setOpponents] = useState<OpponentRacerState[]>([]);
  const opponentsRef = useRef<OpponentRacerState[]>(opponents);
  opponentsRef.current = opponents;

  const [lastResult, setLastResult] = useState<TypingRaceResult | null>(null);
  const [history, setHistory] = useState<TypingRaceResult[]>([]);
  const finishedRef = useRef(false);

  useEffect(() => {
    setUse2DFallback(settings.graphicsPreset === '2d-fallback');
  }, [settings.graphicsPreset]);

  const loadHistory = useCallback(async () => {
    const rows = await bridge.getStudentHistory(student.id);
    setHistory(rows);
  }, [bridge, student.id]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const startRacePrep = (prompt: TypingPrompt, practice: boolean, assignment: Assignment | null = null) => {
    quasarAudio.click();
    setSelectedPrompt(prompt);
    setIsPracticeMode(practice);
    setActiveAssignment(assignment);
    const forgiving = assignment ? assignment.forgivingPunctuation : forgivingMode;
    const fresh = createTypingSession(prompt.text, { forgivingPunctuation: forgiving });
    setTypingState(fresh);
    typingStateRef.current = fresh;
    setElapsedMs(0);
    setPaused(false);
    finishedRef.current = false;

    const baseTargetWpm = assignment?.targetWpm ?? prompt.targetWpm;
    const bots: OpponentRacerState[] = practice
      ? []
      : [
          {
            id: 'bot_1',
            name: 'Zara-Bot',
            vehicleId: 'nebula_wing',
            color: '#8057E5',
            laneOffset: -3.2,
            progress: 0,
          },
          {
            id: 'bot_2',
            name: 'Kola-Bot',
            vehicleId: 'solar_drift',
            color: '#FFB547',
            laneOffset: 3.2,
            progress: 0,
          },
          {
            id: 'bot_3',
            name: 'Nova-Bot',
            vehicleId: 'nova_bolt',
            color: '#43C98B',
            laneOffset: -1.6,
            progress: 0,
          },
        ];
    // Store bot WPM speeds via a ref
    botSpeedsRef.current = [baseTargetWpm * 0.82, baseTargetWpm * 0.98, baseTargetWpm * 1.12];
    setOpponents(bots);
    opponentsRef.current = bots;

    if (practice) {
      raceStartMsRef.current = performance.now();
      setSubScreen('racing');
    } else {
      setCountdownNum(3);
      setSubScreen('countdown');
    }
  };

  const botSpeedsRef = useRef<number[]>([22, 27, 32]);

  // 3-2-1-GO Countdown
  useEffect(() => {
    if (subScreen !== 'countdown') return;
    quasarAudio.countdown(false);
    const t1 = setTimeout(() => {
      setCountdownNum(2);
      quasarAudio.countdown(false);
    }, 800);
    const t2 = setTimeout(() => {
      setCountdownNum(1);
      quasarAudio.countdown(false);
    }, 1600);
    const t3 = setTimeout(() => {
      quasarAudio.countdown(true);
      raceStartMsRef.current = performance.now();
      setSubScreen('racing');
    }, 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [subScreen]);

  const finishSession = useCallback(
    async (finalState: TypingSessionState, finalElapsedMs: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      quasarAudio.victory();

      const wpm = calculateWpm(finalState.correctChars, finalElapsedMs);
      const accuracy = calculateAccuracy(finalState.correctChars, finalState.totalTypedChars);
      const stats = computeKeystrokeStats(finalState);

      const botsAhead = opponentsRef.current.filter((o) => o.progress >= 1).length;
      const position = isPracticeMode ? 1 : botsAhead + 1;
      const totalRacers = isPracticeMode ? 1 : opponentsRef.current.length + 1;

      const { result, student: updatedStudent } = await bridge.recordTypingSession({
        studentId: student.id,
        assignmentId: activeAssignment?.id ?? null,
        trackId: selectedTrack,
        vehicleId: selectedVehicle,
        mode: (isPracticeMode ? 'guided_practice' : selectedPrompt.mode) as TypingGameMode,
        position,
        totalRacers,
        wpm,
        accuracy,
        correctChars: finalState.correctChars,
        incorrectChars: finalState.incorrectChars,
        totalTypedChars: finalState.totalTypedChars,
        durationMs: finalElapsedMs,
        ikiMeanMs: stats.ikiMeanMs,
        ikiStddevMs: stats.ikiStddevMs,
        ikiMinMs: stats.ikiMinMs,
        backspaces: stats.backspaces,
        weakKeys: stats.weakKeys,
      });

      onStudentUpdated(updatedStudent);
      setLastResult(result);
      void loadHistory();
      setSubScreen('results');
    },
    [
      activeAssignment,
      bridge,
      isPracticeMode,
      loadHistory,
      onStudentUpdated,
      selectedPrompt.mode,
      selectedTrack,
      selectedVehicle,
      student.id,
    ]
  );

  // Race loop: timer + consistent AI pace opponents
  useEffect(() => {
    if (subScreen !== 'racing' || paused) return;
    let frameId = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min((now - lastTick) / 1000, 0.1);
      lastTick = now;

      const elapsed = Math.max(0, now - raceStartMsRef.current);
      setElapsedMs(elapsed);

      if (!isPracticeMode && !finishedRef.current) {
        const textLen = Math.max(1, typingStateRef.current.targetText.length);
        setOpponents((prev) =>
          prev.map((bot, idx) => {
            const wpm = botSpeedsRef.current[idx] ?? 25;
            const charsPerSec = (wpm * 5) / 60;
            const deltaProgress = (charsPerSec * dtSec) / textLen;
            return { ...bot, progress: Math.min(1, bot.progress + deltaProgress) };
          })
        );
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [subScreen, paused, isPracticeMode]);

  // High-priority decoupled DOM keystroke listener (zero dropped keystrokes!)
  useEffect(() => {
    if (subScreen !== 'racing') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (paused || finishedRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Prevent spacebar from scrolling or triggering focused buttons
      if (e.key === ' ' || e.key === 'Backspace') {
        e.preventDefault();
      }

      const now = performance.now();
      const { nextState, accepted, isComplete } = processKeystroke(
        typingStateRef.current,
        e.key,
        now
      );

      if (nextState !== typingStateRef.current) {
        typingStateRef.current = nextState;
        setTypingState(nextState);
        if (accepted) {
          quasarAudio.keyCorrect(nextState.currentStreak);
        } else if (e.key.length === 1) {
          quasarAudio.keyError();
        }
        if (isComplete) {
          const finalElapsed = Math.max(500, now - raceStartMsRef.current);
          void finishSession(nextState, finalElapsed);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subScreen, paused, finishSession]);

  const playerProgress = calculateProgress(typingState.cursorIndex, typingState.targetText.length);
  const liveWpm = calculateWpm(typingState.correctChars, elapsedMs);
  const liveAcc = calculateAccuracy(typingState.correctChars, typingState.totalTypedChars);
  const currentPos = useMemo(() => {
    if (isPracticeMode) return 1;
    return 1 + opponents.filter((o) => o.progress > playerProgress).length;
  }, [isPracticeMode, opponents, playerProgress]);

  const expectedChar = typingState.targetText[typingState.cursorIndex] ?? '';
  const expectedKeyUpper = expectedChar === ' ' ? 'SPACE' : expectedChar.toUpperCase();

  // ---------------- SUB-SCREENS ----------------

  if (subScreen === 'menu') {
    return (
      <div className="relative flex h-full w-full flex-col overflow-y-auto bg-gradient-to-br from-[#0B1020] via-[#131836] to-[#0B1020] p-6">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          {/* Header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {!focusLocked && (
                <button
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    onExitToHub();
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#171D38] px-3.5 py-2 text-xs font-semibold text-[#A8B3D1] hover:border-[#36D5F2] hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" /> Return to Quasar Universe
                </button>
              )}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#36D5F2]">
                  WORLD 1 • KEYBOARD & ACCURACY
                </div>
                <h1 className="text-3xl font-bold text-white">TYPING SPEEDWAY</h1>
              </div>
            </div>

            {focusLocked && (
              <div className="rounded-xl border border-[#FFB547]/50 bg-[#FFB547]/15 px-4 py-2 text-xs font-semibold text-[#FFB547]">
                Classroom Focus Lock Active — Complete your Typing Speedway missions!
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left: Main Action Buttons & Active Assignments */}
            <div className="space-y-4 lg:col-span-2">
              {/* Primary Action Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => startRacePrep(selectedPrompt, false)}
                  className="glow-cyan flex cursor-pointer flex-col justify-between rounded-2xl border border-[#36D5F2]/60 bg-gradient-to-br from-[#36D5F2]/20 to-[#8057E5]/25 p-6 text-left transition hover:scale-[1.01]"
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#36D5F2]/25 text-[#36D5F2]">
                    <Play className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white">Play Race</div>
                    <div className="mt-1 text-xs text-[#A8B3D1]">
                      Race 3 AI hover-pilots on {TRACKS.find((t) => t.id === selectedTrack)?.name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => startRacePrep(TYPING_PROMPTS[0], true)}
                  className="flex cursor-pointer flex-col justify-between rounded-2xl border border-[#43C98B]/50 bg-[#43C98B]/10 p-6 text-left transition hover:scale-[1.01] hover:bg-[#43C98B]/15"
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#43C98B]/20 text-[#43C98B]">
                    <BookOpen className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white">Guided Practice Mode</div>
                    <div className="mt-1 text-xs text-[#A8B3D1]">
                      No timer pressure — master home-row keys & accuracy first
                    </div>
                  </div>
                </button>
              </div>

              {/* Prompt / Mode Selector */}
              <div className="glass-cosmic rounded-2xl p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                    Choose Challenge Lesson
                  </h3>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A8B3D1]">
                    <input
                      type="checkbox"
                      checked={forgivingMode}
                      onChange={(e) => setForgivingMode(e.target.checked)}
                      className="accent-[#36D5F2]"
                    />
                    Forgiving Capitalization (Primary Mode)
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {TYPING_PROMPTS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        quasarAudio.click();
                        setSelectedPrompt(p);
                      }}
                      className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                        selectedPrompt.id === p.id
                          ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                          : 'border-white/10 bg-[#0B1020]/60 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{p.title}</span>
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-[#36D5F2]">
                          {p.difficulty}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-1 text-xs text-[#A8B3D1]">{p.text}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Teacher Assigned Missions */}
              {assignments.length > 0 && (
                <div className="glass-cosmic rounded-2xl p-5">
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#FFB547]">
                    Assigned by Your Teacher
                  </h3>
                  <div className="space-y-2.5">
                    {assignments.map((asg) => (
                      <div
                        key={asg.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FFB547]/30 bg-[#0B1020]/75 p-3.5"
                      >
                        <div>
                          <div className="font-bold text-white">{asg.title}</div>
                          <div className="text-xs text-[#A8B3D1]">{asg.instructions}</div>
                          <div className="mt-1 text-[11px] text-[#36D5F2]">
                            Target: {asg.targetWpm} WPM • {asg.targetAccuracy}% Acc • +{asg.xpReward} XP
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const matched =
                              TYPING_PROMPTS.find((p) => p.mode === asg.mode) ?? TYPING_PROMPTS[2];
                            startRacePrep(matched, asg.mode === 'guided_practice', asg);
                          }}
                          className="cursor-pointer rounded-xl bg-[#FFB547] px-4 py-2 text-xs font-bold text-[#0B1020] hover:opacity-90"
                        >
                          Start Mission
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Menu Navigation & Vehicle Preview */}
            <div className="space-y-4">
              <div className="glass-cosmic overflow-hidden rounded-2xl p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#A8B3D1]">Equipped Hover-Racer</span>
                  <span className="font-bold text-[#36D5F2]">
                    {VEHICLES.find((v) => v.id === selectedVehicle)?.name}
                  </span>
                </div>
                <div className="h-44 w-full overflow-hidden rounded-xl border border-[#36D5F2]/20 bg-gradient-to-b from-[#090F24] via-[#131B3A] to-[#0B1020]">
                  <Canvas camera={{ position: [2.35, 1.25, -2.55], fov: 40 }}>
                    <color attach="background" args={['#0B1229']} />
                    <NeonEnvironment />
                    <ambientLight intensity={0.7} />
                    <directionalLight position={[4, 6, 4]} intensity={1.6} />
                    <pointLight position={[-3, 2, -2]} intensity={2.2} color="#8057E5" />
                    <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[1.25, 1.35, 36]} />
                      <meshBasicMaterial color="#36D5F2" toneMapped={false} />
                    </mesh>
                    <HoverRacer3D vehicleId={selectedVehicle} boosting />
                    <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={2.5} />
                  </Canvas>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSubScreen('vehicle');
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171D38] px-4 py-3 text-sm font-semibold text-white hover:border-[#36D5F2]"
                >
                  <Car className="h-4 w-4 text-[#36D5F2]" /> Select Vehicle (3 Designs)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSubScreen('track');
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171D38] px-4 py-3 text-sm font-semibold text-white hover:border-[#36D5F2]"
                >
                  <Flag className="h-4 w-4 text-[#8057E5]" /> Select Track (3 Circuits)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSubScreen('records');
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171D38] px-4 py-3 text-sm font-semibold text-white hover:border-[#36D5F2]"
                >
                  <Trophy className="h-4 w-4 text-[#FFB547]" /> My Records ({history.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSubScreen('howto');
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#171D38] px-4 py-3 text-sm font-semibold text-white hover:border-[#36D5F2]"
                >
                  <HelpCircle className="h-4 w-4 text-[#43C98B]" /> How to Play
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'vehicle') {
    return (
      <div className="flex h-full w-full flex-col bg-[#0B1020] p-6">
        <div className="mx-auto w-full max-w-5xl">
          <button
            type="button"
            onClick={() => setSubScreen('menu')}
            className="mb-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#A8B3D1] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Typing Speedway
          </button>
          <h2 className="text-2xl font-bold text-white">Select Your Hover-Racer</h2>
          <p className="mb-6 text-xs text-[#A8B3D1]">
            All vehicles have equal competitive performance — your typing accuracy & speed win the race!
          </p>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {VEHICLES.map((v) => {
              const active = selectedVehicle === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSelectedVehicle(v.id);
                    void bridge.updateAvatar(student.id, student.avatar, v.id).then((u) => {
                      if (u) onStudentUpdated(u);
                    });
                  }}
                  className={`flex cursor-pointer flex-col rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                      : 'border-white/10 bg-[#171D38] hover:border-white/30'
                  }`}
                >
                  <div className="mb-3 h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-[#090F24] via-[#131B3A] to-[#0B1020]">
                    <Canvas camera={{ position: [2.35, 1.25, -2.55], fov: 40 }}>
                      <color attach="background" args={['#0B1229']} />
                      <NeonEnvironment />
                      <ambientLight intensity={0.7} />
                      <directionalLight position={[4, 6, 4]} intensity={1.6} />
                      <pointLight position={[-3, 2, -2]} intensity={2.0} color={v.primaryColor} />
                      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[1.25, 1.34, 36]} />
                        <meshBasicMaterial color={active ? '#36D5F2' : '#8057E5'} toneMapped={false} />
                      </mesh>
                      <HoverRacer3D vehicleId={v.id} boosting={active} />
                      <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={2.2} />
                    </Canvas>
                  </div>
                  <div className="text-lg font-bold text-white">{v.name}</div>
                  <div className="mt-1 text-xs text-[#A8B3D1]">{v.tagline}</div>
                  <div className="mt-3 text-xs font-semibold text-[#43C98B]">
                    {active ? '✓ Equipped' : 'Click to Equip'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'track') {
    return (
      <div className="flex h-full w-full flex-col bg-[#0B1020] p-6">
        <div className="mx-auto w-full max-w-5xl">
          <button
            type="button"
            onClick={() => setSubScreen('menu')}
            className="mb-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#A8B3D1] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Typing Speedway
          </button>
          <h2 className="mb-6 text-2xl font-bold text-white">Select Racing Circuit</h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {TRACKS.map((t) => {
              const active = selectedTrack === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSelectedTrack(t.id);
                  }}
                  className={`cursor-pointer rounded-2xl border p-5 text-left transition ${
                    active
                      ? 'border-[#36D5F2] bg-[#36D5F2]/15'
                      : 'border-white/10 bg-[#171D38] hover:border-white/30'
                  }`}
                >
                  <div
                    className="mb-4 h-24 rounded-xl border border-white/10"
                    style={{
                      background: `linear-gradient(135deg, ${t.skyTop}, ${t.skyBottom}, ${t.trackGlow}55)`,
                    }}
                  />
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#36D5F2]">
                    {t.difficultyLabel}
                  </div>
                  <div className="mt-1 text-xl font-bold text-white">{t.name}</div>
                  <p className="mt-1.5 text-xs text-[#A8B3D1]">{t.description}</p>
                  <div className="mt-4 text-xs font-bold text-[#43C98B]">
                    {active ? '✓ Selected Track' : 'Select Circuit'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'records') {
    return (
      <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0B1020] p-6">
        <div className="mx-auto w-full max-w-5xl">
          <button
            type="button"
            onClick={() => setSubScreen('menu')}
            className="mb-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#A8B3D1] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Typing Speedway
          </button>
          <h2 className="mb-5 text-2xl font-bold text-white">My Typing Records</h2>
          {history.length === 0 ? (
            <div className="glass-cosmic rounded-2xl p-10 text-center text-sm text-[#A8B3D1]">
              Complete your first race or guided practice session to see your local SQLite history here!
            </div>
          ) : (
            <div className="glass-cosmic overflow-hidden rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1020]/70 uppercase tracking-wider text-[#A8B3D1]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Pos</th>
                    <th className="px-4 py-3">WPM</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3">XP / Coins</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {history.map((r) => (
                    <tr key={r.sessionId} className="hover:bg-white/5">
                      <td className="px-4 py-3 text-[#A8B3D1]">
                        {new Date(r.completedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold capitalize text-white">
                        {r.mode.replace('_', ' ')}
                      </td>
                      <td className="font-mono-stats px-4 py-3 text-[#FFB547]">
                        {r.mode === 'guided_practice' ? 'Practice' : ordinal(r.position)}
                      </td>
                      <td className="font-mono-stats px-4 py-3 font-bold text-[#36D5F2]">
                        {r.wpm} WPM
                      </td>
                      <td className="font-mono-stats px-4 py-3 text-[#43C98B]">{r.accuracy}%</td>
                      <td className="font-mono-stats px-4 py-3 text-white">
                        +{r.xpEarned} XP / +{r.coinsEarned} C
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (subScreen === 'howto') {
    return (
      <div className="flex h-full w-full flex-col bg-[#0B1020] p-6">
        <div className="mx-auto w-full max-w-3xl">
          <button
            type="button"
            onClick={() => setSubScreen('menu')}
            className="mb-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#A8B3D1] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Typing Speedway
          </button>
          <div className="glass-cosmic space-y-4 rounded-2xl p-6">
            <h2 className="text-2xl font-bold text-white">How to Play Typing Speedway</h2>
            <ul className="space-y-3 text-sm text-[#A8B3D1]">
              <li>
                <strong className="text-white">1. Typing drives your hover-racer:</strong> You never
                need to steer — focus 100% on typing the highlighted text cleanly.
              </li>
              <li>
                <strong className="text-white">2. Accuracy charges Boost:</strong> Accurate streaks
                ignite your thrusters and earn higher XP & Precision Pilot badges. Incorrect keys do
                not advance your vehicle.
              </li>
              <li>
                <strong className="text-white">3. Home Row Position:</strong> Place left fingers on{' '}
                <span className="font-mono-stats text-[#36D5F2]">A S D F</span> and right fingers on{' '}
                <span className="font-mono-stats text-[#36D5F2]">J K L ;</span>. Use{' '}
                <strong className="text-white">Guided Practice Mode</strong> anytime without racing
                pressure.
              </li>
              <li>
                <strong className="text-white">4. Pause Anytime:</strong> Press{' '}
                <span className="font-mono-stats text-white">Esc</span> to pause or exit.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (subScreen === 'results' && lastResult) {
    const weakEntries = Object.entries(lastResult.keystrokeStats.weakKeys)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return (
      <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#0B1020] p-6">
        <div className="glass-cosmic w-full max-w-2xl rounded-3xl p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFB547]/20 text-[#FFB547]">
              <Trophy className="h-9 w-9" />
            </div>
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#36D5F2]">
              {lastResult.mode === 'guided_practice' ? 'PRACTICE COMPLETE' : 'RACE COMPLETE'}
            </div>
            <h2 className="mt-1 text-3xl font-bold text-white">
              {lastResult.mode === 'guided_practice'
                ? 'Great Practice Session!'
                : `${ordinal(lastResult.position)} Place Finish!`}
            </h2>
          </div>

          {/* Core Metrics */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-[#0B1020]/80 p-4 text-center">
              <div className="text-[11px] text-[#A8B3D1]">SPEED</div>
              <div className="font-mono-stats mt-1 text-2xl font-bold text-[#36D5F2]">
                {lastResult.wpm}
              </div>
              <div className="text-[11px] text-[#A8B3D1]">WPM</div>
            </div>
            <div className="rounded-2xl bg-[#0B1020]/80 p-4 text-center">
              <div className="text-[11px] text-[#A8B3D1]">ACCURACY</div>
              <div className="font-mono-stats mt-1 text-2xl font-bold text-[#43C98B]">
                {lastResult.accuracy}%
              </div>
              <div className="text-[11px] text-[#A8B3D1]">
                {lastResult.correctChars}/{lastResult.totalTypedChars}
              </div>
            </div>
            <div className="rounded-2xl bg-[#0B1020]/80 p-4 text-center">
              <div className="text-[11px] text-[#A8B3D1]">XP EARNED</div>
              <div className="font-mono-stats mt-1 text-2xl font-bold text-[#8057E5]">
                +{lastResult.xpEarned}
              </div>
              <div className="text-[11px] text-[#A8B3D1]">LVL {student.level}</div>
            </div>
            <div className="rounded-2xl bg-[#0B1020]/80 p-4 text-center">
              <div className="text-[11px] text-[#A8B3D1]">COINS</div>
              <div className="font-mono-stats mt-1 text-2xl font-bold text-[#FFB547]">
                +{lastResult.coinsEarned}
              </div>
              <div className="text-[11px] text-[#A8B3D1]">Total: {student.coins}</div>
            </div>
          </div>

          {/* Unlocked Achievements */}
          {lastResult.unlockedAchievements.length > 0 && (
            <div className="mb-5 rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-[#FFB547]">
                <Award className="h-4 w-4" /> Badges Unlocked!
              </div>
              <div className="flex flex-wrap gap-2">
                {lastResult.unlockedAchievements.map((id) => {
                  const def = ACHIEVEMENTS.find((a) => a.id === id);
                  return (
                    <span
                      key={id}
                      className="rounded-lg bg-[#0B1020] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      ★ {def?.name ?? id}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Weak Keys Feedback */}
          {weakEntries.length > 0 && (
            <div className="mb-6 rounded-2xl border border-white/10 bg-[#0B1020]/70 p-4">
              <div className="mb-2 text-xs font-semibold text-[#A8B3D1]">
                Keys to Practice Next Time:
              </div>
              <div className="flex flex-wrap gap-2">
                {weakEntries.map(([k, count]) => (
                  <span
                    key={k}
                    className="font-mono-stats rounded-lg border border-[#F16C85]/40 bg-[#F16C85]/15 px-3 py-1 text-xs font-bold text-[#F16C85]"
                  >
                    {k} ({count} miss{count > 1 ? 'es' : ''})
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => startRacePrep(selectedPrompt, isPracticeMode, activeAssignment)}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] py-3 text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Race Again
            </button>
            <button
              type="button"
              onClick={() => setSubScreen('menu')}
              className="flex-1 cursor-pointer rounded-xl border border-white/15 bg-[#0B1020] py-3 text-sm font-bold text-white hover:border-[#36D5F2]"
            >
              Speedway Menu
            </button>
            {!focusLocked && (
              <button
                type="button"
                onClick={onExitToHub}
                className="cursor-pointer rounded-xl border border-white/15 bg-[#0B1020] px-5 py-3 text-sm font-semibold text-[#A8B3D1] hover:text-white"
              >
                Hub
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- LIVE RACE / COUNTDOWN VIEW ----------------
  const typedSoFar = typingState.targetText.slice(0, typingState.cursorIndex);
  const activeChar = typingState.targetText[typingState.cursorIndex] ?? '';
  const remaining = typingState.targetText.slice(typingState.cursorIndex + 1);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1020]">
      {/* 3D Speedway or 2D Lab Fallback */}
      {use2DFallback ? (
        <SpeedwayFallback2D
          playerName={student.displayName}
          playerProgress={playerProgress}
          playerBoosting={typingState.currentStreak >= 10}
          opponents={opponents}
        />
      ) : (
        <SpeedwayScene3D
          trackId={selectedTrack}
          playerVehicle={selectedVehicle}
          playerProgress={playerProgress}
          playerBoosting={typingState.currentStreak >= 10}
          opponents={opponents}
          graphicsPreset={settings.graphicsPreset}
          onWebglLost={() => setUse2DFallback(true)}
        />
      )}

      {/* Top Racing HUD */}
      <div className="pointer-events-none absolute left-5 right-5 top-4 z-10 flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="glass-cosmic flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-white hover:border-[#36D5F2]"
            title="Pause (Esc)"
          >
            <Pause className="h-4 w-4" />
          </button>
          <div className="glass-cosmic rounded-xl px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#36D5F2]">
            {TRACKS.find((t) => t.id === selectedTrack)?.name}
          </div>
        </div>

        {/* Center Telemetry Strip */}
        <div className="glass-cosmic flex items-center gap-6 rounded-2xl px-6 py-2.5 shadow-xl">
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#A8B3D1]">POS</div>
            <div className="font-mono-stats text-lg font-bold text-white">
              {isPracticeMode ? 'PRAC' : `${ordinal(currentPos)} / ${opponents.length + 1}`}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#A8B3D1]">SPEED</div>
            <div className="font-mono-stats text-xl font-bold text-[#36D5F2]">
              {liveWpm} <span className="text-xs font-normal">WPM</span>
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#A8B3D1]">ACC</div>
            <div className="font-mono-stats text-lg font-bold text-[#43C98B]">{liveAcc}%</div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#A8B3D1]">TIME</div>
            <div className="font-mono-stats text-lg font-bold text-white">
              {formatTimer(elapsedMs)}
            </div>
          </div>
          <div className="hidden w-36 sm:block">
            <div className="mb-1 flex justify-between text-[10px] text-[#A8B3D1]">
              <span>PROGRESS</span>
              <span className="font-mono-stats text-white">{Math.round(playerProgress * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#0B1020]">
              <div
                className="h-full bg-gradient-to-r from-[#36D5F2] to-[#43C98B] transition-all duration-100"
                style={{ width: `${Math.round(playerProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setUse2DFallback((v) => !v)}
          className="glass-cosmic pointer-events-auto cursor-pointer rounded-xl px-3 py-2 text-[11px] font-semibold text-[#A8B3D1] hover:text-white"
        >
          {use2DFallback ? 'Switch to 3D' : '2D Lab Mode'}
        </button>
      </div>

      {/* Countdown Overlay */}
      {subScreen === 'countdown' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B1020]/65 backdrop-blur-sm">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.3em] text-[#36D5F2]">
            GET YOUR FINGERS ON HOME ROW
          </div>
          <div className="font-mono-stats text-8xl font-bold text-[#FFB547] drop-shadow-[0_0_30px_rgba(255,181,71,0.6)]">
            {countdownNum}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B1020]/75 backdrop-blur-sm">
          <div className="glass-cosmic w-80 space-y-3 rounded-2xl p-6 text-center">
            <h3 className="text-xl font-bold text-white">Race Paused</h3>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="w-full cursor-pointer rounded-xl bg-[#36D5F2] py-2.5 text-sm font-bold text-[#0B1020]"
            >
              Resume Typing
            </button>
            <button
              type="button"
              onClick={() => startRacePrep(selectedPrompt, isPracticeMode, activeAssignment)}
              className="w-full cursor-pointer rounded-xl border border-white/15 bg-[#0B1020] py-2.5 text-sm font-semibold text-white"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={() => setSubScreen('menu')}
              className="w-full cursor-pointer rounded-xl border border-white/15 bg-[#0B1020] py-2.5 text-sm font-semibold text-[#A8B3D1]"
            >
              Exit to Speedway Menu
            </button>
          </div>
        </div>
      )}

      {/* Bottom Floating Typing Console */}
      <div className="pointer-events-none absolute bottom-5 left-4 right-4 z-10 flex justify-center">
        <div className="glass-cosmic w-full max-w-4xl rounded-2xl px-6 py-4 shadow-[0_0_40px_rgba(11,16,32,0.9)]">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-[#A8B3D1]">{selectedPrompt.focusTip}</span>
            {typingState.currentStreak >= 10 && (
              <span className="inline-flex items-center gap-1 font-bold text-[#FFB547]">
                <Zap className="h-3.5 w-3.5" /> BOOST STREAK x{typingState.currentStreak}
              </span>
            )}
          </div>

          {/* Typing Prompt Line */}
          <div className="font-mono-stats select-none rounded-xl bg-[#0B1020]/85 px-5 py-4 text-xl leading-relaxed tracking-wide sm:text-2xl">
            <span className="text-[#43C98B]">{typedSoFar}</span>
            <span
              className={`rounded px-1 font-bold transition ${
                typingState.hasActiveError
                  ? 'bg-[#F16C85] text-white'
                  : 'bg-[#36D5F2] text-[#0B1020]'
              }`}
            >
              {activeChar === ' ' ? '␣' : activeChar}
            </span>
            <span className="text-[#A8B3D1]">{remaining}</span>
          </div>

          {/* Interactive Home-Row & Next-Key Visual Guide */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {HOME_ROW_KEYS.map((k) => {
              const isNext = expectedKeyUpper === k;
              return (
                <div
                  key={k}
                  className={`font-mono-stats flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition ${
                    isNext
                      ? 'scale-110 border-[#36D5F2] bg-[#36D5F2] text-[#0B1020] shadow-[0_0_16px_rgba(54,213,242,0.7)]'
                      : 'border-white/10 bg-[#0B1020]/70 text-[#A8B3D1]'
                  }`}
                >
                  {k}
                </div>
              );
            })}
            <div
              className={`font-mono-stats ml-2 flex h-8 items-center justify-center rounded-lg border px-4 text-xs font-bold transition ${
                expectedKeyUpper === 'SPACE'
                  ? 'border-[#36D5F2] bg-[#36D5F2] text-[#0B1020]'
                  : 'border-white/10 bg-[#0B1020]/70 text-[#A8B3D1]'
              }`}
            >
              NEXT: {expectedKeyUpper || 'DONE'}
            </div>
            {isPracticeMode && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs text-[#43C98B]">
                <Sparkles className="h-3.5 w-3.5" /> Guided Practice
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
