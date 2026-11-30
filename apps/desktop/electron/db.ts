import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
  type SyncPullResponse,
  type TelemetryEventEnvelope,
  type TelemetryEventType,
  type TrackId,
  type TypingGameMode,
  type TypingRaceResult,
  type VehicleId,
} from '@quasar/shared-contracts';

// Node 22.14+ (Electron 35+) includes built-in node:sqlite (DatabaseSync)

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

const DEFAULT_SETTINGS: DesktopSettings = {
  graphicsPreset: 'medium',
  musicVolume: 0.55,
  sfxVolume: 0.75,
  subtitlesEnabled: true,
  forgivingPunctuationDefault: false,
  syncServerUrl: 'http://127.0.0.1:4100',
  fullscreen: false,
};

export function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

export class LocalQuasarStore {
  private db: InstanceType<typeof DatabaseSync>;
  private dbPath: string;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.dbPath = path.join(dataDir, 'quasar_local.db');
    this.db = new DatabaseSync(this.dbPath);
    this.initSchema();
    this.seedDefaultsIfEmpty();
  }

  private initSchema(): void {
    // Crash-safe WAL mode for sudden school power outages
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS schools (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        school_code TEXT UNIQUE NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        subscription_status TEXT NOT NULL DEFAULT 'offline_licensed'
      );

      CREATE TABLE IF NOT EXISTS classes (
        id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        class_name TEXT NOT NULL,
        academic_session TEXT NOT NULL,
        term TEXT NOT NULL,
        focus_lock_world TEXT,
        focus_lock_active INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        class_id TEXT NOT NULL,
        student_number TEXT NOT NULL,
        display_name TEXT NOT NULL,
        grade_level TEXT NOT NULL,
        pin_salt TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        avatar_json TEXT NOT NULL,
        xp INTEGER NOT NULL DEFAULT 0,
        coins INTEGER NOT NULL DEFAULT 0,
        best_wpm REAL NOT NULL DEFAULT 0,
        avg_accuracy REAL NOT NULL DEFAULT 100,
        completed_missions INTEGER NOT NULL DEFAULT 0,
        unlocked_items_json TEXT NOT NULL DEFAULT '[]',
        unlocked_achievements_json TEXT NOT NULL DEFAULT '[]',
        selected_vehicle TEXT NOT NULL DEFAULT 'nova_bolt',
        failed_pin_attempts INTEGER NOT NULL DEFAULT 0,
        lockout_until_ms INTEGER NOT NULL DEFAULT 0,
        last_activity_at TEXT
      );

      CREATE TABLE IF NOT EXISTS assignments (
        id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        teacher_id TEXT NOT NULL,
        class_id TEXT NOT NULL,
        world_slug TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        title TEXT NOT NULL,
        instructions TEXT NOT NULL,
        mode TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        target_wpm INTEGER NOT NULL,
        target_accuracy INTEGER NOT NULL,
        forgiving_punctuation INTEGER NOT NULL DEFAULT 0,
        deadline TEXT NOT NULL,
        xp_reward INTEGER NOT NULL,
        coin_reward INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS race_results (
        session_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        assignment_id TEXT,
        track_id TEXT NOT NULL,
        vehicle_id TEXT NOT NULL,
        mode TEXT NOT NULL,
        position INTEGER NOT NULL,
        total_racers INTEGER NOT NULL,
        wpm REAL NOT NULL,
        accuracy REAL NOT NULL,
        correct_chars INTEGER NOT NULL,
        incorrect_chars INTEGER NOT NULL,
        total_typed_chars INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        xp_earned INTEGER NOT NULL,
        coins_earned INTEGER NOT NULL,
        weak_keys_json TEXT NOT NULL DEFAULT '{}',
        completed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS outbox_events (
        event_id TEXT PRIMARY KEY,
        device_seq INTEGER NOT NULL,
        school_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        class_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        monotonic_duration_ms INTEGER NOT NULL,
        client_wall_time_utc TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        prev_event_hash TEXT NOT NULL,
        event_hmac TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        synced_at TEXT,
        sync_error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
      CREATE INDEX IF NOT EXISTS idx_results_student ON race_results(student_id, completed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(sync_status, device_seq);
    `);
  }

  private getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row ? row.value : null;
  }

  private setMeta(key: string, value: string): void {
    this.db
      .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }

  public getDeviceId(): string {
    let deviceId = this.getMeta('device_id');
    if (!deviceId) {
      deviceId = `lab_pc_${crypto.randomBytes(4).toString('hex')}`;
      this.setMeta('device_id', deviceId);
    }
    return deviceId;
  }

  private getDeviceHmacKey(): string {
    let key = this.getMeta('device_hmac_key');
    if (!key) {
      key = crypto.randomBytes(32).toString('hex');
      this.setMeta('device_hmac_key', key);
    }
    return key;
  }

  private seedDefaultsIfEmpty(): void {
    this.getDeviceId();
    this.getDeviceHmacKey();
    if (!this.getMeta('settings_json')) {
      this.setMeta('settings_json', JSON.stringify(DEFAULT_SETTINGS));
    }

    const existingSchool = this.db.prepare('SELECT id FROM schools LIMIT 1').get();
    if (existingSchool) return;

    const schoolId = 'sch_qsr_001';
    const classId = 'cls_jss2a';

    this.db
      .prepare(
        `INSERT INTO schools (id, name, school_code, address, subscription_status)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(schoolId, 'Quasar Horizon Academy', 'QSR-001', 'Abuja, Nigeria', 'offline_licensed');

    this.db
      .prepare(
        `INSERT INTO classes (id, school_id, class_name, academic_session, term, focus_lock_world, focus_lock_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(classId, schoolId, 'JSS 2A', '2026/2027', 'First Term', null, 0);

    const starterStudents: Array<{
      id: string;
      num: string;
      name: string;
      pin: string;
      base: 'boy' | 'girl';
      primary: string;
      xp: number;
      coins: number;
      bestWpm: number;
      acc: number;
    }> = [
      {
        id: 'stu_chinedu',
        num: 'QSR-2026-001',
        name: 'Chinedu Okafor',
        pin: '1234',
        base: 'boy',
        primary: '#2563EB',
        xp: 185,
        coins: 140,
        bestWpm: 38.4,
        acc: 96.5,
      },
      {
        id: 'stu_amina',
        num: 'QSR-2026-002',
        name: 'Amina Bello',
        pin: '2345',
        base: 'girl',
        primary: '#8057E5',
        xp: 260,
        coins: 210,
        bestWpm: 41.2,
        acc: 97.1,
      },
      {
        id: 'stu_tunde',
        num: 'QSR-2026-003',
        name: 'Tunde Adeyemi',
        pin: '3456',
        base: 'boy',
        primary: '#0EA5E9',
        xp: 90,
        coins: 75,
        bestWpm: 27.6,
        acc: 93.8,
      },
      {
        id: 'stu_zainab',
        num: 'QSR-2026-004',
        name: 'Zainab Musa',
        pin: '4567',
        base: 'girl',
        primary: '#9333EA',
        xp: 120,
        coins: 95,
        bestWpm: 31.0,
        acc: 94.4,
      },
    ];

    const insertStu = this.db.prepare(
      `INSERT INTO students (
        id, school_id, class_id, student_number, display_name, grade_level,
        pin_salt, pin_hash, avatar_json, xp, coins, best_wpm, avg_accuracy,
        completed_missions, unlocked_items_json, unlocked_achievements_json, selected_vehicle
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const s of starterStudents) {
      const salt = `qsr_salt_${s.id}`;
      const avatar: AvatarConfig = {
        base: s.base,
        primaryColor: s.primary,
        accentColor: '#36D5F2',
        hairColor: '#1E1B2E',
        skinTone: '#7C4D34',
        headgear: s.base === 'girl' ? 'cyber_visor' : 'none',
        backpack: 'scout_pack',
      };
      const unlockedItems = COSMETIC_ITEMS.filter((item) => s.xp >= item.requiredXp).map(
        (item) => item.id
      );
      insertStu.run(
        s.id,
        schoolId,
        classId,
        s.num,
        s.name,
        'JSS 2',
        salt,
        hashPin(s.pin, salt),
        JSON.stringify(avatar),
        s.xp,
        s.coins,
        s.bestWpm,
        s.acc,
        2,
        JSON.stringify(unlockedItems),
        JSON.stringify(['first_race']),
        'nova_bolt'
      );
    }

    this.db
      .prepare(
        `INSERT INTO assignments (
          id, school_id, teacher_id, class_id, world_slug, game_slug,
          title, instructions, mode, difficulty, target_wpm, target_accuracy,
          forgiving_punctuation, deadline, xp_reward, coin_reward, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'asg_galaxy_sprint',
        schoolId,
        'tch_demo_1',
        classId,
        'typing_speedway',
        'typing_speedway',
        'Galaxy Circuit Accuracy Run',
        'Complete one Galaxy Circuit race with at least 92% accuracy to earn bonus Academy XP.',
        'sentence_race',
        'intermediate',
        28,
        92,
        0,
        '2026-12-15',
        120,
        60,
        'active'
      );

    this.db
      .prepare(
        `INSERT INTO assignments (
          id, school_id, teacher_id, class_id, world_slug, game_slug,
          title, instructions, mode, difficulty, target_wpm, target_accuracy,
          forgiving_punctuation, deadline, xp_reward, coin_reward, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'asg_homerow_practice',
        schoolId,
        'tch_demo_1',
        classId,
        'typing_speedway',
        'typing_speedway',
        'Home-Row Precision Warmup',
        'Complete one Guided Practice session focusing on keeping index fingers on F and J.',
        'guided_practice',
        'beginner',
        18,
        95,
        1,
        '2026-12-18',
        80,
        40,
        'active'
      );
  }

  public getSchoolByCode(code: string): School | null {
    const normalized = code.trim().toUpperCase();
    const row = this.db
      .prepare('SELECT id, name, school_code, address, subscription_status FROM schools WHERE UPPER(school_code) = ?')
      .get(normalized) as
      | {
          id: string;
          name: string;
          school_code: string;
          address: string;
          subscription_status: School['subscriptionStatus'];
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      schoolCode: row.school_code,
      address: row.address,
      subscriptionStatus: row.subscription_status,
    };
  }

  public getAllSchools(): School[] {
    const rows = this.db
      .prepare('SELECT id, name, school_code, address, subscription_status FROM schools ORDER BY name ASC')
      .all() as Array<{
      id: string;
      name: string;
      school_code: string;
      address: string;
      subscription_status: School['subscriptionStatus'];
    }>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      schoolCode: row.school_code,
      address: row.address,
      subscriptionStatus: row.subscription_status,
    }));
  }

  public getClassesForSchool(schoolId: string): Classroom[] {
    const rows = this.db
      .prepare(
        `SELECT id, school_id, class_name, academic_session, term, focus_lock_world, focus_lock_active
         FROM classes WHERE school_id = ? ORDER BY class_name ASC`
      )
      .all(schoolId) as Array<{
      id: string;
      school_id: string;
      class_name: string;
      academic_session: string;
      term: string;
      focus_lock_world: string | null;
      focus_lock_active: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      schoolId: r.school_id,
      className: r.class_name,
      academicSession: r.academic_session,
      term: r.term,
      focusLockWorld: r.focus_lock_world,
      focusLockActive: Boolean(r.focus_lock_active),
    }));
  }

  private mapStudentRow(row: Record<string, unknown>, className: string): StudentProfile {
    const xp = Number(row.xp ?? 0);
    const { level } = calculateLevelFromXp(xp);
    return {
      id: String(row.id),
      schoolId: String(row.school_id),
      classId: String(row.class_id),
      className,
      studentNumber: String(row.student_number),
      displayName: String(row.display_name),
      gradeLevel: String(row.grade_level),
      avatar: JSON.parse(String(row.avatar_json)) as AvatarConfig,
      level,
      xp,
      coins: Number(row.coins ?? 0),
      bestWpm: Number(row.best_wpm ?? 0),
      avgAccuracy: Number(row.avg_accuracy ?? 100),
      completedMissions: Number(row.completed_missions ?? 0),
      unlockedItems: JSON.parse(String(row.unlocked_items_json ?? '[]')) as string[],
      unlockedAchievements: JSON.parse(String(row.unlocked_achievements_json ?? '[]')) as string[],
      selectedVehicle: (row.selected_vehicle as VehicleId) || 'nova_bolt',
      lastActivityAt: row.last_activity_at ? String(row.last_activity_at) : null,
    };
  }

  public getStudentsForClass(classId: string): StudentProfile[] {
    const cls = this.db.prepare('SELECT class_name FROM classes WHERE id = ?').get(classId) as
      | { class_name: string }
      | undefined;
    const className = cls?.class_name ?? 'Unknown Class';

    const rows = this.db
      .prepare('SELECT * FROM students WHERE class_id = ? ORDER BY display_name ASC')
      .all(classId) as Array<Record<string, unknown>>;

    return rows.map((row) => this.mapStudentRow(row, className));
  }

  public getStudentById(studentId: string): StudentProfile | null {
    const row = this.db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const cls = this.db
      .prepare('SELECT class_name FROM classes WHERE id = ?')
      .get(String(row.class_id)) as { class_name: string } | undefined;
    return this.mapStudentRow(row, cls?.class_name ?? 'Class');
  }

  public authenticateStudentPin(studentId: string, pin: string): PinAuthResult {
    const row = this.db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      return { ok: false, error: 'Student profile not found.' };
    }

    const now = Date.now();
    const lockoutUntil = Number(row.lockout_until_ms ?? 0);
    if (lockoutUntil > now) {
      const remaining = Math.ceil((lockoutUntil - now) / 1000);
      return {
        ok: false,
        error: `Too many wrong PIN tries. Please wait ${remaining}s.`,
        lockoutSecondsRemaining: remaining,
      };
    }

    const expectedHash = String(row.pin_hash);
    const actualHash = hashPin(pin.trim(), String(row.pin_salt));
    const match =
      expectedHash.length === actualHash.length &&
      crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(actualHash, 'hex'));

    if (!match) {
      const nextAttempts = Number(row.failed_pin_attempts ?? 0) + 1;
      const shouldLock = nextAttempts >= 5;
      const nextLockUntil = shouldLock ? now + 60_000 : 0;
      this.db
        .prepare('UPDATE students SET failed_pin_attempts = ?, lockout_until_ms = ? WHERE id = ?')
        .run(shouldLock ? 0 : nextAttempts, nextLockUntil, studentId);

      if (shouldLock) {
        return {
          ok: false,
          error: 'Too many wrong PIN tries. Profile locked for 60 seconds.',
          lockoutSecondsRemaining: 60,
        };
      }
      return {
        ok: false,
        error: `Incorrect PIN (${5 - nextAttempts} tries left).`,
      };
    }

    // Reset failure counter on success
    this.db
      .prepare('UPDATE students SET failed_pin_attempts = 0, lockout_until_ms = 0, last_activity_at = ? WHERE id = ?')
      .run(new Date().toISOString(), studentId);

    const profile = this.getStudentById(studentId);
    return { ok: true, student: profile ?? undefined };
  }

  public updateStudentAvatar(
    studentId: string,
    avatar: AvatarConfig,
    selectedVehicle?: VehicleId
  ): StudentProfile | null {
    const existing = this.getStudentById(studentId);
    if (!existing) return null;

    const vehicle = selectedVehicle ?? existing.selectedVehicle;
    this.db
      .prepare('UPDATE students SET avatar_json = ?, selected_vehicle = ? WHERE id = ?')
      .run(JSON.stringify(avatar), vehicle, studentId);

    this.appendOutboxEvent({
      schoolId: existing.schoolId,
      studentId: existing.id,
      classId: existing.classId,
      eventType: 'AVATAR_UPDATED',
      monotonicDurationMs: 0,
      payload: { avatar, selectedVehicle: vehicle },
    });

    return this.getStudentById(studentId);
  }

  private appendOutboxEvent(params: {
    schoolId: string;
    studentId: string;
    classId: string;
    eventType: TelemetryEventType;
    monotonicDurationMs: number;
    payload: Record<string, unknown>;
  }): TelemetryEventEnvelope {
    const deviceId = this.getDeviceId();
    const hmacKey = this.getDeviceHmacKey();
    const lastRow = this.db
      .prepare('SELECT device_seq, event_hmac FROM outbox_events ORDER BY device_seq DESC LIMIT 1')
      .get() as { device_seq: number; event_hmac: string } | undefined;

    const deviceSeq = (lastRow?.device_seq ?? 0) + 1;
    const prevEventHash = lastRow?.event_hmac ?? 'GENESIS';
    const eventId = `evt_${crypto.randomUUID().replace(/-/g, '')}`;
    const clientWallTimeUtc = new Date().toISOString();
    const payloadJson = JSON.stringify(params.payload);

    const canonical = `${eventId}|${deviceId}|${deviceSeq}|${params.studentId}|${params.eventType}|${payloadJson}|${prevEventHash}`;
    const eventHmac = crypto.createHmac('sha256', hmacKey).update(canonical).digest('hex');

    this.db
      .prepare(
        `INSERT INTO outbox_events (
          event_id, device_seq, school_id, device_id, student_id, class_id,
          event_type, monotonic_duration_ms, client_wall_time_utc, payload_json,
          prev_event_hash, event_hmac, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(
        eventId,
        deviceSeq,
        params.schoolId,
        deviceId,
        params.studentId,
        params.classId,
        params.eventType,
        Math.round(params.monotonicDurationMs),
        clientWallTimeUtc,
        payloadJson,
        prevEventHash,
        eventHmac
      );

    return {
      eventId,
      schemaVersion: 1,
      schoolId: params.schoolId,
      deviceId,
      deviceSeq,
      studentId: params.studentId,
      classId: params.classId,
      eventType: params.eventType,
      monotonicDurationMs: Math.round(params.monotonicDurationMs),
      clientWallTimeUtc,
      payload: params.payload,
      prevEventHash,
      eventHmac,
    };
  }

  public recordTypingSession(input: RecordSessionInput): {
    result: TypingRaceResult;
    student: StudentProfile;
  } {
    const existing = this.getStudentById(input.studentId);
    if (!existing) {
      throw new Error(`Student not found: ${input.studentId}`);
    }

    const isPractice = input.mode === 'guided_practice';
    const rewards = calculateRaceRewards({
      wpm: input.wpm,
      accuracy: input.accuracy,
      position: input.position,
      isPractice,
      previousBestWpm: existing.bestWpm,
      correctChars: input.correctChars,
    });

    // Check newly unlocked achievements
    const currentAchievements = new Set(existing.unlockedAchievements);
    const newlyUnlocked: string[] = [];
    const unlock = (id: string) => {
      if (!currentAchievements.has(id)) {
        currentAchievements.add(id);
        newlyUnlocked.push(id);
      }
    };

    if (!isPractice) unlock('first_race');
    if (isPractice) unlock('practice_dedicated');
    if (input.accuracy >= 96 && input.correctChars >= 25) unlock('precision_pilot');
    if (input.wpm >= 30 && input.accuracy >= 90) unlock('speed_breaker_30');
    if (!isPractice && input.position === 1) unlock('podium_champion');

    let bonusXp = 0;
    let bonusCoins = 0;
    for (const achId of newlyUnlocked) {
      const def = ACHIEVEMENTS.find((a) => a.id === achId);
      if (def) {
        bonusXp += def.xpBonus;
        bonusCoins += def.coinBonus;
      }
    }

    const totalXpEarned = rewards.xpEarned + bonusXp;
    const totalCoinsEarned = rewards.coinsEarned + bonusCoins;
    const newTotalXp = existing.xp + totalXpEarned;
    const newTotalCoins = existing.coins + totalCoinsEarned;
    const newBestWpm = Math.max(existing.bestWpm, input.wpm);
    const newCompletedMissions = existing.completedMissions + 1;

    // Recompute running average accuracy from local race_results
    const statsRow = this.db
      .prepare('SELECT COUNT(*) as cnt, AVG(accuracy) as avg_acc FROM race_results WHERE student_id = ?')
      .get(input.studentId) as { cnt: number; avg_acc: number | null };
    const prevCount = Number(statsRow.cnt ?? 0);
    const prevAvg = statsRow.avg_acc ?? existing.avgAccuracy;
    const newAvgAccuracy =
      Math.round(((prevAvg * prevCount + input.accuracy) / (prevCount + 1)) * 10) / 10;

    // Auto-unlock XP-earned cosmetic gear (zero paywalls!)
    const unlockedItems = new Set(existing.unlockedItems);
    for (const item of COSMETIC_ITEMS) {
      if (newTotalXp >= item.requiredXp) {
        unlockedItems.add(item.id);
      }
    }

    const sessionId = `ses_${crypto.randomUUID().replace(/-/g, '')}`;
    const completedAt = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO race_results (
            session_id, student_id, assignment_id, track_id, vehicle_id, mode,
            position, total_racers, wpm, accuracy, correct_chars, incorrect_chars,
            total_typed_chars, duration_ms, xp_earned, coins_earned, weak_keys_json, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          sessionId,
          input.studentId,
          input.assignmentId,
          input.trackId,
          input.vehicleId,
          input.mode,
          input.position,
          input.totalRacers,
          input.wpm,
          input.accuracy,
          input.correctChars,
          input.incorrectChars,
          input.totalTypedChars,
          Math.round(input.durationMs),
          totalXpEarned,
          totalCoinsEarned,
          JSON.stringify(input.weakKeys),
          completedAt
        );

      this.db
        .prepare(
          `UPDATE students
           SET xp = ?, coins = ?, best_wpm = ?, avg_accuracy = ?,
               completed_missions = ?, unlocked_items_json = ?,
               unlocked_achievements_json = ?, selected_vehicle = ?, last_activity_at = ?
           WHERE id = ?`
        )
        .run(
          newTotalXp,
          newTotalCoins,
          newBestWpm,
          newAvgAccuracy,
          newCompletedMissions,
          JSON.stringify(Array.from(unlockedItems)),
          JSON.stringify(Array.from(currentAchievements)),
          input.vehicleId,
          completedAt,
          input.studentId
        );

      this.appendOutboxEvent({
        schoolId: existing.schoolId,
        studentId: existing.id,
        classId: existing.classId,
        eventType: isPractice ? 'TYPING_PRACTICE_COMPLETED' : 'TYPING_RACE_COMPLETED',
        monotonicDurationMs: input.durationMs,
        payload: {
          sessionId,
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
          durationMs: Math.round(input.durationMs),
          ikiMeanMs: input.ikiMeanMs,
          ikiStddevMs: input.ikiStddevMs,
          ikiMinMs: input.ikiMinMs,
          backspaces: input.backspaces,
          weakKeys: input.weakKeys,
          xpDelta: totalXpEarned,
          coinsDelta: totalCoinsEarned,
          unlockedAchievements: newlyUnlocked,
        },
      });

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const updatedStudent = this.getStudentById(input.studentId)!;
    const result: TypingRaceResult = {
      sessionId,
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
      durationMs: Math.round(input.durationMs),
      xpEarned: totalXpEarned,
      coinsEarned: totalCoinsEarned,
      unlockedAchievements: newlyUnlocked,
      keystrokeStats: {
        ikiMeanMs: input.ikiMeanMs,
        ikiStddevMs: input.ikiStddevMs,
        ikiMinMs: input.ikiMinMs,
        backspaces: input.backspaces,
        weakKeys: input.weakKeys,
      },
      completedAt,
    };

    return { result, student: updatedStudent };
  }

  public getStudentHistory(studentId: string, limit = 20): TypingRaceResult[] {
    const rows = this.db
      .prepare('SELECT * FROM race_results WHERE student_id = ? ORDER BY completed_at DESC LIMIT ?')
      .all(studentId, limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      sessionId: String(r.session_id),
      studentId: String(r.student_id),
      assignmentId: r.assignment_id ? String(r.assignment_id) : null,
      trackId: r.track_id as TrackId,
      vehicleId: r.vehicle_id as VehicleId,
      mode: r.mode as TypingGameMode,
      position: Number(r.position),
      totalRacers: Number(r.total_racers),
      wpm: Number(r.wpm),
      accuracy: Number(r.accuracy),
      correctChars: Number(r.correct_chars),
      incorrectChars: Number(r.incorrect_chars),
      totalTypedChars: Number(r.total_typed_chars),
      durationMs: Number(r.duration_ms),
      xpEarned: Number(r.xp_earned),
      coinsEarned: Number(r.coins_earned),
      unlockedAchievements: [],
      keystrokeStats: {
        ikiMeanMs: 0,
        ikiStddevMs: 0,
        ikiMinMs: 0,
        backspaces: 0,
        weakKeys: JSON.parse(String(r.weak_keys_json ?? '{}')) as Record<string, number>,
      },
      completedAt: String(r.completed_at),
    }));
  }

  public getAssignmentsForClass(classId: string): Assignment[] {
    const rows = this.db
      .prepare('SELECT * FROM assignments WHERE class_id = ? AND status = ? ORDER BY deadline ASC')
      .all(classId, 'active') as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      schoolId: String(r.school_id),
      teacherId: String(r.teacher_id),
      classId: String(r.class_id),
      worldSlug: String(r.world_slug),
      gameSlug: String(r.game_slug),
      title: String(r.title),
      instructions: String(r.instructions),
      mode: r.mode as TypingGameMode,
      difficulty: r.difficulty as Assignment['difficulty'],
      targetWpm: Number(r.target_wpm),
      targetAccuracy: Number(r.target_accuracy),
      forgivingPunctuation: Boolean(r.forgiving_punctuation),
      deadline: String(r.deadline),
      xpReward: Number(r.xp_reward),
      coinReward: Number(r.coin_reward),
      status: r.status as Assignment['status'],
    }));
  }

  public getDailyMissionsForStudent(studentId: string): DailyMissionStatus[] {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todayRows = this.db
      .prepare('SELECT mode, accuracy, position FROM race_results WHERE student_id = ? AND completed_at LIKE ?')
      .all(studentId, `${todayPrefix}%`) as Array<{ mode: string; accuracy: number; position: number }>;

    const racesToday = todayRows.filter((r) => r.mode !== 'guided_practice').length;
    const practiceToday = todayRows.filter((r) => r.mode === 'guided_practice').length;
    const highAccToday = todayRows.filter((r) => r.accuracy >= 94).length;

    return [
      {
        id: 'daily_race_1',
        title: 'Complete 1 Typing Speedway Race',
        description: 'Finish any circuit race on Typing Speedway.',
        subject: 'Typing',
        target: 1,
        current: Math.min(1, racesToday),
        completed: racesToday >= 1,
        xpReward: 40,
        coinReward: 20,
      },
      {
        id: 'daily_practice_1',
        title: 'Home-Row Guided Practice',
        description: 'Complete 1 guided practice drill to sharpen finger placement.',
        subject: 'Typing',
        target: 1,
        current: Math.min(1, practiceToday),
        completed: practiceToday >= 1,
        xpReward: 35,
        coinReward: 15,
      },
      {
        id: 'daily_accuracy_1',
        title: 'Precision Explorer (94%+ Accuracy)',
        description: 'Score 94% accuracy or better in any typing session today.',
        subject: 'Accuracy',
        target: 1,
        current: Math.min(1, highAccToday),
        completed: highAccToday >= 1,
        xpReward: 50,
        coinReward: 30,
      },
    ];
  }

  public getPendingOutboxEvents(limit = 50): TelemetryEventEnvelope[] {
    const rows = this.db
      .prepare("SELECT * FROM outbox_events WHERE sync_status = 'pending' ORDER BY device_seq ASC LIMIT ?")
      .all(limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      eventId: String(r.event_id),
      schemaVersion: 1,
      schoolId: String(r.school_id),
      deviceId: String(r.device_id),
      deviceSeq: Number(r.device_seq),
      studentId: String(r.student_id),
      classId: String(r.class_id),
      eventType: r.event_type as TelemetryEventType,
      monotonicDurationMs: Number(r.monotonic_duration_ms),
      clientWallTimeUtc: String(r.client_wall_time_utc),
      payload: JSON.parse(String(r.payload_json)) as Record<string, unknown>,
      prevEventHash: String(r.prev_event_hash),
      eventHmac: String(r.event_hmac),
    }));
  }

  public getPendingOutboxCount(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) as cnt FROM outbox_events WHERE sync_status = 'pending'")
      .get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  public markEventsSynced(results: Array<{ eventId: string; status: string; reason?: string }>): void {
    const stmt = this.db.prepare(
      'UPDATE outbox_events SET sync_status = ?, synced_at = ?, sync_error = ? WHERE event_id = ?'
    );
    const now = new Date().toISOString();
    for (const r of results) {
      const nextStatus =
        r.status === 'ACCEPTED' || r.status === 'DUPLICATE_IGNORED' ? 'synced' : 'rejected';
      stmt.run(nextStatus, now, r.reason ?? null, r.eventId);
    }
  }

  public applyPullSnapshot(pull: SyncPullResponse): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO schools (id, name, school_code, address, subscription_status)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, address = excluded.address, subscription_status = excluded.subscription_status`
        )
        .run(
          pull.school.id,
          pull.school.name,
          pull.school.schoolCode,
          pull.school.address,
          pull.school.subscriptionStatus
        );

      const upsertClass = this.db.prepare(
        `INSERT INTO classes (id, school_id, class_name, academic_session, term, focus_lock_world, focus_lock_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           class_name = excluded.class_name,
           academic_session = excluded.academic_session,
           term = excluded.term,
           focus_lock_world = excluded.focus_lock_world,
           focus_lock_active = excluded.focus_lock_active`
      );
      for (const cls of pull.classes) {
        upsertClass.run(
          cls.id,
          cls.schoolId,
          cls.className,
          cls.academicSession,
          cls.term,
          cls.focusLockWorld,
          cls.focusLockActive ? 1 : 0
        );
      }

      const upsertStu = this.db.prepare(
        `INSERT INTO students (
          id, school_id, class_id, student_number, display_name, grade_level,
          pin_salt, pin_hash, avatar_json, xp, coins, best_wpm, avg_accuracy,
          completed_missions, unlocked_items_json, unlocked_achievements_json, selected_vehicle
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          class_id = excluded.class_id,
          display_name = excluded.display_name,
          grade_level = excluded.grade_level,
          pin_salt = excluded.pin_salt,
          pin_hash = excluded.pin_hash,
          xp = MAX(students.xp, excluded.xp),
          coins = MAX(students.coins, excluded.coins),
          best_wpm = MAX(students.best_wpm, excluded.best_wpm),
          completed_missions = MAX(students.completed_missions, excluded.completed_missions)`
      );
      for (const stu of pull.students) {
        upsertStu.run(
          stu.id,
          stu.schoolId,
          stu.classId,
          stu.studentNumber,
          stu.displayName,
          stu.gradeLevel,
          stu.pinSalt,
          stu.pinHash,
          JSON.stringify(stu.avatar),
          stu.xp,
          stu.coins,
          stu.bestWpm,
          stu.avgAccuracy,
          stu.completedMissions,
          JSON.stringify(stu.unlockedItems),
          JSON.stringify(stu.unlockedAchievements),
          stu.selectedVehicle
        );
      }

      const upsertAssignment = this.db.prepare(
        `INSERT INTO assignments (
          id, school_id, teacher_id, class_id, world_slug, game_slug,
          title, instructions, mode, difficulty, target_wpm, target_accuracy,
          forgiving_punctuation, deadline, xp_reward, coin_reward, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          instructions = excluded.instructions,
          mode = excluded.mode,
          difficulty = excluded.difficulty,
          target_wpm = excluded.target_wpm,
          target_accuracy = excluded.target_accuracy,
          forgiving_punctuation = excluded.forgiving_punctuation,
          deadline = excluded.deadline,
          status = excluded.status`
      );
      for (const asg of pull.assignments) {
        upsertAssignment.run(
          asg.id,
          asg.schoolId,
          asg.teacherId,
          asg.classId,
          asg.worldSlug,
          asg.gameSlug,
          asg.title,
          asg.instructions,
          asg.mode,
          asg.difficulty,
          asg.targetWpm,
          asg.targetAccuracy,
          asg.forgivingPunctuation ? 1 : 0,
          asg.deadline,
          asg.xpReward,
          asg.coinReward,
          asg.status
        );
      }

      this.setMeta('last_server_seq', String(pull.latestSeq));
      this.setMeta('last_synced_at', new Date().toISOString());
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public getLastSyncedAt(): string | null {
    return this.getMeta('last_synced_at');
  }

  public getLastServerSeq(): number {
    return Number(this.getMeta('last_server_seq') ?? 0);
  }

  public getSettings(): DesktopSettings {
    const raw = this.getMeta('settings_json');
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<DesktopSettings>) };
  }

  public updateSettings(patch: Partial<DesktopSettings>): DesktopSettings {
    const merged = { ...this.getSettings(), ...patch };
    this.setMeta('settings_json', JSON.stringify(merged));
    return merged;
  }

  public exportUsbSyncBundle(schoolCode: string): string {
    const pending = this.getPendingOutboxEvents(500);
    return JSON.stringify(
      {
        format: 'quasar-usb-sync-v1',
        exportedAtUtc: new Date().toISOString(),
        schoolCode,
        deviceId: this.getDeviceId(),
        events: pending,
      },
      null,
      2
    );
  }

  public getDbPath(): string {
    return this.dbPath;
  }

  public close(): void {
    this.db.close();
  }
}
