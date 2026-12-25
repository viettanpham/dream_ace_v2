import { getCatalogRow } from '../data/iconCatalog';
import { EN_TRANSLATIONS } from '../i18n/en';
import { VI_TRANSLATIONS } from '../i18n/vi';
import type {
  BattleSpeed,
  FloatingPopup,
  IconCatalogModRow,
  Language,
} from '../types/game';
import {
  shouldSkipRadarFloatingLabels,
  SP_COLOR_TOKENS,
} from './battleDisplay';
import type { BattleEffectsMode } from './battleVfx';

type PopupTextKey = Extract<keyof typeof EN_TRANSLATIONS, `popup.${string}`>;

function getPopupText(lang: Language, key: PopupTextKey): string {
  return lang === 'en' ? EN_TRANSLATIONS[key] : VI_TRANSLATIONS[key];
}

export type CardPopupInput = Pick<FloatingPopup, 'tone' | 'text'> & {
  id?: string;
  isSupply?: boolean;
};

export const DEFAULT_CARD_POPUP_STAGGER_MS = 100;
export const DEFAULT_CARD_POPUP_FLIGHT_MS = 200;
export const DEFAULT_CARD_POPUP_MAX_CONCURRENT = 4;
export const DEFAULT_CARD_POPUP_ZONE_WIDTH_PCT = 60;
export const DEFAULT_CARD_POPUP_ZONE_HEIGHT_PCT = 45;
export const DEFAULT_CARD_POPUP_START_SCALE_PCT = 100;
export const DEFAULT_CARD_POPUP_END_SCALE_PCT = 110;
export const DEFAULT_CARD_POPUP_LANES_ENABLED = true;
export const DEFAULT_CARD_POPUP_FLIGHT_DIR = 'out' as const;
export const CARD_POPUP_CENTER_JITTER_PX = 6;
export const DEFAULT_CARD_POPUP_FONT_MIN_PX = 14;
export const DEFAULT_CARD_POPUP_FONT_NORMAL_PX = 18;
export const DEFAULT_CARD_POPUP_FONT_MAX_PX = 27;
export const CARD_POPUP_FONT_MIN_LIMIT_PX = 6;
export const CARD_POPUP_FONT_MAX_LIMIT_PX = 999999999;
export const CARD_POPUP_ZONE_MIN_PCT = 20;
export const CARD_POPUP_ZONE_MAX_PCT = 100;
export const CARD_POPUP_START_SCALE_MIN_PCT = 50;
export const CARD_POPUP_START_SCALE_MAX_PCT = 200;
export const CARD_POPUP_END_SCALE_MIN_PCT = 50;
export const CARD_POPUP_END_SCALE_MAX_PCT = 250;
export const CARD_POPUP_END_CANDIDATES = 6;
export const CARD_POPUP_SETTLE_MS = 450;
export const CARD_POPUP_INSET_PX = 9;
export const CARD_POPUP_QUEUE_OVERFLOW_LIMIT = 8;
export const CARD_POPUP_FALLBACK_WIDTH_PX = 240;
export const CARD_POPUP_FALLBACK_HEIGHT_PX = 84;

export type CardPopupCategory = 'damage' | 'heal_shield_sp' | 'buff_debuff';
export type CardEdge = 'top' | 'right' | 'bottom' | 'left';
export type CardPopupFlightDir = 'out' | 'in';
export type CardPopupLaneKind =
  | 'hpLoss'
  | 'hpGain'
  | 'shieldLoss'
  | 'shieldGain'
  | 'buff'
  | 'debuff';
export type CardPopupZoneId =
  | 'z1'
  | 'z2'
  | 'z3'
  | 'z4'
  | 'z5L'
  | 'z5R'
  | 'z6L'
  | 'z6R';
export type CardPopupLaneSlot = CardPopupZoneId | 'random';

export interface CardPopupZoneRect {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const CARD_POPUP_LANE_KINDS: readonly CardPopupLaneKind[] = [
  'hpLoss',
  'hpGain',
  'shieldLoss',
  'shieldGain',
  'buff',
  'debuff',
];

export const CARD_POPUP_ZONE_SLOTS: readonly CardPopupLaneSlot[] = [
  'z1',
  'z2',
  'z3',
  'z4',
  'z5L',
  'z5R',
  'z6L',
  'z6R',
  'random',
];

export const CARD_POPUP_ZONES: Record<CardPopupZoneId, CardPopupZoneRect> = {
  z1: { xMin: 0.04, xMax: 0.48, yMin: 0.04, yMax: 0.34 },
  z2: { xMin: 0.04, xMax: 0.48, yMin: 0.34, yMax: 0.67 },
  z3: { xMin: 0.04, xMax: 0.48, yMin: 0.67, yMax: 0.96 },
  z4: { xMin: 0.52, xMax: 0.96, yMin: 0.04, yMax: 0.34 },
  z5L: { xMin: 0.52, xMax: 0.73, yMin: 0.34, yMax: 0.67 },
  z5R: { xMin: 0.75, xMax: 0.96, yMin: 0.34, yMax: 0.67 },
  z6L: { xMin: 0.52, xMax: 0.73, yMin: 0.67, yMax: 0.96 },
  z6R: { xMin: 0.75, xMax: 0.96, yMin: 0.67, yMax: 0.96 },
};

export const DEFAULT_CARD_POPUP_LANE_MAP: Record<
  CardPopupLaneKind,
  CardPopupLaneSlot
> = {
  buff: 'z2',
  debuff: 'z3',
  hpGain: 'z5L',
  hpLoss: 'z5R',
  shieldGain: 'z6L',
  shieldLoss: 'z6R',
};

export interface CardPopupConfig {
  staggerMs: number;
  flightMs: number;
  maxConcurrent: number;
  zoneWidthPct: number;
  zoneHeightPct: number;
  startScalePct: number;
  endScalePct: number;
  lanesEnabled: boolean;
  flightDir: CardPopupFlightDir;
  laneMap: Record<CardPopupLaneKind, CardPopupLaneSlot>;
  fontMinPx: number;
  fontNormalPx: number;
  fontMaxPx: number;
}

export interface CardPopupQueueOptions {
  staggerMs: number;
  flightMs: number;
  maxConcurrent: number;
  zoneWidthPct?: number;
  zoneHeightPct?: number;
  startScalePct?: number;
  endScalePct?: number;
  lanesEnabled?: boolean;
  flightDir?: CardPopupFlightDir;
  laneMap?: Partial<Record<CardPopupLaneKind, CardPopupLaneSlot>>;
  fontMinPx?: number;
  fontNormalPx?: number;
  fontMaxPx?: number;
  maxHp?: number;
  battleSpeed?: BattleSpeed;
  effectsMode?: BattleEffectsMode;
  lang?: Language;
}

export interface CardPopupStartPoint {
  edge: CardEdge;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  /** Offset from card center at start (x - centerX) */
  offsetFromCenterX: number;
  /** Offset from card center at start (y - centerY) */
  offsetFromCenterY: number;
  /** Direction vector from start point toward card center (centerX - x) */
  toCenterX: number;
  /** Direction vector from start point toward card center (centerY - y) */
  toCenterY: number;
}

export interface CardPopupEndPoint {
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  offsetFromCenterX: number;
  offsetFromCenterY: number;
}

export interface ActiveCardPopup {
  popup: FloatingPopup;
  startPoint: CardPopupStartPoint;
  endPoint: CardPopupEndPoint;
  fontPx?: number;
  startedAtMs: number;
  expiresAtMs: number;
}

export interface CardPopupQueueState {
  active: ActiveCardPopup[];
  pending: FloatingPopup[];
  seenIds: string[];
  lastLaunchAtMs: number | null;
}

export function sanitizeCardPopupStaggerMs(raw?: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CARD_POPUP_STAGGER_MS;
  }
  return Math.max(0, Math.round(raw));
}

export function sanitizeCardPopupFlightMs(raw?: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CARD_POPUP_FLIGHT_MS;
  }
  return Math.max(1, Math.round(raw));
}

export function sanitizeCardPopupMaxConcurrent(raw?: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CARD_POPUP_MAX_CONCURRENT;
  }
  return Math.max(1, Math.round(raw));
}

function sanitizeCardPopupZonePct(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(
    CARD_POPUP_ZONE_MIN_PCT,
    Math.min(CARD_POPUP_ZONE_MAX_PCT, Math.round(raw))
  );
}

export function sanitizeCardPopupZoneWidthPct(raw?: unknown): number {
  return sanitizeCardPopupZonePct(raw, DEFAULT_CARD_POPUP_ZONE_WIDTH_PCT);
}

export function sanitizeCardPopupZoneHeightPct(raw?: unknown): number {
  return sanitizeCardPopupZonePct(raw, DEFAULT_CARD_POPUP_ZONE_HEIGHT_PCT);
}

export function sanitizeCardPopupStartScalePct(raw?: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CARD_POPUP_START_SCALE_PCT;
  }
  return Math.max(
    CARD_POPUP_START_SCALE_MIN_PCT,
    Math.min(CARD_POPUP_START_SCALE_MAX_PCT, Math.round(raw))
  );
}

export function sanitizeCardPopupEndScalePct(raw?: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CARD_POPUP_END_SCALE_PCT;
  }
  return Math.max(
    CARD_POPUP_END_SCALE_MIN_PCT,
    Math.min(CARD_POPUP_END_SCALE_MAX_PCT, Math.round(raw))
  );
}

export function sanitizeCardPopupLanesEnabled(raw?: unknown): boolean {
  return typeof raw === 'boolean' ? raw : DEFAULT_CARD_POPUP_LANES_ENABLED;
}

export function sanitizeCardPopupFlightDir(raw?: unknown): CardPopupFlightDir {
  return raw === 'in' ? 'in' : DEFAULT_CARD_POPUP_FLIGHT_DIR;
}

function isValidCardPopupLaneSlot(raw: unknown): raw is CardPopupLaneSlot {
  return (
    typeof raw === 'string' &&
    (CARD_POPUP_ZONE_SLOTS as readonly string[]).includes(raw)
  );
}

export function sanitizeCardPopupLaneMap(
  raw?: unknown
): Record<CardPopupLaneKind, CardPopupLaneSlot> {
  const src =
    raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : undefined;
  return {
    hpLoss: isValidCardPopupLaneSlot(src?.hpLoss)
      ? src.hpLoss
      : DEFAULT_CARD_POPUP_LANE_MAP.hpLoss,
    hpGain: isValidCardPopupLaneSlot(src?.hpGain)
      ? src.hpGain
      : DEFAULT_CARD_POPUP_LANE_MAP.hpGain,
    shieldLoss: isValidCardPopupLaneSlot(src?.shieldLoss)
      ? src.shieldLoss
      : DEFAULT_CARD_POPUP_LANE_MAP.shieldLoss,
    shieldGain: isValidCardPopupLaneSlot(src?.shieldGain)
      ? src.shieldGain
      : DEFAULT_CARD_POPUP_LANE_MAP.shieldGain,
    buff: isValidCardPopupLaneSlot(src?.buff)
      ? src.buff
      : DEFAULT_CARD_POPUP_LANE_MAP.buff,
    debuff: isValidCardPopupLaneSlot(src?.debuff)
      ? src.debuff
      : DEFAULT_CARD_POPUP_LANE_MAP.debuff,
  };
}

export function sanitizeCardPopupFontPx(
  raw: unknown,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(
    CARD_POPUP_FONT_MIN_LIMIT_PX,
    Math.min(CARD_POPUP_FONT_MAX_LIMIT_PX, Math.round(raw))
  );
}

export function sanitizeCardPopupFontSizes(raw?: {
  minPx?: unknown;
  normalPx?: unknown;
  maxPx?: unknown;
}): { fontMinPx: number; fontNormalPx: number; fontMaxPx: number } {
  const fontMinPx = sanitizeCardPopupFontPx(
    raw?.minPx,
    DEFAULT_CARD_POPUP_FONT_MIN_PX
  );
  const rawNormal = sanitizeCardPopupFontPx(
    raw?.normalPx,
    DEFAULT_CARD_POPUP_FONT_NORMAL_PX
  );
  const fontNormalPx = Math.max(fontMinPx, rawNormal);
  const rawMax = sanitizeCardPopupFontPx(
    raw?.maxPx,
    DEFAULT_CARD_POPUP_FONT_MAX_PX
  );
  const fontMaxPx = Math.max(fontNormalPx, rawMax);
  return { fontMinPx, fontNormalPx, fontMaxPx };
}

export function resolveCardPopupConfig(raw?: {
  cardPopupStaggerMs?: unknown;
  cardPopupFlightMs?: unknown;
  cardPopupMaxConcurrent?: unknown;
  cardPopupZoneWidthPct?: unknown;
  cardPopupZoneHeightPct?: unknown;
  cardPopupStartScalePct?: unknown;
  cardPopupEndScalePct?: unknown;
  cardPopupLanesEnabled?: unknown;
  cardPopupFlightDir?: unknown;
  cardPopupLaneMap?: unknown;
  cardPopupFontMinPx?: unknown;
  cardPopupFontNormalPx?: unknown;
  cardPopupFontMaxPx?: unknown;
} | null): CardPopupConfig {
  const fontSizes = sanitizeCardPopupFontSizes({
    minPx: raw?.cardPopupFontMinPx,
    normalPx: raw?.cardPopupFontNormalPx,
    maxPx: raw?.cardPopupFontMaxPx,
  });
  return {
    staggerMs: sanitizeCardPopupStaggerMs(raw?.cardPopupStaggerMs),
    flightMs: sanitizeCardPopupFlightMs(raw?.cardPopupFlightMs),
    maxConcurrent: sanitizeCardPopupMaxConcurrent(raw?.cardPopupMaxConcurrent),
    zoneWidthPct: sanitizeCardPopupZoneWidthPct(raw?.cardPopupZoneWidthPct),
    zoneHeightPct: sanitizeCardPopupZoneHeightPct(raw?.cardPopupZoneHeightPct),
    startScalePct: sanitizeCardPopupStartScalePct(raw?.cardPopupStartScalePct),
    endScalePct: sanitizeCardPopupEndScalePct(raw?.cardPopupEndScalePct),
    lanesEnabled: sanitizeCardPopupLanesEnabled(raw?.cardPopupLanesEnabled),
    flightDir: sanitizeCardPopupFlightDir(raw?.cardPopupFlightDir),
    laneMap: sanitizeCardPopupLaneMap(raw?.cardPopupLaneMap),
    ...fontSizes,
  };
}

export function isSpPopupText(text: string): boolean {
  return /\bSP\b/i.test(text);
}

export function getCardPopupCategory(
  popup: Pick<FloatingPopup, 'tone' | 'text'>
): CardPopupCategory {
  if (popup.tone === 'damage' || popup.tone === 'crit') {
    return 'damage';
  }
  if (
    popup.tone === 'heal' ||
    popup.tone === 'shield' ||
    isSpPopupText(popup.text)
  ) {
    return 'heal_shield_sp';
  }
  return 'buff_debuff';
}

export function getCardPopupLaneKind(
  popup: CardPopupInput
): CardPopupLaneKind | null {
  const parsed = parseCardPopupDisplay(popup);
  if (
    isSpPopupText(popup.text) ||
    parsed.iconKind === 'sp' ||
    parsed.segments.some((s) => s.iconKind === 'sp')
  ) {
    return null;
  }
  if (popup.tone === 'evade' || parsed.iconKind === null) {
    return null;
  }
  if (
    parsed.iconKind === 'shield' &&
    (popup.tone === 'damage' ||
      popup.tone === 'crit' ||
      parsed.displayText.trim().startsWith('-'))
  ) {
    return 'shieldLoss';
  }
  if (
    popup.tone === 'damage' ||
    popup.tone === 'crit' ||
    (parsed.iconKind === 'burn' && parsed.displayText.trim().startsWith('-'))
  ) {
    return 'hpLoss';
  }
  if (popup.tone === 'heal' || parsed.iconKind === 'hp_plus') {
    return 'hpGain';
  }
  if (popup.tone === 'shield' || parsed.iconKind === 'shield') {
    return 'shieldGain';
  }
  if (parsed.arrow === 'up') {
    return 'buff';
  }
  if (parsed.arrow === 'down') {
    return 'debuff';
  }
  return null;
}

export const HP_POPUP_RATIO_MIN = 0.03;
export const HP_POPUP_RATIO_NORMAL = 0.1;
export const HP_POPUP_RATIO_MAX = 0.25;
export const STAT_POPUP_PCT_MIN = 5;
export const STAT_POPUP_PCT_NORMAL = 15;
export const STAT_POPUP_PCT_MAX = 30;

function interpolatePopupPx(
  value: number,
  minThresh: number,
  normalThresh: number,
  maxThresh: number,
  minPx: number,
  normalPx: number,
  maxPx: number
): number {
  if (value <= minThresh) return minPx;
  if (value >= maxThresh) return maxPx;
  if (value <= normalThresh) {
    const t = (value - minThresh) / (normalThresh - minThresh);
    return Math.round(minPx + t * (normalPx - minPx));
  }
  const t = (value - normalThresh) / (maxThresh - normalThresh);
  return Math.round(normalPx + t * (maxPx - normalPx));
}

export function getCardPopupFontSizePx(
  popup: CardPopupInput,
  cfg?: {
    fontMinPx?: number;
    fontNormalPx?: number;
    fontMaxPx?: number;
  } | null,
  maxHp?: number
): number {
  const { fontMinPx, fontNormalPx, fontMaxPx } = sanitizeCardPopupFontSizes({
    minPx: cfg?.fontMinPx,
    normalPx: cfg?.fontNormalPx,
    maxPx: cfg?.fontMaxPx,
  });
  const trimmed = popup.text.trim();
  const pctMatch = /([+-]?\d+(?:\.\d+)?)%/.exec(trimmed);
  let basePx = fontNormalPx;

  if (pctMatch) {
    const pct = Math.abs(Number(pctMatch[1]));
    if (Number.isFinite(pct)) {
      basePx = interpolatePopupPx(
        pct,
        STAT_POPUP_PCT_MIN,
        STAT_POPUP_PCT_NORMAL,
        STAT_POPUP_PCT_MAX,
        fontMinPx,
        fontNormalPx,
        fontMaxPx
      );
    }
  } else if (!/^LOCK\s+x\d+$/i.test(trimmed)) {
    const laneKind = getCardPopupLaneKind(popup);
    const isNumericKind =
      laneKind === 'hpLoss' ||
      laneKind === 'hpGain' ||
      laneKind === 'shieldLoss' ||
      laneKind === 'shieldGain' ||
      isSpPopupText(trimmed);
    if (
      isNumericKind &&
      typeof maxHp === 'number' &&
      Number.isFinite(maxHp) &&
      maxHp > 0
    ) {
      const nums = trimmed.match(/[+-]?\d+(?:\.\d+)?/g);
      if (nums && nums.length > 0) {
        const amount = Math.max(
          ...nums.map((n) => Math.abs(Number(n))).filter(Number.isFinite)
        );
        if (Number.isFinite(amount)) {
          basePx = interpolatePopupPx(
            amount / maxHp,
            HP_POPUP_RATIO_MIN,
            HP_POPUP_RATIO_NORMAL,
            HP_POPUP_RATIO_MAX,
            fontMinPx,
            fontNormalPx,
            fontMaxPx
          );
        }
      }
    }
  }

  if (popup.tone === 'crit') {
    if (basePx < fontNormalPx && fontNormalPx > fontMinPx) {
      const t = (basePx - fontMinPx) / (fontNormalPx - fontMinPx);
      return Math.min(
        fontMaxPx,
        Math.round(fontNormalPx + t * (fontMaxPx - fontNormalPx))
      );
    }
    return fontMaxPx;
  }

  return basePx;
}

export function getCardPopupColorClass(popup: CardPopupInput): string {
  if (popup.tone === 'crit') {
    return 'text-[#ffd24a]';
  }
  const laneKind = getCardPopupLaneKind(popup);
  if (laneKind === 'hpLoss') {
    return 'text-[#ff5733]';
  }
  if (laneKind === 'shieldLoss') {
    return 'text-sky-400';
  }
  if (laneKind === 'hpGain' || laneKind === 'shieldGain') {
    return 'text-emerald-300';
  }
  if (
    isSpPopupText(popup.text) &&
    (popup.tone === 'buff' || popup.tone === 'heal')
  ) {
    return SP_COLOR_TOKENS.textClass;
  }
  switch (popup.tone) {
    case 'damage':
      return 'text-[#ff5733]';
    case 'shield':
      return 'text-emerald-300';
    case 'heal':
      return 'text-emerald-300';
    case 'evade':
      return 'text-slate-200';
    case 'buff':
      return 'text-sky-200';
    case 'status':
      return 'text-orange-300';
  }
}

export function getCardPopupArrow(
  popup: Pick<FloatingPopup, 'tone' | 'text'>
): 'up' | 'down' | null {
  const trimmed = popup.text.trim();
  if (/^BURN\s+-\d+$/i.test(trimmed)) {
    return null;
  }
  if (/^(?:(?:SIEGE|FORTRESS)\s+(?:ON|OFF)|COUNTER READY|RESIST|IMM_CONTROL_RESIST)$/i.test(trimmed)) {
    return null;
  }
  if (/^REGEN\s+[+-]?\d+%$/i.test(trimmed)) {
    return 'up';
  }
  if (popup.tone === 'buff' && !isSpPopupText(popup.text)) {
    return 'up';
  }
  if (popup.tone === 'status') {
    return 'down';
  }
  return null;
}

export type CardPopupIconKind =
  | 'hp'
  | 'hp_hull'
  | 'crit'
  | 'splash'
  | 'burn'
  | 'hp_plus'
  | 'shield'
  | 'sp'
  | 'def'
  | 'eva'
  | 'wpn'
  | 'skl'
  | 'spd'
  | 'vuln'
  | 'regen'
  | 'lock'
  | 'stunned'
  | 'counter'
  | 'flash'
  | 'stealth'
  | 'revealed'
  | 'shd_break'
  | 'shd_crack'
  | 'slow'
  | 'silenced'
  | 'boost'
  | 'purify'
  | 'anchor'
  | 'fort'
  | 'supply'
  | 'active'
  | 'inactive';

export interface CardPopupSegment {
  iconKind: CardPopupIconKind | null;
  trailingIconKind?: CardPopupIconKind | null;
  trailingColorClass?: string;
  trailingSmall?: boolean;
  text: string;
  colorClass?: string;
}

export interface CardPopupDisplayInfo {
  iconKind: CardPopupIconKind | null;
  displayText: string;
  segments: CardPopupSegment[];
  arrow: 'up' | 'down' | null;
}

const STAT_POPUP_PATTERNS: readonly {
  regex: RegExp;
  kind: CardPopupIconKind;
}[] = [
  { regex: /^DEF\s+([+-]?\d+%)$/i, kind: 'def' },
  { regex: /^EVA\s+([+-]?\d+%)$/i, kind: 'eva' },
  { regex: /^WPN\s+([+-]?\d+%)$/i, kind: 'wpn' },
  { regex: /^SKL\s+([+-]?\d+%)$/i, kind: 'skl' },
  { regex: /^SPD\s+([+-]?\d+%)$/i, kind: 'spd' },
  { regex: /^VULN\s+([+-]?\d+%)$/i, kind: 'vuln' },
  { regex: /^REGEN\s+([+-]?\d+%)$/i, kind: 'regen' },
  { regex: /^LOCK\s+(x\d+)$/i, kind: 'lock' },
];

const NAMED_POPUP_TABLE: Record<
  string,
  {
    key: PopupTextKey;
    iconKind: CardPopupIconKind;
    trailingIconKind?: CardPopupIconKind;
    trailingColorClass?: string;
  }
> = {
  EVADED: { key: 'popup.evaded', iconKind: 'eva', trailingIconKind: 'eva' },
  'EVADE ALL': { key: 'popup.evade_all', iconKind: 'eva', trailingIconKind: 'eva' },
  'BARREL ROLL': { key: 'popup.barrel_roll', iconKind: 'eva', trailingIconKind: 'eva' },
  'COUNTER!': {
    key: 'popup.counter',
    iconKind: 'counter',
    trailingIconKind: 'flash',
    trailingColorClass: 'text-amber-300',
  },
  'COUNTER READY': {
    key: 'popup.counter_ready',
    iconKind: 'counter',
    trailingIconKind: 'active',
    trailingColorClass: 'text-emerald-400',
  },
  STEALTH: { key: 'popup.stealth', iconKind: 'stealth' },
  CAMO: { key: 'popup.camo', iconKind: 'stealth' },
  'REVEALED!': { key: 'popup.revealed', iconKind: 'revealed' },
  'SHD BREAK': { key: 'popup.shd_break', iconKind: 'shd_break' },
  'SHD CRACK': { key: 'popup.shd_crack', iconKind: 'shd_crack' },
  SLOW: { key: 'popup.slow', iconKind: 'slow' },
  SILENCED: { key: 'popup.silenced', iconKind: 'silenced' },
  STUNNED: { key: 'popup.stunned', iconKind: 'stunned' },
  RESIST: { key: 'popup.resist', iconKind: 'shield' },
  IMM_CONTROL_RESIST: { key: 'popup.imm_control', iconKind: 'shield' },
  'REDLINE FURY!': { key: 'popup.redline_fury', iconKind: 'splash' },
  BURN: { key: 'popup.burn', iconKind: 'burn' },
  'CHARGING...': { key: 'popup.charging', iconKind: 'boost', trailingIconKind: 'boost' },
  PURIFIED: { key: 'popup.purified', iconKind: 'purify', trailingIconKind: 'purify' },
  'FULL RECOVERY': {
    key: 'popup.full_recovery',
    iconKind: 'regen',
    trailingIconKind: 'regen',
  },
  'SIEGE ON': {
    key: 'popup.siege_on',
    iconKind: 'anchor',
    trailingIconKind: 'active',
    trailingColorClass: 'text-emerald-400',
  },
  'SIEGE OFF': {
    key: 'popup.siege_off',
    iconKind: 'anchor',
    trailingIconKind: 'inactive',
    trailingColorClass: 'text-slate-400',
  },
  'FORTRESS ON': {
    key: 'popup.fortress_on',
    iconKind: 'fort',
    trailingIconKind: 'active',
    trailingColorClass: 'text-emerald-400',
  },
  'FORTRESS OFF': {
    key: 'popup.fortress_off',
    iconKind: 'fort',
    trailingIconKind: 'inactive',
    trailingColorClass: 'text-slate-400',
  },
};

function defaultLeadingIconForTone(tone: FloatingPopup['tone']): CardPopupIconKind {
  switch (tone) {
    case 'crit':
      return 'crit';
    case 'damage':
      return 'hp';
    case 'shield':
      return 'shield';
    case 'heal':
      return 'hp_plus';
    case 'evade':
      return 'eva';
    case 'buff':
      return 'boost';
    case 'status':
      return 'vuln';
  }
}

export function parseCardPopupDisplay(
  popup: CardPopupInput,
  lang: Language = 'vi'
): CardPopupDisplayInfo {
  const trimmed = popup.text.trim();
  const upper = trimmed.toUpperCase();
  const arrow = getCardPopupArrow(popup);
  const isSupply = Boolean(popup.isSupply || popup.id?.startsWith('pop_sup_'));

  const build = (segments: CardPopupSegment[]): CardPopupDisplayInfo => {
    const firstIcon =
      segments.find((seg) => seg.iconKind !== null)?.iconKind ?? null;
    return {
      iconKind: firstIcon,
      displayText: segments.map((s) => s.text).join(' '),
      segments,
      arrow,
    };
  };

  const withSupplyMarker = (seg: CardPopupSegment): CardPopupSegment =>
    isSupply
      ? {
          ...seg,
          trailingIconKind: 'supply',
          trailingSmall: true,
        }
      : seg;

  // Admin unchanged popups
  if (upper === 'GOD 0' || upper === 'INVINCIBLE') {
    return build([{ iconKind: null, text: popup.text }]);
  }

  // Combined "+N SP +M SHD" or "+N SHD +M SP"
  const spShdMatch = /^\+(\d+)\s*SP\s+\+(\d+)\s*SHD$/i.exec(trimmed);
  if (spShdMatch) {
    return build([
      {
        iconKind: 'sp',
        text: `+${spShdMatch[1]}`,
        colorClass: SP_COLOR_TOKENS.textClass,
      },
      {
        iconKind: 'shield',
        text: `+${spShdMatch[2]}`,
        colorClass: 'text-sky-300',
      },
    ]);
  }
  const shdSpMatch = /^\+(\d+)\s*SHD\s+\+(\d+)\s*SP$/i.exec(trimmed);
  if (shdSpMatch) {
    return build([
      {
        iconKind: 'shield',
        text: `+${shdSpMatch[1]}`,
        colorClass: 'text-sky-300',
      },
      {
        iconKind: 'sp',
        text: `+${shdSpMatch[2]}`,
        colorClass: SP_COLOR_TOKENS.textClass,
      },
    ]);
  }

  // Single "+N SP" (with optional supply marker)
  const spMatch = /^\+(\d+)\s*SP$/i.exec(trimmed);
  if (spMatch) {
    return build([
      withSupplyMarker({
        iconKind: 'sp',
        text: `+${spMatch[1]}`,
        colorClass: SP_COLOR_TOKENS.textClass,
      }),
    ]);
  }

  // Drained "-N SP"
  const drainSpMatch = /^(-\d+)\s*SP$/i.exec(trimmed);
  if (drainSpMatch) {
    return build([
      {
        iconKind: 'sp',
        text: drainSpMatch[1],
        colorClass: SP_COLOR_TOKENS.textClass,
      },
    ]);
  }

  // Drained "-N SHD"
  const drainShdMatch = /^(-\d+)\s*SHD$/i.exec(trimmed);
  if (drainShdMatch) {
    return build([
      {
        iconKind: 'shield',
        text: drainShdMatch[1],
        colorClass: 'text-sky-300',
      },
    ]);
  }

  // CRIT SHD -N: shield | explosion (SS05)
  const critShdMatch = /^CRIT\s+SHD\s+(-\d+)$/i.exec(trimmed);
  if (critShdMatch) {
    return build([
      {
        iconKind: 'shield',
        text: critShdMatch[1],
        trailingIconKind: 'splash',
        trailingColorClass: 'text-amber-300',
      },
    ]);
  }

  // SHD -N: shield | none
  const shdDmgMatch = /^SHD\s+(-\d+)$/i.exec(trimmed);
  if (shdDmgMatch) {
    return build([{ iconKind: 'shield', text: shdDmgMatch[1] }]);
  }

  // CRIT -N (hull): hp (SS01) | explosion (SS05)
  const critHullMatch = /^CRIT\s+(-\d+)$/i.exec(trimmed);
  if (critHullMatch) {
    return build([
      {
        iconKind: 'hp_hull',
        text: critHullMatch[1],
        trailingIconKind: 'splash',
        trailingColorClass: 'text-amber-300',
      },
    ]);
  }

  // Burn "-N"
  const burnMatch = /^BURN\s+(-\d+)$/i.exec(trimmed);
  if (burnMatch) {
    return build([{ iconKind: 'burn', text: burnMatch[1] }]);
  }

  // Splash "-N" (drop the word SPLASH)
  const splashMatch = /^SPLASH\s+(-\d+)$/i.exec(trimmed);
  if (splashMatch) {
    return build([{ iconKind: 'splash', text: splashMatch[1] }]);
  }

  // Plain damage / crit "-N"
  if (popup.tone === 'damage' || popup.tone === 'crit') {
    const dmgMatch = /^(-\d+)$/.exec(trimmed);
    if (dmgMatch) {
      return build([
        {
          iconKind: popup.tone === 'crit' ? 'crit' : 'hp',
          text: dmgMatch[1],
        },
      ]);
    }
  }

  // Heal "+N HP" (with optional supply marker)
  const healMatch = /^\+(\d+)\s*HP$/i.exec(trimmed);
  if (healMatch) {
    return build([
      withSupplyMarker({ iconKind: 'hp_plus', text: `+${healMatch[1]}` }),
    ]);
  }

  // Shield "+N SHD", "SHD +N", or "SHIELD +N" (with optional supply marker)
  const shdPrefixMatch = /^(?:SHD|SHIELD)\s+\+(\d+)$/i.exec(trimmed);
  const shdSuffixMatch = /^\+(\d+)\s*SHD$/i.exec(trimmed);
  const shdVal = shdPrefixMatch?.[1] ?? shdSuffixMatch?.[1];
  if (shdVal !== undefined) {
    return build([
      withSupplyMarker({
        iconKind: 'shield',
        text: `+${shdVal}`,
        colorClass: 'text-sky-300',
      }),
    ]);
  }

  // Back Row "+N% EVA" (replace EVA word with EVA icon, keep BACK ROW + number)
  const backRowMatch = /^BACK ROW\s+([+-]?\d+%)\s*EVA$/i.exec(trimmed);
  if (backRowMatch) {
    return build([
      { iconKind: null, text: 'BACK ROW' },
      { iconKind: 'eva', text: backRowMatch[1] },
    ]);
  }

  // Generic ATK +N%: swords + "ATK +N%"
  const atkMatch = /^ATK\s+([+-]?\d+%)$/i.exec(trimmed);
  if (atkMatch) {
    return build([{ iconKind: 'wpn', text: `ATK ${atkMatch[1]}` }]);
  }

  // Stat buff / debuff labels
  for (const rule of STAT_POPUP_PATTERNS) {
    const m = rule.regex.exec(trimmed);
    if (m) {
      return build([{ iconKind: rule.kind, text: m[1] }]);
    }
  }

  // Named status / action / stance popups (VI / EN)
  const named = NAMED_POPUP_TABLE[upper];
  if (named) {
    const seg: CardPopupSegment = {
      iconKind: named.iconKind,
      text: getPopupText(lang, named.key),
      ...(named.trailingIconKind
        ? {
            trailingIconKind: named.trailingIconKind,
            trailingColorClass: named.trailingColorClass,
          }
        : {}),
    };
    return build([
      upper === 'REVEALED!' ? withSupplyMarker(seg) : seg,
    ]);
  }

  return build([
    {
      iconKind: defaultLeadingIconForTone(popup.tone),
      text: popup.text,
    },
  ]);
}

export function getCardPopupSymbol(
  kind: CardPopupIconKind,
  iconMods?: readonly IconCatalogModRow[] | null
): string {
  switch (kind) {
    case 'hp':
      return 'swords';
    case 'hp_hull':
      return getCatalogRow('SS01', iconMods)?.symbol ?? 'health_cross';
    case 'crit':
      return getCatalogRow('SS04', iconMods)?.symbol ?? 'flare';
    case 'splash':
      return getCatalogRow('SS05', iconMods)?.symbol ?? 'explosion';
    case 'burn':
      return getCatalogRow('DT01', iconMods)?.symbol ?? 'local_fire_department';
    case 'hp_plus':
      return 'heart_plus';
    case 'shield':
      return getCatalogRow('BS05', iconMods)?.symbol ?? 'security';
    case 'sp':
      return getCatalogRow('SS02', iconMods)?.symbol ?? 'water_drop';
    case 'def':
      return getCatalogRow('BF03', iconMods)?.symbol ?? 'shield';
    case 'eva':
      return getCatalogRow('BF04', iconMods)?.symbol ?? 'air';
    case 'wpn':
      return getCatalogRow('BF02', iconMods)?.symbol ?? 'swords';
    case 'skl':
      return getCatalogRow('BF02', iconMods)?.symbol ?? 'swords';
    case 'spd':
      return getCatalogRow('BF07', iconMods)?.symbol ?? 'speed';
    case 'vuln':
      return getCatalogRow('DB09', iconMods)?.symbol ?? 'crisis_alert';
    case 'regen':
      return getCatalogRow('BF09', iconMods)?.symbol ?? 'health_cross';
    case 'lock':
    case 'stunned':
      return getCatalogRow('CC02', iconMods)?.symbol ?? 'lock';
    case 'counter':
      return getCatalogRow('SS14', iconMods)?.symbol ?? 'undo';
    case 'flash':
      return 'flash_on';
    case 'stealth':
      return getCatalogRow('BF18', iconMods)?.symbol ?? 'visibility_off';
    case 'revealed':
      return 'visibility';
    case 'shd_break':
      return getCatalogRow('DB10', iconMods)?.symbol ?? 'shield_toggle';
    case 'shd_crack':
      return getCatalogRow('DB12', iconMods)?.symbol ?? 'shield_question';
    case 'slow':
      return getCatalogRow('DB05', iconMods)?.symbol ?? 'ac_unit';
    case 'silenced':
      return getCatalogRow('CC04', iconMods)?.symbol ?? 'block';
    case 'boost':
      return getCatalogRow('BF17', iconMods)?.symbol ?? 'bolt_boost';
    case 'purify':
      return 'cleaning_services';
    case 'anchor':
      return getCatalogRow('CC05', iconMods)?.symbol ?? 'anchor';
    case 'fort':
      return 'fort';
    case 'supply':
      return 'package_2';
    case 'active':
      return 'check_circle';
    case 'inactive':
      return 'cancel';
  }
}

export function shouldShowCardPopup(
  popup: Pick<FloatingPopup, 'tone'>,
  effectsMode: BattleEffectsMode
): boolean {
  if (effectsMode === 'off') return false;
  if (effectsMode === 'compact') {
    return (
      popup.tone === 'damage' ||
      popup.tone === 'crit' ||
      popup.tone === 'heal'
    );
  }
  return true;
}

function isLeftZoneSlot(slot: CardPopupZoneId): boolean {
  return slot === 'z1' || slot === 'z2' || slot === 'z3';
}

export function pickCardPopupStartPoint(
  popup: Pick<FloatingPopup, 'tone' | 'text'>,
  cardWidth: number = CARD_POPUP_FALLBACK_WIDTH_PX,
  cardHeight: number = CARD_POPUP_FALLBACK_HEIGHT_PX,
  rng: () => number = Math.random,
  insetPx: number = CARD_POPUP_INSET_PX,
  laneOrSide?: CardPopupLaneSlot | 'left' | 'right' | null,
  flightDir: CardPopupFlightDir = DEFAULT_CARD_POPUP_FLIGHT_DIR,
  isRisingBuffDebuff: boolean = false
): CardPopupStartPoint {
  const safeW = Math.max(
    24,
    Number.isFinite(cardWidth) ? cardWidth : CARD_POPUP_FALLBACK_WIDTH_PX
  );
  const safeH = Math.max(
    24,
    Number.isFinite(cardHeight) ? cardHeight : CARD_POPUP_FALLBACK_HEIGHT_PX
  );
  const maxSafeInset = Math.max(8, Math.floor(Math.min(safeW, safeH) / 2) - 1);
  const clampedInset = Math.min(Math.max(8, insetPx), maxSafeInset);

  const minX = clampedInset;
  const maxX = Math.max(minX, safeW - clampedInset);
  const minY = clampedInset;
  const maxY = Math.max(minY, safeH - clampedInset);
  const centerX = safeW / 2;
  const centerY = safeH / 2;

  let x = minX;
  let y = minY;
  let edge: CardEdge;

  const resolvedDir = sanitizeCardPopupFlightDir(flightDir);
  if (
    (laneOrSide && laneOrSide !== 'random') ||
    (isRisingBuffDebuff && resolvedDir === 'out')
  ) {
    if (resolvedDir === 'out') {
      edge =
        laneOrSide === 'left' || laneOrSide === 'right'
          ? laneOrSide
          : laneOrSide && laneOrSide !== 'random'
          ? isLeftZoneSlot(laneOrSide)
            ? 'left'
            : 'right'
          : 'top';
      const rollJx = Math.min(1, Math.max(0, rng()));
      const rollJy = Math.min(1, Math.max(0, rng()));
      const rawX = centerX + (rollJx * 2 - 1) * CARD_POPUP_CENTER_JITTER_PX;
      const rawY = centerY + (rollJy * 2 - 1) * CARD_POPUP_CENTER_JITTER_PX;
      x = Math.max(minX, Math.min(maxX, rawX));
      y = Math.max(minY, Math.min(maxY, rawY));
    } else {
      const rollPos = Math.min(1, Math.max(0, rng()));
      if (laneOrSide === 'left' || laneOrSide === 'right') {
        edge = laneOrSide;
        x = edge === 'left' ? minX : maxX;
        y = minY + rollPos * (maxY - minY);
      } else if (laneOrSide && laneOrSide !== 'random') {
        const rect = CARD_POPUP_ZONES[laneOrSide];
        edge = isLeftZoneSlot(laneOrSide) ? 'left' : 'right';
        x = edge === 'left' ? minX : maxX;
        const rowMinY = minY + rect.yMin * (maxY - minY);
        const rowMaxY = minY + rect.yMax * (maxY - minY);
        y = rowMinY + rollPos * (rowMaxY - rowMinY);
      } else {
        edge = 'top';
        x = centerX;
        y = minY;
      }
    }
  } else {
    const category = getCardPopupCategory(popup);
    const edges: readonly CardEdge[] =
      category === 'damage'
        ? ['top', 'right', 'bottom', 'left']
        : ['top', 'bottom'];

    const rollEdge = Math.min(0.999999, Math.max(0, rng()));
    const rollPos = Math.min(1, Math.max(0, rng()));
    edge = edges[Math.floor(rollEdge * edges.length)];

    if (edge === 'top') {
      x = minX + rollPos * (maxX - minX);
      y = minY;
    } else if (edge === 'bottom') {
      x = minX + rollPos * (maxX - minX);
      y = maxY;
    } else if (edge === 'left') {
      x = minX;
      y = minY + rollPos * (maxY - minY);
    } else {
      x = maxX;
      y = minY + rollPos * (maxY - minY);
    }
  }

  return {
    edge,
    x,
    y,
    centerX,
    centerY,
    offsetFromCenterX: x - centerX,
    offsetFromCenterY: y - centerY,
    toCenterX: centerX - x,
    toCenterY: centerY - y,
  };
}

export function pickCardPopupEndPoint(
  zone: { widthPct?: number; heightPct?: number } = {},
  cardW: number = CARD_POPUP_FALLBACK_WIDTH_PX,
  cardH: number = CARD_POPUP_FALLBACK_HEIGHT_PX,
  activeEndPoints: readonly Pick<CardPopupEndPoint, 'x' | 'y'>[] = [],
  popupSizeEstimate: { width?: number; height?: number } = {},
  rng: () => number = Math.random,
  laneRect?: CardPopupZoneRect | null,
  flightDir?: CardPopupFlightDir | null,
  startPoint?: Pick<CardPopupStartPoint, 'x' | 'y'> | null,
  isRisingBuffDebuff: boolean = false
): CardPopupEndPoint {
  const safeW = Math.max(
    24,
    Number.isFinite(cardW) ? cardW : CARD_POPUP_FALLBACK_WIDTH_PX
  );
  const safeH = Math.max(
    24,
    Number.isFinite(cardH) ? cardH : CARD_POPUP_FALLBACK_HEIGHT_PX
  );
  const centerX = safeW / 2;
  const centerY = safeH / 2;

  const zoneW = (sanitizeCardPopupZoneWidthPct(zone.widthPct) / 100) * safeW;
  const zoneH = (sanitizeCardPopupZoneHeightPct(zone.heightPct) / 100) * safeH;

  const estW = Math.max(
    0,
    typeof popupSizeEstimate.width === 'number' &&
      Number.isFinite(popupSizeEstimate.width)
      ? popupSizeEstimate.width
      : 0
  );
  const estH = Math.max(
    0,
    typeof popupSizeEstimate.height === 'number' &&
      Number.isFinite(popupSizeEstimate.height)
      ? popupSizeEstimate.height
      : 0
  );
  const halfW = estW / 2;
  const halfH = estH / 2;

  const rawCardMinX = CARD_POPUP_INSET_PX + halfW;
  const rawCardMaxX = safeW - CARD_POPUP_INSET_PX - halfW;
  const cardMinX = rawCardMinX <= rawCardMaxX ? rawCardMinX : centerX;
  const cardMaxX = rawCardMinX <= rawCardMaxX ? rawCardMaxX : centerX;

  const rawCardMinY = CARD_POPUP_INSET_PX + halfH;
  const rawCardMaxY = safeH - CARD_POPUP_INSET_PX - halfH;
  const cardMinY = rawCardMinY <= rawCardMaxY ? rawCardMinY : centerY;
  const cardMaxY = rawCardMinY <= rawCardMaxY ? rawCardMaxY : centerY;

  let minX: number;
  let maxX: number;
  let minY: number;
  let maxY: number;

  if (laneRect) {
    const laneMinX = Math.min(laneRect.xMin, laneRect.xMax) * safeW;
    const laneMaxX = Math.max(laneRect.xMin, laneRect.xMax) * safeW;
    const laneMinY = Math.min(laneRect.yMin, laneRect.yMax) * safeH;
    const laneMaxY = Math.max(laneRect.yMin, laneRect.yMax) * safeH;

    minX = Math.min(cardMaxX, Math.max(cardMinX, laneMinX));
    maxX = Math.min(cardMaxX, Math.max(cardMinX, laneMaxX));
    if (minX > maxX) {
      const midX = (minX + maxX) / 2;
      minX = midX;
      maxX = midX;
    }

    if (flightDir === 'out') {
      const isLeftLane = (laneRect.xMin + laneRect.xMax) / 2 < 0.5;
      const midAllowedX = (minX + maxX) / 2;
      const startX =
        startPoint && Number.isFinite(startPoint.x) ? startPoint.x : centerX;
      const minTravelX = 0.25 * (safeW / 2);

      if (isLeftLane) {
        let outMinX = minX;
        let outMaxX = midAllowedX;
        const targetMaxX = startX - minTravelX;
        if (outMinX > targetMaxX) {
          outMinX = minX;
          outMaxX = minX;
        } else {
          outMaxX = Math.min(outMaxX, targetMaxX);
        }
        minX = outMinX;
        maxX = outMaxX;
      } else {
        let outMinX = midAllowedX;
        let outMaxX = maxX;
        const targetMinX = startX + minTravelX;
        if (outMaxX < targetMinX) {
          outMinX = maxX;
          outMaxX = maxX;
        } else {
          outMinX = Math.max(outMinX, targetMinX);
        }
        minX = outMinX;
        maxX = outMaxX;
      }
    }

    minY = Math.min(cardMaxY, Math.max(cardMinY, laneMinY));
    maxY = Math.min(cardMaxY, Math.max(cardMinY, laneMaxY));
    if (minY > maxY) {
      const midY = (minY + maxY) / 2;
      minY = midY;
      maxY = midY;
    }
  } else {
    minX = Math.max(cardMinX, centerX - zoneW / 2);
    maxX = Math.min(cardMaxX, centerX + zoneW / 2);
    if (minX > maxX) {
      minX = centerX;
      maxX = centerX;
    }

    minY = Math.max(cardMinY, centerY - zoneH / 2);
    maxY = Math.min(cardMaxY, centerY + zoneH / 2);
    if (minY > maxY) {
      minY = centerY;
      maxY = centerY;
    }
  }

  // Buff/debuff popups in 'out' mode always rise from center to near the top edge
  // (strictly inside the top third of the card and inside card bounds).
  if (isRisingBuffDebuff && flightDir === 'out') {
    const topThirdMax = Math.max(halfH, safeH / 3 - 1);
    const riseMinY = Math.max(halfH, Math.min(CARD_POPUP_INSET_PX, cardMinY));
    const riseMaxY = Math.max(
      riseMinY,
      Math.min(cardMaxY, safeH * 0.3, topThirdMax)
    );
    minY = Math.min(riseMinY, topThirdMax);
    maxY = Math.max(minY, Math.min(riseMaxY, topThirdMax));
  }

  const candidates: CardPopupEndPoint[] = [];
  for (let i = 0; i < CARD_POPUP_END_CANDIDATES; i++) {
    const rx = Math.min(1, Math.max(0, rng()));
    const ry = Math.min(1, Math.max(0, rng()));
    const x = minX + rx * (maxX - minX);
    const y = minY + ry * (maxY - minY);
    candidates.push({
      x,
      y,
      centerX,
      centerY,
      offsetFromCenterX: x - centerX,
      offsetFromCenterY: y - centerY,
    });
  }

  if (activeEndPoints.length === 0) {
    return candidates[0];
  }

  let best = candidates[0];
  let bestMinDistSq = -1;
  for (const c of candidates) {
    let minDistSq = Infinity;
    for (const p of activeEndPoints) {
      const dx = c.x - p.x;
      const dy = c.y - p.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDistSq) {
        minDistSq = distSq;
      }
    }
    if (minDistSq > bestMinDistSq) {
      bestMinDistSq = minDistSq;
      best = c;
    }
  }
  return best;
}

export function estimatePopupBoxSize(
  popup: CardPopupInput,
  lang: Language = 'vi',
  scale?: {
    startScalePct?: number;
    endScalePct?: number;
    fontPx?: number;
    fontMinPx?: number;
    fontNormalPx?: number;
    fontMaxPx?: number;
    maxHp?: number;
  }
): {
  width: number;
  height: number;
} {
  const isSmall =
    (popup.tone === 'buff' || popup.tone === 'status') &&
    !isSpPopupText(popup.text);
  const parsed = parseCardPopupDisplay(popup, lang);
  const charW = isSmall ? 7 : 9;
  const chars = parsed.displayText.trim().length;
  let iconCount = 0;
  for (const seg of parsed.segments) {
    if (seg.iconKind) iconCount += 1;
    if (seg.trailingIconKind) iconCount += 1;
  }
  const arrowBonus = parsed.arrow ? 10 : 0;
  const hasExplicitFont =
    scale &&
    (typeof scale.fontPx === 'number' ||
      typeof scale.maxHp === 'number' ||
      typeof scale.fontMinPx === 'number' ||
      typeof scale.fontNormalPx === 'number' ||
      typeof scale.fontMaxPx === 'number');
  const resolvedFontPx = hasExplicitFont
    ? typeof scale.fontPx === 'number' && Number.isFinite(scale.fontPx)
      ? Math.max(CARD_POPUP_FONT_MIN_LIMIT_PX, scale.fontPx)
      : getCardPopupFontSizePx(popup, scale, scale.maxHp)
    : isSmall
    ? 12
    : 15;
  const fontRatio = resolvedFontPx / (isSmall ? 12 : 15);
  const baseWidth = Math.max(
    36,
    Math.ceil(
      (chars * charW + iconCount * 22 + arrowBonus + 6) * 1.15 * fontRatio
    )
  );
  const baseHeight = Math.ceil(((isSmall ? 18 : 22) + 4) * fontRatio);
  const maxScale = scale
    ? Math.max(
        sanitizeCardPopupStartScalePct(scale.startScalePct),
        sanitizeCardPopupEndScalePct(scale.endScalePct)
      ) / 100
    : 1;
  const width = Math.max(36, Math.ceil(baseWidth * maxScale));
  const height = Math.max(18, Math.ceil(baseHeight * maxScale));
  return { width, height };
}

export const CARD_POPUP_BOX_MAX_WIDTH_PCT = 45;
export const CARD_POPUP_FONT_CAP_MIN_PX = 9;

export function capCardPopupFontToBox(
  popup: CardPopupInput,
  lang: Language,
  fontPx: number,
  cardWidth: number = CARD_POPUP_FALLBACK_WIDTH_PX,
  scalePct: number = DEFAULT_CARD_POPUP_END_SCALE_PCT,
  maxWidthPct: number = CARD_POPUP_BOX_MAX_WIDTH_PCT
): number {
  const safeFontPx =
    typeof fontPx === 'number' && Number.isFinite(fontPx)
      ? Math.max(CARD_POPUP_FONT_MIN_LIMIT_PX, Math.round(fontPx))
      : DEFAULT_CARD_POPUP_FONT_NORMAL_PX;
  const safeCardWidth =
    typeof cardWidth === 'number' && Number.isFinite(cardWidth)
      ? Math.max(24, cardWidth)
      : CARD_POPUP_FALLBACK_WIDTH_PX;
  const safeScalePct = sanitizeCardPopupEndScalePct(scalePct);
  const safeMaxPct =
    typeof maxWidthPct === 'number' && Number.isFinite(maxWidthPct)
      ? Math.max(1, Math.min(100, maxWidthPct))
      : CARD_POPUP_BOX_MAX_WIDTH_PCT;
  const maxBoxWidth = (safeCardWidth * safeMaxPct) / 100;

  const est = estimatePopupBoxSize(popup, lang, {
    startScalePct: safeScalePct,
    endScalePct: safeScalePct,
    fontPx: safeFontPx,
  });
  if (est.width <= maxBoxWidth) {
    return safeFontPx;
  }

  if (safeFontPx <= CARD_POPUP_FONT_CAP_MIN_PX) {
    return safeFontPx;
  }

  let capped = Math.max(
    CARD_POPUP_FONT_CAP_MIN_PX,
    Math.floor(safeFontPx * (maxBoxWidth / Math.max(1, est.width)))
  );
  while (
    capped > CARD_POPUP_FONT_CAP_MIN_PX &&
    estimatePopupBoxSize(popup, lang, {
      startScalePct: safeScalePct,
      endScalePct: safeScalePct,
      fontPx: capped,
    }).width > maxBoxWidth
  ) {
    capped -= 1;
  }
  return capped;
}

function parseCoalesceNumber(
  popup: FloatingPopup
): { key: string; value: number; prefix: string; suffix: string } | null {
  const trimmed = popup.text.trim();
  if (popup.tone === 'damage' || popup.tone === 'crit') {
    const m = trimmed.match(/^-(\d+)$/);
    if (m) return { key: popup.tone, value: Number(m[1]), prefix: '-', suffix: '' };
    const splash = trimmed.match(/^SPLASH\s+-(\d+)$/i);
    if (splash) {
      return { key: 'splash', value: Number(splash[1]), prefix: 'SPLASH -', suffix: '' };
    }
    return null;
  }
  if (popup.tone === 'heal') {
    const m = trimmed.match(/^\+(\d+)\s*HP$/i);
    if (m) return { key: 'heal_hp', value: Number(m[1]), prefix: '+', suffix: ' HP' };
    return null;
  }
  if (popup.tone === 'shield') {
    const m = trimmed.match(/^\+(\d+)\s*SHD$/i);
    if (m) return { key: 'shield', value: Number(m[1]), prefix: '+', suffix: ' SHD' };
    return null;
  }
  if (popup.tone === 'buff' && isSpPopupText(trimmed)) {
    const m = trimmed.match(/^\+(\d+)\s*SP$/i);
    if (m) return { key: 'sp', value: Number(m[1]), prefix: '+', suffix: ' SP' };
  }
  return null;
}

function compactPendingPopups(
  pending: readonly FloatingPopup[],
  highSpeed: boolean
): FloatingPopup[] {
  const limit = highSpeed ? 2 : CARD_POPUP_QUEUE_OVERFLOW_LIMIT;
  if (pending.length <= limit) {
    return [...pending];
  }

  const merged: FloatingPopup[] = [];
  const mergeIdxByKey = new Map<string, number>();

  for (const item of pending) {
    const parsed = parseCoalesceNumber(item);
    if (!parsed) {
      merged.push(item);
      continue;
    }
    const existingIdx = mergeIdxByKey.get(parsed.key);
    if (existingIdx !== undefined) {
      const prev = merged[existingIdx];
      const prevParsed = parseCoalesceNumber(prev);
      if (prevParsed) {
        const sum = prevParsed.value + parsed.value;
        merged[existingIdx] = {
          ...prev,
          id: `${prev.id}+${item.id}`,
          text: `${parsed.prefix}${sum}${parsed.suffix}`,
        };
        continue;
      }
    }
    mergeIdxByKey.set(parsed.key, merged.length);
    merged.push(item);
  }

  if (merged.length > limit) {
    return merged.slice(merged.length - limit);
  }
  return merged;
}

export function createCardPopupQueueState(): CardPopupQueueState {
  return {
    active: [],
    pending: [],
    seenIds: [],
    lastLaunchAtMs: null,
  };
}

export function syncCardPopupQueue(
  state: CardPopupQueueState,
  incomingPopups: readonly FloatingPopup[],
  nowMs: number,
  options: CardPopupQueueOptions,
  cardSize: { width?: number; height?: number } = {},
  rng: () => number = Math.random
): CardPopupQueueState {
  const staggerMs = sanitizeCardPopupStaggerMs(options.staggerMs);
  const flightMs = sanitizeCardPopupFlightMs(options.flightMs);
  const maxConcurrent = sanitizeCardPopupMaxConcurrent(options.maxConcurrent);
  const effectsMode = options.effectsMode ?? 'full';
  const battleSpeed = options.battleSpeed ?? 1;
  const totalDurationMs = flightMs + CARD_POPUP_SETTLE_MS;
  const highSpeed = shouldSkipRadarFloatingLabels(battleSpeed);

  const active = state.active.filter((item) => item.expiresAtMs > nowMs);
  const seenSet = new Set(state.seenIds);
  const nextSeen = [...state.seenIds];
  let pending = [...state.pending];

  for (const pop of incomingPopups) {
    if (!shouldShowCardPopup(pop, effectsMode)) continue;
    if (seenSet.has(pop.id)) continue;
    seenSet.add(pop.id);
    nextSeen.push(pop.id);
    pending.push(pop);
  }

  if (pending.length > CARD_POPUP_QUEUE_OVERFLOW_LIMIT || (highSpeed && pending.length > 2)) {
    pending = compactPendingPopups(pending, highSpeed);
  }

  let lastLaunchAtMs = state.lastLaunchAtMs;
  const nextActive = [...active];
  const zoneCfg = {
    widthPct: sanitizeCardPopupZoneWidthPct(options.zoneWidthPct),
    heightPct: sanitizeCardPopupZoneHeightPct(options.zoneHeightPct),
  };

  const lanesEnabled = sanitizeCardPopupLanesEnabled(options.lanesEnabled);
  const flightDir = sanitizeCardPopupFlightDir(options.flightDir);
  const laneMap = sanitizeCardPopupLaneMap(options.laneMap);
  const fontSizes = sanitizeCardPopupFontSizes({
    minPx: options.fontMinPx,
    normalPx: options.fontNormalPx,
    maxPx: options.fontMaxPx,
  });

  while (nextActive.length < maxConcurrent && pending.length > 0) {
    if (
      lastLaunchAtMs !== null &&
      staggerMs > 0 &&
      nowMs - lastLaunchAtMs < staggerMs
    ) {
      break;
    }
    const nextPopup = pending.shift()!;
    const laneKind = lanesEnabled ? getCardPopupLaneKind(nextPopup) : null;
    const laneSlot = laneKind ? laneMap[laneKind] : undefined;
    const activeZoneId =
      laneSlot && laneSlot !== 'random' ? laneSlot : undefined;
    const laneRect = activeZoneId ? CARD_POPUP_ZONES[activeZoneId] : undefined;
    const lang = options.lang ?? 'vi';
    const rawFontPx = getCardPopupFontSizePx(nextPopup, fontSizes, options.maxHp);
    const endScalePct = sanitizeCardPopupEndScalePct(options.endScalePct);
    const fontPx = capCardPopupFontToBox(
      nextPopup,
      lang,
      rawFontPx,
      cardSize.width ?? CARD_POPUP_FALLBACK_WIDTH_PX,
      endScalePct
    );
    const isRisingBuffDebuff =
      lanesEnabled &&
      flightDir === 'out' &&
      getCardPopupCategory(nextPopup) === 'buff_debuff';
    const startPoint = pickCardPopupStartPoint(
      nextPopup,
      cardSize.width,
      cardSize.height,
      rng,
      CARD_POPUP_INSET_PX,
      activeZoneId,
      flightDir,
      isRisingBuffDebuff
    );
    const endPoint = pickCardPopupEndPoint(
      zoneCfg,
      cardSize.width,
      cardSize.height,
      nextActive.map((a) => a.endPoint),
      estimatePopupBoxSize(nextPopup, lang, {
        startScalePct: options.startScalePct,
        endScalePct,
        fontPx,
      }),
      rng,
      laneRect,
      flightDir,
      startPoint,
      isRisingBuffDebuff
    );
    nextActive.push({
      popup: nextPopup,
      startPoint,
      endPoint,
      fontPx,
      startedAtMs: nowMs,
      expiresAtMs: nowMs + totalDurationMs,
    });
    lastLaunchAtMs = nowMs;
  }

  return {
    active: nextActive,
    pending,
    seenIds: nextSeen.slice(-48),
    lastLaunchAtMs,
  };
}

export function advanceCardPopupQueue(
  state: CardPopupQueueState,
  nowMs: number,
  options: CardPopupQueueOptions,
  cardSize: { width?: number; height?: number } = {},
  rng: () => number = Math.random
): CardPopupQueueState {
  return syncCardPopupQueue(state, [], nowMs, options, cardSize, rng);
}

export function getEarliestExpiryDelayMs(
  items: ReadonlyArray<{ expiresAtMs: number }>,
  nowMs: number
): number | null {
  let nextDelay: number | null = null;
  for (const item of items) {
    const expireWait = Math.max(0, item.expiresAtMs - nowMs);
    if (nextDelay === null || expireWait < nextDelay) {
      nextDelay = expireWait;
    }
  }
  return nextDelay;
}

export function getNextCardPopupQueueWakeupMs(
  state: CardPopupQueueState,
  nowMs: number,
  options: Pick<CardPopupQueueOptions, 'staggerMs' | 'maxConcurrent'>
): number | null {
  const staggerMs = sanitizeCardPopupStaggerMs(options.staggerMs);
  const maxConcurrent = sanitizeCardPopupMaxConcurrent(options.maxConcurrent);
  let nextDelay: number | null = null;

  if (state.pending.length > 0 && state.active.length < maxConcurrent) {
    const launchWait =
      state.lastLaunchAtMs === null
        ? 0
        : Math.max(0, state.lastLaunchAtMs + staggerMs - nowMs);
    nextDelay = launchWait;
  }

  const expiryDelay = getEarliestExpiryDelayMs(state.active, nowMs);
  if (expiryDelay !== null && (nextDelay === null || expiryDelay < nextDelay)) {
    nextDelay = expiryDelay;
  }

  return nextDelay;
}
