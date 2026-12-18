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
  dayOfMonth: number;
  hour: number;
  minute: number;
  weekdayIndex: number;
  year: number;
  monthOfYear: number;
  worldDaysToNextMonth: number | null;
  secondsToNextMonth: number | null;
  paused: boolean;
  presetName: string;
}

export const VI_WEEKDAYS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
] as const;

export const EN_WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function monthNumberToYearMonth(
  monthNumber: number,
  startYear = 2150
): { year: number; monthOfYear: number } {
  const safeMonth = Math.max(1, Math.floor(monthNumber));
  return {
    year: startYear + Math.floor((safeMonth - 1) / 12),
    monthOfYear: ((safeMonth - 1) % 12) + 1,
  };
}

export function dayToMonthDayAndWeekday(
  worldDay: number,
  daysPerMonth: number,
  nextMonthAtDay?: number | null
): { dayOfMonth: number; weekdayIndex: number } {
  const safeDpm = daysPerMonth > 0 ? daysPerMonth : 30;
  const maxDayInMonth = Math.max(1, Math.ceil(safeDpm));
  let rawDayOfMonth: number;
  if (nextMonthAtDay !== null && nextMonthAtDay !== undefined) {
    rawDayOfMonth =
      Math.floor(worldDay - (nextMonthAtDay - safeDpm) + 1e-9) + 1;
  } else {
    const modDay = ((worldDay % safeDpm) + safeDpm) % safeDpm;
    rawDayOfMonth = Math.floor(modDay + 1e-9) + 1;
  }
  const dayOfMonth = Math.max(1, Math.min(maxDayInMonth, rawDayOfMonth));
  const weekdayIndex = ((Math.floor(worldDay + 1e-9) % 7) + 7) % 7;
  return { dayOfMonth, weekdayIndex };
}

function getViDayPeriod(hour: number): string {
  if (hour >= 5 && hour <= 11) return 'Sáng';
  if (hour === 12) return 'Trưa';
  if (hour >= 13 && hour <= 17) return 'Chiều';
  if (hour >= 18 && hour <= 21) return 'Tối';
  return 'Đêm';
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

  const { dayOfMonth, weekdayIndex } = dayToMonthDayAndWeekday(
    projectedClock.worldDay,
    cfg.daysPerMonth,
    projectedClock.nextMonthAtDay
  );

  const dayFraction = ((projectedClock.worldDay % 1) + 1) % 1;
  const totalMinutes =
    Math.floor(dayFraction * 24 * 60 + 1e-9) % (24 * 60);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;

  const { year, monthOfYear } = monthNumberToYearMonth(
    month,
    cfg.startYear ?? 2150
  );

  let worldDaysToNextMonth: number | null = null;
  let secondsToNextMonth: number | null = null;
  if (
    !safeClock.paused &&
    safeClock.nextMonthAtDay !== null &&
    safeClock.nextMonthAtDay !== undefined
  ) {
    worldDaysToNextMonth = Math.max(
      0,
      safeClock.nextMonthAtDay - projectedClock.worldDay
    );
    secondsToNextMonth = Math.max(0, worldDaysToNextMonth * secondsPerDay);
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
    dayOfMonth,
    hour,
    minute,
    weekdayIndex,
    year,
    monthOfYear,
    worldDaysToNextMonth,
    secondsToNextMonth,
    paused: safeClock.paused,
    presetName,
  };
}

export function formatClockDateTime(
  view: Pick<
    WorldClockView,
    'hour' | 'minute' | 'weekdayIndex' | 'dayOfMonth' | 'monthOfYear' | 'year'
  >,
  lang: Language = 'vi'
): string {
  const mm = pad2(view.minute);
  const dd = pad2(view.dayOfMonth);
  const mo = pad2(view.monthOfYear);
  const idx = ((Math.floor(view.weekdayIndex) % 7) + 7) % 7;
  if (lang === 'en') {
    const h24 = ((Math.floor(view.hour) % 24) + 24) % 24;
    const period = h24 < 12 ? 'AM' : 'PM';
    const h12 = pad2(h24 % 12 || 12);
    const weekday = EN_WEEKDAYS[idx] ?? EN_WEEKDAYS[0];
    return `${h12}:${mm} ${period}, ${weekday} ${dd}/${mo}/${view.year}`;
  }
  const hh = pad2(view.hour);
  const period = getViDayPeriod(view.hour);
  const weekday = VI_WEEKDAYS[idx] ?? VI_WEEKDAYS[0];
  return `${hh}:${mm} ${period}, ${weekday} ${dd}/${mo}/${view.year}`;
}

export function formatClockCompact(
  view: Pick<WorldClockView, 'dayOfMonth' | 'monthOfYear' | 'hour' | 'minute'>,
  lang: Language = 'vi'
): string {
  const hhmm = `${pad2(view.hour)}:${pad2(view.minute)}`;
  if (lang === 'en') {
    return `D${view.dayOfMonth} M${view.monthOfYear} · ${hhmm}`;
  }
  return `N${view.dayOfMonth} T${view.monthOfYear} · ${hhmm}`;
}

export function formatWorldDuration(
  worldDays: number,
  lang: Language = 'vi',
  short = false
): string {
  const safeDays =
    typeof worldDays === 'number' && Number.isFinite(worldDays)
      ? Math.max(0, worldDays)
      : 0;
  const totalHours = Math.max(0, Math.floor(safeDays * 24 + 1e-9));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (lang === 'en') {
    if (days >= 1) {
      return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    }
    return `${hours}h`;
  }

  if (short) {
    if (days >= 1) {
      return hours > 0 ? `${days}n ${hours}g` : `${days}n`;
    }
    return `${hours}g`;
  }

  if (days >= 1) {
    return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  }
  return `${hours} giờ`;
}

export function formatNextMonth(
  view: Pick<
    WorldClockView,
    'paused' | 'worldDaysToNextMonth' | 'secondsToNextMonth'
  >,
  lang: Language = 'vi'
): string {
  if (view.paused) {
    return lang === 'en' ? '⏸ Clock paused' : '⏸ Đồng hồ đang dừng';
  }
  if (view.worldDaysToNextMonth === null || view.secondsToNextMonth === null) {
    return '';
  }
  const dur = formatWorldDuration(view.worldDaysToNextMonth, lang);
  const eta = formatEta(view.secondsToNextMonth, lang);
  return lang === 'en'
    ? `Next month in ${dur} (${eta})`
    : `Tháng sau còn ${dur} (${eta})`;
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
