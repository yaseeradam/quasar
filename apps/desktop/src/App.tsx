import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Coins,
  LogOut,
  Settings as SettingsIcon,
  Sparkles,
  Target,
  UserCircle2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  calculateLevelFromXp,
  type Assignment,
  type AvatarConfig,
  type Classroom,
  type DailyMissionStatus,
  type DesktopSettings,
  type School,
  type StudentProfile,
  type SyncStatusSummary,
} from '@quasar/shared-contracts';
import {
  FloatingIslandScene,
  type HubInteractionTarget,
} from './components/3d/FloatingIslandScene';
import { LoginFlow } from './screens/LoginFlow';
import { AvatarCustomizationScreen } from './screens/AvatarCustomizationScreen';
import { TypingSpeedwayView } from './screens/TypingSpeedwayView';
import { HubOverlays, type HubModalKind } from './screens/HubOverlays';
import { getQuasarBridge } from './lib/bridge';
import { quasarAudio } from './lib/audio';

type AppView = 'login' | 'avatar' | 'hub' | 'speedway';

const INACTIVITY_LOCK_MS = 180_000; // 3-minute shared school-PC auto-lock

export const App: React.FC = () => {
  const bridge = getQuasarBridge();
  const [view, setView] = useState<AppView>('login');
  const [school, setSchool] = useState<School | null>(null);
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [dailyMissions, setDailyMissions] = useState<DailyMissionStatus[]>([]);
  const [settings, setSettings] = useState<DesktopSettings>({
    graphicsPreset: 'medium',
    musicVolume: 0.55,
    sfxVolume: 0.75,
    subtitlesEnabled: true,
    forgivingPunctuationDefault: false,
    syncServerUrl: 'http://127.0.0.1:4100',
    fullscreen: false,
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatusSummary | null>(null);
  const [nearTarget, setNearTarget] = useState<HubInteractionTarget>(null);
  const [hubModal, setHubModal] = useState<HubModalKind>(null);
  const [hub2DFallback, setHub2DFallback] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());

  const refreshSync = useCallback(async () => {
    const status = await bridge.getSyncStatus();
    setSyncStatus(status);
  }, [bridge]);

  useEffect(() => {
    void (async () => {
      const s = await bridge.getSettings();
      setSettings(s);
      quasarAudio.setSfxVolume(s.sfxVolume);
      setHub2DFallback(s.graphicsPreset === '2d-fallback');
      await refreshSync();
    })();
    const id = setInterval(() => void refreshSync(), 12_000);
    return () => clearInterval(id);
  }, [bridge, refreshSync]);

  const loadStudentContext = useCallback(
    async (stu: StudentProfile, cls: Classroom) => {
      const [asgs, daily] = await Promise.all([
        bridge.getAssignments(cls.id),
        bridge.getDailyMissions(stu.id),
      ]);
      setAssignments(asgs);
      setDailyMissions(daily);
    },
    [bridge]
  );

  // Shared-PC inactivity auto-lock watchdog
  useEffect(() => {
    if (!student || view === 'login') return;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('keydown', bump);
    window.addEventListener('pointerdown', bump);
    const check = setInterval(() => {
      if (Date.now() - lastActivityRef.current > INACTIVITY_LOCK_MS) {
        setStudent(null);
        setClassroom(null);
        setHubModal(null);
        setView('login');
      }
    }, 10_000);
    return () => {
      window.removeEventListener('keydown', bump);
      window.removeEventListener('pointerdown', bump);
      clearInterval(check);
    };
  }, [student, view]);

  const handleAuthenticated = async (stu: StudentProfile, cls: Classroom, sch: School) => {
    lastActivityRef.current = Date.now();
    setSchool(sch);
    setClassroom(cls);
    setStudent(stu);
    await loadStudentContext(stu, cls);

    // Honor Teacher Classroom Focus Lock immediately
    if (cls.focusLockActive && cls.focusLockWorld === 'typing_speedway') {
      setView('speedway');
    } else {
      setView('hub');
    }
  };

  const handleStudentUpdated = useCallback(
    (updated: StudentProfile) => {
      setStudent(updated);
      if (classroom) {
        void loadStudentContext(updated, classroom);
      }
      void refreshSync();
    },
    [classroom, loadStudentContext, refreshSync]
  );

  const handleSwitchStudent = () => {
    quasarAudio.click();
    setStudent(null);
    setClassroom(null);
    setHubModal(null);
    setNearTarget(null);
    setView('login');
  };

  const handleHubInteract = useCallback(
    (target: NonNullable<HubInteractionTarget>) => {
      quasarAudio.portal();
      if (target === 'typing_speedway') {
        setView('speedway');
      } else if (target === 'mission_board') {
        setHubModal('missions');
      } else if (target === 'avatar_bay') {
        setView('avatar');
      }
    },
    []
  );

  const handleSaveAvatar = async (avatar: AvatarConfig) => {
    if (!student) return;
    const updated = await bridge.updateAvatar(student.id, avatar);
    if (updated) {
      setStudent(updated);
    }
    setView('hub');
  };

  if (view === 'login' || !student || !classroom || !school) {
    return <LoginFlow syncStatus={syncStatus} onAuthenticated={handleAuthenticated} />;
  }

  if (view === 'avatar') {
    return (
      <AvatarCustomizationScreen
        student={student}
        onSaveAndEnter={handleSaveAvatar}
        onCancel={() => setView('hub')}
      />
    );
  }

  if (view === 'speedway') {
    return (
      <TypingSpeedwayView
        student={student}
        settings={settings}
        assignments={assignments}
        focusLocked={Boolean(classroom.focusLockActive && classroom.focusLockWorld === 'typing_speedway')}
        onStudentUpdated={handleStudentUpdated}
        onExitToHub={() => setView('hub')}
      />
    );
  }

  // ---------------- 3D QUASAR FLOATING ISLAND HUB ----------------
  const levelInfo = calculateLevelFromXp(student.xp);
  const completedDailyCount = dailyMissions.filter((m) => m.completed).length;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1020]">
      {/* 3D World OR Automatic 2D Low-Spec Hub */}
      {hub2DFallback || settings.graphicsPreset === '2d-fallback' ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#0B1020] via-[#171D38] to-[#0B1020] p-8">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-[#36D5F2]">
            QUASAR UNIVERSE • 2D LAB MODE
          </div>
          <h1 className="mb-6 text-3xl font-bold text-white">Welcome, {student.displayName}</h1>
          <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => handleHubInteract('typing_speedway')}
              className="glow-cyan cursor-pointer rounded-2xl border border-[#36D5F2]/60 bg-[#36D5F2]/15 p-6 text-left transition hover:scale-[1.02]"
            >
              <div className="text-xs font-bold text-[#36D5F2]">WORLD 1</div>
              <div className="mt-1 text-xl font-bold text-white">Typing Speedway</div>
              <div className="mt-2 text-xs text-[#A8B3D1]">Race hover-cars & practice touch typing</div>
            </button>
            <button
              type="button"
              onClick={() => handleHubInteract('mission_board')}
              className="cursor-pointer rounded-2xl border border-[#8057E5]/60 bg-[#8057E5]/15 p-6 text-left transition hover:scale-[1.02]"
            >
              <div className="text-xs font-bold text-[#8057E5]">ACADEMY</div>
              <div className="mt-1 text-xl font-bold text-white">Mission Board</div>
              <div className="mt-2 text-xs text-[#A8B3D1]">
                {assignments.length} teacher assignments active
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleHubInteract('avatar_bay')}
              className="cursor-pointer rounded-2xl border border-[#FFB547]/60 bg-[#FFB547]/15 p-6 text-left transition hover:scale-[1.02]"
            >
              <div className="text-xs font-bold text-[#FFB547]">EXPLORER</div>
              <div className="mt-1 text-xl font-bold text-white">Customize Avatar</div>
              <div className="mt-2 text-xs text-[#A8B3D1]">Equip XP-earned headgear & packs</div>
            </button>
          </div>
        </div>
      ) : (
        <FloatingIslandScene
          avatar={student.avatar}
          graphicsPreset={settings.graphicsPreset}
          onNearTargetChange={setNearTarget}
          onInteract={handleHubInteract}
          onWebglLost={() => setHub2DFallback(true)}
        />
      )}

      {/* Minimal Commercial Video-Game HUD — Top Left: Explorer Level, XP & Coins */}
      <div className="pointer-events-none absolute left-5 top-4 z-10 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setView('avatar');
          }}
          className="glass-cosmic pointer-events-auto flex cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-2.5 transition hover:border-[#36D5F2]"
          title="Customize Explorer Avatar"
        >
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#36D5F2]/70 text-sm font-bold text-white"
            style={{ backgroundColor: student.avatar.primaryColor }}
          >
            {student.displayName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="font-mono-stats text-sm font-bold text-white">
                LVL {levelInfo.level}
              </span>
              <span className="text-xs text-[#A8B3D1]">{student.displayName}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-2.5 w-28 overflow-hidden rounded-full bg-[#0B1020]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#36D5F2] to-[#8057E5]"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
              <span className="font-mono-stats text-[11px] text-[#36D5F2]">{student.xp} XP</span>
            </div>
          </div>
          <div className="ml-2 flex items-center gap-1.5 rounded-xl bg-[#FFB547]/15 px-3 py-1.5">
            <Coins className="h-4 w-4 text-[#FFB547]" />
            <span className="font-mono-stats text-sm font-bold text-[#FFB547]">
              {student.coins}
            </span>
          </div>
        </button>
      </div>

      {/* Top Right: Offline/Sync Badge + Quick Game Actions */}
      <div className="absolute right-5 top-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setHubModal('sync');
          }}
          className="glass-cosmic flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition hover:border-[#36D5F2]"
        >
          {syncStatus?.online ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-[#43C98B]" />
              <span className="text-[#43C98B]">SYNCED</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-[#43C98B]" />
              <span className="text-[#43C98B]">OFFLINE READY</span>
            </>
          )}
          {syncStatus && syncStatus.pendingEvents > 0 && (
            <span className="font-mono-stats rounded-full bg-[#FFB547]/20 px-1.5 py-0.5 text-[10px] text-[#FFB547]">
              {syncStatus.pendingEvents}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setHubModal('missions');
          }}
          className="glass-cosmic flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white hover:border-[#36D5F2]"
          title="Missions & Daily Goals"
        >
          <Target className="h-4 w-4 text-[#36D5F2]" />
          <span className="hidden sm:inline">
            Missions ({completedDailyCount}/{dailyMissions.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setHubModal('achievements');
          }}
          className="glass-cosmic flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#FFB547] hover:border-[#36D5F2]"
          title="Achievements & Progress"
        >
          <Award className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setView('avatar');
          }}
          className="glass-cosmic flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#36D5F2] hover:border-[#36D5F2]"
          title="Customize Avatar"
        >
          <UserCircle2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            quasarAudio.click();
            setHubModal('settings');
          }}
          className="glass-cosmic flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white hover:border-[#36D5F2]"
          title="Graphics & Audio Settings"
        >
          <SettingsIcon className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleSwitchStudent}
          className="glass-cosmic flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#F16C85] hover:border-[#F16C85]"
          title="Switch Student Profile"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Switch</span>
        </button>
      </div>

      {/* Contextual Floating Interaction Prompt */}
      {nearTarget && (
        <div className="absolute bottom-20 left-1/2 z-10 -translate-x-1/2">
          <button
            type="button"
            onClick={() => handleHubInteract(nearTarget)}
            className="glow-cyan flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[#36D5F2] bg-[#0B1020]/90 px-5 py-3 text-sm font-bold text-white transition hover:scale-105"
          >
            <span className="font-mono-stats rounded-md bg-[#36D5F2] px-2 py-0.5 text-xs text-[#0B1020]">
              E
            </span>
            {nearTarget === 'typing_speedway' && 'Enter Typing Speedway'}
            {nearTarget === 'mission_board' && 'Open Academy Mission Board'}
            {nearTarget === 'avatar_bay' && 'Customize Your Explorer Avatar'}
          </button>
        </div>
      )}

      {/* Bottom Controls Hint + Direct Portal Quick-Launch */}
      <div className="pointer-events-none absolute bottom-4 left-5 right-5 z-10 flex items-center justify-between">
        <div className="glass-cosmic rounded-xl px-4 py-2 text-xs text-[#A8B3D1]">
          <span className="font-mono-stats text-white">WASD</span> Move •{' '}
          <span className="font-mono-stats text-white">Shift</span> Sprint •{' '}
          <span className="font-mono-stats text-white">Space</span> Jump •{' '}
          <span className="font-mono-stats text-white">Drag</span> Camera •{' '}
          <span className="font-mono-stats text-white">E</span> Interact
        </div>

        <button
          type="button"
          onClick={() => handleHubInteract('typing_speedway')}
          className="glow-purple pointer-events-auto flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] px-4 py-2.5 text-xs font-bold tracking-wider text-white transition hover:scale-105"
        >
          <Sparkles className="h-4 w-4" /> LAUNCH TYPING SPEEDWAY
        </button>
      </div>

      {/* Hub Modals */}
      <HubOverlays
        modal={hubModal}
        student={student}
        schoolCode={school.schoolCode}
        assignments={assignments}
        dailyMissions={dailyMissions}
        settings={settings}
        syncStatus={syncStatus}
        onClose={() => setHubModal(null)}
        onLaunchSpeedway={() => setView('speedway')}
        onSettingsChanged={(updated) => {
          setSettings(updated);
          setHub2DFallback(updated.graphicsPreset === '2d-fallback');
        }}
        onSyncUpdated={(status) => setSyncStatus(status)}
      />
    </div>
  );
};

export default App;
