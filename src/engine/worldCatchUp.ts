import type { WorldClockState, WorldTimeConfig } from '../types/game';
import { sanitizeWorldClock, sanitizeWorldTimeConfig } from './migration';
import { getDerivedSecondsPerDay } from './worldClock';

export const CATCH_UP_STEP_THRESHOLD_DAYS = 5;
export const CATCH_UP_DEFAULT_STEP_DAYS = 3;
export const CATCH_UP_SLOW_STEP_MS = 50;
export const CATCH_UP_MIN_DISPLAY_MS = 700;
export const CATCH_UP_EXIT_MS = 400;
export const CATCH_UP_MIN_HOLD_BEFORE_EXIT_MS =
  CATCH_UP_MIN_DISPLAY_MS - CATCH_UP_EXIT_MS;

export interface WorldCatchUpEstimate {
  missedDays: number;
  rawDeltaDays: number;
  daysToCross: number;
  effectiveStartMs: number;
  targetEndMs: number;
  msPerDay: number;
  needsAnchorClamp: boolean;
  needsStepped: boolean;
}

export interface WorldCatchUpProgress {
  active: boolean;
  mode: 'full' | 'banner';
  phase: 'running' | 'exiting';
  totalDays: number;
  doneDays: number;
  remainingDays: number;
  startedAtMs: number;
  classId?: import('../types/game').MechClassId;
}

export interface WorldCatchUpRunResult {
  daysCrossed: number;
  monthsApplied: number;
  stepsRun: number;
  interrupted: boolean;
  totalMissedDays: number;
  skippedConcurrent: boolean;
}

function normalizeNowMs(nowMs: number): number {
  return typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs >= 0
    ? nowMs
    : Date.now();
}

export function estimateMissedWorldDays(
  clock: WorldClockState | null | undefined,
  worldTime: Partial<WorldTimeConfig> | null | undefined,
  nowMs: number = Date.now(),
  battleActive = false
): WorldCatchUpEstimate {
  const cfg = sanitizeWorldTimeConfig(worldTime);
  const safeClock = sanitizeWorldClock(clock);
  const safeNowMs = normalizeNowMs(nowMs);
  const secondsPerDay = getDerivedSecondsPerDay(cfg);
  const msPerDay = secondsPerDay * 1000;

  if (
    safeClock.paused ||
    (battleActive && cfg.pauseInBattle) ||
    safeClock.lastTickAt === null
  ) {
    return {
      missedDays: 0,
      rawDeltaDays: 0,
      daysToCross: 0,
      effectiveStartMs: safeClock.lastTickAt ?? safeNowMs,
      targetEndMs: safeNowMs,
      msPerDay,
      needsAnchorClamp: false,
      needsStepped: false,
    };
  }

  const elapsedMs = Math.max(0, safeNowMs - safeClock.lastTickAt);
  const rawDeltaDays = elapsedMs / msPerDay;
  const maxCap = Math.max(0, cfg.maxCatchUpDays);
  const missedDays = Math.min(rawDeltaDays, maxCap);
  const needsAnchorClamp = rawDeltaDays > maxCap && maxCap > 0;
  const effectiveStartMs = needsAnchorClamp
    ? safeNowMs - maxCap * msPerDay
    : safeClock.lastTickAt;
  const rawDaysCrossed = Math.max(
    0,
    Math.floor(safeClock.worldDay + missedDays) - Math.floor(safeClock.worldDay)
  );
  const daysToCross = Math.min(rawDaysCrossed, Math.floor(maxCap));

  return {
    missedDays,
    rawDeltaDays,
    daysToCross,
    effectiveStartMs,
    targetEndMs: safeNowMs,
    msPerDay,
    needsAnchorClamp,
    needsStepped: missedDays > CATCH_UP_STEP_THRESHOLD_DAYS,
  };
}

export function computeNextCatchUpStepMs(
  currentLastTickAt: number,
  targetEndMs: number,
  stepDays: number,
  msPerDay: number
): number {
  const safeStepDays = Math.max(1, stepDays);
  const candidate = currentLastTickAt + safeStepDays * msPerDay;
  if (candidate >= targetEndMs - 1) {
    return targetEndMs;
  }
  return candidate;
}

export function adjustCatchUpStepDays(
  currentStepDays: number,
  elapsedStepMs: number
): number {
  if (elapsedStepMs > CATCH_UP_SLOW_STEP_MS * 2) {
    return 1;
  }
  if (elapsedStepMs > CATCH_UP_SLOW_STEP_MS) {
    return Math.max(1, currentStepDays - 1);
  }
  return Math.max(1, Math.min(CATCH_UP_DEFAULT_STEP_DAYS, currentStepDays));
}

export function waitCatchUpFrame(): Promise<void> {
  if (
    typeof window !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function' &&
    (typeof document === 'undefined' || document.visibilityState !== 'hidden')
  ) {
    return new Promise((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  }
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export function waitCatchUpMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
