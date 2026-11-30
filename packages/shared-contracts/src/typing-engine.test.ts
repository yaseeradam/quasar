import { describe, expect, it } from 'vitest';
import {
  calculateAccuracy,
  calculateLevelFromXp,
  calculateRaceRewards,
  calculateWpm,
  computeKeystrokeStats,
  createTypingSession,
  processKeystroke,
  validateTypingPlausibility,
} from './typing-engine.js';

describe('Quasar Typing Engine', () => {
  it('computes WPM using exact spec formula (Correct Chars / 5) / Elapsed Minutes', () => {
    // 150 correct chars in 60 seconds = 30 WPM
    expect(calculateWpm(150, 60_000)).toBe(30);
    // 210 correct chars in 60 seconds = 42 WPM
    expect(calculateWpm(210, 60_000)).toBe(42);
    expect(calculateWpm(0, 60_000)).toBe(0);
  });

  it('computes Accuracy using exact spec formula (Correct / Total Typed) * 100', () => {
    expect(calculateAccuracy(95, 100)).toBe(95);
    expect(calculateAccuracy(49, 50)).toBe(98);
    expect(calculateAccuracy(0, 0)).toBe(100);
  });

  it('does not advance cursor on incorrect characters and records weak keys', () => {
    let session = createTypingSession('Star');
    let res = processKeystroke(session, 'S', 1000);
    session = res.nextState;
    expect(res.accepted).toBe(true);
    expect(session.cursorIndex).toBe(1);

    // Wrong key 'x' instead of 't'
    res = processKeystroke(session, 'x', 1200);
    session = res.nextState;
    expect(res.accepted).toBe(false);
    expect(session.cursorIndex).toBe(1);
    expect(session.incorrectChars).toBe(1);
    expect(session.hasActiveError).toBe(true);
    expect(session.weakKeys['T']).toBe(1);

    // Backspace clears active error indicator
    res = processKeystroke(session, 'Backspace', 1350);
    session = res.nextState;
    expect(session.hasActiveError).toBe(false);
    expect(session.backspaces).toBe(1);

    // Complete remaining characters
    for (const [idx, ch] of ['t', 'a', 'r'].entries()) {
      res = processKeystroke(session, ch, 1500 + idx * 180);
      session = res.nextState;
    }
    expect(res.isComplete).toBe(true);
    expect(session.correctChars).toBe(4);
    expect(session.totalTypedChars).toBe(5);
    expect(calculateAccuracy(session.correctChars, session.totalTypedChars)).toBe(80);
  });

  it('supports teacher-configurable forgiving capitalization for younger students', () => {
    const strict = createTypingSession('Abuja', { forgivingPunctuation: false });
    expect(processKeystroke(strict, 'a', 1000).accepted).toBe(false);

    const forgiving = createTypingSession('Abuja', { forgivingPunctuation: true });
    expect(processKeystroke(forgiving, 'a', 1000).accepted).toBe(true);
  });

  it('computes inter-keystroke cadence statistics and catches forged scores', () => {
    let session = createTypingSession('hello');
    const times = [1000, 1210, 1390, 1620, 1800];
    'hello'.split('').forEach((ch, idx) => {
      session = processKeystroke(session, ch, times[idx]).nextState;
    });
    const stats = computeKeystrokeStats(session);
    expect(stats.ikiMeanMs).toBeGreaterThan(150);
    expect(stats.ikiStddevMs).toBeGreaterThan(0);

    // Valid score passes
    expect(
      validateTypingPlausibility({
        wpm: 42,
        accuracy: 98,
        correctChars: 210,
        durationMs: 60_000,
        ikiMinMs: 90,
        ikiStddevMs: 45,
      }).plausible
    ).toBe(true);

    // Tampered SQLite score (250 WPM or zero bot variance) fails
    expect(
      validateTypingPlausibility({
        wpm: 250,
        accuracy: 100,
        correctChars: 200,
        durationMs: 60_000,
        ikiMinMs: 5,
        ikiStddevMs: 0,
      }).plausible
    ).toBe(false);
  });

  it('rewards accuracy and personal improvement in XP/Coins and computes levels', () => {
    const highAcc = calculateRaceRewards({
      wpm: 35,
      accuracy: 97,
      position: 1,
      isPractice: false,
      previousBestWpm: 30,
      correctChars: 120,
    });
    const lowAcc = calculateRaceRewards({
      wpm: 35,
      accuracy: 78,
      position: 4,
      isPractice: false,
      previousBestWpm: 40,
      correctChars: 120,
    });
    expect(highAcc.xpEarned).toBeGreaterThan(lowAcc.xpEarned);
    expect(highAcc.coinsEarned).toBeGreaterThan(lowAcc.coinsEarned);
    expect(calculateLevelFromXp(0).level).toBe(1);
    expect(calculateLevelFromXp(450).level).toBeGreaterThan(2);
  });
});
