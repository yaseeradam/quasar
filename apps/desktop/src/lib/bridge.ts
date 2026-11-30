import {
  ACHIEVEMENTS,
  COSMETIC_ITEMS,
  calculateLevelFromXp,
  calculateRaceRewards,
  type Assignment,
  type AvatarConfig,
  type Classroom,
  type DailyMissionStatus,
  type DesktopSettings,
  type School,
  type StudentProfile,
  type SyncStatusSummary,
  type TrackId,
  type TypingGameMode,
  type TypingRaceResult,
  type VehicleId,
} from '@quasar/shared-contracts';

export interface PinAuthResult {
  ok: boolean;
  student?: StudentProfile;
  error?: string;
  lockoutSecondsRemaining?: number;
}

export interface RecordSessionInput {
  studentId: string;
  assignmentId: string | null;
  trackId: TrackId;
  vehicleId: VehicleId;
  mode: TypingGameMode;
  position: number;
  totalRacers: number;
  wpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  totalTypedChars: number;
  durationMs: number;
  ikiMeanMs: number;
  ikiStddevMs: number;
  ikiMinMs: number;
  backspaces: number;
  weakKeys: Record<string, number>;
}

export interface QuasarBridgeAPI {
  getSchools: () => Promise<School[]>;
  getSchoolByCode: (code: string) => Promise<School | null>;
  getClasses: (schoolId: string) => Promise<Classroom[]>;
  getStudents: (classId: string) => Promise<StudentProfile[]>;
  getStudentById: (studentId: string) => Promise<StudentProfile | null>;
  authenticatePin: (studentId: string, pin: string) => Promise<PinAuthResult>;
  updateAvatar: (
    studentId: string,
    avatar: AvatarConfig,
    selectedVehicle?: VehicleId
  ) => Promise<StudentProfile | null>;
  recordTypingSession: (
    input: RecordSessionInput
  ) => Promise<{ result: TypingRaceResult; student: StudentProfile }>;
  getStudentHistory: (studentId: string) => Promise<TypingRaceResult[]>;
  getAssignments: (classId: string) => Promise<Assignment[]>;
  getDailyMissions: (studentId: string) => Promise<DailyMissionStatus[]>;
  getSettings: () => Promise<DesktopSettings>;
  updateSettings: (patch: Partial<DesktopSettings>) => Promise<DesktopSettings>;
  getSyncStatus: () => Promise<SyncStatusSummary>;
  triggerSync: (schoolCode?: string) => Promise<SyncStatusSummary>;
  exportUsbSync: (schoolCode: string) => Promise<{ ok: boolean; filePath?: string }>;
  openTeacherPortal: () => Promise<void>;
}

declare global {
  interface Window {
    quasarAPI?: QuasarBridgeAPI;
  }
}

// Browser preview fallback (when opened directly in Vite without Electron)
function createBrowserFallbackBridge(): QuasarBridgeAPI {
  const STORAGE_KEY = 'quasar_browser_preview_state_v1';

  interface BrowserState {
    school: School;
    classes: Classroom[];
    students: Array<StudentProfile & { pin: string }>;
    assignments: Assignment[];
    history: TypingRaceResult[];
    settings: DesktopSettings;
  }

  const defaultState = (): BrowserState => ({
    school: {
      id: 'sch_qsr_001',
      name: 'Quasar Horizon Academy',
      schoolCode: 'QSR-001',
      address: 'Abuja, Nigeria',
      subscriptionStatus: 'offline_licensed',
    },
    classes: [
      {
        id: 'cls_jss2a',
        schoolId: 'sch_qsr_001',
        className: 'JSS 2A',
        academicSession: '2026/2027',
        term: 'First Term',
        focusLockWorld: null,
        focusLockActive: false,
      },
    ],
    students: [
      {
        id: 'stu_chinedu',
        schoolId: 'sch_qsr_001',
        classId: 'cls_jss2a',
        className: 'JSS 2A',
        studentNumber: 'QSR-2026-001',
        displayName: 'Chinedu Okafor',
        gradeLevel: 'JSS 2',
        pin: '1234',
        avatar: {
          base: 'boy',
          primaryColor: '#2563EB',
          accentColor: '#36D5F2',
          hairColor: '#1E1B2E',
          skinTone: '#7C4D34',
          headgear: 'none',
          backpack: 'scout_pack',
        },
        level: 2,
        xp: 185,
        coins: 140,
        bestWpm: 38.4,
        avgAccuracy: 96.5,
        completedMissions: 2,
        unlockedItems: ['cyber_visor', 'explorer_cap', 'scout_pack', 'star_jetpack'],
        unlockedAchievements: ['first_race'],
        selectedVehicle: 'nova_bolt',
        lastActivityAt: new Date().toISOString(),
      },
      {
        id: 'stu_amina',
        schoolId: 'sch_qsr_001',
        classId: 'cls_jss2a',
        className: 'JSS 2A',
        studentNumber: 'QSR-2026-002',
        displayName: 'Amina Bello',
        gradeLevel: 'JSS 2',
        pin: '2345',
        avatar: {
          base: 'girl',
          primaryColor: '#8057E5',
          accentColor: '#36D5F2',
          hairColor: '#1E1B2E',
          skinTone: '#7C4D34',
          headgear: 'cyber_visor',
          backpack: 'scout_pack',
        },
        level: 3,
        xp: 260,
        coins: 210,
        bestWpm: 41.2,
        avgAccuracy: 97.1,
        completedMissions: 2,
        unlockedItems: ['cyber_visor', 'explorer_cap', 'scout_pack', 'star_jetpack'],
        unlockedAchievements: ['first_race'],
        selectedVehicle: 'nebula_wing',
        lastActivityAt: new Date().toISOString(),
      },
    ],
    assignments: [
      {
        id: 'asg_galaxy_sprint',
        schoolId: 'sch_qsr_001',
        teacherId: 'tch_demo_1',
        classId: 'cls_jss2a',
        worldSlug: 'typing_speedway',
        gameSlug: 'typing_speedway',
        title: 'Galaxy Circuit Accuracy Run',
        instructions: 'Complete one Galaxy Circuit race with at least 92% accuracy.',
        mode: 'sentence_race',
        difficulty: 'intermediate',
        targetWpm: 28,
        targetAccuracy: 92,
        forgivingPunctuation: false,
        deadline: '2026-12-15',
        xpReward: 120,
        coinReward: 60,
        status: 'active',
      },
    ],
    history: [],
    settings: {
      graphicsPreset: 'medium',
      musicVolume: 0.5,
      sfxVolume: 0.75,
      subtitlesEnabled: true,
      forgivingPunctuationDefault: false,
      syncServerUrl: 'http://127.0.0.1:4100',
      fullscreen: false,
    },
  });

  const load = (): BrowserState => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as BrowserState;
    } catch {
      // ignore storage errors
    }
    const init = defaultState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
    return init;
  };

  const save = (st: BrowserState) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch {
      // ignore storage errors
    }
  };

  const stripPin = ({ pin: _pin, ...rest }: StudentProfile & { pin: string }): StudentProfile => rest;

  return {
    getSchools: async () => [load().school],
    getSchoolByCode: async (code) => {
      const st = load();
      return st.school.schoolCode.toUpperCase() === code.trim().toUpperCase() ? st.school : null;
    },
    getClasses: async () => load().classes,
    getStudents: async (classId) => load().students.filter((s) => s.classId === classId).map(stripPin),
    getStudentById: async (id) => {
      const found = load().students.find((s) => s.id === id);
      return found ? stripPin(found) : null;
    },
    authenticatePin: async (studentId, pin) => {
      const st = load();
      const found = st.students.find((s) => s.id === studentId);
      if (!found) return { ok: false, error: 'Profile not found.' };
      if (found.pin !== pin.trim()) return { ok: false, error: 'Incorrect PIN.' };
      return { ok: true, student: stripPin(found) };
    },
    updateAvatar: async (studentId, avatar, selectedVehicle) => {
      const st = load();
      const found = st.students.find((s) => s.id === studentId);
      if (!found) return null;
      found.avatar = avatar;
      if (selectedVehicle) found.selectedVehicle = selectedVehicle;
      save(st);
      return stripPin(found);
    },
    recordTypingSession: async (input) => {
      const st = load();
      const found = st.students.find((s) => s.id === input.studentId);
      if (!found) throw new Error('Student not found');
      const isPractice = input.mode === 'guided_practice';
      const rewards = calculateRaceRewards({
        wpm: input.wpm,
        accuracy: input.accuracy,
        position: input.position,
        isPractice,
        previousBestWpm: found.bestWpm,
        correctChars: input.correctChars,
      });
      const newlyUnlocked: string[] = [];
      const addAch = (id: string) => {
        if (!found.unlockedAchievements.includes(id)) {
          found.unlockedAchievements.push(id);
          newlyUnlocked.push(id);
        }
      };
      if (!isPractice) addAch('first_race');
      if (isPractice) addAch('practice_dedicated');
      if (input.accuracy >= 96) addAch('precision_pilot');
      if (input.wpm >= 30 && input.accuracy >= 90) addAch('speed_breaker_30');
      if (!isPractice && input.position === 1) addAch('podium_champion');

      const bonusXp = newlyUnlocked.reduce(
        (acc, id) => acc + (ACHIEVEMENTS.find((a) => a.id === id)?.xpBonus ?? 0),
        0
      );
      found.xp += rewards.xpEarned + bonusXp;
      found.coins += rewards.coinsEarned;
      found.level = calculateLevelFromXp(found.xp).level;
      found.bestWpm = Math.max(found.bestWpm, input.wpm);
      found.completedMissions += 1;
      found.unlockedItems = COSMETIC_ITEMS.filter((i) => found.xp >= i.requiredXp).map((i) => i.id);

      const result: TypingRaceResult = {
        sessionId: `ses_${Date.now()}`,
        studentId: input.studentId,
        assignmentId: input.assignmentId,
        trackId: input.trackId,
        vehicleId: input.vehicleId,
        mode: input.mode,
        position: input.position,
        totalRacers: input.totalRacers,
        wpm: input.wpm,
        accuracy: input.accuracy,
        correctChars: input.correctChars,
        incorrectChars: input.incorrectChars,
        totalTypedChars: input.totalTypedChars,
        durationMs: input.durationMs,
        xpEarned: rewards.xpEarned + bonusXp,
        coinsEarned: rewards.coinsEarned,
        unlockedAchievements: newlyUnlocked,
        keystrokeStats: {
          ikiMeanMs: input.ikiMeanMs,
          ikiStddevMs: input.ikiStddevMs,
          ikiMinMs: input.ikiMinMs,
          backspaces: input.backspaces,
          weakKeys: input.weakKeys,
        },
        completedAt: new Date().toISOString(),
      };
      st.history.unshift(result);
      save(st);
      return { result, student: stripPin(found) };
    },
    getStudentHistory: async (studentId) => load().history.filter((h) => h.studentId === studentId),
    getAssignments: async (classId) => load().assignments.filter((a) => a.classId === classId),
    getDailyMissions: async (studentId) => {
      const today = new Date().toISOString().slice(0, 10);
      const rows = load().history.filter(
        (h) => h.studentId === studentId && h.completedAt.startsWith(today)
      );
      return [
        {
          id: 'daily_race_1',
          title: 'Complete 1 Typing Speedway Race',
          description: 'Finish any circuit race on Typing Speedway.',
          subject: 'Typing',
          target: 1,
          current: Math.min(1, rows.filter((r) => r.mode !== 'guided_practice').length),
          completed: rows.some((r) => r.mode !== 'guided_practice'),
          xpReward: 40,
          coinReward: 20,
        },
        {
          id: 'daily_practice_1',
          title: 'Home-Row Guided Practice',
          description: 'Complete 1 guided practice drill.',
          subject: 'Typing',
          target: 1,
          current: Math.min(1, rows.filter((r) => r.mode === 'guided_practice').length),
          completed: rows.some((r) => r.mode === 'guided_practice'),
          xpReward: 35,
          coinReward: 15,
        },
      ];
    },
    getSettings: async () => load().settings,
    updateSettings: async (patch) => {
      const st = load();
      st.settings = { ...st.settings, ...patch };
      save(st);
      return st.settings;
    },
    getSyncStatus: async () => ({
      online: false,
      syncing: false,
      pendingEvents: 0,
      lastSyncedAt: null,
      lastError: 'Browser Preview Mode (Launch via Electron for local SQLite + Cloud Sync)',
      clockSkewWarning: false,
      serverUrl: 'http://127.0.0.1:4100',
      deviceId: 'browser-preview',
    }),
    triggerSync: async () => ({
      online: false,
      syncing: false,
      pendingEvents: 0,
      lastSyncedAt: null,
      lastError: 'Browser Preview Mode',
      clockSkewWarning: false,
      serverUrl: 'http://127.0.0.1:4100',
      deviceId: 'browser-preview',
    }),
    exportUsbSync: async () => ({ ok: false }),
    openTeacherPortal: async () => {
      window.open('http://127.0.0.1:5174', '_blank');
    },
  };
}

let cachedBridge: QuasarBridgeAPI | null = null;

export function getQuasarBridge(): QuasarBridgeAPI {
  if (typeof window !== 'undefined' && window.quasarAPI) {
    return window.quasarAPI;
  }
  if (!cachedBridge) {
    cachedBridge = createBrowserFallbackBridge();
  }
  return cachedBridge;
}
