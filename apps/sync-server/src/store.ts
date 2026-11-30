import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
type SqliteDb = InstanceType<typeof DatabaseSync>;
import {
  COSMETIC_ITEMS,
  calculateLevelFromXp,
  validateTypingPlausibility,
  type Assignment,
  type AvatarConfig,
  type Classroom,
  type School,
  type SyncEventAck,
  type SyncPullResponse,
  type TelemetryEventEnvelope,
  type TypingGameMode,
  type VehicleId,
} from '@quasar/shared-contracts';

export function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 32).toString('hex');
}

export class QuasarCloudStore {
  private db: SqliteDb;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
    this.seedDefaults();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS schools (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        school_code TEXT UNIQUE NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        subscription_status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS teachers (
        id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'teacher'
      );

      CREATE TABLE IF NOT EXISTS classes (
        id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        class_name TEXT NOT NULL,
        academic_session TEXT NOT NULL,
        term TEXT NOT NULL,
        focus_lock_world TEXT,
        focus_lock_active INTEGER NOT NULL DEFAULT 0,
        server_seq INTEGER NOT NULL DEFAULT 1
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
        last_activity_at TEXT,
        server_seq INTEGER NOT NULL DEFAULT 1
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
        status TEXT NOT NULL DEFAULT 'active',
        server_seq INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS telemetry_events (
        server_seq INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id TEXT UNIQUE NOT NULL,
        school_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        device_seq INTEGER NOT NULL,
        student_id TEXT NOT NULL,
        class_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        client_wall_time_utc TEXT NOT NULL,
        received_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS devices (
        device_id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        last_seen_utc TEXT NOT NULL,
        clock_skew_seconds INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS seq_counter (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        val INTEGER NOT NULL
      );

      INSERT OR IGNORE INTO seq_counter (id, val) VALUES (1, 1);
    `);
  }

  private nextSeq(): number {
    this.db.prepare('UPDATE seq_counter SET val = val + 1 WHERE id = 1').run();
    const row = this.db.prepare('SELECT val FROM seq_counter WHERE id = 1').get() as { val: number };
    return Number(row.val);
  }

  private getCurrentSeq(): number {
    const row = this.db.prepare('SELECT val FROM seq_counter WHERE id = 1').get() as { val: number };
    return Number(row.val);
  }

  private seedDefaults(): void {
    const exists = this.db.prepare('SELECT id FROM schools LIMIT 1').get();
    if (exists) return;

    const schoolId = 'sch_qsr_001';
    const classId = 'cls_jss2a';
    const teacherId = 'tch_demo_1';

    this.db
      .prepare('INSERT INTO schools (id, name, school_code, address, subscription_status) VALUES (?, ?, ?, ?, ?)')
      .run(schoolId, 'Quasar Horizon Academy', 'QSR-001', 'Abuja, Nigeria', 'active');

    const tSalt = 'qsr_teacher_salt_1';
    this.db
      .prepare('INSERT INTO teachers (id, school_id, name, email, password_salt, password_hash, role) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(teacherId, schoolId, 'Mrs. Aisha Ibrahim', 'teacher@quasar.edu', tSalt, hashSecret('quasar123', tSalt), 'teacher');

    this.db
      .prepare(
        `INSERT INTO classes (id, school_id, class_name, academic_session, term, focus_lock_world, focus_lock_active, server_seq)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(classId, schoolId, 'JSS 2A', '2026/2027', 'First Term', null, 0, this.nextSeq());

    const students = [
      { id: 'stu_chinedu', num: 'QSR-2026-001', name: 'Chinedu Okafor', pin: '1234', base: 'boy' as const, primary: '#2563EB', xp: 185, coins: 140, wpm: 38.4, acc: 96.5 },
      { id: 'stu_amina', num: 'QSR-2026-002', name: 'Amina Bello', pin: '2345', base: 'girl' as const, primary: '#8057E5', xp: 260, coins: 210, wpm: 41.2, acc: 97.1 },
      { id: 'stu_tunde', num: 'QSR-2026-003', name: 'Tunde Adeyemi', pin: '3456', base: 'boy' as const, primary: '#0EA5E9', xp: 90, coins: 75, wpm: 27.6, acc: 93.8 },
      { id: 'stu_zainab', num: 'QSR-2026-004', name: 'Zainab Musa', pin: '4567', base: 'girl' as const, primary: '#9333EA', xp: 120, coins: 95, wpm: 31.0, acc: 94.4 },
    ];

    const insertStu = this.db.prepare(
      `INSERT INTO students (
        id, school_id, class_id, student_number, display_name, grade_level,
        pin_salt, pin_hash, avatar_json, xp, coins, best_wpm, avg_accuracy,
        completed_missions, unlocked_items_json, unlocked_achievements_json,
        selected_vehicle, last_activity_at, server_seq
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const s of students) {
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
      const unlockedItems = COSMETIC_ITEMS.filter((item) => s.xp >= item.requiredXp).map((i) => i.id);
      insertStu.run(
        s.id,
        schoolId,
        classId,
        s.num,
        s.name,
        'JSS 2',
        salt,
        hashSecret(s.pin, salt),
        JSON.stringify(avatar),
        s.xp,
        s.coins,
        s.wpm,
        s.acc,
        2,
        JSON.stringify(unlockedItems),
        JSON.stringify(['first_race']),
        'nova_bolt',
        new Date().toISOString(),
        this.nextSeq()
      );
    }

    this.db
      .prepare(
        `INSERT INTO assignments (
          id, school_id, teacher_id, class_id, world_slug, game_slug,
          title, instructions, mode, difficulty, target_wpm, target_accuracy,
          forgiving_punctuation, deadline, xp_reward, coin_reward, status, server_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'asg_galaxy_sprint',
        schoolId,
        teacherId,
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
        'active',
        this.nextSeq()
      );

    // Seed baseline keystroke telemetry so teacher Weak-Key Heatmap shows realistic school data out of the box
    const seedEvents = [
      { id: 'evt_seed_1', stu: 'stu_chinedu', wpm: 38.4, acc: 96.5, weak: { Q: 2, P: 3, Shift: 2 } },
      { id: 'evt_seed_2', stu: 'stu_amina', wpm: 41.2, acc: 97.1, weak: { ';': 2, P: 1 } },
      { id: 'evt_seed_3', stu: 'stu_tunde', wpm: 27.6, acc: 93.8, weak: { Q: 4, Shift: 5, P: 4, ';': 3 } },
      { id: 'evt_seed_4', stu: 'stu_zainab', wpm: 31.0, acc: 94.4, weak: { Shift: 3, P: 2, "'": 2 } },
    ];
    for (const [idx, e] of seedEvents.entries()) {
      this.db
        .prepare(
          `INSERT INTO telemetry_events (
            event_id, school_id, device_id, device_seq, student_id, class_id,
            event_type, payload_json, client_wall_time_utc, received_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          e.id,
          schoolId,
          'lab_pc_seed',
          idx + 1,
          e.stu,
          classId,
          'TYPING_RACE_COMPLETED',
          JSON.stringify({
            wpm: e.wpm,
            accuracy: e.acc,
            correctChars: 96,
            durationMs: 32000,
            weakKeys: e.weak,
            xpDelta: 65,
            coinsDelta: 30,
          }),
          new Date(Date.now() - (4 - idx) * 86400_000).toISOString(),
          new Date().toISOString()
        );
    }
  }

  public authenticateTeacher(email: string, password: string): {
    ok: boolean;
    teacher?: { id: string; schoolId: string; name: string; email: string; role: string };
    school?: School;
  } {
    const row = this.db
      .prepare('SELECT * FROM teachers WHERE LOWER(email) = ?')
      .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return { ok: false };

    const expected = String(row.password_hash);
    const actual = hashSecret(password, String(row.password_salt));
    const match =
      expected.length === actual.length &&
      crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(actual, 'hex'));

    if (!match) return { ok: false };

    const schoolRow = this.db
      .prepare('SELECT id, name, school_code, address, subscription_status FROM schools WHERE id = ?')
      .get(String(row.school_id)) as Record<string, unknown>;

    return {
      ok: true,
      teacher: {
        id: String(row.id),
        schoolId: String(row.school_id),
        name: String(row.name),
        email: String(row.email),
        role: String(row.role),
      },
      school: {
        id: String(schoolRow.id),
        name: String(schoolRow.name),
        schoolCode: String(schoolRow.school_code),
        address: String(schoolRow.address),
        subscriptionStatus: schoolRow.subscription_status as School['subscriptionStatus'],
      },
    };
  }

  public ingestSyncEvents(params: {
    schoolCode: string;
    deviceId: string;
    clientWallTimeUtc: string;
    events: TelemetryEventEnvelope[];
  }): {
    serverTimeUtc: string;
    clockSkewSeconds: number;
    clockSkewWarning: boolean;
    results: SyncEventAck[];
  } {
    const serverNowMs = Date.now();
    const serverTimeUtc = new Date(serverNowMs).toISOString();
    const clientMs = Date.parse(params.clientWallTimeUtc);
    const clockSkewSeconds = Number.isNaN(clientMs)
      ? 0
      : Math.round(Math.abs(serverNowMs - clientMs) / 1000);
    const clockSkewWarning = clockSkewSeconds > 300;

    const schoolRow = this.db
      .prepare('SELECT id FROM schools WHERE UPPER(school_code) = ?')
      .get(params.schoolCode.trim().toUpperCase()) as { id: string } | undefined;

    if (!schoolRow) {
      throw new Error(`Unknown schoolCode: ${params.schoolCode}`);
    }

    // Track device heartbeat
    this.db
      .prepare(
        `INSERT INTO devices (device_id, school_id, last_seen_utc, clock_skew_seconds)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(device_id) DO UPDATE SET last_seen_utc = excluded.last_seen_utc, clock_skew_seconds = excluded.clock_skew_seconds`
      )
      .run(params.deviceId, schoolRow.id, serverTimeUtc, clockSkewSeconds);

    const results: SyncEventAck[] = [];

    for (const evt of params.events) {
      // 1. Idempotency deduplication check
      const dup = this.db
        .prepare('SELECT event_id FROM telemetry_events WHERE event_id = ?')
        .get(evt.eventId);
      if (dup) {
        results.push({ eventId: evt.eventId, status: 'DUPLICATE_IGNORED' });
        continue;
      }

      // 2. Plausibility gate on typing events
      if (evt.eventType === 'TYPING_RACE_COMPLETED' || evt.eventType === 'TYPING_PRACTICE_COMPLETED') {
        const p = evt.payload as Record<string, number>;
        const check = validateTypingPlausibility({
          wpm: Number(p.wpm ?? 0),
          accuracy: Number(p.accuracy ?? 0),
          correctChars: Number(p.correctChars ?? 0),
          durationMs: Number(p.durationMs ?? evt.monotonicDurationMs ?? 0),
          ikiMinMs: Number(p.ikiMinMs ?? 0),
          ikiStddevMs: Number(p.ikiStddevMs ?? 0),
        });
        if (!check.plausible) {
          results.push({
            eventId: evt.eventId,
            status: 'REJECTED_PLAUSIBILITY',
            reason: check.reason,
          });
          continue;
        }
      }

      // 3. Atomic ledger write + associative delta projection
      this.db.exec('BEGIN IMMEDIATE');
      try {
        this.db
          .prepare(
            `INSERT INTO telemetry_events (
              event_id, school_id, device_id, device_seq, student_id, class_id,
              event_type, payload_json, client_wall_time_utc, received_at_utc
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            evt.eventId,
            schoolRow.id,
            evt.deviceId,
            evt.deviceSeq,
            evt.studentId,
            evt.classId,
            evt.eventType,
            JSON.stringify(evt.payload),
            evt.clientWallTimeUtc,
            serverTimeUtc
          );

        if (
          evt.eventType === 'TYPING_RACE_COMPLETED' ||
          evt.eventType === 'TYPING_PRACTICE_COMPLETED'
        ) {
          const p = evt.payload as Record<string, unknown>;
          const xpDelta = Math.max(0, Math.min(500, Number(p.xpDelta ?? 0)));
          const coinsDelta = Math.max(0, Math.min(300, Number(p.coinsDelta ?? 0)));
          const wpm = Number(p.wpm ?? 0);
          const acc = Number(p.accuracy ?? 100);

          const stu = this.db
            .prepare('SELECT xp, coins, best_wpm, avg_accuracy, completed_missions FROM students WHERE id = ?')
            .get(evt.studentId) as Record<string, number> | undefined;

          if (stu) {
            const nextXp = Number(stu.xp) + xpDelta;
            const nextCoins = Number(stu.coins) + coinsDelta;
            const nextBestWpm = Math.max(Number(stu.best_wpm), wpm);
            const nextCompleted = Number(stu.completed_missions) + 1;
            const nextAvgAcc =
              Math.round(((Number(stu.avg_accuracy) * Number(stu.completed_missions) + acc) / nextCompleted) * 10) /
              10;
            const unlockedItems = COSMETIC_ITEMS.filter((i) => nextXp >= i.requiredXp).map((i) => i.id);

            this.db
              .prepare(
                `UPDATE students
                 SET xp = ?, coins = ?, best_wpm = ?, avg_accuracy = ?, completed_missions = ?,
                     unlocked_items_json = ?, last_activity_at = ?, server_seq = ?
                 WHERE id = ?`
              )
              .run(
                nextXp,
                nextCoins,
                nextBestWpm,
                nextAvgAcc,
                nextCompleted,
                JSON.stringify(unlockedItems),
                serverTimeUtc,
                this.nextSeq(),
                evt.studentId
              );
          }
        } else if (evt.eventType === 'AVATAR_UPDATED') {
          const p = evt.payload as { avatar?: AvatarConfig; selectedVehicle?: VehicleId };
          if (p.avatar) {
            this.db
              .prepare('UPDATE students SET avatar_json = ?, selected_vehicle = COALESCE(?, selected_vehicle), server_seq = ? WHERE id = ?')
              .run(JSON.stringify(p.avatar), p.selectedVehicle ?? null, this.nextSeq(), evt.studentId);
          }
        }

        this.db.exec('COMMIT');
        results.push({ eventId: evt.eventId, status: 'ACCEPTED' });
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    }

    return { serverTimeUtc, clockSkewSeconds, clockSkewWarning, results };
  }

  public getPullSnapshot(schoolCode: string): SyncPullResponse {
    const schoolRow = this.db
      .prepare('SELECT id, name, school_code, address, subscription_status FROM schools WHERE UPPER(school_code) = ?')
      .get(schoolCode.trim().toUpperCase()) as Record<string, unknown> | undefined;
    if (!schoolRow) {
      throw new Error(`School not found: ${schoolCode}`);
    }

    const schoolId = String(schoolRow.id);
    const school: School = {
      id: schoolId,
      name: String(schoolRow.name),
      schoolCode: String(schoolRow.school_code),
      address: String(schoolRow.address),
      subscriptionStatus: schoolRow.subscription_status as School['subscriptionStatus'],
    };

    const classRows = this.db
      .prepare('SELECT * FROM classes WHERE school_id = ? ORDER BY class_name ASC')
      .all(schoolId) as Array<Record<string, unknown>>;
    const classes: Classroom[] = classRows.map((c) => ({
      id: String(c.id),
      schoolId,
      className: String(c.class_name),
      academicSession: String(c.academic_session),
      term: String(c.term),
      focusLockWorld: c.focus_lock_world ? String(c.focus_lock_world) : null,
      focusLockActive: Boolean(c.focus_lock_active),
    }));

    const studentRows = this.db
      .prepare('SELECT * FROM students WHERE school_id = ? ORDER BY display_name ASC')
      .all(schoolId) as Array<Record<string, unknown>>;

    const students = studentRows.map((s) => ({
      id: String(s.id),
      schoolId,
      classId: String(s.class_id),
      studentNumber: String(s.student_number),
      displayName: String(s.display_name),
      gradeLevel: String(s.grade_level),
      pinSalt: String(s.pin_salt),
      pinHash: String(s.pin_hash),
      avatar: JSON.parse(String(s.avatar_json)) as AvatarConfig,
      xp: Number(s.xp),
      coins: Number(s.coins),
      bestWpm: Number(s.best_wpm),
      avgAccuracy: Number(s.avg_accuracy),
      completedMissions: Number(s.completed_missions),
      unlockedItems: JSON.parse(String(s.unlocked_items_json)) as string[],
      unlockedAchievements: JSON.parse(String(s.unlocked_achievements_json)) as string[],
      selectedVehicle: (s.selected_vehicle as VehicleId) || 'nova_bolt',
    }));

    const assignmentRows = this.db
      .prepare('SELECT * FROM assignments WHERE school_id = ? ORDER BY deadline ASC')
      .all(schoolId) as Array<Record<string, unknown>>;

    const assignments: Assignment[] = assignmentRows.map((a) => ({
      id: String(a.id),
      schoolId,
      teacherId: String(a.teacher_id),
      classId: String(a.class_id),
      worldSlug: String(a.world_slug),
      gameSlug: String(a.game_slug),
      title: String(a.title),
      instructions: String(a.instructions),
      mode: a.mode as TypingGameMode,
      difficulty: a.difficulty as Assignment['difficulty'],
      targetWpm: Number(a.target_wpm),
      targetAccuracy: Number(a.target_accuracy),
      forgivingPunctuation: Boolean(a.forgiving_punctuation),
      deadline: String(a.deadline),
      xpReward: Number(a.xp_reward),
      coinReward: Number(a.coin_reward),
      status: a.status as Assignment['status'],
    }));

    return {
      serverTimeUtc: new Date().toISOString(),
      latestSeq: this.getCurrentSeq(),
      school,
      classes,
      students,
      assignments,
    };
  }

  public getTeacherDashboard(schoolId: string) {
    const school = this.db
      .prepare('SELECT id, name, school_code, address, subscription_status FROM schools WHERE id = ?')
      .get(schoolId) as Record<string, unknown>;

    const classes = this.db
      .prepare('SELECT * FROM classes WHERE school_id = ? ORDER BY class_name ASC')
      .all(schoolId) as Array<Record<string, unknown>>;

    const classMap = new Map(classes.map((c) => [String(c.id), String(c.class_name)]));

    const students = (
      this.db
        .prepare('SELECT * FROM students WHERE school_id = ? ORDER BY display_name ASC')
        .all(schoolId) as Array<Record<string, unknown>>
    ).map((s) => {
      const xp = Number(s.xp);
      return {
        id: String(s.id),
        classId: String(s.class_id),
        className: classMap.get(String(s.class_id)) ?? 'Class',
        studentNumber: String(s.student_number),
        displayName: String(s.display_name),
        gradeLevel: String(s.grade_level),
        level: calculateLevelFromXp(xp).level,
        xp,
        coins: Number(s.coins),
        bestWpm: Number(s.best_wpm),
        avgAccuracy: Number(s.avg_accuracy),
        completedMissions: Number(s.completed_missions),
        lastActivityAt: s.last_activity_at ? String(s.last_activity_at) : null,
      };
    });

    const assignments = this.db
      .prepare('SELECT * FROM assignments WHERE school_id = ? ORDER BY deadline ASC')
      .all(schoolId) as Array<Record<string, unknown>>;

    const events = this.db
      .prepare(
        "SELECT payload_json, received_at_utc, student_id FROM telemetry_events WHERE school_id = ? AND event_type IN ('TYPING_RACE_COMPLETED', 'TYPING_PRACTICE_COMPLETED') ORDER BY server_seq DESC LIMIT 200"
      )
      .all(schoolId) as Array<{ payload_json: string; received_at_utc: string; student_id: string }>;

    const weakKeyHeatmap: Record<string, number> = {};
    for (const e of events) {
      const p = JSON.parse(e.payload_json) as { weakKeys?: Record<string, number> };
      if (p.weakKeys) {
        for (const [k, cnt] of Object.entries(p.weakKeys)) {
          weakKeyHeatmap[k] = (weakKeyHeatmap[k] ?? 0) + Number(cnt);
        }
      }
    }

    const devices = this.db
      .prepare('SELECT * FROM devices WHERE school_id = ? ORDER BY last_seen_utc DESC')
      .all(schoolId) as Array<Record<string, unknown>>;

    const avgWpm =
      students.length > 0
        ? Math.round((students.reduce((acc, s) => acc + s.bestWpm, 0) / students.length) * 10) / 10
        : 0;
    const avgAccuracy =
      students.length > 0
        ? Math.round((students.reduce((acc, s) => acc + s.avgAccuracy, 0) / students.length) * 10) / 10
        : 100;
    const totalCompletedMissions = students.reduce((acc, s) => acc + s.completedMissions, 0);

    return {
      school: {
        id: String(school.id),
        name: String(school.name),
        schoolCode: String(school.school_code),
      },
      kpis: {
        totalStudents: students.length,
        totalClasses: classes.length,
        activeAssignments: assignments.filter((a) => a.status === 'active').length,
        completedMissions: totalCompletedMissions,
        avgWpm,
        avgAccuracy,
        connectedDevices: devices.length,
      },
      classes: classes.map((c) => ({
        id: String(c.id),
        schoolId,
        className: String(c.class_name),
        academicSession: String(c.academic_session),
        term: String(c.term),
        focusLockWorld: c.focus_lock_world ? String(c.focus_lock_world) : null,
        focusLockActive: Boolean(c.focus_lock_active),
      })),
      students,
      assignments: assignments.map((a) => ({
        id: String(a.id),
        classId: String(a.class_id),
        className: classMap.get(String(a.class_id)) ?? 'Class',
        title: String(a.title),
        instructions: String(a.instructions),
        mode: String(a.mode),
        difficulty: String(a.difficulty),
        targetWpm: Number(a.target_wpm),
        targetAccuracy: Number(a.target_accuracy),
        forgivingPunctuation: Boolean(a.forgiving_punctuation),
        deadline: String(a.deadline),
        status: String(a.status),
      })),
      weakKeyHeatmap,
      devices,
    };
  }

  public createClass(params: {
    schoolId: string;
    className: string;
    academicSession: string;
    term: string;
  }): Classroom {
    const id = `cls_${crypto.randomBytes(4).toString('hex')}`;
    this.db
      .prepare(
        `INSERT INTO classes (id, school_id, class_name, academic_session, term, focus_lock_world, focus_lock_active, server_seq)
         VALUES (?, ?, ?, ?, ?, NULL, 0, ?)`
      )
      .run(id, params.schoolId, params.className.trim(), params.academicSession, params.term, this.nextSeq());

    return {
      id,
      schoolId: params.schoolId,
      className: params.className.trim(),
      academicSession: params.academicSession,
      term: params.term,
      focusLockWorld: null,
      focusLockActive: false,
    };
  }

  public deleteClass(schoolId: string, classId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM classes WHERE id = ? AND school_id = ?')
      .run(classId, schoolId);
    this.nextSeq();
    return Number(res.changes) > 0;
  }

  public setClassFocusLock(
    schoolId: string,
    classId: string,
    active: boolean,
    worldSlug: string | null
  ): void {
    this.db
      .prepare(
        'UPDATE classes SET focus_lock_active = ?, focus_lock_world = ?, server_seq = ? WHERE id = ? AND school_id = ?'
      )
      .run(active ? 1 : 0, active ? worldSlug ?? 'typing_speedway' : null, this.nextSeq(), classId, schoolId);
  }

  public createStudent(params: {
    schoolId: string;
    classId: string;
    displayName: string;
    gradeLevel: string;
    base?: 'boy' | 'girl';
  }): { id: string; studentNumber: string; displayName: string; generatedPin: string } {
    const id = `stu_${crypto.randomBytes(4).toString('hex')}`;
    const generatedPin = String(1000 + crypto.randomInt(0, 9000));
    const salt = `qsr_salt_${id}`;
    const studentNumber = `QSR-2026-${crypto.randomInt(100, 999)}`;
    const base = params.base ?? 'boy';
    const avatar: AvatarConfig = {
      base,
      primaryColor: base === 'girl' ? '#8057E5' : '#2563EB',
      accentColor: '#36D5F2',
      hairColor: '#1E1B2E',
      skinTone: '#7C4D34',
      headgear: 'none',
      backpack: 'scout_pack',
    };

    this.db
      .prepare(
        `INSERT INTO students (
          id, school_id, class_id, student_number, display_name, grade_level,
          pin_salt, pin_hash, avatar_json, xp, coins, best_wpm, avg_accuracy,
          completed_missions, unlocked_items_json, unlocked_achievements_json,
          selected_vehicle, server_seq
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 100, 0, '["cyber_visor","scout_pack"]', '[]', 'nova_bolt', ?)`
      )
      .run(
        id,
        params.schoolId,
        params.classId,
        studentNumber,
        params.displayName.trim(),
        params.gradeLevel,
        salt,
        hashSecret(generatedPin, salt),
        JSON.stringify(avatar),
        this.nextSeq()
      );

    return { id, studentNumber, displayName: params.displayName.trim(), generatedPin };
  }

  public resetStudentPin(schoolId: string, studentId: string): string {
    const newPin = String(1000 + crypto.randomInt(0, 9000));
    const salt = `qsr_salt_${studentId}_${Date.now()}`;
    this.db
      .prepare('UPDATE students SET pin_salt = ?, pin_hash = ?, server_seq = ? WHERE id = ? AND school_id = ?')
      .run(salt, hashSecret(newPin, salt), this.nextSeq(), studentId, schoolId);
    return newPin;
  }

  public createAssignment(params: {
    schoolId: string;
    teacherId: string;
    classId: string;
    title: string;
    instructions: string;
    mode: TypingGameMode;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    targetWpm: number;
    targetAccuracy: number;
    forgivingPunctuation: boolean;
    deadline: string;
  }) {
    const id = `asg_${crypto.randomBytes(4).toString('hex')}`;
    this.db
      .prepare(
        `INSERT INTO assignments (
          id, school_id, teacher_id, class_id, world_slug, game_slug,
          title, instructions, mode, difficulty, target_wpm, target_accuracy,
          forgiving_punctuation, deadline, xp_reward, coin_reward, status, server_seq
        ) VALUES (?, ?, ?, ?, 'typing_speedway', 'typing_speedway', ?, ?, ?, ?, ?, ?, ?, ?, 100, 50, 'active', ?)`
      )
      .run(
        id,
        params.schoolId,
        params.teacherId,
        params.classId,
        params.title.trim(),
        params.instructions.trim(),
        params.mode,
        params.difficulty,
        params.targetWpm,
        params.targetAccuracy,
        params.forgivingPunctuation ? 1 : 0,
        params.deadline,
        this.nextSeq()
      );
    return { id };
  }

  public exportClassCsv(schoolId: string): string {
    const dash = this.getTeacherDashboard(schoolId);
    const header = 'Student Number,Student Name,Class,Level,XP,Best WPM,Avg Accuracy (%),Completed Missions,Last Activity';
    const lines = dash.students.map((s) =>
      [
        s.studentNumber,
        `"${s.displayName.replace(/"/g, '""')}"`,
        `"${s.className}"`,
        s.level,
        s.xp,
        s.bestWpm,
        s.avgAccuracy,
        s.completedMissions,
        s.lastActivityAt ?? 'Never',
      ].join(',')
    );
    return [header, ...lines].join('\n');
  }

  public close(): void {
    this.db.close();
  }
}
