export type UserRole = 'student' | 'teacher' | 'admin';

export type GraphicsPreset = 'low' | 'medium' | 'high' | '2d-fallback';

export type AvatarBaseType = 'boy' | 'girl';

export type HeadgearId = 'none' | 'cyber_visor' | 'explorer_cap' | 'star_crown';
export type BackpackId = 'none' | 'scout_pack' | 'star_jetpack' | 'holo_wings';
export type VehicleId = 'nova_bolt' | 'nebula_wing' | 'solar_drift';
export type TrackId = 'galaxy_circuit' | 'crystal_valley' | 'neon_bridge';
export type TypingGameMode =
  | 'word_race'
  | 'sentence_race'
  | 'paragraph_race'
  | 'keyboard_sprint'
  | 'accuracy_challenge'
  | 'timed_challenge'
  | 'guided_practice';

export interface AvatarConfig {
  base: AvatarBaseType;
  primaryColor: string;
  accentColor: string;
  hairColor: string;
  skinTone: string;
  headgear: HeadgearId;
  backpack: BackpackId;
}

export interface School {
  id: string;
  name: string;
  schoolCode: string;
  address: string;
  subscriptionStatus: 'active' | 'pilot' | 'offline_licensed';
}

export interface Classroom {
  id: string;
  schoolId: string;
  className: string;
  academicSession: string;
  term: string;
  focusLockWorld: string | null; // e.g., 'typing_speedway' or null
  focusLockActive: boolean;
}

export interface StudentProfile {
  id: string;
  schoolId: string;
  classId: string;
  className: string;
  studentNumber: string;
  displayName: string;
  gradeLevel: string;
  avatar: AvatarConfig;
  level: number;
  xp: number;
  coins: number;
  bestWpm: number;
  avgAccuracy: number;
  completedMissions: number;
  unlockedItems: string[];
  unlockedAchievements: string[];
  selectedVehicle: VehicleId;
  lastActivityAt: string | null;
}

export interface Assignment {
  id: string;
  schoolId: string;
  teacherId: string;
  classId: string;
  worldSlug: string;
  gameSlug: string;
  title: string;
  instructions: string;
  mode: TypingGameMode;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  targetWpm: number;
  targetAccuracy: number;
  forgivingPunctuation: boolean;
  deadline: string;
  xpReward: number;
  coinReward: number;
  status: 'active' | 'closed';
}

export interface KeystrokeStats {
  ikiMeanMs: number;
  ikiStddevMs: number;
  ikiMinMs: number;
  backspaces: number;
  weakKeys: Record<string, number>;
}

export interface TypingRaceResult {
  sessionId: string;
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
  xpEarned: number;
  coinsEarned: number;
  unlockedAchievements: string[];
  keystrokeStats: KeystrokeStats;
  completedAt: string;
}

export type TelemetryEventType =
  | 'TYPING_RACE_COMPLETED'
  | 'TYPING_PRACTICE_COMPLETED'
  | 'AVATAR_UPDATED'
  | 'ACHIEVEMENT_UNLOCKED'
  | 'ITEM_UNLOCKED';

export interface TelemetryEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  schemaVersion: 1;
  schoolId: string;
  deviceId: string;
  deviceSeq: number;
  studentId: string;
  classId: string;
  eventType: TelemetryEventType;
  monotonicDurationMs: number;
  clientWallTimeUtc: string;
  payload: TPayload;
  prevEventHash: string;
  eventHmac: string;
}

export interface SyncPushRequest {
  schoolCode: string;
  deviceId: string;
  clientWallTimeUtc: string;
  events: TelemetryEventEnvelope[];
}

export interface SyncEventAck {
  eventId: string;
  status: 'ACCEPTED' | 'DUPLICATE_IGNORED' | 'REJECTED_PLAUSIBILITY' | 'REJECTED_HMAC';
  reason?: string;
}

export interface SyncPushResponse {
  serverTimeUtc: string;
  clockSkewSeconds: number;
  clockSkewWarning: boolean;
  results: SyncEventAck[];
}

export interface SyncPullResponse {
  serverTimeUtc: string;
  latestSeq: number;
  school: School;
  classes: Classroom[];
  students: Array<{
    id: string;
    schoolId: string;
    classId: string;
    studentNumber: string;
    displayName: string;
    gradeLevel: string;
    pinSalt: string;
    pinHash: string;
    avatar: AvatarConfig;
    xp: number;
    coins: number;
    bestWpm: number;
    avgAccuracy: number;
    completedMissions: number;
    unlockedItems: string[];
    unlockedAchievements: string[];
    selectedVehicle: VehicleId;
  }>;
  assignments: Assignment[];
}

export interface SyncStatusSummary {
  online: boolean;
  syncing: boolean;
  pendingEvents: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  clockSkewWarning: boolean;
  serverUrl: string;
  deviceId: string;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  xpBonus: number;
  coinBonus: number;
}

export interface CosmeticItem {
  id: string;
  category: 'headgear' | 'backpack' | 'vehicle';
  name: string;
  description: string;
  unlockRequirementLabel: string;
  requiredXp: number;
  costCoins: number;
  previewColor: string;
}

export interface DailyMissionStatus {
  id: string;
  title: string;
  description: string;
  subject: string;
  target: number;
  current: number;
  completed: boolean;
  xpReward: number;
  coinReward: number;
}

export interface DesktopSettings {
  graphicsPreset: GraphicsPreset;
  musicVolume: number;
  sfxVolume: number;
  subtitlesEnabled: boolean;
  forgivingPunctuationDefault: boolean;
  syncServerUrl: string;
  fullscreen: boolean;
}
