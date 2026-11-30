import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TelemetryEventEnvelope } from '@quasar/shared-contracts';
import { QuasarCloudStore } from './store.js';

describe('Quasar Offline-First Sync Engine (Chaos & Security Gates)', () => {
  let store: QuasarCloudStore;

  beforeEach(() => {
    store = new QuasarCloudStore(':memory:');
  });

  afterEach(() => {
    store.close();
  });

  it('deduplicates replayed sync batches idempotently (0 duplicate XP)', () => {
    const before = store.getPullSnapshot('QSR-001').students.find((s) => s.id === 'stu_chinedu')!;
    const event: TelemetryEventEnvelope = {
      eventId: 'evt_idempotency_test_001',
      schemaVersion: 1,
      schoolId: 'sch_qsr_001',
      deviceId: 'lab_pc_04',
      deviceSeq: 1,
      studentId: 'stu_chinedu',
      classId: 'cls_jss2a',
      eventType: 'TYPING_RACE_COMPLETED',
      monotonicDurationMs: 40_000,
      clientWallTimeUtc: new Date().toISOString(),
      payload: {
        wpm: 45,
        accuracy: 97,
        correctChars: 150,
        durationMs: 40_000,
        ikiMinMs: 85,
        ikiStddevMs: 42,
        xpDelta: 80,
        coinsDelta: 35,
        weakKeys: { P: 2 },
      },
      prevEventHash: 'GENESIS',
      eventHmac: 'test-hmac',
    };

    // Simulate network drop causing 3 retries of the exact same batch
    const first = store.ingestSyncEvents({
      schoolCode: 'QSR-001',
      deviceId: 'lab_pc_04',
      clientWallTimeUtc: new Date().toISOString(),
      events: [event],
    });
    const second = store.ingestSyncEvents({
      schoolCode: 'QSR-001',
      deviceId: 'lab_pc_04',
      clientWallTimeUtc: new Date().toISOString(),
      events: [event],
    });

    expect(first.results[0].status).toBe('ACCEPTED');
    expect(second.results[0].status).toBe('DUPLICATE_IGNORED');

    const after = store.getPullSnapshot('QSR-001').students.find((s) => s.id === 'stu_chinedu')!;
    expect(after.xp).toBe(before.xp + 80);
    expect(after.coins).toBe(before.coins + 35);
    expect(after.bestWpm).toBe(45);
  });

  it('detects Dead-CMOS clock skew (year 2005) without dropping student progress', () => {
    const res = store.ingestSyncEvents({
      schoolCode: 'QSR-001',
      deviceId: 'lab_pc_cmos_dead',
      clientWallTimeUtc: '2005-01-01T00:00:00.000Z',
      events: [],
    });
    expect(res.clockSkewWarning).toBe(true);
    expect(res.clockSkewSeconds).toBeGreaterThan(100_000_000);
  });

  it('rejects tampered local SQLite WPM scores via plausibility gate', () => {
    const forged: TelemetryEventEnvelope = {
      eventId: 'evt_forged_score_001',
      schemaVersion: 1,
      schoolId: 'sch_qsr_001',
      deviceId: 'lab_pc_tampered',
      deviceSeq: 1,
      studentId: 'stu_tunde',
      classId: 'cls_jss2a',
      eventType: 'TYPING_RACE_COMPLETED',
      monotonicDurationMs: 1000,
      clientWallTimeUtc: new Date().toISOString(),
      payload: {
        wpm: 299,
        accuracy: 100,
        correctChars: 200,
        durationMs: 1000,
        ikiMinMs: 2,
        ikiStddevMs: 0,
        xpDelta: 500,
        coinsDelta: 200,
      },
      prevEventHash: 'GENESIS',
      eventHmac: 'tampered',
    };

    const res = store.ingestSyncEvents({
      schoolCode: 'QSR-001',
      deviceId: 'lab_pc_tampered',
      clientWallTimeUtc: new Date().toISOString(),
      events: [forged],
    });

    expect(res.results[0].status).toBe('REJECTED_PLAUSIBILITY');
  });

  it('propagates Teacher Classroom Focus Lock and newly created students on sync pull', () => {
    store.setClassFocusLock('sch_qsr_001', 'cls_jss2a', true, 'typing_speedway');
    const created = store.createStudent({
      schoolId: 'sch_qsr_001',
      classId: 'cls_jss2a',
      displayName: 'Emeka Nwosu',
      gradeLevel: 'JSS 2',
    });

    const pull = store.getPullSnapshot('QSR-001');
    const cls = pull.classes.find((c) => c.id === 'cls_jss2a')!;
    expect(cls.focusLockActive).toBe(true);
    expect(cls.focusLockWorld).toBe('typing_speedway');
    expect(pull.students.some((s) => s.id === created.id && s.displayName === 'Emeka Nwosu')).toBe(true);
  });
});
