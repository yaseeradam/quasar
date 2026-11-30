import type { KeystrokeStats } from './types.js';

export interface TypingSessionState {
  targetText: string;
  cursorIndex: number;
  correctChars: number;
  incorrectChars: number;
  totalTypedChars: number;
  backspaces: number;
  currentStreak: number;
  bestStreak: number;
  hasActiveError: boolean;
  lastWrongChar: string | null;
  startedAtMs: number | null;
  completedAtMs: number | null;
  lastKeystrokeAtMs: number | null;
  intervalsMs: number[];
  weakKeys: Record<string, number>;
  forgivingPunctuation: boolean;
}

export function createTypingSession(
  targetText: string,
  options?: { forgivingPunctuation?: boolean }
): TypingSessionState {
  return {
    targetText,
    cursorIndex: 0,
    correctChars: 0,
    incorrectChars: 0,
    totalTypedChars: 0,
    backspaces: 0,
    currentStreak: 0,
    bestStreak: 0,
    hasActiveError: false,
    lastWrongChar: null,
    startedAtMs: null,
    completedAtMs: null,
    lastKeystrokeAtMs: null,
    intervalsMs: [],
    weakKeys: {},
    forgivingPunctuation: options?.forgivingPunctuation ?? false,
  };
}

function isMatch(expected: string, typed: string, forgivingPunctuation: boolean): boolean {
  if (expected === typed) return true;
  if (forgivingPunctuation) {
    // Allow case-insensitive matching for younger primary grades when teacher enables forgiving mode
    if (expected.toLowerCase() === typed.toLowerCase()) return true;
  }
  return false;
}

export function processKeystroke(
  state: TypingSessionState,
  key: string,
  nowMs: number
): { nextState: TypingSessionState; accepted: boolean; isComplete: boolean } {
  if (state.completedAtMs !== null) {
    return { nextState: state, accepted: false, isComplete: true };
  }

  // Handle Backspace
  if (key === 'Backspace') {
    const next: TypingSessionState = {
      ...state,
      backspaces: state.backspaces + 1,
      hasActiveError: false,
      lastWrongChar: null,
    };
    return { nextState: next, accepted: false, isComplete: false };
  }

  // Ignore non-character control keys
  if (key.length !== 1) {
    return { nextState: state, accepted: false, isComplete: false };
  }

  const startedAtMs = state.startedAtMs ?? nowMs;
  const intervalsMs = [...state.intervalsMs];
  if (state.lastKeystrokeAtMs !== null) {
    const delta = Math.max(0, nowMs - state.lastKeystrokeAtMs);
    // Ignore long pauses (>5s inactivity) when computing typing cadence statistics
    if (delta <= 5000) {
      intervalsMs.push(delta);
    }
  }

  const expectedChar = state.targetText[state.cursorIndex];
  const matched = isMatch(expectedChar, key, state.forgivingPunctuation);
  const weakKeys = { ...state.weakKeys };

  if (matched) {
    const nextCursor = state.cursorIndex + 1;
    const isComplete = nextCursor >= state.targetText.length;
    const nextStreak = state.currentStreak + 1;

    return {
      nextState: {
        ...state,
        cursorIndex: nextCursor,
        correctChars: state.correctChars + 1,
        totalTypedChars: state.totalTypedChars + 1,
        currentStreak: nextStreak,
        bestStreak: Math.max(state.bestStreak, nextStreak),
        hasActiveError: false,
        lastWrongChar: null,
        startedAtMs,
        completedAtMs: isComplete ? nowMs : null,
        lastKeystrokeAtMs: nowMs,
        intervalsMs,
        weakKeys,
      },
      accepted: true,
      isComplete,
    };
  }

  // Incorrect character does NOT advance completed text cursor
  const normalizedKey = expectedChar === ' ' ? 'Space' : expectedChar.toUpperCase();
  weakKeys[normalizedKey] = (weakKeys[normalizedKey] ?? 0) + 1;

  return {
    nextState: {
      ...state,
      incorrectChars: state.incorrectChars + 1,
      totalTypedChars: state.totalTypedChars + 1,
      currentStreak: 0,
      hasActiveError: true,
      lastWrongChar: key,
      startedAtMs,
      lastKeystrokeAtMs: nowMs,
      intervalsMs,
      weakKeys,
    },
    accepted: false,
    isComplete: false,
  };
}

/**
 * Spec Formula: WPM = (Correct Characters / 5) / Elapsed Minutes
 */
export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const elapsedMinutes = Math.max(elapsedMs, 500) / 60000;
  return Math.round(((correctChars / 5) / elapsedMinutes) * 10) / 10;
}

/**
 * Spec Formula: Accuracy = (Correct Characters / Total Characters Typed) × 100
 */
export function calculateAccuracy(correctChars: number, totalTypedChars: number): number {
  if (totalTypedChars <= 0) return 100;
  const raw = (correctChars / totalTypedChars) * 100;
  return Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
}

export function calculateProgress(cursorIndex: number, targetLength: number): number {
  if (targetLength <= 0) return 0;
  return Math.min(1, Math.max(0, cursorIndex / targetLength));
}

export function computeKeystrokeStats(state: TypingSessionState): KeystrokeStats {
  const n = state.intervalsMs.length;
  if (n === 0) {
    return {
      ikiMeanMs: 0,
      ikiStddevMs: 0,
      ikiMinMs: 0,
      backspaces: state.backspaces,
      weakKeys: { ...state.weakKeys },
    };
  }

  const sum = state.intervalsMs.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const variance = state.intervalsMs.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const min = Math.min(...state.intervalsMs);

  return {
    ikiMeanMs: Math.round(mean),
    ikiStddevMs: Math.round(Math.sqrt(variance)),
    ikiMinMs: Math.round(min),
    backspaces: state.backspaces,
    weakKeys: { ...state.weakKeys },
  };
}

/**
 * Rewards accuracy, persistence, personal improvement, and position (never speed alone).
 */
export function calculateRaceRewards(params: {
  wpm: number;
  accuracy: number;
  position: number;
  isPractice: boolean;
  previousBestWpm: number;
  correctChars: number;
}): { xpEarned: number; coinsEarned: number } {
  const completionXp = Math.max(20, Math.round(params.correctChars * 0.25));
  const accuracyBonusXp = params.accuracy >= 95 ? 35 : params.accuracy >= 88 ? 20 : 10;
  const positionBonusXp = params.isPractice
    ? 10
    : params.position === 1
      ? 35
      : params.position === 2
        ? 25
        : params.position === 3
          ? 15
          : 10;
  const improvementBonusXp =
    params.previousBestWpm > 0 && params.wpm > params.previousBestWpm ? 25 : 0;

  const xpEarned = completionXp + accuracyBonusXp + positionBonusXp + improvementBonusXp;
  const coinsEarned = Math.round(xpEarned * 0.45) + (params.accuracy >= 96 ? 15 : 5);

  return { xpEarned, coinsEarned };
}

export function calculateLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  // Smooth quadratic progression: Level 1 -> 0 XP, Level 2 -> 120 XP, Level 3 -> 280 XP, etc.
  let level = 1;
  let threshold = 0;
  while (true) {
    const needed = 100 + level * 40;
    if (totalXp < threshold + needed) {
      const currentLevelXp = totalXp - threshold;
      return {
        level,
        currentLevelXp,
        nextLevelXp: needed,
        progressPct: Math.min(100, Math.round((currentLevelXp / needed) * 100)),
      };
    }
    threshold += needed;
    level += 1;
  }
}

/**
 * Server-side & sync plausibility check against tampered SQLite/forged typing scores.
 */
export function validateTypingPlausibility(params: {
  wpm: number;
  accuracy: number;
  correctChars: number;
  durationMs: number;
  ikiMinMs: number;
  ikiStddevMs: number;
}): { plausible: boolean; reason?: string } {
  if (params.wpm < 0 || params.wpm > 220) {
    return { plausible: false, reason: 'WPM outside human physical bounds (0-220)' };
  }
  if (params.accuracy < 0 || params.accuracy > 100) {
    return { plausible: false, reason: 'Accuracy outside 0-100%' };
  }
  if (params.durationMs < 1500 && params.correctChars > 25) {
    return { plausible: false, reason: 'Session duration impossibly short for character count' };
  }
  const recomputed = calculateWpm(params.correctChars, params.durationMs);
  if (Math.abs(recomputed - params.wpm) > 8) {
    return {
      plausible: false,
      reason: `Reported WPM (${params.wpm}) diverges from recomputed WPM (${recomputed})`,
    };
  }
  if (params.correctChars > 40 && params.wpm > 90 && params.ikiStddevMs === 0) {
    return { plausible: false, reason: 'Zero inter-keystroke variance suggests automated bot input' };
  }
  return { plausible: true };
}
