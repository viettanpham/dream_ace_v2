import { getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BattleKind,
  PilotAccount,
  PilotWorldLevelState,
  WorldLevelConfig,
  WorldLevelEnemyFloorKind,
  WorldLevelTerritoryMode,
  WorldNewsEntry,
} from '../types/game';
import { getSectorFaction } from './frontline';

export const WORLD_LEVEL_NEWS_SECTOR_ID = 'world';

export const WORLD_LEVEL_MAX_NUM = 999_999_999;
export const WORLD_LEVEL_MIN_SIGNED = -999_999_999;

export const WORLD_LEVEL_ENEMY_FLOOR_KINDS: readonly WorldLevelEnemyFloorKind[] = [
  'assault',
  'defend',
  'patrol',
  'pirate',
  'mission',
  'event',
];

const VALID_ENEMY_FLOOR_KIND_SET = new Set<string>(WORLD_LEVEL_ENEMY_FLOOR_KINDS);

export const DEFAULT_WORLD_LEVEL_CONFIG: WorldLevelConfig = {
  enabled: true,
  startAfterYears: 10,
  timeBase: 10,
  perYear: 2,
  gearTopN: 3,
  plusGear: 10,
  territory: {
    enabled: true,
    mode: 'perBase',
    perBaseLevels: 1,
    perTenPctLevels: 5,
    plusFinal: 5,
  },
  weights: {
    timePct: 50,
    playerPct: 50,
    territoryPct: 100,
  },
  neverDecrease: true,
  useForStarterSupport: true,
  enemyFloor: {
    enabled: true,
    pct: 70,
    gapMax: 10,
    kinds: ['assault', 'defend'],
  },
};

export function cloneWorldLevelConfig(
  cfg: WorldLevelConfig = DEFAULT_WORLD_LEVEL_CONFIG
): WorldLevelConfig {
  return {
    ...cfg,
    territory: { ...cfg.territory },
    weights: { ...cfg.weights },
    enemyFloor: {
      ...cfg.enemyFloor,
      kinds: [...cfg.enemyFloor.kinds],
    },
  };
}

function clampRange(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampIntRange(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  return Math.round(clampRange(raw, min, max, fallback));
}

function sanitizeTerritoryMode(raw: unknown): WorldLevelTerritoryMode {
  return raw === 'perTenPct' ? 'perTenPct' : 'perBase';
}

function sanitizeEnemyFloorKinds(raw: unknown): WorldLevelEnemyFloorKind[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_WORLD_LEVEL_CONFIG.enemyFloor.kinds];
  }
  const seen = new Set<WorldLevelEnemyFloorKind>();
  const out: WorldLevelEnemyFloorKind[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    if (!VALID_ENEMY_FLOOR_KIND_SET.has(entry)) continue;
    const k = entry as WorldLevelEnemyFloorKind;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}

export function sanitizeWorldLevelConfig(raw?: unknown): WorldLevelConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG);
  }
  const obj = raw as Record<string, unknown>;
  const def = DEFAULT_WORLD_LEVEL_CONFIG;

  const rawTerritory =
    obj.territory && typeof obj.territory === 'object' && !Array.isArray(obj.territory)
      ? (obj.territory as Record<string, unknown>)
      : {};
  const rawWeights =
    obj.weights && typeof obj.weights === 'object' && !Array.isArray(obj.weights)
      ? (obj.weights as Record<string, unknown>)
      : {};
  const rawEnemyFloor =
    obj.enemyFloor && typeof obj.enemyFloor === 'object' && !Array.isArray(obj.enemyFloor)
      ? (obj.enemyFloor as Record<string, unknown>)
      : {};

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : def.enabled,
    startAfterYears: clampIntRange(
      obj.startAfterYears,
      0,
      WORLD_LEVEL_MAX_NUM,
      def.startAfterYears
    ),
    timeBase: clampRange(obj.timeBase, 0, WORLD_LEVEL_MAX_NUM, def.timeBase),
    perYear: clampRange(obj.perYear, 0, WORLD_LEVEL_MAX_NUM, def.perYear),
    gearTopN: clampIntRange(obj.gearTopN, 1, WORLD_LEVEL_MAX_NUM, def.gearTopN),
    plusGear: clampRange(
      obj.plusGear,
      WORLD_LEVEL_MIN_SIGNED,
      WORLD_LEVEL_MAX_NUM,
      def.plusGear
    ),
    territory: {
      enabled:
        typeof rawTerritory.enabled === 'boolean'
          ? rawTerritory.enabled
          : def.territory.enabled,
      mode: sanitizeTerritoryMode(rawTerritory.mode),
      perBaseLevels: clampRange(
        rawTerritory.perBaseLevels,
        0,
        WORLD_LEVEL_MAX_NUM,
        def.territory.perBaseLevels
      ),
      perTenPctLevels: clampRange(
        rawTerritory.perTenPctLevels,
        0,
        WORLD_LEVEL_MAX_NUM,
        def.territory.perTenPctLevels
      ),
      plusFinal: clampRange(
        rawTerritory.plusFinal,
        WORLD_LEVEL_MIN_SIGNED,
        WORLD_LEVEL_MAX_NUM,
        def.territory.plusFinal
      ),
    },
    weights: {
      timePct: clampRange(rawWeights.timePct, 0, 100, def.weights.timePct),
      playerPct: clampRange(rawWeights.playerPct, 0, 100, def.weights.playerPct),
      territoryPct: clampRange(
        rawWeights.territoryPct,
        0,
        WORLD_LEVEL_MAX_NUM,
        def.weights.territoryPct
      ),
    },
    neverDecrease:
      typeof obj.neverDecrease === 'boolean'
        ? obj.neverDecrease
        : def.neverDecrease,
    useForStarterSupport:
      typeof obj.useForStarterSupport === 'boolean'
        ? obj.useForStarterSupport
        : def.useForStarterSupport,
    enemyFloor: {
      enabled:
        typeof rawEnemyFloor.enabled === 'boolean'
          ? rawEnemyFloor.enabled
          : def.enemyFloor.enabled,
      pct: clampRange(rawEnemyFloor.pct, 0, 100, def.enemyFloor.pct),
      gapMax: clampRange(
        rawEnemyFloor.gapMax,
        0,
        WORLD_LEVEL_MAX_NUM,
        def.enemyFloor.gapMax
      ),
      kinds: sanitizeEnemyFloorKinds(rawEnemyFloor.kinds),
    },
  };
}

export function sanitizePilotWorldLevelState(
  raw?: unknown
): PilotWorldLevelState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const peakGearAvg = clampRange(obj.peakGearAvg, 0, WORLD_LEVEL_MAX_NUM, 0);
  const peakAllyCaptured = clampRange(obj.peakAllyCaptured, 0, WORLD_LEVEL_MAX_NUM, 0);
  const peakAllyHeldPct = clampRange(obj.peakAllyHeldPct, 0, 100, 0);
  const peakEnemyCaptured = clampRange(obj.peakEnemyCaptured, 0, WORLD_LEVEL_MAX_NUM, 0);
  const peakEnemyHeldPct = clampRange(obj.peakEnemyHeldPct, 0, 100, 0);
  const lastAnnounced =
    typeof obj.lastAnnounced === 'number' &&
    Number.isFinite(obj.lastAnnounced) &&
    obj.lastAnnounced >= 0
      ? Math.min(WORLD_LEVEL_MAX_NUM, Math.floor(obj.lastAnnounced))
      : undefined;
  return {
    peakGearAvg,
    peakAllyCaptured,
    peakAllyHeldPct,
    peakEnemyCaptured,
    peakEnemyHeldPct,
    ...(lastAnnounced !== undefined ? { lastAnnounced } : {}),
  };
}

export interface WorldLevelNationBreakdown {
  value: number;
  playerPart: number;
  territoryPart: number;
}

export interface WorldLevelView {
  active: boolean;
  yearsPast: number;
  timePart: number;
  gearAvg: number;
  ally: WorldLevelNationBreakdown;
  enemy: WorldLevelNationBreakdown;
  worldValue: number;
  enemyFloor: number;
}

export interface RawWorldLevelMetrics {
  gearAvg: number;
  topGearLevels: number[];
  allyCaptured: number;
  allyHeldPct: number;
  enemyCaptured: number;
  enemyHeldPct: number;
}

type WorldLevelPilotInput = Pick<
  PilotAccount,
  'gears' | 'baseStates' | 'worldClock' | 'worldLevelState'
>;

type WorldLevelAdminInput = Pick<
  AdminConfig,
  'worldLevel' | 'worldTime' | 'starterSupport'
>;

function resolveDaysPerMonth(
  adminConfig?: Partial<WorldLevelAdminInput> | null
): number {
  const raw = adminConfig?.worldTime?.daysPerMonth;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return 30;
}

export function computeYearsPast(
  worldDay: number,
  daysPerMonth: number
): number {
  const safeDay =
    typeof worldDay === 'number' && Number.isFinite(worldDay) && worldDay > 0
      ? worldDay
      : 0;
  const safeDpm =
    typeof daysPerMonth === 'number' && Number.isFinite(daysPerMonth) && daysPerMonth > 0
      ? daysPerMonth
      : 30;
  return Math.floor(safeDay / (safeDpm * 12));
}

export function computeRawWorldLevelMetrics(
  pilot: Pick<PilotAccount, 'gears' | 'baseStates'> | null | undefined,
  gearTopN: number
): RawWorldLevelMetrics {
  const safeTopN = Math.max(1, Math.round(gearTopN));
  const ownedLevels: number[] = [];
  if (pilot?.gears) {
    for (const g of Object.values(pilot.gears)) {
      if (g && g.owned && Number.isFinite(g.level) && g.level >= 1) {
        ownedLevels.push(g.level);
      }
    }
  }
  ownedLevels.sort((a, b) => b - a);
  const topGearLevels = ownedLevels.slice(0, safeTopN);
  const gearAvg =
    topGearLevels.length > 0
      ? topGearLevels.reduce((acc, lv) => acc + lv, 0) / topGearLevels.length
      : 0;

  const nodes = getMapNodes();
  const totalBases = nodes.length;
  let allyOwned = 0;
  let enemyOwned = 0;
  let allyCaptured = 0;
  let enemyCaptured = 0;

  for (const node of nodes) {
    const currFaction = pilot ? getSectorFaction(pilot, node.id) : node.initialFaction;
    if (currFaction === 'allied') {
      allyOwned += 1;
      if (node.initialFaction !== 'allied') {
        allyCaptured += 1;
      }
    } else if (currFaction === 'hostile') {
      enemyOwned += 1;
      if (node.initialFaction === 'allied') {
        enemyCaptured += 1;
      }
    }
  }

  const allyHeldPct = totalBases > 0 ? (allyOwned / totalBases) * 100 : 0;
  const enemyHeldPct = totalBases > 0 ? (enemyOwned / totalBases) * 100 : 0;

  return {
    gearAvg,
    topGearLevels,
    allyCaptured,
    allyHeldPct,
    enemyCaptured,
    enemyHeldPct,
  };
}

function computeTerritoryPart(
  captured: number,
  heldPct: number,
  cfg: WorldLevelConfig['territory']
): number {
  if (!cfg.enabled) return 0;
  const baseVal =
    cfg.mode === 'perTenPct'
      ? Math.floor(heldPct / 10) * cfg.perTenPctLevels
      : captured * cfg.perBaseLevels;
  return Math.max(0, baseVal + cfg.plusFinal);
}

function computeNationValue(
  timePart: number,
  playerPart: number,
  territoryPart: number,
  weights: WorldLevelConfig['weights']
): number {
  const weighted = Math.floor(
    (timePart * weights.timePct) / 100 +
      (playerPart * weights.playerPct) / 100 +
      (territoryPart * weights.territoryPct) / 100
  );
  return Math.max(timePart, weighted);
}

export function getWorldLevelView(
  pilot: Partial<WorldLevelPilotInput> | null | undefined,
  adminConfig?: Partial<WorldLevelAdminInput> | null,
  worldDay?: number
): WorldLevelView {
  const cfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  const dpm = resolveDaysPerMonth(adminConfig);
  const resolvedDay =
    worldDay !== undefined ? worldDay : (pilot?.worldClock?.worldDay ?? 0);
  const yearsPast = computeYearsPast(resolvedDay, dpm);

  if (!cfg.enabled || yearsPast <= cfg.startAfterYears) {
    return {
      active: false,
      yearsPast,
      timePart: 0,
      gearAvg: 0,
      ally: { value: 0, playerPart: 0, territoryPart: 0 },
      enemy: { value: 0, playerPart: 0, territoryPart: 0 },
      worldValue: 0,
      enemyFloor: 0,
    };
  }

  const timePart = cfg.timeBase + cfg.perYear * (yearsPast - cfg.startAfterYears);
  const raw = computeRawWorldLevelMetrics(
    pilot && pilot.gears && pilot.baseStates
      ? { gears: pilot.gears, baseStates: pilot.baseStates }
      : null,
    cfg.gearTopN
  );
  const peaks = sanitizePilotWorldLevelState(pilot?.worldLevelState);

  const effectiveGearAvg = cfg.neverDecrease
    ? Math.max(raw.gearAvg, peaks?.peakGearAvg ?? 0)
    : raw.gearAvg;
  const allyPlayerPart = effectiveGearAvg + cfg.plusGear;
  // temporary until enemy regular fleets exist (BR-18), then top-N of enemy fleet GEARs
  const enemyPlayerPart = allyPlayerPart;

  const effAllyCaptured = cfg.neverDecrease
    ? Math.max(raw.allyCaptured, peaks?.peakAllyCaptured ?? 0)
    : raw.allyCaptured;
  const effAllyHeldPct = cfg.neverDecrease
    ? Math.max(raw.allyHeldPct, peaks?.peakAllyHeldPct ?? 0)
    : raw.allyHeldPct;
  const effEnemyCaptured = cfg.neverDecrease
    ? Math.max(raw.enemyCaptured, peaks?.peakEnemyCaptured ?? 0)
    : raw.enemyCaptured;
  const effEnemyHeldPct = cfg.neverDecrease
    ? Math.max(raw.enemyHeldPct, peaks?.peakEnemyHeldPct ?? 0)
    : raw.enemyHeldPct;

  const allyTerritoryPart = computeTerritoryPart(
    effAllyCaptured,
    effAllyHeldPct,
    cfg.territory
  );
  const enemyTerritoryPart = computeTerritoryPart(
    effEnemyCaptured,
    effEnemyHeldPct,
    cfg.territory
  );

  const ally: WorldLevelNationBreakdown = {
    value: computeNationValue(timePart, allyPlayerPart, allyTerritoryPart, cfg.weights),
    playerPart: allyPlayerPart,
    territoryPart: allyTerritoryPart,
  };
  const enemy: WorldLevelNationBreakdown = {
    value: computeNationValue(timePart, enemyPlayerPart, enemyTerritoryPart, cfg.weights),
    playerPart: enemyPlayerPart,
    territoryPart: enemyTerritoryPart,
  };

  const nations: WorldLevelNationBreakdown[] = [ally, enemy];
  const worldValue = Math.floor(
    nations.reduce((sum, n) => sum + n.value, 0) / nations.length
  );
  const enemyFloor = cfg.enemyFloor.enabled
    ? Math.floor((worldValue * cfg.enemyFloor.pct) / 100)
    : 0;

  return {
    active: true,
    yearsPast,
    timePart,
    gearAvg: effectiveGearAvg,
    ally,
    enemy,
    worldValue,
    enemyFloor,
  };
}

export function updateWorldLevelPeaks(
  pilot: PilotAccount,
  adminConfig?: Partial<WorldLevelAdminInput> | null,
  worldDay?: number
): PilotAccount {
  const cfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  if (!cfg.enabled || !cfg.neverDecrease) {
    return pilot;
  }
  const dpm = resolveDaysPerMonth(adminConfig);
  const resolvedDay =
    worldDay !== undefined ? worldDay : (pilot.worldClock?.worldDay ?? 0);
  const yearsPast = computeYearsPast(resolvedDay, dpm);
  if (yearsPast <= cfg.startAfterYears) {
    return pilot;
  }

  const raw = computeRawWorldLevelMetrics(pilot, cfg.gearTopN);
  const prev = sanitizePilotWorldLevelState(pilot.worldLevelState);
  const next: PilotWorldLevelState = {
    peakGearAvg: Math.max(prev?.peakGearAvg ?? 0, raw.gearAvg),
    peakAllyCaptured: Math.max(prev?.peakAllyCaptured ?? 0, raw.allyCaptured),
    peakAllyHeldPct: Math.max(prev?.peakAllyHeldPct ?? 0, raw.allyHeldPct),
    peakEnemyCaptured: Math.max(prev?.peakEnemyCaptured ?? 0, raw.enemyCaptured),
    peakEnemyHeldPct: Math.max(prev?.peakEnemyHeldPct ?? 0, raw.enemyHeldPct),
    ...(prev?.lastAnnounced !== undefined
      ? { lastAnnounced: prev.lastAnnounced }
      : {}),
  };

  if (
    prev &&
    prev.peakGearAvg === next.peakGearAvg &&
    prev.peakAllyCaptured === next.peakAllyCaptured &&
    prev.peakAllyHeldPct === next.peakAllyHeldPct &&
    prev.peakEnemyCaptured === next.peakEnemyCaptured &&
    prev.peakEnemyHeldPct === next.peakEnemyHeldPct
  ) {
    return pilot;
  }

  return {
    ...pilot,
    worldLevelState: next,
  };
}

export function maybeEmitWorldLevelNews(
  pilot: PilotAccount,
  adminConfig?: Partial<WorldLevelAdminInput> | null,
  worldDay?: number,
  newsSize = 80
): PilotAccount {
  const view = getWorldLevelView(pilot, adminConfig, worldDay);
  if (!view.active || view.worldValue <= 0) {
    return pilot;
  }
  const prev = sanitizePilotWorldLevelState(pilot.worldLevelState);
  const lastAnnounced = prev?.lastAnnounced ?? 0;
  if (view.worldValue <= lastAnnounced) {
    return pilot;
  }

  const resolvedDay =
    worldDay !== undefined
      ? Math.max(0, Math.floor(worldDay))
      : Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextState: PilotWorldLevelState = {
    peakGearAvg: prev?.peakGearAvg ?? 0,
    peakAllyCaptured: prev?.peakAllyCaptured ?? 0,
    peakAllyHeldPct: prev?.peakAllyHeldPct ?? 0,
    peakEnemyCaptured: prev?.peakEnemyCaptured ?? 0,
    peakEnemyHeldPct: prev?.peakEnemyHeldPct ?? 0,
    lastAnnounced: view.worldValue,
  };
  const entry: WorldNewsEntry = {
    day: resolvedDay,
    kind: 'world_level',
    sectorId: WORLD_LEVEL_NEWS_SECTOR_ID,
    params: { level: view.worldValue },
  };
  const cap =
    typeof newsSize === 'number' && Number.isFinite(newsSize)
      ? Math.max(0, Math.floor(newsSize))
      : 80;
  const merged = [...(pilot.worldNews ?? []), entry];
  const nextWorldNews =
    cap === 0
      ? []
      : merged.length > cap
        ? merged.slice(merged.length - cap)
        : merged;

  return {
    ...pilot,
    worldLevelState: nextState,
    worldNews: nextWorldNews,
  };
}

export function getEffectiveStarterSupportWorldLevel(
  pilot: Partial<WorldLevelPilotInput> | null | undefined,
  adminConfig?: Partial<WorldLevelAdminInput> | null,
  worldDay?: number
): number | undefined {
  const cfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  if (!cfg.useForStarterSupport) return undefined;
  const view = getWorldLevelView(pilot, adminConfig, worldDay);
  return view.active ? view.worldValue : undefined;
}

export function isBattleKindInEnemyFloor(
  resolvedKind: BattleKind,
  isPirateBattle: boolean,
  kinds: readonly WorldLevelEnemyFloorKind[]
): boolean {
  if (isPirateBattle) {
    return kinds.includes('pirate') || kinds.includes('event');
  }
  if (resolvedKind === 'raid') {
    return false;
  }
  return kinds.includes(resolvedKind);
}
