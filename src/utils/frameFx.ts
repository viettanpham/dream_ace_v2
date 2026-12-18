import type {
  AdminConfig,
  CombatUnit,
  FloatingPopup,
  FrameFxConfig,
  FrameFxMode,
} from '../types/game';
import {
  CARD_POPUP_SETTLE_MS,
  getCardPopupLaneKind,
  getEarliestExpiryDelayMs,
  HP_POPUP_RATIO_NORMAL,
  isSpPopupText,
  parseCardPopupDisplay,
  resolveCardPopupConfig,
  sanitizeCardPopupFlightMs,
  type CardPopupInput,
} from './cardPopupQueue';
import { sanitizeFrameFxConfig } from '../engine/migration';

export type FrameFxSlot = 'gain' | 'loss';
export type FrameFxRingTone = 'red' | 'green' | 'purple';

export const EMPTY_FRAME_FX_POPUPS: readonly FloatingPopup[] = Object.freeze([]);

export const FRAME_FX_FLASH_MS = 700;
export const FRAME_FX_BADGES_MS = 1200;
export const FRAME_FX_NUDGE_MS = 1400;

export function getFrameFxDurationMs(
  mode: FrameFxMode,
  flightMs?: number
): number {
  switch (mode) {
    case 'off':
      return 0;
    case 'flash':
      return FRAME_FX_FLASH_MS;
    case 'badges':
      return FRAME_FX_BADGES_MS;
    case 'nudge':
      return FRAME_FX_NUDGE_MS;
    case 'float':
      return Math.max(
        950,
        sanitizeCardPopupFlightMs(flightMs) + CARD_POPUP_SETTLE_MS * 2
      );
  }
}

export function isShieldBreakPopup(
  popup: Pick<FloatingPopup, 'text'>
): boolean {
  return /^(?:SHD\s*BREAK|KHIÊN\s*VỠ|VỠ\s*KHIÊN)$/i.test(popup.text.trim());
}

/**
 * Classifies a battle popup for small ship frames:
 * - 'gain': buff, +HP, +Shield
 * - 'loss': -HP, crit, -Shield, debuff, shield break ("Khiên vỡ")
 * - null: SP popups (frames already have an SP bar) and unknown/evade popups
 */
export function frameFxSlot(popup: CardPopupInput): FrameFxSlot | null {
  const parsed = parseCardPopupDisplay(popup);
  if (
    isSpPopupText(popup.text) ||
    parsed.iconKind === 'sp' ||
    parsed.segments.some((s) => s.iconKind === 'sp')
  ) {
    return null;
  }
  if (isShieldBreakPopup(popup)) {
    return 'loss';
  }
  if (popup.tone === 'crit') {
    return 'loss';
  }
  const laneKind = getCardPopupLaneKind(popup);
  if (
    laneKind === 'buff' ||
    laneKind === 'hpGain' ||
    laneKind === 'shieldGain'
  ) {
    return 'gain';
  }
  if (
    laneKind === 'hpLoss' ||
    laneKind === 'shieldLoss' ||
    laneKind === 'debuff'
  ) {
    return 'loss';
  }
  return null;
}

export function getFrameFxRingTone(
  popup: CardPopupInput
): FrameFxRingTone | null {
  const slot = frameFxSlot(popup);
  if (!slot) return null;
  const laneKind = getCardPopupLaneKind(popup);
  if (
    laneKind === 'shieldGain' ||
    laneKind === 'shieldLoss' ||
    isShieldBreakPopup(popup)
  ) {
    return 'purple';
  }
  return slot === 'gain' ? 'green' : 'red';
}

export function isFrameFxSignificant(
  popup: CardPopupInput,
  unit?:
    | Pick<CombatUnit, 'derived'>
    | { derived?: { maxHp?: number }; maxHp?: number }
    | null
): boolean {
  if (frameFxSlot(popup) === null) return false;
  if (popup.tone === 'crit') return true;
  if (isShieldBreakPopup(popup)) return true;

  const laneKind = getCardPopupLaneKind(popup);
  if (laneKind === 'buff' || laneKind === 'debuff') {
    return true;
  }

  if (
    laneKind === 'hpLoss' ||
    laneKind === 'hpGain' ||
    laneKind === 'shieldLoss' ||
    laneKind === 'shieldGain'
  ) {
    const nums = popup.text.trim().match(/[+-]?\d+(?:\.\d+)?/g);
    if (!nums || nums.length === 0) return false;
    const amount = Math.max(
      ...nums.map((n) => Math.abs(Number(n))).filter(Number.isFinite)
    );
    if (!Number.isFinite(amount)) return false;
    const maxHp =
      unit && 'derived' in unit && unit.derived
        ? Number(unit.derived.maxHp ?? 0)
        : unit && 'maxHp' in unit
        ? Number(unit.maxHp ?? 0)
        : 0;
    if (!Number.isFinite(maxHp) || maxHp <= 0) return false;
    return amount / maxHp >= HP_POPUP_RATIO_NORMAL;
  }

  return false;
}

export function selectFramePopups(
  allPopups: readonly FloatingPopup[],
  units: ReadonlyArray<Pick<CombatUnit, 'id' | 'derived'>>,
  mode: FrameFxMode,
  maxTotal: number
): Map<string, readonly FloatingPopup[]> {
  const result = new Map<string, readonly FloatingPopup[]>();
  const unitById = new Map<string, Pick<CombatUnit, 'id' | 'derived'>>();
  for (const unit of units) {
    unitById.set(unit.id, unit);
    result.set(unit.id, EMPTY_FRAME_FX_POPUPS);
  }

  if (mode === 'off' || allPopups.length === 0 || units.length === 0) {
    return result;
  }

  const safeMaxTotal =
    typeof maxTotal === 'number' && Number.isFinite(maxTotal)
      ? Math.max(1, Math.floor(maxTotal))
      : 12;

  const eligible: FloatingPopup[] = [];
  for (const popup of allPopups) {
    const unit = unitById.get(popup.unitId);
    if (!unit) continue;
    if (frameFxSlot(popup) === null) continue;
    if (mode === 'float' && !isFrameFxSignificant(popup, unit)) continue;
    eligible.push(popup);
  }

  if (eligible.length === 0) {
    return result;
  }

  // Keep at most 2 newest per unit while preserving chronological order
  const perUnitCounts = new Map<string, number>();
  const cappedPerUnitReversed: FloatingPopup[] = [];
  for (let i = eligible.length - 1; i >= 0; i -= 1) {
    const popup = eligible[i];
    const count = perUnitCounts.get(popup.unitId) ?? 0;
    if (count >= 2) continue;
    perUnitCounts.set(popup.unitId, count + 1);
    cappedPerUnitReversed.push(popup);
  }
  cappedPerUnitReversed.reverse();

  // Then keep at most the newest maxTotal across all units
  const globalKept =
    cappedPerUnitReversed.length > safeMaxTotal
      ? cappedPerUnitReversed.slice(cappedPerUnitReversed.length - safeMaxTotal)
      : cappedPerUnitReversed;

  const grouped = new Map<string, FloatingPopup[]>();
  for (const popup of globalKept) {
    let list = grouped.get(popup.unitId);
    if (!list) {
      list = [];
      grouped.set(popup.unitId, list);
    }
    list.push(popup);
  }

  for (const [unitId, list] of grouped) {
    result.set(unitId, list);
  }

  return result;
}

export interface ActiveFrameFxItem {
  popup: FloatingPopup;
  slot: FrameFxSlot;
  ringTone: FrameFxRingTone;
  startedAtMs: number;
  ringExpiresAtMs: number;
  expiresAtMs: number;
}

export interface FrameFxQueueState {
  active: ActiveFrameFxItem[];
  seenIds: string[];
}

export function createFrameFxQueueState(): FrameFxQueueState {
  return {
    active: [],
    seenIds: [],
  };
}

export function syncFrameFxQueue(
  state: FrameFxQueueState,
  incomingPopups: readonly FloatingPopup[],
  nowMs: number,
  mode: FrameFxMode,
  flightMs?: number
): FrameFxQueueState {
  if (mode === 'off') {
    return state.active.length === 0 && state.seenIds.length === 0
      ? state
      : createFrameFxQueueState();
  }

  const durationMs = getFrameFxDurationMs(mode, flightMs);
  const active = state.active.filter((item) => item.expiresAtMs > nowMs);
  const seenSet = new Set(state.seenIds);
  const nextSeen = [...state.seenIds];
  let added = false;

  for (const popup of incomingPopups) {
    if (seenSet.has(popup.id)) continue;
    const slot = frameFxSlot(popup);
    const ringTone = getFrameFxRingTone(popup);
    seenSet.add(popup.id);
    nextSeen.push(popup.id);
    if (!slot || !ringTone) continue;
    added = true;
    active.push({
      popup,
      slot,
      ringTone,
      startedAtMs: nowMs,
      ringExpiresAtMs: nowMs + FRAME_FX_FLASH_MS,
      expiresAtMs: nowMs + durationMs,
    });
  }

  if (!added && active.length === state.active.length && nextSeen.length === state.seenIds.length) {
    return state;
  }

  return {
    active: active.slice(-4),
    seenIds: nextSeen.slice(-48),
  };
}

export function pruneFrameFxQueue(
  state: FrameFxQueueState,
  nowMs: number
): FrameFxQueueState {
  const active = state.active.filter((item) => item.expiresAtMs > nowMs);
  if (active.length === state.active.length) return state;
  return {
    active,
    seenIds: state.seenIds,
  };
}

export function getNextFrameFxWakeupMs(
  state: FrameFxQueueState,
  nowMs: number
): number | null {
  return getEarliestExpiryDelayMs(state.active, nowMs);
}

export interface FrameFxPresetBundle {
  version: 1;
  frameFx: FrameFxConfig;
  cardPopupStaggerMs: number;
  cardPopupFlightMs: number;
  cardPopupMaxConcurrent: number;
  cardPopupZoneWidthPct: number;
  cardPopupZoneHeightPct: number;
  cardPopupStartScalePct: number;
  cardPopupEndScalePct: number;
  cardPopupLanesEnabled: boolean;
  cardPopupFlightDir: 'out' | 'in';
  cardPopupLaneMap: NonNullable<AdminConfig['cardPopupLaneMap']>;
  cardPopupFontMinPx: number;
  cardPopupFontNormalPx: number;
  cardPopupFontMaxPx: number;
}

export function buildFrameFxPresetBundle(
  adminConfig: Partial<AdminConfig> | null | undefined
): FrameFxPresetBundle {
  const frameFx = sanitizeFrameFxConfig(adminConfig?.frameFx);
  const cp = resolveCardPopupConfig(adminConfig ?? null);
  return {
    version: 1,
    frameFx,
    cardPopupStaggerMs: cp.staggerMs,
    cardPopupFlightMs: cp.flightMs,
    cardPopupMaxConcurrent: cp.maxConcurrent,
    cardPopupZoneWidthPct: cp.zoneWidthPct,
    cardPopupZoneHeightPct: cp.zoneHeightPct,
    cardPopupStartScalePct: cp.startScalePct,
    cardPopupEndScalePct: cp.endScalePct,
    cardPopupLanesEnabled: cp.lanesEnabled,
    cardPopupFlightDir: cp.flightDir,
    cardPopupLaneMap: { ...cp.laneMap },
    cardPopupFontMinPx: cp.fontMinPx,
    cardPopupFontNormalPx: cp.fontNormalPx,
    cardPopupFontMaxPx: cp.fontMaxPx,
  };
}

export function parseFrameFxPresetBundle(
  rawText: string
): Partial<AdminConfig> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) {
    return null;
  }
  if (
    !obj.frameFx ||
    typeof obj.frameFx !== 'object' ||
    Array.isArray(obj.frameFx)
  ) {
    return null;
  }

  const frameFx = sanitizeFrameFxConfig(obj.frameFx);
  const cp = resolveCardPopupConfig({
    cardPopupStaggerMs: obj.cardPopupStaggerMs,
    cardPopupFlightMs: obj.cardPopupFlightMs,
    cardPopupMaxConcurrent: obj.cardPopupMaxConcurrent,
    cardPopupZoneWidthPct: obj.cardPopupZoneWidthPct,
    cardPopupZoneHeightPct: obj.cardPopupZoneHeightPct,
    cardPopupStartScalePct: obj.cardPopupStartScalePct,
    cardPopupEndScalePct: obj.cardPopupEndScalePct,
    cardPopupLanesEnabled: obj.cardPopupLanesEnabled,
    cardPopupFlightDir: obj.cardPopupFlightDir,
    cardPopupLaneMap: obj.cardPopupLaneMap,
    cardPopupFontMinPx: obj.cardPopupFontMinPx,
    cardPopupFontNormalPx: obj.cardPopupFontNormalPx,
    cardPopupFontMaxPx: obj.cardPopupFontMaxPx,
  });

  return {
    frameFx,
    cardPopupStaggerMs: cp.staggerMs,
    cardPopupFlightMs: cp.flightMs,
    cardPopupMaxConcurrent: cp.maxConcurrent,
    cardPopupZoneWidthPct: cp.zoneWidthPct,
    cardPopupZoneHeightPct: cp.zoneHeightPct,
    cardPopupStartScalePct: cp.startScalePct,
    cardPopupEndScalePct: cp.endScalePct,
    cardPopupLanesEnabled: cp.lanesEnabled,
    cardPopupFlightDir: cp.flightDir,
    cardPopupLaneMap: cp.laneMap,
    cardPopupFontMinPx: cp.fontMinPx,
    cardPopupFontNormalPx: cp.fontNormalPx,
    cardPopupFontMaxPx: cp.fontMaxPx,
  };
}
