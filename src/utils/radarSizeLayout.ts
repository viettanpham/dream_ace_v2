import type { CombatUnit } from '../types/game';

export type BattleSizeClass = 'small' | 'medium' | 'large';

export const RADAR_SIZE_THRESHOLDS = {
  smallMax: 8,
  mediumMax: 20,
} as const;

export const DESKTOP_RADAR_HEADER_HEIGHT_PX = 20;
export const DESKTOP_RADAR_TOP_MARGIN_PX = 8;
export const DESKTOP_RADAR_TOP_OFFSET_PX =
  DESKTOP_RADAR_HEADER_HEIGHT_PX + DESKTOP_RADAR_TOP_MARGIN_PX; // 28
export const DESKTOP_RADAR_DEFAULT_RADIUS = 41;
export const RADAR_FIT_MIN_RADIUS = 14;
export const RADAR_FIT_N3_MIN_RADIUS = 17;
export const RADAR_FIT_CROWDED_MAX_RADIUS = 22;

export interface DesktopLaneFitResult {
  radius: number;
  subColumns: 1 | 2;
  perColumnCount: number;
  showMiniChips: boolean;
}

/**
 * Classifies battle size from the LARGER side count (alive + dead) so
 * the battle's size class never shifts mid-combat as units fall.
 */
export function getBattleSizeClass(
  units: ReadonlyArray<Pick<CombatUnit, 'side'>>
): BattleSizeClass {
  let allyCount = 0;
  let enemyCount = 0;
  for (const unit of units) {
    if (unit.side === 'ally') allyCount += 1;
    else if (unit.side === 'enemy') enemyCount += 1;
  }
  const maxSide = Math.max(allyCount, enemyCount);
  if (maxSide <= RADAR_SIZE_THRESHOLDS.smallMax) return 'small';
  if (maxSide <= RADAR_SIZE_THRESHOLDS.mediumMax) return 'medium';
  return 'large';
}

export const MEDIUM_DESKTOP_MIN_RADIUS = 17;
export const MEDIUM_DESKTOP_MAX_RADIUS = 30;
export const MEDIUM_PHONE_MIN_RADIUS = 14;
export const MEDIUM_PHONE_MAX_RADIUS = 22;
export const MEDIUM_MIN_HIT_RECT_PX = 28;

export const LARGE_DESKTOP_HEADER_HEIGHT_PX = 32;
export const LARGE_MIN_BLIP_RADIUS = 6;
export const LARGE_MAX_BLIP_RADIUS = 12;
export const DESKTOP_ZOOM_STRIP_WIDTH_PX = 24;

export function shouldShowRadarMiniChips(
  countInLane: number,
  sizeClass: BattleSizeClass = 'small'
): boolean {
  if (sizeClass === 'medium' || sizeClass === 'large') return false;
  return countInLane < 4;
}

/**
 * Mirrors computeUnitRingArcs(...).outerRadius for layout bounds checks.
 */
export function estimateRadarRingOuterRadius(
  markerRadius: number,
  sizeClass: BattleSizeClass = 'small'
): number {
  const safe = Math.max(6, markerRadius);
  if (sizeClass === 'medium' || sizeClass === 'large') {
    return Number(safe.toFixed(2));
  }
  if (safe < 17) {
    const innerShapeRadius = Math.max(8, safe - 3);
    const hpR = innerShapeRadius + 3;
    return Number((hpR + 1.5).toFixed(2));
  }
  return Number((Math.max(10, Math.round(safe * 0.68)) + 12).toFixed(2));
}

export interface LargeLaneGridResult {
  cols: number;
  rows: number;
  slotW: number;
  slotH: number;
  bodyTop: number;
  radius: number;
}

export function computeLargeLaneGrid(
  isLandscape: boolean,
  lane: { x: number; y: number; w: number; h: number },
  countInLane: number
): LargeLaneGridResult {
  const n = Math.max(1, countInLane);
  if (isLandscape) {
    const cols = 2;
    const rows = Math.max(1, Math.ceil(n / 2));
    const bodyTop = lane.y + LARGE_DESKTOP_HEADER_HEIGHT_PX + 2;
    const bodyBottom = lane.y + lane.h - 12;
    const bodyH = Math.max(24, bodyBottom - bodyTop);
    const slotW = lane.w / cols;
    const slotH = bodyH / rows;
    const radius = clampInt(
      Math.floor(Math.min(slotW, slotH) / 2 - 3),
      LARGE_MIN_BLIP_RADIUS,
      LARGE_MAX_BLIP_RADIUS
    );
    return { cols, rows, slotW, slotH, bodyTop, radius };
  }

  const rows = 2;
  const cols = Math.max(1, Math.ceil(n / 2));
  const bodyTop = lane.y + DESKTOP_RADAR_HEADER_HEIGHT_PX;
  const bodyBottom = lane.y + lane.h - 2;
  const bodyH = Math.max(24, bodyBottom - bodyTop);
  const padX = 4;
  const slotW = Math.max(12, lane.w - padX * 2) / cols;
  const slotH = bodyH / rows;
  const radius = clampInt(
    Math.floor(Math.min(slotW, slotH) / 2 - 3),
    LARGE_MIN_BLIP_RADIUS,
    LARGE_MAX_BLIP_RADIUS
  );
  return { cols, rows, slotW, slotH, bodyTop, radius };
}

export function computeLargeSlotPosition(
  isLandscape: boolean,
  lane: { x: number; y: number; w: number; h: number },
  idx: number,
  countInLane: number,
  grid?: LargeLaneGridResult
): { x: number; y: number } {
  const g = grid ?? computeLargeLaneGrid(isLandscape, lane, countInLane);
  if (isLandscape) {
    const colIdx = Math.min(1, Math.floor(idx / g.rows));
    const rowIdx = idx - colIdx * g.rows;
    return {
      x: lane.x + (colIdx + 0.5) * g.slotW,
      y: g.bodyTop + (rowIdx + 0.5) * g.slotH,
    };
  }
  const padX = 4;
  const rowIdx = Math.min(1, Math.floor(idx / g.cols));
  const colIdx = idx - rowIdx * g.cols;
  return {
    x: lane.x + padX + (colIdx + 0.5) * g.slotW,
    y: g.bodyTop + (rowIdx + 0.5) * g.slotH,
  };
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeDesktopLaneFit(
  laneHeight: number,
  countInLane: number,
  sizeClass: BattleSizeClass = 'small',
  laneWidth?: number
): DesktopLaneFitResult {
  const n = Math.max(1, countInLane);
  const usable = Math.max(40, laneHeight - DESKTOP_RADAR_TOP_OFFSET_PX);

  if (sizeClass === 'medium') {
    const singleRaw = Math.floor((usable / n - 10) / 2);
    if (singleRaw >= MEDIUM_DESKTOP_MIN_RADIUS) {
      return {
        radius: clampInt(
          singleRaw,
          MEDIUM_DESKTOP_MIN_RADIUS,
          MEDIUM_DESKTOP_MAX_RADIUS
        ),
        subColumns: 1,
        perColumnCount: n,
        showMiniChips: false,
      };
    }

    const perColumnCount = Math.ceil(n / 2);
    const colRaw = Math.floor((usable / perColumnCount - 10) / 2);
    const maxColRadius =
      laneWidth !== undefined
        ? Math.max(12, Math.floor(laneWidth * 0.25 - 2))
        : 25;
    const clampedRadius =
      colRaw >= MEDIUM_DESKTOP_MIN_RADIUS
        ? clampInt(colRaw, MEDIUM_DESKTOP_MIN_RADIUS, maxColRadius)
        : clampInt(
            Math.floor((usable / perColumnCount - 6) / 2),
            11,
            maxColRadius
          );
    return {
      radius: clampedRadius,
      subColumns: 2,
      perColumnCount,
      showMiniChips: false,
    };
  }

  if (n <= 2) {
    return {
      radius: DESKTOP_RADAR_DEFAULT_RADIUS,
      subColumns: 1,
      perColumnCount: n,
      showMiniChips: true,
    };
  }

  if (n === 3) {
    const raw = Math.floor((usable / 3 - 51) / 2);
    return {
      radius: clampInt(raw, RADAR_FIT_N3_MIN_RADIUS, DESKTOP_RADAR_DEFAULT_RADIUS),
      subColumns: 1,
      perColumnCount: 3,
      showMiniChips: true,
    };
  }

  const singleRaw = Math.floor((usable / n - 16) / 2);
  if (singleRaw >= RADAR_FIT_MIN_RADIUS) {
    return {
      radius: clampInt(
        singleRaw,
        RADAR_FIT_MIN_RADIUS,
        RADAR_FIT_CROWDED_MAX_RADIUS
      ),
      subColumns: 1,
      perColumnCount: n,
      showMiniChips: false,
    };
  }

  const perColumnCount = Math.ceil(n / 2);
  const colRaw = Math.floor((usable / perColumnCount - 16) / 2);
  return {
    radius: clampInt(colRaw, RADAR_FIT_MIN_RADIUS, RADAR_FIT_CROWDED_MAX_RADIUS),
    subColumns: 2,
    perColumnCount,
    showMiniChips: false,
  };
}

export function computePhoneMediumRadius(
  laneWidth: number,
  countInLane: number
): number {
  const n = Math.max(1, countInLane);
  const raw = Math.floor(((laneWidth - 72) / n - 8) / 2);
  return clampInt(raw, MEDIUM_PHONE_MIN_RADIUS, MEDIUM_PHONE_MAX_RADIUS);
}

export function computeDesktopSlotPosition(
  lane: { x: number; y: number; w: number; h: number },
  idx: number,
  countInLane: number,
  fit?: DesktopLaneFitResult,
  sizeClass: BattleSizeClass = 'small'
): { x: number; y: number } {
  if (sizeClass === 'medium') {
    const resolvedFit =
      fit ?? computeDesktopLaneFit(lane.h, countInLane, 'medium', lane.w);
    const perCol = resolvedFit.perColumnCount;
    const colIdx = resolvedFit.subColumns === 2 ? Math.floor(idx / perCol) : 0;
    const rowIdx = idx - colIdx * perCol;
    const colCount =
      resolvedFit.subColumns === 2
        ? colIdx === 0
          ? perCol
          : Math.max(1, countInLane - perCol)
        : countInLane;

    const x =
      resolvedFit.subColumns === 2
        ? lane.x + lane.w * (colIdx === 0 ? 0.25 : 0.75)
        : lane.x + lane.w / 2;

    const ringOuter = estimateRadarRingOuterRadius(resolvedFit.radius, 'medium');
    const minCenter = lane.y + DESKTOP_RADAR_HEADER_HEIGHT_PX + ringOuter + 1;
    const maxCenter = lane.y + lane.h - ringOuter - 16;
    const bodyTop = lane.y + DESKTOP_RADAR_TOP_OFFSET_PX;
    const bodyBottom = lane.y + lane.h - 16;
    const effectiveUsable = Math.max(20, bodyBottom - bodyTop);
    const slotH = effectiveUsable / Math.max(1, colCount);
    const evenY = bodyTop + (rowIdx + 0.5) * slotH;

    if (colCount <= 1) {
      return {
        x,
        y: Math.max(
          minCenter,
          Math.min(maxCenter, bodyTop + effectiveUsable / 2)
        ),
      };
    }

    const firstEvenY = bodyTop + 0.5 * slotH;
    const lastEvenY = bodyTop + (colCount - 0.5) * slotH;
    if (firstEvenY >= minCenter && lastEvenY <= maxCenter) {
      return { x, y: evenY };
    }

    if (maxCenter <= minCenter) {
      return { x, y: (minCenter + maxCenter) / 2 };
    }

    return {
      x,
      y: minCenter + ((rowIdx + 0.5) / colCount) * (maxCenter - minCenter),
    };
  }

  if (countInLane <= 2) {
    const topSafe = lane.y + 90;
    const bottomSafe = lane.y + lane.h - 78;
    const frac = countInLane === 1 ? 0.45 : idx / (countInLane - 1);
    return {
      x: lane.x + lane.w / 2,
      y: topSafe + frac * Math.max(20, bottomSafe - topSafe),
    };
  }

  const resolvedFit = fit ?? computeDesktopLaneFit(lane.h, countInLane);
  const perCol = resolvedFit.perColumnCount;
  const colIdx = resolvedFit.subColumns === 2 ? Math.floor(idx / perCol) : 0;
  const rowIdx = idx - colIdx * perCol;
  const colCount =
    resolvedFit.subColumns === 2
      ? colIdx === 0
        ? perCol
        : Math.max(1, countInLane - perCol)
      : countInLane;

  const x =
    resolvedFit.subColumns === 2
      ? lane.x + lane.w * (colIdx === 0 ? 0.25 : 0.75)
      : lane.x + lane.w / 2;

  const usable = Math.max(40, lane.h - DESKTOP_RADAR_TOP_OFFSET_PX);
  const slotH = usable / perCol;
  const formulaY =
    lane.y +
    DESKTOP_RADAR_TOP_OFFSET_PX +
    rowIdx * slotH +
    resolvedFit.radius +
    2;

  const ringOuter = estimateRadarRingOuterRadius(resolvedFit.radius);
  const belowCenter = ringOuter + (resolvedFit.showMiniChips ? 39 : 16);
  const minCenter = lane.y + DESKTOP_RADAR_HEADER_HEIGHT_PX + ringOuter + 1;
  const maxCenter = lane.y + lane.h - belowCenter;
  const lastFormulaY =
    lane.y +
    DESKTOP_RADAR_TOP_OFFSET_PX +
    (colCount - 1) * slotH +
    resolvedFit.radius +
    2;

  if (lastFormulaY <= maxCenter && formulaY >= minCenter) {
    return { x, y: formulaY };
  }

  if (colCount <= 1 || maxCenter <= minCenter) {
    return {
      x,
      y: Math.max(minCenter, Math.min(maxCenter, formulaY)),
    };
  }

  return {
    x,
    y: minCenter + (rowIdx / (colCount - 1)) * (maxCenter - minCenter),
  };
}

export function computeMediumSlotHitRect(params: {
  isLandscape: boolean;
  lane: { x: number; y: number; w: number; h: number };
  countInLane: number;
  ringOuterRadius: number;
  fit?: DesktopLaneFitResult | null;
}): { width: number; height: number } {
  const count = Math.max(1, params.countInLane);

  if (params.isLandscape) {
    const resolvedFit =
      params.fit ??
      computeDesktopLaneFit(params.lane.h, count, 'medium', params.lane.w);
    const colW =
      resolvedFit.subColumns === 2 ? params.lane.w / 2 : params.lane.w;
    const width = Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(colW - 2));

    const perCol = Math.max(1, resolvedFit.perColumnCount);
    const bodyTop = params.lane.y + DESKTOP_RADAR_TOP_OFFSET_PX;
    const bodyBottom = params.lane.y + params.lane.h - 16;
    const effectiveUsable = Math.max(20, bodyBottom - bodyTop);
    const minCenter =
      params.lane.y +
      DESKTOP_RADAR_HEADER_HEIGHT_PX +
      params.ringOuterRadius +
      1;
    const maxCenter = params.lane.y + params.lane.h - params.ringOuterRadius - 16;
    const evenStep = effectiveUsable / perCol;
    const fitsEven =
      perCol <= 1 ||
      (bodyTop + 0.5 * evenStep >= minCenter &&
        bodyTop + (perCol - 0.5) * evenStep <= maxCenter);
    const stepY =
      perCol <= 1
        ? effectiveUsable
        : fitsEven
        ? evenStep
        : Math.max(0, (maxCenter - minCenter) / perCol);
    const height =
      perCol <= 1
        ? Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(effectiveUsable))
        : stepY >= MEDIUM_MIN_HIT_RECT_PX + 1
        ? Math.floor(stepY - 1)
        : Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(stepY));

    return { width, height };
  }

  const span =
    count <= 10
      ? Math.max(20, params.lane.w - 72)
      : Math.max(20, params.lane.w - 16);
  const stepX = span / count;
  const width =
    count === 1
      ? Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(params.lane.w - 8))
      : stepX >= MEDIUM_MIN_HIT_RECT_PX + 1
      ? Math.floor(stepX - 1)
      : Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(stepX));
  const bodyH = Math.max(24, params.lane.h - DESKTOP_RADAR_HEADER_HEIGHT_PX);
  const height = Math.max(
    MEDIUM_MIN_HIT_RECT_PX,
    Math.min(Math.floor(bodyH), Math.floor(params.ringOuterRadius * 2 + 16))
  );

  return { width, height };
}

export function computePhoneFitRadius(
  baseOrGrownRadius: number,
  laneHeight: number,
  countInLane: number
): number {
  if (countInLane <= 2) {
    return baseOrGrownRadius;
  }

  const showChips = shouldShowRadarMiniChips(countInLane);
  const bodyH = Math.max(24, laneHeight - DESKTOP_RADAR_HEADER_HEIGHT_PX);
  const yRel = DESKTOP_RADAR_HEADER_HEIGHT_PX + bodyH * 0.44;
  const extraBelowRing = showChips ? 39 : 16;
  const maxBottom = laneHeight - 2;

  let r = baseOrGrownRadius;
  while (
    r > RADAR_FIT_MIN_RADIUS &&
    yRel + estimateRadarRingOuterRadius(r) + extraBelowRing > maxBottom
  ) {
    r -= 1;
  }
  return r;
}

export interface ZoomedDesktopLaneFitResult {
  radius: number;
  subColumns: 1 | 2 | 3;
  perColumnCount: number;
  showMiniChips: false;
}

export function computeZoomedDesktopLaneFit(
  laneHeight: number,
  countInLane: number,
  laneWidth: number
): ZoomedDesktopLaneFitResult {
  const n = Math.max(1, countInLane);
  const usable = Math.max(40, laneHeight - (LARGE_DESKTOP_HEADER_HEIGHT_PX + 16));

  const singleRaw = Math.floor((usable / n - 10) / 2);
  if (singleRaw >= MEDIUM_DESKTOP_MIN_RADIUS) {
    return {
      radius: clampInt(
        singleRaw,
        MEDIUM_DESKTOP_MIN_RADIUS,
        MEDIUM_DESKTOP_MAX_RADIUS
      ),
      subColumns: 1,
      perColumnCount: n,
      showMiniChips: false,
    };
  }

  const perCol2 = Math.ceil(n / 2);
  const col2Raw = Math.floor((usable / perCol2 - 10) / 2);
  const maxCol2Radius = Math.min(
    MEDIUM_DESKTOP_MAX_RADIUS,
    Math.max(12, Math.floor(laneWidth * 0.25 - 3))
  );
  if (col2Raw >= MEDIUM_DESKTOP_MIN_RADIUS) {
    return {
      radius: clampInt(col2Raw, MEDIUM_DESKTOP_MIN_RADIUS, maxCol2Radius),
      subColumns: 2,
      perColumnCount: perCol2,
      showMiniChips: false,
    };
  }

  const perCol3 = Math.ceil(n / 3);
  const col3Raw = Math.floor((usable / perCol3 - 8) / 2);
  const maxCol3Radius = Math.min(
    MEDIUM_DESKTOP_MAX_RADIUS,
    Math.max(11, Math.floor(laneWidth / 6 - 3))
  );
  const clampedRadius =
    col3Raw >= MEDIUM_DESKTOP_MIN_RADIUS
      ? clampInt(col3Raw, MEDIUM_DESKTOP_MIN_RADIUS, maxCol3Radius)
      : clampInt(Math.floor((usable / perCol3 - 4) / 2), 11, maxCol3Radius);

  return {
    radius: clampedRadius,
    subColumns: 3,
    perColumnCount: perCol3,
    showMiniChips: false,
  };
}

export function computeZoomedDesktopSlotPosition(
  lane: { x: number; y: number; w: number; h: number },
  idx: number,
  countInLane: number,
  fit?: ZoomedDesktopLaneFitResult
): { x: number; y: number } {
  const resolvedFit =
    fit ?? computeZoomedDesktopLaneFit(lane.h, countInLane, lane.w);
  const perCol = resolvedFit.perColumnCount;
  const colIdx = Math.min(resolvedFit.subColumns - 1, Math.floor(idx / perCol));
  const rowIdx = idx - colIdx * perCol;
  const colCount =
    colIdx < resolvedFit.subColumns - 1
      ? perCol
      : Math.max(1, countInLane - colIdx * perCol);

  const x = lane.x + lane.w * ((colIdx + 0.5) / resolvedFit.subColumns);
  const bodyTop = lane.y + LARGE_DESKTOP_HEADER_HEIGHT_PX + 2;
  const bodyBottom = lane.y + lane.h - 14;
  const effectiveUsable = Math.max(20, bodyBottom - bodyTop);
  const ringOuter = estimateRadarRingOuterRadius(resolvedFit.radius, 'medium');
  const minCenter = lane.y + LARGE_DESKTOP_HEADER_HEIGHT_PX + ringOuter + 1;
  const maxCenter = lane.y + lane.h - ringOuter - 12;

  if (colCount <= 1) {
    return {
      x,
      y: Math.max(minCenter, Math.min(maxCenter, bodyTop + effectiveUsable / 2)),
    };
  }

  const slotH = effectiveUsable / colCount;
  const evenY = bodyTop + (rowIdx + 0.5) * slotH;
  const firstEvenY = bodyTop + 0.5 * slotH;
  const lastEvenY = bodyTop + (colCount - 0.5) * slotH;
  if (firstEvenY >= minCenter && lastEvenY <= maxCenter) {
    return { x, y: evenY };
  }
  if (maxCenter <= minCenter) {
    return { x, y: (minCenter + maxCenter) / 2 };
  }
  return {
    x,
    y: minCenter + ((rowIdx + 0.5) / colCount) * (maxCenter - minCenter),
  };
}

export interface ZoomedPhoneLaneFitResult {
  radius: number;
  subRows: 1 | 2 | 3;
  perRowCount: number;
}

export function computeZoomedPhoneLaneFit(
  laneWidth: number,
  laneHeight: number,
  countInLane: number
): ZoomedPhoneLaneFitResult {
  const n = Math.max(1, countInLane);
  const usableW = Math.max(40, laneWidth - 16);
  const bodyH = Math.max(24, laneHeight - DESKTOP_RADAR_HEADER_HEIGHT_PX - 4);

  const raw1 = Math.floor((usableW / n - 8) / 2);
  const maxH1 = Math.floor((bodyH - 12) / 2);
  if (Math.min(raw1, maxH1) >= MEDIUM_PHONE_MIN_RADIUS) {
    return {
      radius: clampInt(
        Math.min(raw1, maxH1),
        MEDIUM_PHONE_MIN_RADIUS,
        MEDIUM_PHONE_MAX_RADIUS
      ),
      subRows: 1,
      perRowCount: n,
    };
  }

  const perRow2 = Math.ceil(n / 2);
  const raw2 = Math.floor((usableW / perRow2 - 8) / 2);
  const maxH2 = Math.floor((bodyH / 2 - 10) / 2);
  if (n <= 14 && Math.min(raw2, maxH2) >= MEDIUM_PHONE_MIN_RADIUS) {
    return {
      radius: clampInt(
        Math.min(raw2, maxH2),
        MEDIUM_PHONE_MIN_RADIUS,
        MEDIUM_PHONE_MAX_RADIUS
      ),
      subRows: 2,
      perRowCount: perRow2,
    };
  }

  const perRow3 = Math.ceil(n / 3);
  const raw3 = Math.floor((usableW / perRow3 - 6) / 2);
  const maxH3 = Math.floor((bodyH / 3 - 8) / 2);
  const target3 = Math.min(raw3, maxH3);
  return {
    radius: clampInt(
      target3,
      target3 >= MEDIUM_PHONE_MIN_RADIUS ? MEDIUM_PHONE_MIN_RADIUS : 10,
      MEDIUM_PHONE_MAX_RADIUS
    ),
    subRows: 3,
    perRowCount: perRow3,
  };
}

export function computeZoomedPhoneSlotPosition(
  lane: { x: number; y: number; w: number; h: number },
  idx: number,
  countInLane: number,
  fit?: ZoomedPhoneLaneFitResult
): { x: number; y: number } {
  const resolvedFit =
    fit ?? computeZoomedPhoneLaneFit(lane.w, lane.h, countInLane);
  const perRow = Math.max(1, resolvedFit.perRowCount);
  const rowIdx = Math.min(resolvedFit.subRows - 1, Math.floor(idx / perRow));
  const colIdx = idx - rowIdx * perRow;
  const colsInRow =
    rowIdx < resolvedFit.subRows - 1
      ? perRow
      : Math.max(1, countInLane - rowIdx * perRow);

  const usableW = Math.max(20, lane.w - 16);
  const x = lane.x + 8 + ((colIdx + 0.5) / colsInRow) * usableW;

  const bodyTop = lane.y + DESKTOP_RADAR_HEADER_HEIGHT_PX;
  const bodyBottom = lane.y + lane.h - 4;
  const bodyH = Math.max(24, bodyBottom - bodyTop);
  const minCenter = bodyTop + resolvedFit.radius + 1;
  const maxCenter = lane.y + lane.h - resolvedFit.radius - 2;
  const slotH = bodyH / resolvedFit.subRows;
  const evenY = bodyTop + (rowIdx + 0.5) * slotH;
  const y =
    maxCenter >= minCenter
      ? Math.max(minCenter, Math.min(maxCenter, evenY))
      : (minCenter + maxCenter) / 2;

  return { x, y };
}

export function computeZoomedSlotHitRect(params: {
  isLandscape: boolean;
  lane: { x: number; y: number; w: number; h: number };
  countInLane: number;
  ringOuterRadius: number;
  desktopFit?: ZoomedDesktopLaneFitResult | null;
  phoneFit?: ZoomedPhoneLaneFitResult | null;
}): { width: number; height: number } {
  const count = Math.max(1, params.countInLane);
  if (params.isLandscape) {
    const fit =
      params.desktopFit ??
      computeZoomedDesktopLaneFit(params.lane.h, count, params.lane.w);
    const colW = params.lane.w / fit.subColumns;
    const width = Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(colW - 2));
    const perCol = Math.max(1, fit.perColumnCount);
    const bodyH = Math.max(
      24,
      params.lane.h - (LARGE_DESKTOP_HEADER_HEIGHT_PX + 16)
    );
    const stepY = bodyH / perCol;
    const height =
      perCol <= 1
        ? Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(bodyH))
        : stepY >= MEDIUM_MIN_HIT_RECT_PX + 1
        ? Math.floor(stepY - 1)
        : Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(stepY));
    return { width, height };
  }

  const fit =
    params.phoneFit ??
    computeZoomedPhoneLaneFit(params.lane.w, params.lane.h, count);
  const cols = Math.max(1, fit.perRowCount);
  const spanW = Math.max(20, params.lane.w - 16);
  const stepX = spanW / cols;
  const width =
    cols === 1
      ? Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(spanW))
      : stepX >= MEDIUM_MIN_HIT_RECT_PX + 1
      ? Math.floor(stepX - 1)
      : Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(stepX));
  const bodyH = Math.max(
    24,
    params.lane.h - DESKTOP_RADAR_HEADER_HEIGHT_PX - 4
  );
  const stepY = bodyH / fit.subRows;
  const height =
    fit.subRows <= 1
      ? Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(bodyH))
      : stepY >= MEDIUM_MIN_HIT_RECT_PX + 1
      ? Math.floor(stepY - 1)
      : Math.max(MEDIUM_MIN_HIT_RECT_PX, Math.floor(stepY));
  return { width, height };
}
