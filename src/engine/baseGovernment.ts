import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGovState,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  NationBuffsConfig,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { getBaseAdmiralMods } from './admirals';
import {
  canBuild,
  getBaseBuildCrews,
  startBaseBuild,
} from './baseBuildingsEngine';
import {
  computeBaseLifeMonthlyCredits,
  computeBaseMonthlyUpkeep,
} from './baseEconomy';
import {
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import {
  getBaseLevel,
  getBaseMk,
  getExpansionBuildingLevel,
} from './baseTypes';
import { isFrontlineForFaction } from './frontline';

export interface PickNextBuildResult {
  action: 'build' | 'wait_money' | 'none';
  buildingId?: string;
  level?: number;
  cost?: number;
  days?: number;
  mustSave?: boolean;
}

export interface StartedGovBuildItem {
  buildingId: string;
  nameVi: string;
  nameEn: string;
  level: number;
  cost: number;
}

export interface RunBaseGovernmentResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  startedBySector: Record<string, StartedGovBuildItem[]>;
}

export type GovernmentWaitReason = 'money' | 'crews' | 'nothing' | 'off' | null;

export interface GovernmentStatus {
  on: boolean;
  crewsTotal: number;
  crewsBusy: number;
  reserve: number;
  next: { buildingId: string; level: number; cost: number } | null;
  waitReason: GovernmentWaitReason;
}

/**
 * Normalizes a priority list against the active building catalog:
 * - Unknown IDs are ignored.
 * - `mo_rong` is excluded (handled separately in its MK-raising & last-choice slots).
 * - Catalog IDs missing from the list are appended at the end in catalog order.
 */
export function resolveAutoBuildPriorityList(
  rawList: readonly string[],
  catalog: readonly BaseLifeBuildingDef[]
): string[] {
  const catalogIds = new Set(catalog.map((b) => b.id));
  const seen = new Set<string>();
  const out: string[] = [];

  for (const id of rawList) {
    if (id === 'mo_rong' || seen.has(id) || !catalogIds.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const def of catalog) {
    if (def.id === 'mo_rong' || seen.has(def.id)) continue;
    seen.add(def.id);
    out.push(def.id);
  }
  return out;
}

function wouldMoRongRaiseMk(
  life: BaseLifeState,
  baseType: BaseType
): boolean {
  const currentMk = getBaseMk(life, baseType);
  const existing = life.buildings.find((b) => b.id === 'mo_rong');
  const nextBuildings: BaseLifeBuildingState[] = existing
    ? life.buildings.map((b) =>
        b.id === 'mo_rong' ? { ...b, level: b.level + 1, doneDay: null } : b
      )
    : [...life.buildings, { id: 'mo_rong', level: 1, doneDay: null }];
  const nextMk = getBaseMk({ ...life, buildings: nextBuildings }, baseType);
  return nextMk > currentMk;
}

/**
 * ITEM 2: Reserve CR a base government must keep in `life.fund` after starting a build:
 * `reserveUpkeepMonths * upkeep + reserveDeficitMonths * max(0, upkeep - baseCrShare)`
 * where `baseCrShare = computeBaseLifeMonthlyCredits * splitBasePct / 100`.
 */
export function getBuildReserve(
  life: BaseLifeState,
  sector: SectorDefinition,
  state: BaseRuntimeState,
  rawCfg?: Partial<BaseLifeConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const upkeep = computeBaseMonthlyUpkeep(life, cfg);
  const faction: 'allied' | 'hostile' =
    state.faction === 'hostile' ? 'hostile' : 'allied';
  const monthlyCr = computeBaseLifeMonthlyCredits(
    sector,
    { ...state, life },
    cfg,
    faction
  );
  const baseCrShare = (monthlyCr * Math.max(0, cfg.economy.splitBasePct)) / 100;
  const deficit = Math.max(0, upkeep - baseCrShare);
  return Math.max(
    0,
    Math.round(
      ab.reserveUpkeepMonths * upkeep + ab.reserveDeficitMonths * deficit
    )
  );
}

/**
 * ITEM 2: Deterministic next-build picker for a single base.
 * Candidate order:
 *   1) pinned (allied only) [mustSave]
 *   2) mo_rong when level + 1 >= 10 * (mk + 1) and mo_rong level < mk + 1 [mustSave]
 *   3) kho_tiep_te when supply < supplyBelow [mustSave]
 *   4) frontline or interior list sorted by LOWEST current level first, list order on ties
 *   5) mo_rong as the last choice
 * A base with mkFloor > 0 uses mo_rong only when finishing it would really raise getBaseMk.
 */
export function pickNextBuild(
  pilot: PilotAccount,
  sector: SectorDefinition,
  state: BaseRuntimeState,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): PickNextBuildResult {
  const life = state.life;
  if (!life) return { action: 'none' };
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.buildings) return { action: 'none' };

  const faction: 'allied' | 'hostile' | null =
    state.faction === 'allied'
      ? 'allied'
      : state.faction === 'hostile'
        ? 'hostile'
        : null;
  if (!faction) return { action: 'none' };

  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const safeDay = Math.max(0, Math.floor(day));
  const reserve = getBuildReserve(life, sector, state, cfg);
  const catalog = cfg.buildings.catalog;
  const catalogIds = new Set(catalog.map((b) => b.id));
  const hasMkFloor = (life.mkFloor ?? 0) > 0;
  const moRongAllowed =
    catalogIds.has('mo_rong') &&
    (!hasMkFloor || wouldMoRongRaiseMk(life, sector.baseType));

  const candidates: Array<{ buildingId: string; mustSave: boolean }> = [];
  const seen = new Set<string>();
  const pushCandidate = (buildingId: string, mustSave: boolean) => {
    if (!buildingId || seen.has(buildingId) || !catalogIds.has(buildingId)) {
      return;
    }
    if (buildingId === 'mo_rong' && !moRongAllowed) {
      return;
    }
    seen.add(buildingId);
    candidates.push({ buildingId, mustSave });
  };

  // 1) Pinned (allied only)
  if (faction === 'allied' && life.gov?.pinned) {
    pushCandidate(life.gov.pinned, true);
  }

  // 2) MK-raising mo_rong
  const level = getBaseLevel(life);
  const mk = getBaseMk(life, sector.baseType);
  const expLevel = getExpansionBuildingLevel(life);
  if (level + 1 >= 10 * (mk + 1) && expLevel < mk + 1) {
    pushCandidate('mo_rong', true);
  }

  // 3) Low-supply kho_tiep_te
  if (life.supply < ab.supplyBelow) {
    pushCandidate('kho_tiep_te', true);
  }

  // 4) Frontline or interior list sorted by LOWEST current level first, list order on ties
  const isFrontline = isFrontlineForFaction(pilot, sector.id, faction);
  const rawPriority = isFrontline ? ab.priorityFrontline : ab.priorityInterior;
  const orderedList = resolveAutoBuildPriorityList(rawPriority, catalog);
  const levelById = new Map<string, number>();
  for (const b of life.buildings) {
    levelById.set(b.id, Math.max(0, Math.round(b.level)));
  }
  const sortedList = orderedList
    .map((id, idx) => ({ id, idx, lvl: levelById.get(id) ?? 0 }))
    .sort((a, b) => (a.lvl !== b.lvl ? a.lvl - b.lvl : a.idx - b.idx));
  for (const entry of sortedList) {
    pushCandidate(entry.id, false);
  }

  // 5) mo_rong as the last choice
  pushCandidate('mo_rong', false);

  const admBaseMods = getBaseAdmiralMods(pilot, sector.id);
  const admiralBuildTimePct =
    admBaseMods.baseBuildSpeedPct > 0 ? -admBaseMods.baseBuildSpeedPct : 0;
  const pausedUntil = life.gov?.pausedUntil;

  let firstMoneyBlocked: {
    buildingId: string;
    level: number;
    cost: number;
    days: number;
  } | null = null;

  for (const cand of candidates) {
    const until = pausedUntil?.[cand.buildingId];
    if (until !== undefined && safeDay < until) {
      continue;
    }

    const check = canBuild(life, cand.buildingId, cfg, safeDay, {
      baseType: sector.baseType,
      payer: 'base',
      nationBuffsCfg,
      admiralBuildTimePct,
    });
    if (!check.ok && check.reason !== 'not_enough_money') {
      continue;
    }

    const existing = life.buildings.find((b) => b.id === cand.buildingId);
    const nextLevel =
      (existing ? Math.max(0, Math.round(existing.level)) : 0) + 1;
    const canAfford = check.ok && life.fund - check.cost >= reserve;

    if (canAfford) {
      return {
        action: 'build',
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
        mustSave: cand.mustSave,
      };
    }

    if (!firstMoneyBlocked) {
      firstMoneyBlocked = {
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
      };
    }

    // Saving rule: pinned, MK-raising, or low-supply candidate stops this check to save up
    if (cand.mustSave) {
      return {
        action: 'wait_money',
        buildingId: cand.buildingId,
        level: nextLevel,
        cost: check.cost,
        days: check.days,
        mustSave: true,
      };
    }
  }

  if (firstMoneyBlocked) {
    return {
      action: 'wait_money',
      buildingId: firstMoneyBlocked.buildingId,
      level: firstMoneyBlocked.level,
      cost: firstMoneyBlocked.cost,
      days: firstMoneyBlocked.days,
      mustSave: false,
    };
  }

  return { action: 'none' };
}

function updateGovLastCheckDay(
  pilot: PilotAccount,
  sectorId: string,
  day: number
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  if (!st || !life) return pilot;
  const nextGov: BaseLifeGovState = {
    ...(life.gov ?? {}),
    lastCheckDay: day,
  };
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...life,
          gov: nextGov,
        },
      },
    },
  };
}

/**
 * ITEM 3: Runs deterministic base government auto-building across every allied & hostile base
 * with `life` every `autoBuild.everyDays` world days. Paid strictly from each base's own `life.fund`.
 */
export function runBaseGovernment(
  pilot: PilotAccount,
  day: number,
  rawLifeCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): RunBaseGovernmentResult {
  const cfg = sanitizeBaseLifeConfig(rawLifeCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  if (!cfg.switches.buildings || !ab.enabled) {
    return { pilot, news: [], startedBySector: {} };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const everyDays = Math.max(1, Math.floor(ab.everyDays));
  const catalogById = new Map(cfg.buildings.catalog.map((b) => [b.id, b]));

  let working = pilot;
  const emittedNews: WorldNewsEntry[] = [];
  const startedBySector: Record<string, StartedGovBuildItem[]> = {};

  for (const node of getMapNodes()) {
    const initialState = working.baseStates?.[node.id];
    const initialLife = initialState?.life;
    if (!initialState || !initialLife) continue;
    if (
      initialState.faction !== 'allied' &&
      initialState.faction !== 'hostile'
    ) {
      continue;
    }
    if (initialLife.gov?.autoBuild === false) {
      continue;
    }
    const lastCheck = initialLife.gov?.lastCheckDay;
    if (lastCheck !== undefined && safeDay - lastCheck < everyDays) {
      continue;
    }

    const startedHere: StartedGovBuildItem[] = [];
    const crewsCap = Math.max(
      1,
      getBaseBuildCrews(initialLife, node.baseType, cfg)
    );

    for (let step = 0; step < crewsCap; step++) {
      const curState = working.baseStates?.[node.id];
      const curLife = curState?.life;
      if (!curState || !curLife) break;

      const crewsTotal = getBaseBuildCrews(curLife, node.baseType, cfg);
      const crewsBusy = curLife.buildings.filter(
        (b) => b.doneDay !== null && b.doneDay !== undefined
      ).length;
      if (crewsBusy >= crewsTotal) break;

      const pick = pickNextBuild(
        working,
        node,
        curState,
        safeDay,
        cfg,
        nationBuffsCfg
      );
      if (pick.action !== 'build' || !pick.buildingId) {
        break;
      }

      const reserve = getBuildReserve(curLife, node, curState, cfg);
      const expectedCost = pick.cost ?? 0;
      if (curLife.fund - expectedCost < reserve) {
        break;
      }

      const res = startBaseBuild(
        working,
        node.id,
        pick.buildingId,
        'base',
        cfg,
        safeDay,
        { allowAnyFaction: true, nationBuffsCfg }
      );
      if (!res.ok || !res.pilot) {
        break;
      }

      working = res.pilot;
      const def = catalogById.get(pick.buildingId);
      startedHere.push({
        buildingId: pick.buildingId,
        nameVi: def?.nameVi ?? pick.buildingId,
        nameEn: def?.nameEn ?? pick.buildingId,
        level: pick.level ?? 1,
        cost: res.cost ?? expectedCost,
      });
    }

    working = updateGovLastCheckDay(working, node.id, safeDay);

    if (startedHere.length > 0) {
      startedBySector[node.id] = startedHere;
      if (initialState.faction === 'allied') {
        const totalCost = startedHere.reduce((acc, s) => acc + s.cost, 0);
        const listVi = startedHere
          .map((s) => `${s.nameVi} Lv${s.level}`)
          .join(', ');
        const listEn = startedHere
          .map((s) => `${s.nameEn} Lv${s.level}`)
          .join(', ');
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'auto_build',
            listVi,
            listEn,
            cost: totalCost,
            count: startedHere.length,
          },
        });
      }
    }
  }

  if (emittedNews.length > 0) {
    const newsCap = Math.max(0, Math.floor(cfg.newsSize));
    const merged = [...(working.worldNews ?? []), ...emittedNews];
    const nextWorldNews =
      newsCap === 0
        ? []
        : merged.length > newsCap
          ? merged.slice(merged.length - newsCap)
          : merged;
    working = {
      ...working,
      worldNews: nextWorldNews,
    };
  }

  return { pilot: working, news: emittedNews, startedBySector };
}

/**
 * ITEM 5: UI helper exposing current base government auto-build state, crew usage,
 * CR reserve, next planned build, and wait reason.
 */
export function getGovernmentStatus(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): GovernmentStatus {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const node = getMapNodeById(sectorId);
  const state = pilot.baseStates?.[sectorId];
  const life = state?.life;
  if (!node || !state || !life) {
    return {
      on: false,
      crewsTotal: 0,
      crewsBusy: 0,
      reserve: 0,
      next: null,
      waitReason: 'off',
    };
  }

  const crewsTotal = getBaseBuildCrews(life, node.baseType, cfg);
  const crewsBusy = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const reserve = getBuildReserve(life, node, state, cfg);
  const on =
    cfg.switches.buildings && ab.enabled && life.gov?.autoBuild !== false;

  if (!on) {
    return {
      on: false,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: 'off',
    };
  }

  if (crewsBusy >= crewsTotal) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: 'crews',
    };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const pick = pickNextBuild(pilot, node, state, day, cfg, nationBuffsCfg);
  if (pick.action === 'build' && pick.buildingId) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: {
        buildingId: pick.buildingId,
        level: pick.level ?? 1,
        cost: pick.cost ?? 0,
      },
      waitReason: null,
    };
  }
  if (pick.action === 'wait_money' && pick.buildingId) {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: {
        buildingId: pick.buildingId,
        level: pick.level ?? 1,
        cost: pick.cost ?? 0,
      },
      waitReason: 'money',
    };
  }

  return {
    on: true,
    crewsTotal,
    crewsBusy,
    reserve,
    next: null,
    waitReason: 'nothing',
  };
}
