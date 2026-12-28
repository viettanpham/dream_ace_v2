import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { HelpCircle, Radio, X } from 'lucide-react';
import { getCatalogRow } from '../data/iconCatalog';
import {
  getCatalogRowForActiveStatus,
  getCatalogRowForStatus,
  getStatusVisualKind,
  sortStatusEffects,
} from '../data/statusIconMap';
import { getTeamColorRole, hasStatus } from '../engine/combat';
import { getRowModifier } from '../engine/formation';
import { displayUnitName } from '../engine/statusEngine';
import {
  formatVoiceLine,
  resolveVoiceEnemyNation,
} from '../engine/voice';
import {
  formatStatusEffectDetail,
  getClassName,
  translate,
  useI18n,
} from '../i18n';
import { isVoiceLogEntry } from '../utils/combatLogFormat';
import { useGameStore } from '../store/useGameStore';
import type {
  ActiveStatusEffect,
  BattleSpeed,
  BattleState,
  CombatRow,
  CombatUnit,
  FloatingPopup,
  FormationConfig,
  IconCatalogModRow,
  Language,
  MechClassId,
  StatusBadgeLayout,
  TeamColorRole,
} from '../types/game';
import {
  computeDefeatFadeDurationMs,
  computeLiquidFillMetrics,
  computeRowExposure,
  computeSpeechBubbleAnchor,
  computeUnitRingArcs,
  evaluateRadarTargetValidity,
  formatShortUnitName,
  formatSpeechBubbleText,
  getRadarHitAreaSize,
  isCompactPopupTone,
  layoutUnitStatusIcons,
  RADAR_STATUS_MAX_VISIBLE,
  readRadarLegendOpen,
  shouldSkipRadarFloatingLabels,
  SP_COLOR_TOKENS,
  SPEECH_BUBBLE_DURATION_MS,
  SPEECH_BUBBLE_MAX_CHARS,
  useBattleLayoutMode,
  usePrefersReducedMotion,
  writeRadarLegendOpen,
  type BattleLayoutMode,
  type RowExposureState,
  type TargetInvalidReason,
  type TargetValidityResult,
} from '../utils/battleDisplay';
import {
  computeDesktopLaneFit,
  computeDesktopSlotPosition,
  computeLargeLaneGrid,
  computeLargeSlotPosition,
  computeMediumSlotHitRect,
  computePhoneFitRadius,
  computePhoneMediumRadius,
  DESKTOP_ZOOM_STRIP_WIDTH_PX,
  getBattleSizeClass,
  LARGE_DESKTOP_HEADER_HEIGHT_PX,
  shouldShowRadarMiniChips,
  type BattleSizeClass,
} from '../utils/radarSizeLayout';
import {
  getCardPopupSymbol,
  isSpPopupText,
  parseCardPopupDisplay,
} from '../utils/cardPopupQueue';
import {
  advanceRadarFloatingLabel,
  createRadarFloatingLabelQueue,
  enqueueRadarFloatingLabel,
  formatCompactFloatingNumberText,
  LARGE_RADAR_MAX_FLOATING_LABELS,
  pruneDeadRadarFloatingLabels,
  RADAR_FLOATING_LABEL_DURATION_MS,
  RADAR_FLOATING_LABEL_MAX_QUEUED,
  resolveEffectiveVfxConfig,
  resolveReducedMotion,
  useFxSettings,
  type BattleEffectsMode,
  type RadarFloatingLabelQueueState,
  type ReducedMotionSetting,
} from '../utils/battleVfx';
import { useStatusDisplaySettings } from '../utils/statusDisplayPrefs';
import {
  computeRadarPopupScales,
  resolveRadarPopupConfig,
} from '../utils/radarPopup';
import {
  buildGuardianChips,
  getGuardianClassLabel,
  getGuardianClassSymbol,
  getGuardianModeAccentColor,
  getGuardianOverlordModeName,
} from '../utils/guardianDisplay';
import {
  getBattleUnitRankMeta,
  resolveBattleUnitRank,
} from '../utils/battleUnitRank';
import {
  BattleUnitFrame,
  countUnitBuffDebuff,
} from './BattleUnitFrame';
import {
  BattleVfxOverlay,
  type ManualAimLineSpec,
  type RowSlideEffect,
} from './BattleVfxOverlay';
import { BottomSheet } from './BottomSheet';
import { CatalogIcon } from './CatalogIcon';
import { RadarBlip } from './RadarBlip';
import { StatusChip } from './StatusChip';

interface BattleRadarViewProps {
  battle: BattleState;
  activeUnitId: string | null;
  validBasicTargetIds: Set<string>;
  canPlayerManualAct: boolean;
  hasSingleAllySkill: boolean;
  autoBattleEnabled: boolean;
  skipAnimations: boolean;
  speechBubblesEnabled?: boolean;
  battleSpeed?: BattleSpeed;
  effectsMode?: BattleEffectsMode;
  reducedMotionMode?: ReducedMotionSetting;
  effectsDebugEnabled?: boolean;
  showStatusLabels?: boolean;
  playerWeaponId?: string | null;
  layoutMode?: BattleLayoutMode;
  selectedUnitId?: string | null;
  onSelectEnemy: (unitId: string) => void;
  onSelectAlly: (unitId: string) => void;
  onInspectUnit: (unit: CombatUnit) => void;
  onInvalidTargetLog?: (reason: TargetInvalidReason | null, unit: CombatUnit) => void;
}

export interface TokenPos {
  x: number;
  y: number;
}

export interface RowLaneRect {
  side: 'ally' | 'enemy';
  row: CombatRow;
  x: number;
  y: number;
  w: number;
  h: number;
  labelX: number;
  labelY: number;
  labelAnchor: 'start' | 'middle' | 'end';
  badgeX: number;
  badgeY: number;
  badgeAnchor: 'start' | 'middle' | 'end';
  isEmptyCollapsed?: boolean;
  isZoomed?: boolean;
  isZoomStrip?: boolean;
}

export interface RadarZoomedLaneKey {
  side: 'ally' | 'enemy';
  row: CombatRow;
}

type BubbleSlotSide = 'ally' | 'enemy';

interface QueuedSpeechBubble {
  id: string;
  slot: BubbleSlotSide;
  unitId?: string;
  actorName: string;
  actorIsPlayer?: boolean;
  rawText: string;
  enqueuedAt: number;
  isVoiceLog?: boolean;
}

interface SingleBubbleSlotState {
  active: QueuedSpeechBubble | null;
  queue: QueuedSpeechBubble[];
}

type DualBubbleSlotState = Record<BubbleSlotSide, SingleBubbleSlotState>;

const SPEECH_BUBBLE_STALE_MS = 3000;
const HIGH_SPEED_BUBBLE_THRESHOLD: BattleSpeed = 5;
const MAX_BUBBLE_QUEUE_PER_SLOT = 20;

function enqueueSpeechBubbles(
  prev: DualBubbleSlotState,
  newItems: QueuedSpeechBubble[]
): DualBubbleSlotState {
  const next: DualBubbleSlotState = {
    ally: { active: prev.ally.active, queue: [...prev.ally.queue] },
    enemy: { active: prev.enemy.active, queue: [...prev.enemy.queue] },
  };
  for (const item of newItems) {
    const slotState = next[item.slot];
    if (!slotState.active) {
      slotState.active = item;
    } else {
      if (slotState.queue.length >= MAX_BUBBLE_QUEUE_PER_SLOT) {
        slotState.queue.shift();
      }
      slotState.queue.push(item);
    }
  }
  return next;
}

function advanceBubbleSlot(
  prev: DualBubbleSlotState,
  slot: BubbleSlotSide,
  expectedActiveId: string,
  battleSpeed: BattleSpeed
): DualBubbleSlotState {
  const cur = prev[slot];
  if (!cur.active || cur.active.id !== expectedActiveId) {
    return prev;
  }
  const now = Date.now();
  const isHighSpeed = battleSpeed >= HIGH_SPEED_BUBBLE_THRESHOLD;
  const remaining = isHighSpeed
    ? cur.queue.filter((item) => now - item.enqueuedAt <= SPEECH_BUBBLE_STALE_MS)
    : cur.queue;
  const [nextActive = null, ...nextQueue] = remaining;
  return {
    ...prev,
    [slot]: {
      active: nextActive,
      queue: nextQueue,
    },
  };
}

export type MarkerShapeKind =
  | 'player-hex'
  | 'ally-circle'
  | 'enemy-diamond'
  | 'boss-fortress'
  | 'guardian'
  | 'mothership';

const STAR_DOTS = [
  { x: 12, y: 16, r: 1.1, delay: '0s' },
  { x: 28, y: 72, r: 1.3, delay: '1.2s' },
  { x: 46, y: 22, r: 0.9, delay: '2.4s' },
  { x: 64, y: 84, r: 1.2, delay: '0.7s' },
  { x: 82, y: 28, r: 1.4, delay: '1.9s' },
  { x: 91, y: 64, r: 1.0, delay: '3.1s' },
  { x: 18, y: 48, r: 1.0, delay: '2.8s' },
  { x: 74, y: 51, r: 1.2, delay: '0.4s' },
];

function getTeamHex(role: TeamColorRole): string {
  switch (role) {
    case 'me':
      return '#22c55e';
    case 'ally':
      return '#38bdf8';
    case 'boss':
      return '#f97316';
    case 'enemy':
    default:
      return '#ef4444';
  }
}

export function getMarkerShape(unit: CombatUnit): MarkerShapeKind {
  if (unit.isMothership) return 'mothership';
  if (unit.isGuardian) return 'guardian';
  if (unit.side === 'ally') {
    return unit.isPlayer ? 'player-hex' : 'ally-circle';
  }
  return unit.isBoss || unit.isStructure ? 'boss-fortress' : 'enemy-diamond';
}

function getPopupColorClass(
  tone: FloatingPopup['tone'],
  text: string = ''
): string {
  if (isSpPopupText(text) && (tone === 'buff' || tone === 'heal')) {
    return SP_COLOR_TOKENS.textClass;
  }
  switch (tone) {
    case 'crit':
      return 'text-amber-300';
    case 'damage':
      return 'text-red-400';
    case 'shield':
      return 'text-sky-300';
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

export function getPolygonPoints(sides: number, radius: number, offsetDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const rad = ((offsetDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push(
      `${(Math.cos(rad) * radius).toFixed(2)},${(Math.sin(rad) * radius).toFixed(2)}`
    );
  }
  return pts.join(' ');
}

export function getDiamondPoints(radius: number): string {
  const r = radius * 1.1;
  return `0,${(-r).toFixed(2)} ${r.toFixed(2)},0 0,${r.toFixed(2)} ${(-r).toFixed(2)},0`;
}

export function getFortressPoints(radius: number): string {
  const half = radius * 0.96;
  const cham = radius * 0.34;
  return `${(-half + cham).toFixed(2)},${(-half).toFixed(2)} ${(half - cham).toFixed(2)},${(-half).toFixed(2)} ${half.toFixed(2)},${(-half + cham).toFixed(2)} ${half.toFixed(2)},${(half - cham).toFixed(2)} ${(half - cham).toFixed(2)},${half.toFixed(2)} ${(-half + cham).toFixed(2)},${half.toFixed(2)} ${(-half).toFixed(2)},${(half - cham).toFixed(2)} ${(-half).toFixed(2)},${(-half + cham).toFixed(2)}`;
}

const ClassCenterIcon = memo(function ClassCenterIcon({
  classId,
  isStructure,
  isBoss,
  color,
  facingAngle,
  scale = 1,
}: {
  classId: MechClassId;
  isStructure?: boolean;
  isBoss?: boolean;
  color: string;
  facingAngle: number;
  scale?: number;
}) {
  const tx = `scale(${scale.toFixed(2)}) rotate(${facingAngle})`;
  if (isStructure || isBoss) {
    return (
      <g transform={tx}>
        <rect
          x="-5.5"
          y="-5.5"
          width="11"
          height="11"
          rx="1.5"
          fill={color}
          fillOpacity="0.28"
          stroke={color}
          strokeWidth="1.5"
        />
        <line
          x1="0"
          y1="-2"
          x2="0"
          y2="-9.5"
          stroke="#f8fafc"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="0" cy="0" r="2.4" fill="#f8fafc" />
      </g>
    );
  }

  switch (classId) {
    case 'interceptor':
      return (
        <g transform={tx}>
          <polygon
            points="0,-9 6.6,6.6 0,3.4 -6.6,6.6"
            fill={color}
            fillOpacity="0.3"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon points="0,-6 2,2 0,0.9 -2,2" fill="#f8fafc" />
        </g>
      );
    case 'siege':
      return (
        <g transform={tx}>
          <polygon
            points="-2,-9.5 2,-9.5 3,-2.3 7,-1 7,6.5 -7,6.5 -7,-1 -3,-2.3"
            fill={color}
            fillOpacity="0.32"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="-1.2" y="-8.8" width="2.4" height="7.8" fill="#f8fafc" />
        </g>
      );
    case 'support':
      return (
        <g transform={tx}>
          <circle
            cx="0"
            cy="0"
            r="6.5"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth="1.4"
          />
          <rect x="-8.6" y="-2.5" width="2" height="5" rx="0.9" fill={color} />
          <rect x="6.6" y="-2.5" width="2" height="5" rx="0.9" fill={color} />
          <path
            d="M 0 -3.5 V 3.5 M -3.5 0 H 3.5"
            stroke="#f8fafc"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      );
    case 'striker':
    default:
      return (
        <g transform={tx}>
          <polygon
            points="0,-8.5 3,-1.8 8.8,3 8.2,6.5 2,4.2 0,7.2 -2,4.2 -8.2,6.5 -8.8,3 -3,-1.8"
            fill={color}
            fillOpacity="0.3"
            stroke={color}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-1.2" r="1.8" fill="#f8fafc" />
        </g>
      );
  }
});

export const DESKTOP_RADAR_RING_DIAMETER_PX = 80;
export const DESKTOP_RADAR_TOKEN_RADIUS = 41; // computeUnitRingArcs(unit, 41).outerRadius === 40 (80px diameter)
export const PHONE_EMPTY_LANE_HEIGHT_PX = 20;

function formatSignedRowPct(val: number): string {
  const pct = Math.round(val * 100);
  return pct > 0 ? `+${pct}` : `${pct}`;
}

export function getRadarLaneBuffParts(
  lang: Language,
  formationConfig: FormationConfig | undefined,
  row: CombatRow
): string[] {
  const mod = getRowModifier(formationConfig, row);
  const parts: string[] = [];
  if (Math.abs(mod.defensePct) >= 0.005) {
    parts.push(
      translate(lang, 'formation.effectDef', {
        val: formatSignedRowPct(mod.defensePct),
      })
    );
  }
  if (Math.abs(mod.damagePct) >= 0.005) {
    parts.push(
      translate(lang, 'formation.effectDmg', {
        val: formatSignedRowPct(mod.damagePct),
      })
    );
  }
  if (Math.abs(mod.rangedDamagePct) >= 0.005) {
    parts.push(
      translate(lang, 'formation.effectRangedDmg', {
        val: formatSignedRowPct(mod.rangedDamagePct),
      })
    );
  }
  return parts;
}

export function formatRadarLaneBuffText(
  lang: Language,
  formationConfig: FormationConfig | undefined,
  row: CombatRow
): string {
  return getRadarLaneBuffParts(lang, formationConfig, row).join(' · ');
}

export function formatRadarLaneHeaderText(
  rowLabel: string,
  buffParts: string[],
  laneWidth: number,
  isPhoneCollapsed: boolean
): string {
  if (isPhoneCollapsed || buffParts.length === 0) {
    return rowLabel;
  }
  const fullHeader = `${rowLabel} · ${buffParts.join(' · ')}`;
  const usableWidthPx = Math.max(24, laneWidth - 16);
  const maxChars = Math.floor(usableWidthPx / 6);
  if (fullHeader.length <= maxChars || buffParts.length <= 1) {
    return fullHeader;
  }
  return `${rowLabel} · ${buffParts[0]} +${buffParts.length - 1}`;
}

export function computeLaneTokenRadius(
  isLandscape: boolean,
  lane: RowLaneRect | undefined,
  countInLane: number,
  squadSize: number,
  sizeClass: BattleSizeClass = 'small'
): number {
  if (sizeClass === 'large') {
    const fallbackLane = isLandscape
      ? { x: 10, y: 46, w: 110.67, h: 366 }
      : { x: 8, y: 44, w: 364, h: 70.33 };
    return computeLargeLaneGrid(isLandscape, lane ?? fallbackLane, countInLane)
      .radius;
  }

  if (sizeClass === 'medium') {
    if (isLandscape) {
      if (!lane) {
        return computeDesktopLaneFit(366, countInLane, 'medium').radius;
      }
      return computeDesktopLaneFit(lane.h, countInLane, 'medium', lane.w).radius;
    }
    return computePhoneMediumRadius(lane?.w ?? 364, countInLane);
  }

  if (isLandscape) {
    if (!lane) {
      return countInLane <= 2
        ? DESKTOP_RADAR_TOKEN_RADIUS
        : computeDesktopLaneFit(366, countInLane).radius;
    }
    return computeDesktopLaneFit(lane.h, countInLane).radius;
  }
  const safeCount = Math.max(1, countInLane);
  const baseRadius =
    safeCount <= 2 && squadSize <= 4 ? 22 : safeCount <= 3 ? 18 : 16;

  if (!lane) {
    return baseRadius;
  }

  let phoneRadius = baseRadius;
  if (lane.h >= 115) {
    // Phone: grow ring only when collapsed empty lanes give the occupied lane room
    const bodyH = Math.max(20, lane.h - PHONE_EMPTY_LANE_HEIGHT_PX);
    const maxByHeight = Math.floor((bodyH - 58) / 2);
    const slotW = (lane.w - 16) / safeCount;
    const maxByWidth = Math.floor((slotW - 16) / 2);
    phoneRadius = Math.max(
      baseRadius,
      Math.min(DESKTOP_RADAR_TOKEN_RADIUS, maxByHeight, maxByWidth)
    );
  }

  return computePhoneFitRadius(phoneRadius, lane.h, countInLane);
}

/**
 * Builds 3 row lanes (front/middle/back) per side.
 * - Landscape (desktop/tablet): strictly fixed equal columns independent of alive/dead state,
 *   starting below the top-right legend button (padTop = 46).
 * - Portrait phone: collapses empty lanes (0 alive units on that row/side) to a 20px line
 *   and distributes remaining height proportionally among occupied lanes.
 */
export function buildRowLanes(
  isLandscape: boolean,
  vw: number,
  vh: number,
  units?: CombatUnit[],
  zoomedLane: RadarZoomedLaneKey | null = null
): RowLaneRect[] {
  const distribute = (
    totalSpan: number,
    gap: number,
    weights: number[]
  ): number[] => {
    const usable = Math.max(60, totalSpan - gap * (weights.length - 1));
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    return weights.map((w) => (usable * w) / sum);
  };

  if (isLandscape) {
    const padX = 10;
    const padTop = 46;
    const padBottom = 8;
    const centerGap = 16;
    const laneGap = 5;
    const halfW = (vw - padX * 2 - centerGap) / 2;
    const y = padTop;
    const h = vh - padTop - padBottom;

    const allyRows: CombatRow[] = ['back', 'middle', 'front'];
    const enemyRows: CombatRow[] = ['front', 'middle', 'back'];

    const computeDesktopWidths = (
      side: 'ally' | 'enemy',
      rows: CombatRow[]
    ): number[] => {
      if (zoomedLane && zoomedLane.side === side) {
        const usable = Math.max(60, halfW - laneGap * (rows.length - 1));
        const stripTotal = (rows.length - 1) * DESKTOP_ZOOM_STRIP_WIDTH_PX;
        const zoomedW = Math.max(60, usable - stripTotal);
        return rows.map((row) =>
          row === zoomedLane.row ? zoomedW : DESKTOP_ZOOM_STRIP_WIDTH_PX
        );
      }
      return distribute(halfW, laneGap, [1, 1, 1]);
    };

    const allyWidths = computeDesktopWidths('ally', allyRows);
    const enemyWidths = computeDesktopWidths('enemy', enemyRows);

    const lanes: RowLaneRect[] = [];
    let curX = padX;
    allyRows.forEach((row, i) => {
      const colW = allyWidths[i];
      const isZoomSide = Boolean(zoomedLane && zoomedLane.side === 'ally');
      const isZoomed = Boolean(isZoomSide && zoomedLane?.row === row);
      const isZoomStrip = Boolean(isZoomSide && !isZoomed);
      lanes.push({
        side: 'ally',
        row,
        x: curX,
        y,
        w: colW,
        h,
        labelX: curX + colW / 2,
        labelY: y + 14,
        labelAnchor: 'middle',
        badgeX: curX + colW / 2,
        badgeY: y + 14,
        badgeAnchor: 'middle',
        isEmptyCollapsed: false,
        isZoomed,
        isZoomStrip,
      });
      curX += colW + laneGap;
    });

    curX = padX + halfW + centerGap;
    enemyRows.forEach((row, i) => {
      const colW = enemyWidths[i];
      const isZoomSide = Boolean(zoomedLane && zoomedLane.side === 'enemy');
      const isZoomed = Boolean(isZoomSide && zoomedLane?.row === row);
      const isZoomStrip = Boolean(isZoomSide && !isZoomed);
      lanes.push({
        side: 'enemy',
        row,
        x: curX,
        y,
        w: colW,
        h,
        labelX: curX + colW / 2,
        labelY: y + 14,
        labelAnchor: 'middle',
        badgeX: curX + colW / 2,
        badgeY: y + 14,
        badgeAnchor: 'middle',
        isEmptyCollapsed: false,
        isZoomed,
        isZoomStrip,
      });
      curX += colW + laneGap;
    });

    return lanes;
  }

  // Portrait phone 6 horizontal bands: Enemy Back -> Middle -> Front || Ally Front -> Middle -> Back
  const padX = 8;
  const padTop = 44;
  const padBottom = 8;
  const centerGap = 10;
  const laneGap = 4;
  const halfH = (vh - padTop - padBottom - centerGap) / 2;
  const w = vw - padX * 2;

  const enemyRows: CombatRow[] = ['back', 'middle', 'front'];
  const allyRows: CombatRow[] = ['front', 'middle', 'back'];

  const computePhoneHeights = (
    side: 'ally' | 'enemy',
    rows: CombatRow[]
  ): {
    heights: number[];
    collapsed: boolean[];
    zoomed: boolean[];
    zoomStrip: boolean[];
  } => {
    if (zoomedLane && zoomedLane.side === side) {
      const totalGaps = laneGap * (rows.length - 1);
      const usable = Math.max(60, halfH - totalGaps);
      const collapsedTotal = (rows.length - 1) * PHONE_EMPTY_LANE_HEIGHT_PX;
      const zoomedH = Math.max(40, usable - collapsedTotal);
      return {
        heights: rows.map((row) =>
          row === zoomedLane.row ? zoomedH : PHONE_EMPTY_LANE_HEIGHT_PX
        ),
        collapsed: rows.map((row) => row !== zoomedLane.row),
        zoomed: rows.map((row) => row === zoomedLane.row),
        zoomStrip: rows.map((row) => row !== zoomedLane.row),
      };
    }

    if (!units) {
      return {
        heights: distribute(halfH, laneGap, [1, 1, 1]),
        collapsed: rows.map(() => false),
        zoomed: rows.map(() => false),
        zoomStrip: rows.map(() => false),
      };
    }
    const isLarge = getBattleSizeClass(units) === 'large';
    const hasAliveByRow = rows.map((row) =>
      units.some(
        (u) => u.side === side && u.row === row && (isLarge || u.alive)
      )
    );
    const emptyCount = hasAliveByRow.filter((v) => !v).length;
    const occupiedCount = rows.length - emptyCount;
    const totalGaps = laneGap * (rows.length - 1);
    const usable = Math.max(60, halfH - totalGaps);

    if (occupiedCount === 0) {
      return {
        heights: rows.map(() => PHONE_EMPTY_LANE_HEIGHT_PX),
        collapsed: rows.map(() => true),
        zoomed: rows.map(() => false),
        zoomStrip: rows.map(() => false),
      };
    }

    const collapsedTotal = emptyCount * PHONE_EMPTY_LANE_HEIGHT_PX;
    const perOccupied = Math.max(
      40,
      (usable - collapsedTotal) / occupiedCount
    );
    return {
      heights: hasAliveByRow.map((hasAlive) =>
        hasAlive ? perOccupied : PHONE_EMPTY_LANE_HEIGHT_PX
      ),
      collapsed: hasAliveByRow.map((hasAlive) => !hasAlive),
      zoomed: rows.map(() => false),
      zoomStrip: rows.map(() => false),
    };
  };

  const enemyLayout = computePhoneHeights('enemy', enemyRows);
  const allyLayout = computePhoneHeights('ally', allyRows);

  const lanes: RowLaneRect[] = [];
  let curY = padTop;
  enemyRows.forEach((row, i) => {
    const rowH = enemyLayout.heights[i];
    lanes.push({
      side: 'enemy',
      row,
      x: padX,
      y: curY,
      w,
      h: rowH,
      labelX: padX + 7,
      labelY: curY + 13,
      labelAnchor: 'start',
      badgeX: padX + w - 7,
      badgeY: curY + 13,
      badgeAnchor: 'end',
      isEmptyCollapsed: enemyLayout.collapsed[i],
      isZoomed: enemyLayout.zoomed[i],
      isZoomStrip: enemyLayout.zoomStrip[i],
    });
    curY += rowH + laneGap;
  });

  curY = padTop + halfH + centerGap;
  allyRows.forEach((row, i) => {
    const rowH = allyLayout.heights[i];
    lanes.push({
      side: 'ally',
      row,
      x: padX,
      y: curY,
      w,
      h: rowH,
      labelX: padX + 7,
      labelY: curY + 13,
      labelAnchor: 'start',
      badgeX: padX + w - 7,
      badgeY: curY + 13,
      badgeAnchor: 'end',
      isEmptyCollapsed: allyLayout.collapsed[i],
      isZoomed: allyLayout.zoomed[i],
      isZoomStrip: allyLayout.zoomStrip[i],
    });
    curY += rowH + laneGap;
  });

  return lanes;
}

export function computeUnitPositions(
  units: CombatUnit[],
  lanes: RowLaneRect[],
  isLandscape: boolean,
  sizeClass: BattleSizeClass = 'small'
): Map<string, TokenPos> {
  const map = new Map<string, TokenPos>();

  for (const lane of lanes) {
    if (lane.isZoomStrip) {
      continue;
    }

    if (sizeClass === 'large' && lane.isZoomed) {
      // Zoomed lane renders BattleUnitFrame inside its body foreignObject (no SVG token slots)
      continue;
    }

    if (sizeClass === 'large') {
      // Large class keeps dead ships in their fixed slot (grey X) so nothing jumps
      const rowUnits = units
        .filter((u) => u.side === lane.side && u.row === lane.row)
        .sort(
          (a, b) =>
            (a.formationCol ?? 0) - (b.formationCol ?? 0) ||
            a.id.localeCompare(b.id)
        );
      const count = rowUnits.length;
      if (count === 0) continue;
      const grid = computeLargeLaneGrid(isLandscape, lane, count);
      rowUnits.forEach((unit, idx) => {
        map.set(
          unit.id,
          computeLargeSlotPosition(isLandscape, lane, idx, count, grid)
        );
      });
      continue;
    }

    // Only position alive units; dead units have no ghost markers and do not reserve space
    const rowUnits = units
      .filter((u) => u.alive && u.side === lane.side && u.row === lane.row)
      .sort(
        (a, b) =>
          (a.formationCol ?? 0) - (b.formationCol ?? 0) ||
          a.id.localeCompare(b.id)
      );

    const count = rowUnits.length;
    if (count === 0) continue;

    const desktopFit = isLandscape
      ? computeDesktopLaneFit(lane.h, count, sizeClass, lane.w)
      : undefined;

    rowUnits.forEach((unit, idx) => {
      if (isLandscape) {
        map.set(
          unit.id,
          computeDesktopSlotPosition(lane, idx, count, desktopFit, sizeClass)
        );
      } else if (sizeClass === 'medium') {
        const frac = (idx + 0.5) / count;
        const r = computePhoneMediumRadius(lane.w, count);
        const useWideSpan = count > 10;
        const leftSafe = useWideSpan ? lane.x + r + 2 : lane.x + 36;
        const rightSafe = useWideSpan
          ? lane.x + lane.w - r - 2
          : lane.x + lane.w - 36;
        const bodyTop = lane.y + PHONE_EMPTY_LANE_HEIGHT_PX;
        const bodyH = Math.max(24, lane.h - PHONE_EMPTY_LANE_HEIGHT_PX);
        const x = leftSafe + frac * Math.max(20, rightSafe - leftSafe);
        const minY = bodyTop + r + 1;
        const maxY = lane.y + lane.h - r - 1;
        const preferredY = bodyTop + bodyH * 0.44;
        const y =
          maxY >= minY
            ? Math.max(minY, Math.min(maxY, preferredY))
            : (minY + maxY) / 2;
        map.set(unit.id, { x, y });
      } else {
        const frac = (idx + 0.5) / count;
        const leftSafe = lane.x + 36;
        const rightSafe = lane.x + lane.w - 36;
        const bodyTop = lane.y + PHONE_EMPTY_LANE_HEIGHT_PX;
        const bodyH = Math.max(24, lane.h - PHONE_EMPTY_LANE_HEIGHT_PX);
        const x = leftSafe + frac * Math.max(20, rightSafe - leftSafe);
        const y = bodyTop + bodyH * 0.44;
        map.set(unit.id, { x, y });
      }
    });
  }

  return map;
}

interface RadarUnitMarkerProps {
  unit: CombatUnit;
  lang: Language;
  badgeLayout: StatusBadgeLayout;
  iconMods?: readonly IconCatalogModRow[];
  sizeClass?: BattleSizeClass;
  x: number;
  y: number;
  tokenRadius: number;
  hitSize: number;
  hitWidth?: number;
  hitHeight?: number;
  barW: number;
  showMiniChips?: boolean;
  showNamePlate?: boolean;
  laneBottom?: number;
  facingAngle: number;
  isActive: boolean;
  isTargeted: boolean;
  isSelected: boolean;
  isBlockedByRow: boolean;
  autoBattleEnabled: boolean;
  animationsSkipped: boolean;
  hoverTooltip: string;
  autoBadgeText: string;
  guardianLabel?: string;
  guardianModeLabel?: string | null;
  guardianModeAccent?: string | null;
  formatStatusTooltip: (st: ActiveStatusEffect, unit?: CombatUnit) => string;
  onMarkerRef: (unitId: string, el: SVGGElement | null) => void;
  onHoverUnit: (unitId: string | null) => void;
  onTap: (unitId: string) => void;
  onLongPressStart: (unitId: string) => void;
  onLongPressCancel: () => void;
}

const RadarUnitMarker = memo(function RadarUnitMarker({
  unit,
  lang,
  badgeLayout,
  iconMods,
  sizeClass = 'small',
  x,
  y,
  tokenRadius,
  hitSize,
  hitWidth,
  hitHeight,
  barW,
  showMiniChips = true,
  showNamePlate = true,
  laneBottom,
  facingAngle,
  isActive,
  isTargeted,
  isSelected,
  isBlockedByRow,
  autoBattleEnabled,
  animationsSkipped,
  hoverTooltip,
  autoBadgeText,
  guardianLabel = 'Thủ hộ',
  guardianModeLabel = null,
  guardianModeAccent = null,
  formatStatusTooltip,
  onMarkerRef,
  onHoverUnit,
  onTap,
  onLongPressStart,
  onLongPressCancel,
}: RadarUnitMarkerProps) {
  if (!unit.alive) return null;

  const isMedium = sizeClass === 'medium';
  const isEnemy = unit.side === 'enemy';
  const role = getTeamColorRole(unit);
  const teamHex = getTeamHex(role);
  const shape = getMarkerShape(unit);
  const isStealthed = hasStatus(unit, 'stealth');

  const shortName = formatShortUnitName(unit.name, barW <= 48 ? 7 : 10);

  const visualRadius = tokenRadius;
  const ringResult = computeUnitRingArcs(
    unit,
    visualRadius,
    isMedium ? { compactSplitOnly: true } : undefined
  );
  const useLiquidMarker =
    isMedium && shape !== 'guardian' && shape !== 'mothership';
  const shapeRadius = useLiquidMarker
    ? Math.max(6, Number((visualRadius - 1.5).toFixed(1)))
    : isMedium
      ? Math.max(6, Number((visualRadius - 3).toFixed(1)))
      : ringResult.innerShapeRadius;
  const liquid = useLiquidMarker
    ? computeLiquidFillMetrics(
        unit.hp,
        unit.derived.maxHp,
        unit.shield,
        unit.derived.maxShield,
        shapeRadius
      )
    : null;
  const safeMedClipId = `radar-med-clip-${unit.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const markerScale = isMedium && isActive && unit.alive ? 1.2 : 1;
  const actorBracketOuter = Number((shapeRadius + 2.6).toFixed(1));
  const actorBracketArm = Math.max(3, Number((shapeRadius * 0.42).toFixed(1)));
  const ringOuterRadius = isMedium ? visualRadius : ringResult.outerRadius;
  const ringDiameter = Math.round(ringOuterRadius * 2);
  const cornerBadgeOffset = Number((ringOuterRadius * 0.72).toFixed(1));

  const sortedStatuses = sortStatusEffects(unit.statuses, iconMods);
  const statusLayout = layoutUnitStatusIcons(
    sortedStatuses,
    RADAR_STATUS_MAX_VISIBLE
  );
  let hasBuff = false;
  let hasDebuff = false;
  if (isMedium && unit.statuses.length > 0) {
    for (const st of unit.statuses) {
      const row = getCatalogRowForActiveStatus(st, iconMods);
      const kind = getStatusVisualKind(st, row);
      if (kind === 'buff') hasBuff = true;
      else if (kind === 'debuff') hasDebuff = true;
      if (hasBuff && hasDebuff) break;
    }
  }

  const effectiveHitW =
    isMedium && hitWidth !== undefined ? hitWidth : hitSize;
  const effectiveHitH =
    isMedium && hitHeight !== undefined ? hitHeight : hitSize;
  const effectiveHitRx =
    isMedium && hitWidth !== undefined && hitHeight !== undefined
      ? Math.min(6, Math.min(effectiveHitW, effectiveHitH) / 4)
      : hitSize / 2;

  const effectiveShowNamePlate =
    Boolean(unit.isGuardian || unit.isMothership) || !isMedium || showNamePlate;
  const effectiveShowMiniChips = !isMedium && showMiniChips;
  const namePlateOffsetY =
    isMedium && laneBottom !== undefined && !unit.isGuardian && !unit.isMothership
      ? Math.min(ringOuterRadius + 4, Math.max(0, laneBottom - y - 12))
      : ringOuterRadius + 4;

  const markerOpacity = isStealthed ? 0.55 : isBlockedByRow ? 0.56 : 1;

  const iconScale = Math.max(0.74, Math.min(1.25, shapeRadius / 18));
  const hexOuter = getPolygonPoints(6, shapeRadius, -90);
  const hexInner = getPolygonPoints(6, Math.max(5, shapeRadius - 2.6), -90);
  const diamondOuter = getDiamondPoints(shapeRadius);
  const diamondInner = getDiamondPoints(Math.max(5, shapeRadius - 2.8));
  const fortressOuter = getFortressPoints(shapeRadius);
  const fortressInner = getFortressPoints(Math.max(5, shapeRadius - 2.8));

  // Status row horizontal centering under the name plate (20px chips)
  const statusStep = 22;
  const statusTotalCount =
    statusLayout.visible.length + (statusLayout.overflowCount > 0 ? 1 : 0);
  const statusStartX =
    statusTotalCount > 0 ? -((statusTotalCount - 1) * statusStep) / 2 : 0;

  return (
    <g
      ref={(el) => onMarkerRef(unit.id, el)}
      data-testid={`radar-unit-${unit.id}`}
      data-unit-row={unit.row}
      data-unit-side={unit.side}
      data-marker-shape={shape}
      data-visual-radius={visualRadius}
      data-ring-radius={ringOuterRadius}
      data-ring-diameter={ringDiameter}
      data-ring-mode={
        useLiquidMarker
          ? 'liquid'
          : ringResult.hpOnlyMode
            ? 'hp-only'
            : 'split-ring'
      }
      data-low-hp={ringResult.isLowHp ? 'true' : 'false'}
      data-acting={isActive ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      data-selected={isSelected || isTargeted ? 'true' : 'false'}
      data-blocked-by-row={isBlockedByRow ? 'true' : 'false'}
      data-unit-down="false"
      transform={`translate(${x}, ${y})`}
      role="button"
      tabIndex={0}
      aria-label={hoverTooltip}
      aria-disabled={!unit.alive ? 'true' : undefined}
      onClick={() => onTap(unit.id)}
      onMouseEnter={() => onHoverUnit(unit.id)}
      onMouseLeave={() => onHoverUnit(null)}
      onFocus={() => onHoverUnit(unit.id)}
      onBlur={() => onHoverUnit(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap(unit.id);
        }
      }}
      onPointerDown={() => onLongPressStart(unit.id)}
      onPointerUp={onLongPressCancel}
      onPointerCancel={onLongPressCancel}
      onPointerLeave={onLongPressCancel}
      className={
        !unit.alive
          ? 'cursor-not-allowed focus:outline-none'
          : 'cursor-pointer focus:outline-none'
      }
    >
      <title>{hoverTooltip}</title>

      {/* Invisible hit target area: slot rect in medium (>=28px), >=44px square in small */}
      <rect
        data-testid={`radar-hit-area-${unit.id}`}
        data-hit-size={
          isMedium && hitWidth !== undefined && hitHeight !== undefined
            ? Math.min(effectiveHitW, effectiveHitH)
            : hitSize
        }
        data-hit-width={
          isMedium && hitWidth !== undefined ? effectiveHitW : undefined
        }
        data-hit-height={
          isMedium && hitHeight !== undefined ? effectiveHitH : undefined
        }
        x={-effectiveHitW / 2}
        y={-effectiveHitH / 2}
        width={effectiveHitW}
        height={effectiveHitH}
        rx={effectiveHitRx}
        fill="transparent"
      />

      {/* Core visual body with dimmed/down opacity (static SVG — zero animated SVG transforms) */}
      <g opacity={markerOpacity}>
        <g>
          {/* Acting Unit Ring (small class only; medium uses white corner brackets + 1.2x scale) */}
          {!isMedium && isActive && unit.alive && (
            <circle
              data-testid={`radar-acting-ring-${unit.id}`}
              cx="0"
              cy="0"
              r={ringOuterRadius + 4.5}
              fill="rgba(254, 240, 138, 0.12)"
              stroke="#fef08a"
              strokeWidth="2.2"
            />
          )}

          {/* Selected Unit Ring (triggered by status board row selection or direct inspection) */}
          {isSelected && unit.alive && (
            <circle
              data-testid={`radar-selected-ring-${unit.id}`}
              cx="0"
              cy="0"
              r={ringOuterRadius + 6}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth="2.2"
            />
          )}

          {/* Current Target Ring (distinct dashed/reticle ring) */}
          {isTargeted && unit.alive && (
            <g data-testid={`radar-target-ring-${unit.id}`}>
              <circle
                cx="0"
                cy="0"
                r={ringOuterRadius + 3.5}
                fill="none"
                stroke={isEnemy ? '#f87171' : '#34d399'}
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <path
                d={`M ${-ringOuterRadius - 5} ${-ringOuterRadius + 2} V ${-ringOuterRadius - 5} H ${-ringOuterRadius + 2}
                    M ${ringOuterRadius - 2} ${-ringOuterRadius - 5} H ${ringOuterRadius + 5} V ${-ringOuterRadius + 2}
                    M ${ringOuterRadius + 5} ${ringOuterRadius - 2} V ${ringOuterRadius + 5} H ${ringOuterRadius - 2}
                    M ${-ringOuterRadius + 2} ${ringOuterRadius + 5} H ${-ringOuterRadius - 5} V ${ringOuterRadius - 2}`}
                fill="none"
                stroke={isEnemy ? '#ef4444' : '#22c55e'}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Defending / Invincible Shield Aura */}
          {unit.alive &&
            (unit.isDefending || hasStatus(unit, 'invincible')) && (
              <circle
                cx="0"
                cy="0"
                r={ringOuterRadius + 2.5}
                fill="rgba(56, 189, 248, 0.10)"
                stroke="#38bdf8"
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
            )}

          {/* Inner Disc Base + Thin Inner SP Ring (small class only; medium uses liquid fill) */}
          {unit.alive && !isMedium && !ringResult.hpOnlyMode && (
            <circle
              cx="0"
              cy="0"
              r={ringResult.innerCircleRadius}
              fill="#070d17"
            />
          )}
          {unit.alive && !isMedium && ringResult.spArc && (
            <g data-testid={`radar-ring-sp-group-${unit.id}`}>
              <circle
                data-testid={`radar-ring-track-sp-${unit.id}`}
                cx="0"
                cy="0"
                r={ringResult.spArc.radius}
                fill="none"
                stroke={ringResult.spArc.trackColor}
                strokeWidth={ringResult.spArc.strokeWidth}
              />
              <circle
                data-testid={`radar-ring-sp-${unit.id}`}
                data-ring-kind="sp"
                data-ratio={ringResult.spArc.ratio}
                data-stroke-width={ringResult.spArc.strokeWidth}
                data-has-capacity={
                  ringResult.spArc.hasCapacity ? 'true' : 'false'
                }
                cx="0"
                cy="0"
                r={ringResult.spArc.radius}
                fill="none"
                stroke={ringResult.spArc.color}
                strokeWidth={ringResult.spArc.strokeWidth}
                strokeDasharray={ringResult.spArc.strokeDasharray}
                strokeDashoffset={ringResult.spArc.strokeDashoffset}
                strokeLinecap="butt"
                transform={ringResult.spArc.transform}
              />
            </g>
          )}

          {/* Split Ring (Left HP, Right Shield, bottom -> top) or HP-only fallback (small class only) */}
          {unit.alive && !isMedium && (
            <g data-testid={`radar-rings-${unit.id}`}>
              {ringResult.hpOnlyMode ? (
                ringResult.arcs.map((arc) => (
                  <g key={arc.kind}>
                    <circle
                      cx="0"
                      cy="0"
                      r={arc.radius}
                      fill="none"
                      stroke={arc.trackColor}
                      strokeWidth={arc.strokeWidth}
                    />
                    <circle
                      data-testid={`radar-ring-${arc.kind}-${unit.id}`}
                      data-ring-kind={arc.kind}
                      data-ratio={arc.ratio}
                      data-stroke-width={arc.strokeWidth}
                      data-low-hp={arc.isLowHp ? 'true' : 'false'}
                      cx="0"
                      cy="0"
                      r={arc.radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={arc.strokeWidth}
                      strokeDasharray={arc.strokeDasharray}
                      strokeDashoffset={arc.strokeDashoffset}
                      strokeLinecap="butt"
                      transform={arc.transform}
                      className={
                        arc.kind === 'hp' && arc.isLowHp && !animationsSkipped
                          ? 'vfx-low-hp-pulse'
                          : undefined
                      }
                    />
                    <line
                      data-testid={`radar-ring-tick-${arc.kind}-${unit.id}`}
                      x1="0"
                      y1={arc.tickY - 1.4}
                      x2="0"
                      y2={arc.tickY + 1.4}
                      stroke="#f8fafc"
                      strokeOpacity="0.85"
                      strokeWidth="1.1"
                    />
                  </g>
                ))
              ) : (
                <>
                  {ringResult.arcs.map((arc) => (
                    <g key={arc.kind}>
                      {arc.kind === 'shield' && !ringResult.hasShield ? (
                        <path
                          data-testid={`radar-ring-shield-empty-track-${unit.id}`}
                          d={`M 0 ${arc.radius} A ${arc.radius} ${arc.radius} 0 0 0 0 ${-arc.radius}`}
                          fill="none"
                          stroke={arc.trackColor}
                          strokeWidth={arc.strokeWidth}
                          strokeDasharray="3 3"
                          strokeOpacity="0.65"
                        />
                      ) : (
                        <circle
                          data-testid={`radar-ring-track-${arc.kind}-${unit.id}`}
                          cx="0"
                          cy="0"
                          r={arc.radius}
                          fill="none"
                          stroke={arc.trackColor}
                          strokeWidth={arc.strokeWidth}
                          strokeDasharray={arc.trackDasharray}
                          strokeDashoffset="0"
                          strokeLinecap="butt"
                          transform={arc.transform}
                        />
                      )}
                      <circle
                        data-testid={`radar-ring-${arc.kind}-${unit.id}`}
                        data-ring-kind={arc.kind}
                        data-ratio={arc.ratio}
                        data-stroke-width={arc.strokeWidth}
                        data-low-hp={arc.isLowHp ? 'true' : 'false'}
                        data-has-capacity={arc.hasCapacity ? 'true' : 'false'}
                        cx="0"
                        cy="0"
                        r={arc.radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth={arc.strokeWidth}
                        strokeDasharray={arc.strokeDasharray}
                        strokeDashoffset={arc.strokeDashoffset}
                        strokeLinecap="butt"
                        transform={arc.transform}
                        className={
                          arc.kind === 'hp' && arc.isLowHp && !animationsSkipped
                            ? 'vfx-low-hp-pulse'
                            : undefined
                        }
                      />
                    </g>
                  ))}
                  {/* 6px ticks at 12 and 6 o'clock marking the vertical 50/50 split */}
                  <line
                    data-testid={`radar-ring-tick-top-${unit.id}`}
                    x1="0"
                    y1={-(ringResult.ringRadius + 3)}
                    x2="0"
                    y2={-(ringResult.ringRadius - 3)}
                    stroke="#f8fafc"
                    strokeOpacity="0.9"
                    strokeWidth="1.3"
                  />
                  <line
                    data-testid={`radar-ring-tick-bottom-${unit.id}`}
                    x1="0"
                    y1={ringResult.ringRadius - 3}
                    x2="0"
                    y2={ringResult.ringRadius + 3}
                    stroke="#f8fafc"
                    strokeOpacity="0.9"
                    strokeWidth="1.3"
                  />
                </>
              )}
            </g>
          )}

          {/* Color-blind readable team shape + outline (medium scales 1.2x with dots & white corner brackets when acting) */}
          <g
            data-testid={`radar-marker-scale-${unit.id}`}
            data-scale={String(markerScale)}
            transform={markerScale !== 1 ? `scale(${markerScale})` : undefined}
          >
            {useLiquidMarker && liquid && (
              <defs>
                <clipPath id={safeMedClipId}>
                  {shape === 'player-hex' && (
                    <polygon
                      points={getPolygonPoints(6, liquid.fillRadius, -90)}
                    />
                  )}
                  {shape === 'ally-circle' && (
                    <circle cx="0" cy="0" r={liquid.fillRadius} />
                  )}
                  {shape === 'enemy-diamond' && (
                    <polygon points={getDiamondPoints(liquid.fillRadius)} />
                  )}
                  {shape === 'boss-fortress' && (
                    <polygon points={getFortressPoints(liquid.fillRadius)} />
                  )}
                </clipPath>
              </defs>
            )}

            {shape === 'player-hex' && (
              <g>
                <polygon
                  data-testid={`radar-marker-shape-${unit.id}`}
                  points={hexOuter}
                  fill={
                    useLiquidMarker
                      ? '#000000'
                      : unit.alive
                        ? '#0a1622'
                        : '#0b1019'
                  }
                  stroke={
                    liquid
                      ? liquid.outlineColor
                      : isActive
                        ? '#fef08a'
                        : teamHex
                  }
                  strokeWidth={
                    useLiquidMarker
                      ? '1'
                      : isActive
                        ? '2.1'
                        : unit.alive
                          ? '1.8'
                          : '1.2'
                  }
                  strokeLinejoin="round"
                />
                {unit.alive && !useLiquidMarker && (
                  <polygon
                    points={hexInner}
                    fill="none"
                    stroke={teamHex}
                    strokeOpacity="0.55"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            )}

            {shape === 'ally-circle' && (
              <circle
                data-testid={`radar-marker-shape-${unit.id}`}
                cx="0"
                cy="0"
                r={shapeRadius}
                fill={
                  useLiquidMarker
                    ? '#000000'
                    : unit.alive
                      ? '#0b1320'
                      : '#0b1019'
                }
                stroke={
                  liquid
                    ? liquid.outlineColor
                    : isActive
                      ? '#fef08a'
                      : teamHex
                }
                strokeWidth={
                  useLiquidMarker
                    ? '1'
                    : isActive
                      ? '2'
                      : unit.alive
                        ? '1.6'
                        : '1.2'
                }
                strokeDasharray={isStealthed ? '3 2' : undefined}
              />
            )}

            {shape === 'enemy-diamond' && (
              <g>
                <polygon
                  data-testid={`radar-marker-shape-${unit.id}`}
                  points={diamondOuter}
                  fill={
                    useLiquidMarker
                      ? '#000000'
                      : unit.alive
                        ? '#140b12'
                        : '#0b1019'
                  }
                  stroke={
                    liquid
                      ? liquid.outlineColor
                      : isActive
                        ? '#fef08a'
                        : teamHex
                  }
                  strokeWidth={
                    useLiquidMarker
                      ? '1'
                      : isActive
                        ? '2'
                        : unit.alive
                          ? '1.7'
                          : '1.2'
                  }
                  strokeDasharray={isStealthed ? '3 2' : undefined}
                  strokeLinejoin="miter"
                />
                {unit.alive && !useLiquidMarker && (
                  <polygon
                    points={diamondInner}
                    fill="none"
                    stroke={teamHex}
                    strokeOpacity="0.45"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                )}
              </g>
            )}

            {shape === 'boss-fortress' && (
              <g>
                <polygon
                  data-testid={`radar-marker-shape-${unit.id}`}
                  points={fortressOuter}
                  fill={
                    useLiquidMarker
                      ? '#000000'
                      : unit.alive
                        ? '#170f0c'
                        : '#0b1019'
                  }
                  stroke={
                    liquid
                      ? liquid.outlineColor
                      : isActive
                        ? '#fef08a'
                        : teamHex
                  }
                  strokeWidth={
                    useLiquidMarker
                      ? '1'
                      : isActive
                        ? '2.1'
                        : unit.alive
                          ? '1.9'
                          : '1.2'
                  }
                  strokeLinejoin="miter"
                />
                {unit.alive && !useLiquidMarker && (
                  <polygon
                    points={fortressInner}
                    fill="none"
                    stroke={teamHex}
                    strokeOpacity="0.6"
                    strokeWidth="1"
                  />
                )}
              </g>
            )}

            {/* Medium liquid fill: black empty, green HP rising, blue shield 65% overlaid from bottom */}
            {useLiquidMarker && liquid && (
              <g
                data-testid={`radar-liquid-${unit.id}`}
                clipPath={`url(#${safeMedClipId})`}
                pointerEvents="none"
              >
                <rect
                  data-testid={`radar-liquid-bg-${unit.id}`}
                  x={-liquid.fillRadius}
                  y={-liquid.fillRadius}
                  width={liquid.fillRadius * 2}
                  height={liquid.fillRadius * 2}
                  fill="#000000"
                />
                <rect
                  data-testid={`radar-liquid-hp-${unit.id}`}
                  data-hp-ratio={liquid.hpRatio.toFixed(4)}
                  x={-liquid.fillRadius}
                  y={liquid.hpY}
                  width={liquid.fillRadius * 2}
                  height={liquid.hpHeight}
                  fill="#22c55e"
                />
                <rect
                  data-testid={`radar-liquid-shield-${unit.id}`}
                  data-shield-ratio={liquid.shieldRatio.toFixed(4)}
                  x={-liquid.fillRadius}
                  y={liquid.shieldY}
                  width={liquid.fillRadius * 2}
                  height={liquid.shieldHeight}
                  fill="#38bdf8"
                  fillOpacity={0.65}
                />
              </g>
            )}

            {shape === 'guardian' && (
              <g>
                <circle
                  data-testid={`radar-guardian-double-ring-outer-${unit.id}`}
                  cx="0"
                  cy="0"
                  r={shapeRadius + 2.5}
                  fill="none"
                  stroke={guardianModeAccent ?? teamHex}
                  strokeWidth="2"
                />
                <circle
                  data-testid={`radar-guardian-double-ring-inner-${unit.id}`}
                  cx="0"
                  cy="0"
                  r={Math.max(4, shapeRadius - 1.2)}
                  fill={unit.alive ? '#0a1622' : '#0b1019'}
                  stroke={
                    !isMedium && isActive
                      ? '#fef08a'
                      : (guardianModeAccent ?? teamHex)
                  }
                  strokeWidth="2.1"
                />
              </g>
            )}

            {shape === 'mothership' && (
              <g data-testid={`radar-mothership-blip-${unit.id}`}>
                <circle
                  cx="0"
                  cy="0"
                  r={shapeRadius + 4}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.2"
                  strokeDasharray="4 2"
                />
                <circle
                  cx="0"
                  cy="0"
                  r={shapeRadius + 1}
                  fill={unit.alive ? '#2a1215' : '#0b1019'}
                  stroke={isActive ? '#fef08a' : '#f59e0b'}
                  strokeWidth="2.4"
                />
                <circle
                  cx="0"
                  cy="0"
                  r={Math.max(6, Number((shapeRadius * 0.62).toFixed(1)))}
                  fill="#f59e0b"
                />
              </g>
            )}

            {/* Center Role Icon / Guardian big dot or small dim Down X */}
            {shape === 'mothership' && unit.alive ? null : shape === 'guardian' && unit.alive ? (
              <circle
                data-testid={`radar-guardian-dot-${unit.id}`}
                cx="0"
                cy="0"
                r={Math.max(4.5, Number((shapeRadius * 0.48).toFixed(1)))}
                fill={guardianModeAccent ?? teamHex}
              />
            ) : unit.alive ? (
              <ClassCenterIcon
                classId={unit.classId}
                isStructure={unit.isStructure}
                isBoss={unit.isBoss}
                color={useLiquidMarker ? '#f8fafc' : teamHex}
                facingAngle={facingAngle}
                scale={iconScale}
              />
            ) : (
              <path
                d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                stroke="#64748b"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            )}

            {/* Medium class: two 6px status dots inside scaled group (green top, red lower right) */}
            {isMedium && (hasBuff || hasDebuff) && (
              <g data-testid={`radar-status-dots-${unit.id}`}>
                {hasBuff && (
                  <circle
                    data-testid={`radar-buff-dot-${unit.id}`}
                    data-dot-kind="buff"
                    data-dot-size="6"
                    cx={Number(
                      (shapeRadius * (isBlockedByRow ? 0.36 : 0.56)).toFixed(1)
                    )}
                    cy={Number(
                      (-shapeRadius * (isBlockedByRow ? 0.94 : 0.83)).toFixed(1)
                    )}
                    r="3"
                    fill="#22c55e"
                    stroke="#052e16"
                    strokeWidth="0.9"
                  />
                )}
                {hasDebuff && (
                  <circle
                    data-testid={`radar-debuff-dot-${unit.id}`}
                    data-dot-kind="debuff"
                    data-dot-size="6"
                    cx={Number(
                      (shapeRadius * (isBlockedByRow ? 0.94 : 0.86)).toFixed(1)
                    )}
                    cy={Number(
                      (-shapeRadius * (isBlockedByRow ? 0.36 : 0.51)).toFixed(1)
                    )}
                    r="3"
                    fill="#ef4444"
                    stroke="#450a0a"
                    strokeWidth="0.9"
                  />
                )}
              </g>
            )}

            {/* Medium class acting unit: four white corner brackets */}
            {isMedium && isActive && unit.alive && (
              <path
                data-testid={`radar-acting-brackets-${unit.id}`}
                d={`M ${-actorBracketOuter} ${-actorBracketOuter + actorBracketArm} V ${-actorBracketOuter} H ${-actorBracketOuter + actorBracketArm}
                    M ${actorBracketOuter - actorBracketArm} ${-actorBracketOuter} H ${actorBracketOuter} V ${-actorBracketOuter + actorBracketArm}
                    M ${actorBracketOuter} ${actorBracketOuter - actorBracketArm} V ${actorBracketOuter} H ${actorBracketOuter - actorBracketArm}
                    M ${-actorBracketOuter + actorBracketArm} ${actorBracketOuter} H ${-actorBracketOuter} V ${actorBracketOuter - actorBracketArm}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* 16px AUTO Badge on top-left corner of Player Ring */}
          {unit.isPlayer && autoBattleEnabled && (
            <g
              data-testid={`radar-auto-badge-${unit.id}`}
              data-badge-size="16"
              transform={`translate(${-cornerBadgeOffset}, ${-cornerBadgeOffset})`}
            >
              <rect
                x="-14"
                y="-8"
                width="28"
                height="16"
                rx="4"
                fill="#22c55e"
                stroke="#052e16"
                strokeWidth="1"
              />
              <text
                x="0"
                y="2.5"
                textAnchor="middle"
                fontSize="7.5"
                fontFamily="monospace"
                fontWeight="800"
                fill="#020617"
              >
                {autoBadgeText}
              </text>
            </g>
          )}
        </g>

        {/* Under the marker: Guardian label + mode text OR 1-line Name Plate */}
        {(effectiveShowNamePlate ||
          (effectiveShowMiniChips && statusLayout.visible.length > 0)) && (
          <g transform={`translate(0, ${namePlateOffsetY})`}>
            {effectiveShowNamePlate &&
              (shape === 'mothership' ? (
                <>
                  <title>{unit.name}</title>
                  <rect
                    x={-Math.max(48, barW / 2 + 12)}
                    y="0"
                    width={Math.max(96, barW + 24)}
                    height="15"
                    rx="3"
                    fill="rgba(24, 10, 14, 0.94)"
                    stroke="#f59e0b"
                    strokeWidth="0.9"
                  />
                  <text
                    data-testid={`radar-mothership-label-${unit.id}`}
                    x="0"
                    y="10.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="800"
                    fill="#fef3c7"
                  >
                    {unit.name}
                  </text>
                </>
              ) : shape === 'guardian' ? (
                <>
                  <title>{unit.name}</title>
                  <rect
                    x={-Math.max(40, barW / 2 + 6)}
                    y="0"
                    width={Math.max(80, barW + 12)}
                    height={guardianModeLabel ? '23' : '13'}
                    rx="3"
                    fill="rgba(5, 10, 18, 0.92)"
                  />
                  <text
                    data-testid={`radar-guardian-label-${unit.id}`}
                    x="0"
                    y="9.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={isActive ? '#fef08a' : '#f8fafc'}
                  >
                    {guardianLabel}
                  </text>
                  {guardianModeLabel && (
                    <text
                      data-testid={`radar-guardian-mode-text-${unit.id}`}
                      x="0"
                      y="20"
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="700"
                      fill={guardianModeAccent ?? '#fde68a'}
                    >
                      {guardianModeLabel}
                    </text>
                  )}
                </>
              ) : (
                (() => {
                  const rMeta = getBattleUnitRankMeta(resolveBattleUnitRank(unit));
                  const iconPad = rMeta.icon ? 10 : 0;
                  const plateW = barW + 8 + iconPad;
                  return (
                    <>
                      <title>{unit.name}</title>
                      <rect
                        x={-plateW / 2}
                        y="0"
                        width={plateW}
                        height="12"
                        rx="3"
                        fill="rgba(5, 10, 18, 0.9)"
                      />
                      {rMeta.icon && (
                        <text
                          data-testid={`radar-unit-rank-icon-${unit.id}`}
                          data-rank-icon={rMeta.icon}
                          x={-plateW / 2 + 6.5}
                          y="6"
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="material-symbols-outlined select-none"
                          fontSize="8.5"
                          fill={rMeta.color}
                        >
                          {rMeta.icon}
                        </text>
                      )}
                      <text
                        data-testid="radar-unit-name"
                        x={iconPad / 2}
                        y="8.8"
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill={rMeta.color}
                      >
                        {shortName}
                      </text>
                    </>
                  );
                })()
              ))}

            {/* Up to 3 icon-only 20px mini chips (+N when more); suppressed in crowded >=4-unit lanes and medium class */}
            {effectiveShowMiniChips && statusLayout.visible.length > 0 && (
              <g
                data-testid={`radar-status-${unit.id}`}
                transform="translate(0, 23)"
              >
              {statusLayout.visible.map((st, sIdx) => {
                const row = getCatalogRowForStatus(st.type, iconMods);
                const visualKind = getStatusVisualKind(st, row);
                const stTip = formatStatusTooltip(st, unit);
                const cxIcon = statusStartX + sIdx * statusStep;
                return (
                  <g
                    key={`${st.type}-${sIdx}`}
                    data-testid={`radar-status-icon-${unit.id}-${sIdx}`}
                    data-status-type={st.type}
                    data-status-kind={visualKind}
                    data-status-symbol={row?.symbol ?? st.type}
                    transform={`translate(${cxIcon}, 0)`}
                    role="button"
                    tabIndex={-1}
                    aria-label={stTip}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTap(unit.id);
                    }}
                    className="cursor-pointer"
                  >
                    <title>{stTip}</title>
                    <foreignObject
                      x="-12"
                      y="-12"
                      width="24"
                      height="24"
                      overflow="visible"
                    >
                      <div className="w-full h-full flex items-center justify-center pointer-events-none">
                        <StatusChip
                          status={st}
                          lang={lang}
                          unit={unit}
                          badgeLayout={badgeLayout}
                          iconMods={iconMods}
                          size="xs"
                          showLabel={false}
                          allowStack={false}
                          stacks={1}
                          className="!p-0 !border-0 !bg-transparent"
                        />
                      </div>
                    </foreignObject>
                  </g>
                );
              })}
              {statusLayout.overflowCount > 0 && (
                <g
                  transform={`translate(${
                    statusStartX + statusLayout.visible.length * statusStep
                  }, 0)`}
                >
                  <rect
                    x="-9"
                    y="-8"
                    width="18"
                    height="16"
                    rx="3"
                    fill="#0f172a"
                    stroke="#64748b"
                    strokeWidth="1"
                  />
                  <text
                    data-testid={`radar-status-overflow-${unit.id}`}
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fontSize="8"
                    fontFamily="monospace"
                    fontWeight="800"
                    fill="#e2e8f0"
                  >
                    +{statusLayout.overflowCount}
                  </text>
                </g>
              )}
              </g>
            )}
          </g>
        )}
      </g>

      {/* 16px Lock Icon on top-right corner of Ring when blocked by front/middle row */}
      {isBlockedByRow && (
        <g
          data-testid={`radar-lock-${unit.id}`}
          data-badge-size="16"
          transform={`translate(${cornerBadgeOffset}, ${-cornerBadgeOffset})`}
        >
          <circle
            cx="0"
            cy="0"
            r="8"
            fill="#090f1a"
            stroke="#fbbf24"
            strokeWidth="1.4"
          />
          <path
            d="M -2.5 -0.8 V -2.6 A 2.5 2.5 0 0 1 2.5 -2.6 V -0.8"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <rect
            x="-3.6"
            y="-0.8"
            width="7.2"
            height="5.2"
            rx="1"
            fill="#fbbf24"
          />
        </g>
      )}

    </g>
  );
});

export function BattleRadarView({
  battle,
  activeUnitId,
  validBasicTargetIds,
  canPlayerManualAct,
  hasSingleAllySkill,
  autoBattleEnabled,
  skipAnimations,
  speechBubblesEnabled = true,
  battleSpeed = 1,
  effectsMode: effectsModeProp,
  reducedMotionMode: reducedMotionModeProp,
  effectsDebugEnabled: effectsDebugProp,
  showStatusLabels: _showStatusLabelsProp,
  playerWeaponId = null,
  layoutMode: layoutModeProp,
  selectedUnitId = null,
  onSelectEnemy,
  onSelectAlly,
  onInspectUnit,
  onInvalidTargetLog,
}: BattleRadarViewProps) {
  const { lang, t } = useI18n();
  const adminStatusDefaults = useGameStore(
    (s) => s.adminConfig.statusDisplayDefaults
  );
  const formationConfig = useGameStore((s) => s.adminConfig.formation);
  const capitalGuardianCfg = useGameStore(
    (s) => s.adminConfig.capitalGuardian
  );
  const iconMods = useGameStore((s) => s.adminConfig.iconCatalogMods);
  const adminPopupFlightMs = useGameStore(
    (s) => s.adminConfig.cardPopupFlightMs
  );
  const adminRadarStartScalePct = useGameStore(
    (s) => s.adminConfig.radarPopupStartScalePct
  );
  const adminRadarSmallScalePct = useGameStore(
    (s) => s.adminConfig.radarPopupSmallScalePct
  );
  const adminRadarLargeScalePct = useGameStore(
    (s) => s.adminConfig.radarPopupLargeScalePct
  );
  const adminRadarBigMaxUnits = useGameStore(
    (s) => s.adminConfig.radarPopupBigMaxUnits
  );
  const radarPopupCfg = useMemo(
    () =>
      resolveRadarPopupConfig({
        cardPopupFlightMs: adminPopupFlightMs,
        radarPopupStartScalePct: adminRadarStartScalePct,
        radarPopupSmallScalePct: adminRadarSmallScalePct,
        radarPopupLargeScalePct: adminRadarLargeScalePct,
        radarPopupBigMaxUnits: adminRadarBigMaxUnits,
      }),
    [
      adminPopupFlightMs,
      adminRadarStartScalePct,
      adminRadarSmallScalePct,
      adminRadarLargeScalePct,
      adminRadarBigMaxUnits,
    ]
  );
  const { settings: statusSettings } =
    useStatusDisplaySettings(adminStatusDefaults);
  const detectedMode = useBattleLayoutMode();
  const [fxSettings] = useFxSettings();
  const osReducedMotion = usePrefersReducedMotion();
  const effectiveEffectsMode = effectsModeProp ?? fxSettings.effectsMode;
  const effectiveReducedMotionMode =
    reducedMotionModeProp ?? fxSettings.reducedMotionMode;
  const effectiveDebugEnabled = effectsDebugProp ?? fxSettings.effectsDebug;
  const resolvedReducedMotion = resolveReducedMotion(
    effectiveReducedMotionMode,
    osReducedMotion
  );
  const layoutMode = layoutModeProp ?? detectedMode;
  const isLandscape = layoutMode !== 'phone-portrait';
  const sizeClass = useMemo(
    () => getBattleSizeClass(battle.units),
    [battle.units]
  );
  const vfxConfig = useMemo(
    () =>
      resolveEffectiveVfxConfig(
        effectiveEffectsMode,
        battleSpeed,
        resolvedReducedMotion,
        skipAnimations,
        {
          sizeClass,
          minimalFxOnLarge: fxSettings.minimalFxOnLarge,
        }
      ),
    [
      effectiveEffectsMode,
      battleSpeed,
      resolvedReducedMotion,
      skipAnimations,
      sizeClass,
      fxSettings.minimalFxOnLarge,
    ]
  );
  const animationsSkipped = vfxConfig.animationsSkipped;

  // Auto-show the FX debug line for 3 seconds at battle start when reduced-motion resolves to true
  const [autoReducedNoticeVisible, setAutoReducedNoticeVisible] = useState(false);
  const lastNoticedBattleKeyRef = useRef<string | null>(null);
  const battleNoticeKey = `${battle.sectorId}:${battle.deployedGearId}:${battle.round <= 1 ? 'start' : 'mid'}`;

  useEffect(() => {
    if (!resolvedReducedMotion) {
      setAutoReducedNoticeVisible(false);
      return;
    }
    if (lastNoticedBattleKeyRef.current === battleNoticeKey) return;
    lastNoticedBattleKeyRef.current = battleNoticeKey;
    setAutoReducedNoticeVisible(true);
    const timer = window.setTimeout(() => {
      setAutoReducedNoticeVisible(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [resolvedReducedMotion, battleNoticeKey]);

  const [legendOpen, setLegendOpen] = useState<boolean>(() =>
    readRadarLegendOpen()
  );
  const [fadingDefeatIds, setFadingDefeatIds] = useState<string[]>([]);
  const [rowSlides, setRowSlides] = useState<RowSlideEffect[]>([]);
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [tappedGuardianId, setTappedGuardianId] = useState<string | null>(null);
  const [bubbleSlots, setBubbleSlots] = useState<DualBubbleSlotState>({
    ally: { active: null, queue: [] },
    enemy: { active: null, queue: [] },
  });
  const seenVoiceIdsRef = useRef<Set<string>>(new Set());
  const seenWingmanChatIdsRef = useRef<Set<string>>(new Set());
  const initializedVoiceMountRef = useRef(false);
  const prevBubbleBattleKeyRef = useRef<string | null>(null);
  const battleSpeedRef = useRef<BattleSpeed>(battleSpeed);
  battleSpeedRef.current = battleSpeed;
  const [zoomedLane, setZoomedLane] = useState<RadarZoomedLaneKey | null>(null);

  const effectiveZoomedLane = useMemo(() => {
    if (!zoomedLane || sizeClass !== 'large' || battle.summary) return null;
    const hasAlive = battle.units.some(
      (u) => u.side === zoomedLane.side && u.row === zoomedLane.row && u.alive
    );
    return hasAlive ? zoomedLane : null;
  }, [zoomedLane, sizeClass, battle.summary, battle.units]);

  useEffect(() => {
    if (zoomedLane && !effectiveZoomedLane) {
      setZoomedLane(null);
    }
  }, [zoomedLane, effectiveZoomedLane]);

  useEffect(() => {
    if (!effectiveZoomedLane || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomedLane(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [effectiveZoomedLane]);

  const handleToggleZoomLane = useCallback(
    (side: 'ally' | 'enemy', row: CombatRow) => {
      if (sizeClass !== 'large' || battle.summary) return;
      setZoomedLane((prev) => {
        if (prev && prev.side === side && prev.row === row) {
          return null;
        }
        const hasAlive = battle.units.some(
          (u) => u.side === side && u.row === row && u.alive
        );
        return hasAlive ? { side, row } : prev;
      });
    },
    [sizeClass, battle.summary, battle.units]
  );

  // Units allowed to emit floating labels in medium class: player, selected, current actor, and actor's targets
  const allowedFloatingUnitIds = useMemo(() => {
    const set = new Set<string>();
    for (const u of battle.units) {
      if (!u.alive) continue;
      if (u.isPlayer) set.add(u.id);
      if (u.animState === 'hit' || u.animState === 'shielded') set.add(u.id);
    }
    if (activeUnitId) set.add(activeUnitId);
    if (selectedUnitId) set.add(selectedUnitId);
    if (battle.selectedTargetId) set.add(battle.selectedTargetId);
    if (battle.selectedAllyTargetId) set.add(battle.selectedAllyTargetId);
    for (const fx of battle.fxEvents) {
      if (fx.fromUnitId) set.add(fx.fromUnitId);
      if (fx.toUnitIds && fx.toUnitIds.length > 0) {
        for (const id of fx.toUnitIds) {
          if (id) set.add(id);
        }
      } else {
        const toSideUnits = battle.units.filter((u) => u.side === fx.toSide);
        for (const slotIdx of fx.toSlotIndices) {
          const target = toSideUnits[slotIdx];
          if (target) set.add(target.id);
        }
      }
    }
    return set;
  }, [
    battle.units,
    battle.selectedTargetId,
    battle.selectedAllyTargetId,
    battle.fxEvents,
    activeUnitId,
    selectedUnitId,
  ]);

  // Per-unit floating label FIFO queue (1 active label at a time per unit, ~600ms each, max 3 queued, drop older)
  const seenPopupIdsRef = useRef<Set<string>>(new Set());
  const floatingTimersRef = useRef<Map<string, number>>(new Map());
  const lastTurnForPopupsRef = useRef<number>(battle.turnCounter);
  const [floatingQueue, setFloatingQueue] =
    useState<RadarFloatingLabelQueueState>(() => {
      if (shouldSkipRadarFloatingLabels(battleSpeed)) {
        for (const pop of battle.popups) {
          seenPopupIdsRef.current.add(pop.id);
        }
        return createRadarFloatingLabelQueue();
      }
      const aliveIds = new Set(
        battle.units.filter((u) => u.alive).map((u) => u.id)
      );
      const maxActiveTotal =
        sizeClass === 'large' ? LARGE_RADAR_MAX_FLOATING_LABELS : undefined;
      let q = createRadarFloatingLabelQueue();
      for (const pop of battle.popups) {
        seenPopupIdsRef.current.add(pop.id);
        if (!aliveIds.has(pop.unitId)) continue;
        if (sizeClass === 'medium' && !allowedFloatingUnitIds.has(pop.unitId)) {
          continue;
        }
        q = enqueueRadarFloatingLabel(
          q,
          pop,
          RADAR_FLOATING_LABEL_MAX_QUEUED,
          maxActiveTotal
        );
      }
      return q;
    });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerElementsRef = useRef<Map<string, SVGGElement>>(new Map());
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const prevAliveMapRef = useRef<Map<string, boolean>>(new Map());
  const prevRowPosMapRef = useRef<Map<string, { row: CombatRow; pos: TokenPos }>>(
    new Map()
  );
  const defeatTimersRef = useRef<Map<string, number>>(new Map());
  const rowSlideTimersRef = useRef<Map<string, number>>(new Map());

  const registerMarkerRef = useCallback(
    (unitId: string, el: SVGGElement | null) => {
      if (el) {
        markerElementsRef.current.set(unitId, el);
      } else {
        markerElementsRef.current.delete(unitId);
      }
    },
    []
  );

  const defeatFadeDurationMs = computeDefeatFadeDurationMs(battleSpeed);

  const toggleLegend = useCallback(() => {
    setLegendOpen((prev) => {
      const next = !prev;
      writeRadarLegendOpen(next);
      return next;
    });
  }, []);

  const formatStatusTooltip = useCallback(
    (st: ActiveStatusEffect, unit?: CombatUnit): string => {
      const detail = formatStatusEffectDetail(lang, st, unit);
      const valuePart = detail.valueText
        ? `${detail.label}: ${detail.valueText}`
        : detail.label;
      if (st.turnsRemaining > 0 && st.turnsRemaining < 50) {
        return `${valuePart} (${translate(lang, 'radar.statusRounds', {
          turns: st.turnsRemaining,
        })})`;
      }
      return valuePart;
    },
    [lang]
  );

  const skipFloatingLabelsForSpeed = shouldSkipRadarFloatingLabels(battleSpeed);

  // Sync incoming popups & dead units into per-unit floating label queue
  useEffect(() => {
    if (battle.turnCounter < lastTurnForPopupsRef.current) {
      seenPopupIdsRef.current.clear();
      floatingTimersRef.current.forEach((id) => window.clearTimeout(id));
      floatingTimersRef.current.clear();
    }
    lastTurnForPopupsRef.current = battle.turnCounter;

    // LP2 High speed safety: at >=15x, skip queueing floating labels so queue never lags behind battle
    if (skipFloatingLabelsForSpeed) {
      for (const pop of battle.popups) {
        seenPopupIdsRef.current.add(pop.id);
      }
      floatingTimersRef.current.forEach((id) => window.clearTimeout(id));
      floatingTimersRef.current.clear();
      setFloatingQueue((prev) =>
        Object.keys(prev.activeByUnit).length === 0 &&
        Object.keys(prev.pendingByUnit).length === 0
          ? prev
          : createRadarFloatingLabelQueue()
      );
      return;
    }

    const aliveIds = new Set(
      battle.units.filter((u) => u.alive).map((u) => u.id)
    );

    const maxActiveTotal =
      sizeClass === 'large' ? LARGE_RADAR_MAX_FLOATING_LABELS : undefined;

    setFloatingQueue((prev) => {
      let next = pruneDeadRadarFloatingLabels(prev, aliveIds);
      for (const pop of battle.popups) {
        if (seenPopupIdsRef.current.has(pop.id)) continue;
        seenPopupIdsRef.current.add(pop.id);
        if (!aliveIds.has(pop.unitId)) continue;
        if (sizeClass === 'medium' && !allowedFloatingUnitIds.has(pop.unitId)) {
          continue;
        }
        next = enqueueRadarFloatingLabel(
          next,
          pop,
          RADAR_FLOATING_LABEL_MAX_QUEUED,
          maxActiveTotal
        );
      }
      return next;
    });
  }, [
    battle.popups,
    battle.units,
    battle.turnCounter,
    skipFloatingLabelsForSpeed,
    sizeClass,
    allowedFloatingUnitIds,
  ]);

  // Schedule 600ms auto-advance per active floating label slot
  useEffect(() => {
    if (!vfxConfig.showFloatingNumbers || skipFloatingLabelsForSpeed) {
      floatingTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      floatingTimersRef.current.clear();
      return;
    }

    const activeKeys = new Set<string>();
    for (const [unitId, popup] of Object.entries(floatingQueue.activeByUnit)) {
      if (!popup) continue;
      const timerKey = `${unitId}:${popup.id}`;
      activeKeys.add(timerKey);
      if (!floatingTimersRef.current.has(timerKey)) {
        const timerId = window.setTimeout(() => {
          floatingTimersRef.current.delete(timerKey);
          setFloatingQueue((cur) =>
            advanceRadarFloatingLabel(cur, unitId, popup.id)
          );
        }, RADAR_FLOATING_LABEL_DURATION_MS);
        floatingTimersRef.current.set(timerKey, timerId);
      }
    }

    floatingTimersRef.current.forEach((timerId, key) => {
      if (!activeKeys.has(key)) {
        window.clearTimeout(timerId);
        floatingTimersRef.current.delete(key);
      }
    });
  }, [floatingQueue, vfxConfig.showFloatingNumbers, skipFloatingLabelsForSpeed]);

  // Enqueue incoming voice log entries and wingmanChat into independent ally/enemy slots
  useEffect(() => {
    const battleKey = `${battle.sectorId}:${battle.deployedGearId}:${battle.voice?.seed ?? ''}`;
    if (
      prevBubbleBattleKeyRef.current !== null &&
      prevBubbleBattleKeyRef.current !== battleKey
    ) {
      seenVoiceIdsRef.current.clear();
      seenWingmanChatIdsRef.current.clear();
      initializedVoiceMountRef.current = false;
      setBubbleSlots({
        ally: { active: null, queue: [] },
        enemy: { active: null, queue: [] },
      });
    }
    prevBubbleBattleKeyRef.current = battleKey;

    if (!speechBubblesEnabled) {
      for (const entry of battle.log) {
        if (isVoiceLogEntry(entry)) {
          seenVoiceIdsRef.current.add(entry.id);
        }
      }
      if (battle.wingmanChat) {
        seenWingmanChatIdsRef.current.add(battle.wingmanChat.id);
      }
      initializedVoiceMountRef.current = true;
      setBubbleSlots((prev) =>
        prev.ally.active ||
        prev.ally.queue.length > 0 ||
        prev.enemy.active ||
        prev.enemy.queue.length > 0
          ? {
              ally: { active: null, queue: [] },
              enemy: { active: null, queue: [] },
            }
          : prev
      );
      return;
    }

    const now = Date.now();
    const newItems: QueuedSpeechBubble[] = [];

    if (!initializedVoiceMountRef.current) {
      initializedVoiceMountRef.current = true;
      const currentRoundVoice: typeof battle.log = [];
      for (const entry of battle.log) {
        if (!isVoiceLogEntry(entry)) continue;
        seenVoiceIdsRef.current.add(entry.id);
        if (entry.round === battle.round) {
          currentRoundVoice.push(entry);
        }
      }
      const allyInitial = currentRoundVoice
        .filter((e) => e.actorSide !== 'enemy')
        .slice(-4);
      const enemyInitial = currentRoundVoice
        .filter((e) => e.actorSide === 'enemy')
        .slice(-4);
      for (const entry of [...allyInitial, ...enemyInitial]) {
        const slot: BubbleSlotSide =
          entry.actorSide === 'enemy' ? 'enemy' : 'ally';
        const rawLine = String(entry.params?.line ?? '');
        if (!rawLine) continue;
        const unitId =
          typeof entry.params?.actorId === 'string'
            ? entry.params.actorId
            : undefined;
        newItems.push({
          id: entry.id,
          slot,
          unitId,
          actorName: String(entry.params?.actor ?? entry.actorName ?? ''),
          actorIsPlayer: entry.actorIsPlayer,
          rawText: rawLine,
          enqueuedAt: now,
          isVoiceLog: true,
        });
      }
    } else {
      for (const entry of battle.log) {
        if (!isVoiceLogEntry(entry) || seenVoiceIdsRef.current.has(entry.id)) {
          continue;
        }
        seenVoiceIdsRef.current.add(entry.id);
        const slot: BubbleSlotSide =
          entry.actorSide === 'enemy' ? 'enemy' : 'ally';
        const rawLine = String(entry.params?.line ?? '');
        if (!rawLine) continue;
        const unitId =
          typeof entry.params?.actorId === 'string'
            ? entry.params.actorId
            : undefined;
        newItems.push({
          id: entry.id,
          slot,
          unitId,
          actorName: String(entry.params?.actor ?? entry.actorName ?? ''),
          actorIsPlayer: entry.actorIsPlayer,
          rawText: rawLine,
          enqueuedAt: now,
          isVoiceLog: true,
        });
      }
    }

    if (
      battle.wingmanChat &&
      !seenWingmanChatIdsRef.current.has(battle.wingmanChat.id)
    ) {
      seenWingmanChatIdsRef.current.add(battle.wingmanChat.id);
      newItems.push({
        id: battle.wingmanChat.id,
        slot: 'ally',
        unitId: battle.wingmanChat.unitId,
        actorName: battle.wingmanChat.unitName,
        rawText: t(battle.wingmanChat.textKey as Parameters<typeof t>[0]),
        enqueuedAt: now,
      });
    }

    if (newItems.length > 0) {
      setBubbleSlots((prev) => enqueueSpeechBubbles(prev, newItems));
    }
  }, [
    battle.sectorId,
    battle.deployedGearId,
    battle.voice?.seed,
    battle.round,
    battle.log,
    battle.wingmanChat,
    speechBubblesEnabled,
    t,
  ]);

  // Independent per-slot timer: each bubble stays for SPEECH_BUBBLE_DURATION_MS, then advances queue
  const allyActiveBubbleId = bubbleSlots.ally.active?.id ?? null;
  useEffect(() => {
    if (!speechBubblesEnabled || !allyActiveBubbleId) return;
    const timer = window.setTimeout(() => {
      setBubbleSlots((prev) =>
        advanceBubbleSlot(
          prev,
          'ally',
          allyActiveBubbleId,
          battleSpeedRef.current
        )
      );
    }, SPEECH_BUBBLE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [allyActiveBubbleId, speechBubblesEnabled]);

  const enemyActiveBubbleId = bubbleSlots.enemy.active?.id ?? null;
  useEffect(() => {
    if (!speechBubblesEnabled || !enemyActiveBubbleId) return;
    const timer = window.setTimeout(() => {
      setBubbleSlots((prev) =>
        advanceBubbleSlot(
          prev,
          'enemy',
          enemyActiveBubbleId,
          battleSpeedRef.current
        )
      );
    }, SPEECH_BUBBLE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [enemyActiveBubbleId, speechBubblesEnabled]);

  useEffect(() => {
    return () => {
      floatingTimersRef.current.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      floatingTimersRef.current.clear();
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      defeatTimersRef.current.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      defeatTimersRef.current.clear();
      rowSlideTimersRef.current.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      rowSlideTimersRef.current.clear();
    };
  }, []);

  // Purely visual defeat fade-out tracker (~400ms scaled by speed); skipped under reduced motion
  useEffect(() => {
    const prevMap = prevAliveMapRef.current;
    const newlyDefeated: string[] = [];

    for (const u of battle.units) {
      const wasAlive = prevMap.get(u.id);
      if (wasAlive === true && !u.alive) {
        newlyDefeated.push(u.id);
      }
      prevMap.set(u.id, u.alive);
    }

    if (animationsSkipped || newlyDefeated.length === 0) return;

    setFadingDefeatIds((prev) => {
      const next = new Set(prev);
      for (const id of newlyDefeated) next.add(id);
      return Array.from(next);
    });

    for (const id of newlyDefeated) {
      const existing = defeatTimersRef.current.get(id);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      const timerId = window.setTimeout(() => {
        setFadingDefeatIds((prev) => prev.filter((x) => x !== id));
        defeatTimersRef.current.delete(id);
      }, defeatFadeDurationMs + 40);
      defeatTimersRef.current.set(id, timerId);
    }
  }, [battle.units, animationsSkipped, defeatFadeDurationMs]);

  // Tighter viewBox so 4v4 fills the field well and 8v8 still fits with zero clipping
  const vw = isLandscape ? 720 : 380;
  const vh = isLandscape ? 420 : 500;
  const cx = vw / 2;
  const cy = vh / 2;

  const lanes = useMemo(
    () => buildRowLanes(isLandscape, vw, vh, battle.units, effectiveZoomedLane),
    [isLandscape, vw, vh, battle.units, effectiveZoomedLane]
  );

  const laneByKey = useMemo(() => {
    const map = new Map<string, RowLaneRect>();
    for (const lane of lanes) {
      map.set(`${lane.side}:${lane.row}`, lane);
    }
    return map;
  }, [lanes]);

  const posMap = useMemo(
    () => computeUnitPositions(battle.units, lanes, isLandscape, sizeClass),
    [battle.units, lanes, isLandscape, sizeClass]
  );

  // Include transient defeat-fade coordinates for BattleVfxOverlay explosion FX only
  // (never rendered as RadarUnitMarker ghosts or floating labels)
  const defeatPosFallbackMap = useMemo(() => {
    const map = new Map(posMap);
    for (const u of battle.units) {
      if (u.alive || map.has(u.id)) continue;
      const lane = laneByKey.get(`${u.side}:${u.row}`);
      if (!lane) continue;
      map.set(u.id, {
        x: lane.x + lane.w / 2,
        y: isLandscape
          ? lane.y + lane.h * 0.45
          : lane.y +
            PHONE_EMPTY_LANE_HEIGHT_PX +
            Math.max(24, lane.h - PHONE_EMPTY_LANE_HEIGHT_PX) * 0.44,
      });
    }
    return map;
  }, [posMap, battle.units, laneByKey, isLandscape]);

  // Detect engine-driven unit row changes and play a short compositor-only slide animation
  useEffect(() => {
    const prevMap = prevRowPosMapRef.current;
    const newSlides: RowSlideEffect[] = [];
    const slideDurationMs = Math.max(140, Math.round(320 / Math.max(1, battleSpeed)));

    for (const u of battle.units) {
      const curPos = posMap.get(u.id);
      if (!curPos) continue;
      const prev = prevMap.get(u.id);
      if (prev && prev.row !== u.row && u.alive && !animationsSkipped) {
        newSlides.push({
          id: `slide_${u.id}_${Date.now()}_${u.row}`,
          unitId: u.id,
          side: u.side,
          fromPos: prev.pos,
          toPos: curPos,
          durationMs: slideDurationMs,
        });
      }
      prevMap.set(u.id, { row: u.row, pos: curPos });
    }

    if (newSlides.length === 0) return;

    setRowSlides((prev) => [...prev, ...newSlides].slice(-8));
    for (const slide of newSlides) {
      const timerId = window.setTimeout(() => {
        setRowSlides((prev) => prev.filter((s) => s.id !== slide.id));
        rowSlideTimersRef.current.delete(slide.id);
      }, slide.durationMs + 60);
      rowSlideTimersRef.current.set(slide.id, timerId);
    }
  }, [battle.units, posMap, battleSpeed, animationsSkipped]);

  const enemyExposure = useMemo(
    () => computeRowExposure(battle.units, 'enemy'),
    [battle.units]
  );
  const allyExposure = useMemo(
    () => computeRowExposure(battle.units, 'ally'),
    [battle.units]
  );

  const aliveCountByLane = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of battle.units) {
      if (!u.alive) continue;
      const key = `${u.side}:${u.row}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [battle.units]);

  const largeLaneStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        alive: number;
        total: number;
        hpPct: number;
        shieldPct: number;
        radius: number;
        slotW: number;
      }
    >();
    if (sizeClass !== 'large') return map;

    const grouped = new Map<
      string,
      { alive: number; total: number; hp: number; maxHp: number; shield: number; maxShield: number }
    >();
    for (const u of battle.units) {
      const key = `${u.side}:${u.row}`;
      let acc = grouped.get(key);
      if (!acc) {
        acc = { alive: 0, total: 0, hp: 0, maxHp: 0, shield: 0, maxShield: 0 };
        grouped.set(key, acc);
      }
      acc.total += 1;
      if (u.alive) {
        acc.alive += 1;
        acc.hp += Math.max(0, u.hp);
        acc.shield += Math.max(0, u.shield);
      }
      acc.maxHp += Math.max(0, u.derived.maxHp);
      acc.maxShield += Math.max(0, u.derived.maxShield);
    }

    for (const lane of lanes) {
      const key = `${lane.side}:${lane.row}`;
      const acc = grouped.get(key) ?? {
        alive: 0,
        total: 0,
        hp: 0,
        maxHp: 0,
        shield: 0,
        maxShield: 0,
      };
      const hpPct =
        acc.maxHp > 0
          ? Math.max(0, Math.min(100, Math.round((acc.hp / acc.maxHp) * 100)))
          : 0;
      const shieldPct =
        acc.maxShield > 0
          ? Math.max(
              0,
              Math.min(100, Math.round((acc.shield / acc.maxShield) * 100))
            )
          : 0;
      const grid = computeLargeLaneGrid(
        isLandscape,
        lane,
        Math.max(1, acc.total)
      );
      map.set(key, {
        alive: acc.alive,
        total: acc.total,
        hpPct,
        shieldPct,
        radius: grid.radius,
        slotW: grid.slotW,
      });
    }
    return map;
  }, [sizeClass, battle.units, lanes, isLandscape]);

  const unitRingMetaMap = useMemo(() => {
    const map = new Map<
      string,
      {
        tokenRadius: number;
        ringOuterRadius: number;
        barW: number;
        showMiniChips: boolean;
        hitWidth?: number;
        hitHeight?: number;
        laneBottom?: number;
      }
    >();
    for (const u of battle.units) {
      if (sizeClass === 'large') {
        const laneKey = `${u.side}:${u.row}`;
        const lane = laneByKey.get(laneKey);
        if (lane?.isZoomStrip || lane?.isZoomed) continue;

        const stats = largeLaneStatsMap.get(laneKey);
        const baseTokenRadius = stats?.radius ?? 12;
        const tokenRadius = u.isGuardian
          ? Number((baseTokenRadius * 1.5).toFixed(1))
          : baseTokenRadius;
        const barW = stats
          ? Math.min(50, Math.max(28, Math.floor(stats.slotW - 4)))
          : 44;
        map.set(u.id, {
          tokenRadius,
          ringOuterRadius: tokenRadius,
          barW,
          showMiniChips: false,
        });
        continue;
      }

      if (!u.alive) continue;
      const laneKey = `${u.side}:${u.row}`;
      const lane = laneByKey.get(laneKey);
      const countInLane = aliveCountByLane.get(laneKey) ?? 1;
      const fit = isLandscape
        ? computeDesktopLaneFit(
            lane?.h ?? 366,
            countInLane,
            sizeClass,
            lane?.w
          )
        : null;
      const baseTokenRadius = computeLaneTokenRadius(
        isLandscape,
        lane,
        countInLane,
        battle.squadSize,
        sizeClass
      );
      const tokenRadius = u.isGuardian
        ? Number((baseTokenRadius * 1.5).toFixed(1))
        : baseTokenRadius;
      const ringOuterRadius = computeUnitRingArcs(
        u,
        tokenRadius,
        sizeClass === 'medium' ? { compactSplitOnly: true } : undefined
      ).outerRadius;
      const showMiniChips = fit
        ? fit.showMiniChips
        : shouldShowRadarMiniChips(countInLane, sizeClass);
      const barW =
        sizeClass === 'medium'
          ? isLandscape
            ? fit && fit.subColumns === 2 && lane
              ? Math.min(46, Math.max(28, Math.floor(lane.w * 0.5 - 10)))
              : 64
            : tokenRadius >= 20
            ? 56
            : 48
          : isLandscape
          ? fit && fit.subColumns === 2 && lane
            ? Math.min(64, Math.max(28, Math.floor(lane.w * 0.5 - 10)))
            : 64
          : tokenRadius >= 28
          ? 60
          : tokenRadius >= 22
          ? 56
          : 52;
      const slotRect =
        sizeClass === 'medium' && lane
          ? computeMediumSlotHitRect({
              isLandscape,
              lane,
              countInLane,
              ringOuterRadius,
              fit,
            })
          : undefined;
      map.set(u.id, {
        tokenRadius,
        ringOuterRadius,
        barW,
        showMiniChips,
        hitWidth: slotRect?.width,
        hitHeight: slotRect?.height,
        laneBottom: lane ? lane.y + lane.h : undefined,
      });
    }
    return map;
  }, [
    battle.units,
    battle.squadSize,
    laneByKey,
    aliveCountByLane,
    largeLaneStatsMap,
    isLandscape,
    sizeClass,
  ]);

  const hitSize = getRadarHitAreaSize(isLandscape);

  // Active unit and targeting actor
  const activeUnit = useMemo(
    () => battle.units.find((u) => u.id === activeUnitId) ?? null,
    [battle.units, activeUnitId]
  );

  const targetingActor = useMemo(() => {
    if (activeUnit && activeUnit.side === 'ally' && activeUnit.alive) {
      return activeUnit;
    }
    return (
      battle.units.find((u) => u.isPlayer && u.alive) ??
      battle.units.find((u) => u.side === 'ally' && u.alive) ??
      null
    );
  }, [activeUnit, battle.units]);

  const enemyValidityMap = useMemo(() => {
    const map = new Map<string, TargetValidityResult>();
    for (const unit of battle.units) {
      if (unit.side !== 'enemy') continue;
      const result = evaluateRadarTargetValidity(
        battle.units,
        targetingActor,
        unit,
        'attack'
      );
      if (
        !result.ignoresRowBlocking &&
        result.valid &&
        validBasicTargetIds.size > 0 &&
        !validBasicTargetIds.has(unit.id)
      ) {
        map.set(unit.id, {
          ...result,
          valid: false,
          blockedByRow: true,
          reason:
            enemyExposure.front === 'exposed'
              ? 'front_row_alive'
              : 'middle_row_alive',
          blockingRow: enemyExposure.front === 'exposed' ? 'front' : 'middle',
        });
      } else {
        map.set(unit.id, result);
      }
    }
    return map;
  }, [battle.units, targetingActor, validBasicTargetIds, enemyExposure]);

  const fxHitTargetIds = useMemo(() => {
    const set = new Set<string>();
    for (const u of battle.units) {
      if (u.animState === 'hit' || u.animState === 'shielded') set.add(u.id);
    }
    for (const fx of battle.fxEvents) {
      if (fx.kind === 'heal') continue;
      if (fx.toUnitIds && fx.toUnitIds.length > 0) {
        for (const id of fx.toUnitIds) {
          if (id) set.add(id);
        }
      } else {
        const toSideUnits = battle.units.filter((u) => u.side === fx.toSide);
        for (const slotIdx of fx.toSlotIndices) {
          const target = toSideUnits[slotIdx];
          if (target) set.add(target.id);
        }
      }
    }
    return set;
  }, [battle.units, battle.fxEvents]);

  const defeatFadingSet = useMemo(() => {
    const set = new Set<string>(fadingDefeatIds);
    for (const id of battle.explodedUnitIds) {
      set.add(id);
    }
    return set;
  }, [fadingDefeatIds, battle.explodedUnitIds]);

  const aliveUnitsCount = useMemo(
    () => battle.units.reduce((acc, u) => (u.alive ? acc + 1 : acc), 0),
    [battle.units]
  );
  const radarPopupScales = useMemo(
    () => computeRadarPopupScales(aliveUnitsCount, radarPopupCfg),
    [aliveUnitsCount, radarPopupCfg]
  );

  // One active floating label per alive unit, fixed 18px slot strictly ABOVE the unit ring
  const activeFloatingLabels = useMemo(() => {
    if (skipFloatingLabelsForSpeed) return [];
    const items: Array<{
      popup: FloatingPopup;
      leftPct: number;
      topPct: number;
      dyPct: number;
    }> = [];
    for (const u of battle.units) {
      if (!u.alive) continue;
      const popup = floatingQueue.activeByUnit[u.id];
      if (!popup) continue;
      const pos = posMap.get(u.id);
      if (!pos) continue;
      const ringMeta = unitRingMetaMap.get(u.id);
      const ringOuterRadius = ringMeta?.ringOuterRadius ?? (isLandscape ? 40 : 25);
      const leftPct = Number(
        Math.max(10, Math.min(90, (pos.x / Math.max(1, vw)) * 100)).toFixed(2)
      );
      const slotTopSvgY = Math.max(2, pos.y - ringOuterRadius - 21);
      const topPct = Number(
        Math.max(0.5, Math.min(88, (slotTopSvgY / Math.max(1, vh)) * 100)).toFixed(2)
      );
      const dyPct = Number(
        (((ringOuterRadius + 12) / Math.max(1, vh)) * 100).toFixed(2)
      );
      items.push({ popup, leftPct, topPct, dyPct });
    }
    return items;
  }, [
    battle.units,
    floatingQueue.activeByUnit,
    posMap,
    unitRingMetaMap,
    isLandscape,
    vw,
    vh,
    skipFloatingLabelsForSpeed,
  ]);

  const interactionRef = useRef({
    battle,
    canPlayerManualAct,
    hasSingleAllySkill,
    enemyValidityMap,
    onSelectEnemy,
    onSelectAlly,
    onInspectUnit,
    onInvalidTargetLog,
  });
  interactionRef.current = {
    battle,
    canPlayerManualAct,
    hasSingleAllySkill,
    enemyValidityMap,
    onSelectEnemy,
    onSelectAlly,
    onInspectUnit,
    onInvalidTargetLog,
  };

  const handleTokenTap = useCallback((unitId: string) => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }

    const ctx = interactionRef.current;
    const unit = ctx.battle.units.find((u) => u.id === unitId);
    if (!unit || !unit.alive) return;

    if (unit.isGuardian) {
      setTappedGuardianId((prev) => (prev === unit.id ? null : unit.id));
    } else {
      setTappedGuardianId(null);
    }

    const isEnemy = unit.side === 'enemy';
    const isEnemySelected = ctx.battle.selectedTargetId === unit.id;
    const isAllySelected = ctx.battle.selectedAllyTargetId === unit.id;

    if (isEnemy && ctx.canPlayerManualAct) {
      const validity = ctx.enemyValidityMap.get(unit.id);
      if (validity && !validity.valid) {
        ctx.onInvalidTargetLog?.(validity.reason, unit);
        return;
      }
      if (!isEnemySelected) {
        ctx.onSelectEnemy(unit.id);
        return;
      }
    }

    if (
      !isEnemy &&
      ctx.hasSingleAllySkill &&
      ctx.canPlayerManualAct &&
      !isAllySelected
    ) {
      ctx.onSelectAlly(unit.id);
      return;
    }

    ctx.onInspectUnit(unit);
  }, []);

  const handleZoomFrameInspect = useCallback((unitId: string) => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    const unit = interactionRef.current.battle.units.find(
      (u) => u.id === unitId
    );
    if (unit && unit.alive) {
      interactionRef.current.onInspectUnit(unit);
    }
  }, []);

  const handleLongPressStart = useCallback((unitId: string) => {
    longPressFiredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      const ctx = interactionRef.current;
      const unit = ctx.battle.units.find((u) => u.id === unitId);
      if (unit) ctx.onInspectUnit(unit);
    }, 420);
  }, []);

  const handleLongPressCancel = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  // Thin targeting line shown ONLY while the player is choosing a target in Manual mode.
  // Removed in Auto mode, during enemy/AI turns, and as soon as an action is confirmed/resolving.
  const manualAimLine = useMemo<ManualAimLineSpec | null>(() => {
    if (
      battle.summary ||
      autoBattleEnabled ||
      !canPlayerManualAct ||
      battle.isResolving ||
      battle.fxEvents.length > 0 ||
      !activeUnit ||
      !activeUnit.isPlayer ||
      !activeUnit.alive
    ) {
      return null;
    }

    let targetUnit: CombatUnit | null = null;

    // Priority 1: Hovered valid target during Manual selection
    if (hoveredTargetId && hoveredTargetId !== activeUnit.id) {
      const hovered = battle.units.find(
        (u) => u.id === hoveredTargetId && u.alive
      );
      if (hovered) {
        if (hovered.side === 'enemy') {
          const validity = enemyValidityMap.get(hovered.id);
          if (!validity || validity.valid) {
            targetUnit = hovered;
          }
        } else if (hasSingleAllySkill) {
          targetUnit = hovered;
        }
      }
    }

    // Priority 2: Currently selected ally (when player has single-ally support skill)
    if (!targetUnit && hasSingleAllySkill && battle.selectedAllyTargetId) {
      const allyTarget = battle.units.find(
        (u) => u.id === battle.selectedAllyTargetId && u.alive
      );
      if (allyTarget && allyTarget.id !== activeUnit.id) {
        targetUnit = allyTarget;
      }
    }

    // Priority 3: Currently selected enemy target
    if (!targetUnit && battle.selectedTargetId) {
      const enemyTarget = battle.units.find(
        (u) => u.id === battle.selectedTargetId && u.alive
      );
      if (enemyTarget) {
        targetUnit = enemyTarget;
      }
    }

    if (!targetUnit || targetUnit.id === activeUnit.id) return null;

    return {
      fromId: activeUnit.id,
      toId: targetUnit.id,
      isAllySupport: targetUnit.side === activeUnit.side,
    };
  }, [
    battle.summary,
    battle.isResolving,
    battle.fxEvents.length,
    battle.units,
    battle.selectedTargetId,
    battle.selectedAllyTargetId,
    autoBattleEnabled,
    canPlayerManualAct,
    activeUnit,
    hoveredTargetId,
    enemyValidityMap,
    hasSingleAllySkill,
  ]);

  // Compact dual-slot speech bubbles (ally/player + enemy, <= 28 chars, collision-avoiding anchor, per-slot queue, toggleable)
  const activeBubbles = useMemo(() => {
    if (!speechBubblesEnabled) return [];
    const resolveSlotUnit = (item: QueuedSpeechBubble | null) => {
      if (!item) return null;
      if (item.unitId) {
        const exact = battle.units.find(
          (u) => u.id === item.unitId && u.alive
        );
        if (exact) return exact;
        if (!item.isVoiceLog) return null;
      }
      if (item.actorIsPlayer) {
        const player = battle.units.find((u) => u.isPlayer && u.alive);
        if (player) return player;
      }
      const byName = battle.units.find(
        (u) =>
          u.side === item.slot &&
          u.alive &&
          (u.name === item.actorName ||
            displayUnitName(u, 'ally') === item.actorName)
      );
      if (byName) return byName;
      if (item.isVoiceLog) {
        return (
          battle.units.find((u) => u.side === item.slot && u.alive) ?? null
        );
      }
      return null;
    };

    const enemyNation = resolveVoiceEnemyNation(battle.voice);
    const result: Array<{
      id: string;
      slot: BubbleSlotSide;
      text: string;
      fullText: string;
      leftPct: number;
      topPct: number;
    }> = [];
    const occupied: Array<{ leftPct: number; topPct: number }> = [];

    for (const slot of ['ally', 'enemy'] as const) {
      const item = bubbleSlots[slot].active;
      const unit = resolveSlotUnit(item);
      if (!item || !unit) continue;
      const anchor = computeSpeechBubbleAnchor(
        unit.id,
        posMap,
        vw,
        vh,
        occupied
      );
      if (!anchor) continue;
      occupied.push(anchor);
      const resolvedMsg = item.rawText.includes('{enemyNation}')
        ? formatVoiceLine(item.rawText, enemyNation)
        : item.rawText;
      const text = formatSpeechBubbleText(
        unit.name,
        resolvedMsg,
        SPEECH_BUBBLE_MAX_CHARS
      );
      result.push({
        id: item.id,
        slot,
        text,
        fullText: `${unit.name}: ${resolvedMsg}`,
        leftPct: anchor.leftPct,
        topPct: anchor.topPct,
      });
    }

    return result;
  }, [
    speechBubblesEnabled,
    bubbleSlots,
    battle.units,
    battle.voice,
    posMap,
    vw,
    vh,
  ]);

  const getRowLabel = (row: CombatRow) =>
    row === 'front'
      ? t('common.frontRow')
      : row === 'middle'
      ? t('common.middleRow')
      : t('common.backRow');

  const rowBuffParts = useMemo<Record<CombatRow, string[]>>(
    () => ({
      front: getRadarLaneBuffParts(lang, formationConfig, 'front'),
      middle: getRadarLaneBuffParts(lang, formationConfig, 'middle'),
      back: getRadarLaneBuffParts(lang, formationConfig, 'back'),
    }),
    [lang, formationConfig]
  );

  const autoBadgeText = t('auto.badge');
  const shieldLabel = t('stat.shield.label');

  const zoomedLaneAliveUnits = useMemo(() => {
    if (sizeClass !== 'large' || !effectiveZoomedLane) return [];
    return battle.units
      .filter(
        (u) =>
          u.alive &&
          u.side === effectiveZoomedLane.side &&
          u.row === effectiveZoomedLane.row
      )
      .sort(
        (a, b) =>
          (a.formationCol ?? 0) - (b.formationCol ?? 0) ||
          a.id.localeCompare(b.id)
      );
  }, [battle.units, effectiveZoomedLane, sizeClass]);

  const orderedMarkerUnits = useMemo(() => {
    const isFeatured = (u: CombatUnit): boolean => {
      if (u.isPlayer) return true;
      if (activeUnitId === u.id && !battle.summary) return true;
      if (selectedUnitId === u.id) return true;
      const isEnemy = u.side === 'enemy';
      if (isEnemy && battle.selectedTargetId === u.id) return true;
      if (!isEnemy && hasSingleAllySkill && battle.selectedAllyTargetId === u.id) {
        return true;
      }
      return false;
    };

    if (sizeClass === 'large') {
      if (effectiveZoomedLane) {
        return battle.units
          .filter((u) => u.side !== effectiveZoomedLane.side)
          .sort(
            (a, b) =>
              (a.formationCol ?? 0) - (b.formationCol ?? 0) ||
              a.id.localeCompare(b.id)
          );
      }
      return [...battle.units].sort(
        (a, b) =>
          (a.formationCol ?? 0) - (b.formationCol ?? 0) ||
          a.id.localeCompare(b.id)
      );
    }
    const aliveUnits = battle.units.filter((u) => u.alive);
    if (sizeClass !== 'medium') return aliveUnits;
    const base: CombatUnit[] = [];
    const featured: CombatUnit[] = [];
    for (const u of aliveUnits) {
      if (isFeatured(u)) featured.push(u);
      else base.push(u);
    }
    return [...base, ...featured];
  }, [
    battle.units,
    battle.summary,
    battle.selectedTargetId,
    battle.selectedAllyTargetId,
    sizeClass,
    effectiveZoomedLane,
    activeUnitId,
    selectedUnitId,
    hasSingleAllySkill,
  ]);

  return (
    <div
      ref={containerRef}
      data-testid="battle-radar-container"
      data-size-class={sizeClass}
      data-zoomed-lane={
        effectiveZoomedLane
          ? `${effectiveZoomedLane.side}-${effectiveZoomedLane.row}`
          : 'none'
      }
      data-animations-skipped={animationsSkipped ? 'true' : 'false'}
      data-reduced-motion={resolvedReducedMotion ? 'true' : 'false'}
      style={{ touchAction: 'pan-y' }}
      className={
        layoutMode === 'phone-portrait'
          ? 'relative w-full aspect-[380/500] flex items-center justify-center rounded-lg border border-slate-800/90 bg-[#050A12] select-none touch-pan-y'
          : 'relative flex-1 min-w-0 w-full min-h-[420px] aspect-[12/7] flex items-center justify-center overflow-hidden rounded-lg border border-slate-800/90 bg-[#050A12] select-none touch-pan-y'
      }
    >
      {/* Main Tactical 3-Row Radar SVG — static geometry only (zero animated SVG transforms) */}
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: 'pan-y' }}
        className="w-full h-full touch-pan-y"
        role="img"
        aria-label={t('battle.viewRadar')}
      >
        <defs>
          <radialGradient id="radarBgGlow" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#0f2538" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#07111d" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#04080f" stopOpacity="1" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width={vw} height={vh} fill="url(#radarBgGlow)" />

        {STAR_DOTS.map((st, idx) => (
          <circle
            key={idx}
            cx={(st.x / 100) * vw}
            cy={(st.y / 100) * vh}
            r={st.r}
            fill="#bae6fd"
            opacity="0.3"
          />
        ))}

        {[0.34, 0.66, 0.96].map((scale, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={Math.min(vw, vh) * 0.46 * scale}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.08"
            strokeWidth="1"
            strokeDasharray={i === 1 ? '4 5' : undefined}
          />
        ))}

        {/* 3-ROW LANE BANDS — one muted 20px header line (lane name + buff) */}
        {lanes.map((lane) => {
          const exposure: RowExposureState =
            lane.side === 'enemy'
              ? enemyExposure[lane.row]
              : allyExposure[lane.row];
          const isEnemySide = lane.side === 'enemy';
          const isExposed = exposure === 'exposed';
          const isProtected = exposure === 'protected';
          const isPhoneCollapsed = Boolean(lane.isEmptyCollapsed);

          const fillColor = isExposed
            ? isEnemySide
              ? 'rgba(239, 68, 68, 0.11)'
              : 'rgba(56, 189, 248, 0.11)'
            : isProtected
            ? 'rgba(15, 23, 42, 0.62)'
            : 'rgba(15, 23, 42, 0.24)';

          const strokeColor = isExposed
            ? isEnemySide
              ? 'rgba(248, 113, 113, 0.6)'
              : 'rgba(56, 189, 248, 0.6)'
            : isProtected
            ? 'rgba(148, 163, 184, 0.42)'
            : 'rgba(51, 65, 85, 0.28)';

          const rowLabel = getRowLabel(lane.row);
          const buffParts = rowBuffParts[lane.row];
          const fullBuffText = buffParts.join(' · ');
          const largeStats =
            sizeClass === 'large'
              ? largeLaneStatsMap.get(`${lane.side}:${lane.row}`)
              : undefined;
          const isZoomed = Boolean(lane.isZoomed);
          const isZoomStrip = Boolean(lane.isZoomStrip);
          const isLargeDesktopHeader = sizeClass === 'large' && isLandscape;
          const isLargePhoneHeader = sizeClass === 'large' && !isLandscape;
          const largePhoneHeaderText = largeStats
            ? isZoomStrip
              ? `${rowLabel} · ${largeStats.alive}/${largeStats.total}`
              : !isPhoneCollapsed
              ? `${rowLabel} · ${largeStats.alive}/${largeStats.total} · HP ${largeStats.hpPct}% · ${shieldLabel} ${largeStats.shieldPct}%`
              : rowLabel
            : rowLabel;
          const fullHeaderText = isLargePhoneHeader
            ? largePhoneHeaderText
            : isPhoneCollapsed
            ? rowLabel
            : [rowLabel, ...(fullBuffText ? [fullBuffText] : [])].join(' · ');
          const headerText = isLargePhoneHeader
            ? largePhoneHeaderText
            : formatRadarLaneHeaderText(
                rowLabel,
                buffParts,
                lane.w,
                isPhoneCollapsed
              );
          const headerHeight =
            isLargeDesktopHeader && !isZoomStrip
              ? LARGE_DESKTOP_HEADER_HEIGHT_PX
              : PHONE_EMPTY_LANE_HEIGHT_PX;
          const canTapLargeHeader =
            sizeClass === 'large' &&
            !battle.summary &&
            Boolean(largeStats && (largeStats.alive > 0 || isZoomed));

          return (
            <g
              key={`${lane.side}-${lane.row}`}
              data-row-band={`${lane.side}-${lane.row}`}
              data-row-state={exposure}
              data-lane-collapsed={isPhoneCollapsed ? 'true' : 'false'}
              data-lane-zoomed={isZoomed ? 'true' : 'false'}
              data-zoom-strip={isZoomStrip ? 'true' : 'false'}
            >
              <rect
                x={lane.x}
                y={lane.y}
                width={lane.w}
                height={lane.h}
                rx="6"
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={isExposed ? '1.6' : '1'}
                strokeDasharray={
                  isProtected || exposure === 'empty' ? '4 4' : undefined
                }
              />
              {isLargeDesktopHeader && isZoomStrip && largeStats ? (
                <foreignObject
                  x={lane.x}
                  y={lane.y}
                  width={lane.w}
                  height={lane.h}
                >
                  <div
                    data-testid={`radar-lane-header-${lane.side}-${lane.row}`}
                    data-zoom-strip="true"
                    role={canTapLargeHeader ? 'button' : undefined}
                    tabIndex={canTapLargeHeader ? 0 : undefined}
                    title={`${rowLabel} · ${largeStats.alive}/${largeStats.total}`}
                    onClick={
                      canTapLargeHeader
                        ? () => handleToggleZoomLane(lane.side, lane.row)
                        : undefined
                    }
                    onKeyDown={
                      canTapLargeHeader
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleToggleZoomLane(lane.side, lane.row);
                            }
                          }
                        : undefined
                    }
                    className={`w-full h-full flex items-center justify-center font-mono-nums ${
                      canTapLargeHeader ? 'cursor-pointer hover:bg-slate-800/40' : ''
                    }`}
                  >
                    <span
                      data-testid={`radar-lane-count-${lane.side}-${lane.row}`}
                      className="text-[9px] font-bold text-slate-300 leading-none text-center whitespace-nowrap"
                    >
                      {largeStats.alive}/{largeStats.total}
                    </span>
                  </div>
                </foreignObject>
              ) : (
                <foreignObject
                  x={lane.x + 4}
                  y={lane.y}
                  width={Math.max(32, lane.w - 8)}
                  height={headerHeight}
                >
                  {isLargeDesktopHeader && largeStats ? (
                    <div
                      data-testid={`radar-lane-header-${lane.side}-${lane.row}`}
                      data-lane-zoomed={isZoomed ? 'true' : 'false'}
                      role={canTapLargeHeader ? 'button' : undefined}
                      tabIndex={canTapLargeHeader ? 0 : undefined}
                      title={`${rowLabel} · ${largeStats.alive}/${largeStats.total} · HP ${largeStats.hpPct}% · ${shieldLabel} ${largeStats.shieldPct}%`}
                      onClick={
                        canTapLargeHeader
                          ? () => handleToggleZoomLane(lane.side, lane.row)
                          : undefined
                      }
                      onKeyDown={
                        canTapLargeHeader
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleToggleZoomLane(lane.side, lane.row);
                              }
                            }
                          : undefined
                      }
                      style={{ height: `${headerHeight}px` }}
                      className={`w-full px-1 py-0.5 flex flex-col justify-center font-mono-nums leading-tight ${
                        canTapLargeHeader ? 'cursor-pointer' : ''
                      } ${
                        isExposed
                          ? isEnemySide
                            ? 'text-red-300/90'
                            : 'text-sky-300/90'
                          : 'text-slate-300/90'
                      }`}
                    >
                      <div className="w-full flex items-center justify-center gap-1">
                        <span className="text-[10px] font-semibold truncate">
                          {rowLabel}
                        </span>
                        {isZoomed && (
                          <button
                            type="button"
                            data-testid="radar-zoom-exit"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomedLane(null);
                            }}
                            className="shrink-0 px-1.5 py-0 rounded border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500/35 text-[9px] font-bold text-sky-200 leading-[13px] cursor-pointer"
                          >
                            {t('radar.zoomAll')}
                          </button>
                        )}
                      </div>
                      <div className="w-full flex items-center gap-1 mt-0.5">
                        <span
                          data-testid={`radar-lane-count-${lane.side}-${lane.row}`}
                          className="shrink-0 text-[9.5px] font-bold text-slate-200"
                        >
                          {largeStats.alive}/{largeStats.total}
                        </span>
                        <div
                          data-testid={`radar-lane-hp-bar-${lane.side}-${lane.row}`}
                          className="h-[3px] flex-1 rounded-full bg-slate-800/90 overflow-hidden"
                        >
                          <div
                            className="h-full bg-emerald-400"
                            style={{ width: `${largeStats.hpPct}%` }}
                          />
                        </div>
                        <div
                          data-testid={`radar-lane-shield-bar-${lane.side}-${lane.row}`}
                          className="h-[3px] flex-1 rounded-full bg-slate-800/90 overflow-hidden"
                        >
                          <div
                            className="h-full bg-sky-400"
                            style={{ width: `${largeStats.shieldPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      data-testid={`radar-lane-header-${lane.side}-${lane.row}`}
                      data-lane-zoomed={isZoomed ? 'true' : 'false'}
                      data-zoom-strip={isZoomStrip ? 'true' : 'false'}
                      role={canTapLargeHeader ? 'button' : undefined}
                      tabIndex={canTapLargeHeader ? 0 : undefined}
                      title={fullHeaderText}
                      onClick={
                        canTapLargeHeader
                          ? () => handleToggleZoomLane(lane.side, lane.row)
                          : undefined
                      }
                      onKeyDown={
                        canTapLargeHeader
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleToggleZoomLane(lane.side, lane.row);
                              }
                            }
                          : undefined
                      }
                      style={{
                        height: `${PHONE_EMPTY_LANE_HEIGHT_PX}px`,
                        lineHeight: `${PHONE_EMPTY_LANE_HEIGHT_PX}px`,
                      }}
                      className={`w-full h-[20px] leading-[20px] px-1 flex items-center gap-1 text-[10px] font-mono-nums truncate ${
                        canTapLargeHeader ? 'cursor-pointer' : ''
                      } ${
                        isLandscape
                          ? 'justify-center text-center'
                          : 'justify-between text-left'
                      } ${
                        isPhoneCollapsed
                          ? 'text-slate-500/85'
                          : isExposed
                          ? isEnemySide
                            ? 'text-red-300/90'
                            : 'text-sky-300/90'
                          : 'text-slate-400/85'
                      }`}
                    >
                      <span className="truncate font-semibold">{headerText}</span>
                      {isZoomed && (
                        <button
                          type="button"
                          data-testid="radar-zoom-exit"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomedLane(null);
                          }}
                          className="shrink-0 px-1.5 py-0 rounded border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500/35 text-[9px] font-bold text-sky-200 leading-[14px] cursor-pointer"
                        >
                          {t('radar.zoomAll')}
                        </button>
                      )}
                    </div>
                  )}
                </foreignObject>
              )}
              {sizeClass === 'large' && isZoomed && (() => {
                const bodyX = lane.x + 4;
                const bodyY = lane.y + headerHeight + 2;
                const bodyW = Math.max(32, lane.w - 8);
                const bodyH = Math.max(24, lane.h - headerHeight - 4);
                const zoomCols = isLandscape
                  ? lane.w < 240
                    ? 1
                    : 2
                  : lane.w < 320
                  ? 1
                  : 2;
                return (
                  <foreignObject
                    data-testid={`radar-zoom-body-${lane.side}-${lane.row}`}
                    x={bodyX}
                    y={bodyY}
                    width={bodyW}
                    height={bodyH}
                  >
                    <div
                      data-testid={`radar-zoom-scroll-${lane.side}-${lane.row}`}
                      aria-label={t('radar.zoomFramesAria')}
                      style={{ height: `${bodyH}px`, touchAction: 'pan-y' }}
                      className="w-full overflow-y-auto overflow-x-hidden"
                    >
                      <div
                        data-testid={`radar-zoom-grid-${lane.side}-${lane.row}`}
                        data-grid-cols={zoomCols}
                        style={{
                          gridTemplateColumns: `repeat(${zoomCols}, minmax(0, 1fr))`,
                          gap: '4px',
                        }}
                        className="grid w-full min-w-0 p-0.5 content-start"
                      >
                        {zoomedLaneAliveUnits.map((unit) => {
                          const isEnemy = unit.side === 'enemy';
                          const isTargeted =
                            (isEnemy && battle.selectedTargetId === unit.id) ||
                            (!isEnemy &&
                              hasSingleAllySkill &&
                              battle.selectedAllyTargetId === unit.id);
                          const canTarget = isEnemy
                            ? canPlayerManualAct && unit.alive
                            : canPlayerManualAct &&
                              unit.alive &&
                              hasSingleAllySkill;
                          const frontBlocked =
                            isEnemy &&
                            Boolean(
                              enemyValidityMap.get(unit.id)?.blockedByRow
                            );
                          const { buffCount, debuffCount } =
                            countUnitBuffDebuff(unit.statuses);
                          return (
                            <BattleUnitFrame
                              key={unit.id}
                              unitId={unit.id}
                              name={unit.name}
                              level={unit.level}
                              classId={unit.classId}
                              side={unit.side}
                              isPlayer={unit.isPlayer}
                              isBoss={Boolean(unit.isBoss)}
                              isGuardian={Boolean(unit.isGuardian)}
                              displayClassLabel={unit.displayClassLabel}
                              guardianAttackCount={unit.guardianAttackCount}
                              guardianOverlordMode={unit.guardianOverlordMode}
                              round={battle.round}
                              alive={unit.alive}
                              hp={unit.hp}
                              maxHp={unit.derived.maxHp}
                              shield={unit.shield}
                              maxShield={unit.derived.maxShield}
                              sp={unit.sp}
                              maxSp={unit.derived.maxSp}
                              buffCount={buffCount}
                              debuffCount={debuffCount}
                              isActiveTurn={
                                activeUnitId === unit.id && !battle.summary
                              }
                              isTargeted={isTargeted}
                              isSelected={selectedUnitId === unit.id}
                              canTarget={canTarget}
                              frontBlocked={frontBlocked}
                              isStealthed={hasStatus(unit, 'stealth')}
                              onSelectUnit={handleTokenTap}
                              onInspectUnit={handleZoomFrameInspect}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </foreignObject>
                );
              })()}
            </g>
          );
        })}

        {/* Center Frontline Divider */}
        {isLandscape ? (
          <line
            x1={cx}
            y1="46"
            x2={cx}
            y2={vh - 8}
            stroke="#f59e0b"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="6 5"
          />
        ) : (
          <line
            x1="8"
            y1={44 + (vh - 52) / 2}
            x2={vw - 8}
            y2={44 + (vh - 52) / 2}
            stroke="#f59e0b"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="6 5"
          />
        )}

        {/* UNIT MARKERS: RadarBlip in large class (zoomed lane renders BattleUnitFrame foreignObject grid) */}
        {orderedMarkerUnits.map((unit) => {
          const isUnitInZoomedLane = Boolean(
            effectiveZoomedLane &&
              unit.side === effectiveZoomedLane.side &&
              unit.row === effectiveZoomedLane.row
          );
          if (sizeClass === 'large' && isUnitInZoomedLane) return null;
          const renderAsMedium = sizeClass === 'medium';
          const renderAsBlip = sizeClass === 'large' && !isUnitInZoomedLane;

          if (renderAsBlip) {
            const pos = posMap.get(unit.id);
            const ringMeta = unitRingMetaMap.get(unit.id);
            if (!pos || !ringMeta) return null;

            const isEnemy = unit.side === 'enemy';
            const isActive =
              unit.alive && activeUnitId === unit.id && !battle.summary;
            const isTargeted =
              unit.alive &&
              ((isEnemy && battle.selectedTargetId === unit.id) ||
                (!isEnemy &&
                  hasSingleAllySkill &&
                  battle.selectedAllyTargetId === unit.id));
            const isSelectedUnit = unit.alive && selectedUnitId === unit.id;

            const guardianModeLabel = unit.isGuardian
              ? getGuardianOverlordModeName(
                  unit.guardianOverlordMode,
                  capitalGuardianCfg
                )
              : null;

            let blipHasBuff = false;
            let blipHasDebuff = false;
            if (unit.alive && unit.statuses.length > 0) {
              for (const st of unit.statuses) {
                const row = getCatalogRowForActiveStatus(st, iconMods);
                const kind = getStatusVisualKind(st, row);
                if (kind === 'buff') blipHasBuff = true;
                else if (kind === 'debuff') blipHasDebuff = true;
                if (blipHasBuff && blipHasDebuff) break;
              }
            }

            return (
              <RadarBlip
                key={unit.id}
                id={unit.id}
                name={unit.name}
                shortName={formatShortUnitName(unit.name, 8)}
                shape={getMarkerShape(unit)}
                alive={unit.alive}
                isPlayer={unit.isPlayer}
                side={unit.side}
                guardianMode={unit.guardianOverlordMode}
                guardianModeLabel={guardianModeLabel}
                x={pos.x}
                y={pos.y}
                radius={ringMeta.tokenRadius}
                hp={unit.hp}
                maxHp={unit.derived.maxHp}
                shield={unit.shield}
                maxShield={unit.derived.maxShield}
                isActor={isActive}
                isSelected={isSelectedUnit}
                isTargeted={isTargeted}
                isHovered={hoveredTargetId === unit.id}
                hasBuff={blipHasBuff}
                hasDebuff={blipHasDebuff}
                reducedMotion={vfxConfig.reducedMotion || animationsSkipped}
                shieldLabel={shieldLabel}
                nameTagWidth={ringMeta.barW}
                onHover={setHoveredTargetId}
                onTap={handleTokenTap}
                onLongPressStart={handleLongPressStart}
                onLongPressCancel={handleLongPressCancel}
              />
            );
          }

          if (!unit.alive) return null;
          const pos = posMap.get(unit.id);
          const ringMeta = unitRingMetaMap.get(unit.id);
          if (!pos || !ringMeta) return null;

          const isEnemy = unit.side === 'enemy';
          const isActive = activeUnitId === unit.id && !battle.summary;
          const isTargeted =
            (isEnemy && battle.selectedTargetId === unit.id) ||
            (!isEnemy &&
              hasSingleAllySkill &&
              battle.selectedAllyTargetId === unit.id);
          const isSelectedUnit = selectedUnitId === unit.id;
          const showNamePlate =
            Boolean(unit.isGuardian) ||
            !renderAsMedium ||
            unit.isPlayer ||
            isActive ||
            isSelectedUnit ||
            isTargeted;
          const guardianModeLabel = unit.isGuardian
            ? getGuardianOverlordModeName(
                unit.guardianOverlordMode,
                capitalGuardianCfg
              )
            : null;
          const guardianModeAccent = unit.isGuardian
            ? getGuardianModeAccentColor(unit.guardianOverlordMode)
            : null;

          const validity = isEnemy
            ? enemyValidityMap.get(unit.id)
            : undefined;
          const isBlockedByRow = Boolean(
            isEnemy && validity?.blockedByRow
          );

          const facingAngle = isLandscape
            ? isEnemy
              ? -90
              : 90
            : isEnemy
            ? 180
            : 0;

          const hoverTooltip = `${unit.name} (${
            unit.isGuardian
              ? getGuardianClassLabel(unit, lang)
              : getClassName(lang, unit.classId)
          }) · ${getRowLabel(unit.row)} · HP ${unit.hp}/${
            unit.derived.maxHp
          } · SHD ${unit.shield}/${unit.derived.maxShield} · SP ${unit.sp}/${
            unit.derived.maxSp
          }${
            unit.statuses.length > 0
              ? ` · ${unit.statuses
                  .map((s) => formatStatusTooltip(s, unit))
                  .join(', ')}`
              : ''
          }`;

          return (
            <RadarUnitMarker
              key={unit.id}
              unit={unit}
              lang={lang}
              badgeLayout={statusSettings.badgeLayout}
              iconMods={iconMods}
              sizeClass={renderAsMedium ? 'medium' : sizeClass}
              x={pos.x}
              y={pos.y}
              tokenRadius={ringMeta.tokenRadius}
              hitSize={hitSize}
              hitWidth={ringMeta.hitWidth}
              hitHeight={ringMeta.hitHeight}
              barW={ringMeta.barW}
              showMiniChips={ringMeta.showMiniChips}
              showNamePlate={showNamePlate}
              laneBottom={ringMeta.laneBottom}
              facingAngle={facingAngle}
              isActive={isActive}
              isTargeted={isTargeted}
              isSelected={isSelectedUnit}
              isBlockedByRow={isBlockedByRow}
              autoBattleEnabled={autoBattleEnabled}
              animationsSkipped={animationsSkipped}
              hoverTooltip={hoverTooltip}
              autoBadgeText={autoBadgeText}
              guardianLabel={t('guardian.radarLabel')}
              guardianModeLabel={guardianModeLabel}
              guardianModeAccent={guardianModeAccent}
              formatStatusTooltip={formatStatusTooltip}
              onMarkerRef={registerMarkerRef}
              onHoverUnit={setHoveredTargetId}
              onTap={handleTokenTap}
              onLongPressStart={handleLongPressStart}
              onLongPressCancel={handleLongPressCancel}
            />
          );
        })}
      </svg>

      {/* Firefox-Safe HTML Visual Effects Overlay (translate3d + opacity only; zero animated SVG transforms) */}
      <BattleVfxOverlay
        battle={battle}
        containerRef={containerRef}
        markerElementsRef={markerElementsRef}
        svgPosMap={defeatPosFallbackMap}
        vw={vw}
        vh={vh}
        battleSpeed={battleSpeed}
        vfxConfig={vfxConfig}
        playerWeaponId={playerWeaponId}
        manualAimLine={manualAimLine}
        hitFlashUnitIds={fxHitTargetIds}
        defeatFadingUnitIds={defeatFadingSet}
        rowSlides={rowSlides}
        renderedPopupCount={
          vfxConfig.showFloatingNumbers ? activeFloatingLabels.length : 0
        }
        effectsDebugEnabled={effectiveDebugEnabled}
        osReducedMotion={osReducedMotion}
        autoReducedNoticeVisible={autoReducedNoticeVisible}
      />

      {/* Collapsible Tactical Legend (closed by default, persisted in localStorage) */}
      <div
        data-testid="radar-legend-wrapper"
        className={`absolute top-1.5 right-1.5 flex flex-col items-end ${
          layoutMode === 'phone-portrait' ? 'z-20' : 'z-30'
        }`}
      >
        <button
          type="button"
          data-testid="radar-legend-toggle"
          aria-expanded={legendOpen}
          aria-controls="radar-legend-panel"
          aria-label={t('radar.legendToggle')}
          title={t('radar.legendToggle')}
          onClick={toggleLegend}
          className={
            layoutMode === 'phone-portrait'
              ? 'z-20 h-8 w-8 min-h-[32px] min-w-[32px] p-0 rounded-lg border border-slate-700/90 bg-[#08101c]/92 hover:bg-slate-800/95 text-slate-200 inline-flex items-center justify-center shadow-md cursor-pointer'
              : 'min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-slate-700/90 bg-[#08101c]/92 hover:bg-slate-800/95 text-slate-200 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer'
          }
        >
          {legendOpen ? (
            <X className="w-4 h-4 text-slate-300 shrink-0" />
          ) : (
            <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          {layoutMode !== 'phone-portrait' && (
            <span className="whitespace-nowrap">{t('radar.legendToggle')}</span>
          )}
        </button>

        {legendOpen && (
          <div
            id="radar-legend-panel"
            data-testid="radar-legend-panel"
            className="mt-1.5 w-[248px] max-w-[calc(100vw-2rem)] rounded-lg border border-slate-700/90 bg-[#070E1A]/96 p-2.5 shadow-xl text-[12px] text-slate-200 space-y-2"
          >
            <div className="font-semibold text-slate-100 border-b border-slate-800 pb-1">
              {t('radar.legendTitle')}
            </div>

            <div className="space-y-1.5 leading-snug">
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
                  <circle cx="9" cy="9" r="6.5" fill="rgba(254,240,138,0.16)" stroke="#fef08a" strokeWidth="2" />
                </svg>
                <span>{t('radar.legendActing')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
                  <circle cx="9" cy="9" r="6" fill="none" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="3 2" />
                  <path d="M 4 9 H 13 M 10 6 L 13.5 9 L 10 12" fill="none" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{t('radar.legendTarget')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
                  <circle cx="9" cy="9" r="7" fill="#090f1a" stroke="#fbbf24" strokeWidth="1.3" />
                  <path d="M 6.8 8.5 V 7 A 2.2 2.2 0 0 1 11.2 7 V 8.5" fill="none" stroke="#fbbf24" strokeWidth="1.2" />
                  <rect x="5.8" y="8.5" width="6.4" height="4.6" rx="1" fill="#fbbf24" />
                </svg>
                <span>{t('radar.legendLocked')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
                  <polygon points="9,2 15,5.5 15,12.5 9,16 3,12.5 3,5.5" fill="#0a1622" stroke="#22c55e" strokeWidth="1.6" />
                </svg>
                <span>{t('radar.legendAllyShape')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
                  <polygon points="9,2 16,9 9,16 2,9" fill="#140b12" stroke="#ef4444" strokeWidth="1.6" />
                </svg>
                <span>{t('radar.legendEnemyShape')}</span>
              </div>

              <div
                data-testid="radar-legend-split-ring"
                className="flex items-center gap-2 pt-0.5 border-t border-slate-800/90"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" className="shrink-0">
                  <circle cx="10" cy="10" r="4.6" fill="#070d17" />
                  <circle
                    data-testid="radar-legend-sp-ring"
                    cx="10"
                    cy="10"
                    r="5.2"
                    fill="none"
                    stroke="#3a2a0c"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="10"
                    cy="10"
                    r="5.2"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                    strokeDasharray="24.5 32.7"
                    transform="rotate(-90 10 10)"
                  />
                  <path d="M 10 17.8 A 7.8 7.8 0 0 1 10 2.2" fill="none" stroke="rgba(26,46,36,0.85)" strokeWidth="2.1" />
                  <path d="M 10 17.8 A 7.8 7.8 0 0 1 4.8 4.2" fill="none" stroke="#22c55e" strokeWidth="2.1" />
                  <path d="M 10 17.8 A 7.8 7.8 0 0 0 10 2.2" fill="none" stroke="rgba(20,44,72,0.85)" strokeWidth="2.1" />
                  <path d="M 10 17.8 A 7.8 7.8 0 0 0 16.8 6.1" fill="none" stroke="#38bdf8" strokeWidth="2.1" />
                  <line x1="10" y1="1.1" x2="10" y2="3.7" stroke="#f8fafc" strokeWidth="1" />
                  <line x1="10" y1="16.3" x2="10" y2="18.9" stroke="#f8fafc" strokeWidth="1" />
                </svg>
                <span>{t('radar.legendRings')}</span>
              </div>

              <div
                data-testid="radar-legend-low-hp"
                className="flex items-center gap-2"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" className="shrink-0">
                  <path d="M 10 17.5 A 7.5 7.5 0 0 1 10 2.5" fill="none" stroke="rgba(127,29,29,0.55)" strokeWidth="2.6" />
                  <path d="M 10 17.5 A 7.5 7.5 0 0 1 3.5 13.8" fill="none" stroke="#ef4444" strokeWidth="2.6" />
                  <path d="M 10 17.5 A 7.5 7.5 0 0 0 10 2.5" fill="none" stroke="rgba(20,44,72,0.55)" strokeWidth="2.6" />
                  <line x1="10" y1="1.2" x2="10" y2="4.2" stroke="#f8fafc" strokeWidth="1" />
                  <line x1="10" y1="15.8" x2="10" y2="18.8" stroke="#f8fafc" strokeWidth="1" />
                </svg>
                <span>{t('radar.legendLowHp')}</span>
              </div>

              <div className="space-y-1.5 pt-0.5 border-t border-slate-800/90">
                <div className="flex items-center gap-2">
                  <CatalogIcon
                    row={getCatalogRow('BF02', iconMods) ?? null}
                    size="sm"
                    badgeLayout={statusSettings.badgeLayout}
                    showBadges={false}
                  />
                  <span>{t('radar.legendBuff')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CatalogIcon
                    row={getCatalogRow('DB05', iconMods) ?? null}
                    size="sm"
                    badgeLayout={statusSettings.badgeLayout}
                    showBadges={false}
                  />
                  <span>{t('radar.legendDebuff')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CatalogIcon
                    row={getCatalogRow('BF09', iconMods) ?? null}
                    size="sm"
                    badgeLayout={statusSettings.badgeLayout}
                    stacks={2}
                    allowStack={true}
                    turnsLeft={null}
                    showArrowBadge={false}
                  />
                  <span>{t('radar.legendStack')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CatalogIcon
                    row={getCatalogRow('DT01', iconMods) ?? null}
                    size="sm"
                    badgeLayout={statusSettings.badgeLayout}
                    turnsLeft={2}
                    showArrowBadge={false}
                  />
                  <span>{t('radar.legendTurns')}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-0.5 border-t border-slate-800/90">
                <svg width="18" height="14" viewBox="0 0 18 14" className="shrink-0">
                  <rect x="1" y="2" width="16" height="10" rx="2" fill="rgba(239,68,68,0.16)" stroke="#f87171" strokeWidth="1.5" />
                </svg>
                <span>{t('radar.legendExposed')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="14" viewBox="0 0 18 14" className="shrink-0">
                  <rect x="1" y="2" width="16" height="10" rx="2" fill="rgba(15,23,42,0.65)" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 2" />
                </svg>
                <span>{t('radar.legendProtected')}</span>
              </div>

              <div className="flex items-center gap-2">
                <svg width="18" height="14" viewBox="0 0 18 14" className="shrink-0">
                  <rect x="1" y="2" width="16" height="10" rx="2" fill="rgba(15,23,42,0.25)" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
                </svg>
                <span>{t('radar.legendEmpty')}</span>
              </div>

              <div className="text-[12px] text-slate-400 pt-0.5 border-t border-slate-800/90">
                {t('radar.legendLongRange')} · {t('radar.legendDown')}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Per-Unit Queued Floating Labels (1 active per alive unit at a time, 18px fixed slot above ring, clipped inside radar box) */}
      {vfxConfig.showFloatingNumbers && activeFloatingLabels.length > 0 && (
        <div
          data-testid="radar-popups-layer"
          className="pointer-events-none absolute inset-0 overflow-hidden z-30"
        >
          {activeFloatingLabels.map((item) => {
            const isSmall =
              isCompactPopupTone(item.popup.tone) &&
              !isSpPopupText(item.popup.text);
            const display = parseCardPopupDisplay(item.popup, lang);
            const iconPx = isSmall
              ? 11
              : item.popup.tone === 'crit'
              ? 13
              : 12;
            const animClass = vfxConfig.reducedMotion
              ? 'anim-radar-popup-reduced'
              : 'anim-radar-popup-flight';
            return (
              <div
                key={item.popup.id}
                data-testid="damage-popup"
                data-unit-id={item.popup.unitId}
                data-slot-height="18"
                data-popup-compact={isSmall ? 'true' : 'false'}
                style={
                  {
                    left: `${item.leftPct}%`,
                    top: `${item.topPct}%`,
                    height: '18px',
                    lineHeight: '18px',
                    transformOrigin: 'center bottom',
                    transform: `translateX(-50%) scale(${radarPopupScales.finalScale})`,
                    '--radar-pop-top': `${item.topPct}%`,
                    '--radar-pop-dy': `${item.dyPct}%`,
                    '--radar-pop-start-scale': `${radarPopupScales.startScale}`,
                    '--radar-pop-end-scale': `${radarPopupScales.finalScale}`,
                    animationDuration: vfxConfig.reducedMotion
                      ? '160ms'
                      : `${radarPopupCfg.flightMs}ms`,
                  } as CSSProperties
                }
                className={`absolute h-[18px] leading-[18px] px-1.5 rounded bg-[#050a12]/90 inline-flex items-center justify-center gap-0.5 font-display font-bold tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap ${animClass} ${
                  isSmall
                    ? 'text-[11px]'
                    : item.popup.tone === 'crit'
                    ? 'text-[13px]'
                    : 'text-[12px]'
                } ${getPopupColorClass(item.popup.tone, item.popup.text)}`}
              >
                {display.arrow === 'up' && <span aria-hidden="true">↑</span>}
                {display.arrow === 'down' && <span aria-hidden="true">↓</span>}
                {display.segments.map((seg, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-0.5 ${
                      seg.colorClass ?? ''
                    }`}
                  >
                    {seg.iconKind && (
                      <span
                        data-testid="card-popup-icon"
                        data-popup-icon-kind={seg.iconKind}
                        className="material-symbols-outlined leading-none select-none shrink-0"
                        style={{ fontSize: `${iconPx}px` }}
                        aria-hidden="true"
                      >
                        {getCardPopupSymbol(seg.iconKind, iconMods)}
                      </span>
                    )}
                    <span>
                      {sizeClass === 'large'
                        ? formatCompactFloatingNumberText(seg.text)
                        : seg.text}
                    </span>
                    {seg.trailingIconKind && (
                      <span
                        data-testid="card-popup-icon"
                        data-popup-icon-kind={seg.trailingIconKind}
                        data-popup-icon-role="trailing"
                        className={`material-symbols-outlined leading-none select-none shrink-0 ${
                          seg.trailingColorClass ?? ''
                        }`}
                        style={{
                          fontSize: `${
                            seg.trailingSmall ? Math.max(9, iconPx - 2) : iconPx
                          }px`,
                        }}
                        aria-hidden="true"
                      >
                        {getCardPopupSymbol(seg.trailingIconKind, iconMods)}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Compact Single-Line Unit Speech Bubbles (ally/player + enemy slots, <= 28 chars, collision-avoiding, 1.5s auto-hide, toggleable) */}
      {activeBubbles.map((bubble) => (
        <div
          key={bubble.slot}
          data-testid="radar-speech-bubble"
          data-side={bubble.slot}
          title={bubble.fullText}
          style={{
            left: `${bubble.leftPct}%`,
            top: `${bubble.topPct}%`,
          }}
          className="pointer-events-none absolute z-30 -translate-x-1/2 max-w-[205px] rounded-md border border-sky-400/65 bg-[#071322]/94 px-2 py-0.5 shadow-md flex items-center gap-1 whitespace-nowrap"
        >
          <Radio className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
          <span
            data-testid="radar-speech-bubble-text"
            className="text-[12px] leading-tight font-medium text-sky-100 truncate"
          >
            {bubble.text}
          </span>
        </div>
      ))}

      {/* Guardian Radar Detail Box (popover on desktop/hover, BottomSheet on phone) */}
      {(() => {
        const activeDetailId = tappedGuardianId ?? hoveredTargetId;
        const detailGuardian = activeDetailId
          ? battle.units.find((u) => u.id === activeDetailId && u.isGuardian)
          : undefined;
        if (!detailGuardian) return null;

        const hpPct =
          detailGuardian.derived.maxHp > 0
            ? Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    (Math.max(0, detailGuardian.hp) / detailGuardian.derived.maxHp) *
                      100
                  )
                )
              )
            : 0;
        const shdPct =
          detailGuardian.derived.maxShield > 0
            ? Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    (Math.max(0, detailGuardian.shield) /
                      detailGuardian.derived.maxShield) *
                      100
                  )
                )
              )
            : 0;
        const spPct =
          detailGuardian.derived.maxSp > 0
            ? Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    (Math.max(0, detailGuardian.sp) / detailGuardian.derived.maxSp) *
                      100
                  )
                )
              )
            : 0;
        const guardianClassText = getGuardianClassLabel(detailGuardian, lang);
        const guardianSymbol = getGuardianClassSymbol(iconMods);
        const chips = buildGuardianChips(
          detailGuardian,
          battle.round,
          capitalGuardianCfg,
          lang
        );

        const detailContent = (
          <div
            data-testid="radar-guardian-detail-content"
            className="space-y-2 text-[12px] text-slate-200"
          >
            <div className="flex items-center gap-1.5 text-slate-300 font-mono-nums">
              <span
                className="material-symbols-outlined text-[15px] leading-none text-sky-300 select-none shrink-0"
                aria-hidden="true"
              >
                {guardianSymbol}
              </span>
              <span>
                {guardianClassText} · {t('common.levelShort')}
                {detailGuardian.level}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono-nums text-[12px]">
              <div className="rounded border border-emerald-500/40 bg-emerald-950/35 px-1.5 py-1 text-center text-emerald-200">
                {t('guardian.detail.hpPct', { pct: hpPct })}
              </div>
              <div className="rounded border border-sky-500/40 bg-sky-950/35 px-1.5 py-1 text-center text-sky-200">
                {t('guardian.detail.shieldPct', { pct: shdPct })}
              </div>
              <div className="rounded border border-amber-500/40 bg-amber-950/35 px-1.5 py-1 text-center text-amber-200">
                {t('guardian.detail.spPct', { pct: spPct })}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              {chips.map((chip) => (
                <div
                  key={chip.kind}
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    chip.kind === 'overlord'
                      ? chip.mode === 'god'
                        ? 'border-slate-100/80 bg-slate-100/15 text-white'
                        : chip.mode === 'golden'
                        ? 'border-amber-400/80 bg-amber-500/15 text-amber-200'
                        : 'border-slate-300/80 bg-slate-300/15 text-slate-100'
                      : chip.kind === 'frenzy'
                      ? 'border-orange-400/60 bg-orange-950/50 text-orange-200'
                      : 'border-sky-400/55 bg-sky-950/50 text-sky-200'
                  }`}
                >
                  {chip.text}
                </div>
              ))}
            </div>
          </div>
        );

        if (!isLandscape) {
          return (
            <BottomSheet
              open={true}
              onClose={() => {
                setTappedGuardianId(null);
                setHoveredTargetId(null);
              }}
              title={detailGuardian.name}
              subtitle={`${guardianClassText} · ${t('common.levelShort')}${detailGuardian.level}`}
              testId="radar-guardian-detail"
            >
              {detailContent}
            </BottomSheet>
          );
        }

        return (
          <div
            data-testid="radar-guardian-detail"
            className={`${
              tappedGuardianId ? 'pointer-events-auto' : 'pointer-events-none'
            } absolute top-2 left-2 z-40 w-[264px] max-w-[calc(100%-1rem)] rounded-lg border border-slate-600/90 bg-[#070E1A]/96 p-2.5 shadow-2xl space-y-2`}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-1.5">
              <span className="text-[13px] font-bold text-slate-100 leading-tight break-words min-w-0">
                {detailGuardian.name}
              </span>
              {tappedGuardianId && (
                <button
                  type="button"
                  onClick={() => setTappedGuardianId(null)}
                  aria-label={t('guardian.detail.close')}
                  className="min-w-[28px] min-h-[28px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {detailContent}
          </div>
        );
      })()}
    </div>
  );
}
