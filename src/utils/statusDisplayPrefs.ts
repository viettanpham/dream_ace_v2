import { useEffect, useState } from 'react';
import type {
  StatusBadgeLayout,
  StatusChipSizeSetting,
  StatusDisplayDefaults,
  StatusDisplaySettings,
} from '../types/game';

export const STATUS_DISPLAY_STORAGE_KEY = 'dreamAce.status.v1';

export const PHONE_MAX_WIDTH_PX = 640;

export type StatusChipSizeVariant = 'xs' | 'bar' | 'sm' | 'md' | 'lg';

export const DEFAULT_STATUS_CHIP_SIZE: StatusChipSizeSetting = 'small';

export const STATUS_CHIP_SIZE_OPTIONS: readonly StatusChipSizeSetting[] = [
  'small',
  'medium',
  'large',
];

export const STATUS_CHIP_FRAME_PX = 32;
export const STATUS_CHIP_BAR_FRAME_PX = 28;
export const STATUS_CHIP_GLYPH_PX = 20;
export const STATUS_CHIP_VALUE_FONT_PX = 13;
export const STATUS_ROW_GAP_PX = 14;
export const STATUS_CHIP_COL_GAP_PX = 6;
export const STATUS_AREA_PAD_X_PX = 8;
export const STATUS_AREA_PAD_TOP_PX = 2;

export const STATUS_CHIP_PAD_LEFT_PX = 6;
export const STATUS_CHIP_PAD_RIGHT_PX = 8;
export const STATUS_CHIP_VALUE_GAP_PX = 8;
export const STATUS_CHIP_CHAR_WIDTH_PX = 7.8;
export const STATUS_CHIP_OVERFLOW_WIDTH_PX = 38;

export const STATUS_TURNS_BADGE_COLOR = '#F5C542';
export const STATUS_TURNS_BADGE_BG = 'rgba(11, 18, 32, 0.85)';
export const STATUS_TURNS_BADGE_BORDER_COLOR = 'rgba(148, 163, 184, 0.75)';
export const STATUS_TURNS_BADGE_BORDER_PX = 1;
export const STATUS_TURNS_BADGE_FONT_PX = 11;
export const STATUS_TURNS_BADGE_CLOCK_PX = 10;
export const STATUS_TURNS_BADGE_OUTSET_PX = 4;
export const STATUS_TURNS_BADGE_HEIGHT_PX = 14;
export const STATUS_TURNS_BADGE_EST_WIDTH_PX = 24;

export const STATUS_ARROW_BADGE_PX = 14;
export const STATUS_ARROW_GLYPH_PX = 12;
export const STATUS_ARROW_BORDER_PX = 1;
export const STATUS_ARROW_BORDER_COLOR = '#0B1220';

/** Minimum safe margin (px) around chips: outset 4 + outline 1 + 1 spare */
export const STATUS_BADGE_SAFE_PX = 6;

export const STATUS_STACK_BADGE_HEIGHT_PX = 13;
export const STATUS_STACK_BADGE_EST_WIDTH_PX = 18;

export interface StatusIconSizeSpec {
  boxPx: number;
  iconFontPx: number;
  lucideSizePx: number;
  valueFontPx: number;
  charWidthPx: number;
  padLeftPx: number;
  padRightPx: number;
  valueGapPx: number;
  arrowBoxPx: number;
  arrowFontPx: number;
  turnsFontPx: number;
  turnsClockPx: number;
  turnsOutsetPx: number;
  stackFontPx: number;
}

const MINI_XS_SPEC: StatusIconSizeSpec = {
  boxPx: 20,
  iconFontPx: 12,
  lucideSizePx: 12,
  valueFontPx: 10,
  charWidthPx: 6,
  padLeftPx: 2,
  padRightPx: 6,
  valueGapPx: 6,
  arrowBoxPx: 9,
  arrowFontPx: 7,
  turnsFontPx: 8,
  turnsClockPx: 7,
  turnsOutsetPx: 0,
  stackFontPx: 8,
};

interface ChipSizeScalePreset {
  framePx: number;
  barFramePx: number;
  glyphPx: number;
  valueFontPx: number;
  charWidthPx: number;
  padLeftPx: number;
  padRightPx: number;
  valueGapPx: number;
  arrowBoxPx: number;
  arrowFontPx: number;
  turnsFontPx: number;
  turnsClockPx: number;
  turnsOutsetPx: number;
  stackFontPx: number;
}

const STATUS_CHIP_SIZE_PRESETS: Record<StatusChipSizeSetting, ChipSizeScalePreset> = {
  // Compact default (~30px frame, ~26px bar, 16px glyph, 11px value text <= 12px unit name)
  small: {
    framePx: 30,
    barFramePx: 26,
    glyphPx: 16,
    valueFontPx: 11,
    charWidthPx: 6.6,
    padLeftPx: 5,
    padRightPx: 7,
    valueGapPx: 6,
    arrowBoxPx: 13,
    arrowFontPx: 11,
    turnsFontPx: 10,
    turnsClockPx: 9,
    turnsOutsetPx: STATUS_TURNS_BADGE_OUTSET_PX,
    stackFontPx: 9,
  },
  // Legacy baseline (32px frame, 28px bar, 20px glyph, 13px value text)
  medium: {
    framePx: STATUS_CHIP_FRAME_PX,
    barFramePx: STATUS_CHIP_BAR_FRAME_PX,
    glyphPx: STATUS_CHIP_GLYPH_PX,
    valueFontPx: STATUS_CHIP_VALUE_FONT_PX,
    charWidthPx: STATUS_CHIP_CHAR_WIDTH_PX,
    padLeftPx: STATUS_CHIP_PAD_LEFT_PX,
    padRightPx: STATUS_CHIP_PAD_RIGHT_PX,
    valueGapPx: STATUS_CHIP_VALUE_GAP_PX,
    arrowBoxPx: STATUS_ARROW_BADGE_PX,
    arrowFontPx: STATUS_ARROW_GLYPH_PX,
    turnsFontPx: STATUS_TURNS_BADGE_FONT_PX,
    turnsClockPx: STATUS_TURNS_BADGE_CLOCK_PX,
    turnsOutsetPx: STATUS_TURNS_BADGE_OUTSET_PX,
    stackFontPx: 10,
  },
  // ~15% larger than medium (37px frame, 32px bar, 23px glyph, 15px value text)
  large: {
    framePx: 37,
    barFramePx: 32,
    glyphPx: 23,
    valueFontPx: 15,
    charWidthPx: 9.0,
    padLeftPx: 7,
    padRightPx: 9,
    valueGapPx: 9,
    arrowBoxPx: 16,
    arrowFontPx: 13,
    turnsFontPx: 12,
    turnsClockPx: 11,
    turnsOutsetPx: STATUS_TURNS_BADGE_OUTSET_PX,
    stackFontPx: 11,
  },
};

export function sanitizeStatusChipSize(
  value: unknown,
  fallback: StatusChipSizeSetting = DEFAULT_STATUS_CHIP_SIZE
): StatusChipSizeSetting {
  if (value === 'small' || value === 'medium' || value === 'large') {
    return value;
  }
  return fallback;
}

/**
 * Single source-of-truth resolver feeding STATUS_ICON_SIZE_SPECS, getStatusChipGeometry,
 * CatalogIcon, StatusChip, and FixedStatusArea.
 */
export function resolveStatusChipSizeSpec(
  variant: StatusChipSizeVariant,
  chipSize: StatusChipSizeSetting = DEFAULT_STATUS_CHIP_SIZE
): StatusIconSizeSpec {
  if (variant === 'xs') return MINI_XS_SPEC;
  const preset = STATUS_CHIP_SIZE_PRESETS[sanitizeStatusChipSize(chipSize)];
  return {
    boxPx: variant === 'bar' ? preset.barFramePx : preset.framePx,
    iconFontPx: preset.glyphPx,
    lucideSizePx: preset.glyphPx,
    valueFontPx: preset.valueFontPx,
    charWidthPx: preset.charWidthPx,
    padLeftPx: preset.padLeftPx,
    padRightPx: preset.padRightPx,
    valueGapPx: preset.valueGapPx,
    arrowBoxPx: preset.arrowBoxPx,
    arrowFontPx: preset.arrowFontPx,
    turnsFontPx: preset.turnsFontPx,
    turnsClockPx: preset.turnsClockPx,
    turnsOutsetPx: preset.turnsOutsetPx,
    stackFontPx: preset.stackFontPx,
  };
}

export function getFixedStatusAreaHeightPx(
  rows: number,
  compact = false,
  chipSize: StatusChipSizeSetting = DEFAULT_STATUS_CHIP_SIZE
): number {
  const safeRows = Math.max(0, Math.min(5, Math.round(rows)));
  if (safeRows === 0) return 0;
  const spec = resolveStatusChipSizeSpec(compact ? 'bar' : 'sm', chipSize);
  return safeRows * (spec.boxPx + STATUS_ROW_GAP_PX);
}

export const STATUS_ICON_SIZE_SPECS: Record<
  StatusChipSizeVariant,
  StatusIconSizeSpec
> = {
  xs: resolveStatusChipSizeSpec('xs', 'medium'),
  bar: resolveStatusChipSizeSpec('bar', 'medium'),
  sm: resolveStatusChipSizeSpec('sm', 'medium'),
  md: resolveStatusChipSizeSpec('md', 'medium'),
  lg: resolveStatusChipSizeSpec('lg', 'medium'),
};

export interface StatusGeometryRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function rectsIntersect(
  a: StatusGeometryRect,
  b: StatusGeometryRect
): boolean {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

export function getStatusChipGeometry(
  size: Exclude<StatusChipSizeVariant, 'xs'>,
  badgeLayout: StatusBadgeLayout,
  chipSize: StatusChipSizeSetting = 'medium'
): {
  framePx: number;
  glyphPx: number;
  valueFontPx: number;
  glyphBox: StatusGeometryRect;
  turnsBadgeBox: StatusGeometryRect;
  arrowBadgeBox: StatusGeometryRect;
  stackBadgeBox: StatusGeometryRect;
} {
  const spec = resolveStatusChipSizeSpec(size, chipSize);
  const framePx = spec.boxPx;
  const outset = spec.turnsOutsetPx;
  const glyphMargin = (framePx - spec.iconFontPx) / 2;
  const glyphBox: StatusGeometryRect = {
    left: glyphMargin,
    top: glyphMargin,
    right: glyphMargin + spec.iconFontPx,
    bottom: glyphMargin + spec.iconFontPx,
  };

  const makeCenteredRect = (
    cx: number,
    cy: number,
    w: number,
    h: number
  ): StatusGeometryRect => ({
    left: cx - w / 2,
    top: cy - h / 2,
    right: cx + w / 2,
    bottom: cy + h / 2,
  });

  const turnsCx = badgeLayout === 'A' ? -outset : framePx + outset;
  const turnsCy = framePx + outset;
  const arrowCx = badgeLayout === 'A' ? framePx + outset : -outset;
  const arrowCy = framePx + outset;

  return {
    framePx,
    glyphPx: spec.iconFontPx,
    valueFontPx: spec.valueFontPx,
    glyphBox,
    turnsBadgeBox: makeCenteredRect(
      turnsCx,
      turnsCy,
      STATUS_TURNS_BADGE_EST_WIDTH_PX,
      STATUS_TURNS_BADGE_HEIGHT_PX
    ),
    arrowBadgeBox: makeCenteredRect(
      arrowCx,
      arrowCy,
      spec.arrowBoxPx,
      spec.arrowBoxPx
    ),
    stackBadgeBox: makeCenteredRect(
      framePx + outset,
      -outset,
      STATUS_STACK_BADGE_EST_WIDTH_PX,
      STATUS_STACK_BADGE_HEIGHT_PX
    ),
  };
}

export const BUILTIN_STATUS_DISPLAY_DEFAULTS: StatusDisplaySettings = {
  badgeLayout: 'B',
  phoneRows: 2,
  desktopRows: 3,
  playerPhoneRows: 1,
  playerDesktopRows: 1,
  statusChipSize: DEFAULT_STATUS_CHIP_SIZE,
};

export interface StatusDisplayOverride {
  badgeLayout?: StatusBadgeLayout;
  phoneRows?: number;
  desktopRows?: number;
  playerPhoneRows?: number;
  playerDesktopRows?: number;
  statusChipSize?: StatusChipSizeSetting;
}

export function clampStatusAreaRows(value: unknown, fallback = 2): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(5, Math.round(num)));
}

export function clampPlayerStatusRows(value: unknown, fallback = 1): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(2, Math.round(num)));
}

export function sanitizeStatusBadgeLayout(
  value: unknown,
  fallback: StatusBadgeLayout = 'B'
): StatusBadgeLayout {
  if (value === 'A' || value === 'B') return value;
  return fallback;
}

export function sanitizeStatusDisplayDefaults(
  raw: unknown
): StatusDisplayDefaults | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: StatusDisplayDefaults = {};
  if (obj.badgeLayout === 'A' || obj.badgeLayout === 'B') {
    out.badgeLayout = obj.badgeLayout;
  }
  if (obj.phoneRows !== undefined && Number.isFinite(Number(obj.phoneRows))) {
    out.phoneRows = clampStatusAreaRows(
      obj.phoneRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.phoneRows
    );
  }
  if (obj.desktopRows !== undefined && Number.isFinite(Number(obj.desktopRows))) {
    out.desktopRows = clampStatusAreaRows(
      obj.desktopRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.desktopRows
    );
  }
  if (
    obj.playerPhoneRows !== undefined &&
    Number.isFinite(Number(obj.playerPhoneRows))
  ) {
    out.playerPhoneRows = clampPlayerStatusRows(
      obj.playerPhoneRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.playerPhoneRows
    );
  }
  if (
    obj.playerDesktopRows !== undefined &&
    Number.isFinite(Number(obj.playerDesktopRows))
  ) {
    out.playerDesktopRows = clampPlayerStatusRows(
      obj.playerDesktopRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.playerDesktopRows
    );
  }
  if (
    obj.statusChipSize === 'small' ||
    obj.statusChipSize === 'medium' ||
    obj.statusChipSize === 'large'
  ) {
    out.statusChipSize = obj.statusChipSize;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const listeners = new Set<() => void>();

export function subscribeStatusDisplayPrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitStatusDisplayChanged(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function readStatusDisplayOverride(): StatusDisplayOverride {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STATUS_DISPLAY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return {};

    const out: StatusDisplayOverride = {};
    if (parsed.badgeLayout === 'A' || parsed.badgeLayout === 'B') {
      out.badgeLayout = parsed.badgeLayout;
    }
    if (parsed.phoneRows !== undefined && Number.isFinite(Number(parsed.phoneRows))) {
      out.phoneRows = clampStatusAreaRows(
        parsed.phoneRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.phoneRows
      );
    }
    if (
      parsed.desktopRows !== undefined &&
      Number.isFinite(Number(parsed.desktopRows))
    ) {
      out.desktopRows = clampStatusAreaRows(
        parsed.desktopRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.desktopRows
      );
    }
    if (
      parsed.playerPhoneRows !== undefined &&
      Number.isFinite(Number(parsed.playerPhoneRows))
    ) {
      out.playerPhoneRows = clampPlayerStatusRows(
        parsed.playerPhoneRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.playerPhoneRows
      );
    }
    if (
      parsed.playerDesktopRows !== undefined &&
      Number.isFinite(Number(parsed.playerDesktopRows))
    ) {
      out.playerDesktopRows = clampPlayerStatusRows(
        parsed.playerDesktopRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.playerDesktopRows
      );
    }
    if (
      parsed.statusChipSize === 'small' ||
      parsed.statusChipSize === 'medium' ||
      parsed.statusChipSize === 'large'
    ) {
      out.statusChipSize = parsed.statusChipSize;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeStatusDisplayOverride(next: StatusDisplayOverride): void {
  if (typeof window === 'undefined') return;
  try {
    const clean: StatusDisplayOverride = {};
    if (next.badgeLayout === 'A' || next.badgeLayout === 'B') {
      clean.badgeLayout = next.badgeLayout;
    }
    if (next.phoneRows !== undefined) {
      clean.phoneRows = clampStatusAreaRows(
        next.phoneRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.phoneRows
      );
    }
    if (next.desktopRows !== undefined) {
      clean.desktopRows = clampStatusAreaRows(
        next.desktopRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.desktopRows
      );
    }
    if (next.playerPhoneRows !== undefined) {
      clean.playerPhoneRows = clampPlayerStatusRows(
        next.playerPhoneRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.playerPhoneRows
      );
    }
    if (next.playerDesktopRows !== undefined) {
      clean.playerDesktopRows = clampPlayerStatusRows(
        next.playerDesktopRows,
        BUILTIN_STATUS_DISPLAY_DEFAULTS.playerDesktopRows
      );
    }
    if (
      next.statusChipSize === 'small' ||
      next.statusChipSize === 'medium' ||
      next.statusChipSize === 'large'
    ) {
      clean.statusChipSize = next.statusChipSize;
    }

    if (Object.keys(clean).length === 0) {
      window.localStorage.removeItem(STATUS_DISPLAY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        STATUS_DISPLAY_STORAGE_KEY,
        JSON.stringify(clean)
      );
    }
  } catch {
    // Ignore storage quota/privacy errors
  }
  emitStatusDisplayChanged();
}

export function updateStatusDisplayOverride(
  patch: Partial<StatusDisplayOverride>
): StatusDisplayOverride {
  const merged: StatusDisplayOverride = {
    ...readStatusDisplayOverride(),
    ...patch,
  };
  writeStatusDisplayOverride(merged);
  return readStatusDisplayOverride();
}

export function clearStatusDisplayOverride(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STATUS_DISPLAY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  emitStatusDisplayChanged();
}

/**
 * Precedence: Player local override > Admin CP default > Built-in default.
 */
export function resolveEffectiveStatusDisplaySettings(
  adminDefaults?: StatusDisplayDefaults | null,
  playerOverride?: StatusDisplayOverride | null
): StatusDisplaySettings {
  const admin = sanitizeStatusDisplayDefaults(adminDefaults) ?? {};
  const player = playerOverride ?? {};

  const rawLayout =
    player.badgeLayout ??
    admin.badgeLayout ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.badgeLayout;
  const rawPhoneRows =
    player.phoneRows ??
    admin.phoneRows ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.phoneRows;
  const rawDesktopRows =
    player.desktopRows ??
    admin.desktopRows ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.desktopRows;
  const rawPlayerPhoneRows =
    player.playerPhoneRows ??
    admin.playerPhoneRows ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.playerPhoneRows;
  const rawPlayerDesktopRows =
    player.playerDesktopRows ??
    admin.playerDesktopRows ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.playerDesktopRows;
  const rawChipSize =
    player.statusChipSize ??
    admin.statusChipSize ??
    BUILTIN_STATUS_DISPLAY_DEFAULTS.statusChipSize ??
    DEFAULT_STATUS_CHIP_SIZE;

  return {
    badgeLayout: sanitizeStatusBadgeLayout(
      rawLayout,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.badgeLayout
    ),
    phoneRows: clampStatusAreaRows(
      rawPhoneRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.phoneRows
    ),
    desktopRows: clampStatusAreaRows(
      rawDesktopRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.desktopRows
    ),
    playerPhoneRows: clampPlayerStatusRows(
      rawPlayerPhoneRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.playerPhoneRows
    ),
    playerDesktopRows: clampPlayerStatusRows(
      rawPlayerDesktopRows,
      BUILTIN_STATUS_DISPLAY_DEFAULTS.playerDesktopRows
    ),
    statusChipSize: sanitizeStatusChipSize(rawChipSize, DEFAULT_STATUS_CHIP_SIZE),
  };
}

export function isPhoneWidthViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= PHONE_MAX_WIDTH_PX;
}

export function useIsPhoneWidth(): boolean {
  const [isPhone, setIsPhone] = useState<boolean>(() => isPhoneWidthViewport());

  useEffect(() => {
    const sync = () => setIsPhone(isPhoneWidthViewport());
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  return isPhone;
}

export function useStatusDisplaySettings(
  adminDefaults?: StatusDisplayDefaults | null
): {
  settings: StatusDisplaySettings;
  override: StatusDisplayOverride;
  hasOverride: boolean;
  isPhoneWidth: boolean;
  activeUnitRows: number;
  activePlayerRows: number;
  updateOverride: (patch: Partial<StatusDisplayOverride>) => void;
  resetToDefaults: () => void;
} {
  const [override, setOverride] = useState<StatusDisplayOverride>(() =>
    readStatusDisplayOverride()
  );
  const isPhoneWidth = useIsPhoneWidth();

  useEffect(() => {
    const sync = () => setOverride(readStatusDisplayOverride());
    const unsub = subscribeStatusDisplayPrefs(sync);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === STATUS_DISPLAY_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const settings = resolveEffectiveStatusDisplaySettings(adminDefaults, override);

  return {
    settings,
    override,
    hasOverride: Object.keys(override).length > 0,
    isPhoneWidth,
    activeUnitRows: isPhoneWidth ? settings.phoneRows : settings.desktopRows,
    activePlayerRows: isPhoneWidth
      ? settings.playerPhoneRows
      : settings.playerDesktopRows,
    updateOverride: (patch) => {
      const next = updateStatusDisplayOverride(patch);
      setOverride(next);
    },
    resetToDefaults: () => {
      clearStatusDisplayOverride();
      setOverride({});
    },
  };
}

// ============================================================
// MAP-FORCES-1: Force overlay toggle & first-open legend flag
// ============================================================

export const MAP_FORCES_PREFS_STORAGE_KEY = 'dreamAce.mapForces.v1';

export interface MapForcesPrefs {
  showMapForces: boolean;
  legendSeen: boolean;
}

export const DEFAULT_MAP_FORCES_PREFS: MapForcesPrefs = {
  showMapForces: true,
  legendSeen: false,
};

const mapForcesListeners = new Set<() => void>();

export function readMapForcesPrefs(): MapForcesPrefs {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_MAP_FORCES_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(MAP_FORCES_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MAP_FORCES_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_MAP_FORCES_PREFS };
    }
    return {
      showMapForces:
        typeof parsed.showMapForces === 'boolean'
          ? parsed.showMapForces
          : DEFAULT_MAP_FORCES_PREFS.showMapForces,
      legendSeen:
        typeof parsed.legendSeen === 'boolean'
          ? parsed.legendSeen
          : DEFAULT_MAP_FORCES_PREFS.legendSeen,
    };
  } catch {
    return { ...DEFAULT_MAP_FORCES_PREFS };
  }
}

export function writeMapForcesPrefs(prefs: MapForcesPrefs): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        MAP_FORCES_PREFS_STORAGE_KEY,
        JSON.stringify(prefs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  mapForcesListeners.forEach((fn) => fn());
}

export function updateMapForcesPrefs(
  patch: Partial<MapForcesPrefs>
): MapForcesPrefs {
  const next: MapForcesPrefs = {
    ...readMapForcesPrefs(),
    ...patch,
  };
  writeMapForcesPrefs(next);
  return next;
}

export function useMapForcesPrefs(): {
  prefs: MapForcesPrefs;
  setShowMapForces: (show: boolean) => void;
  toggleShowMapForces: () => void;
  markLegendSeen: () => void;
} {
  const [prefs, setPrefs] = useState<MapForcesPrefs>(() =>
    readMapForcesPrefs()
  );

  useEffect(() => {
    const sync = () => setPrefs(readMapForcesPrefs());
    mapForcesListeners.add(sync);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === MAP_FORCES_PREFS_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      mapForcesListeners.delete(sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return {
    prefs,
    setShowMapForces: (show) => {
      setPrefs(updateMapForcesPrefs({ showMapForces: show }));
    },
    toggleShowMapForces: () => {
      const cur = readMapForcesPrefs();
      setPrefs(updateMapForcesPrefs({ showMapForces: !cur.showMapForces }));
    },
    markLegendSeen: () => {
      const cur = readMapForcesPrefs();
      if (!cur.legendSeen) {
        setPrefs(updateMapForcesPrefs({ legendSeen: true }));
      }
    },
  };
}

