import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseGovEmergencyReason,
  BaseGovManualPolicyId,
  BaseGovPolicyId,
  BaseGovPolicySource,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGovManualOverride,
  BaseLifeGovState,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BaseTypesConfig,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
  WorldTimeConfig,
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
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import {
  getBaseLevel,
  getBaseMk,
  getExpansionBuildingLevel,
} from './baseTypes';
import { isFrontlineForFaction } from './frontline';
import { getActivePolicyEntriesForSide } from './nationPolicies';

export const EMERGENCY_BUILDING_IDS: readonly string[] = [
  'kho_tiep_te',
  'ben_tau',
  'ben_gear_du_phong',
];

const EMERGENCY_BUILDING_ID_SET = new Set<string>(EMERGENCY_BUILDING_IDS);

export interface BaseGovernmentContext {
  nationCfg?: Partial<NationConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  worldTimeCfg?: Partial<WorldTimeConfig> | null;
}

export interface EffectivePolicyResult {
  policy: BaseGovPolicyId;
  source: BaseGovPolicySource;
  emergencyReason: BaseGovEmergencyReason | null;
  manualActive: boolean;
  autoBuildOff: boolean;
}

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
  policy: BaseGovPolicyId;
  source: BaseGovPolicySource;
  manualPolicy: BaseGovManualPolicyId | null;
  manualUntilDay: number | null;
  emergencyReason: BaseGovEmergencyReason | null;
}

/**
 * Computes the first world month start (`k * daysPerMonth`) that is at least
 * `overrideMinDays` away from `day` (and strictly greater than `day`).
 */
export function computeManualOverrideUntilDay(
  day: number,
  daysPerMonth = 30,
  overrideMinDays = 15
): number {
  const safeDay = Math.max(0, Math.floor(day));
  const dpm =
    typeof daysPerMonth === 'number' && Number.isFinite(daysPerMonth) && daysPerMonth >= 1
      ? Math.floor(daysPerMonth)
      : 30;
  const minDays =
    typeof overrideMinDays === 'number' &&
    Number.isFinite(overrideMinDays) &&
    overrideMinDays >= 0
      ? Math.floor(overrideMinDays)
      : 15;
  const target = Math.max(safeDay + 1, safeDay + minDays);
  return Math.ceil(target / dpm) * dpm;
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
 * ITEM 2 (1b): Reserve CR a base government must keep in `life.fund` after starting a build:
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

function getEmergencyReserve(
  life: BaseLifeState,
  cfg: BaseLifeConfig
): number {
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  const upkeep = computeBaseMonthlyUpkeep(life, cfg);
  return Math.max(0, Math.round(policyCfg.emergencyReserveMonths * upkeep));
}

function getLiveEmergencyReason(
  sector: SectorDefinition,
  state: BaseRuntimeState,
  cfg: BaseLifeConfig,
  ctx?: BaseGovernmentContext
): BaseGovEmergencyReason | null {
  const life = state.life;
  if (!life) return null;
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  if (state.underAttack) {
    return 'attack';
  }
  const siege = getBaseSiege(
    state,
    sector.baseType,
    ctx?.baseSiegeCfg,
    cfg,
    ctx?.baseTypesCfg,
    sector.baseTypeVariant
  );
  const { hpPct } = getSiegePct(siege);
  if (hpPct < policyCfg.emergencySiegeHpPct) {
    return 'siege_hp';
  }
  if (life.supply < policyCfg.emergencySupply) {
    return 'supply';
  }
  return null;
}

function isPhongThuChieuSauActive(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  nationCfg?: Partial<NationConfig> | null
): boolean {
  return getActivePolicyEntriesForSide(pilot, faction, nationCfg).some(
    (entry) => entry.def.id === 'phong_thu_chieu_sau'
  );
}

function getActiveAlliedManual(
  state: BaseRuntimeState,
  safeDay: number,
  daysPerMonth: number,
  overrideMinDays: number
): BaseLifeGovManualOverride | null {
  if (state.faction !== 'allied') return null;
  const gov = state.life?.gov;
  if (!gov) return null;
  if (gov.manual) {
    return safeDay < gov.manual.untilDay ? gov.manual : null;
  }
  if (gov.autoBuild === false) {
    return {
      autoBuildOff: true,
      untilDay: computeManualOverrideUntilDay(
        safeDay,
        daysPerMonth,
        overrideMinDays
      ),
    };
  }
  return null;
}

/**
 * AUTO-BUILD-1d ITEM 2: Resolves a base's effective spending policy and its source.
 * Priority: (1) emergency > (2) commander manual override (allied only) > (3) auto.
 */
export function getEffectivePolicy(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  ctx?: BaseGovernmentContext
): EffectivePolicyResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const policyCfg = sanitizeAutoBuildPolicyConfig(cfg.autoBuild?.policy);
  const node = getMapNodeById(sectorId);
  const state = pilot.baseStates?.[sectorId];
  const life = state?.life;
  if (
    !node ||
    !state ||
    !life ||
    (state.faction !== 'allied' && state.faction !== 'hostile')
  ) {
    return {
      policy: 'phat_trien',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }

  const faction: 'allied' | 'hostile' = state.faction;
  const safeDay = Math.max(0, Math.floor(day));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const activeManual = getActiveAlliedManual(
    state,
    safeDay,
    daysPerMonth,
    policyCfg.overrideMinDays
  );

  // When policy system is disabled, keep 1b auto frontline/interior behavior
  if (!policyCfg.enabled) {
    const legacyOff =
      faction === 'allied' &&
      (life.gov?.autoBuild === false || life.gov?.manual?.autoBuildOff === true);
    const isFront = isFrontlineForFaction(pilot, sectorId, faction);
    return {
      policy: isFront ? 'quoc_phong' : 'phat_trien',
      source: legacyOff ? 'commander' : 'auto',
      emergencyReason: null,
      manualActive: legacyOff,
      autoBuildOff: legacyOff,
    };
  }

  // (1) Emergency: live trigger OR still inside emergency cooldown
  const liveReason = getLiveEmergencyReason(node, state, cfg, ctx);
  if (liveReason !== null) {
    return {
      policy: 'khan_cap',
      source: 'emergency',
      emergencyReason: liveReason,
      manualActive: activeManual !== null,
      autoBuildOff: false,
    };
  }
  const emUntil = life.gov?.emergencyUntilDay;
  if (emUntil !== undefined && safeDay < emUntil) {
    return {
      policy: 'khan_cap',
      source: 'emergency',
      emergencyReason: life.gov?.emergencyReason ?? 'attack',
      manualActive: activeManual !== null,
      autoBuildOff: false,
    };
  }

  // (2) Commander override (allied only, not expired)
  if (activeManual !== null) {
    const autoBuildOff = activeManual.autoBuildOff === true;
    const policy: BaseGovPolicyId = activeManual.policy ?? 'tiet_kiem';
    return {
      policy,
      source: 'commander',
      emergencyReason: null,
      manualActive: true,
      autoBuildOff,
    };
  }

  // (3) Auto: tiet_kiem when fund < reserve; quoc_phong when frontline; else phat_trien
  // Nation policy `phong_thu_chieu_sau` turns phat_trien into quoc_phong.
  const reserve = getBuildReserve(life, node, state, cfg);
  if (life.fund < reserve) {
    return {
      policy: 'tiet_kiem',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }
  if (isFrontlineForFaction(pilot, sectorId, faction)) {
    return {
      policy: 'quoc_phong',
      source: 'auto',
      emergencyReason: null,
      manualActive: false,
      autoBuildOff: false,
    };
  }
  const depthDefense = isPhongThuChieuSauActive(pilot, faction, ctx?.nationCfg);
  return {
    policy: depthDefense ? 'quoc_phong' : 'phat_trien',
    source: 'auto',
    emergencyReason: null,
    manualActive: false,
    autoBuildOff: false,
  };
}

/**
 * ITEM 2 (1b + 1d): Deterministic next-build picker for a single base.
 * Respects effective spending policy when `autoBuild.policy.enabled` is true.
 */
export function pickNextBuild(
  pilot: PilotAccount,
  sector: SectorDefinition,
  state: BaseRuntimeState,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext,
  effectivePolicyOverride?: EffectivePolicyResult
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
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
  const safeDay = Math.max(0, Math.floor(day));

  const eff: EffectivePolicyResult | null = policyCfg.enabled
    ? (effectivePolicyOverride ??
      getEffectivePolicy(
        {
          ...pilot,
          baseStates: {
            ...pilot.baseStates,
            [sector.id]: state,
          },
        },
        sector.id,
        safeDay,
        cfg,
        ctx
      ))
    : null;

  if (eff && eff.policy === 'tiet_kiem') {
    return { action: 'none' };
  }

  const isEmergency = eff?.policy === 'khan_cap';
  const reserve = isEmergency
    ? getEmergencyReserve(life, cfg)
    : getBuildReserve(life, sector, state, cfg);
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
    if (isEmergency && !EMERGENCY_BUILDING_ID_SET.has(buildingId)) {
      return;
    }
    if (buildingId === 'mo_rong' && !moRongAllowed) {
      return;
    }
    seen.add(buildingId);
    candidates.push({ buildingId, mustSave });
  };

  if (isEmergency) {
    // Emergency: ONLY kho_tiep_te, ben_tau, ben_gear_du_phong may start
    if (
      faction === 'allied' &&
      life.gov?.pinned &&
      EMERGENCY_BUILDING_ID_SET.has(life.gov.pinned)
    ) {
      pushCandidate(life.gov.pinned, true);
    }
    if (life.supply < ab.supplyBelow) {
      pushCandidate('kho_tiep_te', true);
    }
    const levelById = new Map<string, number>();
    for (const b of life.buildings) {
      levelById.set(b.id, Math.max(0, Math.round(b.level)));
    }
    const emergencyOrder = EMERGENCY_BUILDING_IDS.map((id, idx) => ({
      id,
      idx,
      lvl: levelById.get(id) ?? 0,
    })).sort((a, b) => (a.lvl !== b.lvl ? a.lvl - b.lvl : a.idx - b.idx));
    for (const entry of emergencyOrder) {
      pushCandidate(entry.id, false);
    }
  } else {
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

    // 4) Policy-driven (or frontline/interior) list sorted by LOWEST current level first
    const useFrontlineList = eff
      ? eff.policy === 'quoc_phong'
      : isFrontlineForFaction(pilot, sector.id, faction);
    const rawPriority = useFrontlineList
      ? ab.priorityFrontline
      : ab.priorityInterior;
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
  }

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
    // Emergency overrides pausedUntil for the 3 emergency buildings
    if (!isEmergency) {
      const until = pausedUntil?.[cand.buildingId];
      if (until !== undefined && safeDay < until) {
        continue;
      }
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

function patchBaseGov(
  pilot: PilotAccount,
  sectorId: string,
  updater: (prev: BaseLifeGovState | undefined) => BaseLifeGovState | undefined
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  if (!st || !life) return pilot;
  const nextGov = updater(life.gov);
  const nextLife: BaseLifeState = { ...life };
  if (nextGov && Object.keys(nextGov).length > 0) {
    nextLife.gov = nextGov;
  } else {
    delete nextLife.gov;
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };
}

/**
 * ITEM 3 (1b + 1d): Runs deterministic base government policy evaluation & auto-building
 * across every allied & hostile base with `life`. Paid strictly from each base's own `life.fund`.
 */
export function runBaseGovernment(
  pilot: PilotAccount,
  day: number,
  rawLifeCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext
): RunBaseGovernmentResult {
  const cfg = sanitizeBaseLifeConfig(rawLifeCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
  if (!cfg.switches.buildings || !ab.enabled) {
    return { pilot, news: [], startedBySector: {} };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const everyDays = Math.max(1, Math.floor(ab.everyDays));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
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

    const isAllied = initialState.faction === 'allied';

    // Legacy 1b mode when policy.enabled is false
    if (!policyCfg.enabled) {
      if (
        isAllied &&
        (initialLife.gov?.autoBuild === false ||
          initialLife.gov?.manual?.autoBuildOff === true)
      ) {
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
          nationBuffsCfg,
          ctx
        );
        if (pick.action !== 'build' || !pick.buildingId) break;
        const reserve = getBuildReserve(curLife, node, curState, cfg);
        const expectedCost = pick.cost ?? 0;
        if (curLife.fund - expectedCost < reserve) break;
        const res = startBaseBuild(
          working,
          node.id,
          pick.buildingId,
          'base',
          cfg,
          safeDay,
          { allowAnyFaction: true, nationBuffsCfg }
        );
        if (!res.ok || !res.pilot) break;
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
      working = patchBaseGov(working, node.id, (prev) => ({
        ...(prev ?? {}),
        lastCheckDay: safeDay,
      }));
      if (startedHere.length > 0) {
        startedBySector[node.id] = startedHere;
        if (isAllied) {
          const totalCost = startedHere.reduce((acc, s) => acc + s.cost, 0);
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'auto_build',
              listVi: startedHere
                .map((s) => `${s.nameVi} Lv${s.level}`)
                .join(', '),
              listEn: startedHere
                .map((s) => `${s.nameEn} Lv${s.level}`)
                .join(', '),
              cost: totalCost,
              count: startedHere.length,
            },
          });
        }
      }
      continue;
    }

    // --- AUTO-BUILD-1d policy-aware evaluation ---
    const prevGov = initialLife.gov;
    const prevPolicy = prevGov?.lastPolicy;
    const prevSource = prevGov?.lastPolicySource;
    const lastCheck = prevGov?.lastCheckDay;
    const dueByCadence =
      lastCheck === undefined || safeDay - lastCheck >= everyDays;

    // 1) One-time migration of legacy 1b `gov.autoBuild === false` -> `gov.manual`
    let migratedManual: BaseLifeGovManualOverride | undefined = prevGov?.manual;
    let govMutated = false;
    let stripLegacyAutoBuild = false;
    if (prevGov && prevGov.autoBuild !== undefined) {
      stripLegacyAutoBuild = true;
      govMutated = true;
      if (isAllied && prevGov.autoBuild === false && !migratedManual) {
        migratedManual = {
          autoBuildOff: true,
          untilDay: computeManualOverrideUntilDay(
            safeDay,
            daysPerMonth,
            policyCfg.overrideMinDays
          ),
        };
      }
    }

    // 2) Manual expiry check (allied only)
    let manualJustExpired = false;
    if (isAllied && migratedManual && safeDay >= migratedManual.untilDay) {
      migratedManual = undefined;
      manualJustExpired = true;
      govMutated = true;
    }

    // 3) Live emergency trigger & cooldown maintenance
    const liveReason = getLiveEmergencyReason(node, initialState, cfg, ctx);
    let nextEmergencyUntilDay = prevGov?.emergencyUntilDay;
    let nextEmergencyReason = prevGov?.emergencyReason;
    if (liveReason !== null) {
      const refreshedUntil = safeDay + policyCfg.emergencyCooldownDays;
      if (
        nextEmergencyUntilDay !== refreshedUntil ||
        nextEmergencyReason !== liveReason
      ) {
        nextEmergencyUntilDay = refreshedUntil;
        nextEmergencyReason = liveReason;
        govMutated = true;
      }
    } else if (
      nextEmergencyUntilDay !== undefined &&
      safeDay >= nextEmergencyUntilDay
    ) {
      nextEmergencyUntilDay = undefined;
      nextEmergencyReason = undefined;
      govMutated = true;
    }

    const justEnteredEmergency =
      liveReason !== null && prevSource !== 'emergency';
    const emergencyEndedNow =
      prevSource === 'emergency' &&
      liveReason === null &&
      nextEmergencyUntilDay === undefined;

    if (
      !dueByCadence &&
      !justEnteredEmergency &&
      !emergencyEndedNow &&
      !manualJustExpired
    ) {
      if (govMutated) {
        working = patchBaseGov(working, node.id, (prev) => {
          const next: BaseLifeGovState = { ...(prev ?? {}) };
          if (stripLegacyAutoBuild) delete next.autoBuild;
          if (migratedManual) {
            next.manual = migratedManual;
          } else {
            delete next.manual;
          }
          if (nextEmergencyUntilDay !== undefined) {
            next.emergencyUntilDay = nextEmergencyUntilDay;
          } else {
            delete next.emergencyUntilDay;
          }
          if (nextEmergencyReason !== undefined) {
            next.emergencyReason = nextEmergencyReason;
          } else {
            delete next.emergencyReason;
          }
          return next;
        });
      }
      continue;
    }

    // Persist migrated/expired manual & emergency cooldown fields before evaluating policy
    if (govMutated) {
      working = patchBaseGov(working, node.id, (prev) => {
        const next: BaseLifeGovState = { ...(prev ?? {}) };
        if (stripLegacyAutoBuild) delete next.autoBuild;
        if (migratedManual) {
          next.manual = migratedManual;
        } else {
          delete next.manual;
        }
        if (nextEmergencyUntilDay !== undefined) {
          next.emergencyUntilDay = nextEmergencyUntilDay;
        } else {
          delete next.emergencyUntilDay;
        }
        if (nextEmergencyReason !== undefined) {
          next.emergencyReason = nextEmergencyReason;
        } else {
          delete next.emergencyReason;
        }
        return next;
      });
    }

    const eff = getEffectivePolicy(working, node.id, safeDay, cfg, ctx);

    // 4) Policy/source change log lines (allied only)
    if (isAllied) {
      const enteringEmergency =
        prevSource !== 'emergency' && eff.source === 'emergency';
      const leavingEmergency =
        prevSource === 'emergency' && eff.source !== 'emergency';

      if (enteringEmergency) {
        const activeManual =
          migratedManual && safeDay < migratedManual.untilDay
            ? migratedManual
            : undefined;
        const manualChoice = activeManual
          ? (activeManual.policy ?? 'auto_off')
          : '';
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'enter_emergency',
            reason: eff.emergencyReason ?? 'attack',
            ...(manualChoice ? { manualPolicy: manualChoice } : {}),
          },
        });
      } else if (leavingEmergency) {
        if (eff.source === 'commander') {
          const activeManual =
            migratedManual && safeDay < migratedManual.untilDay
              ? migratedManual
              : undefined;
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'leave_emergency_commander',
              policy: activeManual?.policy ?? eff.policy,
            },
          });
        } else if (manualJustExpired) {
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'manual_expired',
              policy: eff.policy,
            },
          });
        } else {
          emittedNews.push({
            day: safeDay,
            kind: 'building',
            sectorId: node.id,
            params: {
              type: 'gov_policy',
              event: 'leave_emergency_auto',
              policy: eff.policy,
            },
          });
        }
      } else if (manualJustExpired) {
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'manual_expired',
            policy: eff.policy,
          },
        });
      } else if (
        prevPolicy !== undefined &&
        (prevPolicy !== eff.policy || prevSource !== eff.source)
      ) {
        emittedNews.push({
          day: safeDay,
          kind: 'building',
          sectorId: node.id,
          params: {
            type: 'gov_policy',
            event: 'policy_change',
            policy: eff.policy,
            source: eff.source,
          },
        });
      }
    }

    // 5) Build execution loop when due by cadence or immediately on entering emergency
    const shouldRunBuilds =
      (dueByCadence || justEnteredEmergency) &&
      eff.policy !== 'tiet_kiem' &&
      (eff.source === 'emergency' || !eff.autoBuildOff);

    const startedHere: StartedGovBuildItem[] = [];
    if (shouldRunBuilds) {
      const curInitialLife = working.baseStates?.[node.id]?.life;
      const crewsCap = curInitialLife
        ? Math.max(1, getBaseBuildCrews(curInitialLife, node.baseType, cfg))
        : 0;

      for (let step = 0; step < crewsCap; step++) {
        const curState = working.baseStates?.[node.id];
        const curLife = curState?.life;
        if (!curState || !curLife) break;

        const crewsTotal = getBaseBuildCrews(curLife, node.baseType, cfg);
        const crewsBusy = curLife.buildings.filter(
          (b) => b.doneDay !== null && b.doneDay !== undefined
        ).length;
        if (crewsBusy >= crewsTotal) break;

        const stepEff = getEffectivePolicy(working, node.id, safeDay, cfg, ctx);
        if (
          stepEff.policy === 'tiet_kiem' ||
          (stepEff.source !== 'emergency' && stepEff.autoBuildOff)
        ) {
          break;
        }

        const pick = pickNextBuild(
          working,
          node,
          curState,
          safeDay,
          cfg,
          nationBuffsCfg,
          ctx,
          stepEff
        );
        if (pick.action !== 'build' || !pick.buildingId) {
          break;
        }

        const reserve =
          stepEff.policy === 'khan_cap'
            ? getEmergencyReserve(curLife, cfg)
            : getBuildReserve(curLife, node, curState, cfg);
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
    }

    // 6) Record latest policy/source and lastCheckDay
    working = patchBaseGov(working, node.id, (prev) => ({
      ...(prev ?? {}),
      ...(dueByCadence || justEnteredEmergency
        ? { lastCheckDay: safeDay }
        : {}),
      lastPolicy: eff.policy,
      lastPolicySource: eff.source,
    }));

    if (startedHere.length > 0) {
      startedBySector[node.id] = startedHere;
      if (isAllied) {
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
 * ITEM 5 (1b) + ITEM 4 (1d): UI helper exposing current base government auto-build state,
 * crew usage, CR reserve, next planned build, wait reason, and active policy metadata.
 */
export function getGovernmentStatus(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  ctx?: BaseGovernmentContext
): GovernmentStatus {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(ab.policy);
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
      policy: 'phat_trien',
      source: 'auto',
      manualPolicy: null,
      manualUntilDay: null,
      emergencyReason: null,
    };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const daysPerMonth = Math.max(
    1,
    Math.floor(ctx?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const crewsTotal = getBaseBuildCrews(life, node.baseType, cfg);
  const crewsBusy = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const eff = getEffectivePolicy(pilot, sectorId, day, cfg, ctx);
  const activeManual = getActiveAlliedManual(
    state,
    day,
    daysPerMonth,
    policyCfg.overrideMinDays
  );
  const reserve =
    policyCfg.enabled && eff.policy === 'khan_cap'
      ? getEmergencyReserve(life, cfg)
      : getBuildReserve(life, node, state, cfg);

  const manualPolicy: BaseGovManualPolicyId | null =
    activeManual?.policy ?? null;
  const manualUntilDay: number | null = activeManual?.untilDay ?? null;
  const emergencyReason: BaseGovEmergencyReason | null =
    eff.source === 'emergency' ? eff.emergencyReason : null;

  const baseEnabled = cfg.switches.buildings && ab.enabled;
  const on =
    baseEnabled &&
    (policyCfg.enabled
      ? eff.source === 'emergency' || !eff.autoBuildOff
      : life.gov?.autoBuild !== false &&
        life.gov?.manual?.autoBuildOff !== true);

  if (!on) {
    return {
      on: false,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: 'off',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
    };
  }

  if (policyCfg.enabled && eff.policy === 'tiet_kiem') {
    return {
      on: true,
      crewsTotal,
      crewsBusy,
      reserve,
      next: null,
      waitReason: eff.source === 'auto' ? 'money' : 'nothing',
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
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
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
    };
  }

  const pick = pickNextBuild(
    pilot,
    node,
    state,
    day,
    cfg,
    nationBuffsCfg,
    ctx,
    policyCfg.enabled ? eff : undefined
  );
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
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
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
      policy: eff.policy,
      source: eff.source,
      manualPolicy,
      manualUntilDay,
      emergencyReason,
    };
  }

  return {
    on: true,
    crewsTotal,
    crewsBusy,
    reserve,
    next: null,
    waitReason: 'nothing',
    policy: eff.policy,
    source: eff.source,
    manualPolicy,
    manualUntilDay,
    emergencyReason,
  };
}
