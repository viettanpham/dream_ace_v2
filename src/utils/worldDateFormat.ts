import { sanitizeWorldTimeConfig } from '../engine/migration';
import type { Language, WorldTimeConfig } from '../types/game';
import {
  dayToMonthDayAndWeekday,
  EN_WEEKDAYS,
  monthNumberToYearMonth,
  pad2,
  VI_WEEKDAYS,
} from './worldClockView';

export interface WorldCalendarDate {
  dayOfMonth: number;
  monthOfYear: number;
  year: number;
  weekdayIndex: number;
}

export function worldDayToDate(
  day: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null
): WorldCalendarDate {
  const cfg = sanitizeWorldTimeConfig(worldTimeCfg);
  const safeDay =
    typeof day === 'number' && Number.isFinite(day) ? Math.max(0, day) : 0;
  const dpm = cfg.daysPerMonth > 0 ? cfg.daysPerMonth : 30;
  const { dayOfMonth, weekdayIndex } = dayToMonthDayAndWeekday(safeDay, dpm);
  const monthNumber = Math.floor(safeDay / dpm + 1e-9) + 1;
  const { year, monthOfYear } = monthNumberToYearMonth(
    monthNumber,
    cfg.startYear ?? 2150
  );
  return {
    dayOfMonth,
    monthOfYear,
    year,
    weekdayIndex,
  };
}

export function formatWorldDateFull(
  day: number,
  cfg?: Partial<WorldTimeConfig> | null,
  lang: Language = 'vi'
): string {
  if (typeof day !== 'number' || !Number.isFinite(day)) {
    return lang === 'en' ? `Day ${day}` : `Ngày ${day}`;
  }
  const d = worldDayToDate(day, cfg);
  const dd = pad2(d.dayOfMonth);
  const mm = pad2(d.monthOfYear);
  const weekday =
    lang === 'en'
      ? (EN_WEEKDAYS[d.weekdayIndex] ?? EN_WEEKDAYS[0]).slice(0, 3)
      : (VI_WEEKDAYS[d.weekdayIndex] ?? VI_WEEKDAYS[0]);
  return `${weekday} ${dd}/${mm}/${d.year}`;
}

export function formatWorldMonthYear(
  monthNumber: number,
  cfg?: Partial<WorldTimeConfig> | null,
  _lang: Language = 'vi'
): string {
  if (typeof monthNumber !== 'number' || !Number.isFinite(monthNumber)) {
    return String(monthNumber);
  }
  const safeCfg = sanitizeWorldTimeConfig(cfg);
  const { year, monthOfYear } = monthNumberToYearMonth(
    monthNumber,
    safeCfg.startYear ?? 2150
  );
  return `${pad2(monthOfYear)}/${year}`;
}

export function formatWorldTermRange(
  fromMonth: number,
  toMonth: number,
  cfg?: Partial<WorldTimeConfig> | null,
  lang: Language = 'vi'
): string {
  return `${formatWorldMonthYear(fromMonth, cfg, lang)} \u2013 ${formatWorldMonthYear(toMonth, cfg, lang)}`;
}
