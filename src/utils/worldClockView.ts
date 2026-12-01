import { getWorldSpeedPreset } from '../data/worldSpeedPresets';
import {
  getDerivedSecondsPerDay,
  settleWorldClock,
} from '../engine/worldClock';
import {
  sanitizeWorldClock,
  sanitizeWorldTimeConfig,
} from '../engine/migration';
import type { Language, PilotAccount, WorldTimeConfig } from '../types/game';

export interface WorldClockView {
  month: number;
  day: number;
  secondsToNextMonth: number | null;
  paused: boolean;
  presetName: string;
}

export function getWorldClockView(
  pilot: Pick<PilotAccount, 'campaignMonth' | 'worldClock'>,
  worldTime?: Partial<WorldTimeConfig> | null,
  nowMs: number = Date.now(),
  lang: Language = 'vi'
): WorldClockView {
  const cfg = sanitizeWorldTimeConfig(worldTime);
  const safeClock = sanitizeWorldClock(pilot.worldClock);
  const secondsPerDay = getDerivedSecondsPerDay(cfg);

  const projectedClock = safeClock.paused
    ? safeClock
    : settleWorldClock(
        {
          ...safeClock,
          speedMode: 'custom',
          secondsPerDay,
        },
        nowMs,
        cfg.maxCatchUpDays
      );

  const month = pilot.campaignMonth ?? 1;
  const day = Math.floor(projectedClock.worldDay);

  let secondsToNextMonth: number | null = null;
  if (
    !safeClock.paused &&
    safeClock.nextMonthAtDay !== null &&
    safeClock.nextMonthAtDay !== undefined
  ) {
    secondsToNextMonth = Math.max(
      0,
      (safeClock.nextMonthAtDay - projectedClock.worldDay) * secondsPerDay
    );
  }

  const preset = getWorldSpeedPreset(cfg.monthSeconds);
  const presetName = preset
    ? lang === 'en'
      ? preset.nameEn
      : preset.nameVi
    : lang === 'en'
      ? 'Custom'
      : 'Tùy chỉnh';

  return {
    month,
    day,
    secondsToNextMonth,
    paused: safeClock.paused,
    presetName,
  };
}

export function formatClockLong(
  month: number,
  day: number,
  lang: Language = 'vi'
): string {
  return lang === 'en'
    ? `Month ${month} · Day ${day}`
    : `Tháng ${month} · Ngày ${day}`;
}

export function formatClockShort(
  month: number,
  day: number,
  lang: Language = 'vi'
): string {
  return lang === 'en' ? `M${month} · D${day}` : `T${month} · N${day}`;
}

export function formatEta(
  seconds: number,
  lang: Language = 'vi',
  short = false
): string {
  const safeSeconds =
    typeof seconds === 'number' && Number.isFinite(seconds)
      ? Math.max(0, Math.round(seconds))
      : 0;

  if (safeSeconds < 60) {
    if (lang === 'en') return `~${safeSeconds}s`;
    return short ? `~${safeSeconds}s` : `~${safeSeconds} giây`;
  }

  const mins = Math.max(1, Math.round(safeSeconds / 60));
  if (mins < 60) {
    if (lang === 'en') return `~${mins}m`;
    return short ? `~${mins} ph` : `~${mins} phút`;
  }

  const hours = Math.max(1, Math.round(safeSeconds / 3600));
  if (lang === 'en') return `~${hours}h`;
  return short ? `~${hours}g` : `~${hours} giờ`;
}
