import { getMapLanes, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseBuffsConfig,
  BaseCaptureConfig,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeSecurityBandKey,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BaseTypesConfig,
  FleetBattleType,
  FleetFaction,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import {
  addBaseBuffEvent,
  getTangVienStacks,
  rollTangVienExtraGear,
} from './baseBuffs';
import { applyBaseOwnerChange } from './baseCapture';
import { applyEnemyBattleFund } from './battleFund';
import { recordCapitalDefenceBattle } from './nationBuffs';
import { DEFAULT_BASE_LIFE_CONFIG } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import {
  applySiegeDamage,
  buildAutoClashSiegeInput,
  getBaseSiege,
  getBaseSiegeDamageTakenPct,
  sanitizeBaseSiegeConfig,
} from './baseSiege';
import { getBaseTypeRow } from './baseTypes';
import { getSectorFaction, neighbours } from './frontline';
import { allocateSparesAcrossGroups } from './gearRecovery';
import type { RaidStrikeResult } from './mapWorld';
import { sanitizeNationConfig } from './nationConfig';
import { getPolicyEffectSum } from './nationPolicies';
import { triggerCounterAttackReaction } from './worldOps';

export interface FrontierPair {
  alliedId: string;
  hostileId: string;
  tension: number;
}

export type ChiVienAutoPowerProvider = (
  pilot: PilotAccount,
  targetSectorId: string,
  cfg: BaseLifeConfig,
  rng: () => number
) => number;

// eslint-disable-next-line no-var
var registeredChiVienAutoPowerProvider:
  | ChiVienAutoPowerProvider
  | null
  | undefined;

/**
 * Optional hook for LIFE-4 chi viện reinforcement power in auto-resolved expired raids.
 */
export function registerChiVienAutoPowerProvider(
  provider: ChiVienAutoPowerProvider | null
): void {
  registeredChiVienAutoPowerProvider = provider;
}

export interface AutoClashFleetEntry {
  fleetId: string;
  fleetName: string;
  faction: FleetFaction;
  kind: 'national' | 'commander';
  sent: number;
  power: number;
}

export interface AutoClashFleetSidePlan {
  entries: AutoClashFleetEntry[];
  totalGearSent: number;
  nationalGearSent: number;
  cmdrGearSent: number;
  totalPower: number;
}

export interface AutoClashFleetEventRecord {
  kind: 'raid' | 'skirmish';
  sectorId: string;
  otherId?: string;
  allyWon: boolean;
  cmdrGearSent: number;
  totalGearSent: number;
  paidCr?: number;
  paidWp?: number;
  paidExp?: number;
}

export interface AutoClashCommanderRewardInput {
  allyPlan: AutoClashFleetSidePlan;
  totalGearSent: number;
  sectorId: string;
  day: number;
  won: boolean;
  enemyCount: number;
  enemyLevel: number;
  enemyDestroyed: number;
  battleType?: FleetBattleType;
  skipFleetLog?: boolean;
}

export interface AutoClashCommanderRewardResult {
  pilot: PilotAccount;
  paidCr: number;
  paidWp: number;
  paidExp: number;
}

export interface FleetSupportClashProvider {
  planSide: (
    pilot: PilotAccount,
    faction: FleetFaction,
    sectorId: string,
    column: 'defend' | 'assault',
    adminConfig?: Partial<AdminConfig> | null
  ) => AutoClashFleetSidePlan;
  applyLosses: (
    pilot: PilotAccount,
    plan: AutoClashFleetSidePlan,
    sideWon: boolean,
    fightKind: 'raid' | 'skirmish',
    sectorId: string,
    currentDay: number,
    adminConfig?: Partial<AdminConfig> | null
  ) => { pilot: PilotAccount; damagedByFleetId: Record<string, number> };
  payCommanderReward?: (
    pilot: PilotAccount,
    input: AutoClashCommanderRewardInput,
    adminConfig?: Partial<AdminConfig> | null
  ) => AutoClashCommanderRewardResult;
  onRaidResolved?: (
    pilot: PilotAccount,
    sectorId: string,
    raidDeadlineDay: number,
    currentDay: number
  ) => PilotAccount;
  checkHelpRequests?: (
    pilot: PilotAccount,
    currentDay: number,
    adminConfig?: Partial<AdminConfig> | null
  ) => PilotAccount;
}

const EMPTY_CLASH_FLEET_PLAN: AutoClashFleetSidePlan = {
  entries: [],
  totalGearSent: 0,
  nationalGearSent: 0,
  cmdrGearSent: 0,
  totalPower: 0,
};

// Hoisted without initializer so cyclic ESM registration from fleetSupport.ts
// neither hits TDZ nor gets overwritten when baseClashes.ts body evaluates.
// eslint-disable-next-line no-var
var registeredFleetSupportProvider:
  | FleetSupportClashProvider
  | null
  | undefined;

/**
 * CMDR-1d ITEM 1 hook: registers posted fleet power, siege count and repair/rest
 * loss handlers without introducing a circular import from baseClashes -> fleets.
 */
export function registerFleetSupportProvider(
  provider: FleetSupportClashProvider | null
): void {
  registeredFleetSupportProvider = provider;
}

export function computeBaseSiegePctForHistory(
  baseState: BaseRuntimeState,
  baseType: BaseType,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  variantId?: string | null
): { hpPct: number; shieldPct: number } {
  const siege = getBaseSiege(
    baseState,
    baseType,
    baseSiegeCfg,
    baseLifeCfg,
    baseTypesCfg,
    variantId
  );
  const hpPct =
    siege.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((siege.hp / siege.maxHp) * 100)))
      : 0;
  const shieldPct =
    siege.maxShield > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((siege.shield / siege.maxShield) * 100))
        )
      : 0;
  return { hpPct, shieldPct };
}

export interface ClashResolutionResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  raidNotices: RaidStrikeResult[];
  clashesRolled: number;
  raidsTriggered: number;
  skirmishesResolved: number;
  raidsExpired: number;
  fleetEvents?: AutoClashFleetEventRecord[];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.level <= 0) continue;
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

export function getBandMinScore(
  key: BaseLifeSecurityBandKey,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const bands =
    cfg.security.bands.length > 0
      ? cfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  const match = bands.find((b) => b.key === key);
  if (match) return clamp(match.min, 0, 100);
  const fallback = DEFAULT_BASE_LIFE_CONFIG.security.bands.find(
    (b) => b.key === key
  );
  return fallback ? fallback.min : 40;
}

function getClashExtraEffects(
  state: BaseRuntimeState | undefined,
  baseType: BaseType | undefined,
  cfg: BaseLifeConfig
): {
  pairTensionPct: number;
  raidChancePct: number;
  raidWarnDaysPlus: number;
} {
  const life = state?.life;
  if (!life?.effectRows || life.effectRows.length === 0) {
    return { pairTensionPct: 0, raidChancePct: 0, raidWarnDaysPlus: 0 };
  }
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg
  );
  return {
    pairTensionPct: mods.extra.pairTensionPct ?? 0,
    raidChancePct: mods.extra.raidChancePct ?? 0,
    raidWarnDaysPlus:
      (mods.extra.raidWarnDaysPlus ?? 0) + (mods.extra.raidWarnDays ?? 0),
  };
}

export function getFrontierPairs(
  pilot: Pick<PilotAccount, 'baseStates'>,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): FrontierPair[] {
  const lanes = getMapLanes();
  const seen = new Set<string>();
  const out: FrontierPair[] = [];

  for (const lane of lanes) {
    const fFrom = getSectorFaction(pilot, lane.from);
    const fTo = getSectorFaction(pilot, lane.to);
    let alliedId: string | null = null;
    let hostileId: string | null = null;
    if (fFrom === 'allied' && fTo === 'hostile') {
      alliedId = lane.from;
      hostileId = lane.to;
    } else if (fTo === 'allied' && fFrom === 'hostile') {
      alliedId = lane.to;
      hostileId = lane.from;
    } else {
      continue;
    }

    const pairKey = `${alliedId}::${hostileId}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);

    const alliedState = pilot.baseStates?.[alliedId];
    const hostileState = pilot.baseStates?.[hostileId];
    const alliedScore = alliedState?.life?.score ?? 40;
    const hostileScore = hostileState?.life?.score ?? 40;
    const rawTension = (alliedScore + hostileScore) / 2;
    const alliedNode = getMapNodeById(alliedId);
    const hostileNode = getMapNodeById(hostileId);
    const pairTensionPct =
      getClashExtraEffects(alliedState, alliedNode?.baseType, cfg)
        .pairTensionPct +
      getClashExtraEffects(hostileState, hostileNode?.baseType, cfg)
        .pairTensionPct;
    const tension = round2(
      pairTensionPct !== 0
        ? clamp(rawTension * Math.max(0, 1 + pairTensionPct / 100), 0, 100)
        : rawTension
    );
    out.push({ alliedId, hostileId, tension });
  }

  return out;
}

export function computeClashChancePct(
  tension: number,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  raidChancePct = 0
): number {
  const minScore = getBandMinScore(cfg.clashes.minBandKey, cfg);
  let baseChance = 0;
  if (tension >= minScore) {
    const span = 100 - minScore;
    baseChance =
      span <= 0
        ? clamp(cfg.clashes.clashChanceAtMaxPct, 0, 100)
        : clamp(
            (cfg.clashes.clashChanceAtMaxPct * (tension - minScore)) / span,
            0,
            100
          );
  }
  if (raidChancePct !== 0 && Number.isFinite(raidChancePct)) {
    return clamp(baseChance + raidChancePct, 0, 100);
  }
  return baseChance;
}

export function computeRaidCap(
  pairCount: number,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const raw = Math.ceil((Math.max(0, pairCount) * cfg.clashes.raidRatioPct) / 100);
  const minCap = Math.max(0, Math.floor(cfg.clashes.raidMin));
  const maxCap = Math.max(minCap, Math.floor(cfg.clashes.raidMax));
  return clamp(raw, minCap, maxCap);
}

export function computeSideAutoPower(
  baseType: BaseType,
  life: BaseLifeState | undefined,
  side: 'allied' | 'hostile',
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  currentDay?: number,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  baseTypeVariant?: string
): number {
  if (!life) return 5;
  const mods = getBaseModifiers(
    {
      baseType,
      ...(baseTypeVariant ? { baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg,
    baseTypesCfg
  );
  const day =
    typeof currentDay === 'number' && Number.isFinite(currentDay)
      ? Math.max(0, Math.floor(currentDay))
      : Math.max(0, Math.floor(life.lastUpdateDay ?? 0));
  const spareGarrison = allocateSparesAcrossGroups(
    { baseType, ...(baseTypeVariant ? { baseTypeVariant } : {}) },
    life,
    day,
    { baseLifeCfg: cfg, baseTypesCfg }
  ).spareFlyingByGroup.garrison;
  const pct = side === 'allied' ? mods.defPct : mods.enemyShipPct;
  const power = (life.garrison.ready + spareGarrison) * 10 * (1 + pct / 100) + 5;
  return Math.max(1, round2(power));
}

function applyJumpInPlace(
  baseStates: Record<string, BaseRuntimeState>,
  sectorId: string,
  jumpKey: keyof BaseLifeConfig['security']['jumps'],
  cfg: BaseLifeConfig
): void {
  if (!cfg.switches.life || !cfg.switches.security) return;
  const bs = baseStates[sectorId];
  const prevLife = bs?.life;
  if (!bs || !prevLife) return;
  const node = getMapNodeById(sectorId);
  if (bs.faction === 'neutral' || node?.baseType === 'capital') return;

  if (cfg.security?.v2Enabled !== false) {
    if (jumpKey === 'supplyDelivered') return;
    const prevSm = prevLife.secMonth ?? {
      patrolSorties: 0,
      pirateSorties: 0,
      wins: 0,
      raided: 0,
      lost: 0,
      pirateUnanswered: 0,
    };
    const nextSm = { ...prevSm };
    if (jumpKey === 'patrolWin') {
      nextSm.patrolSorties += 1;
      nextSm.wins += 1;
    } else if (jumpKey === 'wonDefend' || jumpKey === 'skirmishWon') {
      nextSm.wins += 1;
    } else if (jumpKey === 'lostBattle' || jumpKey === 'skirmishLost') {
      nextSm.lost += 1;
    } else if (jumpKey === 'unansweredRaid') {
      nextSm.raided += 1;
    }
    baseStates[sectorId] = {
      ...bs,
      life: {
        ...prevLife,
        secMonth: nextSm,
      },
    };
    return;
  }

  const jump = cfg.security.jumps[jumpKey] ?? 0;
  if (jump === 0) return;

  const prevOwnerThreat =
    bs.faction === 'hostile'
      ? clamp(100 - prevLife.score, 0, 100)
      : clamp(prevLife.score, 0, 100);
  const nextOwnerThreat = clamp(prevOwnerThreat + jump, 0, 100);
  const nextScore = round2(
    clamp(
      bs.faction === 'hostile' ? 100 - nextOwnerThreat : nextOwnerThreat,
      0,
      100
    )
  );
  if (nextScore === prevLife.score) return;
  baseStates[sectorId] = {
    ...bs,
    life: {
      ...prevLife,
      score: nextScore,
    },
  };
}

function shuffleInPlace<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Pure daily frontier clash & raid engine (LIFE-3):
 * 1. Auto-resolves expired raids (allied base with `raidDeadlineDay <= day` and `underAttack`).
 * 2. Shuffles frontier allied-hostile pairs, rolls clash probability, stops at `skirmishesPerUpdate`.
 * 3. Promotes eligible high-tension clashes to timed RAIDs up to `raidCap` (max 1 incoming toast);
 *    resolves all other clashes as instant auto SKIRMISHes (no combat engine calls).
 */
export function resolveClashesForDay(
  pilot: PilotAccount,
  cfg: BaseLifeConfig,
  day: number,
  rng: () => number = Math.random,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  chiVienPowerFn?: ChiVienAutoPowerProvider | null,
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  nationCfg?: Partial<NationConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  adminConfig?: Partial<AdminConfig> | null
): ClashResolutionResult {
  if (!cfg.switches.life || !cfg.switches.clashes) {
    return {
      pilot,
      news: [],
      raidNotices: [],
      clashesRolled: 0,
      raidsTriggered: 0,
      skirmishesResolved: 0,
      raidsExpired: 0,
    };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const siegeCfg = sanitizeBaseSiegeConfig(baseSiegeCfg);
  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  let workingPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
  };
  const emittedNews: WorldNewsEntry[] = [];
  const raidNotices: RaidStrikeResult[] = [];
  const fleetEvents: AutoClashFleetEventRecord[] = [];
  let changed = false;
  let clashesRolled = 0;
  let raidsTriggered = 0;
  let skirmishesResolved = 0;
  let raidsExpired = 0;

  const activeChiVienFn =
    chiVienPowerFn !== undefined
      ? chiVienPowerFn
      : registeredChiVienAutoPowerProvider;

  const resolvedBaseBuffsCfg = baseBuffsCfg as BaseBuffsConfig | null | undefined;
  const applyBuffOp = (fn: (p: PilotAccount) => PilotAccount) => {
    const res = fn({ ...workingPilot, baseStates: nextBaseStates });
    if (res.baseStates !== nextBaseStates) {
      for (const [k, v] of Object.entries(res.baseStates)) {
        nextBaseStates[k] = v;
      }
    }
    workingPilot = { ...res, baseStates: nextBaseStates };
  };

  // Phase A (ITEM 3): Auto-resolve expired raids where raidDeadlineDay <= day
  for (const node of getMapNodes()) {
    const cur = nextBaseStates[node.id];
    if (
      !cur ||
      cur.faction !== 'allied' ||
      !cur.underAttack ||
      cur.raidDeadlineDay === undefined ||
      cur.raidDeadlineDay > safeDay
    ) {
      continue;
    }

    const attackerId =
      cur.attackFromSectorId && nextBaseStates[cur.attackFromSectorId]
        ? cur.attackFromSectorId
        : neighbours(node.id).find(
            (nid) => nextBaseStates[nid]?.faction === 'hostile'
          ) ?? null;
    const attackerNode = attackerId ? getMapNodeById(attackerId) : undefined;
    const attackerState = attackerId ? nextBaseStates[attackerId] : undefined;

    const baseAllyPower = computeSideAutoPower(
      node.baseType,
      cur.life,
      'allied',
      cfg,
      safeDay,
      baseTypesCfg,
      node.baseTypeVariant
    );
    const chiVienBonus =
      activeChiVienFn && cfg.switches.chiVien
        ? Math.max(
            0,
            activeChiVienFn(
              { ...pilot, baseStates: nextBaseStates },
              node.id,
              cfg,
              rng
            )
          )
        : 0;
    const tvAlliedStacks = getTangVienStacks(
      workingPilot,
      node.id,
      'allied',
      resolvedBaseBuffsCfg
    );
    const tvAlliedExtra =
      tvAlliedStacks > 0
        ? rollTangVienExtraGear(tvAlliedStacks, resolvedBaseBuffsCfg, rng)
        : 0;
    const tvHostileStacks = getTangVienStacks(
      workingPilot,
      node.id,
      'hostile',
      resolvedBaseBuffsCfg
    );
    const tvHostileExtra =
      tvHostileStacks > 0
        ? rollTangVienExtraGear(tvHostileStacks, resolvedBaseBuffsCfg, rng)
        : 0;
    const allyFleetPlan = registeredFleetSupportProvider
      ? registeredFleetSupportProvider.planSide(
          workingPilot,
          'ally',
          node.id,
          'defend',
          adminConfig
        )
      : EMPTY_CLASH_FLEET_PLAN;
    const enemyFleetPlan =
      registeredFleetSupportProvider && attackerId
        ? registeredFleetSupportProvider.planSide(
            workingPilot,
            'enemy',
            attackerId,
            'assault',
            adminConfig
          )
        : EMPTY_CLASH_FLEET_PLAN;

    const powerAlly =
      baseAllyPower +
      chiVienBonus +
      tvAlliedExtra * 10 +
      allyFleetPlan.totalPower;
    const baseEnemyPower =
      attackerNode && attackerState?.life
        ? computeSideAutoPower(
            attackerNode.baseType,
            attackerState.life,
            'hostile',
            cfg,
            safeDay,
            baseTypesCfg,
            attackerNode.baseTypeVariant
          )
        : 25;
    const powerEnemy =
      baseEnemyPower + tvHostileExtra * 10 + enemyFleetPlan.totalPower;

    const pAllyWin = powerAlly / (powerAlly + powerEnemy);
    const allyWon = rng() < pAllyWin;

    const baseAllyGearSent =
      Math.max(0, Math.floor(cur.life?.garrison.ready ?? node.squadSize ?? 0)) +
      tvAlliedExtra;
    const raidAllyTotalGearSent =
      baseAllyGearSent + allyFleetPlan.totalGearSent;
    const raidCmdrAttribution =
      allyFleetPlan.cmdrGearSent > 0
        ? {
            cmdrGearSent: allyFleetPlan.cmdrGearSent,
            totalGearSent: raidAllyTotalGearSent,
          }
        : null;
    const raidEnemyTotalCount =
      Math.max(
        1,
        attackerState?.life?.garrison.ready ??
          attackerNode?.squadSize ??
          getBaseTypeRow(
            attackerNode?.baseType ?? node.baseType,
            undefined,
            attackerNode?.baseTypeVariant ?? node.baseTypeVariant
          ).defenseSquad
      ) +
      tvHostileExtra +
      enemyFleetPlan.totalGearSent;
    const raidEnemyGearLevel = Math.max(
      1,
      pilot.gears?.[pilot.activeGearId]?.level ?? attackerNode?.baseLevel ?? 1
    );
    let raidNewsIdx = -1;

    const {
      raidDeadlineDay: _expiredDeadline,
      raidFromWorldOp: _expiredWorldOp,
      raidForceCount: expiredRaidForceCount,
      ...restBase
    } = cur;
    const updatedBase: BaseRuntimeState = {
      ...restBase,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };

    if (allyWon) {
      nextBaseStates[node.id] = updatedBase;
      applyJumpInPlace(nextBaseStates, node.id, 'wonDefend', cfg);
      if (chiVienBonus > 0) {
        applyBuffOp((p) =>
          addBaseBuffEvent(p, node.id, { type: 'chi_vien', count: 1 }, safeDay, resolvedBaseBuffsCfg)
        );
      }
      applyBuffOp((p) =>
        addBaseBuffEvent(
          p,
          node.id,
          { type: 'battle', source: 'raid', holderOutcome: 'win', battleKind: 'defend' },
          safeDay,
          resolvedBaseBuffsCfg,
          nationCfg,
          nationBuffsCfg
        )
      );
      const guardWinRes = recordCapitalDefenceBattle(
        { ...workingPilot, baseStates: nextBaseStates },
        node.id,
        'allied',
        true,
        safeDay,
        nationBuffsCfg,
        { skipWorldNewsAppend: true }
      );
      if (guardWinRes.pilot.nationBuffs) {
        workingPilot = { ...workingPilot, nationBuffs: guardWinRes.pilot.nationBuffs };
      }
      if (guardWinRes.news.length > 0) emittedNews.push(...guardWinRes.news);
      raidNewsIdx = emittedNews.length;
      emittedNews.push({
        day: safeDay,
        kind: 'raid',
        sectorId: node.id,
        ...(attackerId ? { otherId: attackerId } : {}),
        params: {
          outcome: 'auto_win',
          ...(raidCmdrAttribution ?? {}),
        },
      });
      if (attackerId) {
        const counterRes = triggerCounterAttackReaction(
          { ...workingPilot, baseStates: nextBaseStates },
          'allied',
          node.id,
          attackerId,
          safeDay,
          adminConfig,
          rng
        );
        if (counterRes.ok) {
          workingPilot = counterRes.pilot;
          Object.assign(nextBaseStates, counterRes.pilot.baseStates);
          if (counterRes.news.length > 0) emittedNews.push(...counterRes.news);
        }
      }
    } else {
      const beforeRaid = getBaseSiege(
        updatedBase,
        node.baseType,
        siegeCfg,
        cfg,
        undefined,
        node.baseTypeVariant
      );
      const raidAttackerCount =
        Math.max(
          1,
          expiredRaidForceCount ?? 0,
          attackerState?.life?.garrison.ready ??
            attackerNode?.squadSize ??
            getBaseTypeRow(
              attackerNode?.baseType ?? node.baseType,
              undefined,
              attackerNode?.baseTypeVariant ?? node.baseTypeVariant
            ).defenseSquad
        ) + enemyFleetPlan.totalGearSent;
      const raidDefenderCount =
        Math.max(
          0,
          updatedBase.life?.garrison.ready ??
            node.squadSize ??
            getBaseTypeRow(
              node.baseType,
              undefined,
              node.baseTypeVariant
            ).defenseSquad
        ) + allyFleetPlan.totalGearSent;
      const raidAttackerLv = Math.max(
        1,
        pilot.gears?.[pilot.activeGearId]?.level ?? attackerNode?.baseLevel ?? 1
      );
      const raidDmg = applySiegeDamage(
        buildAutoClashSiegeInput({
          attackerCount: raidAttackerCount,
          defenderCount: raidDefenderCount,
          attackerGearLevel: raidAttackerLv,
          siege: beforeRaid,
          siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
            updatedBase,
            node.baseType,
            cfg,
            undefined,
            node.baseTypeVariant
          ),
          siegeDealtPct: getPolicyEffectSum(
            pilot,
            'hostile',
            'siegeDealtPct',
            nationCfg
          ),
          scalePct: 100,
        }),
        siegeCfg
      );
      const isAlliedCapital = node.baseType === 'capital';

      let flipped = false;
      let shieldAfter = raidDmg.shield;
      let hpAfter = raidDmg.hp;

      if (isAlliedCapital) {
        updatedBase.status = 'damaged';
        updatedBase.repairMonthsRemaining = 0;
        updatedBase.siegeShield = raidDmg.shield;
        updatedBase.siegeHp = raidDmg.broken ? 1 : Math.max(1, raidDmg.hp);
        updatedBase.siegeMaxSnapshot = {
          hp: beforeRaid.maxHp,
          shield: beforeRaid.maxShield,
        };
        updatedBase.lastAttackedMonth = curMonth;
        hpAfter = updatedBase.siegeHp;
      } else if (raidDmg.broken) {
        flipped = true;
        shieldAfter = 0;
        hpAfter = 0;
      } else {
        updatedBase.status = 'damaged';
        updatedBase.repairMonthsRemaining = 0;
        updatedBase.siegeShield = raidDmg.shield;
        updatedBase.siegeHp = raidDmg.hp;
        updatedBase.siegeMaxSnapshot = {
          hp: beforeRaid.maxHp,
          shield: beforeRaid.maxShield,
        };
        updatedBase.lastAttackedMonth = curMonth;
      }

      if (!flipped && updatedBase.life) {
        const nextPop = Math.max(
          0,
          Math.round(
            updatedBase.life.pop * (1 - cfg.population.raidLossPct / 100)
          )
        );
        const nextGarrisonReady = Math.max(
          0,
          updatedBase.life.garrison.ready - 1
        );
        updatedBase.life = {
          ...updatedBase.life,
          pop: nextPop,
          popCarry: 0,
          garrison: {
            ...updatedBase.life.garrison,
            ready: nextGarrisonReady,
          },
        };
      }

      nextBaseStates[node.id] = updatedBase;
      if (flipped) {
        workingPilot = { ...workingPilot, baseStates: nextBaseStates };
        const capRes = applyBaseOwnerChange(
          workingPilot,
          node.id,
          'hostile',
          safeDay,
          'npc_raid',
          {
            baseCaptureCfg,
            baseSiegeCfg: siegeCfg,
            baseLifeCfg: cfg,
            baseTypesCfg,
            baseBuffsCfg: resolvedBaseBuffsCfg,
            nationCfg,
            nationBuffsCfg,
            month: curMonth,
            skipWorldNewsAppend: true,
          }
        );
        workingPilot = capRes.pilot;
        for (const [k, v] of Object.entries(capRes.pilot.baseStates)) {
          nextBaseStates[k] = v;
        }
        if (capRes.news.length > 0) {
          emittedNews.push(...capRes.news);
        }
      } else {
        applyJumpInPlace(nextBaseStates, node.id, 'unansweredRaid', cfg);
        const guardLossRes = recordCapitalDefenceBattle(
          { ...workingPilot, baseStates: nextBaseStates },
          node.id,
          'allied',
          false,
          safeDay,
          nationBuffsCfg,
          { skipWorldNewsAppend: true }
        );
        if (guardLossRes.pilot.nationBuffs) {
          workingPilot = { ...workingPilot, nationBuffs: guardLossRes.pilot.nationBuffs };
        }
        if (guardLossRes.news.length > 0) emittedNews.push(...guardLossRes.news);
        if (chiVienBonus > 0) {
          applyBuffOp((p) =>
            addBaseBuffEvent(p, node.id, { type: 'chi_vien', count: 1 }, safeDay, resolvedBaseBuffsCfg, nationCfg, nationBuffsCfg)
          );
        }
        applyBuffOp((p) =>
          addBaseBuffEvent(
            p,
            node.id,
            { type: 'battle', source: 'raid', holderOutcome: 'lose', battleKind: 'defend' },
            safeDay,
            resolvedBaseBuffsCfg,
            nationCfg,
            nationBuffsCfg
          )
        );
        if (hpAfter < beforeRaid.hp && beforeRaid.maxHp > 0) {
          applyBuffOp((p) =>
            addBaseBuffEvent(
              p,
              node.id,
              {
                type: 'siege',
                hpBefore: beforeRaid.hp,
                hpAfter,
                maxHp: beforeRaid.maxHp,
                fromNpcClash: true,
              },
              safeDay,
              resolvedBaseBuffsCfg
            )
          );
        }
      }

      const raidedDefenderCount = Math.max(
        1,
        (nextBaseStates[node.id]?.life?.garrison.ready ?? 0) + 1
      );
      const raidedDefenderLevel = Math.max(1, Math.round(node.baseLevel || 1));
      const foeBattleFundRes = applyEnemyBattleFund(
        { ...workingPilot, baseStates: nextBaseStates },
        {
          sectorId: node.id,
          kind: 'defend',
          valueCr: Math.max(0, node.monthlyCredits),
          valueWp: Math.max(0, node.monthlyWarPoints),
          won: true,
          retreated: false,
          enemyLevels: Array.from(
            { length: raidedDefenderCount },
            () => raidedDefenderLevel
          ),
        },
        { nation: sanitizeNationConfig(nationCfg), baseLife: cfg },
        () => 0.5
      );
      if (foeBattleFundRes.summary) {
        Object.assign(nextBaseStates, foeBattleFundRes.pilot.baseStates);
        if (foeBattleFundRes.pilot.enemyFaction) {
          workingPilot = {
            ...workingPilot,
            enemyFaction: foeBattleFundRes.pilot.enemyFaction,
          };
        }
      }

      const shieldLost = Math.max(0, beforeRaid.shield - shieldAfter);
      const hpLost = Math.max(0, beforeRaid.hp - hpAfter);
      raidNewsIdx = emittedNews.length;
      emittedNews.push({
        day: safeDay,
        kind: 'raid',
        sectorId: node.id,
        ...(attackerId ? { otherId: attackerId } : {}),
        params: {
          outcome: 'auto_lose',
          shieldLost,
          hpLost,
          flipped,
          ...(raidCmdrAttribution ?? {}),
        },
      });
    }

    let raidEnemyFleetRemoved = 0;
    if (registeredFleetSupportProvider) {
      if (allyFleetPlan.totalGearSent > 0) {
        const lossRes = registeredFleetSupportProvider.applyLosses(
          { ...workingPilot, baseStates: nextBaseStates },
          allyFleetPlan,
          allyWon,
          'raid',
          node.id,
          safeDay,
          adminConfig
        );
        workingPilot = { ...lossRes.pilot, baseStates: nextBaseStates };
      }
      if (enemyFleetPlan.totalGearSent > 0 && attackerId) {
        const lossRes = registeredFleetSupportProvider.applyLosses(
          { ...workingPilot, baseStates: nextBaseStates },
          enemyFleetPlan,
          !allyWon,
          'raid',
          attackerId,
          safeDay,
          adminConfig
        );
        workingPilot = { ...lossRes.pilot, baseStates: nextBaseStates };
        for (const removed of Object.values(lossRes.damagedByFleetId)) {
          raidEnemyFleetRemoved += Math.max(0, Math.floor(removed));
        }
      }
    }

    let raidPaid: { paidCr: number; paidWp: number; paidExp: number } | null = null;
    if (raidCmdrAttribution && registeredFleetSupportProvider?.payCommanderReward) {
      // Expired raid removes 0 hostile garrison GEAR on ally loss; only damaged hostile fleet GEAR count.
      const raidEnemyRemoved = allyWon ? raidEnemyTotalCount : raidEnemyFleetRemoved;
      const payRes = registeredFleetSupportProvider.payCommanderReward(
        { ...workingPilot, baseStates: nextBaseStates },
        {
          allyPlan: allyFleetPlan,
          totalGearSent: raidCmdrAttribution.totalGearSent,
          sectorId: node.id,
          day: safeDay,
          won: allyWon,
          enemyCount: raidEnemyTotalCount,
          enemyLevel: raidEnemyGearLevel,
          enemyDestroyed: raidEnemyRemoved,
          battleType: 'defend',
        },
        adminConfig
      );
      workingPilot = { ...payRes.pilot, baseStates: nextBaseStates };
      raidPaid = {
        paidCr: payRes.paidCr,
        paidWp: payRes.paidWp,
        paidExp: payRes.paidExp,
      };
      if (raidNewsIdx >= 0 && emittedNews[raidNewsIdx]) {
        emittedNews[raidNewsIdx] = {
          ...emittedNews[raidNewsIdx],
          params: {
            ...(emittedNews[raidNewsIdx].params ?? {}),
            ...raidPaid,
          },
        };
      }
    }

    if (registeredFleetSupportProvider?.onRaidResolved) {
      workingPilot = registeredFleetSupportProvider.onRaidResolved(
        { ...workingPilot, baseStates: nextBaseStates },
        node.id,
        cur.raidDeadlineDay,
        safeDay
      );
    }

    if (raidCmdrAttribution) {
      fleetEvents.push({
        kind: 'raid',
        sectorId: node.id,
        ...(attackerId ? { otherId: attackerId } : {}),
        allyWon,
        cmdrGearSent: raidCmdrAttribution.cmdrGearSent,
        totalGearSent: raidCmdrAttribution.totalGearSent,
        ...(raidPaid ?? {}),
      });
    }

    raidsExpired += 1;
    changed = true;
  }

  // Phase B (ITEM 1 & ITEM 2): Roll frontier pair clashes up to skirmishesPerUpdate
  const pairs = getFrontierPairs({ baseStates: nextBaseStates }, cfg);
  const maxClashes = Math.max(0, Math.floor(cfg.clashes.skirmishesPerUpdate));

  if (pairs.length > 0 && maxClashes > 0) {
    const shuffled = [...pairs];
    shuffleInPlace(shuffled, rng);

    const raidCap = computeRaidCap(pairs.length, cfg);
    const raidMinScore = getBandMinScore(cfg.clashes.raidBandKey, cfg);
    let activeRaids = Object.values(nextBaseStates).filter(
      (b) => b.faction === 'allied' && b.underAttack && !b.raidFromWorldOp
    ).length;
    let incomingToastEmitted = false;

    for (const pair of shuffled) {
      if (clashesRolled >= maxClashes) break;

      const alliedState = nextBaseStates[pair.alliedId];
      const hostileState = nextBaseStates[pair.hostileId];
      if (
        !alliedState ||
        !hostileState ||
        alliedState.faction !== 'allied' ||
        hostileState.faction !== 'hostile'
      ) {
        continue;
      }

      const alliedNodeForPair = getMapNodeById(pair.alliedId);
      const hostileNodeForPair = getMapNodeById(pair.hostileId);
      const alliedExtra = getClashExtraEffects(
        alliedState,
        alliedNodeForPair?.baseType,
        cfg
      );
      const hostileExtra = getClashExtraEffects(
        hostileState,
        hostileNodeForPair?.baseType,
        cfg
      );
      const rawTension =
        ((alliedState.life?.score ?? 40) + (hostileState.life?.score ?? 40)) / 2;
      const pairTensionPct =
        alliedExtra.pairTensionPct + hostileExtra.pairTensionPct;
      const currentTension = round2(
        pairTensionPct !== 0
          ? clamp(rawTension * Math.max(0, 1 + pairTensionPct / 100), 0, 100)
          : rawTension
      );
      const raidChancePct =
        alliedExtra.raidChancePct + hostileExtra.raidChancePct;
      let chancePct = computeClashChancePct(currentTension, cfg, raidChancePct);
      const alliedOps = pilot.storyteller?.byFaction?.allied?.ops;
      if (chancePct > 0 && Array.isArray(alliedOps) && alliedOps.length > 0) {
        let clashMult = 1;
        for (const op of alliedOps) {
          if (
            op.status === 'active' &&
            op.kind === 'tong_tan_cong' &&
            Array.isArray(op.areaIds) &&
            op.areaIds.includes(pair.hostileId)
          ) {
            const pct = op.params?.clashMultPct ?? 200;
            clashMult = Math.max(clashMult, Math.max(1, pct / 100));
          }
        }
        if (clashMult > 1) {
          chancePct = clamp(chancePct * clashMult, 0, 100);
        }
      }
      if (chancePct <= 0) continue;
      if (rng() * 100 >= chancePct) continue;

      clashesRolled += 1;
      changed = true;

      // Check RAID promotion criteria
      if (
        currentTension >= raidMinScore &&
        activeRaids < raidCap &&
        !alliedState.underAttack
      ) {
        const baseMusterDays = Math.max(0, Math.floor(cfg.clashes.musterDays));
        const musterDays = Math.max(
          0,
          Math.round(baseMusterDays + alliedExtra.raidWarnDaysPlus)
        );
        const deadlineDay = safeDay + musterDays;
        nextBaseStates[pair.alliedId] = {
          ...alliedState,
          underAttack: true,
          attackCountdownMonths: 0,
          attackFromSectorId: pair.hostileId,
          raidDeadlineDay: deadlineDay,
        };
        activeRaids += 1;
        raidsTriggered += 1;

        emittedNews.push({
          day: safeDay,
          kind: 'raid',
          sectorId: pair.alliedId,
          otherId: pair.hostileId,
          params: {
            outcome: 'started',
            musterDays,
            deadlineDay,
          },
        });

        if (!incomingToastEmitted) {
          const alliedNode = getMapNodeById(pair.alliedId);
          const siege = getBaseSiege(
            alliedState,
            alliedNode?.baseType ?? 'outpost',
            siegeCfg,
            undefined,
            undefined,
            alliedNode?.baseTypeVariant
          );
          raidNotices.push({
            sectorId: pair.alliedId,
            shieldBefore: siege.shield,
            shieldAfter: siege.shield,
            hpBefore: siege.hp,
            hpAfter: siege.hp,
            maxShield: siege.maxShield,
            maxHp: siege.maxHp,
            flipped: false,
            musterDaysLeft: musterDays,
          });
          incomingToastEmitted = true;
        }
        continue;
      }

      // Otherwise resolve SKIRMISH immediately (no combat engine)
      const alliedNode = getMapNodeById(pair.alliedId);
      const hostileNode = getMapNodeById(pair.hostileId);
      const basePowerAlly = computeSideAutoPower(
        alliedNode?.baseType ?? 'outpost',
        alliedState.life,
        'allied',
        cfg,
        safeDay,
        baseTypesCfg,
        alliedNode?.baseTypeVariant
      );
      const basePowerEnemy = computeSideAutoPower(
        hostileNode?.baseType ?? 'outpost',
        hostileState.life,
        'hostile',
        cfg,
        safeDay,
        baseTypesCfg,
        hostileNode?.baseTypeVariant
      );
      const tvAllyOnHostileStacks = getTangVienStacks(
        workingPilot,
        pair.hostileId,
        'allied',
        resolvedBaseBuffsCfg
      );
      const tvAllyExtra =
        tvAllyOnHostileStacks > 0
          ? rollTangVienExtraGear(
              tvAllyOnHostileStacks,
              resolvedBaseBuffsCfg,
              rng
            )
          : 0;
      const tvHostileOnAlliedStacks = getTangVienStacks(
        workingPilot,
        pair.alliedId,
        'hostile',
        resolvedBaseBuffsCfg
      );
      const tvHostileExtra =
        tvHostileOnAlliedStacks > 0
          ? rollTangVienExtraGear(
              tvHostileOnAlliedStacks,
              resolvedBaseBuffsCfg,
              rng
            )
          : 0;
      const allyFleetPlan = registeredFleetSupportProvider
        ? registeredFleetSupportProvider.planSide(
            workingPilot,
            'ally',
            pair.alliedId,
            'defend',
            adminConfig
          )
        : EMPTY_CLASH_FLEET_PLAN;
      const enemyFleetPlan = registeredFleetSupportProvider
        ? registeredFleetSupportProvider.planSide(
            workingPilot,
            'enemy',
            pair.hostileId,
            'defend',
            adminConfig
          )
        : EMPTY_CLASH_FLEET_PLAN;

      const powerAlly =
        basePowerAlly + tvAllyExtra * 10 + allyFleetPlan.totalPower;
      const powerEnemy =
        basePowerEnemy + tvHostileExtra * 10 + enemyFleetPlan.totalPower;
      const pAllyWin = powerAlly / (powerAlly + powerEnemy);
      const allyWon = rng() < pAllyWin;

      const baseAlliedSkirmishGear =
        Math.max(
          0,
          Math.floor(alliedState.life?.garrison.ready ?? alliedNode?.squadSize ?? 0)
        ) + tvAllyExtra;
      const skirmishCmdrAttribution =
        allyFleetPlan.cmdrGearSent > 0
          ? {
              cmdrGearSent: allyFleetPlan.cmdrGearSent,
              totalGearSent:
                baseAlliedSkirmishGear + allyFleetPlan.totalGearSent,
            }
          : null;
      const skirmishEnemyTotalCount =
        Math.max(
          1,
          hostileState.life?.garrison.ready ??
            hostileNode?.squadSize ??
            getBaseTypeRow(
              hostileNode?.baseType ?? 'outpost',
              undefined,
              hostileNode?.baseTypeVariant
            ).defenseSquad
        ) +
        tvHostileExtra +
        enemyFleetPlan.totalGearSent;
      const skirmishEnemyGearLevel = Math.max(
        1,
        pilot.gears?.[pilot.activeGearId]?.level ?? hostileNode?.baseLevel ?? 1
      );

      const winnerId = allyWon ? pair.alliedId : pair.hostileId;
      const loserId = allyWon ? pair.hostileId : pair.alliedId;
      const winnerNode = allyWon ? alliedNode : hostileNode;
      const loserNode = allyWon ? hostileNode : alliedNode;
      const winnerBase = nextBaseStates[winnerId];
      const loserBase = nextBaseStates[loserId];

      const beforeSiege = getBaseSiege(
        loserBase,
        loserNode?.baseType ?? 'outpost',
        siegeCfg,
        cfg,
        undefined,
        loserNode?.baseTypeVariant
      );
      const winnerFleetSent = allyWon
        ? allyFleetPlan.totalGearSent
        : enemyFleetPlan.totalGearSent;
      const loserFleetSent = allyWon
        ? enemyFleetPlan.totalGearSent
        : allyFleetPlan.totalGearSent;
      const skirmishAttackerCount =
        Math.max(
          1,
          winnerBase?.life?.garrison.ready ??
            winnerNode?.squadSize ??
            getBaseTypeRow(
              winnerNode?.baseType ?? 'outpost',
              undefined,
              winnerNode?.baseTypeVariant
            ).defenseSquad
        ) + winnerFleetSent;
      const skirmishDefenderCount =
        Math.max(
          0,
          loserBase?.life?.garrison.ready ??
            loserNode?.squadSize ??
            getBaseTypeRow(
              loserNode?.baseType ?? 'outpost',
              undefined,
              loserNode?.baseTypeVariant
            ).defenseSquad
        ) + loserFleetSent;
      const skirmishAttackerLv = Math.max(
        1,
        pilot.gears?.[pilot.activeGearId]?.level ?? winnerNode?.baseLevel ?? 1
      );
      const dmg = applySiegeDamage(
        buildAutoClashSiegeInput({
          attackerCount: skirmishAttackerCount,
          defenderCount: skirmishDefenderCount,
          attackerGearLevel: skirmishAttackerLv,
          siege: beforeSiege,
          siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
            loserBase,
            loserNode?.baseType ?? 'outpost',
            cfg,
            undefined,
            loserNode?.baseTypeVariant
          ),
          siegeDealtPct: getPolicyEffectSum(
            pilot,
            allyWon ? 'allied' : 'hostile',
            'siegeDealtPct',
            nationCfg
          ),
          scalePct: siegeCfg.skirmishPct,
        }),
        siegeCfg
      );
      const shieldLost = Math.max(0, beforeSiege.shield - dmg.shield);
      const hpLost = Math.max(0, beforeSiege.hp - dmg.hp);

      nextBaseStates[loserId] = {
        ...loserBase,
        ...(shieldLost > 0 || hpLost > 0
          ? {
              siegeShield: dmg.shield,
              siegeHp: Math.max(1, dmg.hp),
              siegeMaxSnapshot: {
                hp: beforeSiege.maxHp,
                shield: beforeSiege.maxShield,
              },
              lastAttackedMonth: curMonth,
            }
          : {}),
        ...(loserBase.life
          ? {
              life: {
                ...loserBase.life,
                garrison: {
                  ...loserBase.life.garrison,
                  ready: Math.max(0, loserBase.life.garrison.ready - 1),
                },
              },
            }
          : {}),
      };

      applyJumpInPlace(nextBaseStates, loserId, 'skirmishLost', cfg);
      applyJumpInPlace(nextBaseStates, winnerId, 'skirmishWon', cfg);
      const winnerFaction: 'allied' | 'hostile' = allyWon ? 'allied' : 'hostile';
      const loserFaction: 'allied' | 'hostile' = allyWon ? 'hostile' : 'allied';
      const skWinGuard = recordCapitalDefenceBattle(
        { ...workingPilot, baseStates: nextBaseStates },
        winnerId,
        winnerFaction,
        true,
        safeDay,
        nationBuffsCfg,
        { skipWorldNewsAppend: true }
      );
      if (skWinGuard.pilot.nationBuffs) {
        workingPilot = { ...workingPilot, nationBuffs: skWinGuard.pilot.nationBuffs };
      }
      if (skWinGuard.news.length > 0) emittedNews.push(...skWinGuard.news);
      const skLoseGuard = recordCapitalDefenceBattle(
        { ...workingPilot, baseStates: nextBaseStates },
        loserId,
        loserFaction,
        false,
        safeDay,
        nationBuffsCfg,
        { skipWorldNewsAppend: true }
      );
      if (skLoseGuard.pilot.nationBuffs) {
        workingPilot = { ...workingPilot, nationBuffs: skLoseGuard.pilot.nationBuffs };
      }
      if (skLoseGuard.news.length > 0) emittedNews.push(...skLoseGuard.news);

      applyBuffOp((p) =>
        addBaseBuffEvent(
          p,
          winnerId,
          { type: 'battle', source: 'npc_clash', holderOutcome: 'win' },
          safeDay,
          resolvedBaseBuffsCfg,
          nationCfg,
          nationBuffsCfg
        )
      );
      applyBuffOp((p) =>
        addBaseBuffEvent(
          p,
          loserId,
          { type: 'battle', source: 'npc_clash', holderOutcome: 'lose' },
          safeDay,
          resolvedBaseBuffsCfg,
          nationCfg,
          nationBuffsCfg
        )
      );
      if (hpLost > 0 && beforeSiege.maxHp > 0) {
        const hpAfterSkirmish = Math.max(1, dmg.hp);
        applyBuffOp((p) =>
          addBaseBuffEvent(
            p,
            loserId,
            {
              type: 'siege',
              hpBefore: beforeSiege.hp,
              hpAfter: hpAfterSkirmish,
              maxHp: beforeSiege.maxHp,
              fromNpcClash: true,
            },
            safeDay,
            resolvedBaseBuffsCfg
          )
        );
      }
      let skirmishEnemyFleetRemoved = 0;
      if (registeredFleetSupportProvider) {
        if (allyFleetPlan.totalGearSent > 0) {
          const lossRes = registeredFleetSupportProvider.applyLosses(
            { ...workingPilot, baseStates: nextBaseStates },
            allyFleetPlan,
            allyWon,
            'skirmish',
            pair.alliedId,
            safeDay,
            adminConfig
          );
          workingPilot = { ...lossRes.pilot, baseStates: nextBaseStates };
        }
        if (enemyFleetPlan.totalGearSent > 0) {
          const lossRes = registeredFleetSupportProvider.applyLosses(
            { ...workingPilot, baseStates: nextBaseStates },
            enemyFleetPlan,
            !allyWon,
            'skirmish',
            pair.hostileId,
            safeDay,
            adminConfig
          );
          workingPilot = { ...lossRes.pilot, baseStates: nextBaseStates };
          for (const removed of Object.values(lossRes.damagedByFleetId)) {
            skirmishEnemyFleetRemoved += Math.max(0, Math.floor(removed));
          }
        }
      }

      let skirmishPaid: { paidCr: number; paidWp: number; paidExp: number } | null =
        null;
      if (
        skirmishCmdrAttribution &&
        registeredFleetSupportProvider?.payCommanderReward
      ) {
        // On a lost skirmish, hostile garrison loses 0 GEAR; only damaged hostile fleet GEAR are removed.
        const skirmishEnemyRemoved = allyWon
          ? skirmishEnemyTotalCount
          : skirmishEnemyFleetRemoved;
        const payRes = registeredFleetSupportProvider.payCommanderReward(
          { ...workingPilot, baseStates: nextBaseStates },
          {
            allyPlan: allyFleetPlan,
            totalGearSent: skirmishCmdrAttribution.totalGearSent,
            sectorId: pair.alliedId,
            day: safeDay,
            won: allyWon,
            enemyCount: skirmishEnemyTotalCount,
            enemyLevel: skirmishEnemyGearLevel,
            enemyDestroyed: skirmishEnemyRemoved,
            battleType: 'defend',
          },
          adminConfig
        );
        workingPilot = { ...payRes.pilot, baseStates: nextBaseStates };
        skirmishPaid = {
          paidCr: payRes.paidCr,
          paidWp: payRes.paidWp,
          paidExp: payRes.paidExp,
        };
      }

      if (skirmishCmdrAttribution) {
        fleetEvents.push({
          kind: 'skirmish',
          sectorId: pair.alliedId,
          otherId: pair.hostileId,
          allyWon,
          cmdrGearSent: skirmishCmdrAttribution.cmdrGearSent,
          totalGearSent: skirmishCmdrAttribution.totalGearSent,
          ...(skirmishPaid ?? {}),
        });
      }

      skirmishesResolved += 1;

      emittedNews.push({
        day: safeDay,
        kind: 'skirmish',
        sectorId: pair.alliedId,
        otherId: pair.hostileId,
        params: {
          winner: allyWon ? 'allied' : 'hostile',
          loserId,
          shieldLost,
          hpLost,
          ...(skirmishCmdrAttribution ?? {}),
          ...(skirmishPaid ?? {}),
        },
      });
    }
  }

  let finalPilot: PilotAccount = changed
    ? {
        ...workingPilot,
        baseStates: nextBaseStates,
      }
    : workingPilot;

  if (registeredFleetSupportProvider?.checkHelpRequests) {
    const afterHelp = registeredFleetSupportProvider.checkHelpRequests(
      finalPilot,
      safeDay,
      adminConfig
    );
    if (afterHelp !== finalPilot) {
      finalPilot = afterHelp;
      changed = true;
    }
  }

  if (!changed) {
    return {
      pilot,
      news: [],
      raidNotices: [],
      clashesRolled: 0,
      raidsTriggered: 0,
      skirmishesResolved: 0,
      raidsExpired: 0,
    };
  }

  const newsCap = Math.max(0, Math.floor(cfg.newsSize));
  const combinedNews =
    emittedNews.length > 0
      ? [...(finalPilot.worldNews ?? []), ...emittedNews]
      : finalPilot.worldNews;
  const nextWorldNews =
    combinedNews !== undefined
      ? newsCap === 0
        ? []
        : combinedNews.length > newsCap
          ? combinedNews.slice(combinedNews.length - newsCap)
          : combinedNews
      : undefined;

  return {
    pilot: {
      ...finalPilot,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
    news: emittedNews,
    raidNotices,
    clashesRolled,
    raidsTriggered,
    skirmishesResolved,
    raidsExpired,
    ...(fleetEvents.length > 0 ? { fleetEvents } : {}),
  };
}
