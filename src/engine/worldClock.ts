import type {
  WorldClockSpeedMode,
  WorldClockState,
  WorldTimeConfig,
} from '../types/game';
import {
  createDefaultWorldClock,
  DEFAULT_WORLD_TIME_CONFIG,
  MAX_WORLD_CLOCK_SECONDS_PER_DAY,
  MIN_WORLD_CLOCK_SECONDS_PER_DAY,
  sanitizeWorldClock,
  sanitizeWorldTimeConfig,
  WORLD_CLOCK_SPEED_PRESETS,
} from './migration';

// Every later deadline, term, and cooldown is stored in world days.

export const DEFAULT_MAX_CATCH_UP_DAYS = 30;
const MONTH_BOUNDARY_EPS = 1e-9;

export {
  createDefaultWorldClock,
  DEFAULT_WORLD_TIME_CONFIG,
  MAX_WORLD_CLOCK_SECONDS_PER_DAY,
  MIN_WORLD_CLOCK_SECONDS_PER_DAY,
  sanitizeWorldTimeConfig,
  WORLD_CLOCK_SPEED_PRESETS,
};

export interface WorldTickResult {
  clock: WorldClockState;
  monthsDue: number;
  daysCrossed: number;
}

export function getDerivedSecondsPerDay(
  worldTime?: Partial<WorldTimeConfig> | null
): number {
  const cfg = sanitizeWorldTimeConfig(worldTime);
  const raw = cfg.monthSeconds / cfg.daysPerMonth;
  return Math.max(
    MIN_WORLD_CLOCK_SECONDS_PER_DAY,
    Math.min(MAX_WORLD_CLOCK_SECONDS_PER_DAY, raw)
  );
}

function normalizeNowMs(nowMs: number): number {
  return typeof nowMs === 'number' && Number.isFinite(nowMs) && nowMs >= 0
    ? nowMs
    : Date.now();
}

/**
 * Pure world-clock settle helper:
 * - If `lastTickAt === null`, only sets `lastTickAt = nowMs` without advancing `worldDay`.
 * - If `paused`, advances `lastTickAt` to `nowMs` without adding days so paused time never leaks later.
 * - Otherwise adds `(nowMs - lastTickAt) / 1000 / secondsPerDay` days, capped at `maxCatchUpDays`.
 */
export function settleWorldClock(
  clock: WorldClockState,
  nowMs: number,
  maxCatchUpDays: number = DEFAULT_MAX_CATCH_UP_DAYS
): WorldClockState {
  const safeClock = sanitizeWorldClock(clock);
  const safeNowMs = normalizeNowMs(nowMs);

  if (safeClock.lastTickAt === null) {
    return {
      ...safeClock,
      lastTickAt: safeNowMs,
    };
  }

  const nextLastTickAt = Math.max(safeClock.lastTickAt, safeNowMs);

  if (safeClock.paused) {
    return {
      ...safeClock,
      lastTickAt: nextLastTickAt,
    };
  }

  const elapsedMs = Math.max(0, safeNowMs - safeClock.lastTickAt);
  const rawDeltaDays = elapsedMs / 1000 / safeClock.secondsPerDay;
  const safeCap =
    typeof maxCatchUpDays === 'number' && Number.isFinite(maxCatchUpDays)
      ? Math.max(0, maxCatchUpDays)
      : DEFAULT_MAX_CATCH_UP_DAYS;
  const addedDays = Math.min(rawDeltaDays, safeCap);

  return {
    ...safeClock,
    worldDay: safeClock.worldDay + addedDays,
    lastTickAt: nextLastTickAt,
  };
}

/**
 * Pure world tick:
 * - Derives `secondsPerDay = monthSeconds / daysPerMonth` (`speedMode: 'custom'`) before settling.
 * - If clock is paused, nothing moves (`monthsDue: 0`, `daysCrossed: 0`).
 * - If `battleActive && worldTime.pauseInBattle`, no days are added and `lastTickAt` moves to `nowMs`.
 * - Otherwise settles elapsed time capped by `maxCatchUpDays`, initializes `nextMonthAtDay` when null,
 *   or counts crossed month boundaries capped at `maxMonthsPerTick` (skipping extra boundaries so
 *   `nextMonthAtDay > worldDay` with no backlog).
 */
export function tickWorld(
  clock: WorldClockState,
  worldTime: Partial<WorldTimeConfig> | null | undefined,
  nowMs: number,
  battleActive = false
): WorldTickResult {
  const cfg = sanitizeWorldTimeConfig(worldTime);
  const safeClock = sanitizeWorldClock(clock);
  const safeNowMs = normalizeNowMs(nowMs);
  const derivedSecondsPerDay = getDerivedSecondsPerDay(cfg);

  const preparedClock: WorldClockState = {
    ...safeClock,
    speedMode: 'custom',
    secondsPerDay: derivedSecondsPerDay,
  };

  if (preparedClock.paused) {
    return {
      clock: settleWorldClock(preparedClock, safeNowMs, cfg.maxCatchUpDays),
      monthsDue: 0,
      daysCrossed: 0,
    };
  }

  if (battleActive && cfg.pauseInBattle) {
    const nextLastTickAt =
      preparedClock.lastTickAt === null
        ? safeNowMs
        : Math.max(preparedClock.lastTickAt, safeNowMs);
    return {
      clock: {
        ...preparedClock,
        lastTickAt: nextLastTickAt,
      },
      monthsDue: 0,
      daysCrossed: 0,
    };
  }

  const beforeDay = preparedClock.worldDay;
  const settled = settleWorldClock(preparedClock, safeNowMs, cfg.maxCatchUpDays);
  const afterDay = settled.worldDay;

  const rawDaysCrossed = Math.max(
    0,
    Math.floor(afterDay) - Math.floor(beforeDay)
  );
  const daysCrossed = Math.min(rawDaysCrossed, Math.floor(cfg.maxCatchUpDays));

  let nextMonthAtDay: number;
  let monthsDue = 0;

  if (
    settled.nextMonthAtDay === null ||
    settled.nextMonthAtDay === undefined
  ) {
    nextMonthAtDay = afterDay + cfg.daysPerMonth;
    monthsDue = 0;
  } else {
    nextMonthAtDay = settled.nextMonthAtDay;
    if (nextMonthAtDay <= afterDay + MONTH_BOUNDARY_EPS) {
      const crossed =
        Math.floor((afterDay + MONTH_BOUNDARY_EPS - nextMonthAtDay) / cfg.daysPerMonth) +
        1;
      monthsDue = Math.min(crossed, cfg.maxMonthsPerTick);
      nextMonthAtDay = nextMonthAtDay + crossed * cfg.daysPerMonth;
      while (nextMonthAtDay <= afterDay + MONTH_BOUNDARY_EPS) {
        nextMonthAtDay += cfg.daysPerMonth;
      }
    }
  }

  return {
    clock: {
      ...settled,
      nextMonthAtDay,
    },
    monthsDue,
    daysCrossed,
  };
}

/**
 * Changes world clock speed mode cleanly:
 * settles accumulated progress at the OLD speed first so `worldDay` stays continuous,
 * then applies the new speed (`fast`: 30s, `normal`: 180s, `slow`: 600s, `custom`: clamped).
 */
export function changeWorldSpeed(
  clock: WorldClockState,
  mode: WorldClockSpeedMode,
  nowMs: number,
  customSeconds?: number
): WorldClockState {
  const settled = settleWorldClock(clock, nowMs);

  let nextSecondsPerDay: number;
  if (mode === 'custom') {
    if (typeof customSeconds === 'number' && Number.isFinite(customSeconds)) {
      nextSecondsPerDay = Math.max(
        MIN_WORLD_CLOCK_SECONDS_PER_DAY,
        Math.min(MAX_WORLD_CLOCK_SECONDS_PER_DAY, customSeconds)
      );
    } else {
      nextSecondsPerDay = Math.max(
        MIN_WORLD_CLOCK_SECONDS_PER_DAY,
        Math.min(MAX_WORLD_CLOCK_SECONDS_PER_DAY, settled.secondsPerDay)
      );
    }
  } else {
    nextSecondsPerDay = WORLD_CLOCK_SPEED_PRESETS[mode];
  }

  return {
    ...settled,
    speedMode: mode,
    secondsPerDay: nextSecondsPerDay,
  };
}

/**
 * Resets the world clock back to day 0 with `lastTickAt` anchored to `nowMs`.
 */
export function resetWorldClock(nowMs: number = Date.now()): WorldClockState {
  const base = createDefaultWorldClock();
  return {
    ...base,
    worldDay: 0,
    lastTickAt: normalizeNowMs(nowMs),
    paused: false,
  };
}
