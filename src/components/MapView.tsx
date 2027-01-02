import { BtnIcon } from './BtnIcon';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type WheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  FastForward,
  Info,
  Lock,
  Maximize2,
  Rocket,
  Route,
  ScrollText,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Star,
  Swords,
  UserPlus,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MECH_CLASS_LIST } from '../data/classes';
import { DROP_CONFIG } from '../data/items';
import {
  getActiveMap,
  getMapNodes,
  getSectorById,
  getTokenShapeForBaseType,
  MAP_LANES,
  SECTORS_CATALOG,
} from '../data/maps';
import { ENEMY_ARCHETYPE_DEFS } from '../data/pilots';
import {
  calculateSingleEnemyReward,
  getEnemyArchetypeRoster,
} from '../engine/combat';
import { clampEnemyLevel, getEnemyLevelBand } from '../engine/enemyLevel';
import { isSectorBossActive } from '../engine/capitalGuardian';
import { levelConClass } from '../utils/levelCon';
import {
  groupBasesByHops,
  readMapListCollapsedPrefs,
  writeMapListCollapsedPrefs,
  type MapListCollapsedPrefs,
} from '../utils/baseListGroups';
import {
  getBattleOptions,
  getRevealedHiddenNodeIds,
  isAlliedFrontline,
  isContested,
  isVisible,
  neighbours,
  pickDefaultBattle,
} from '../engine/frontline';
import { getBaseMapStatusBadges } from './mapStatusBadges';
import {
  getBaseForceBadges,
  getMarchLines,
  type ForceBadgeEntry,
} from './mapForcesBadges';
import {
  ForceMedalGlyph,
  ForcePillIconGlyph,
  MapForcesLegend,
} from './MapForcesLegend';
import { useMapForcesPrefs } from '../utils/statusDisplayPrefs';
import { canDrawMapFx, useMapFxEnabled } from '../utils/mapFxPrefs';
import { MapFxLayer } from './MapFxLayer';
import { MapLaneDialog } from './MapLaneDialog';
import { MapQuickActions } from './MapQuickActions';
import { getVisibleWorldOps } from '../engine/worldOps';
import { getActiveSupplyConvoys } from '../engine/supplyConvoys';
import { openEventMissionDialog } from './EventMissionDialog';
import {
  getWorldOpDaysLeft,
  getWorldOpKindLabel,
  getWorldOpSubLabel,
  isSectorInWorldOp,
} from '../utils/worldOpDisplay';
import {
  getAlliedTradeRoutes,
  readMapTradeRoutesPref,
  TradeRouteDetailDialog,
  writeMapTradeRoutesPref,
} from './command/TradeRoutesBlock';
import type { TradeRouteSnapshotEntry } from '../types/game';
import {
  computeBaseRepairAmount,
  computeBaseRepairCost,
  computeWinsRemaining,
  getBaseSiege,
  getBaseSiegeDamageTakenPct,
  getBaseSiegeLabel,
  getPilotHighestGearLevel,
  getSiegePct,
  sanitizeBaseSiegeConfig,
  type BaseSiegeLabel,
} from '../engine/baseSiege';
import {
  ENGINEER_OVERCHARGE_COST,
  getBaseMonthlyIncome,
  getBaseState,
  getHireWingmanCost,
  getTotalMonthlyIncome,
  isBaseServicesAvailable,
  type MonthAdvanceSummary,
} from '../engine/mapWorld';
import { getFrontierPairs } from '../engine/baseClashes';
import { getRosterById } from '../data/characterRoster';
import { getSecurityBand } from '../engine/baseLife';
import { getEffectiveBaseTier } from '../engine/baseBuildingsEngine';
import { getBaseGarrisonCap } from '../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../engine/baseLifeConfig';
import { formatEffectRow, getManagerEffectRows } from '../engine/baseEffects';
import { getBaseModifiers } from '../engine/baseModifiers';
import { getBaseEffectivePopCap } from '../engine/capitalScale';
import { getBaseLevel, getSectorBaseTypeRow } from '../engine/baseTypes';
import {
  canSeeIntel,
  describeIntel,
  getBattleEnemyIntel,
  getEnemyFundBand,
  getEnemyIntelLevel,
  getHostileBaseManagers,
} from '../engine/enemyFaction';
import { getEffectiveBattleCeiling } from '../engine/battleSize';
import {
  getCommanderPickOptions,
  getCommanderPosition,
  isCommanderFleet,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../engine/fleets';
import {
  getForceCommitView,
  getMusterView,
  hasBaseForcePool,
  sanitizeForceCommitMusterConfig,
} from '../engine/forceCommit';
import { getBaseBuffView } from '../engine/baseBuffs';
import { buildHostileBaseIntelLines } from '../engine/enemyBaseIntel';
import { getBaseManagers } from '../engine/managers';
import {
  computeCommittedGroupsForAuto,
  getAutoRunView,
  sanitizeAutoMissionsConfig,
  sanitizeBaseAutoOrders,
  type AutoMissionRef,
} from '../engine/autoMissions';
import {
  allocateSparesAcrossGroups,
  getGroupReadiness,
} from '../engine/gearRecovery';
import { isPirateIncidentId } from '../engine/pirates';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useShowAdditionalInfo } from '../utils/showAdditionalInfo';
import { formatWorldMonthYear } from '../utils/worldDateFormat';
import { BaseBuffList } from './base/BaseBuffList';
import { TakeoverStatusLine } from './base/TakeoverStatusLine';
import {
  formatEnemyForceByIntel,
} from './ForceCommitPanel';
import { MapBaseFinder } from './MapBaseFinder';
import { MusterDialog } from './MusterDialog';
import { NextStepBar } from './NextStepBar';
import { NewsLineContent } from './NewsLineContent';
import {
  getClassName,
  getDifficultyLabel,
  getSectorDesc,
  getSectorName,
  getSectorRegion,
  useI18n,
} from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseNpcRole,
  BaseRuntimeState,
  BaseTokenShape,
  BaseType,
  BattleKind,
  ForceCommitColumnId,
  MapBounds,
  MechClassId,
  PilotAccount,
  RegularForceKind,
  SectorDefinition,
  SectorDifficulty,
  WorldNewsEntry,
} from '../types/game';
import { useBattleLayoutMode } from '../utils/battleDisplay';
import { soundFx } from '../utils/sound';
import { BottomSheet } from './BottomSheet';
import { FighterSvg } from './FighterSvg';

function resolveMapBattleForceDisplay(
  pilot: PilotAccount,
  sectorId: string,
  kind: BattleKind,
  adminConfig: AdminConfig,
  sourceId: string | null | undefined,
  sizeOverride: number | null | undefined,
  fallbackSize: number
): {
  allyText: string;
  enemyText: string;
  enemyNumeric: number;
  hasForceCommit: boolean;
} {
  const effectiveOverride = sizeOverride ?? adminConfig.battleSizeOverride ?? null;
  const view = getForceCommitView(
    pilot,
    sectorId,
    kind,
    adminConfig,
    sourceId,
    effectiveOverride
  );
  const hasCommit =
    view.switchOn &&
    (view.ally.hasCommittingBase || view.enemy.hasCommittingBase);
  if (!hasCommit) {
    return {
      allyText: String(fallbackSize),
      enemyText: String(fallbackSize),
      enemyNumeric: fallbackSize,
      hasForceCommit: false,
    };
  }
  const hasCleanOverride =
    typeof effectiveOverride === 'number' &&
    Number.isFinite(effectiveOverride) &&
    effectiveOverride > 0;
  const allyN = view.ally.hasCommittingBase
    ? view.ally.totalInBattle
    : fallbackSize;
  const enemyM =
    view.enemy.hasCommittingBase ||
    hasCleanOverride ||
    view.enemy.totalInBattle > 0
      ? view.enemy.totalInBattle
      : fallbackSize;
  const intel = getBattleEnemyIntel(pilot, sectorId, kind);
  const fmt = formatEnemyForceByIntel(enemyM, intel, adminConfig, true);
  return {
    allyText: String(allyN),
    enemyText: fmt.text,
    enemyNumeric: enemyM,
    hasForceCommit: true,
  };
}

export const MAP_VIEWBOX_WIDTH = 840;
export const MAP_VIEWBOX_HEIGHT = 310;
export const MAP_SVG_LABEL_FONT_SIZE = 11.5;
export const MAP_MIN_PHONE_LABEL_PX = 11;
export const MAP_MIN_ZOOM = 0.75;
export const MAP_MAX_ZOOM = 3.2;

let baseScreenRegistered = false;
export function registerBaseScreen(registered = true): void {
  baseScreenRegistered = registered;
}
export function isBaseScreenRegistered(): boolean {
  return baseScreenRegistered;
}

function resolveNodeSecurityScore(
  sector: Pick<SectorDefinition, 'baseType'>,
  baseState: Pick<BaseRuntimeState, 'faction' | 'life'>,
  cfg: BaseLifeConfig
): number {
  if (
    baseState.life &&
    typeof baseState.life.score === 'number' &&
    Number.isFinite(baseState.life.score)
  ) {
    return Math.max(0, Math.min(100, Math.round(baseState.life.score)));
  }
  if (sector.baseType === 'capital') {
    return baseState.faction === 'allied' ? cfg.security.ourCapitalScore : 100;
  }
  if (baseState.faction === 'neutral') return 40;
  if (baseState.faction === 'hostile') return 75;
  return 25;
}

function getTensionLineColor(tension: number): string {
  if (tension < 40) return '#22C55E';
  if (tension < 70) return '#F97316';
  return '#EF4444';
}

export type MapNodeVisualState =
  | 'allied'
  | 'allied-frontline'
  | 'contested'
  | 'locked'
  | 'hidden';

export type MapLaneVisualKind = 'allied-to-contested' | 'allied-allied' | 'other';

export function getMapNodeVisualState(
  pilot: PilotAccount,
  sectorId: string
): MapNodeVisualState {
  if (!isVisible(pilot, sectorId)) {
    return 'hidden';
  }
  const faction = getBaseState(pilot, sectorId).faction;
  if (faction === 'allied') {
    return isAlliedFrontline(pilot, sectorId) ? 'allied-frontline' : 'allied';
  }
  return isContested(pilot, sectorId) ? 'contested' : 'locked';
}

export function getMapLaneVisualKind(
  pilot: PilotAccount,
  lane: { from: string; to: string }
): MapLaneVisualKind | 'hidden' {
  const fromState = getMapNodeVisualState(pilot, lane.from);
  const toState = getMapNodeVisualState(pilot, lane.to);
  if (fromState === 'hidden' || toState === 'hidden') {
    return 'hidden';
  }
  const fromAllied = fromState === 'allied' || fromState === 'allied-frontline';
  const toAllied = toState === 'allied' || toState === 'allied-frontline';
  if (fromAllied && toAllied) {
    return 'allied-allied';
  }
  if ((fromAllied && toState === 'contested') || (toAllied && fromState === 'contested')) {
    return 'allied-to-contested';
  }
  return 'other';
}

export function getMaxMapZoom(
  bounds: MapBounds = getActiveMap().bounds
): number {
  const widthRatio = bounds.width / MAP_VIEWBOX_WIDTH;
  const heightRatio = bounds.height / MAP_VIEWBOX_HEIGHT;
  const scaleRatio = Math.max(1, widthRatio, heightRatio);
  return Math.max(
    MAP_MAX_ZOOM,
    Number((MAP_MAX_ZOOM * scaleRatio).toFixed(2))
  );
}

export function clampMapZoom(
  z: number,
  bounds: MapBounds = getActiveMap().bounds
): number {
  return Math.max(MAP_MIN_ZOOM, Math.min(getMaxMapZoom(bounds), z));
}

export function clampMapPan(
  x: number,
  y: number,
  zoom: number,
  boxWidth: number,
  boxHeight: number,
  bounds: MapBounds = getActiveMap().bounds
): { x: number; y: number } {
  const safeW = Math.max(120, boxWidth);
  const safeH = Math.max(120, boxHeight);
  const viewW = Math.max(1, bounds.width);
  const viewH = Math.max(1, bounds.height);
  const baseScale = Math.min(safeW / viewW, safeH / viewH);
  const scaledW = viewW * baseScale * zoom;
  const scaledH = viewH * baseScale * zoom;
  const maxPanX = Math.abs(scaledW - safeW) / 2;
  const maxPanY = Math.abs(scaledH - safeH) / 2;
  return {
    x: Number(Math.max(-maxPanX, Math.min(maxPanX, x)).toFixed(2)),
    y: Number(Math.max(-maxPanY, Math.min(maxPanY, y)).toFixed(2)),
  };
}

export function computeInitialPhoneMapView(
  targetPos: { x: number; y: number },
  boxWidth: number,
  boxHeight: number,
  bounds: MapBounds = getActiveMap().bounds
): { zoom: number; pan: { x: number; y: number } } {
  const safeW = Math.max(120, boxWidth);
  const safeH = Math.max(120, boxHeight);
  const viewW = Math.max(1, bounds.width);
  const viewH = Math.max(1, bounds.height);
  const baseScale = Math.min(safeW / viewW, safeH / viewH);
  const neededZoom =
    MAP_MIN_PHONE_LABEL_PX / (MAP_SVG_LABEL_FONT_SIZE * baseScale);
  const zoom = clampMapZoom(
    Math.max(1, Math.ceil(neededZoom * 100) / 100),
    bounds
  );
  const rawPanX = -(targetPos.x - viewW / 2) * baseScale * zoom;
  const rawPanY = -(targetPos.y - viewH / 2) * baseScale * zoom;
  return {
    zoom,
    pan: clampMapPan(rawPanX, rawPanY, zoom, safeW, safeH, bounds),
  };
}

export function computeInitialGeneratedMapView(
  startPos: { x: number; y: number },
  neighborPositions: ReadonlyArray<{ x: number; y: number }>,
  boxWidth: number,
  boxHeight: number,
  bounds: MapBounds = getActiveMap().bounds
): { zoom: number; pan: { x: number; y: number } } {
  const safeW = Math.max(120, boxWidth);
  const safeH = Math.max(120, boxHeight);
  const viewW = Math.max(1, bounds.width);
  const viewH = Math.max(1, bounds.height);
  const baseScale = Math.min(safeW / viewW, safeH / viewH);

  const pts = [startPos, ...neighborPositions];
  const padX = 90;
  const padY = 75;
  const minX = Math.max(0, Math.min(...pts.map((p) => p.x)) - padX);
  const maxX = Math.min(viewW, Math.max(...pts.map((p) => p.x)) + padX);
  const minY = Math.max(0, Math.min(...pts.map((p) => p.y)) - padY);
  const maxY = Math.min(viewH, Math.max(...pts.map((p) => p.y)) + padY);
  const subW = Math.max(220, maxX - minX);
  const subH = Math.max(160, maxY - minY);

  const fitZoom = Math.min(
    safeW / (subW * baseScale),
    safeH / (subH * baseScale)
  );
  const zoom = clampMapZoom(Math.max(1.2, Number(fitZoom.toFixed(2))), bounds);
  const rawPanX = -(startPos.x - viewW / 2) * baseScale * zoom;
  const rawPanY = -(startPos.y - viewH / 2) * baseScale * zoom;

  return {
    zoom,
    pan: clampMapPan(rawPanX, rawPanY, zoom, safeW, safeH, bounds),
  };
}

export interface FitBaseItem {
  x: number;
  y: number;
  label?: string;
  radius?: number;
}

export function computeFitVisibleBasesView(
  items: ReadonlyArray<FitBaseItem>,
  boxWidth: number,
  boxHeight: number,
  bounds: MapBounds = getActiveMap().bounds,
  options?: { padX?: number; padY?: number }
): { zoom: number; pan: { x: number; y: number } } {
  const safeW = Math.max(120, boxWidth);
  const safeH = Math.max(120, boxHeight);
  const viewW = Math.max(1, bounds.width);
  const viewH = Math.max(1, bounds.height);
  const baseScale = Math.min(safeW / viewW, safeH / viewH);
  if (items.length === 0) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }
  const screenPadX = options?.padX ?? (safeW < 520 ? 12 : 24);
  const screenPadY = options?.padY ?? (safeH < 420 ? 12 : 20);
  const usableW = Math.max(100, safeW - screenPadX * 2);
  const usableH = Math.max(100, safeH - screenPadY * 2);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const item of items) {
    const r = item.radius ?? 24;
    const labelHalfW = item.label
      ? (item.label.length * MAP_SVG_LABEL_FONT_SIZE * 0.68) / 2 + 16
      : 58;
    const extX = Math.max(r + 22, labelHalfW);
    const extTop = r + 30;
    const extBottom = r + 54;
    if (item.x - extX < minX) minX = item.x - extX;
    if (item.x + extX > maxX) maxX = item.x + extX;
    if (item.y - extTop < minY) minY = item.y - extTop;
    if (item.y + extBottom > maxY) maxY = item.y + extBottom;
  }

  const subW = Math.max(160, maxX - minX);
  const subH = Math.max(120, maxY - minY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const fitZoom = Math.min(
    usableW / (subW * baseScale),
    usableH / (subH * baseScale)
  );
  const zoom = clampMapZoom(
    Math.min(2.4, Number(fitZoom.toFixed(2))),
    bounds
  );
  const rawPanX = Number((-(centerX - viewW / 2) * baseScale * zoom).toFixed(2));
  const rawPanY = Number((-(centerY - viewH / 2) * baseScale * zoom).toFixed(2));
  const insideBounds =
    minX >= 0 && maxX <= viewW && minY >= 0 && maxY <= viewH;
  return {
    zoom,
    pan: insideBounds
      ? clampMapPan(rawPanX, rawPanY, zoom, safeW, safeH, bounds)
      : { x: rawPanX, y: rawPanY },
  };
}

function getFallbackMapBoxSize(phone: boolean): {
  width: number;
  height: number;
} {
  if (typeof window === 'undefined') {
    return phone ? { width: 364, height: 420 } : { width: 760, height: 480 };
  }
  if (!phone) {
    return {
      width: Math.max(320, window.innerWidth - 220),
      height: Math.max(340, window.innerHeight - 184),
    };
  }
  return {
    width: Math.max(296, window.innerWidth - 20),
    height: Math.max(220, Math.min(460, Math.round(window.innerHeight - 340))),
  };
}

const DIFFICULTY_TEXT_CLASS: Record<SectorDifficulty, string> = {
  Standard: 'text-emerald-400',
  Hard: 'text-amber-400',
  Elite: 'text-red-400',
};

const FACTION_RING_HEX: Record<BaseFaction, string> = {
  allied: '#10B981',
  hostile: '#EF4444',
  neutral: '#F59E0B',
};

const FACTION_BADGE_CLASS: Record<BaseFaction, string> = {
  allied: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  hostile: 'border-red-500/50 bg-red-500/15 text-red-300',
  neutral: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
};

function BaseTypeGlyph({
  type,
  x,
  y,
  color,
}: {
  type: BaseType;
  x: number;
  y: number;
  color: string;
}) {
  switch (type) {
    case 'outpost':
      // Radar diamond + cross
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <polygon points={`${x},${y - 7} ${x + 7},${y} ${x},${y + 7} ${x - 7},${y}`} />
          <circle cx={x} cy={y} r="2" fill={color} />
        </g>
      );
    case 'colony':
      // Orbital habitat dome
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <path d={`M ${x - 7} ${y + 3} A 7 7 0 0 1 ${x + 7} ${y + 3} Z`} />
          <line x1={x - 9} y1={y + 6} x2={x + 9} y2={y + 6} />
        </g>
      );
    case 'relay':
      // Comm antenna + waves
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <line x1={x} y1={y - 6} x2={x} y2={y + 7} />
          <circle cx={x} cy={y - 6} r="2.2" fill={color} />
          <path d={`M ${x - 6} ${y - 3} Q ${x - 9} ${y} ${x - 6} ${y + 3}`} />
          <path d={`M ${x + 6} ${y - 3} Q ${x + 9} ${y} ${x + 6} ${y + 3}`} />
        </g>
      );
    case 'fortress':
      // Armored shield bastion
      return (
        <path
          d={`M ${x} ${y - 8} L ${x + 7} ${y - 4} L ${x + 6} ${y + 3} L ${x} ${y + 8} L ${x - 6} ${y + 3} L ${x - 7} ${y - 4} Z`}
          fill="none"
          stroke={color}
          strokeWidth="1.7"
        />
      );
    case 'shipyard':
      // Orbital dock bays
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <rect x={x - 7} y={y - 6} width="14" height="4" rx="1" />
          <rect x={x - 7} y={y + 2} width="14" height="4" rx="1" />
          <line x1={x - 3} y1={y - 2} x2={x - 3} y2={y + 2} />
          <line x1={x + 3} y1={y - 2} x2={x + 3} y2={y + 2} />
        </g>
      );
    case 'capital':
      // Crowned citadel star
      return (
        <polygon
          points={`${x},${y - 9} ${x + 3},${y - 3} ${x + 9},${y - 3} ${x + 4},${y + 2} ${x + 6},${y + 8} ${x},${y + 4} ${x - 6},${y + 8} ${x - 4},${y + 2} ${x - 9},${y - 3} ${x - 3},${y - 3}`}
          fill={color}
          fillOpacity="0.25"
          stroke={color}
          strokeWidth="1.5"
        />
      );
    case 'logistics_hub':
    case 'hightech_station':
    case 'gate_station':
    case 'fire_platform':
      // Square heavy station
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <rect x={x - 7} y={y - 7} width="14" height="14" rx="2" />
          <circle cx={x} cy={y} r="2.2" fill={color} />
        </g>
      );
    default:
      // Round auxiliary station
      return (
        <g stroke={color} strokeWidth="1.6" fill="none">
          <circle cx={x} cy={y} r="7" />
          <circle cx={x} cy={y} r="2" fill={color} />
        </g>
      );
  }
}

/**
 * With many bases on the map, opening on all of them makes every name unreadable.
 * Open on the front line instead (phone: the first front base and its neighbours).
 * The expand button still shows the whole map.
 */
function pickFocusNodeIds(pilot: PilotAccount, isPhone: boolean): Set<string> | null {
  const map = getActiveMap();
  const visible = map.nodes.filter((n) => isVisible(pilot, n.id));
  if (visible.length <= 12) return null;
  const front = visible.filter(
    (n) =>
      getBaseState(pilot, n.id).faction !== 'allied' &&
      (pilot.unlockedSectorIds ?? []).includes(n.id) &&
      isContested(pilot, n.id)
  );
  if (front.length === 0) return null;
  const ids = new Set((isPhone ? front.slice(0, 1) : front).map((n) => n.id));
  for (const id of [...ids]) {
    for (const lane of map.lanes) {
      if (lane.from === id) ids.add(lane.to);
      else if (lane.to === id) ids.add(lane.from);
    }
  }
  return ids;
}

function BaseFinderBlock({ onSelect }: { onSelect: (id: string) => void }) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const typeText = (n: SectorDefinition) =>
    t(`map.baseType.${n.baseType}` as TranslationKey);
  return (
              <MapBaseFinder
                items={getMapNodes()
                  .filter((n) => pilot.unlockedSectorIds.includes(n.id))
                  .map((n) => {
                    const st = getBaseState(pilot, n.id);
                    const contested = isContested(pilot, n.id);
                    return {
                      id: n.id,
                      name: getSectorName(lang, n.id),
                      typeText: typeText(n).replace(/\s*\(.*\)$/, ''),
                      level: st.life ? getBaseLevel(st.life) : n.baseLevel,
                      faction: st.faction,
                      flags: [
                        ...(st.underAttack ? (['attack'] as const) : []),
                        ...(contested && st.faction !== 'allied'
                          ? (['contested'] as const)
                          : []),
                        ...((pilot.pirateIncidents ?? []).some((p) => p.nodeId === n.id)
                          ? (['pirate'] as const)
                          : []),
                      ],
                      canFight:
                        Boolean(st.underAttack) || (contested && st.faction !== 'allied'),
                      glyph: (
                        <svg viewBox="-12 -12 24 24" className="w-6 h-6" aria-hidden="true">
                          <BaseTypeGlyph
                            type={n.baseType}
                            x={0}
                            y={0}
                            color={FACTION_RING_HEX[st.faction]}
                          />
                        </svg>
                      ),
                    };
                  })}
                onSelect={onSelect}
                onEnter={(id) => openBaseScreen(id)}
              />
  );
}

export function MapView() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const showAdditionalInfo = useShowAdditionalInfo();
  const selectedSectorId = useGameStore((s) => s.selectedSectorId);
  const selectSector = useGameStore((s) => s.selectSector);
  const startBattle = useGameStore((s) => s.startBattle);
  const [pendingMuster, setPendingMuster] = useState<{
    sectorId: string;
    opts?: Parameters<typeof startBattle>[1];
  } | null>(null);
  const launchOrOpenMuster = (
    sectorId: string,
    opts?: Parameters<typeof startBattle>[1],
    effectiveKind?: string | null
  ) => {
    const kind = opts?.kind ?? effectiveKind;
    const fcOn = Boolean(adminConfig.forceCommit?.switchOn);
    const musterCfg = sanitizeForceCommitMusterConfig(
      adminConfig.forceCommit?.muster
    );
    if (
      kind === 'assault' &&
      fcOn &&
      musterCfg.dialogOn &&
      // A new pilot goes straight to the fight; the army picker starts later.
      Object.values(pilot.gears).reduce((n, g) => n + (g.battlesFought ?? 0), 0) >= 3 &&
      getMusterView(pilot, sectorId, adminConfig).ok
    ) {
      setPendingMuster({ sectorId, opts });
      return;
    }
    startBattle(sectorId, opts);
  };
  const startAutoRun = useGameStore((s) => s.startAutoRun);
  const joinAutoRun = useGameStore((s) => s.joinAutoRun);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const repairBase = useGameStore((s) => s.repairBase);
  const repairBaseHp = useGameStore((s) => s.repairBaseHp);
  const repairBaseShield = useGameStore((s) => s.repairBaseShield);
  const isBattleBusy = useGameStore(
    (s) => isBattleActive(s) || Boolean(s.autoRepeatSession?.active)
  );
  const battleActive = useGameStore((s) => isBattleActive(s));
  const advanceMonth = useGameStore((s) => s.advanceMonth);
  const lastMonthTicks = useGameStore((s) => s.lastMonthTicks);
  const clearLastMonthTicks = useGameStore((s) => s.clearLastMonthTicks);
  const hireWingmanAtBase = useGameStore((s) => s.hireWingmanAtBase);
  const acceptMissionAtBase = useGameStore((s) => s.acceptMissionAtBase);
  const useEngineerAtBase = useGameStore((s) => s.useEngineerAtBase);
  const lastRaidNotice = useGameStore((s) => s.lastRaidNotice);
  const clearRaidNotice = useGameStore((s) => s.clearRaidNotice);
  const mapFocusRequest = useGameStore((s) => s.mapFocusRequest);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);
  const clearMapFocusRequest = useGameStore((s) => s.clearMapFocusRequest);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);

  const layoutMode = useBattleLayoutMode();
  const isPhone = layoutMode === 'phone-portrait';
  const activeMap = getActiveMap();
  const activeMapBounds = activeMap.bounds;
  const isGeneratedMap = activeMap.mapId !== 'sys_orbital_6';
  const startNode =
    activeMap.nodes.find((n) => n.id === activeMap.defaultSelectedNodeId) ??
    getSectorById(selectedSectorId);
  const startNeighborIds = new Set<string>();
  for (const lane of activeMap.lanes) {
    if (lane.from === startNode.id) startNeighborIds.add(lane.to);
    else if (lane.to === startNode.id) startNeighborIds.add(lane.from);
  }
  const startNeighborPositions = activeMap.nodes
    .filter((n) => startNeighborIds.has(n.id))
    .map((n) => n.mapPos);

  const initialFocusIds = pickFocusNodeIds(pilot, isPhone);
  const initialVisibleItems: FitBaseItem[] = activeMap.nodes
    .filter((n) => isVisible(pilot, n.id) && (initialFocusIds?.has(n.id) ?? true))
    .map((n) => ({
      x: n.mapPos.x,
      y: n.mapPos.y,
      label: getSectorName(lang, n.id),
      radius: n.baseType === 'capital' ? 28 : 24,
    }));
  const initialSelectedSector = getSectorById(selectedSectorId);
  const initialFallbackSize = getFallbackMapBoxSize(isPhone);
  const initialView =
    initialVisibleItems.length > 0
      ? computeFitVisibleBasesView(
          initialVisibleItems,
          initialFallbackSize.width,
          initialFallbackSize.height,
          activeMapBounds
        )
      : isGeneratedMap
        ? computeInitialGeneratedMapView(
            startNode.mapPos,
            startNeighborPositions,
            initialFallbackSize.width,
            initialFallbackSize.height,
            activeMapBounds
          )
        : isPhone
          ? computeInitialPhoneMapView(
              initialSelectedSector.mapPos,
              initialFallbackSize.width,
              initialFallbackSize.height,
              activeMapBounds
            )
          : { zoom: 1, pan: { x: 0, y: 0 } };

  const [zoom, setZoom] = useState(initialView.zoom);
  const [pan, setPan] = useState(initialView.pan);
  const [mapBoxSize, setMapBoxSize] = useState(initialFallbackSize);
  const [hintFaded, setHintFaded] = useState(false);
  const [mapInfoOpen, setMapInfoOpen] = useState(false);
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [legendStripOpen, setLegendStripOpen] = useState(false);
  const [mobileBriefingOpen, setMobileBriefingOpen] = useState(false);
  const [dialogSectionsOpen, setDialogSectionsOpen] = useState<{
    missions: boolean;
    base: boolean;
    intel: boolean;
  }>({ missions: true, base: true, intel: true });
  const [runningStripOpen, setRunningStripOpen] = useState(false);
  const [preBattleDetailsOpen, setPreBattleDetailsOpen] = useState(false);
  const [expandedOption, setExpandedOption] = useState<{
    sectorId: string;
    key: string;
  } | null>(null);
  const [hireClass, setHireClass] = useState<MechClassId>('interceptor');
  const [repairFeedback, setRepairFeedback] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);
  const [autoRunFeedback, setAutoRunFeedback] = useState<string | null>(null);
  const [autoRunInfoKey, setAutoRunInfoKey] = useState<string | null>(null);
  const [hoveredAutoRunInfoKey, setHoveredAutoRunInfoKey] = useState<
    string | null
  >(null);
  const [monthReport, setMonthReport] = useState<MonthAdvanceSummary | null>(null);
  const [monthReportCount, setMonthReportCount] = useState(1);
  const [intelOpen, setIntelOpen] = useState(false);
  const [showTensionLines, setShowTensionLines] = useState(false);
  const [escortOverrideByKey, setEscortOverrideByKey] = useState<
    Record<string, number>
  >({});
  const [escortInputDraftByKey, setEscortInputDraftByKey] = useState<
    Record<string, string>
  >({});
  const escortReadyTotal = useMemo(() => {
    const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
    const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
    if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) return 0;
    let total = 0;
    for (const f of pilot.fleets?.ally ?? []) {
      if (isCommanderFleet(f) && f.status === 'escort') {
        total += Math.max(0, Math.floor(f.pool.ready));
      }
    }
    return total;
  }, [pilot.fleets?.ally, adminConfig?.fleets]);
  const {
    prefs: mapForcesPrefs,
    toggleShowMapForces,
    markLegendSeen,
  } = useMapForcesPrefs();
  const showMapForces = mapForcesPrefs.showMapForces;
  const mapFxOn = useMapFxEnabled() && canDrawMapFx();
  const [showTradeRoutes, setShowTradeRoutes] = useState<boolean>(() =>
    readMapTradeRoutesPref()
  );
  const [openLane, setOpenLane] = useState<{ from: string; to: string } | null>(null);
  const [selectedTradeRoute, setSelectedTradeRoute] =
    useState<TradeRouteSnapshotEntry | null>(null);
  const toggleShowTradeRoutes = () => {
    setShowTradeRoutes((prev) => {
      const next = !prev;
      writeMapTradeRoutesPref(next);
      return next;
    });
  };
  const [forcesLegendOpen, setForcesLegendOpen] = useState(false);
  const [forceTooltip, setForceTooltip] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  useEffect(() => {
    if (!lastMonthTicks?.lastSummary || battleActive) return;
    if (adminConfig.showMonthReport ?? true) {
      setMonthReport(lastMonthTicks.lastSummary);
      setMonthReportCount(Math.max(1, lastMonthTicks.count || 1));
    }
    clearLastMonthTicks();
  }, [
    lastMonthTicks,
    battleActive,
    adminConfig.showMonthReport,
    clearLastMonthTicks,
  ]);

  const handleAdvanceMonth = () => {
    soundFx.playClick();
    const summary = advanceMonth();
    clearLastMonthTicks();
    if (adminConfig.showMonthReport ?? true) {
      setMonthReport(summary);
      setMonthReportCount(1);
    }
  };

  const getTypeDisplayLabel = (sec: SectorDefinition): string => {
    const row = getSectorBaseTypeRow(sec, adminConfig.baseTypes);
    const rowName = lang === 'en' ? row.nameEn : row.nameVi;
    if (rowName) return rowName;
    return t(`map.baseType.${sec.baseType}` as never);
  };

  const getCleanBaseTypeLabel = (sec: SectorDefinition): string => {
    const row = getSectorBaseTypeRow(sec, adminConfig.baseTypes);
    const rowName = lang === 'en' ? row.nameEn : row.nameVi;
    if (rowName) return rowName;
    return t(`prestage.baseType.${sec.baseType}` as TranslationKey);
  };

  const getSectorTokenShape = (sec: SectorDefinition): BaseTokenShape =>
    getSectorBaseTypeRow(sec, adminConfig.baseTypes).tokenShape ??
    sec.tokenShape ??
    getTokenShapeForBaseType(sec.baseType);

  const detailPanelRef = useRef<HTMLElement | null>(null);
  const [collapsedGroups, setCollapsedGroups] =
    useState<MapListCollapsedPrefs>(() => readMapListCollapsedPrefs());

  useEffect(() => {
    setRepairFeedback(null);
    setAutoRunFeedback(null);
    setAutoRunInfoKey(null);
    setHoveredAutoRunInfoKey(null);
    if (detailPanelRef.current) {
      detailPanelRef.current.scrollTop = 0;
    }
  }, [selectedSectorId]);

  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const userInteractedRef = useRef(false);
  const prevIsPhoneRef = useRef(isPhone);
  const prevMapIdRef = useRef(activeMap.mapId);
  // Pointer drag-to-pan & 2-finger pinch-to-zoom state
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchBaseRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragOriginRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    moved: boolean;
    captured: boolean;
  } | null>(null);

  const activeGear = pilot.gears[pilot.activeGearId];
  const selectedSector = getSectorById(selectedSectorId);
  const selectedBaseState = getBaseState(pilot, selectedSector.id);
  const selectedBaseIncome = getBaseMonthlyIncome(
    selectedSector,
    selectedBaseState
  );
  const servicesAvailable = isBaseServicesAvailable(selectedBaseState);
  const totalIncome = getTotalMonthlyIncome(pilot);

  const baseLifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig.baseLife),
    [adminConfig.baseLife]
  );
  const lifeEnabled = Boolean(baseLifeCfg.switches.life);
  const securityEnabled = lifeEnabled && Boolean(baseLifeCfg.switches.security);

  const baseLifeMapMemo = useMemo(() => {
    if (!lifeEnabled) {
      return {
        nodeVisuals: new Map<
          string,
          {
            score: number;
            band: ReturnType<typeof getSecurityBand>['band'];
            canShowSecurity: boolean;
            pop: number;
            supply: number;
            fund: number;
            ready: number;
            cap: number;
            intelUntil?: number;
          }
        >(),
        topFrontierPairs: [] as ReturnType<typeof getFrontierPairs>,
        tensionByLaneKey: new Map<string, number>(),
      };
    }

    const nodes = getMapNodes();
    const nodeVisuals = new Map<
      string,
      {
        score: number;
        band: ReturnType<typeof getSecurityBand>['band'];
        canShowSecurity: boolean;
        pop: number;
        supply: number;
        fund: number;
        ready: number;
        cap: number;
        intelUntil?: number;
      }
    >();

    const revealedHiddenIds = getRevealedHiddenNodeIds(pilot);

    for (const sector of nodes) {
      const baseState = getBaseState(pilot, sector.id);
      const life = baseState.life;
      const tier = life
        ? getEffectiveBaseTier(life, baseLifeCfg, sector.baseType)
        : Math.max(
            1,
            Math.min(
              baseLifeCfg.tiers.length,
              baseLifeCfg.startTierByType[sector.baseType] ?? 1
            )
          );
      const tierRow = baseLifeCfg.tiers[tier - 1] ?? baseLifeCfg.tiers[0];
      const mods = life
        ? getBaseModifiers(
            {
              baseType: sector.baseType,
              ...(sector.baseTypeVariant
                ? { baseTypeVariant: sector.baseTypeVariant }
                : {}),
              tier: life.tier,
              traits: life.traits,
              buildings: life.buildings,
              pop: life.pop,
              garrison: life.garrison,
              support: life.support,
              effects: life.effectRows,
            },
            baseLifeCfg,
            adminConfig.baseTypes
          )
        : null;
      const hiddenFromIntel = Boolean(
        baseLifeCfg.switches.traits &&
          baseState.faction !== 'allied' &&
          mods?.hiddenFromIntel &&
          !revealedHiddenIds.has(sector.id)
      );
      const visibleOnMap = isVisible(pilot, sector.id);
      const score = resolveNodeSecurityScore(sector, baseState, baseLifeCfg);
      const { band } = getSecurityBand(score, baseLifeCfg);
      const basePopCap = getBaseEffectivePopCap(
        life,
        sector.baseType,
        baseLifeCfg,
        100
      );
      const pop =
        life?.pop ??
        Math.round(basePopCap * (baseLifeCfg.population.startPopPct / 100));
      const supply = Math.round(life?.supply ?? baseLifeCfg.supply.start);
      const fund = Math.round(life?.fund ?? 0);
      const ready = life?.garrison.ready ?? tierRow.garrisonStart;
      const cap = life
        ? getBaseGarrisonCap(life, sector.baseType, baseLifeCfg)
        : tierRow.garrisonCap + (mods?.garrisonCapPlus ?? 0);

      nodeVisuals.set(sector.id, {
        score,
        band,
        canShowSecurity: securityEnabled && visibleOnMap && !hiddenFromIntel,
        pop,
        supply,
        fund,
        ready,
        cap,
        intelUntil: life?.intelUntil,
      });
    }

    const allPairs = securityEnabled ? getFrontierPairs(pilot) : [];
    const topFrontierPairs = [...allPairs]
      .sort(
        (a, b) => b.tension - a.tension || a.alliedId.localeCompare(b.alliedId)
      )
      .slice(0, 5);
    const tensionByLaneKey = new Map<string, number>();
    for (const pair of allPairs) {
      tensionByLaneKey.set(`${pair.alliedId}::${pair.hostileId}`, pair.tension);
      tensionByLaneKey.set(`${pair.hostileId}::${pair.alliedId}`, pair.tension);
    }

    return { nodeVisuals, topFrontierPairs, tensionByLaneKey };
  }, [lifeEnabled, securityEnabled, pilot, baseLifeCfg]);

  const recentWorldNews = useMemo(() => {
    if (!lifeEnabled) return [] as WorldNewsEntry[];
    const list = pilot.worldNews ?? [];
    return list.slice(-20).reverse();
  }, [lifeEnabled, pilot.worldNews]);

  const selectedBattleOptions = getBattleOptions(
    pilot,
    selectedSector.id,
    adminConfig
  );
  const selectedAllowedMapOptions = selectedBattleOptions.filter(
    (opt) =>
      opt.allowed &&
      (opt.kind === 'assault' ||
        opt.kind === 'defend' ||
        opt.kind === 'patrol' ||
        opt.kind === 'event' ||
        opt.kind === 'mission')
  );
  const selectedBlockedMapOptions = selectedBattleOptions.filter(
    (opt) =>
      !opt.allowed &&
      (opt.kind === 'assault' ||
        opt.kind === 'defend' ||
        opt.kind === 'patrol' ||
        opt.kind === 'event' ||
        opt.kind === 'mission')
  );
  const selectedDefaultBattleKind = pickDefaultBattle(selectedBattleOptions);
  const selectedCanDeploy = selectedDefaultBattleKind !== null;
  const selectedBlockedReasonKey = !selectedCanDeploy
    ? selectedBattleOptions.find((opt) => !opt.allowed && opt.reasonKey)
        ?.reasonKey ?? 'map.reason.notFrontline'
    : null;
  const selectedBlockedReasonText = selectedBlockedReasonKey
    ? t(selectedBlockedReasonKey)
    : undefined;
  const selectedBriefingBlockedReasonText =
    selectedBlockedReasonKey === 'map.reason.notFrontline'
      ? t('map.briefingReason.notFrontline')
      : selectedBlockedReasonKey === 'map.reason.rearBase'
      ? t('map.briefingReason.rearBase')
      : selectedBlockedReasonKey === 'map.reason.hidden'
      ? t('map.briefingReason.hidden')
      : selectedBlockedReasonText;

  const effectiveSquadSize =
    adminConfig.battleSizeOverride ?? selectedSector.squadSize;
  const selectedDefaultBattleOption = selectedDefaultBattleKind
    ? selectedBattleOptions.find(
        (opt) => opt.allowed && opt.kind === selectedDefaultBattleKind
      )
    : undefined;
  const resolvedDefaultKind: BattleKind =
    selectedDefaultBattleKind === 'defend' ||
    (selectedDefaultBattleKind === null && selectedBaseState.underAttack)
      ? 'defend'
      : selectedDefaultBattleKind === 'patrol' ||
        (selectedDefaultBattleKind === null &&
          selectedBaseState.faction === 'allied')
      ? 'patrol'
      : selectedDefaultBattleKind ?? 'assault';
  const defaultForceDisplay = resolveMapBattleForceDisplay(
    pilot,
    selectedSector.id,
    resolvedDefaultKind,
    adminConfig,
    selectedDefaultBattleOption?.sourceId ?? null,
    selectedDefaultBattleOption?.sizeOverride ?? adminConfig.battleSizeOverride,
    selectedDefaultBattleOption?.sizeOverride ?? effectiveSquadSize
  );
  const deployCtaLabel =
    resolvedDefaultKind === 'defend'
      ? t('map.defendBtnForces', {
          ally: defaultForceDisplay.allyText,
          enemy: defaultForceDisplay.enemyText,
        })
      : resolvedDefaultKind === 'patrol'
      ? t('map.patrolBtnForces', {
          ally: defaultForceDisplay.allyText,
          enemy: defaultForceDisplay.enemyText,
        })
      : t('map.assaultBtnForces', {
          ally: defaultForceDisplay.allyText,
          enemy: defaultForceDisplay.enemyText,
        });
  const topDeployCtaLabel = `${getSectorName(
    lang,
    selectedSector.id
  )} · ${deployCtaLabel}`;
  const selectedDropConfig = DROP_CONFIG[selectedSector.difficulty];
  const defaultLevelBand = getEnemyLevelBand(
    selectedDefaultBattleKind ?? 'assault',
    adminConfig.enemyLevel,
    {
      sourceId: selectedDefaultBattleOption?.sourceId,
      hasBoss: isSectorBossActive(selectedSector, adminConfig),
      forceBoss: Boolean(adminConfig.forceBoss),
    }
  );
  const estimatedEnemyLevel =
    adminConfig.battleLevelOffsetOverride !== undefined &&
    adminConfig.battleLevelOffsetOverride !== null
      ? Math.max(1, activeGear.level + adminConfig.battleLevelOffsetOverride)
      : clampEnemyLevel(
          activeGear.level + defaultLevelBand.mid,
          adminConfig.enemyLevel
        );

  const estRegular = calculateSingleEnemyReward(estimatedEnemyLevel, false);
  const estBoss = isSectorBossActive(selectedSector, adminConfig)
    ? calculateSingleEnemyReward(estimatedEnemyLevel + 1, true)
    : null;
  const regularCount = isSectorBossActive(selectedSector, adminConfig)
    ? Math.max(1, effectiveSquadSize - 1)
    : effectiveSquadSize;
  const estFullExp = Math.round(
    (estRegular.exp * regularCount + (estBoss?.exp ?? 0)) *
      adminConfig.rewardMultiplier
  );
  const estFullCr = Math.round(
    (estRegular.credits * regularCount + (estBoss?.credits ?? 0)) *
      adminConfig.rewardMultiplier
  );

  const getCurrentMapBoxSize = () => {
    const el = mapViewportRef.current;
    if (el && el.clientWidth > 0 && el.clientHeight > 0) {
      return { width: el.clientWidth, height: el.clientHeight };
    }
    return mapBoxSize;
  };

  const clampZoom = (z: number) => clampMapZoom(z, activeMapBounds);
  const clampPan = (x: number, y: number, targetZoom = zoom) => {
    const size = getCurrentMapBoxSize();
    return clampMapPan(
      x,
      y,
      targetZoom,
      size.width,
      size.height,
      activeMapBounds
    );
  };

  const visibleFitItems: FitBaseItem[] = useMemo(
    () =>
      activeMap.nodes
        .filter((n) => isVisible(pilot, n.id))
        .map((n) => ({
          x: n.mapPos.x,
          y: n.mapPos.y,
          label: getSectorName(lang, n.id),
          radius: n.baseType === 'capital' ? 28 : 24,
        })),
    [activeMap.nodes, pilot, lang]
  );
  const visibleFitKey = useMemo(
    () => visibleFitItems.map((it) => `${it.x},${it.y},${it.label ?? ''}`).join('|'),
    [visibleFitItems]
  );

  const computePreferredInitialView = (
    size: { width: number; height: number },
    showAll = false
  ) => {
    const focusIds = showAll ? null : pickFocusNodeIds(pilot, isPhone);
    const fitItems = focusIds
      ? activeMap.nodes
          .filter((n) => focusIds.has(n.id) && isVisible(pilot, n.id))
          .map((n) => ({
            x: n.mapPos.x,
            y: n.mapPos.y,
            label: getSectorName(lang, n.id),
            radius: n.baseType === 'capital' ? 28 : 24,
          }))
      : visibleFitItems;
    const firstFocus = focusIds && isPhone ? [...focusIds][0] : null;
    const firstNode = firstFocus
      ? activeMap.nodes.find((n) => n.id === firstFocus)
      : undefined;
    if (firstNode) {
      return computeInitialPhoneMapView(
        firstNode.mapPos,
        size.width,
        size.height,
        activeMapBounds
      );
    }
    if (fitItems.length > 0) {
      return computeFitVisibleBasesView(
        fitItems,
        size.width,
        size.height,
        activeMapBounds
      );
    }
    if (isGeneratedMap) {
      return computeInitialGeneratedMapView(
        startNode.mapPos,
        startNeighborPositions,
        size.width,
        size.height,
        activeMapBounds
      );
    }
    if (isPhone) {
      return computeInitialPhoneMapView(
        selectedSector.mapPos,
        size.width,
        size.height,
        activeMapBounds
      );
    }
    return { zoom: 1, pan: { x: 0, y: 0 } };
  };

  const resetMapView = () => {
    userInteractedRef.current = false;
    const size = getCurrentMapBoxSize();
    const view = computePreferredInitialView(size, true);
    setZoom(view.zoom);
    setPan(view.pan);
  };

  useEffect(() => {
    if (!mapFocusRequest) return;
    const targetSector = getSectorById(mapFocusRequest.sectorId);
    if (targetSector) {
      const size = getCurrentMapBoxSize();
      const safeW = Math.max(120, size.width);
      const safeH = Math.max(120, size.height);
      const viewW = Math.max(1, activeMapBounds.width);
      const viewH = Math.max(1, activeMapBounds.height);
      const baseScale = Math.min(safeW / viewW, safeH / viewH);
      const phoneView = computeInitialPhoneMapView(
        targetSector.mapPos,
        safeW,
        safeH,
        activeMapBounds
      );
      const targetZoom = clampZoom(Math.max(1.6, phoneView.zoom));
      const rawPanX = -(targetSector.mapPos.x - viewW / 2) * baseScale * targetZoom;
      const rawPanY = -(targetSector.mapPos.y - viewH / 2) * baseScale * targetZoom;
      userInteractedRef.current = true;
      setZoom(targetZoom);
      setPan(clampPan(rawPanX, rawPanY, targetZoom));
    }
    clearMapFocusRequest();
  }, [mapFocusRequest, clearMapFocusRequest, activeMapBounds]);

  useEffect(() => {
    if (prevMapIdRef.current !== activeMap.mapId) {
      prevMapIdRef.current = activeMap.mapId;
      userInteractedRef.current = false;
      const size = getCurrentMapBoxSize();
      const view = computePreferredInitialView(size);
      setZoom(view.zoom);
      setPan(view.pan);
    }
  }, [activeMap.mapId]);

  const computePreferredViewRef = useRef(computePreferredInitialView);
  computePreferredViewRef.current = computePreferredInitialView;

  useEffect(() => {
    const el = mapViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const syncSize = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        const nextSize = { width: el.clientWidth, height: el.clientHeight };
        setMapBoxSize(nextSize);
        if (!userInteractedRef.current) {
          const view = computePreferredViewRef.current(nextSize);
          setZoom(view.zoom);
          setPan(view.pan);
        }
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    isPhone,
    isGeneratedMap,
    activeMap.mapId,
    selectedSector.mapPos,
    activeMapBounds.width,
    activeMapBounds.height,
    visibleFitKey,
  ]);

  useEffect(() => {
    const fallback = getFallbackMapBoxSize(isPhone);
    setMapBoxSize((prev) => {
      const el = mapViewportRef.current;
      if (el && el.clientWidth > 0 && el.clientHeight > 0) {
        return { width: el.clientWidth, height: el.clientHeight };
      }
      return prev.width > 0 && prev.height > 0 && prevIsPhoneRef.current === isPhone
        ? prev
        : fallback;
    });

    if (prevIsPhoneRef.current !== isPhone) {
      prevIsPhoneRef.current = isPhone;
      userInteractedRef.current = false;
      const el = mapViewportRef.current;
      const size =
        el && el.clientWidth > 0 && el.clientHeight > 0
          ? { width: el.clientWidth, height: el.clientHeight }
          : fallback;
      const view = computePreferredInitialView(size);
      setZoom(view.zoom);
      setPan(view.pan);
      if (!isPhone) {
        setMapInfoOpen(false);
      }
    }
  }, [
    isPhone,
    isGeneratedMap,
    activeMap.mapId,
    selectedSector.mapPos,
    activeMapBounds.width,
    activeMapBounds.height,
  ]);

  useEffect(() => {
    if (!isPhone) {
      setHintFaded(false);
      return;
    }
    setHintFaded(false);
    const timer = window.setTimeout(() => {
      setHintFaded(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [isPhone]);

  const clearForceLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startForceLongPress = (e: PointerEvent<SVGElement>, text: string) => {
    e.stopPropagation();
    clearForceLongPress();
    didLongPressRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      didLongPressRef.current = true;
      setForceTooltip(text);
    }, 500);
  };

  useEffect(() => clearForceLongPress, []);

  const handleSelectSector = (sectorId: string) => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    if (dragOriginRef.current?.moved) return;
    if (!isVisible(pilot, sectorId)) return;
    soundFx.playClick();
    setForceTooltip(null);
    selectSector(sectorId);
    setPreBattleDetailsOpen(false);
    setDialogSectionsOpen({ missions: true, base: true, intel: true });
    setMobileBriefingOpen(true);
  };

  const handleJumpToBannerSector = (sectorId: string) => {
    if (!isVisible(pilot, sectorId)) return;
    soundFx.playClick();
    selectSector(sectorId);
    requestMapFocus(sectorId);
    setPreBattleDetailsOpen(false);
    setDialogSectionsOpen({ missions: true, base: true, intel: true });
    setMobileBriefingOpen(true);
  };

  useEffect(() => {
    if (!mobileBriefingOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileBriefingOpen(false);
        setAutoRunInfoKey(null);
        setHoveredAutoRunInfoKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileBriefingOpen]);

  const applyZoomDelta = (delta: number) => {
    userInteractedRef.current = true;
    setZoom((z) => {
      const nextZoom = clampZoom(z + delta);
      setPan((prevPan) => clampPan(prevPan.x, prevPan.y, nextZoom));
      return nextZoom;
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setForceTooltip(null);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
        moved: false,
        captured: false,
      };
      pinchBaseRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchBaseRef.current = { dist: Math.max(1, dist), zoom };
      dragOriginRef.current = null;
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchBaseRef.current) {
      userInteractedRef.current = true;
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = clampZoom(
        pinchBaseRef.current.zoom * (dist / pinchBaseRef.current.dist)
      );
      setZoom(nextZoom);
      setPan((prevPan) => clampPan(prevPan.x, prevPan.y, nextZoom));
    } else if (pointersRef.current.size === 1 && dragOriginRef.current) {
      const dx = e.clientX - dragOriginRef.current.x;
      const dy = e.clientY - dragOriginRef.current.y;
      if (Math.hypot(dx, dy) > 6) {
        dragOriginRef.current.moved = true;
        userInteractedRef.current = true;
        if (!dragOriginRef.current.captured) {
          dragOriginRef.current.captured = true;
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }
      }
      if (dragOriginRef.current.moved) {
        setPan(
          clampPan(dragOriginRef.current.panX + dx, dragOriginRef.current.panY + dy)
        );
      }
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.currentTarget as HTMLElement;
    if (target.hasPointerCapture?.(e.pointerId)) {
      target.releasePointerCapture?.(e.pointerId);
    }
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchBaseRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setTimeout(() => {
        dragOriginRef.current = null;
      }, 20);
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    applyZoomDelta(delta);
  };

  const renderNpcRow = (npc: BaseNpcRole) => {
    const hireCost = getHireWingmanCost(selectedSector);
    const canAffordHire = pilot.credits >= hireCost && !pilot.hiredWingman;
    const canAffordEngineer =
      pilot.credits >= ENGINEER_OVERCHARGE_COST && !pilot.engineerShieldBoost;
    const missionActive = Boolean(
      pilot.activeBonusMission && !pilot.activeBonusMission.completed
    );

    switch (npc) {
      case 'quartermaster':
        return (
          <div
            key={npc}
            className="rounded-lg border border-slate-800 bg-[#080C15] p-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex items-start gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  {t('map.npc.quartermaster')}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('map.npc.quartermasterDesc')}
                </div>
              </div>
            </div>
            <button data-tone="see"
              type="button"
              disabled={!servicesAvailable}
              onClick={() => {
                setMobileBriefingOpen(false);
                setActiveTab('shop');
              }}
              className="min-h-[40px] px-3 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-amber-200 text-xs font-semibold shrink-0 cursor-pointer"
            ><BtnIcon n="see" gap />
              {t('map.npc.quartermasterBtn')}
            </button>
          </div>
        );

      case 'mission_officer':
        return (
          <div
            key={npc}
            className="rounded-lg border border-slate-800 bg-[#080C15] p-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex items-start gap-2">
              <ScrollText className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  {t('map.npc.mission_officer')}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('map.npc.mission_officerDesc')}
                </div>
              </div>
            </div>
            <button data-tone="attack"
              type="button"
              disabled={!servicesAvailable || missionActive}
              onClick={() => {
                soundFx.playClick();
                acceptMissionAtBase(selectedSector.id);
              }}
              className="min-h-[40px] px-3 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-sky-200 text-xs font-semibold shrink-0 cursor-pointer"
            ><BtnIcon n="attack" gap />
              {t('map.npc.mission_officerBtn')}
            </button>
          </div>
        );

      case 'pilot_for_hire':
        return (
          <div
            key={npc}
            className="rounded-lg border border-slate-800 bg-[#080C15] p-2.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex items-start gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">
                    {t('map.npc.pilot_for_hire')}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {t('map.npc.pilot_for_hireDesc')}
                  </div>
                </div>
              </div>
              <button data-tone="buy"
                type="button"
                disabled={!servicesAvailable || !canAffordHire}
                onClick={() => {
                  soundFx.playClick();
                  hireWingmanAtBase(selectedSector.id, hireClass);
                }}
                className="min-h-[40px] px-3 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-200 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
              ><BtnIcon n="buy" gap />
                {t('map.npc.pilot_for_hireBtn', { cost: hireCost })}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {MECH_CLASS_LIST.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  disabled={!servicesAvailable}
                  onClick={() => setHireClass(cls.id)}
                  className={`min-h-[32px] px-2 rounded border text-[11px] font-medium cursor-pointer disabled:opacity-40 ${
                    hireClass === cls.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {getClassName(lang, cls.id)}
                </button>
              ))}
            </div>
          </div>
        );

      case 'engineer':
        return (
          <div
            key={npc}
            className="rounded-lg border border-slate-800 bg-[#080C15] p-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex items-start gap-2">
              <Wrench className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100">
                  {t('map.npc.engineer')}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('map.npc.engineerDesc')}
                </div>
              </div>
            </div>
            <button data-tone="buy"
              type="button"
              disabled={!servicesAvailable || !canAffordEngineer}
              onClick={() => {
                soundFx.playClick();
                useEngineerAtBase(selectedSector.id);
              }}
              className="min-h-[40px] px-3 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-purple-200 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="buy" gap />
              {t('map.npc.engineerBtn', { cost: ENGINEER_OVERCHARGE_COST })}
            </button>
          </div>
        );
    }
  };

  const renderBriefingBody = (deployAtTop = false) => {
    const garrisonList =
      selectedBaseState.faction === 'allied'
        ? selectedSector.alliedGarrison
        : selectedSector.hostileGarrison;
    const isAllied = selectedBaseState.faction === 'allied';
    const isDamaged = selectedBaseState.status === 'damaged';
    const isRepairing = selectedBaseState.status === 'repairing';
    const baseHasForcePool = hasBaseForcePool(pilot, selectedSector.id);
    const alliedLifeForPool = isAllied ? selectedBaseState.life : undefined;
    const basePoolReadiness = (() => {
      if (!alliedLifeForPool) return null;
      const worldDayNow = Math.max(
        0,
        Math.floor(pilot.worldClock?.worldDay ?? 0)
      );
      const spareAlloc = allocateSparesAcrossGroups(
        selectedSector,
        alliedLifeForPool,
        worldDayNow,
        {
          baseLifeCfg,
          baseTypesCfg: adminConfig.baseTypes,
          gearRecoveryCfg: adminConfig.gearRecovery,
        }
      );
      const defs = [
        {
          group: 'local' as const,
          state: alliedLifeForPool.localSquad,
          spare: spareAlloc.spareFlyingByGroup.local,
        },
        {
          group: 'garrison' as const,
          state: alliedLifeForPool.garrison,
          spare: spareAlloc.spareFlyingByGroup.garrison,
        },
        {
          group: 'orbital' as const,
          state: alliedLifeForPool.support,
          spare: spareAlloc.spareFlyingByGroup.orbital,
        },
        {
          group: 'patrol' as const,
          state: alliedLifeForPool.patrolSquad,
          spare: spareAlloc.spareFlyingByGroup.patrol,
        },
      ];
      let readySum = 0;
      let totalSum = 0;
      let repairingSum = 0;
      let restingSum = 0;
      const groups: Array<{
        group: 'local' | 'garrison' | 'orbital' | 'patrol';
        ready: number;
        total: number;
      }> = [];
      for (const g of defs) {
        if (!g.state) continue;
        const r = getGroupReadiness(g.state, {
          currentDay: worldDayNow,
          spareFlying: g.spare,
        });
        readySum += r.ready;
        totalSum += r.total;
        repairingSum += r.repairing;
        restingSum += r.resting;
        if (r.total > 0) {
          groups.push({ group: g.group, ready: r.ready, total: r.total });
        }
      }
      return {
        groups,
        readinessText: t('map.autoRun.readinessLine', {
          ready: readySum,
          total: totalSum,
          repairing: repairingSum,
          resting: restingSum,
        }),
      };
    })();

    const defaultBattleKind = selectedDefaultBattleKind;
    const canDeploy = selectedCanDeploy;
    const blockedReasonText = selectedBlockedReasonText;

    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);
    const siege = getBaseSiege(
      selectedBaseState,
      selectedSector.baseType,
      siegeCfg,
      adminConfig.baseLife,
      adminConfig.baseTypes,
      selectedSector.baseTypeVariant
    );
    const siegePct = getSiegePct(siege);
    const curCampaignMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
    const siegeLabel = getBaseSiegeLabel(
      selectedBaseState,
      selectedSector.baseType,
      siegeCfg,
      curCampaignMonth
    );
    const activeGearLv = Math.max(
      1,
      pilot.gears?.[pilot.activeGearId]?.level ?? 1
    );
    const winsRemaining = !isAllied
      ? computeWinsRemaining(siege, siegeCfg, {
          baseType: selectedSector.baseType,
          baseTypeVariant: selectedSector.baseTypeVariant,
          baseTypesCfg: adminConfig.baseTypes,
          sideSize: selectedSector.squadSize,
          gearLevel: activeGearLv,
          siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
            selectedBaseState,
            selectedSector.baseType,
            adminConfig.baseLife,
            adminConfig.baseTypes,
            selectedSector.baseTypeVariant
          ),
        })
      : 0;
    const hpBarDanger = siege.shield === 0 && siegePct.hpPct < 30;
    const siegeLabelClass: Record<BaseSiegeLabel, string> = {
      ally_held: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
      contested: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
      recovering: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
      enemy_held: 'border-red-500/50 bg-red-500/15 text-red-300',
      neutral: 'border-slate-600/70 bg-slate-800 text-slate-300',
    };
    const highestGearLv = getPilotHighestGearLevel(pilot);
    const hpStepAmt = computeBaseRepairAmount('hp', selectedSector.baseType, siegeCfg, {
      life: selectedBaseState.life,
      baseTypesCfg: adminConfig.baseTypes,
      baseTypeVariant: selectedSector.baseTypeVariant,
    });
    const shieldStepAmt = computeBaseRepairAmount(
      'shield',
      selectedSector.baseType,
      siegeCfg,
      {
        life: selectedBaseState.life,
        baseTypesCfg: adminConfig.baseTypes,
        baseTypeVariant: selectedSector.baseTypeVariant,
      }
    );
    const hpMissing = Math.max(0, siege.maxHp - siege.hp);
    const shieldMissing = Math.max(0, siege.maxShield - siege.shield);
    const hpBtnAmt = hpMissing > 0 ? Math.min(hpMissing, hpStepAmt) : hpStepAmt;
    const shieldBtnAmt =
      shieldMissing > 0 ? Math.min(shieldMissing, shieldStepAmt) : shieldStepAmt;
    const hpCost = computeBaseRepairCost('hp', highestGearLv, siegeCfg);
    const shieldCost = computeBaseRepairCost('shield', highestGearLv, siegeCfg);
    const cooldownMo = siegeCfg.repair.cooldownMonths;
    const getRepairDisabledReason = (
      missing: number,
      lastMonth: number | undefined,
      cost: number
    ): string | null => {
      if (isBattleBusy) return t('map.siege.reason.busy');
      if (missing <= 0) return t('map.siege.reason.full');
      if (
        typeof lastMonth === 'number' &&
        curCampaignMonth < lastMonth + cooldownMo
      ) {
        return t('map.siege.reason.cooldown', {
          months: lastMonth + cooldownMo - curCampaignMonth,
        });
      }
      if (pilot.credits < cost) return t('map.siege.reason.no_credits');
      return null;
    };
    const hpDisabledReason = isAllied
      ? getRepairDisabledReason(hpMissing, selectedBaseState.lastRepairHpMonth, hpCost)
      : null;
    const shieldDisabledReason = isAllied
      ? getRepairDisabledReason(
          shieldMissing,
          selectedBaseState.lastRepairShieldMonth,
          shieldCost
        )
      : null;

    const formatFailureReason = (
      reason: string | undefined,
      lastMonth: number | undefined
    ): string => {
      if (reason === 'busy') return t('map.siege.reason.busy');
      if (reason === 'full') return t('map.siege.reason.full');
      if (reason === 'no_credits') return t('map.siege.reason.no_credits');
      if (reason === 'cooldown') {
        const wait =
          typeof lastMonth === 'number'
            ? Math.max(1, lastMonth + cooldownMo - curCampaignMonth)
            : cooldownMo;
        return t('map.siege.reason.cooldown', { months: wait });
      }
      return t('map.siege.reason.not_allied');
    };

    const handleSiegeRepair = (kind: 'hp' | 'shield') => {
      soundFx.playClick();
      const res =
        kind === 'hp'
          ? repairBaseHp(selectedSector.id)
          : repairBaseShield(selectedSector.id);
      if (res.ok) {
        const amt = (res.healed ?? 0).toLocaleString();
        const costStr = (res.cost ?? 0).toLocaleString();
        setRepairFeedback({
          ok: true,
          text: t(
            kind === 'hp'
              ? 'map.siege.repairedHpMsg'
              : 'map.siege.repairedShieldMsg',
            { amount: amt, cost: costStr }
          ),
        });
      } else {
        setRepairFeedback({
          ok: false,
          text: formatFailureReason(
            res.reason,
            kind === 'hp'
              ? selectedBaseState.lastRepairHpMonth
              : selectedBaseState.lastRepairShieldMonth
          ),
        });
      }
    };

    const deployActionBlock = (
      <>
        {/* Deploy Button */}
        <button
          type="button"
          data-testid="map-deploy-btn"
          disabled={!canDeploy}
          title={blockedReasonText}
          onClick={() => {
            if (!defaultBattleKind) return;
            setMobileBriefingOpen(false);
            launchOrOpenMuster(selectedSector.id, undefined, defaultBattleKind);
          }}
          className={`w-full min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-lg font-bold text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
            !canDeploy
              ? 'bg-slate-800 text-slate-400 border border-slate-700'
              : selectedBaseState.underAttack
              ? 'bg-red-500 hover:bg-red-400 text-white cursor-pointer'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
          }`}
        >
          <Rocket className="w-4 h-4" />
          <span>{deployCtaLabel}</span>
        </button>
        {!canDeploy && blockedReasonText && (
          <p
            data-testid="map-deploy-blocked-reason"
            className="text-xs text-slate-400 text-center"
          >
            {blockedReasonText}
          </p>
        )}
      </>
    );

    const closeBriefingDialog = () => {
      setMobileBriefingOpen(false);
      setAutoRunInfoKey(null);
      setHoveredAutoRunInfoKey(null);
    };

    const briefingHeaderContent = (
      <div className="flex items-start justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
            <span
              className={`px-2 py-0.5 rounded border font-semibold ${
                FACTION_BADGE_CLASS[selectedBaseState.faction]
              }`}
            >
              {t(`map.faction.${selectedBaseState.faction}` as never)}
            </span>
            <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-sky-300 font-semibold">
              {getTypeDisplayLabel(selectedSector)}
            </span>
            <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 font-mono-nums text-slate-200 font-bold">
              {t('common.levelShort')}
              {selectedBaseState.life
                ? getBaseLevel(selectedBaseState.life)
                : selectedSector.baseLevel}
            </span>
            <span
              className={`px-2 py-0.5 rounded border font-semibold ${
                isDamaged
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : isRepairing
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {isRepairing
                ? t('map.status.repairing', {
                    months: selectedBaseState.repairMonthsRemaining,
                  })
                : t(`map.status.${selectedBaseState.status}` as never)}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50 leading-tight truncate">
            {getSectorName(lang, selectedSector.id)}
          </h2>
          <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
            <span>{getSectorRegion(lang, selectedSector.id)}</span>
            <span>·</span>
            <span className={DIFFICULTY_TEXT_CLASS[selectedSector.difficulty]}>
              {getDifficultyLabel(lang, selectedSector.difficulty)}
            </span>
            <span>·</span>
            <span className="font-mono-nums text-sky-300 font-semibold">
              {t('map.forcePairSummary', {
                ally: defaultForceDisplay.allyText,
                enemy: defaultForceDisplay.enemyText,
              })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {lifeEnabled && isAllied && isBaseScreenRegistered() && (
            <button data-tone="see"
              type="button"
              data-testid="map-enter-base-btn"
              onClick={() => {
                closeBriefingDialog();
                setPreBattleDetailsOpen(false);
                setExpandedOption(null);
                setIntelOpen(false);
                openBaseScreen(selectedSector.id);
              }}
              className="min-h-[44px] px-3 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            ><BtnIcon n="see" gap />
              {t('map.life.enterBaseBtn')}
            </button>
          )}
          <button
            type="button"
            data-testid="map-dialog-close-btn"
            aria-label={t('map.dialog.close')}
            onClick={closeBriefingDialog}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    );

    void deployAtTop;

    const canEnterBaseInHeader =
      lifeEnabled && isAllied && isBaseScreenRegistered();

    const lifeBlockContent = lifeEnabled ? (() => {
          const info = baseLifeMapMemo.nodeVisuals.get(selectedSector.id);
          if (!info) return null;
          const isEnemyCapital =
            selectedBaseState.faction === 'hostile' &&
            selectedSector.baseType === 'capital';
          const bandLabel =
            lang === 'en' ? info.band.labelEn : info.band.labelVi;
          const enemyCapLabel =
            lang === 'en'
              ? baseLifeCfg.security.enemyCapitalLabelEn ||
                baseLifeCfg.security.enemyCapitalLabelVi
              : baseLifeCfg.security.enemyCapitalLabelVi;
          const chipLabel = isEnemyCapital
            ? enemyCapLabel
            : t('map.life.securityScore', {
                label: bandLabel,
                score: info.score,
              });
          const numLocale = lang === 'vi' ? 'vi-VN' : 'en-US';

          return (
            <div
              data-testid="map-briefing-life-block"
              className="space-y-2 min-w-0"
            >
              {info.canShowSecurity && (
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span
                    data-testid="map-briefing-security-chip"
                    style={{
                      borderColor: info.band.colorHex,
                      color: info.band.colorHex,
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border bg-slate-950/90 text-xs font-semibold min-w-0"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                      style={{ backgroundColor: info.band.colorHex }}
                    />
                    <span className="truncate">{chipLabel}</span>
                  </span>
                </div>
              )}

              {(() => {
                const worldDayNow = Math.max(
                  0,
                  Math.floor(pilot.worldClock?.worldDay ?? 0)
                );
                const sectorOps = getVisibleWorldOps(pilot).filter(
                  (op) =>
                    op.faction === 'hostile' &&
                    (op.status === 'countdown' || op.status === 'active') &&
                    isSectorInWorldOp(op, selectedSector.id)
                );
                const sectorTradeRoutes = isAllied
                  ? getAlliedTradeRoutes(pilot).filter(
                      (r) =>
                        r.a === selectedSector.id ||
                        r.b === selectedSector.id ||
                        r.path.includes(selectedSector.id)
                    )
                  : [];
                const sectorTradeCr = sectorTradeRoutes
                  .filter((r) => r.status !== 'blocked')
                  .reduce((sum, r) => sum + Math.round(r.value), 0);

                if (sectorOps.length === 0 && sectorTradeRoutes.length === 0) {
                  return null;
                }
                return (
                  <div className="space-y-1.5 min-w-0">
                    {sectorOps.map((op) => {
                      const days = getWorldOpDaysLeft(op, worldDayNow);
                      const kindText = getWorldOpKindLabel(
                        op.kind,
                        t,
                        adminConfig?.storyteller,
                        lang
                      );
                      const subText = getWorldOpSubLabel(op.subKind, t);
                      const lineText =
                        op.status === 'countdown'
                          ? t('map.briefing.worldOpCountdown', {
                              kind: kindText,
                              sub: subText,
                              days,
                            })
                          : t('map.briefing.worldOpActive', {
                              kind: kindText,
                              sub: subText,
                              days,
                            });
                      const counterBaseId = op.counterBaseId;
                      return (
                        <div
                          key={op.id}
                          data-testid={`map-briefing-worldop-${op.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-rose-500/40 bg-rose-950/30 px-2.5 py-1.5 text-xs text-rose-100"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0 break-words">
                            <ShieldAlert
                              className="w-3.5 h-3.5 text-rose-300 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{lineText}</span>
                          </span>
                          {counterBaseId &&
                            pilot.baseStates?.[counterBaseId]?.faction ===
                              'allied' &&
                            isBaseScreenRegistered() && (
                              <button data-tone="see"
                                type="button"
                                data-testid={`map-briefing-worldop-mission-${op.id}`}
                                onClick={() => {
                                  setMobileBriefingOpen(false);
                                  openBaseScreen(counterBaseId);
                                }}
                                className="min-h-[44px] md:min-h-[28px] px-2 rounded border border-rose-400/60 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                              ><BtnIcon n="see" gap />
                                {t('map.briefing.worldOpViewMission')}
                              </button>
                            )}
                        </div>
                      );
                    })}
                    {sectorTradeRoutes.length > 0 && (
                      <div
                        data-testid="map-briefing-trade-line"
                        className="flex items-center gap-1.5 text-xs text-emerald-200 break-words"
                      >
                        <Route
                          className="w-3.5 h-3.5 text-emerald-300 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {t('map.tradeRoutes.briefingLine', {
                            count: sectorTradeRoutes.length,
                            cr: sectorTradeCr.toLocaleString(numLocale),
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {isAllied && (() => {
                const autoCfg = sanitizeAutoMissionsConfig(
                  adminConfig.autoMissions
                );
                if (!autoCfg.switchOn) return null;
                const orders = sanitizeBaseAutoOrders(
                  selectedBaseState.autoOrders,
                  autoCfg
                );
                const activeOrders = (['patrol', 'pirate'] as const)
                  .map((k) => orders[k])
                  .filter((o) => o.on);
                if (activeOrders.length === 0) return null;
                const worldDayNow =
                  typeof pilot.worldClock?.worldDay === 'number' &&
                  Number.isFinite(pilot.worldClock.worldDay)
                    ? Math.max(0, pilot.worldClock.worldDay)
                    : 0;
                const timedDays = activeOrders
                  .filter((o) => o.untilDay !== null)
                  .map((o) =>
                    Math.max(0, Math.ceil((o.untilDay as number) - worldDayNow))
                  );
                const autoOrderChipText =
                  timedDays.length > 0
                    ? t('map.life.autoOrderChipDays', {
                        n: Math.max(...timedDays),
                      })
                    : t('map.life.autoOrderChipForever');
                return (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      data-testid="map-briefing-auto-order-chip"
                      className="inline-flex items-center px-2.5 py-1 rounded border border-slate-700 bg-slate-950/90 text-xs font-medium text-slate-200 font-mono-nums"
                    >
                      {autoOrderChipText}
                    </span>
                  </div>
                );
              })()}

              {isAllied && (
                <div
                  data-testid="map-briefing-life-stats"
                  className="text-xs font-mono-nums text-slate-300 leading-snug break-words"
                >
                  {t('map.life.statsLine', {
                    pop: info.pop.toLocaleString(numLocale),
                    supply: info.supply,
                    fund: info.fund.toLocaleString(numLocale),
                    ready: info.ready.toLocaleString(numLocale),
                    cap: info.cap.toLocaleString(numLocale),
                  })}
                </div>
              )}

              {isAllied && (() => {
                const alliedBuffRows = getBaseBuffView(
                  pilot,
                  selectedSector.id,
                  lang,
                  adminConfig.baseBuffs
                );
                return (
                  <div
                    data-testid="map-briefing-base-buffs"
                    className="pt-1.5 border-t border-slate-800/70 space-y-1 min-w-0"
                  >
                    <div className="text-xs font-semibold text-slate-200">
                      {t('baseBuffs.titleCount', { count: alliedBuffRows.length })}
                    </div>
                    <BaseBuffList
                      rows={alliedBuffRows}
                      showReason={true}
                      compact
                      emptyLabel={true}
                      testId="map-briefing-base-buffs-list"
                    />
                  </div>
                );
              })()}
            </div>
          );
        })() : null;
        void canEnterBaseInHeader;

        const takeoverBlockContent = (() => {
          const canShowTakeover =
            isAllied ||
            canSeeIntel(
              'baseBuffRank',
              getEnemyIntelLevel(pilot, selectedSector.id),
              adminConfig
            );
          if (!canShowTakeover) return null;
          return (
            <TakeoverStatusLine
              sectorId={selectedSector.id}
              showButton={isAllied}
              className="rounded-lg border border-amber-500/30 bg-[#080C15] px-2.5 py-2"
              testId="map-briefing-takeover-block"
            />
          );
        })();

        const scoutIntelLineContent = (() => {
          if (
            isAllied ||
            !baseLifeCfg.switches.missions ||
            !selectedBaseState.life ||
            typeof selectedBaseState.life.intelUntil !== 'number' ||
            !Number.isFinite(selectedBaseState.life.intelUntil)
          ) {
            return null;
          }
          const today = Math.max(
            0,
            Math.floor(pilot.worldClock?.worldDay ?? 0)
          );
          const untilDay = Math.floor(selectedBaseState.life.intelUntil);
          if (untilDay < today) return null;
          const info = baseLifeMapMemo.nodeVisuals.get(selectedSector.id);
          const ready = info
            ? info.ready
            : selectedBaseState.life.garrison.ready;
          const score = info
            ? info.score
            : Math.max(
                0,
                Math.min(100, Math.round(selectedBaseState.life.score))
              );
          const days = Math.max(0, untilDay - today);
          return (
            <div
              data-testid="map-briefing-intel-line"
              className="text-xs text-slate-400 font-mono-nums leading-snug break-words"
            >
              {t('map.life.intelHostileLine', { ready, score, days })}
            </div>
          );
        })();

        const enemyFundLineContent = (() => {
          const nationCfg = sanitizeNationConfig(adminConfig.nation);
          if (
            selectedBaseState.faction !== 'hostile' ||
            !nationCfg.enemy.economy?.enabled
          ) {
            return null;
          }
          const enemyIntelLevel = getEnemyIntelLevel(pilot, selectedSector.id);
          if (enemyIntelLevel < 2) return null;
          const numLocale = lang === 'vi' ? 'vi-VN' : 'en-US';
          const info = baseLifeMapMemo.nodeVisuals.get(selectedSector.id);
          const baseFund = Math.max(
            0,
            Math.round(info ? info.fund : selectedBaseState.life?.fund ?? 0)
          );
          const healthyAmount = nationCfg.enemy.fundHealthyAmount ?? 50000;
          let lineText: string;
          if (enemyIntelLevel === 2) {
            const band = getEnemyFundBand(baseFund, healthyAmount * 0.1);
            lineText = t('map.life.hostileFundBandLine', {
              band: t(`command.intel.treasuryBand.${band}` as TranslationKey),
            });
          } else {
            const ready = info
              ? info.ready
              : Math.max(
                  0,
                  Math.round(selectedBaseState.life?.garrison.ready ?? 0)
                );
            const cap = info
              ? info.cap
              : selectedBaseState.life
                ? getBaseGarrisonCap(
                    selectedBaseState.life,
                    selectedSector.baseType,
                    baseLifeCfg
                  )
                : 0;
            lineText = t('map.life.hostileFundExactLine', {
              cr: baseFund.toLocaleString(numLocale),
              ready: ready.toLocaleString(numLocale),
              cap: cap.toLocaleString(numLocale),
            });
          }
          return (
            <div
              data-testid="map-briefing-enemy-fund-line"
              className="text-xs text-slate-300 font-mono-nums leading-snug break-words min-w-0"
            >
              {lineText}
            </div>
          );
        })();

        const managerLineContent = (() => {
          const nationCfg = sanitizeNationConfig(adminConfig.nation);
          if (isAllied && nationCfg.switches.managers) {
            const mgrIds = getBaseManagers(pilot, selectedSector.id);
            const mgrNames = mgrIds
              .map((id) => {
                const c = getRosterById(id);
                return c ? `${c.name} · ${c.title}` : null;
              })
              .filter((x): x is string => Boolean(x));
            const text =
              mgrNames.length > 0
                ? mgrNames.join(', ')
                : t('map.briefing.managerDeputy');
            return (
              <div
                data-testid="map-briefing-manager-line"
                className="text-xs text-slate-300 leading-snug break-words min-w-0"
              >
                {t('map.briefing.managerLine', { text })}
              </div>
            );
          }

          if (
            selectedBaseState.faction === 'hostile' &&
            nationCfg.switches.enemyManagers
          ) {
            const intelLevel = getEnemyIntelLevel(pilot, selectedSector.id);
            const mFlags = describeIntel(intelLevel, 'manager', adminConfig);
            const enemyMgrIds = getHostileBaseManagers(pilot, selectedSector.id);

            let text: string;
            let effectLine = '';
            if (!mFlags.showName) {
              text = t('map.briefing.managerUnknown');
            } else if (enemyMgrIds.length === 0) {
              text = t('map.briefing.managerNone');
            } else {
              const chars = enemyMgrIds
                .map((id) => getRosterById(id))
                .filter((c): c is NonNullable<typeof c> => Boolean(c));
              text =
                chars.map((c) => `${c.name} · ${c.title}`).join(', ') ||
                t('map.briefing.managerNone');
              if (mFlags.showEffects && chars[0]) {
                const effRows = getManagerEffectRows(chars[0].id, nationCfg);
                if (effRows[0]) {
                  effectLine =
                    formatEffectRow(effRows[0], lang) +
                    (effRows.length > 1 ? '…' : '');
                }
              }
            }

            return (
              <div
                data-testid="map-briefing-enemy-manager-line"
                className="text-xs text-red-200/90 leading-snug break-words min-w-0 space-y-0.5"
              >
                <div>{t('map.briefing.managerLine', { text })}</div>
                {effectLine && (
                  <div
                    data-testid="map-briefing-enemy-manager-effect"
                    className="text-[11px] text-slate-300 break-words"
                  >
                    {effectLine}
                  </div>
                )}
              </div>
            );
          }

          return null;
        })();

        const hostileIntelLinesContent = (selectedBaseState.faction === 'hostile' ||
          selectedBaseState.faction === 'neutral') ? (() => {
          const enemyIntelLevel = getEnemyIntelLevel(pilot, selectedSector.id);
          const lines = buildHostileBaseIntelLines(
            selectedBaseState,
            selectedSector.baseType,
            enemyIntelLevel,
            adminConfig,
            lang,
            t,
            getBaseBuffView(pilot, selectedSector.id, lang, adminConfig.baseBuffs)
          );
          const showHostileTextLines = selectedBaseState.faction === 'hostile';
          const hasHostileText =
            showHostileTextLines &&
            Boolean(
              lines.siegeLine ||
                lines.buildingsLine ||
                lines.garrisonLine ||
                lines.securityLine
            );
          const hasBuffLines = lines.baseBuffRows.length > 0;
          if (!hasHostileText && !hasBuffLines) {
            return null;
          }
          return (
            <div
              data-testid="map-briefing-hostile-intel-lines"
              className="rounded-lg border border-slate-800/90 bg-[#080C15] p-2.5 space-y-1 text-xs text-slate-300 min-w-0"
            >
              {showHostileTextLines && lines.siegeLine && (
                <div
                  data-testid="map-briefing-intel-baseSiege"
                  className="font-mono-nums break-words"
                >
                  {lines.siegeLine}
                </div>
              )}
              {showHostileTextLines && lines.buildingsLine && (
                <div
                  data-testid="map-briefing-intel-baseBuildings"
                  className="break-words"
                >
                  {lines.buildingsLine}
                </div>
              )}
              {showHostileTextLines && lines.garrisonLine && (
                <div
                  data-testid="map-briefing-intel-baseGarrison"
                  className="font-mono-nums break-words"
                >
                  {lines.garrisonLine}
                </div>
              )}
              {showHostileTextLines && lines.securityLine && (
                <div
                  data-testid="map-briefing-intel-baseSecurity"
                  className="break-words"
                >
                  {lines.securityLine}
                </div>
              )}
              {hasBuffLines && (
                <div
                  data-testid="map-briefing-intel-baseBuffs"
                  className={`${
                    hasHostileText ? 'pt-1.5 border-t border-slate-800/70' : ''
                  } space-y-1 min-w-0`}
                >
                  <div className="text-xs font-semibold text-slate-200">
                    {t('baseBuffs.titleCount', { count: lines.baseBuffRows.length })}
                  </div>
                  <BaseBuffList
                    rows={lines.baseBuffRows}
                    showReason={lines.baseBuffShowReason}
                    compact
                    testId="map-briefing-hostile-base-buffs-list"
                  />
                </div>
              )}
            </div>
          );
        })() : null;

        /* Base Siege Shield + Capture HP Block */
        const siegeBlockContent = (selectedBaseState.faction !== 'hostile' ||
          canSeeIntel(
            'baseSiege',
            getEnemyIntelLevel(pilot, selectedSector.id),
            adminConfig
          )) ? (
        <div
          data-testid="map-briefing-siege-block"
          className="rounded-lg border border-slate-800/90 bg-[#080C15] p-2.5 space-y-2 min-w-0"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-200">
              {t('map.siege.blockTitle')}
            </span>
            <span
              data-testid="map-briefing-siege-label"
              className={`px-2 py-0.5 rounded border text-[11px] font-semibold shrink-0 ${siegeLabelClass[siegeLabel]}`}
            >
              {t(`map.siege.label.${siegeLabel}` as never)}
            </span>
          </div>

          <div className="space-y-1.5">
            {/* Shield bar */}
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] min-w-0">
                <span className="text-cyan-300 font-medium truncate">
                  {t('map.siege.shieldLabel')}
                </span>
                <span className="font-mono-nums text-slate-200 font-semibold shrink-0">
                  {siege.shield.toLocaleString()} / {siege.maxShield.toLocaleString()} ({siegePct.shieldPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  data-testid="map-briefing-siege-shield-bar"
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${siegePct.shieldPct}%` }}
                />
              </div>
            </div>

            {/* Capture HP bar */}
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] min-w-0">
                <span
                  className={`font-medium truncate ${
                    hpBarDanger ? 'text-red-300' : 'text-amber-300'
                  }`}
                >
                  {t('map.siege.hpLabel')}
                </span>
                <span className="font-mono-nums text-slate-200 font-semibold shrink-0">
                  {siege.hp.toLocaleString()} / {siege.maxHp.toLocaleString()} ({siegePct.hpPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  data-testid="map-briefing-siege-hp-bar"
                  data-danger={hpBarDanger ? 'true' : 'false'}
                  className={`h-full transition-all ${
                    hpBarDanger ? 'bg-red-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${siegePct.hpPct}%` }}
                />
              </div>
            </div>
          </div>

          {!isAllied && (
            <p
              data-testid="map-briefing-siege-wins"
              className="text-[11px] text-amber-300 font-medium"
            >
              {t('map.siege.winsRemaining', { wins: winsRemaining })}
            </p>
          )}

          {isAllied && (
            <div
              data-testid="map-briefing-siege-repairs"
              className="space-y-1.5 pt-1 border-t border-slate-800/80"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <div className="space-y-0.5 min-w-0">
                  <button data-tone="grow"
                    type="button"
                    data-testid="briefing-repair-hp-btn"
                    disabled={Boolean(hpDisabledReason)}
                    onClick={() => handleSiegeRepair('hp')}
                    className="w-full min-h-[44px] px-2.5 py-1.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 text-amber-200 font-semibold text-xs leading-tight cursor-pointer disabled:cursor-not-allowed"
                  ><BtnIcon n="repair" gap />
                    {t('map.siege.repairHpBtn', {
                      amount: hpBtnAmt.toLocaleString(),
                      cost: hpCost.toLocaleString(),
                    })}
                  </button>
                  {hpDisabledReason && (
                    <p
                      data-testid="briefing-repair-hp-reason"
                      className="text-[11px] text-slate-400 px-0.5"
                    >
                      {hpDisabledReason}
                    </p>
                  )}
                </div>

                <div className="space-y-0.5 min-w-0">
                  <button data-tone="grow"
                    type="button"
                    data-testid="briefing-repair-shield-btn"
                    disabled={Boolean(shieldDisabledReason)}
                    onClick={() => handleSiegeRepair('shield')}
                    className="w-full min-h-[44px] px-2.5 py-1.5 rounded border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500 text-cyan-200 font-semibold text-xs leading-tight cursor-pointer disabled:cursor-not-allowed"
                  ><BtnIcon n="repair" gap />
                    {t('map.siege.repairShieldBtn', {
                      amount: shieldBtnAmt.toLocaleString(),
                      cost: shieldCost.toLocaleString(),
                    })}
                  </button>
                  {shieldDisabledReason && (
                    <p
                      data-testid="briefing-repair-shield-reason"
                      className="text-[11px] text-slate-400 px-0.5"
                    >
                      {shieldDisabledReason}
                    </p>
                  )}
                </div>
              </div>

              {repairFeedback && (
                <p
                  data-testid="briefing-repair-feedback"
                  className={`text-[11px] font-medium ${
                    repairFeedback.ok ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {repairFeedback.text}
                </p>
              )}
            </div>
          )}
        </div>
        ) : null;

        /* Under Attack Urgent Alert */
        const alertsAndTelemetryContent = (
          <>
        {selectedBaseState.underAttack && (
          <div className="rounded-lg border border-red-500/60 bg-red-500/15 px-3 py-2 text-xs text-red-200 flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              {t('map.underAttack', {
                months: selectedBaseState.attackCountdownMonths,
              })}
            </span>
          </div>
        )}

        {isSectorBossActive(selectedSector, adminConfig) && !isAllied && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300 flex items-center gap-2 font-semibold">
            <Skull className="w-4 h-4 shrink-0" />
            <span>{t('map.bossWarning')}</span>
          </div>
        )}
          </>
        );

        /* Pre-battle intro: single short line + collapsible Details section */
        const prebattleIntroContent = (
        <div
          data-testid="prebattle-intro"
          className="rounded-lg border border-slate-800/90 bg-[#080C15] p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[13px] text-slate-200 font-medium break-words min-w-0">
              {isAllied
                ? t('battle.alliedIntroSummary', {
                    baseType: getCleanBaseTypeLabel(selectedSector),
                    level: selectedBaseState.life
                      ? getBaseLevel(selectedBaseState.life)
                      : selectedSector.baseLevel,
                  })
                : defaultForceDisplay.hasForceCommit
                  ? t('battle.preBattleForceSummary', {
                      ally: defaultForceDisplay.allyText,
                      enemy: defaultForceDisplay.enemyText,
                      level: estimatedEnemyLevel,
                    })
                  : t('battle.preBattleSummary', {
                      region: getSectorRegion(lang, selectedSector.id),
                      difficulty: getDifficultyLabel(
                        lang,
                        selectedSector.difficulty
                      ),
                      size: effectiveSquadSize,
                      level: estimatedEnemyLevel,
                    })}
            </p>
            <button
              type="button"
              data-testid="prebattle-details-toggle"
              aria-expanded={preBattleDetailsOpen}
              onClick={() => setPreBattleDetailsOpen((v) => !v)}
              className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sky-300 text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>
                {preBattleDetailsOpen
                  ? t('battle.detailsHide')
                  : t('battle.detailsShow')}
              </span>
              {preBattleDetailsOpen ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>
          </div>
          {preBattleDetailsOpen && (
            <p
              data-testid="prebattle-details-content"
              className="text-[13px] text-slate-300 leading-relaxed pt-2 border-t border-slate-800/80"
            >
              {getSectorDesc(lang, selectedSector.id)}
            </p>
          )}
        </div>
        );

        /* Base Forces (when hasBaseForcePool) or Legacy Stationed Fleet Icons */
        const forcesBoxContent = baseHasForcePool ? (
          <div
            data-testid="map-base-forces-box"
            className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-1.5 min-w-0"
          >
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{t('map.baseForcesTitle')}</span>
            </div>
            {isAllied ? (
              <div className="space-y-1 min-w-0">
                {(basePoolReadiness?.groups ?? []).map((row) => (
                  <div
                    key={row.group}
                    data-testid={`map-base-force-row-${row.group}`}
                    className="flex items-center justify-between gap-2 text-xs text-slate-200 min-w-0"
                  >
                    <span className="truncate">
                      {t(`forceCommit.group.${row.group}` as TranslationKey)}{' '}
                    </span>
                    <span className="font-mono-nums font-semibold text-sky-300 shrink-0">
                      {row.ready}/{row.total}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              (() => {
                const enemyKind = defaultBattleKind ?? 'assault';
                const enemyIntel = getBattleEnemyIntel(
                  pilot,
                  selectedSector.id,
                  enemyKind
                );
                const enemyView = getForceCommitView(
                  pilot,
                  selectedSector.id,
                  enemyKind,
                  adminConfig,
                  selectedDefaultBattleOption?.sourceId ?? null,
                  selectedDefaultBattleOption?.sizeOverride ??
                    adminConfig.battleSizeOverride
                );
                const enemyTotal =
                  enemyView.switchOn && enemyView.enemy.totalInBattle > 0
                    ? enemyView.enemy.totalInBattle
                    : effectiveSquadSize;
                const fmt = formatEnemyForceByIntel(
                  enemyTotal,
                  enemyIntel,
                  adminConfig,
                  true
                );
                const enemyLine =
                  fmt.mode === 'unknown'
                    ? t('map.baseForces.enemyUnknown')
                    : fmt.mode === 'approx'
                    ? t('map.baseForces.enemyApprox', { n: enemyTotal })
                    : t('map.baseForces.enemyExact', { n: enemyTotal });
                return (
                  <div
                    data-testid="map-base-forces-enemy-summary"
                    className="text-xs font-mono-nums text-slate-200 break-words"
                  >
                    {enemyLine}
                  </div>
                );
              })()
            )}
          </div>
        ) : (
          <div
            data-testid="map-garrison-legacy-box"
            className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-2"
          >
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>{t('map.garrisonTitle')}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {garrisonList.map((spec, idx) => (
                <div
                  key={`${spec.classId}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-slate-950/90 px-2 py-1"
                >
                  <FighterSvg
                    classId={spec.classId}
                    side={isAllied ? 'ally' : 'enemy'}
                    size="sm"
                    className="w-7 h-5 shrink-0"
                  />
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-slate-200 flex items-center gap-1">
                      <span>{getClassName(lang, spec.classId)}</span>
                      <span className="font-mono-nums text-sky-300">
                        ×{spec.count}
                      </span>
                    </div>
                    {spec.isBoss && (
                      <span className="text-[9px] font-bold uppercase text-orange-400">
                        BOSS
                      </span>
                    )}
                    {spec.isStructure && (
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        {t('battle.structureTag')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

        /* Base Forces Overview (MAP-FORCES-1) */
        const forcesOverviewContent = isAllied ? (
          (() => {
            const fb = getBaseForceBadges(pilot, selectedSector.id, adminConfig);
            const outgoingMarches = getMarchLines(pilot).filter(
              (m) => m.fromId === selectedSector.id
            );
            const lines: { key: string; text: string; tone?: string }[] = [];
            if (fb.orbit.commander > 0) {
              lines.push({
                key: 'commander',
                text: t('map.forces.cardLine.commander', {
                  n: fb.orbit.commander,
                }),
                tone: 'text-amber-300',
              });
            }
            if (fb.orbit.national > 0) {
              lines.push({
                key: 'national',
                text: t('map.forces.cardLine.national', {
                  n: fb.orbit.national,
                }),
                tone: 'text-slate-200',
              });
            }
            if (fb.orbit.base > 0) {
              lines.push({
                key: 'base',
                text: t('map.forces.cardLine.base', { n: fb.orbit.base }),
                tone: 'text-orange-300',
              });
            }
            if (fb.garrison > 0) {
              lines.push({
                key: 'garrison',
                text: t('map.forces.cardLine.garrison', { n: fb.garrison }),
                tone: 'text-sky-300',
              });
            }
            if (fb.patrol > 0) {
              lines.push({
                key: 'patrol',
                text: t('map.forces.cardLine.patrol', { n: fb.patrol }),
                tone: 'text-emerald-300',
              });
            }
            if (fb.pirateHunt > 0) {
              lines.push({
                key: 'pirateHunt',
                text: t('map.forces.cardLine.pirateHunt', { n: fb.pirateHunt }),
                tone: 'text-amber-200',
              });
            }
            if (fb.besiegers !== null && fb.besiegers > 0) {
              lines.push({
                key: 'besiegers',
                text: t('map.forces.cardLine.besiegers', { n: fb.besiegers }),
                tone: 'text-red-300 font-semibold',
              });
            }
            for (const m of outgoingMarches) {
              lines.push({
                key: `march-${m.toId}-${m.kind}`,
                text: t('map.forces.cardLine.march', {
                  to: getSectorName(lang, m.toId),
                  n: m.gear,
                }),
                tone: 'text-sky-200',
              });
            }
            if (lines.length === 0) return null;
            return (
              <div
                data-testid="map-base-forces-card-summary"
                className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-1 min-w-0"
              >
                <div className="text-xs font-semibold text-slate-200">
                  {t('map.forces.cardTitle')}
                </div>
                <div className="space-y-0.5">
                  {lines.map((line) => (
                    <div
                      key={line.key}
                      className={`text-xs ${line.tone ?? 'text-slate-300'}`}
                    >
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()) : null;

        /* Monthly Income & Repair Status */
        const incomeAndServicesContent = (
          <>
        <div className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('map.incomeTitle')}</span>
            </span>
            {isAllied && !isDamaged && !isRepairing && (
              <span className="font-mono-nums font-bold text-emerald-400">
                +{selectedBaseIncome.credits.toLocaleString()} CR · +
                {selectedBaseIncome.warPoints} WP / mo
              </span>
            )}
          </div>

          {isAllied && isDamaged && (
            <div className="space-y-2">
              <p className="text-xs text-amber-300">
                {t('map.incomeZeroDamaged')}
              </p>
              <button
                type="button"
                disabled={pilot.credits < selectedSector.repairCost}
                onClick={() => {
                  soundFx.playClick();
                  repairBase(selectedSector.id);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Wrench className="w-4 h-4" />
                <span>
                  {t('map.repairBtn', {
                    cost: selectedSector.repairCost.toLocaleString(),
                    months: selectedSector.repairMonths,
                  })}
                </span>
              </button>
            </div>
          )}

          {isAllied && isRepairing && (
            <p className="text-xs text-sky-300">
              {t('map.repairInProgress', {
                months: selectedBaseState.repairMonthsRemaining,
              })}
            </p>
          )}

          {!isAllied && (
            <p className="text-xs text-slate-400">
              {t('map.incomeZeroHostile')} (
              +{selectedSector.monthlyCredits.toLocaleString()} CR · +
              {selectedSector.monthlyWarPoints} WP / mo)
            </p>
          )}
        </div>

        {/* Resident NPCs & Services */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
            <span>{t('map.servicesTitle')}</span>
            {!servicesAvailable && (
              <span className="text-[11px] text-amber-400 font-normal">
                <Lock className="w-3 h-3 inline mr-1" />
                {isAllied
                  ? t('map.status.damaged')
                  : t(`map.faction.${selectedBaseState.faction}` as never)}
              </span>
            )}
          </div>

          {!servicesAvailable && (
            <div className="rounded border border-slate-800/90 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-400">
              {isAllied
                ? t('map.servicesLockedDamaged')
                : t('map.servicesLockedHostile')}
            </div>
          )}

          <div className="space-y-2">
            {selectedSector.npcs.map((npc) => renderNpcRow(npc))}
          </div>
        </div>
          </>
        );

        /* Combat Telemetry Summary */
        const telemetrySummaryContent = (
        <div className="divide-y divide-slate-800/80 border-y border-slate-800/80 text-xs">
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-slate-400">{t('map.enemyEstimate')}</span>
            <span
              data-testid="map-enemy-estimate-value"
              className="font-mono-nums font-semibold text-slate-100"
            >
              {defaultForceDisplay.enemyText === '?'
                ? t('map.enemyUnknownLabel')
                : defaultForceDisplay.enemyText}{' '}
              × ~{t('common.levelShort')}
              {estimatedEnemyLevel}
            </span>
          </div>
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-slate-400">{t('map.rewardRate')}</span>
            <span className="font-mono-nums font-semibold text-emerald-400">
              ~{estFullExp} EXP · ~{estFullCr.toLocaleString()} CR
            </span>
          </div>
          <div className="py-2 flex items-center justify-between gap-2">
            <span className="text-slate-400">{t('map.dropOdds')}</span>
            <span className="font-mono-nums font-semibold text-amber-400">
              {selectedDropConfig.rarityWeights.epic}% /{' '}
              {selectedDropConfig.rarityWeights.legendary}%
            </span>
          </div>
        </div>
        );

        /* Available Battle Options ("Trận có thể đánh") */
        const missionsSectionContent = (() => {
          const autoMissionsCfg = sanitizeAutoMissionsConfig(
            adminConfig.autoMissions
          );
          const autoMissionsSwitchOn = autoMissionsCfg.switchOn;
          const autoTotalHours = Math.max(
            0,
            autoMissionsCfg.rounds * autoMissionsCfg.hoursPerRound
          );
          const rawWorldDayNow =
            typeof pilot.worldClock?.worldDay === 'number' &&
            Number.isFinite(pilot.worldClock.worldDay)
              ? Math.max(0, pilot.worldClock.worldDay)
              : 0;
          const activeAutoRuns = getAutoRunView(
            pilot,
            selectedSector.id
          ).filter((r) => !r.outcome && r.round < r.rounds);
          const enemyIntelLvl = getEnemyIntelLevel(pilot, selectedSector.id);
          const showRunningAutoRuns =
            activeAutoRuns.length > 0 && (isAllied || enemyIntelLvl >= 2);
          const baseReadinessText = basePoolReadiness?.readinessText ?? null;

          const buildBaseRowLabel = (opt: (typeof selectedAllowedMapOptions)[number]) => {
            const optionSize = opt.sizeOverride ?? effectiveSquadSize;
            const missionMatch =
              opt.kind === 'mission' && opt.sourceId
                ? selectedBaseState.life?.missions?.find(
                    (m) => m.id === opt.sourceId
                  )
                : undefined;
            const optForce = resolveMapBattleForceDisplay(
              pilot,
              selectedSector.id,
              opt.kind,
              adminConfig,
              opt.sourceId ?? null,
              opt.sizeOverride ?? adminConfig.battleSizeOverride,
              optionSize
            );
            const optForceSummary = t('map.forcePairSummary', {
              ally: optForce.allyText,
              enemy: optForce.enemyText,
            });
            return opt.labelKey
              ? `${t(opt.labelKey as TranslationKey)} (${optForceSummary})`
              : missionMatch
              ? `${t(`baseScreen.missions.kind.${missionMatch.kind}` as TranslationKey)} (${optForceSummary})`
              : t(`map.optionLabelForces.${opt.kind}` as TranslationKey, {
                  ally: optForce.allyText,
                  enemy: optForce.enemyText,
                });
          };

          const baseLabelCounts = new Map<string, number>();
          for (const opt of selectedAllowedMapOptions) {
            const base = buildBaseRowLabel(opt);
            baseLabelCounts.set(base, (baseLabelCounts.get(base) ?? 0) + 1);
          }
          const dupTitleSeen = new Map<string, number>();

          const autoRunnableEntries: Array<{
            ref: AutoMissionRef;
            escortStateKey: string;
          }> = [];
          if (isAllied && autoMissionsSwitchOn) {
            for (const opt of selectedAllowedMapOptions) {
              const supports =
                opt.kind === 'patrol' ||
                (opt.kind === 'event' && isPirateIncidentId(opt.sourceId)) ||
                (opt.kind === 'mission' && Boolean(opt.sourceId));
              if (!supports) continue;
              const alreadyRunning = (pilot.autoRuns ?? []).some((r) => {
                if (
                  r.sectorId !== selectedSector.id ||
                  r.round >= r.rounds
                ) {
                  return false;
                }
                if (opt.kind === 'patrol') {
                  return r.kind === 'patrol' && !r.sourceId;
                }
                if (opt.kind === 'event') {
                  return (
                    r.kind === 'pirate' &&
                    (!opt.sourceId ||
                      !r.sourceId ||
                      r.sourceId === opt.sourceId)
                  );
                }
                return (
                  opt.kind === 'mission' &&
                  r.kind === 'mission' &&
                  r.sourceId === opt.sourceId
                );
              });
              if (alreadyRunning) continue;
              const ref: AutoMissionRef | null =
                opt.kind === 'patrol'
                  ? { kind: 'patrol', sectorId: selectedSector.id }
                  : opt.kind === 'event' && isPirateIncidentId(opt.sourceId)
                  ? {
                      kind: 'pirate',
                      sectorId: selectedSector.id,
                      sourceId: opt.sourceId,
                      ...(opt.sizeOverride !== undefined
                        ? { sizeOverride: opt.sizeOverride }
                        : {}),
                    }
                  : opt.kind === 'mission' && opt.sourceId
                  ? {
                      kind: 'mission',
                      sectorId: selectedSector.id,
                      sourceId: opt.sourceId,
                    }
                  : null;
              if (!ref) continue;
              const key = `${selectedSector.id}:${opt.kind}:${opt.sourceId ?? 'default'}`;
              autoRunnableEntries.push({ ref, escortStateKey: key });
            }
          }

          const handleAutoDeployAll = () => {
            let started = 0;
            let skipped = 0;
            let firstFailReason: string | null = null;
            for (let i = 0; i < autoRunnableEntries.length; i += 1) {
              const entry = autoRunnableEntries[i];
              const overrideVal = Object.prototype.hasOwnProperty.call(
                escortOverrideByKey,
                entry.escortStateKey
              )
                ? escortOverrideByKey[entry.escortStateKey]
                : undefined;
              const res = startAutoRun(
                entry.ref,
                overrideVal !== undefined
                  ? { cmdrPick: overrideVal }
                  : undefined
              );
              if (res.ok) {
                started += 1;
              } else {
                const reasonKey =
                  `map.autoRun.reason.${res.reason ?? 'no_ready_gear'}` as TranslationKey;
                if (!firstFailReason) {
                  firstFailReason = t(reasonKey);
                }
                if (res.reason === 'no_ready_gear') {
                  skipped += autoRunnableEntries.length - i;
                  break;
                }
                skipped += 1;
              }
            }
            if (skipped === 0) {
              setAutoRunFeedback(
                t('map.autoRun.autoDeployAllDone', { started })
              );
            } else {
              setAutoRunFeedback(
                t('map.autoRun.autoDeployAllSummary', {
                  started,
                  skipped,
                  reason:
                    firstFailReason ??
                    t('map.autoRun.reason.no_ready_gear'),
                })
              );
            }
          };

          const dedupedBlockedRows = (() => {
            const map = new Map<
              string,
              { key: string; name: string; reason: string; count: number }
            >();
            for (const opt of selectedBlockedMapOptions) {
              const name = opt.labelKey
                ? t(opt.labelKey as TranslationKey, { size: selectedSector.squadSize })
                : t(`map.optionLabel.${opt.kind}` as TranslationKey, {
                    size: selectedSector.squadSize,
                  });
              const reason = opt.reasonKey
                ? t(opt.reasonKey as TranslationKey)
                : '';
              const groupKey = `${name}__${reason}`;
              const existing = map.get(groupKey);
              if (existing) {
                existing.count += 1;
              } else {
                map.set(groupKey, { key: groupKey, name, reason, count: 1 });
              }
            }
            return Array.from(map.values());
          })();

          return (
            <>
              <div
                data-testid="map-briefing-options"
                className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-2 min-w-0"
              >
                {selectedAllowedMapOptions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-200">
                      {t('map.briefingOptionsTitle')}
                    </div>
                    {autoRunnableEntries.length >= 2 && (
                      <button data-tone="auto"
                        type="button"
                        data-testid="map-auto-deploy-all-btn"
                        onClick={handleAutoDeployAll}
                        className={`${
                          isPhone ? 'min-h-[38px]' : 'min-h-[30px]'
                        } px-2.5 rounded-md border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-[11px] font-bold whitespace-nowrap cursor-pointer`}
                      ><BtnIcon n="auto" gap />
                        {t('map.autoRun.autoDeployAllBtn', {
                          count: autoRunnableEntries.length,
                        })}
                      </button>
                    )}
                  </div>
                )}
                {baseReadinessText && (
                  <p
                    data-testid="map-base-readiness"
                    className="text-xs font-mono-nums text-slate-300 break-words"
                  >
                    {baseReadinessText}
                  </p>
                )}
                {selectedAllowedMapOptions.length > 0 ? (
                  <div className="space-y-1.5 min-w-0">
                    {selectedAllowedMapOptions.map((opt) => {
                      const OptionIcon =
                        opt.kind === 'defend'
                          ? Shield
                          : opt.kind === 'patrol'
                          ? Compass
                          : Swords;
                      const iconColor =
                        opt.kind === 'defend'
                          ? 'text-red-400'
                          : opt.kind === 'patrol'
                          ? 'text-emerald-400'
                          : opt.kind === 'event'
                          ? 'text-rose-400'
                          : 'text-amber-400';
                      const optionSize = opt.sizeOverride ?? effectiveSquadSize;
                      const optionKey = `${opt.kind}_${opt.sourceId ?? 'default'}`;
                      const isExpanded =
                        expandedOption?.sectorId === selectedSector.id &&
                        expandedOption.key === optionKey;
                      const toggleExpand = () =>
                        setExpandedOption((prev) =>
                          prev?.sectorId === selectedSector.id &&
                          prev.key === optionKey
                            ? null
                            : { sectorId: selectedSector.id, key: optionKey }
                        );
                      const missionMatch =
                        opt.kind === 'mission' && opt.sourceId
                          ? selectedBaseState.life?.missions?.find(
                              (m) => m.id === opt.sourceId
                            )
                          : undefined;
                      const optForce = resolveMapBattleForceDisplay(
                        pilot,
                        selectedSector.id,
                        opt.kind,
                        adminConfig,
                        opt.sourceId ?? null,
                        opt.sizeOverride ?? adminConfig.battleSizeOverride,
                        optionSize
                      );
                      const optForceSummary = t('map.forcePairSummary', {
                        ally: optForce.allyText,
                        enemy: optForce.enemyText,
                      });
                      const baseRowLabel = opt.labelKey
                        ? `${t(opt.labelKey as TranslationKey)} (${optForceSummary})`
                        : missionMatch
                        ? `${t(`baseScreen.missions.kind.${missionMatch.kind}` as TranslationKey)} (${optForceSummary})`
                        : t(`map.optionLabelForces.${opt.kind}` as TranslationKey, {
                            ally: optForce.allyText,
                            enemy: optForce.enemyText,
                          });

                      const isBoss = isSectorBossActive(
                        selectedSector,
                        adminConfig
                      );
                      const hasLevelOverride =
                        adminConfig.battleLevelOffsetOverride !== undefined &&
                        adminConfig.battleLevelOffsetOverride !== null;
                      const optBand = hasLevelOverride
                        ? null
                        : getEnemyLevelBand(opt.kind, adminConfig.enemyLevel, {
                            sourceId: opt.sourceId,
                            hasBoss: isBoss,
                            forceBoss: Boolean(adminConfig.forceBoss),
                          });
                      const optMinLv = hasLevelOverride
                        ? Math.max(
                            1,
                            activeGear.level +
                              adminConfig.battleLevelOffsetOverride!
                          )
                        : clampEnemyLevel(
                            activeGear.level + optBand!.min,
                            adminConfig.enemyLevel
                          );
                      const optMaxLv = hasLevelOverride
                        ? optMinLv
                        : clampEnemyLevel(
                            activeGear.level + optBand!.max,
                            adminConfig.enemyLevel
                          );
                      const optMidLv = hasLevelOverride
                        ? optMinLv
                        : clampEnemyLevel(
                            activeGear.level + optBand!.mid,
                            adminConfig.enemyLevel
                          );
                      const maxDiff = optMaxLv - activeGear.level;
                      const rangeColorClass = levelConClass(maxDiff);
                      const dupCount = baseLabelCounts.get(baseRowLabel) ?? 1;
                      let rowLabel = baseRowLabel;
                      if (dupCount > 1) {
                        const lvDiff =
                          optMinLv === optMaxLv
                            ? `Lv.${optMinLv}`
                            : `Lv.${optMinLv}-${optMaxLv}`;
                        const seq = (dupTitleSeen.get(baseRowLabel) ?? 0) + 1;
                        dupTitleSeen.set(baseRowLabel, seq);
                        rowLabel = `${baseRowLabel} · ${lvDiff} #${seq}`;
                      }

                      const roster = getEnemyArchetypeRoster(
                        optionSize,
                        selectedSector.id
                      );
                      const classCounts = new Map<MechClassId, number>();
                      if (roster && roster.length > 0) {
                        for (let i = 0; i < optionSize; i++) {
                          const arch = roster[i % roster.length];
                          const cls = ENEMY_ARCHETYPE_DEFS[arch].classId;
                          classCounts.set(cls, (classCounts.get(cls) ?? 0) + 1);
                        }
                      }
                      const mixParts = MECH_CLASS_LIST.flatMap((c) => {
                        const cnt = classCounts.get(c.id) ?? 0;
                        return cnt > 0
                          ? [`${cnt} ${getClassName(lang, c.id)}`]
                          : [];
                      });

                      const optRegularReward = calculateSingleEnemyReward(
                        optMidLv,
                        false
                      );
                      const optBossReward = isBoss
                        ? calculateSingleEnemyReward(optMidLv + 1, true)
                        : null;
                      const optRegularCount = isBoss
                        ? Math.max(1, optionSize - 1)
                        : optionSize;
                      const optExp = Math.round(
                        (optRegularReward.exp * optRegularCount +
                          (optBossReward?.exp ?? 0)) *
                          adminConfig.rewardMultiplier
                      );
                      const optCr = Math.round(
                        (optRegularReward.credits * optRegularCount +
                          (optBossReward?.credits ?? 0)) *
                          adminConfig.rewardMultiplier
                      );

                      const supportsAuto =
                        isAllied &&
                        autoMissionsSwitchOn &&
                        (opt.kind === 'patrol' ||
                          (opt.kind === 'event' &&
                            isPirateIncidentId(opt.sourceId)) ||
                          (opt.kind === 'mission' && Boolean(opt.sourceId)));
                      const matchingAutoRun = supportsAuto
                        ? (pilot.autoRuns ?? []).find((r) => {
                            if (
                              r.sectorId !== selectedSector.id ||
                              r.round >= r.rounds
                            ) {
                              return false;
                            }
                            if (opt.kind === 'patrol') {
                              return r.kind === 'patrol' && !r.sourceId;
                            }
                            if (opt.kind === 'event') {
                              return (
                                r.kind === 'pirate' &&
                                (!opt.sourceId ||
                                  !r.sourceId ||
                                  r.sourceId === opt.sourceId)
                              );
                            }
                            if (opt.kind === 'mission') {
                              return (
                                r.kind === 'mission' &&
                                r.sourceId === opt.sourceId
                              );
                            }
                            return false;
                          }) ?? null
                        : null;
                      const autoMissionRef: AutoMissionRef | null =
                        opt.kind === 'patrol'
                          ? { kind: 'patrol', sectorId: selectedSector.id }
                          : opt.kind === 'event' &&
                            isPirateIncidentId(opt.sourceId)
                          ? {
                              kind: 'pirate',
                              sectorId: selectedSector.id,
                              sourceId: opt.sourceId,
                              ...(opt.sizeOverride !== undefined
                                ? { sizeOverride: opt.sizeOverride }
                                : {}),
                            }
                          : opt.kind === 'mission' && opt.sourceId
                          ? {
                              kind: 'mission',
                              sectorId: selectedSector.id,
                              sourceId: opt.sourceId,
                            }
                          : null;
                      const optionBtnHeight = isPhone
                        ? 'min-h-[44px]'
                        : 'min-h-[36px]';
                      const isAutoInfoOpen =
                        autoRunInfoKey === optionKey ||
                        hoveredAutoRunInfoKey === optionKey;
                      const autoReadyCount =
                        !matchingAutoRun && supportsAuto && autoMissionRef
                          ? computeCommittedGroupsForAuto(
                              pilot,
                              selectedSector.id,
                              (autoMissionRef.kind === 'pirate'
                                ? 'pirate'
                                : 'patrol') as ForceCommitColumnId,
                              Math.max(
                                0,
                                Math.floor(pilot.worldClock?.worldDay ?? 0)
                              ),
                              adminConfig
                            ).reduce((acc, g) => acc + g.total, 0)
                          : 0;
                      const cmdrPickOpts = getCommanderPickOptions(
                        pilot,
                        selectedSector.id,
                        adminConfig
                      );
                      const commanderPosId = getCommanderPosition(
                        pilot,
                        adminConfig
                      );
                      const cmdrManualAvail =
                        cmdrPickOpts.posted + escortReadyTotal;
                      const cmdrAutoAvail = cmdrPickOpts.max;
                      const hasAnyCmdrFleet =
                        cmdrManualAvail > 0 || cmdrAutoAvail > 0;
                      const autoNoReadyGear =
                        !matchingAutoRun &&
                        supportsAuto &&
                        Boolean(autoMissionRef) &&
                        autoReadyCount <= 0 &&
                        cmdrAutoAvail <= 0;

                      const escortStateKey = `${selectedSector.id}:${opt.kind}:${opt.sourceId ?? 'default'}`;
                      const showEscortStepper =
                        !matchingAutoRun && hasAnyCmdrFleet;
                      const baseLeadGear = Math.max(
                        0,
                        Math.floor(autoMissionsCfg.baseLeadGear ?? 1)
                      );
                      const defaultEscortPlan = showEscortStepper
                        ? getForceCommitView(
                            pilot,
                            selectedSector.id,
                            opt.kind,
                            adminConfig,
                            opt.sourceId ?? null,
                            opt.sizeOverride ?? adminConfig.battleSizeOverride
                          )
                        : null;
                      const manualCeiling = defaultEscortPlan
                        ? defaultEscortPlan.ally.battleCeiling
                        : 0;
                      const cmdrSquadCount = defaultEscortPlan
                        ? defaultEscortPlan.ally.nonBaseCount
                        : 1;
                      const manualFreePlaces = Math.max(
                        0,
                        manualCeiling - cmdrSquadCount
                      );
                      const baseReadyForLead = supportsAuto
                        ? autoReadyCount
                        : defaultEscortPlan?.ally.hasCommittingBase
                          ? Math.max(0, defaultEscortPlan.ally.totalRequested)
                          : 0;
                      const manualLeadGear = Math.min(
                        baseLeadGear,
                        baseReadyForLead,
                        manualFreePlaces
                      );
                      const manualMax = Math.min(
                        cmdrManualAvail,
                        Math.max(0, manualFreePlaces - manualLeadGear)
                      );
                      const battleCeilingGlobal =
                        getEffectiveBattleCeiling(adminConfig);
                      const autoTotalEst =
                        supportsAuto && autoMissionRef
                          ? Math.min(
                              battleCeilingGlobal,
                              Math.max(autoReadyCount, optionSize)
                            )
                          : 0;
                      const autoLeadGear = Math.min(
                        baseLeadGear,
                        autoReadyCount,
                        autoTotalEst
                      );
                      const autoMax =
                        supportsAuto && autoMissionRef
                          ? Math.min(
                              cmdrAutoAvail,
                              Math.max(0, autoTotalEst - autoLeadGear)
                            )
                          : 0;
                      const rowMax =
                        supportsAuto && autoMissionRef
                          ? Math.max(manualMax, autoMax)
                          : manualMax;
                      const hasManualEscort =
                        showEscortStepper &&
                        Object.prototype.hasOwnProperty.call(
                          escortOverrideByKey,
                          escortStateKey
                        );
                      const defaultDisplayCount =
                        manualFreePlaces > 0 ? manualMax : autoMax;
                      const effectiveRowCount = hasManualEscort
                        ? Math.max(
                            0,
                            Math.min(rowMax, escortOverrideByKey[escortStateKey])
                          )
                        : defaultDisplayCount;
                      const effectiveManualCount = hasManualEscort
                        ? Math.max(
                            0,
                            Math.min(
                              manualMax,
                              escortOverrideByKey[escortStateKey]
                            )
                          )
                        : manualMax;
                      const effectiveAutoCount = hasManualEscort
                        ? Math.max(
                            0,
                            Math.min(autoMax, escortOverrideByKey[escortStateKey])
                          )
                        : autoMax;
                      const liveEscortPlan =
                        showEscortStepper && manualFreePlaces > 0
                          ? getForceCommitView(
                              pilot,
                              selectedSector.id,
                              opt.kind,
                              adminConfig,
                              opt.sourceId ?? null,
                              opt.sizeOverride ?? adminConfig.battleSizeOverride,
                              effectiveManualCount,
                              effectiveManualCount
                            )
                          : defaultEscortPlan;
                      const liveBaseJoined = liveEscortPlan
                        ? liveEscortPlan.ally.rows.reduce(
                            (sum, r) =>
                              sum + (r.escort ? 0 : Math.max(0, r.count)),
                            0
                          )
                        : 0;
                      const autoBaseEst =
                        supportsAuto && autoMissionRef
                          ? Math.min(
                              autoReadyCount,
                              Math.max(0, autoTotalEst - effectiveAutoCount)
                            )
                          : 0;
                      const hasInputDraft = Object.prototype.hasOwnProperty.call(
                        escortInputDraftByKey,
                        escortStateKey
                      );
                      const inputValueStr = hasInputDraft
                        ? escortInputDraftByKey[escortStateKey]
                        : String(effectiveRowCount);
                      const setEscortNumber = (nextVal: number) => {
                        const clamped = Math.max(
                          0,
                          Math.min(rowMax, Math.floor(nextVal))
                        );
                        setEscortOverrideByKey((prev) => ({
                          ...prev,
                          [escortStateKey]: clamped,
                        }));
                        setEscortInputDraftByKey((prev) => {
                          if (
                            !Object.prototype.hasOwnProperty.call(
                              prev,
                              escortStateKey
                            )
                          ) {
                            return prev;
                          }
                          const next = { ...prev };
                          delete next[escortStateKey];
                          return next;
                        });
                      };
                      const commitEscortInput = () => {
                        const raw = escortInputDraftByKey[escortStateKey];
                        if (raw === undefined) return;
                        const parsed = parseInt(raw.trim(), 10);
                        if (Number.isFinite(parsed)) {
                          setEscortNumber(parsed);
                        } else {
                          setEscortInputDraftByKey((prev) => {
                            const next = { ...prev };
                            delete next[escortStateKey];
                            return next;
                          });
                        }
                      };
                      const resetEscortToDefault = () => {
                        setEscortOverrideByKey((prev) => {
                          const next = { ...prev };
                          delete next[escortStateKey];
                          return next;
                        });
                        setEscortInputDraftByKey((prev) => {
                          const next = { ...prev };
                          delete next[escortStateKey];
                          return next;
                        });
                      };

                      return (
                        <div key={optionKey}>
                          <div
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            data-testid={`map-option-row-${opt.kind}`}
                            onClick={toggleExpand}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleExpand();
                              }
                            }}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/90 bg-slate-950/80 px-2.5 py-2 cursor-pointer hover:border-slate-700 transition-colors min-w-0"
                          >
                            <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-slate-100">
                              <OptionIcon
                                className={`w-4 h-4 shrink-0 ${iconColor}`}
                              />
                              <span className="truncate">{rowLabel}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              )}
                            </div>
                            <div
                              className={
                                isPhone
                                  ? 'flex items-center gap-1.5 w-full min-w-0'
                                  : 'flex flex-wrap items-center gap-1.5 shrink-0'
                              }
                            >
                              {matchingAutoRun && (
                                <span
                                  data-testid={`map-option-auto-running-${opt.kind}`}
                                  className="text-[11px] font-semibold text-slate-300 px-1.5"
                                >
                                  {t('map.autoRun.runningTag')}
                                </span>
                              )}
                              <button data-tone="attack"
                                type="button"
                                data-testid={`map-option-deploy-${opt.kind}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMobileBriefingOpen(false);
                                  if (matchingAutoRun) {
                                    joinAutoRun(matchingAutoRun.id);
                                  } else {
                                    launchOrOpenMuster(selectedSector.id, {
                                      kind: opt.kind,
                                      sourceId: opt.sourceId ?? null,
                                      ...(showEscortStepper
                                        ? {
                                            escortCount: effectiveManualCount,
                                            cmdrPick: effectiveManualCount,
                                          }
                                        : {}),
                                    });
                                  }
                                }}
                                onKeyDown={(e) => e.stopPropagation()}
                                className={`${optionBtnHeight} ${
                                  isPhone
                                    ? 'flex-1 min-w-0 px-2'
                                    : 'px-3 shrink-0'
                                } rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap`}
                              >
                                <Rocket className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {matchingAutoRun
                                    ? t('map.autoRun.joinDeployBtn')
                                    : t('map.deployShort')}
                                </span>
                              </button>
                              {!matchingAutoRun &&
                                supportsAuto &&
                                autoMissionRef && (
                                  <div
                                    className={
                                      isPhone
                                        ? 'flex items-center gap-1 flex-[1.35] min-w-0'
                                        : 'inline-flex items-center gap-1 shrink-0'
                                    }
                                    onMouseEnter={() => {
                                      if (!isPhone) {
                                        setHoveredAutoRunInfoKey(optionKey);
                                      }
                                    }}
                                    onMouseLeave={() => {
                                      if (!isPhone) {
                                        setHoveredAutoRunInfoKey((cur) =>
                                          cur === optionKey ? null : cur
                                        );
                                      }
                                    }}
                                  >
                                    <button data-tone="auto"
                                      type="button"
                                      data-testid={`map-option-auto-${opt.kind}`}
                                      disabled={autoNoReadyGear}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (autoNoReadyGear) return;
                                        const res = startAutoRun(
                                          autoMissionRef,
                                          hasManualEscort
                                            ? { cmdrPick: effectiveAutoCount }
                                            : undefined
                                        );
                                        if (res.ok) {
                                          setAutoRunFeedback(null);
                                        } else {
                                          const reasonKey =
                                            `map.autoRun.reason.${res.reason ?? 'no_ready_gear'}` as TranslationKey;
                                          setAutoRunFeedback(
                                            t('map.autoRun.failReason', {
                                              reason: t(reasonKey),
                                            })
                                          );
                                        }
                                      }}
                                      onKeyDown={(e) => e.stopPropagation()}
                                      className={`${optionBtnHeight} ${
                                        isPhone
                                          ? 'flex-1 min-w-0 px-2'
                                          : 'px-3 shrink-0'
                                      } rounded-md border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-slate-100 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap`}
                                    >{!isPhone && <BtnIcon n="auto" />}
                                      <span className={isPhone ? 'whitespace-normal leading-tight' : 'truncate'}>
                                        {t('map.autoRun.autoDeployBtnHours', {
                                          hours: autoTotalHours,
                                        })}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`map-option-auto-info-${opt.kind}`}
                                      aria-label={t('map.autoRun.infoBtnAria')}
                                      aria-expanded={isAutoInfoOpen}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAutoRunInfoKey((cur) =>
                                          cur === optionKey ? null : optionKey
                                        );
                                      }}
                                      onKeyDown={(e) => e.stopPropagation()}
                                      className={`${
                                        isPhone
                                          ? 'min-h-[44px] w-9 shrink-0'
                                          : 'min-h-[36px] min-w-[36px] shrink-0'
                                      } rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer`}
                                    >
                                      <Info className="w-4 h-4 shrink-0" />
                                    </button>
                                  </div>
                                )}
                            </div>
                          </div>
                          {autoNoReadyGear && (
                            <p
                              data-testid={`map-option-auto-disabled-reason-${opt.kind}`}
                              className="mt-1 px-1 text-[11px] text-amber-300/90 break-words"
                            >
                              {t('map.autoRun.noReadyGearDisabled')}
                            </p>
                          )}
                          {showEscortStepper && (
                            <div
                              data-testid={`map-option-escort-row-${opt.kind}`}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 rounded border border-amber-500/25 bg-slate-950/70 px-2.5 py-1.5 flex flex-col gap-1 min-w-0"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="text-xs font-semibold text-amber-200 break-words">
                                  {t('battle.cmdrOptionRowLabel')}
                                </span>
                                <div className="flex flex-wrap items-center gap-1 min-w-0">
                                  <button
                                    type="button"
                                    data-testid={`map-option-escort-min-${opt.kind}`}
                                    disabled={effectiveRowCount <= 0}
                                    onClick={() => setEscortNumber(0)}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[36px] px-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-[11px] font-semibold inline-flex items-center justify-center cursor-pointer"
                                  >
                                    {t('prestage.escortJoinMin')}
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`map-option-escort-dec-${opt.kind}`}
                                    aria-label={t('battle.escortDecAria')}
                                    disabled={effectiveRowCount <= 0}
                                    onClick={() =>
                                      setEscortNumber(effectiveRowCount - 1)
                                    }
                                    className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[28px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                                  >
                                    −
                                  </button>
                                  <span
                                    data-testid={`map-option-escort-val-${opt.kind}`}
                                    className="sr-only"
                                  >
                                    {effectiveRowCount}
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    data-testid={`map-option-escort-input-${opt.kind}`}
                                    aria-label={t('prestage.escortJoinInput')}
                                    value={inputValueStr}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      setEscortInputDraftByKey((prev) => ({
                                        ...prev,
                                        [escortStateKey]: raw,
                                      }));
                                      const parsed = parseInt(raw.trim(), 10);
                                      if (Number.isFinite(parsed)) {
                                        setEscortOverrideByKey((prev) => ({
                                          ...prev,
                                          [escortStateKey]: Math.max(
                                            0,
                                            Math.min(rowMax, parsed)
                                          ),
                                        }));
                                      }
                                    }}
                                    onBlur={commitEscortInput}
                                    onKeyDown={(e) => {
                                      e.stopPropagation();
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        commitEscortInput();
                                      }
                                    }}
                                    className="w-12 min-h-[44px] sm:min-h-[28px] px-1.5 rounded border border-slate-700 bg-slate-900 text-center font-mono-nums text-xs font-bold text-slate-100 focus:outline-none focus:border-amber-400"
                                  />
                                  <span className="text-[11px] font-mono-nums text-slate-400 shrink-0">
                                    {t('battle.escortMaxUnit', {
                                      max: rowMax,
                                    })}
                                  </span>
                                  <button
                                    type="button"
                                    data-testid={`map-option-escort-inc-${opt.kind}`}
                                    aria-label={t('battle.escortIncAria')}
                                    disabled={effectiveRowCount >= rowMax}
                                    onClick={() =>
                                      setEscortNumber(effectiveRowCount + 1)
                                    }
                                    className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[28px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold inline-flex items-center justify-center cursor-pointer"
                                  >
                                    +
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`map-option-escort-max-${opt.kind}`}
                                    disabled={effectiveRowCount >= rowMax}
                                    onClick={() => setEscortNumber(rowMax)}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[36px] px-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-[11px] font-semibold inline-flex items-center justify-center cursor-pointer"
                                  >
                                    {t('prestage.escortJoinMax')}
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`map-option-escort-default-${opt.kind}`}
                                    onClick={resetEscortToDefault}
                                    className="min-h-[44px] sm:min-h-[28px] px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-sky-300 cursor-pointer whitespace-nowrap"
                                  >
                                    {t('battle.escortDefaultBtn')}
                                  </button>
                                </div>
                              </div>
                              <div
                                data-testid={`map-option-escort-live-${opt.kind}`}
                                className="flex flex-col gap-0.5 text-[11px] font-mono-nums text-slate-300 break-words whitespace-normal min-w-0 max-w-full"
                              >
                                <p
                                  data-testid={`map-option-escort-live-manual-${opt.kind}`}
                                  className="break-words whitespace-normal"
                                >
                                  {manualFreePlaces <= 0
                                    ? t('battle.cmdrOptionManualFull', {
                                        cmdr: cmdrSquadCount,
                                        max: manualCeiling,
                                      })
                                    : t('battle.cmdrOptionLineManual', {
                                        base: liveBaseJoined,
                                        fleet: effectiveManualCount,
                                        cmdr: cmdrSquadCount,
                                      })}
                                </p>
                                {supportsAuto && autoMissionRef && (
                                  <>
                                    <p
                                      data-testid={`map-option-escort-live-auto-${opt.kind}`}
                                      className="break-words whitespace-normal"
                                    >
                                      {t('battle.cmdrOptionLineAuto', {
                                        base: autoBaseEst,
                                        fleet: effectiveAutoCount,
                                      })}
                                    </p>
                                    {effectiveAutoCount === 0 && autoMax === 0 && (
                                      <p
                                        data-testid={`map-option-escort-auto-reason-${opt.kind}`}
                                        className="text-[11px] text-amber-300/90 break-words whitespace-normal"
                                      >
                                        {Math.max(0, autoTotalEst - autoLeadGear) <= 0
                                          ? t('battle.cmdrOptionAutoNoPlace')
                                          : cmdrAutoAvail <= 0 &&
                                            escortReadyTotal > 0 &&
                                            commanderPosId &&
                                            commanderPosId !== selectedSector.id &&
                                            cmdrPickOpts.posted <= 0
                                          ? t('battle.cmdrOptionAutoElsewhere', {
                                              currentBase: getSectorName(
                                                lang,
                                                commanderPosId
                                              ),
                                              thisBase: getSectorName(
                                                lang,
                                                selectedSector.id
                                              ),
                                              n: escortReadyTotal,
                                            })
                                          : t('battle.cmdrOptionAutoNoReady')}
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                          {!matchingAutoRun &&
                            supportsAuto &&
                            autoMissionRef &&
                            isAutoInfoOpen && (
                              <p
                                data-testid={`map-option-auto-info-box-${opt.kind}`}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-1 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-2 text-xs text-slate-200 leading-relaxed break-words"
                              >
                                {t('map.autoRun.infoText', {
                                  hours: autoTotalHours,
                                })}
                              </p>
                            )}
                    {isExpanded && (
                      <div
                        data-testid={`map-option-preview-${opt.kind}`}
                        className="mt-1 rounded border border-slate-800/90 bg-slate-900/75 px-2.5 py-2 text-[11px] leading-snug space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-x-1">
                          <span className="text-slate-400 font-semibold">
                            {t('map.preview.allyLabel')}:
                          </span>
                          <span className="text-slate-100 font-mono-nums">
                            {t('map.preview.shipsLv', {
                              size: optForce.hasForceCommit
                                ? optForce.allyText
                                : optionSize,
                              level: activeGear.level,
                            })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1">
                          <span className="text-slate-400 font-semibold">
                            {t('map.preview.enemyLabel')}:
                          </span>
                          <span
                            className={`font-mono-nums font-semibold ${rangeColorClass}`}
                          >
                            {t('map.preview.shipsLvRange', {
                              size: optionSize,
                              min: optMinLv,
                              max: optMaxLv,
                            })}
                          </span>
                          {isBoss && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-red-950/80 border border-red-500/40 text-red-300 text-[10px] font-bold uppercase">
                              {t('map.preview.bossTag')}
                            </span>
                          )}
                        </div>
                        {mixParts.length > 0 && (
                          <div className="text-slate-300 break-words">
                            <span className="text-slate-400">
                              {t('map.preview.mixLabel')}:{' '}
                            </span>
                            {mixParts.join(' · ')}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-1">
                          <span className="text-slate-400">
                            {t('map.preview.rewardLabel')}:
                          </span>
                          <span className="font-mono-nums text-emerald-300">
                            ~{optExp} EXP · ~{optCr.toLocaleString()} CR
                          </span>
                        </div>
                        {maxDiff >= 5 && (
                          <div
                            data-testid={`map-option-preview-warn-${opt.kind}`}
                            className="text-red-400 font-semibold"
                          >
                            {t('map.preview.highDangerWarn', {
                              diff: maxDiff,
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p
              data-testid="map-briefing-options-blocked"
              className="text-xs text-slate-400 leading-relaxed"
            >
              {selectedBriefingBlockedReasonText}
            </p>
          )}
          {dedupedBlockedRows.length > 0 && (
            <div
              data-testid="map-blocked-options-list"
              className="pt-1 border-t border-slate-800/70 space-y-1"
            >
              <div className="text-[11px] font-semibold text-slate-400">
                {t('map.blockedOptionsTitle')}
              </div>
              {dedupedBlockedRows.map((row) => (
                <div
                  key={row.key}
                  data-testid="map-blocked-option-row"
                  className="text-xs text-slate-400 flex items-center justify-between gap-2"
                >
                  <span className="truncate">
                    {row.count > 1 ? `${row.name} x${row.count}` : row.name}
                  </span>
                  {row.reason && (
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {row.reason}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          {autoRunFeedback && (
            <p
              data-testid="map-autorun-feedback"
              className="text-xs text-slate-300 break-words"
            >
              {autoRunFeedback}
            </p>
          )}
        </div>

        {showRunningAutoRuns && (
          <div
            data-testid="map-running-autoruns"
            className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-2 min-w-0"
          >
            <div className="text-xs font-semibold text-slate-200 font-mono-nums">
              {t('map.autoRun.runningHeader', { n: activeAutoRuns.length })}
            </div>
            <div className="space-y-1.5 min-w-0">
              {activeAutoRuns.map((run) => {
                const rawRun = (pilot.autoRuns ?? []).find(
                  (r) => r.id === run.id
                );
                let hoursLeft: number | null = null;
                if (
                  rawRun &&
                  typeof rawRun.nextRoundWorldDay === 'number' &&
                  Number.isFinite(rawRun.nextRoundWorldDay) &&
                  typeof rawRun.hoursPerRound === 'number' &&
                  Number.isFinite(rawRun.hoursPerRound) &&
                  rawRun.hoursPerRound > 0
                ) {
                  const hoursToNext = Math.max(
                    0,
                    (rawRun.nextRoundWorldDay - rawWorldDayNow) * 24
                  );
                  const remRoundsAfterNext = Math.max(
                    0,
                    rawRun.rounds - rawRun.round - 1
                  );
                  const rawTotalHours =
                    hoursToNext + remRoundsAfterNext * rawRun.hoursPerRound;
                  hoursLeft = Math.max(
                    1,
                    Math.ceil(Math.max(0, rawTotalHours - 1e-6))
                  );
                }
                return (
                <div
                  key={run.id}
                  data-testid={`map-running-autorun-${run.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/90 bg-slate-950/80 px-2.5 py-2 min-w-0"
                >
                  <span className="text-xs text-slate-200 font-mono-nums break-words min-w-0">
                    {hoursLeft !== null
                      ? t('map.autoRun.runningRowHours', {
                          kind: t(`map.autoRun.kind.${run.kind}` as TranslationKey),
                          our: run.ourStart,
                          enemy: run.enemyStart,
                          round: run.round,
                          rounds: run.rounds,
                          hours: hoursLeft,
                          enemyLeft: run.enemyLeft,
                        })
                      : t('map.autoRun.runningRow', {
                          kind: t(`map.autoRun.kind.${run.kind}` as TranslationKey),
                          our: run.ourStart,
                          enemy: run.enemyStart,
                          round: run.round,
                          rounds: run.rounds,
                          enemyLeft: run.enemyLeft,
                        })}
                  </span>
                  {isAllied && (
                    <button data-tone="attack"
                      type="button"
                      data-testid={`map-running-autorun-join-${run.id}`}
                      onClick={() => {
                        setMobileBriefingOpen(false);
                        joinAutoRun(run.id);
                      }}
                      className={`${
                        isPhone ? 'min-h-[44px]' : 'min-h-[36px]'
                      } px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer whitespace-nowrap`}
                    >
                      <Rocket className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('map.autoRun.joinBtn')}</span>
                    </button>
                  )}
                </div>
                );
              })}
            </div>
          </div>
        )}
            </>
          );
        })();

        const hasAnyIntelContent = Boolean(
          scoutIntelLineContent ||
            enemyFundLineContent ||
            managerLineContent ||
            hostileIntelLinesContent
        );

        const bodyContent = (
          <div className="grid gap-3 min-w-0 items-start lg:grid-cols-[1fr_2fr] lg:grid-rows-[auto_1fr]">
            {/* Section 1: Missions */}
            <section
              data-testid="map-dialog-section-missions"
              className="rounded-lg border border-slate-800/90 bg-[#080C15]/60 overflow-hidden"
            >
              <button
                type="button"
                data-testid="map-dialog-toggle-missions"
                aria-expanded={dialogSectionsOpen.missions}
                onClick={() =>
                  setDialogSectionsOpen((prev) => ({
                    ...prev,
                    missions: !prev.missions,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-bold uppercase tracking-wider text-amber-200 hover:bg-slate-800/40 cursor-pointer"
              >
                <span>{t('map.dialog.sectionMissions')}</span>
                {dialogSectionsOpen.missions ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>
              {dialogSectionsOpen.missions && (
                <div className="p-3 pt-1 space-y-3 border-t border-slate-800/70">
                  {alertsAndTelemetryContent}
                  {telemetrySummaryContent}
                  {missionsSectionContent}
                </div>
              )}
            </section>

            {/* Section 2: Base (siege HP/shield shown ONCE here) */}
            <section
              data-testid="map-dialog-section-base"
              className="lg:col-start-2 lg:row-start-1 lg:row-span-2 rounded-lg border border-slate-800/90 bg-[#080C15]/60 overflow-hidden"
            >
              <button
                type="button"
                data-testid="map-dialog-toggle-base"
                aria-expanded={dialogSectionsOpen.base}
                onClick={() =>
                  setDialogSectionsOpen((prev) => ({
                    ...prev,
                    base: !prev.base,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-bold uppercase tracking-wider text-teal-200 hover:bg-slate-800/40 cursor-pointer"
              >
                <span>{t('map.dialog.sectionBase')}</span>
                {dialogSectionsOpen.base ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>
              {dialogSectionsOpen.base && (
                <div className="p-3 pt-2 border-t border-slate-800/70 [&>*]:mb-3 [&>*]:break-inside-avoid lg:columns-2 lg:gap-3">
                  {lifeBlockContent}
                  {takeoverBlockContent}
                  {forcesBoxContent}
                  {forcesOverviewContent}
                  {siegeBlockContent}
                  {incomeAndServicesContent}
                </div>
              )}
            </section>

            {/* Section 3: Intel */}
            <section
              data-testid="map-dialog-section-intel"
              className="rounded-lg border border-slate-800/90 bg-[#080C15]/60 overflow-hidden"
            >
              <button
                type="button"
                data-testid="map-dialog-toggle-intel"
                aria-expanded={dialogSectionsOpen.intel}
                onClick={() =>
                  setDialogSectionsOpen((prev) => ({
                    ...prev,
                    intel: !prev.intel,
                  }))
                }
                className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-bold uppercase tracking-wider text-sky-200 hover:bg-slate-800/40 cursor-pointer"
              >
                <span>{t('map.dialog.sectionIntel')}</span>
                {dialogSectionsOpen.intel ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>
              {dialogSectionsOpen.intel && (
                <div className="p-3 pt-2 space-y-2.5 border-t border-slate-800/70">
                  {scoutIntelLineContent}
                  {enemyFundLineContent}
                  {managerLineContent}
                  {hostileIntelLinesContent}
                  {prebattleIntroContent}
                  {!hasAnyIntelContent && (
                    <p className="text-xs text-slate-400">
                      {t('map.dialog.emptyIntel')}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-end md:items-center justify-center p-0 md:p-4">
            <div
              className="absolute inset-0"
              aria-hidden="true"
              onClick={closeBriefingDialog}
            />
            <section
              ref={detailPanelRef}
              role="dialog"
              aria-modal="true"
              aria-label={getSectorName(lang, selectedSector.id)}
              data-testid="map-detail-panel"
              className="relative z-10 w-full md:w-[80vw] md:max-w-[1500px] max-h-[88dvh] md:max-h-[88vh] rounded-t-2xl md:rounded-xl border border-slate-700/90 bg-[#0C121D] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Sticky header */}
              <div className="shrink-0 border-b border-slate-800 bg-[#0A0F18] px-4 py-3">
                {briefingHeaderContent}
              </div>

              {/* Scrollable body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
                {bodyContent}
              </div>

              {/* Always-visible sticky footer */}
              <div className="shrink-0 border-t border-slate-800 bg-[#0A0F18] px-4 py-3 space-y-1.5">
                {deployActionBlock}
              </div>
            </section>
          </div>
        );
  };

  return (
    <div
      data-testid="map-scroll-container"
      className={
        isPhone
          ? 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 pt-1.5 pb-1 space-y-1.5'
          : 'flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-2.5 sm:space-y-3'
      }
    >
      {/* Header: Compact single-toolbar on Phone and Desktop/Tablet */}
      {isPhone ? (
        <div
          data-testid="map-compact-header"
          className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-2 py-1 space-y-1 max-h-[72px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-1 min-w-0">
            <div className="inline-flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="map-forces-toggle"
                aria-pressed={showMapForces}
                onClick={toggleShowMapForces}
                className={`min-h-[28px] px-1.5 py-0.5 rounded border text-[11px] leading-4 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showMapForces
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {t('map.forces.toggle')}
              </button>
              <button
                type="button"
                data-testid="map-forces-legend-btn"
                onClick={() => setForcesLegendOpen(true)}
                aria-label={t('map.forces.legendBtnAria')}
                className="w-7 h-7 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-sky-300 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="map-trade-routes-toggle"
                aria-pressed={showTradeRoutes}
                onClick={toggleShowTradeRoutes}
                className={`min-h-[28px] px-1.5 py-0.5 rounded border text-[11px] leading-4 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showTradeRoutes
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >{!isPhone && <BtnIcon n="map" gap />}
                {t('map.tradeRoutes.toggle')}
              </button>
              <button
                type="button"
                data-testid="map-legend-toggle-btn"
                aria-expanded={legendStripOpen}
                onClick={() => setLegendStripOpen((v) => !v)}
                className={`min-h-[28px] px-1.5 py-0.5 rounded border text-[11px] leading-4 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  legendStripOpen
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >{!isPhone && <BtnIcon n="help" gap />}
                {t('map.legendToggleBtn')}
              </button>
            </div>
            <button
              type="button"
              data-testid="map-info-btn"
              onClick={() => setMapInfoOpen(true)}
              aria-label={t('map.infoBtnAria')}
              title={t('map.pageSubtitle')}
              className="w-10 h-10 -my-1.5 -mr-1 shrink-0 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-sky-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              data-testid="map-income-chip"
              title={t('map.monthlyTotal', {
                cr: totalIncome.credits.toLocaleString(),
                wp: totalIncome.warPoints,
              })}
              className="inline-flex items-center px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-[11px] leading-4 font-mono-nums font-semibold text-emerald-300 whitespace-nowrap"
            >
              {t('map.monthlyTotalShort', {
                cr: totalIncome.credits.toLocaleString(),
                wp: totalIncome.warPoints,
              })}
            </span>
          </div>
        </div>
      ) : (
        <div
          data-testid="map-desktop-header"
          className="rounded-lg border border-slate-800/90 bg-[#0C121D]/95 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              data-testid="map-forces-toggle"
              aria-pressed={showMapForces}
              onClick={toggleShowMapForces}
              className={`min-h-[34px] px-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showMapForces
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {t('map.forces.toggle')}
            </button>
            <button
              type="button"
              data-testid="map-forces-legend-btn"
              onClick={() => setForcesLegendOpen(true)}
              aria-label={t('map.forces.legendBtnAria')}
              className="w-[34px] h-[34px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-sky-300 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="map-trade-routes-toggle"
              aria-pressed={showTradeRoutes}
              onClick={toggleShowTradeRoutes}
              className={`min-h-[34px] px-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showTradeRoutes
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            ><BtnIcon n="map" gap />
              {t('map.tradeRoutes.toggle')}
            </button>
            <button
              type="button"
              data-testid="map-legend-toggle-btn"
              aria-expanded={legendStripOpen}
              onClick={() => setLegendStripOpen((v) => !v)}
              className={`min-h-[34px] px-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                legendStripOpen
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            ><BtnIcon n="help" gap />
              {t('map.legendToggleBtn')}
            </button>
            <span
              data-testid="map-income-chip"
              className="inline-flex flex-wrap items-center gap-1 min-h-[34px] px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-xs font-mono-nums font-semibold text-emerald-300 whitespace-nowrap"
            >
              {t('map.monthlyTotal', {
                cr: totalIncome.credits.toLocaleString(),
                wp: totalIncome.warPoints,
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAdvanceMonth}
              className="min-h-[34px] px-3 inline-flex items-center justify-center gap-1.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>{t('map.advanceMonth')}</span>
            </button>

            <button
              type="button"
              data-testid="map-header-deploy-btn"
              disabled={!selectedCanDeploy}
              title={selectedBlockedReasonText}
              onClick={() => {
                if (!selectedDefaultBattleKind) return;
                launchOrOpenMuster(
                  selectedSector.id,
                  undefined,
                  selectedDefaultBattleKind
                );
              }}
              className="disabled:hidden min-h-[34px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>{topDeployCtaLabel}</span>
            </button>
          </div>
        </div>
      )}

      {/* Merged Single-Line Alerts & Banners (most urgent + "+N" tap to expand) */}
      <NextStepBar onSelectSector={handleSelectSector} />
      {!isPhone && <BaseFinderBlock onSelect={handleSelectSector} />}
      {(() => {
        const allRunningAuto = (pilot.autoRuns ?? []).filter(
          (r) =>
            r.round < r.rounds &&
            r.ourLeft > 0 &&
            r.enemyLeft > 0 &&
            isVisible(pilot, r.sectorId)
        );
        const items: Array<{ key: string; node: ReactNode }> = [];
        const hasRaid = Boolean(lastRaidNotice && lastRaidNotice.length > 0);

        if (lastRaidNotice && lastRaidNotice.length > 0) {
          for (const r of lastRaidNotice) {
            const raidVisible = isVisible(pilot, r.sectorId);
            const lineContent = (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span className="min-w-0 truncate">
                  {r.musterDaysLeft !== undefined
                    ? t('map.raidNoticeIncoming', {
                        sector: getSectorName(lang, r.sectorId),
                        days: r.musterDaysLeft,
                      })
                    : r.flipped
                      ? t('map.raidNoticeFlipped', {
                          sector: getSectorName(lang, r.sectorId),
                        })
                      : r.capitalHeld
                        ? t('map.raidNoticeCapitalHeld', {
                            sector: getSectorName(lang, r.sectorId),
                          })
                        : t('map.raidNoticeDamaged', {
                            sector: getSectorName(lang, r.sectorId),
                            shieldBefore: r.shieldBefore,
                            shieldAfter: r.shieldAfter,
                            hpBefore: r.hpBefore,
                            hpAfter: r.hpAfter,
                          })}
                </span>
              </>
            );
            items.push({
              key: `raid-${r.sectorId}`,
              node: raidVisible ? (
                <button
                  type="button"
                  data-testid={`map-raid-notice-line-${r.sectorId}`}
                  onClick={() => handleJumpToBannerSector(r.sectorId)}
                  className="flex items-center gap-1.5 font-semibold text-xs text-red-200 hover:text-red-100 text-left min-w-0 flex-1 cursor-pointer"
                >
                  {lineContent}
                </button>
              ) : (
                <div
                  data-testid={`map-raid-notice-line-${r.sectorId}`}
                  className="flex items-center gap-1.5 font-semibold text-xs text-red-200 min-w-0 flex-1"
                >
                  {lineContent}
                </div>
              ),
            });
          }
        }

        if (pilot.activeBonusMission && !pilot.activeBonusMission.completed) {
          const targetId = pilot.activeBonusMission.targetSectorId;
          const missionVisible = isVisible(pilot, targetId);
          const content = (
            <>
              <ScrollText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="min-w-0 truncate">
                {t('map.activeMissionBanner', {
                  sector: getSectorName(lang, targetId),
                  cr: pilot.activeBonusMission.rewardCredits,
                  wp: pilot.activeBonusMission.rewardWarPoints,
                })}
              </span>
            </>
          );
          items.push({
            key: 'bonus-mission',
            node: missionVisible ? (
              <button
                type="button"
                data-testid="map-mission-banner"
                onClick={() => handleJumpToBannerSector(targetId)}
                className="flex items-center gap-1.5 text-xs text-sky-200 font-semibold text-left min-w-0 flex-1 cursor-pointer hover:text-sky-100"
              >
                {content}
              </button>
            ) : (
              <div
                data-testid="map-mission-banner"
                className="flex items-center gap-1.5 text-xs text-sky-200 font-semibold min-w-0 flex-1"
              >
                {content}
              </div>
            ),
          });
        }

        if (allRunningAuto.length > 0) {
          items.push({
            key: 'running-auto',
            node: (
              <button
                type="button"
                data-testid="map-running-autoruns-strip-toggle"
                onClick={() => setAlertsExpanded((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 min-w-0 flex-1 text-left cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-mono-nums">
                  {t('map.autoRun.runningHeader', { n: allRunningAuto.length })}
                </span>
              </button>
            ),
          });
        }

        if (pilot.hiredWingman) {
          items.push({
            key: 'wingman',
            node: (
              <div className="flex items-center gap-1.5 text-xs text-emerald-200 font-semibold min-w-0 flex-1">
                <UserPlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {t('map.activeBuffWingman', {
                    callsign: `${pilot.hiredWingman.callsign} (${getClassName(
                      lang,
                      pilot.hiredWingman.classId
                    )})`,
                  })}
                </span>
              </div>
            ),
          });
        }

        if (pilot.engineerShieldBoost) {
          items.push({
            key: 'shield-boost',
            node: (
              <div className="flex items-center gap-1.5 text-xs text-purple-200 font-semibold min-w-0 flex-1">
                <Wrench className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span className="truncate">{t('map.activeBuffShield')}</span>
              </div>
            ),
          });
        }

        if (items.length === 0) return null;
        const primary = items[0];
        const extra = items.slice(1);

        return (
          <div
            data-testid={hasRaid ? 'map-raid-notice' : 'map-alerts-bar'}
            role="status"
            className={`rounded-lg border px-2.5 py-1.5 text-xs overflow-hidden ${
              hasRaid
                ? 'border-red-500/60 bg-red-950/50 text-red-200'
                : 'border-slate-700/90 bg-[#0D131D]/95 text-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1 flex items-center gap-1.5 overflow-hidden">
                {primary.node}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {extra.length > 0 && (
                  <button
                    type="button"
                    data-testid="map-alerts-expand-btn"
                    aria-expanded={alertsExpanded}
                    onClick={() => setAlertsExpanded((v) => !v)}
                    className="min-h-[28px] px-2 rounded border border-slate-600/80 bg-slate-900/90 hover:bg-slate-800 text-[11px] font-mono-nums font-bold text-slate-100 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>+{extra.length}</span>
                    {alertsExpanded ? (
                      <ChevronUp className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                )}
                {hasRaid && (
                  <button
                    type="button"
                    data-testid="map-raid-notice-close"
                    onClick={() => {
                      setAlertsExpanded(false);
                      clearRaidNotice();
                    }}
                    aria-label="Close"
                    className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center text-red-300 hover:text-white cursor-pointer shrink-0"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
            {alertsExpanded && (extra.length > 0 || allRunningAuto.length > 0) && (
              <div
                data-testid="map-alerts-expanded-list"
                className="mt-1.5 pt-1.5 border-t border-slate-700/70 space-y-1.5"
              >
                {extra.map((it) => (
                  <div key={it.key} className="flex items-center gap-1.5 min-w-0">
                    {it.node}
                  </div>
                ))}
                {allRunningAuto.length > 0 && (
                  <div
                    data-testid="map-running-autoruns-strip"
                    className="border-t border-slate-800/80 pt-1 divide-y divide-slate-800/70"
                  >
                    {allRunningAuto.map((run) => (
                      <button
                        key={run.id}
                        type="button"
                        onClick={() => handleJumpToBannerSector(run.sectorId)}
                        className="w-full min-h-[36px] px-2 py-1 flex flex-wrap items-center justify-between gap-2 text-left text-xs text-slate-200 hover:bg-slate-800/50 rounded cursor-pointer"
                      >
                        <span className="font-semibold text-slate-100">
                          {getSectorName(lang, run.sectorId)}
                        </span>
                        <span className="font-mono-nums text-slate-300">
                          {t(`map.autoRun.kind.${run.kind}` as TranslationKey)} · R
                          {run.round}/{run.rounds}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Interactive Pan & Pinch-to-Zoom Star Chart + Legend */}
      <section className="rounded-lg border border-slate-800/90 bg-[#080C14] relative overflow-hidden">
        <div
          ref={mapViewportRef}
          data-testid="map-viewport-box"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          style={
            isPhone
              ? { height: 'clamp(220px, calc(100dvh - 340px), 460px)' }
              : undefined
          }
          className={
            isPhone
              ? 'relative w-full touch-none cursor-grab active:cursor-grabbing overflow-hidden flex items-center justify-center'
              : 'relative w-full h-[calc(100dvh-11.5rem)] min-h-[340px] touch-none cursor-grab active:cursor-grabbing overflow-hidden flex items-center justify-center'
          }
        >
          <div
            data-testid="map-pan-hint"
            data-hint-faded={isPhone && hintFaded ? 'true' : 'false'}
            className={
              isPhone
                ? `absolute bottom-2 left-2 z-10 max-w-[calc(100%-148px)] text-[11px] leading-tight text-slate-300 bg-slate-950/85 border border-slate-800 rounded px-2 py-1 pointer-events-none transition-opacity duration-500 ${
                    hintFaded ? 'opacity-0' : 'opacity-100'
                  }`
                : 'absolute bottom-2 left-2.5 z-10 text-[11px] text-slate-400 bg-slate-950/85 border border-slate-800 rounded px-2 py-1 pointer-events-none'
            }
          >
            {t('mobile.mapPanHint')}
          </div>

          <MapQuickActions compact={isPhone} />

          {forceTooltip && (
            <div
              data-testid="map-force-tooltip"
              role="tooltip"
              onClick={() => setForceTooltip(null)}
              className="absolute top-2 left-1/2 -translate-x-1/2 z-20 max-w-[92%] truncate rounded-lg border border-sky-400/60 bg-slate-950/95 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg cursor-pointer"
            >
              {forceTooltip}
            </div>
          )}

          <div
            data-testid="map-zoom-controls"
            className={
              isPhone
                ? 'absolute bottom-2 right-2 z-10 flex items-center gap-1'
                : 'absolute top-2 right-2 z-10 flex items-center gap-1'
            }
          >
            <button
              type="button"
              onClick={() => applyZoomDelta(0.25)}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={t('mobile.mapZoomIn')}
              className={
                isPhone
                  ? 'w-10 h-10 min-w-[40px] min-h-[40px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
                  : 'min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
              }
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyZoomDelta(-0.25)}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={t('mobile.mapZoomOut')}
              className={
                isPhone
                  ? 'w-10 h-10 min-w-[40px] min-h-[40px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
                  : 'min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
              }
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetMapView}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={t('mobile.mapResetView')}
              className={
                isPhone
                  ? 'w-10 h-10 min-w-[40px] min-h-[40px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
                  : 'min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer'
              }
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <svg
            viewBox={`0 0 ${activeMapBounds.width} ${activeMapBounds.height}`}
            className={`w-full h-full overflow-visible select-none ${
              mapFxOn ? '' : 'transition-transform duration-75'
            }`}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
            role="img"
            aria-label={t('map.pageTitle')}
          >
            {/* Subtle orbital grid rings */}
            <ellipse
              cx={Math.round((activeMapBounds.width * 420) / MAP_VIEWBOX_WIDTH)}
              cy={Math.round((activeMapBounds.height * 165) / MAP_VIEWBOX_HEIGHT)}
              rx={Math.round((activeMapBounds.width * 375) / MAP_VIEWBOX_WIDTH)}
              ry={Math.round((activeMapBounds.height * 135) / MAP_VIEWBOX_HEIGHT)}
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="6 6"
            />
            <ellipse
              cx={Math.round((activeMapBounds.width * 420) / MAP_VIEWBOX_WIDTH)}
              cy={Math.round((activeMapBounds.height * 165) / MAP_VIEWBOX_HEIGHT)}
              rx={Math.round((activeMapBounds.width * 235) / MAP_VIEWBOX_WIDTH)}
              ry={Math.round((activeMapBounds.height * 90) / MAP_VIEWBOX_HEIGHT)}
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="4 6"
            />

            {/* Star Lanes + Animated Incoming Raid Dots */}
            {MAP_LANES.map((lane) => {
              const laneKind = getMapLaneVisualKind(pilot, lane);
              if (laneKind === 'hidden') return null;

              const sFrom = getSectorById(lane.from);
              const sTo = getSectorById(lane.to);
              const stFrom = getBaseState(pilot, lane.from);
              const stTo = getBaseState(pilot, lane.to);

              const raidToTarget =
                stTo.underAttack && stTo.attackFromSectorId === lane.from;
              const raidToSource =
                stFrom.underAttack && stFrom.attackFromSectorId === lane.to;
              const isIncomingLane = raidToTarget || raidToSource;

              const startPos = raidToSource ? sTo.mapPos : sFrom.mapPos;
              const endPos = raidToSource ? sFrom.mapPos : sTo.mapPos;
              const pathId = `lane-${lane.from}-${lane.to}`;
              const pathD = `M ${startPos.x} ${startPos.y} L ${endPos.x} ${endPos.y}`;

              const stroke = isIncomingLane
                ? '#EF4444'
                : laneKind === 'allied-to-contested'
                ? '#F59E0B'
                : '#334155';
              const strokeWidth = isIncomingLane
                ? '2.6'
                : laneKind === 'allied-to-contested'
                ? '2'
                : '1.8';
              const strokeDasharray = isIncomingLane
                ? '6 6'
                : laneKind === 'allied-to-contested'
                ? '6 4'
                : '5 5';
              const opacity = isIncomingLane
                ? 0.92
                : laneKind === 'allied-to-contested'
                ? 0.9
                : laneKind === 'allied-allied'
                ? 0.72
                : 0.35;

              return (
                <g key={pathId}>
                  <path
                    id={pathId}
                    data-testid={`map-lane-${lane.id}`}
                    data-kind={laneKind}
                    d={pathD}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    className={isIncomingLane ? 'anim-lane-flow' : undefined}
                    opacity={opacity}
                  />
                  {/* Wide and unseen, so a finger can hit the thin line */}
                  <path
                    data-testid={`map-lane-hit-${lane.id}`}
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="16"
                    pointerEvents="stroke"
                    className="cursor-pointer"
                    onClick={() => {
                      if (dragOriginRef.current?.moved) return;
                      soundFx.playClick();
                      setOpenLane({ from: lane.from, to: lane.to });
                    }}
                  >
                    <title>
                      {`${getSectorName(lang, lane.from)} ↔ ${getSectorName(lang, lane.to)}`}
                    </title>
                  </path>
                  {securityEnabled &&
                    showTensionLines &&
                    (() => {
                      const tension = baseLifeMapMemo.tensionByLaneKey.get(
                        `${lane.from}::${lane.to}`
                      );
                      if (tension === undefined) return null;
                      const tensionColor = getTensionLineColor(tension);
                      return (
                        <path
                          data-testid={`map-tension-lane-${lane.id}`}
                          data-tension={Math.round(tension)}
                          data-tension-color={tensionColor}
                          d={pathD}
                          fill="none"
                          stroke={tensionColor}
                          strokeWidth="3.2"
                          opacity={0.92}
                          pointerEvents="none"
                        />
                      );
                    })()}
                  {isIncomingLane && !mapFxOn && (
                    <>
                      {[0, 0.33, 0.66].map((offset) => (
                        <circle
                          key={offset}
                          r="3.8"
                          fill="#F97316"
                          stroke="#FEF08A"
                          strokeWidth="1"
                        >
                          <animateMotion
                            dur="2.4s"
                            begin={`${-offset * 2.4}s`}
                            repeatCount="indefinite"
                            path={pathD}
                          />
                        </circle>
                      ))}
                    </>
                  )}
                </g>
              );
            })}

            {/* Allied Trade Routes dashed overlay (UI-PACK-3 ITEM 4) */}
            {showTradeRoutes &&
              getAlliedTradeRoutes(pilot).map((route, idx) => {
                const sA = getSectorById(route.a);
                const sB = getSectorById(route.b);
                if (!sA || !sB) return null;
                // Along the lanes, not straight across the sky
                const points = (route.path?.length > 1 ? route.path : [route.a, route.b]).map(
                  (id) => getSectorById(id).mapPos
                );
                const middle = Math.floor((points.length - 1) / 2);
                const mx = (points[middle].x + points[middle + 1].x) / 2;
                const my = (points[middle].y + points[middle + 1].y) / 2;
                const strokeColor =
                  route.status === 'blocked'
                    ? '#F43F5E'
                    : route.status === 'reduced'
                      ? '#F59E0B'
                      : '#34D399';
                const labelText =
                  route.status === 'blocked'
                    ? t('map.tradeRoutes.blocked')
                    : route.status === 'reduced'
                      ? t('map.tradeRoutes.reduced')
                      : `+${Math.round(route.value).toLocaleString(
                          lang === 'vi' ? 'vi-VN' : 'en-US'
                        )}`;
                return (
                  <g
                    key={`trade-${route.a}-${route.b}-${idx}`}
                    data-testid={`map-trade-route-${route.a}-${route.b}`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTradeRoute(route);
                    }}
                  >
                    <polyline
                      points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="2.2"
                      strokeDasharray="6 4"
                      opacity="0.88"
                    />
                    <g transform={`translate(${mx}, ${my})`}>
                      <rect
                        x="-28"
                        y="-9"
                        width="56"
                        height="18"
                        rx="4"
                        fill="#0B1220"
                        stroke={strokeColor}
                        strokeWidth="1.2"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill={strokeColor}
                        fontSize="9"
                        fontWeight="700"
                      >
                        {labelText}
                      </text>
                    </g>
                  </g>
                );
              })}

            {/* Marching Fleet / Detachment Lines (MAP-FORCES-1) */}
            {showMapForces &&
              (() => {
                const marchLines = getMarchLines(pilot);
                const routeIndexCount = new Map<string, number>();
                return marchLines.map((march) => {
                  if (
                    !isVisible(pilot, march.fromId) ||
                    !isVisible(pilot, march.toId)
                  ) {
                    return null;
                  }
                  const sFrom = getSectorById(march.fromId);
                  const sTo = getSectorById(march.toId);
                  const routeKey = `${march.fromId}::${march.toId}`;
                  const slotIdx = routeIndexCount.get(routeKey) ?? 0;
                  routeIndexCount.set(routeKey, slotIdx + 1);

                  const dx = sTo.mapPos.x - sFrom.mapPos.x;
                  const dy = sTo.mapPos.y - sFrom.mapPos.y;
                  const len = Math.max(1, Math.hypot(dx, dy));
                  const nx = -dy / len;
                  const ny = dx / len;
                  const offsetPx = slotIdx === 0 ? 0 : slotIdx % 2 === 1 ? 14 : -14;
                  const midX = (sFrom.mapPos.x + sTo.mapPos.x) / 2 + nx * offsetPx;
                  const midY = (sFrom.mapPos.y + sTo.mapPos.y) / 2 + ny * offsetPx;
                  const marchTooltipText = t('map.forces.tooltip.march', {
                    n: march.gear,
                  });

                  return (
                    <g
                      key={`${routeKey}::${march.kind}`}
                      data-testid={`map-march-${march.fromId}-${march.toId}-${march.kind}`}
                    >
                      <line
                        x1={sFrom.mapPos.x}
                        y1={sFrom.mapPos.y}
                        x2={sTo.mapPos.x}
                        y2={sTo.mapPos.y}
                        stroke="#38BDF8"
                        strokeWidth="1.9"
                        strokeDasharray="5 4"
                        opacity="0.88"
                        pointerEvents="none"
                      />
                      {/* With map effects on, the number flies along with the fleet */}
                      {!mapFxOn && (
                        <g
                          data-testid={`map-march-pill-${march.fromId}-${march.toId}-${march.kind}`}
                          transform={`translate(${midX}, ${midY})`}
                          onPointerDown={(e) =>
                            startForceLongPress(e, marchTooltipText)
                          }
                          onPointerUp={clearForceLongPress}
                          onPointerCancel={clearForceLongPress}
                          onPointerLeave={clearForceLongPress}
                          onClick={(e) => e.stopPropagation()}
                          className="cursor-pointer"
                        >
                          <rect
                            x="-15"
                            y="-9"
                            width="30"
                            height="16"
                            rx="8"
                            fill="#0B1322"
                            stroke="#38BDF8"
                            strokeWidth="1"
                          />
                          <g transform="translate(-7, -1)">
                            <ForceMedalGlyph kind={march.kind} scale={0.72} />
                          </g>
                          <text
                            x="6.5"
                            y="2.5"
                            textAnchor="middle"
                            fill="#F8FAFC"
                            fontSize="8.5"
                            fontWeight="700"
                          >
                            {march.gear}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                });
              })()}

            {/* Base Nodes (Round = Outpost/Colony/Relay, Square = Fortress/Shipyard/Capital) */}
            {SECTORS_CATALOG.map((sector) => {
              const nodeState = getMapNodeVisualState(pilot, sector.id);
              if (nodeState === 'hidden') return null;

              const pos = sector.mapPos;
              const isSelected = sector.id === selectedSector.id;
              const baseState = getBaseState(pilot, sector.id);
              const ringHex = FACTION_RING_HEX[baseState.faction];
              const tokenShape = getSectorTokenShape(sector);
              const isSquare = tokenShape === 'square';
              const scale = adminConfig.battleSizeOverride ?? sector.squadSize;
              const statusBadges = getBaseMapStatusBadges(
                pilot,
                sector.id,
                adminConfig
              );
              const pirateBadge = statusBadges.find((b) => b.kind === 'pirate');
              const pirateIncident = pirateBadge?.pirateIncident ?? null;
              const pirateMonthsLeft = pirateBadge?.pirateMonthsLeft ?? 0;
              const isContestedBadge = statusBadges.some(
                (b) => b.kind === 'contested'
              );
              const isUnderAttackBadge = statusBadges.some(
                (b) => b.kind === 'underAttack'
              );
              const isNotAdjacentBadge = statusBadges.some(
                (b) => b.kind === 'notAdjacent'
              );
              const nodeSiege = getBaseSiege(
                baseState,
                sector.baseType,
                adminConfig.baseSiege
              );
              const nodeSiegeBelowMax =
                nodeSiege.shield < nodeSiege.maxShield ||
                nodeSiege.hp < nodeSiege.maxHp;
              const pirateTitle = pirateIncident
                ? t('map.pirateBadgeTitle', {
                    size: pirateIncident.size,
                    months: pirateMonthsLeft,
                  })
                : '';
              const forceBadges = showMapForces
                ? getBaseForceBadges(pilot, sector.id, adminConfig)
                : null;
              const hasOrbitForces = Boolean(
                forceBadges &&
                  forceBadges.orbit.commander +
                    forceBadges.orbit.national +
                    forceBadges.orbit.base >
                    0
              );
              const isBesiegedByForces = Boolean(
                forceBadges &&
                  forceBadges.besiegers !== null &&
                  forceBadges.besiegers > 0
              );
              const showForcePillsAtZoom = zoom >= 0.9;

              return (
                <g
                  key={sector.id}
                  data-testid={`map-node-${sector.id}`}
                  data-state={nodeState}
                  opacity={isNotAdjacentBadge ? 0.45 : undefined}
                  onClick={() => handleSelectSector(sector.id)}
                  className={
                    isNotAdjacentBadge
                      ? 'cursor-pointer opacity-45'
                      : 'cursor-pointer'
                  }
                >
                  {/* Contested Node Orange 2px Slow Pulse Ring */}
                  {isContestedBadge &&
                    (isSquare ? (
                      <rect
                        data-testid={`map-node-contested-ring-${sector.id}`}
                        x={pos.x - 24}
                        y={pos.y - 24}
                        width="48"
                        height="48"
                        rx="8"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2"
                        className="anim-contested-pulse"
                      />
                    ) : (
                      <circle
                        data-testid={`map-node-contested-ring-${sector.id}`}
                        cx={pos.x}
                        cy={pos.y}
                        r="25"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2"
                        className="anim-contested-pulse"
                      />
                    ))}

                  {/* Pulsing Under Attack Warning Halo */}
                  {isUnderAttackBadge &&
                    (isSquare ? (
                      <rect
                        x={pos.x - 28}
                        y={pos.y - 28}
                        width="56"
                        height="56"
                        rx="9"
                        fill="#EF4444"
                        fillOpacity="0.14"
                        stroke="#EF4444"
                        strokeWidth="2.2"
                        className="anim-raid-pulse"
                      />
                    ) : (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="31"
                        fill="#EF4444"
                        fillOpacity="0.14"
                        stroke="#EF4444"
                        strokeWidth="2.2"
                        className="anim-raid-pulse"
                      />
                    ))}

                  {/* Selected Outer Highlight Ring */}
                  {isSelected &&
                    (isSquare ? (
                      <rect
                        x={pos.x - 26}
                        y={pos.y - 26}
                        width="52"
                        height="52"
                        rx="8"
                        fill={ringHex}
                        fillOpacity="0.12"
                        stroke="#F8FAFC"
                        strokeWidth="1.8"
                        strokeDasharray="4 3"
                      />
                    ) : (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="28"
                        fill={ringHex}
                        fillOpacity="0.12"
                        stroke="#F8FAFC"
                        strokeWidth="1.8"
                        strokeDasharray="4 3"
                      />
                    ))}

                  {/* Enlarged >= 44px transparent hit target */}
                  <circle cx={pos.x} cy={pos.y} r="32" fill="transparent" pointerEvents="all" />

                  {/* Main Token Body (Round or Square) */}
                  {isSquare ? (
                    <rect
                      x={pos.x - 20}
                      y={pos.y - 20}
                      width="40"
                      height="40"
                      rx="6"
                      fill="#0D131D"
                      stroke={ringHex}
                      strokeWidth={isSelected ? '3.2' : '2.5'}
                    />
                  ) : (
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="20"
                      fill="#0D131D"
                      stroke={ringHex}
                      strokeWidth={isSelected ? '3.2' : '2.5'}
                    />
                  )}

                  {/* Security Band Thin Ring (only when switches.security, pointer-events none) */}
                  {securityEnabled &&
                    (() => {
                      const visual = baseLifeMapMemo.nodeVisuals.get(sector.id);
                      if (!visual || !visual.canShowSecurity) return null;
                      return isSquare ? (
                        <rect
                          data-testid={`map-node-security-ring-${sector.id}`}
                          data-band={visual.band.key}
                          x={pos.x - 22.5}
                          y={pos.y - 22.5}
                          width="45"
                          height="45"
                          rx="7"
                          fill="none"
                          stroke={visual.band.colorHex}
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                      ) : (
                        <circle
                          data-testid={`map-node-security-ring-${sector.id}`}
                          data-band={visual.band.key}
                          cx={pos.x}
                          cy={pos.y}
                          r="22.5"
                          fill="none"
                          stroke={visual.band.colorHex}
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                      );
                    })()}

                  {/* Base Type Icon */}
                  <BaseTypeGlyph
                    type={sector.baseType}
                    x={pos.x}
                    y={pos.y}
                    color={ringHex}
                  />

                  {/* Allied Frontline Orange Top-Right Dot */}
                  {nodeState === 'allied-frontline' && (
                    <circle
                      data-testid={`map-node-frontline-dot-${sector.id}`}
                      cx={pos.x + 17}
                      cy={baseState.underAttack ? pos.y - 10 : pos.y - 17}
                      r="4.5"
                      fill="#f59e0b"
                      stroke="#0D131D"
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Siege Damage Pip (Top-Right of token, max 6px, purely decorative) */}
                  {nodeSiegeBelowMax && (
                    <circle
                      data-testid={`map-node-siege-pip-${sector.id}`}
                      data-siege-state={
                        nodeSiege.shield === 0 ? 'shield_zero' : 'damaged'
                      }
                      cx={pos.x + 13}
                      cy={pos.y - 13}
                      r="2.5"
                      fill={nodeSiege.shield === 0 ? '#EF4444' : '#F59E0B'}
                      stroke="#0D131D"
                      strokeWidth="1"
                      pointerEvents="none"
                    />
                  )}

                  {/* Locked Visible Node Small Padlock Badge */}
                  {nodeState === 'locked' && (
                    <g
                      data-testid={`map-node-lock-${sector.id}`}
                      transform={`translate(${pos.x + 16}, ${pos.y - 16})`}
                    >
                      <circle
                        r="8"
                        fill="#0F172A"
                        stroke="#64748B"
                        strokeWidth="1.2"
                      />
                      <path
                        d="M -2.5 -1 V -2.8 A 2.5 2.5 0 0 1 2.5 -2.8 V -1"
                        fill="none"
                        stroke="#CBD5E1"
                        strokeWidth="1.3"
                      />
                      <rect
                        x="-3.8"
                        y="-1"
                        width="7.6"
                        height="5.2"
                        rx="1.2"
                        fill="#CBD5E1"
                      />
                    </g>
                  )}

                  {/* Level Badge (Bottom-Right) */}
                  <g transform={`translate(${pos.x + 15}, ${pos.y + 13})`}>
                    <rect
                      x="-13"
                      y="-8"
                      width="26"
                      height="15"
                      rx="4"
                      fill="#0F172A"
                      stroke={ringHex}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="9"
                      fontWeight="700"
                    >
                      Lv
                      {baseState.life ? getBaseLevel(baseState.life) : sector.baseLevel}
                    </text>
                  </g>

                  {/* Under Attack Countdown Pill (Top-Right) */}
                  {isUnderAttackBadge && (
                    <g transform={`translate(${pos.x + 18}, ${pos.y - 22})`}>
                      <rect
                        x="-18"
                        y="-9"
                        width="36"
                        height="16"
                        rx="4"
                        fill="#DC2626"
                        stroke="#FEF08A"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="9.5"
                        fontWeight="800"
                      >
                        ! {baseState.attackCountdownMonths}m
                      </text>
                    </g>
                  )}

                  {/* World Op Badge (icon + days left as text, UI-PACK-3 ITEM 1) */}
                  {(() => {
                    const worldOpBadge = statusBadges.find(
                      (b) => b.kind === 'worldOp'
                    );
                    if (!worldOpBadge) return null;
                    const daysText = t('map.statusBadge.worldOpDays', {
                      days: worldOpBadge.worldOpDaysLeft ?? 0,
                    });
                    return (
                      <g
                        data-testid={`map-node-worldop-${sector.id}`}
                        transform={`translate(${pos.x - 18}, ${pos.y + 18})`}
                      >
                        <rect
                          x="-18"
                          y="-8"
                          width="36"
                          height="16"
                          rx="4"
                          fill="#881337"
                          stroke="#FDA4AF"
                          strokeWidth="1.1"
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fill="#FFE4E6"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          OP {daysText}
                        </text>
                      </g>
                    );
                  })()}

                  {/* EVENT2-D: Fleet Event map chips ("Tàu mẹ Rn" / "Cướp biển Rn") */}
                  {(() => {
                    const activeEv = (pilot.fleetEvents?.active ?? []).find(
                      (e) => e.status === 'active' && e.centreSectorId === sector.id
                    );
                    if (!activeEv) return null;
                    const isMs = activeEv.leaderKind === 'mothership';
                    const chipLabel = isMs
                      ? t('map.chip.mothership', { pool: activeEv.pool })
                      : t('map.chip.pirateSeason', { pool: activeEv.pool });
                    return (
                      <g
                        data-testid={
                          isMs
                            ? `map-chip-mothership-${sector.id}`
                            : `map-chip-pirate-${sector.id}`
                        }
                        transform={`translate(${pos.x}, ${pos.y - 31})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEventMissionDialog({
                            kind: 'fleetEvent',
                            eventId: activeEv.id,
                            baseSectorId: sector.id,
                          });
                        }}
                      >
                        <rect
                          x="-44"
                          y="-9"
                          width="88"
                          height="18"
                          rx="4"
                          fill={isMs ? '#7C2D12' : '#581C87'}
                          stroke={isMs ? '#FBBF24' : '#E879F9'}
                          strokeWidth="1.2"
                        />
                        <text
                          x="0"
                          y="3.5"
                          textAnchor="middle"
                          fill="#FFFBEB"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          {chipLabel}
                        </text>
                      </g>
                    );
                  })()}

                  {/* EVENT2-D: Supply Convoy marker ("Đoàn tiếp tế · N ngày") */}
                  {(() => {
                    const convoyHere = getActiveSupplyConvoys(pilot).find(
                      (c) =>
                        (c.path[c.currentStepIndex] ?? c.toSectorId) === sector.id
                    );
                    if (!convoyHere) return null;
                    const worldDayNow = Math.max(
                      0,
                      Math.floor(pilot.worldClock?.worldDay ?? 0)
                    );
                    const daysLeft = Math.max(
                      0,
                      Math.ceil(convoyHere.arrivalDay - worldDayNow)
                    );
                    const markerLabel = t('map.marker.convoy', {
                      days: daysLeft,
                    });
                    return (
                      <g
                        data-testid={`map-marker-convoy-${convoyHere.id}`}
                        transform={`translate(${pos.x}, ${pos.y + 34})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEventMissionDialog({
                            kind: 'convoy',
                            convoyId: convoyHere.id,
                            baseSectorId: sector.id,
                          });
                        }}
                      >
                        <rect
                          x="-56"
                          y="-9"
                          width="112"
                          height="18"
                          rx="4"
                          fill={
                            convoyHere.faction === 'allied'
                              ? '#0C4A6E'
                              : '#7F1D1D'
                          }
                          stroke={
                            convoyHere.faction === 'allied'
                              ? '#38BDF8'
                              : '#FCA5A5'
                          }
                          strokeWidth="1.2"
                        />
                        <text
                          x="0"
                          y="3.5"
                          textAnchor="middle"
                          fill="#F0F9FF"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          {markerLabel}
                        </text>
                      </g>
                    );
                  })()}

                  {/* Damaged / Repairing Mini Badge (Top-Left) */}
                  {baseState.faction === 'allied' &&
                    baseState.status !== 'operational' && (
                      <g transform={`translate(${pos.x - 20}, ${pos.y - 21})`}>
                        <rect
                          x="-15"
                          y="-8"
                          width="30"
                          height="15"
                          rx="4"
                          fill={
                            baseState.status === 'repairing'
                              ? '#0284C7'
                              : '#D97706'
                          }
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          {baseState.status === 'repairing'
                            ? `${baseState.repairMonthsRemaining}m`
                            : 'DMG'}
                        </text>
                      </g>
                    )}

                  {/* Pirate Incident Skull Badge (Top-Left) */}
                  {pirateIncident && (
                    <g
                      data-testid={`map-node-pirate-${sector.id}`}
                      data-pirate="true"
                      transform={`translate(${pos.x - 18}, ${
                        baseState.faction === 'allied' &&
                        baseState.status !== 'operational'
                          ? pos.y - 36
                          : pos.y - 19
                      })`}
                      aria-label={pirateTitle}
                      {...({ title: pirateTitle } as Record<string, string>)}
                    >
                      <title>{pirateTitle}</title>
                      <circle
                        r="8.5"
                        fill="#4C0519"
                        stroke="#FB7185"
                        strokeWidth="1.2"
                      />
                      <Skull
                        x={-5}
                        y={-5}
                        width={10}
                        height={10}
                        className="text-rose-200"
                      />
                    </g>
                  )}

                  {/* MAP-FORCES-1: Solid Red Besieged Ring */}
                  {isBesiegedByForces &&
                    (isSquare ? (
                      <rect
                        data-testid={`map-node-besieged-ring-${sector.id}`}
                        x={pos.x - 26}
                        y={pos.y - 26}
                        width="52"
                        height="52"
                        rx="8"
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth="2.2"
                        pointerEvents="none"
                      />
                    ) : (
                      <circle
                        data-testid={`map-node-besieged-ring-${sector.id}`}
                        cx={pos.x}
                        cy={pos.y}
                        r="26"
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth="2.2"
                        pointerEvents="none"
                      />
                    ))}

                  {/* MAP-FORCES-1: Dashed Orbit Ring + Fleet Medals */}
                  {hasOrbitForces &&
                    (isSquare ? (
                      <rect
                        data-testid={`map-node-orbit-ring-${sector.id}`}
                        x={pos.x - 29}
                        y={pos.y - 29}
                        width="58"
                        height="58"
                        rx="10"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="1.3"
                        strokeDasharray="3.5 3"
                        pointerEvents="none"
                      />
                    ) : (
                      <circle
                        data-testid={`map-node-orbit-ring-${sector.id}`}
                        cx={pos.x}
                        cy={pos.y}
                        r="28.5"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="1.3"
                        strokeDasharray="3.5 3"
                        pointerEvents="none"
                      />
                    ))}

                  {forceBadges &&
                    forceBadges.visibleBadges
                      .filter(
                        (
                          b
                        ): b is ForceBadgeEntry & { kind: RegularForceKind } =>
                          b.kind !== undefined
                      )
                      .map((medalBadge) => {
                        const medalOffset =
                          medalBadge.kind === 'commander'
                            ? { x: 0, y: -32 }
                            : medalBadge.kind === 'national'
                            ? { x: -33, y: -1 }
                            : { x: 33, y: -1 };
                        const tooltipText = t(
                          `map.forces.tooltip.${medalBadge.kind}` as TranslationKey,
                          { n: medalBadge.count }
                        );
                        return (
                          <g
                            key={`medal-${medalBadge.kind}`}
                            data-testid={`map-force-medal-${sector.id}-${medalBadge.kind}`}
                            transform={`translate(${pos.x + medalOffset.x}, ${
                              pos.y + medalOffset.y
                            })`}
                            onPointerDown={(e) =>
                              startForceLongPress(e, tooltipText)
                            }
                            onPointerUp={clearForceLongPress}
                            onPointerCancel={clearForceLongPress}
                            onPointerLeave={clearForceLongPress}
                            className="cursor-pointer"
                          >
                            <ForceMedalGlyph
                              kind={medalBadge.kind}
                              scale={0.88}
                            />
                            <rect
                              x="6"
                              y="-5"
                              width="16"
                              height="11"
                              rx="4"
                              fill="#0F172A"
                              stroke="#475569"
                              strokeWidth="0.8"
                            />
                            <text
                              x="14"
                              y="3"
                              textAnchor="middle"
                              fill="#F8FAFC"
                              fontSize="8.5"
                              fontWeight="700"
                            >
                              {medalBadge.count}
                            </text>
                          </g>
                        );
                      })}

                  {/* MAP-FORCES-1: Besieged Enemy Pill (Crossed Swords + Enemy Count) */}
                  {showForcePillsAtZoom &&
                    isBesiegedByForces &&
                    forceBadges?.besiegers !== null && (
                      <g
                        data-testid={`map-force-pill-${sector.id}-besieged`}
                        transform={`translate(${pos.x - 27}, ${pos.y + 13})`}
                        onPointerDown={(e) =>
                          startForceLongPress(
                            e,
                            t('map.forces.tooltip.besieged', {
                              n: forceBadges!.besiegers!,
                            })
                          )
                        }
                        onPointerUp={clearForceLongPress}
                        onPointerCancel={clearForceLongPress}
                        onPointerLeave={clearForceLongPress}
                        className="cursor-pointer"
                      >
                        <rect
                          x="-15"
                          y="-7.5"
                          width="30"
                          height="15"
                          rx="7.5"
                          fill="#7F1D1D"
                          stroke="#EF4444"
                          strokeWidth="1"
                        />
                        <g transform="translate(-6.5, 0)">
                          <ForcePillIconGlyph icon="swords" color="#FECACA" />
                        </g>
                        <text
                          x="6"
                          y="3"
                          textAnchor="middle"
                          fill="#FEE2E2"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          {forceBadges!.besiegers}
                        </text>
                      </g>
                    )}

                  {/* Base Label */}
                  <text
                    x={pos.x}
                    y={pos.y + 39}
                    textAnchor="middle"
                    fill={isSelected ? '#F8FAFC' : '#CBD5E1'}
                    fontSize="11.5"
                    fontWeight={isSelected ? '700' : '600'}
                  >
                    {getSectorName(lang, sector.id)}
                  </text>

                  {/* Contested Chip Under Name */}
                  {nodeState === 'contested' && (
                    <g
                      data-testid={`map-node-contested-chip-${sector.id}`}
                      transform={`translate(${pos.x}, ${pos.y + 50})`}
                    >
                      <rect
                        x="-31"
                        y="-7"
                        width="62"
                        height="14"
                        rx="7"
                        fill="#451A03"
                        stroke="#F59E0B"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill="#FDE68A"
                        fontSize="8.5"
                        fontWeight="700"
                      >
                        {t('map.nodeChipContested')}
                      </text>
                    </g>
                  )}

                  <text
                    x={pos.x}
                    y={nodeState === 'contested' ? pos.y + 66 : pos.y + 52}
                    textAnchor="middle"
                    fill={ringHex}
                    fontSize="10"
                    fontWeight="600"
                  >
                    {`${scale}v${scale}${isSectorBossActive(sector, adminConfig) ? ' · BOSS' : ''}`}
                  </text>

                  {/* MAP-FORCES-1: Single Row Force Pills Under Node (hidden at far zoom) */}
                  {showForcePillsAtZoom &&
                    forceBadges &&
                    (() => {
                      type BottomPill =
                        | {
                            id: 'garrison' | 'patrol' | 'pirateHunt';
                            count: number;
                          }
                        | { id: 'more'; count: number };
                      const pills: BottomPill[] = forceBadges.visibleBadges
                        .filter(
                          (
                            b
                          ): b is ForceBadgeEntry & {
                            id: 'garrison' | 'patrol' | 'pirateHunt';
                          } =>
                            b.id === 'garrison' ||
                            b.id === 'patrol' ||
                            b.id === 'pirateHunt'
                        )
                        .map((b) => ({ id: b.id, count: b.count }));
                      if (forceBadges.hidden > 0) {
                        pills.push({ id: 'more', count: forceBadges.hidden });
                      }
                      if (pills.length === 0) return null;
                      const pillWidth = 28;
                      const gap = 3;
                      const totalWidth =
                        pills.length * pillWidth + (pills.length - 1) * gap;
                      const startX = -totalWidth / 2 + pillWidth / 2;
                      return (
                        <g
                          data-testid={`map-force-pills-row-${sector.id}`}
                          transform={`translate(${pos.x}, ${pos.y + 64})`}
                        >
                          {pills.map((pill, idx) => {
                            const cx = startX + idx * (pillWidth + gap);
                            if (pill.id === 'more') {
                              return (
                                <g
                                  key="more"
                                  data-testid={`map-force-pill-${sector.id}-more`}
                                  transform={`translate(${cx}, 0)`}
                                  onPointerDown={(e) =>
                                    startForceLongPress(
                                      e,
                                      t('map.forces.tooltip.hidden', {
                                        n: pill.count,
                                      })
                                    )
                                  }
                                  onPointerUp={clearForceLongPress}
                                  onPointerCancel={clearForceLongPress}
                                  onPointerLeave={clearForceLongPress}
                                  className="cursor-pointer"
                                >
                                  <rect
                                    x="-13"
                                    y="-7"
                                    width="26"
                                    height="14"
                                    rx="7"
                                    fill="#1E293B"
                                    stroke="#64748B"
                                    strokeWidth="1"
                                  />
                                  <text
                                    x="0"
                                    y="3"
                                    textAnchor="middle"
                                    fill="#E2E8F0"
                                    fontSize="8.5"
                                    fontWeight="700"
                                  >
                                    +{pill.count}
                                  </text>
                                </g>
                              );
                            }
                            const style =
                              pill.id === 'garrison'
                                ? {
                                    icon: 'shield' as const,
                                    stroke: '#38BDF8',
                                    color: '#7DD3FC',
                                  }
                                : pill.id === 'patrol'
                                ? {
                                    icon: 'radar' as const,
                                    stroke: '#34D399',
                                    color: '#6EE7B7',
                                  }
                                : {
                                    icon: 'crosshair' as const,
                                    stroke: '#FB923C',
                                    color: '#FDBA74',
                                  };
                            return (
                              <g
                                key={pill.id}
                                data-testid={`map-force-pill-${sector.id}-${pill.id}`}
                                transform={`translate(${cx}, 0)`}
                                onPointerDown={(e) =>
                                  startForceLongPress(
                                    e,
                                    t(
                                      `map.forces.tooltip.${pill.id}` as TranslationKey,
                                      { n: pill.count }
                                    )
                                  )
                                }
                                onPointerUp={clearForceLongPress}
                                onPointerCancel={clearForceLongPress}
                                onPointerLeave={clearForceLongPress}
                                className="cursor-pointer"
                              >
                                <rect
                                  x="-14"
                                  y="-7"
                                  width="28"
                                  height="14"
                                  rx="7"
                                  fill="#0F172A"
                                  stroke={style.stroke}
                                  strokeWidth="1"
                                />
                                <g transform="translate(-6, 0)">
                                  <ForcePillIconGlyph
                                    icon={style.icon}
                                    color={style.color}
                                  />
                                </g>
                                <text
                                  x="5.5"
                                  y="3"
                                  textAnchor="middle"
                                  fill="#F8FAFC"
                                  fontSize="8.5"
                                  fontWeight="700"
                                >
                                  {pill.count}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })()}
                </g>
              );
            })}
          </svg>
          {mapFxOn && (
            <MapFxLayer
              bounds={activeMapBounds}
              zoom={zoom}
              pan={pan}
              selectedId={selectedSector.id}
            />
          )}
        </div>

        {/* Collapsible Map Legend Strip (closed by default, opened via "Chú giải" toggle) */}
        {legendStripOpen && (
          <div
            data-testid="map-legend-strip"
            className="border-t border-slate-800/90 bg-[#0A0F1A] px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300"
          >
            <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
              {t('map.legendTitle')}:
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full border-2 border-slate-300 inline-block" />
              <span>{t('map.legendRound')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] border-2 border-slate-300 inline-block" />
              <span>{t('map.legendSquare')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>{t('map.faction.allied')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
              <span>{t('map.faction.hostile')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>{t('map.faction.neutral')}</span>
            </span>
            <span
              data-testid="map-legend-contested"
              className="inline-flex items-center gap-1.5 text-amber-300"
            >
              <span className="w-3 h-3 rounded-full border-2 border-amber-500 inline-block" />
              <span>{t('map.legendContested')}</span>
            </span>
            <span
              data-testid="map-legend-locked"
              className="inline-flex items-center gap-1.5 text-slate-400 opacity-75"
            >
              <Lock className="w-3 h-3 shrink-0" />
              <span>{t('map.legendLocked')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-orange-300">
              <span className="w-4 border-t-2 border-dashed border-red-500 inline-block" />
              <span>{t('map.legendIncoming')}</span>
            </span>
            <span
              data-testid="map-legend-pirates"
              className="inline-flex items-center gap-1.5 text-rose-300"
            >
              <span className="w-4 h-4 rounded-full bg-rose-950 border border-rose-400 inline-flex items-center justify-center shrink-0">
                <Skull className="w-2.5 h-2.5 text-rose-200" />
              </span>
              <span>{t('map.legendPirates')}</span>
            </span>
            {securityEnabled && (
              <button
                type="button"
                data-testid="map-tension-toggle"
                aria-pressed={showTensionLines}
                onClick={() => setShowTensionLines((prev) => !prev)}
                className={`ml-auto min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showTensionLines
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                }`}
              ><BtnIcon n="map" />
                <span>{t('map.life.tensionToggle')}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Phone Action Bar (< 640px, sits directly UNDER the map, not floating over it) */}
      {isPhone && (
        <div
          data-testid="map-phone-action-bar"
          className="px-0 py-1.5 flex items-center gap-2"
        >
          <button
            type="button"
            data-testid="map-phone-advance-btn"
            onClick={handleAdvanceMonth}
            className="flex-1 min-h-[44px] h-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 active:bg-sky-500/25 text-sky-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <FastForward className="w-4 h-4 shrink-0" />
            <span>{t('map.advanceMonthShort')}</span>
          </button>

          <button data-tone="attack"
            type="button"
            data-testid="map-phone-deploy-btn"
            disabled={!selectedCanDeploy}
            title={
              selectedCanDeploy
                ? `${t('hangar.deploySquad')} (${getClassName(
                    lang,
                    activeGear.classId
                  )} Lv.${activeGear.level})`
                : selectedBlockedReasonText
            }
            onClick={() => {
              if (!selectedDefaultBattleKind) return;
              launchOrOpenMuster(
                selectedSector.id,
                undefined,
                selectedDefaultBattleKind
              );
            }}
            className={`flex-1 min-w-0 min-h-[44px] h-[44px] px-2.5 inline-flex flex-col items-center justify-center leading-tight rounded-lg font-semibold transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
              selectedCanDeploy
                ? 'bg-amber-500 active:bg-amber-600 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            <span className="disabled:hidden inline-flex items-center gap-1 text-xs font-bold">
              <Rocket className="w-3.5 h-3.5 shrink-0" />
              <span>{t('map.deployShort')}</span>
            </span>
            {selectedCanDeploy ? (
              <span className="text-[10px] font-mono-nums font-bold opacity-85">
                Lv.{activeGear.level}
              </span>
            ) : (
              <span
                data-testid="map-phone-deploy-sublabel"
                className="text-[10px] font-medium truncate max-w-full opacity-90"
              >
                {selectedBlockedReasonText}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Base List + Desktop Inline Base Panel */}
      {(() => {
        const mapNodes = getMapNodes();
        const sectorById = new Map(mapNodes.map((s) => [s.id, s]));
        const alliedSectors = mapNodes.filter(
          (s) => getBaseState(pilot, s.id).faction === 'allied'
        );
        const capitalHomeIds = alliedSectors
          .filter((s) => s.baseType === 'capital')
          .map((s) => s.id);
        const homeIds =
          capitalHomeIds.length > 0
            ? capitalHomeIds
            : alliedSectors.map((s) => s.id);
        const groupedBases = groupBasesByHops(
          mapNodes.map((s) => ({ id: s.id, name: getSectorName(lang, s.id) })),
          neighbours,
          homeIds,
          (id) => pilot.unlockedSectorIds.includes(id)
        );
        const openCount = groupedBases.reduce(
          (sum, g) => sum + g.ids.length,
          0
        );
        const groupKeys = groupedBases.map((g) =>
          g.hop < 0 ? 'other' : String(g.hop)
        );
        const setAllGroupsCollapsed = (collapsed: boolean) => {
          setCollapsedGroups((prev) => {
            const next: MapListCollapsedPrefs = { ...prev };
            for (const key of groupKeys) {
              next[key] = collapsed;
            }
            writeMapListCollapsedPrefs(next);
            return next;
          });
        };
        const toggleGroup = (key: string, currentlyOpen: boolean) => {
          setCollapsedGroups((prev) => {
            const next: MapListCollapsedPrefs = {
              ...prev,
              [key]: currentlyOpen,
            };
            writeMapListCollapsedPrefs(next);
            return next;
          });
        };

        return (
          <div className={isPhone ? 'pb-16' : ''}>
            <div
              data-testid="map-base-list"
              className="w-full space-y-3"
            >
              {isPhone && <BaseFinderBlock onSelect={handleSelectSector} />}
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div
                  data-testid="map-base-list-title"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  {t('map.baseList.title', {
                    open: openCount,
                    total: mapNodes.length,
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <button data-tone="quiet"
                    type="button"
                    data-testid="map-list-expand-all"
                    onClick={() => setAllGroupsCollapsed(false)}
                    className="min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  ><BtnIcon n="fold" gap />
                    {t('map.baseList.expandAll')}
                  </button>
                  <button data-tone="quiet"
                    type="button"
                    data-testid="map-list-collapse-all"
                    onClick={() => setAllGroupsCollapsed(true)}
                    className="min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  ><BtnIcon n="fold" gap />
                    {t('map.baseList.collapseAll')}
                  </button>
                </div>
              </div>

              {groupedBases.map((group) => {
                const groupTestId =
                  group.hop < 0 ? 'other' : String(group.hop);
                const underAttackCount = group.ids.reduce(
                  (cnt, id) => cnt + (getBaseState(pilot, id).underAttack ? 1 : 0),
                  0
                );
                const hasSavedChoice =
                  typeof collapsedGroups[groupTestId] === 'boolean';
                const defaultOpen =
                  group.hop === 0 ||
                  group.ids.includes(selectedSector.id) ||
                  underAttackCount > 0;
                const isOpen = hasSavedChoice
                  ? !collapsedGroups[groupTestId]
                  : defaultOpen;

                const capitalNodeId =
                  group.hop === 0
                    ? group.ids.find(
                        (id) => sectorById.get(id)?.baseType === 'capital'
                      ) ??
                      group.ids[0] ??
                      homeIds[0]
                    : undefined;
                const capitalName = capitalNodeId
                  ? getSectorName(lang, capitalNodeId)
                  : '';

                const groupLabel =
                  group.hop === 0
                    ? t('map.baseList.capitalTitle', { name: capitalName })
                    : group.hop === 1
                    ? t('map.baseList.directFromCapital', {
                        n: group.ids.length,
                      })
                    : group.hop > 1
                    ? t('map.baseList.hopsFromCapital', {
                        hop: group.hop,
                        n: group.ids.length,
                      })
                    : t('map.baseList.groupOther', { n: group.ids.length });

                return (
                  <div
                    key={groupTestId}
                    data-testid={`map-list-group-${groupTestId}`}
                    className="space-y-2"
                  >
                    <button
                      type="button"
                      data-testid={`map-list-toggle-${groupTestId}`}
                      aria-expanded={isOpen}
                      onClick={() => toggleGroup(groupTestId, isOpen)}
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-800/90 bg-slate-900/75 hover:bg-slate-800/80 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0 text-[12px] font-semibold text-slate-200 leading-snug">
                        <span
                          aria-hidden="true"
                          className="text-[11px] text-slate-400 shrink-0"
                        >
                          {isOpen ? '▼' : '▶'}
                        </span>
                        <span className="truncate">{groupLabel}</span>
                      </span>
                      {!isOpen && underAttackCount >= 1 && (
                        <span
                          data-testid={`map-list-attack-chip-${groupTestId}`}
                          className="shrink-0 px-2 py-0.5 rounded-full border border-red-500/60 bg-red-500/15 text-red-300 text-[11px] font-semibold whitespace-nowrap"
                        >
                          {t('map.baseList.underAttackChip', {
                            count: underAttackCount,
                          })}
                        </span>
                      )}
                    </button>
                    {isOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {group.ids.map((sectorId) => {
                        const sector = sectorById.get(sectorId);
                        if (!sector) return null;
                        const isSelected = sector.id === selectedSector.id;
                        const st = getBaseState(pilot, sector.id);
                        const stSiege = getBaseSiege(
                          st,
                          sector.baseType,
                          adminConfig.baseSiege,
                          adminConfig.baseLife,
                          adminConfig.baseTypes,
                          sector.baseTypeVariant
                        );
                        const stBelowMax =
                          stSiege.shield < stSiege.maxShield ||
                          stSiege.hp < stSiege.maxHp;
                        const stSiegePct = stBelowMax
                          ? getSiegePct(stSiege)
                          : null;
                        const inc = getBaseMonthlyIncome(sector, st);
                        const scale =
                          adminConfig.battleSizeOverride ?? sector.squadSize;
                        const isSquare =
                          getSectorTokenShape(sector) === 'square';
                        const isContestedBase = isContested(pilot, sector.id);
                        const linkedText =
                          group.hop > 0
                            ? group.linkedNamesById[sector.id]
                            : undefined;

                        return (
                          <button
                            key={sector.id}
                            type="button"
                            data-testid={`map-list-card-${sector.id}`}
                            onClick={() => handleSelectSector(sector.id)}
                            className={`relative rounded-lg border p-3.5 text-left transition-colors space-y-2 ${
                              isContestedBase ? 'border-dashed ' : ''
                            }${
                              isSelected
                                ? 'border-amber-400/80 bg-slate-900/95 shadow-[0_0_16px_rgba(251,191,36,0.22)] cursor-pointer'
                                : 'border-slate-800/90 bg-[#0C121D]/95 hover:border-slate-700 cursor-pointer'
                            }`}
                          >
                            {st.underAttack && (
                              <span
                                aria-hidden="true"
                                data-testid={`map-list-attack-overlay-${sector.id}`}
                                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-red-500/80 motion-safe:animate-pulse"
                              />
                            )}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-block w-2.5 h-2.5 border ${
                                      isSquare
                                        ? 'rounded-[2px]'
                                        : 'rounded-full'
                                    }`}
                                    style={{
                                      borderColor: FACTION_RING_HEX[st.faction],
                                    }}
                                  />
                                  <span>
                                    {getTypeDisplayLabel(sector)}
                                  </span>
                                  <span>·</span>
                                  <span className="font-mono-nums text-slate-200 font-semibold">
                                    Lv
                                    {st.life
                                      ? getBaseLevel(st.life)
                                      : sector.baseLevel}
                                  </span>
                                </div>
                                <h2 className="font-display text-lg font-bold text-slate-100 leading-tight mt-0.5 flex items-center gap-1.5 min-w-0">
                                  {st.faction === 'allied' &&
                                    sector.baseType === 'capital' && (
                                      <Star
                                        data-testid={`map-list-capital-star-${sector.id}`}
                                        className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                  <span className="truncate">
                                    {getSectorName(lang, sector.id)}
                                  </span>
                                </h2>
                                {linkedText && (
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {t('map.baseList.linkedWith', {
                                      names: linkedText,
                                    })}
                                  </p>
                                )}
                              </div>

                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                                  FACTION_BADGE_CLASS[st.faction]
                                }`}
                              >
                                {t(`map.faction.${st.faction}` as never)}
                              </span>
                            </div>

                            {/* Status Badges */}
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-mono-nums text-sky-300 font-semibold">
                                {scale}v{scale}
                              </span>
                              {isSectorBossActive(sector, adminConfig) && (
                                <span className="inline-flex items-center gap-0.5 text-red-400 font-semibold">
                                  · <Skull className="w-3 h-3" /> BOSS
                                </span>
                              )}
                              {getBaseMapStatusBadges(
                                pilot,
                                sector.id,
                                adminConfig
                              ).map((badge) => {
                                if (badge.kind === 'pirate') {
                                  return (
                                    <span
                                      key={badge.kind}
                                      data-testid={`map-card-pirate-${sector.id}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-500/60 text-rose-200 font-semibold"
                                    >
                                      <Skull
                                        className="w-3 h-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>{t(badge.labelKey)}</span>
                                    </span>
                                  );
                                }
                                if (badge.kind === 'contested') {
                                  return (
                                    <span
                                      key={badge.kind}
                                      data-testid={`map-card-contested-${sector.id}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/60 text-amber-200 font-semibold"
                                    >
                                      <Swords
                                        className="w-3 h-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>{t(badge.labelKey)}</span>
                                    </span>
                                  );
                                }
                                if (badge.kind === 'underAttack') {
                                  return (
                                    <span
                                      key={badge.kind}
                                      data-testid={`map-card-attack-${sector.id}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/60 text-red-200 font-semibold"
                                    >
                                      <AlertTriangle
                                        className="w-3 h-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {badge.attackCountdownMonths &&
                                        badge.attackCountdownMonths > 0
                                          ? `${t(badge.labelKey)} (${badge.attackCountdownMonths}m)`
                                          : t(badge.labelKey)}
                                      </span>
                                    </span>
                                  );
                                }
                                if (badge.kind === 'worldOp') {
                                  return (
                                    <span
                                      key={badge.kind}
                                      data-testid={`map-card-worldop-${sector.id}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-400/60 text-rose-100 font-semibold"
                                    >
                                      <ShieldAlert
                                        className="w-3 h-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {t(badge.labelKey)}{' '}
                                        {t('map.statusBadge.worldOpDays', {
                                          days: badge.worldOpDaysLeft ?? 0,
                                        })}
                                      </span>
                                    </span>
                                  );
                                }
                                return (
                                  <span
                                    key={badge.kind}
                                    data-testid={`map-card-locked-${sector.id}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-600/70 text-slate-300 font-semibold"
                                  >
                                    <Lock
                                      className="w-3 h-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{t(badge.labelKey)}</span>
                                  </span>
                                );
                              })}
                              {st.faction === 'allied' &&
                                st.status === 'damaged' && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-200 font-semibold">
                                    <Wrench
                                      className="w-3 h-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{t('map.status.damaged')}</span>
                                  </span>
                                )}
                              {st.faction === 'allied' &&
                                st.status === 'repairing' && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/50 text-sky-200 font-semibold">
                                    {t('map.status.repairing', {
                                      months: st.repairMonthsRemaining,
                                    })}
                                  </span>
                                )}
                              {stSiegePct && (
                                <span
                                  data-testid={`map-list-siege-pct-${sector.id}`}
                                  className={`font-mono-nums font-semibold ${
                                    stSiege.shield === 0
                                      ? 'text-red-300'
                                      : 'text-cyan-300'
                                  }`}
                                >
                                  {t('map.siege.listPct', {
                                    shieldPct: stSiegePct.shieldPct,
                                    hpPct: stSiegePct.hpPct,
                                  })}
                                </span>
                              )}
                            </div>

                            {stSiegePct && (
                              <div
                                data-testid={`map-list-siege-bars-${sector.id}`}
                                role="img"
                                aria-label={t('map.siege.barsAria', {
                                  shieldPct: stSiegePct.shieldPct,
                                  hpPct: stSiegePct.hpPct,
                                })}
                                className="w-full space-y-[2px]"
                              >
                                <div className="w-full h-[3px] rounded-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-cyan-400"
                                    style={{
                                      width: `${stSiegePct.shieldPct}%`,
                                    }}
                                  />
                                </div>
                                <div className="w-full h-[3px] rounded-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${stSiegePct.hpPct}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] font-mono-nums text-slate-300">
                              <span
                                className={
                                  DIFFICULTY_TEXT_CLASS[sector.difficulty]
                                }
                              >
                                {getDifficultyLabel(lang, sector.difficulty)}
                              </span>
                              {st.faction === 'allied' ? (
                                <span
                                  className={
                                    inc.credits > 0
                                      ? 'text-emerald-400'
                                      : 'text-amber-400'
                                  }
                                >
                                  +{inc.credits} CR · +{inc.warPoints} WP/mo
                                </span>
                              ) : (
                                <span className="text-slate-400">
                                  +{sector.monthlyCredits} CR/mo
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                      </div>
                    )}
                  </div>
                );
              })}

              {lifeEnabled && (
                <div
                  data-testid="map-intel-block"
                  className="rounded-lg border border-slate-800 bg-[#0D1422] overflow-hidden min-w-0"
                >
                  <button
                    type="button"
                    data-testid="map-intel-toggle"
                    aria-expanded={intelOpen}
                    onClick={() => setIntelOpen((prev) => !prev)}
                    className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-100 hover:bg-slate-900/80 cursor-pointer"
                  >
                    <span className="truncate">{t('map.life.intelTitle')}</span>
                    <span className="inline-flex items-center gap-1.5 shrink-0 text-[11px] font-mono-nums text-slate-400">
                      <span>
                        {baseLifeMapMemo.topFrontierPairs.length +
                          recentWorldNews.length}
                      </span>
                      {intelOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {intelOpen && (
                    <div
                      data-testid="map-intel-body"
                      className="border-t border-slate-800 p-3 space-y-3 min-w-0"
                    >
                      {securityEnabled && (
                        <div className="space-y-1.5 min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {t('map.life.intelHotPairsTitle')}
                          </div>
                          {baseLifeMapMemo.topFrontierPairs.length === 0 ? (
                            <div className="text-xs text-slate-500">
                              {t('map.life.intelNoPairs')}
                            </div>
                          ) : (
                            <div className="space-y-1 min-w-0">
                              {baseLifeMapMemo.topFrontierPairs.map((pair) => {
                                const alliedName = getSectorName(
                                  lang,
                                  pair.alliedId
                                );
                                const hostileName = getSectorName(
                                  lang,
                                  pair.hostileId
                                );
                                const roundedTension = Math.round(pair.tension);
                                return (
                                  <button
                                    key={`${pair.alliedId}::${pair.hostileId}`}
                                    type="button"
                                    data-testid={`map-intel-pair-${pair.alliedId}-${pair.hostileId}`}
                                    onClick={() =>
                                      handleSelectSector(pair.alliedId)
                                    }
                                    style={{
                                      borderLeftColor:
                                        getTensionLineColor(roundedTension),
                                    }}
                                    className="w-full min-h-[44px] px-2.5 py-1.5 rounded border border-slate-800 border-l-4 bg-slate-950/70 hover:bg-slate-900 text-left text-xs text-slate-200 cursor-pointer break-words"
                                  >
                                    {t('map.life.intelHotPairLine', {
                                      allied: alliedName,
                                      hostile: hostileName,
                                      tension: roundedTension,
                                    })}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5 min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {t('map.life.intelNewsTitle')}
                        </div>
                        {recentWorldNews.length === 0 ? (
                          <div className="text-xs text-slate-500">
                            {t('map.life.intelNoNews')}
                          </div>
                        ) : (
                          <div className="space-y-1 min-w-0">
                            {recentWorldNews.map((entry, idx) => (
                              <button
                                key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                                type="button"
                                data-testid={`map-intel-news-${idx}`}
                                onClick={() =>
                                  handleSelectSector(entry.sectorId)
                                }
                                className="w-full min-h-[44px] px-2.5 py-2 rounded border border-slate-800 bg-slate-950/70 hover:bg-slate-900 text-left text-xs text-slate-200 cursor-pointer break-words min-w-0"
                              >
                                <NewsLineContent
                                  entry={entry}
                                  bands={baseLifeCfg.security.bands}
                                  lang={lang}
                                  t={t}
                                  worldTime={adminConfig?.worldTime}
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}



      {/* Mobile Map Subtitle Info Sheet (< 640px) */}
      {isPhone && (
        <BottomSheet
          open={mapInfoOpen}
          onClose={() => setMapInfoOpen(false)}
          title={t('map.pageTitle')}
        >
          <p
            data-testid="map-info-subtitle"
            className="text-sm text-slate-300 leading-relaxed"
          >
            {t('map.pageSubtitle')}
          </p>
        </BottomSheet>
      )}

      {/* Map Forces Legend Card */}
      <MapForcesLegend
        open={forcesLegendOpen}
        onClose={() => {
          setForcesLegendOpen(false);
          markLegendSeen();
        }}
      />

      {/* Unified Base Detail Dialog (PC centered max-w 720px max-h 85vh / phone bottom sheet) */}
      {mobileBriefingOpen &&
        typeof document !== 'undefined' &&
        createPortal(renderBriefingBody(true), document.body)}

      {/* Monthly Report Modal */}
      {monthReport && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="map-month-report-modal"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-sky-500/40 bg-[#0B111C] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-sky-300">
                <Calendar className="w-4 h-4 shrink-0" />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-100">
                    {t('map.monthReport.title', {
                      month: formatWorldMonthYear(
                        monthReport.newMonth,
                        adminConfig?.worldTime,
                        lang
                      ),
                    })}
                  </h2>
                  {monthReportCount > 1 && (
                    <div
                      data-testid="map-month-report-count"
                      className="text-xs text-sky-300 font-medium mt-0.5"
                    >
                      {t('map.monthReport.monthsElapsed', {
                        count: monthReportCount,
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#080C15] p-3 flex items-center justify-between gap-2">
                <span className="text-slate-300 font-medium">
                  {t('map.monthReport.sectorIncome')}
                </span>
                <span className="font-mono-nums font-bold text-emerald-300">
                  +{monthReport.creditsEarned.toLocaleString()} CR · +
                  {monthReport.warPointsEarned.toLocaleString()} WP
                </span>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 font-medium">
                    {t('map.monthReport.capitalSalary')}
                  </span>
                  <span className="font-mono-nums font-bold text-amber-300">
                    +{monthReport.salaryWp.toLocaleString()} WP
                  </span>
                </div>
                {showAdditionalInfo && (
                  <div className="text-[11px] font-mono-nums text-slate-400">
                    {t('map.monthReport.salaryFormula', {
                      coef: monthReport.salaryCoef.toFixed(1),
                      captured: monthReport.capturedSubBases,
                      total: monthReport.totalSubBases,
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-1.5">
                <div className="text-slate-300 font-medium">
                  {t('map.monthReport.medals')}
                </div>
                <div className="grid grid-cols-5 gap-1.5 font-mono-nums text-center">
                  {(['t1', 't2', 't3', 't4', 't5'] as const).map((k, idx) => (
                    <div
                      key={k}
                      className={`rounded border px-1.5 py-1 ${
                        monthReport.medals[k] > 0
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 font-bold'
                          : 'border-slate-800 bg-slate-900/60 text-slate-500'
                      }`}
                    >
                      <div className="text-[10px]">T{idx + 1}</div>
                      <div>{monthReport.medals[k]}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#080C15] p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-300 font-medium shrink-0">
                    {t('map.monthReport.basesLost')}
                  </span>
                  <span
                    className={`text-right font-semibold ${
                      monthReport.lostSectorIds.length > 0
                        ? 'text-red-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {monthReport.lostSectorIds.length > 0
                      ? monthReport.lostSectorIds
                          .map((id) => getSectorName(lang, id))
                          .join(', ')
                      : t('map.monthReport.none')}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 border-t border-slate-800/70 pt-1.5">
                  <span className="text-slate-300 font-medium shrink-0">
                    {t('map.monthReport.basesRepaired')}
                  </span>
                  <span
                    className={`text-right font-semibold ${
                      monthReport.repairedSectorIds.length > 0
                        ? 'text-emerald-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {monthReport.repairedSectorIds.length > 0
                      ? monthReport.repairedSectorIds
                          .map((id) => getSectorName(lang, id))
                          .join(', ')
                      : t('map.monthReport.none')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button data-tone="quiet"
                type="button"
                data-testid="map-month-report-close"
                onClick={() => {
                  setMonthReport(null);
                  setMonthReportCount(1);
                }}
                className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('map.monthReport.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      <MusterDialog
        open={pendingMuster !== null}
        targetSectorId={pendingMuster?.sectorId ?? null}
        onCancel={() => setPendingMuster(null)}
        onConfirm={(muster) => {
          const target = pendingMuster;
          setPendingMuster(null);
          if (!target) return;
          startBattle(target.sectorId, {
            ...target.opts,
            kind: 'assault',
            muster,
          });
        }}
      />

      <MapLaneDialog
        lane={openLane}
        onClose={() => setOpenLane(null)}
        onOpenBase={(id) => {
          setOpenLane(null);
          handleJumpToBannerSector(id);
        }}
      />
      <TradeRouteDetailDialog
        route={selectedTradeRoute}
        onClose={() => setSelectedTradeRoute(null)}
      />
    </div>
  );
}
