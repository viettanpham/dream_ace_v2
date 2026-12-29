import {
  createInitialBaseStates,
  getMapNodeById,
  getMapNodes,
  getSectorById,
  MAP_LANES,
  SECTORS_CATALOG,
} from '../data/maps';
import { BATTLE_KIND_RULES } from '../data/battleKinds';
import {
  applySiegeDamage,
  buildAutoClashSiegeInput,
  computeIdleSiegeShieldRegenGain,
  estimateGearMaxHp,
  getBaseSiege,
  getBaseSiegeDamageTakenPct,
  getBaseSiegeShieldRegenPct,
  sanitizeBaseSiegeConfig,
  type SiegeBattleForceInput,
} from './baseSiege';
import { getBaseTypeRow, sanitizeBaseTypesConfig } from './baseTypes';
import {
  addBaseBuffEvent,
  applyMonthlyBaseBuffDecay,
} from './baseBuffs';
import { applyBaseOwnerChange } from './baseCapture';
import {
  applyReductionFloor,
  getSupportRecruitCostPct,
  recordCapitalDefenceBattle,
  tickMonthlyNationBuffs,
} from './nationBuffs';
import { tickCapitalGuardiansForMonth } from './capitalGuardian';
import {
  isContested,
  mergeVisibleUnlockedSectors,
  neighbours,
} from './frontline';
import { sanitizeSectorSupply } from './npcSupply';
import { grantMedalsToMap } from './medals';
import {
  computeMonthlyEconomyRoll,
  medalCountsToPilotMap,
  type MonthlyMedalCounts,
} from './monthlyEconomy';
import {
  applyMonthlyBaseEconomy,
  applyMonthlyEnemyEconomy,
  computeBaseLifeMonthlyCredits,
  computeBaseLifeMonthlyWarPoints,
  computeBaseMonthlyUpkeep,
  type BaseMonthlyHistoryDelta,
} from './baseEconomy';
import { runMonthlyAutoExpansionForBases } from './baseBuildingsEngine';
import { refreshBaseEffects } from './baseEffects';
import {
  appendBaseHistoryMonth,
  applyMonthlyPopReportRollover,
  applyMonthlySecurityRollover,
  initBaseLife,
} from './baseLife';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { runMonthlyManagersTick } from './managers';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger, createInboxItem } from './nationInbox';
import {
  getPolicyEffectSum,
  runMonthlyPoliciesTick,
} from './nationPolicies';
import {
  releaseEnemyManagersOnCapture,
  runMonthlyEnemyFactionTick,
  syncEnemyManagers,
} from './enemyFaction';
import { computeMonthlyTradeRoutes } from './tradeRoutes';
import { applyMonthlyNanoMaterial } from './nanoMaterial';
import { applyMonthlyBaseProduction } from './baseProduction';
import {
  applyMonthlyBaseJobsTick,
  applyMonthlyNationInterest,
} from './baseJobs';
import { applyYearlySettlementPass, getLoyaltyPct } from './residentMood';
import { runMonthlyRefugeePolicyTick } from './residentMigration';
import { applyMonthlySocialFundTick } from './refugeeCamp';
import { runMinistryAutoRelocation } from './relocation';
import type {
  BaseBuffsConfig,
  BaseCaptureConfig,
  BaseLifeConfig,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseTypesConfig,
  BattleKind,
  BonusMissionState,
  CapitalGuardianConfig,
  MechClassId,
  MonthlyEconomyConfig,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  PiratesConfig,
  SectorDefinition,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';

export const HIRE_WINGMAN_BASE_COST = 180;
export const ENGINEER_OVERCHARGE_COST = 120;

export function getHireWingmanCost(
  sector: SectorDefinition,
  pilot?: Pick<PilotAccount, 'nationBuffs' | 'baseStates'> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const baseCost = HIRE_WINGMAN_BASE_COST + sector.baseLevel * 20;
  if (!pilot) return baseCost;
  const supportPct = getSupportRecruitCostPct(pilot, 'allied', nationBuffsCfg);
  if (supportPct === 0) return baseCost;
  return Math.max(0, Math.round(applyReductionFloor(baseCost, supportPct, nationBuffsCfg)));
}

export function getBaseState(
  pilot: PilotAccount,
  sectorId: string
): BaseRuntimeState {
  return (
    pilot.baseStates?.[sectorId] ??
    createInitialBaseStates()[sectorId] ?? {
      faction: 'hostile',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    }
  );
}

/**
 * Operational Allied bases pay monthly income; Damaged / Repairing / Hostile / Neutral pay 0.
 */
export function getBaseMonthlyIncome(
  sector: SectorDefinition,
  state: BaseRuntimeState
): { credits: number; warPoints: number } {
  if (state.faction !== 'allied' || state.status !== 'operational') {
    return { credits: 0, warPoints: 0 };
  }
  return {
    credits: sector.monthlyCredits,
    warPoints: sector.monthlyWarPoints,
  };
}

/**
 * NPC services are ONLY available on Allied, Operational bases (never when Damaged or Repairing).
 */
export function isBaseServicesAvailable(state: BaseRuntimeState): boolean {
  return state.faction === 'allied' && state.status === 'operational';
}

export function getTotalMonthlyIncome(pilot: PilotAccount): {
  credits: number;
  warPoints: number;
  operationalAlliedCount: number;
} {
  let credits = 0;
  let warPoints = 0;
  let operationalAlliedCount = 0;
  for (const sector of SECTORS_CATALOG) {
    const st = getBaseState(pilot, sector.id);
    const inc = getBaseMonthlyIncome(sector, st);
    if (inc.credits > 0 || inc.warPoints > 0) {
      operationalAlliedCount += 1;
      credits += inc.credits;
      warPoints += inc.warPoints;
    }
  }
  return { credits, warPoints, operationalAlliedCount };
}

export interface BaseActionResult {
  ok: boolean;
  reason?:
    | 'not_allied'
    | 'not_damaged'
    | 'not_operational'
    | 'insufficient_credits'
    | 'npc_unavailable'
    | 'already_active'
    | 'no_target_sector';
  pilot: PilotAccount;
  creditsSpent?: number;
}

export function startBaseRepair(
  pilot: PilotAccount,
  sectorId: string
): BaseActionResult {
  const sector = getSectorById(sectorId);
  const st = getBaseState(pilot, sector.id);
  if (st.faction !== 'allied') {
    return { ok: false, reason: 'not_allied', pilot };
  }
  if (st.status !== 'damaged') {
    return { ok: false, reason: 'not_damaged', pilot };
  }
  if (pilot.credits < sector.repairCost) {
    return { ok: false, reason: 'insufficient_credits', pilot };
  }

  return {
    ok: true,
    creditsSpent: sector.repairCost,
    pilot: {
      ...pilot,
      credits: pilot.credits - sector.repairCost,
      baseStates: {
        ...pilot.baseStates,
        [sector.id]: {
          ...st,
          status: 'repairing',
          repairMonthsRemaining: sector.repairMonths,
        },
      },
    },
  };
}

export interface RaidStrikeResult {
  sectorId: string;
  shieldBefore: number;
  shieldAfter: number;
  hpBefore: number;
  hpAfter: number;
  maxShield: number;
  maxHp: number;
  flipped: boolean;
  capitalHeld?: boolean;
  musterDaysLeft?: number;
}

export interface MonthAdvanceSummary {
  pilot: PilotAccount;
  newMonth: number;
  creditsEarned: number;
  warPointsEarned: number;
  salaryWp: number;
  salaryCoef: number;
  capturedSubBases: number;
  totalSubBases: number;
  medals: MonthlyMedalCounts;
  repairedSectorIds: string[];
  raidedSectorIds: string[];
  flippedSectorIds: string[];
  lostSectorIds: string[];
  raidResults: RaidStrikeResult[];
  baseFundEarned?: number;
  nationFundEarned?: number;
  commanderCreditsEarned?: number;
  upkeepPaid?: number;
  subsidyPaid?: number;
  desertedSectorIds?: string[];
  managerSalaryPaid?: number;
  managersLeftIds?: string[];
}

/**
 * Advances the campaign calendar by 1 month:
 * - Collects income from all Operational Allied bases.
 * - Progresses repairing bases (1-2 months -> Operational).
 * - Regenerates base siege Shield/HP after idleMonths without an assault.
 * - Ticks Under Attack countdowns (unanswered raids damage siege pools & can flip bases).
 * - Schedules a fresh frontier raid warning on a connected Allied base if none is under attack.
 * - Computes monthly capital salary & medal drops from post-raid held bases.
 */
export function advanceCampaignMonth(
  pilot: PilotAccount,
  regenPerMonth = 10,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  monthlyEconomyCfg?: Partial<MonthlyEconomyConfig> | null,
  rng: () => number = Math.random,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  nationCfg?: Partial<NationConfig> | null,
  worldTimeCfg?: Partial<WorldTimeConfig> | null,
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  capitalGuardianCfg?: Partial<CapitalGuardianConfig> | null,
  piratesCfg?: Partial<PiratesConfig> | null
): MonthAdvanceSummary {
  const siegeCfg = sanitizeBaseSiegeConfig(baseSiegeCfg);
  const raidEnabled = siegeCfg.raid.enabled !== false;
  const clashesManagedByLife = Boolean(baseLifeCfg?.switches?.clashes);
  const economyEnabled = Boolean(baseLifeCfg?.switches?.economy);
  const resolvedLifeCfg = economyEnabled
    ? sanitizeBaseLifeConfig(baseLifeCfg)
    : null;
  const workingPilotRaw =
    economyEnabled && resolvedLifeCfg?.switches.life
      ? initBaseLife(pilot, resolvedLifeCfg, undefined, undefined, undefined, nationCfg)
      : pilot;
  // BR-5 ITEM 3: Apply monthly base buff decay at world month start
  const workingPilotAfterBaseBuffs = applyMonthlyBaseBuffDecay(
    workingPilotRaw,
    baseBuffsCfg as BaseBuffsConfig | null | undefined
  );
  // BR-15: Apply monthly national buff decay & support floor at world month start
  const monthStartDay = Math.max(
    0,
    Math.floor(workingPilotAfterBaseBuffs.worldClock?.worldDay ?? 0)
  );
  const workingPilotAfterNationBuffs = tickMonthlyNationBuffs(
    workingPilotAfterBaseBuffs,
    monthStartDay,
    nationBuffsCfg,
    { newsSize: resolvedLifeCfg?.newsSize }
  ).pilot;
  const nextMonth = (workingPilotAfterNationBuffs.campaignMonth || 1) + 1;
  // BR-16b: Monthly guardian repair (+10%) & silent rebuild completion (TOP SECRET, zero news)
  const workingPilot = tickCapitalGuardiansForMonth(
    workingPilotAfterNationBuffs,
    nextMonth,
    capitalGuardianCfg
      ? { capitalGuardian: capitalGuardianCfg as CapitalGuardianConfig }
      : undefined
  );
  const income = getTotalMonthlyIncome(workingPilot);
  const preTickBaseStates: Record<string, BaseRuntimeState> = {};
  const nextBaseStates: Record<string, BaseRuntimeState> = {};
  const repairedSectorIds: string[] = [];
  const raidedSectorIds: string[] = [];
  const flippedSectorIds: string[] = [];
  const raidResults: RaidStrikeResult[] = [];

  for (const sector of getMapNodes()) {
    const prevBase = getBaseState(workingPilot, sector.id);
    preTickBaseStates[sector.id] = prevBase;
    const cur = { ...prevBase };

    if (cur.status === 'repairing') {
      const rem = Math.max(0, cur.repairMonthsRemaining - 1);
      if (rem === 0) {
        cur.status = 'operational';
        cur.repairMonthsRemaining = 0;
        repairedSectorIds.push(sector.id);
      } else {
        cur.repairMonthsRemaining = rem;
      }
    }

    // Monthly siege Shield/HP regen when below max and idle for >= regen.idleMonths
    const siegeBeforeRegen = getBaseSiege(
      cur,
      sector.baseType,
      siegeCfg,
      baseLifeCfg,
      undefined,
      sector.baseTypeVariant
    );
    if (
      siegeBeforeRegen.shield < siegeBeforeRegen.maxShield ||
      siegeBeforeRegen.hp < siegeBeforeRegen.maxHp
    ) {
      const isIdleEnough =
        cur.lastAttackedMonth === undefined ||
        nextMonth - cur.lastAttackedMonth >= siegeCfg.regen.idleMonths;
      if (isIdleEnough) {
        const shieldRegenBonusPct = getBaseSiegeShieldRegenPct(
          cur,
          sector.baseType,
          baseLifeCfg,
          undefined,
          sector.baseTypeVariant
        );
        const shieldGain = computeIdleSiegeShieldRegenGain(
          siegeBeforeRegen.maxShield,
          siegeCfg.regen.shieldPct,
          shieldRegenBonusPct
        );
        const hpGain = Math.round(
          (siegeBeforeRegen.maxHp * siegeCfg.regen.hpPct) / 100
        );
        cur.siegeShield = Math.min(
          siegeBeforeRegen.maxShield,
          siegeBeforeRegen.shield + shieldGain
        );
        cur.siegeHp = Math.min(
          siegeBeforeRegen.maxHp,
          siegeBeforeRegen.hp + hpGain
        );
        cur.siegeMaxSnapshot = {
          hp: siegeBeforeRegen.maxHp,
          shield: siegeBeforeRegen.maxShield,
        };
      }
    }

    if (cur.underAttack && cur.faction === 'allied') {
      if (clashesManagedByLife && cur.raidDeadlineDay !== undefined) {
        // LIFE-3 raids with muster deadline are resolved by daily baseClashes expiry, not monthly countdown
      } else if (!raidEnabled) {
        cur.underAttack = false;
        cur.attackCountdownMonths = 0;
        cur.attackFromSectorId = null;
      } else {
        const nextCd = Math.max(0, cur.attackCountdownMonths - 1);
        if (nextCd === 0) {
          const attackerId = cur.attackFromSectorId;
          cur.underAttack = false;
          cur.attackCountdownMonths = 0;
          cur.attackFromSectorId = null;
          cur.status = 'damaged';
          cur.repairMonthsRemaining = 0;

          const attackerNode = attackerId ? getMapNodeById(attackerId) : undefined;
          const attackerBase = attackerId
            ? (nextBaseStates[attackerId] ?? getBaseState(workingPilot, attackerId))
            : undefined;
        const attackerCount = Math.max(
          1,
          attackerBase?.life?.garrison.ready ??
            attackerNode?.squadSize ??
            getBaseTypeRow(
              attackerNode?.baseType ?? sector.baseType,
              undefined,
              attackerNode?.baseTypeVariant ?? sector.baseTypeVariant
            ).defenseSquad
        );
        const defenderCount = Math.max(
          0,
          cur.life?.garrison.ready ??
            sector.squadSize ??
            getBaseTypeRow(
              sector.baseType,
              undefined,
              sector.baseTypeVariant
            ).defenseSquad
        );
        const attackerGearLv = Math.max(
          1,
          pilot.gears?.[pilot.activeGearId]?.level ?? attackerNode?.baseLevel ?? 1
        );

        const beforeRaid = getBaseSiege(
          cur,
          sector.baseType,
          siegeCfg,
          baseLifeCfg,
          undefined,
          sector.baseTypeVariant
        );
        const raidDmg = applySiegeDamage(
          buildAutoClashSiegeInput({
            attackerCount,
            defenderCount,
            attackerGearLevel: attackerGearLv,
            siege: beforeRaid,
            siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
              cur,
              sector.baseType,
              baseLifeCfg,
              undefined,
              sector.baseTypeVariant
            ),
            scalePct: 100,
          }),
          siegeCfg
        );
        const isAlliedCapital = sector.baseType === 'capital';

        if (isAlliedCapital) {
          cur.siegeShield = raidDmg.shield;
          cur.siegeHp = raidDmg.broken ? 1 : Math.max(1, raidDmg.hp);
          cur.siegeMaxSnapshot = {
            hp: beforeRaid.maxHp,
            shield: beforeRaid.maxShield,
          };
          cur.lastAttackedMonth = nextMonth;
          raidResults.push({
            sectorId: sector.id,
            shieldBefore: beforeRaid.shield,
            shieldAfter: cur.siegeShield,
            hpBefore: beforeRaid.hp,
            hpAfter: cur.siegeHp,
            maxShield: beforeRaid.maxShield,
            maxHp: beforeRaid.maxHp,
            flipped: false,
            capitalHeld: raidDmg.broken,
          });
        } else if (raidDmg.broken) {
          // Owner change (LOST, evacuation, 30%/30% siege, takeover, BR-5 reset, news) applied via applyBaseOwnerChange below.
          flippedSectorIds.push(sector.id);
          raidResults.push({
            sectorId: sector.id,
            shieldBefore: beforeRaid.shield,
            shieldAfter: 0,
            hpBefore: beforeRaid.hp,
            hpAfter: 0,
            maxShield: beforeRaid.maxShield,
            maxHp: beforeRaid.maxHp,
            flipped: true,
          });
        } else {
          cur.siegeShield = raidDmg.shield;
          cur.siegeHp = raidDmg.hp;
          cur.siegeMaxSnapshot = {
            hp: beforeRaid.maxHp,
            shield: beforeRaid.maxShield,
          };
          cur.lastAttackedMonth = nextMonth;
          raidResults.push({
            sectorId: sector.id,
            shieldBefore: beforeRaid.shield,
            shieldAfter: raidDmg.shield,
            hpBefore: beforeRaid.hp,
            hpAfter: raidDmg.hp,
            maxShield: beforeRaid.maxShield,
            maxHp: beforeRaid.maxHp,
            flipped: false,
          });
        }
        raidedSectorIds.push(sector.id);
      } else {
          cur.attackCountdownMonths = nextCd;
        }
      }
    }

    nextBaseStates[sector.id] = cur;
  }

  let workingPilotAfterFlips: PilotAccount = {
    ...workingPilot,
    baseStates: nextBaseStates,
  };
  if (flippedSectorIds.length > 0) {
    const flipDay = Math.max(
      0,
      Math.floor(workingPilot.worldClock?.worldDay ?? 0)
    );
    for (const flippedId of flippedSectorIds) {
      const capRes = applyBaseOwnerChange(
        workingPilotAfterFlips,
        flippedId,
        'hostile',
        flipDay,
        'raid_strike',
        {
          baseCaptureCfg,
          baseSiegeCfg: siegeCfg,
          baseLifeCfg,
          baseTypesCfg,
          baseBuffsCfg,
          nationCfg,
          nationBuffsCfg,
          month: nextMonth,
        }
      );
      workingPilotAfterFlips = capRes.pilot;
      for (const [k, v] of Object.entries(capRes.pilot.baseStates)) {
        nextBaseStates[k] = v;
      }
    }
  }

  // If no Allied base is currently under attack, trigger an incoming raid along a hostile->allied lane
  const anyUnderAttack = Object.values(nextBaseStates).some(
    (b) => b.faction === 'allied' && b.underAttack
  );
  if (raidEnabled && !clashesManagedByLife && !anyUnderAttack) {
    for (const lane of MAP_LANES) {
      const fromSt = nextBaseStates[lane.from];
      const toSt = nextBaseStates[lane.to];
      if (fromSt?.faction === 'hostile' && toSt?.faction === 'allied') {
        nextBaseStates[lane.to] = {
          ...toSt,
          underAttack: true,
          attackCountdownMonths: 2,
          attackFromSectorId: lane.from,
        };
        break;
      }
      if (toSt?.faction === 'hostile' && fromSt?.faction === 'allied') {
        nextBaseStates[lane.from] = {
          ...fromSt,
          underAttack: true,
          attackCountdownMonths: 2,
          attackFromSectorId: lane.to,
        };
        break;
      }
    }
  }

  const regen =
    typeof regenPerMonth === 'number' && Number.isFinite(regenPerMonth)
      ? Math.max(0, Math.min(100, regenPerMonth))
      : 10;
  const currentSupply = sanitizeSectorSupply(pilot.sectorSupply);
  let nextSectorSupply: Record<string, number> | undefined = currentSupply;
  if (currentSupply && regen > 0) {
    const bumped: Record<string, number> = {};
    for (const [secId, val] of Object.entries(currentSupply)) {
      bumped[secId] = Math.min(100, val + regen);
    }
    nextSectorSupply = sanitizeSectorSupply(bumped);
  }
  const { sectorSupply: _droppedSupply, ...pilotBase } = workingPilotAfterFlips;
  const flippedSet = new Set(flippedSectorIds);
  const nextCapturedSectorIds =
    flippedSet.size > 0
      ? workingPilotAfterFlips.capturedSectorIds.filter((id) => !flippedSet.has(id))
      : workingPilotAfterFlips.capturedSectorIds;

  // Post-raid/flip monthly salary + medals using bases player holds at this point.
  const allNodes = getMapNodes();
  const homeNodes = allNodes.filter((s) => s.initialFaction === 'allied');
  const capitalHomeNodes = homeNodes.filter((s) => s.baseType === 'capital');
  const capitalCheckNodes =
    capitalHomeNodes.length > 0 ? capitalHomeNodes : homeNodes;
  const subBaseNodes = allNodes.filter((s) => s.initialFaction !== 'allied');
  const hasCapital =
    capitalCheckNodes.length > 0
      ? capitalCheckNodes.some((s) => nextBaseStates[s.id]?.faction === 'allied')
      : true;
  const capturedSubBases = subBaseNodes.filter(
    (s) => nextBaseStates[s.id]?.faction === 'allied'
  ).length;
  const totalSubBases = subBaseNodes.length;

  const monthlyRoll = computeMonthlyEconomyRoll({
    capturedSubBases,
    totalSubBases,
    hasCapital,
    economyCfg: monthlyEconomyCfg,
    rng,
  });
  const nextMedals = grantMedalsToMap(
    workingPilotAfterFlips.medals,
    medalCountsToPilotMap(monthlyRoll.medals)
  );

  if (economyEnabled && resolvedLifeCfg) {
    const econWorldDay = workingPilotAfterFlips.worldClock?.worldDay ?? 0;
    const resolvedNationCfg = sanitizeNationConfig(nationCfg);
    const tradeRes = computeMonthlyTradeRoutes({
      preTickBaseStates,
      postTickBaseStates: nextBaseStates,
      month: nextMonth,
      baseLifeCfg: resolvedLifeCfg,
      nodes: allNodes,
      raidedSectorIds,
      capturedSectorIds: flippedSectorIds,
      pilotForPirates: workingPilotAfterFlips,
      piratesCfg,
    });
    const alliedTradeExtra = tradeRes.enabled
      ? tradeRes.allied.perBaseCredits
      : undefined;
    const hostileTradeExtra = tradeRes.enabled
      ? tradeRes.hostile.perBaseCredits
      : undefined;

    const econRes = applyMonthlyBaseEconomy(
      preTickBaseStates,
      nextBaseStates,
      workingPilotAfterFlips.nationFund ?? 0,
      econWorldDay,
      resolvedLifeCfg,
      allNodes,
      nationCfg,
      workingPilotAfterFlips,
      nationBuffsCfg,
      alliedTradeExtra
    );
    const tradeNews: WorldNewsEntry[] = [];
    if (tradeRes.enabled) {
      for (const summary of [tradeRes.allied, tradeRes.hostile]) {
        const totalRoutes = summary.routes.length;
        if (totalRoutes <= 0) continue;
        const capSector = allNodes.find(
          (n) =>
            n.baseType === 'capital' &&
            (preTickBaseStates[n.id]?.faction ?? n.initialFaction) ===
              summary.faction
        );
        const sectorId =
          capSector?.id ?? summary.routes[0]?.a ?? 'sector_01';
        tradeNews.push({
          day: Math.max(0, Math.floor(econWorldDay || 0)),
          kind: 'trade',
          sectorId,
          params: {
            faction: summary.faction,
            routes: totalRoutes,
            credits: summary.totalCredits,
            blocked: summary.blockedCount,
          },
        });
      }
    }
    const newsCap = Math.max(0, Math.floor(resolvedLifeCfg.newsSize));
    let nextWorldNews = workingPilotAfterFlips.worldNews;
    const combinedNews = [...econRes.news, ...tradeNews];
    if (combinedNews.length > 0) {
      const merged = [...(workingPilotAfterFlips.worldNews ?? []), ...combinedNews];
      nextWorldNews =
        newsCap === 0
          ? []
          : merged.length > newsCap
            ? merged.slice(merged.length - newsCap)
            : merged;
    }

    const nextLedger =
      econRes.ledgerEntries && econRes.ledgerEntries.length > 0
        ? appendNationLedger(
            workingPilotAfterFlips.nationLedger,
            econRes.ledgerEntries,
            resolvedNationCfg.ledgerSize
          )
        : workingPilotAfterFlips.nationLedger;

    const nextNationWp =
      econRes.nationWpEarned && econRes.nationWpEarned !== 0
        ? Math.max(
            0,
            Math.round(
              (workingPilotAfterFlips.nationWp ?? 0) + econRes.nationWpEarned
            )
          )
        : workingPilotAfterFlips.nationWp;

    let nextPilotEcon: PilotAccount = {
      ...pilotBase,
      campaignMonth: nextMonth,
      credits: workingPilotAfterFlips.credits + econRes.creditsEarned,
      warPoints:
        workingPilotAfterFlips.warPoints +
        econRes.warPointsEarned +
        monthlyRoll.salaryWp,
      nationFund: econRes.nationFund,
      ...(nextNationWp !== undefined ? { nationWp: nextNationWp } : {}),
      capturedSectorIds: nextCapturedSectorIds,
      baseStates: econRes.baseStates,
      ...(Object.keys(nextMedals).length > 0 ? { medals: nextMedals } : {}),
      ...(nextSectorSupply ? { sectorSupply: nextSectorSupply } : {}),
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
      ...(nextLedger !== undefined ? { nationLedger: nextLedger } : {}),
      ...(tradeRes.enabled ? { tradeRoutes: tradeRes.snapshot } : {}),
      ...(resolvedNationCfg.switches.withdraw
        ? {
            nationWithdraw: {
              month: nextMonth,
              amount: 0,
              fundMonthStart: econRes.nationFundMonthStart ?? econRes.nationFund,
            },
          }
        : {}),
    };

    if (
      resolvedNationCfg.switches.subsidyInbox &&
      econRes.pendingSubsidyItems &&
      econRes.pendingSubsidyItems.length > 0
    ) {
      for (const pending of econRes.pendingSubsidyItems) {
        const created = createInboxItem(
          nextPilotEcon,
          {
            kind: 'subsidy',
            action: 'subsidy_over_cap',
            sectorId: pending.sectorId,
            amount: pending.amount,
            createdDay: econWorldDay,
            councilPick: 'partial',
            councilAmount: pending.councilAmount,
          },
          resolvedNationCfg
        );
        nextPilotEcon = created.pilot;
      }
    }

    let managerSalaryPaid: number | undefined;
    let managersLeftIds: string[] | undefined;
    if (nationCfg?.switches?.managers || nationCfg?.switches?.hr) {
      const mgrRes = runMonthlyManagersTick(
        nextPilotEcon,
        nextMonth,
        nationCfg,
        resolvedLifeCfg,
        rng
      );
      nextPilotEcon = mgrRes.pilot;
      managerSalaryPaid = mgrRes.salaryPaid;
      managersLeftIds = mgrRes.leftIds;
    }
    if (nationCfg?.switches?.policies) {
      const polRes = runMonthlyPoliciesTick(
        nextPilotEcon,
        nextMonth,
        nationCfg,
        resolvedLifeCfg,
        rng,
        baseSiegeCfg
      );
      nextPilotEcon = polRes.pilot;
    }
    const foeEconRes = applyMonthlyEnemyEconomy(
      nextPilotEcon,
      preTickBaseStates,
      nextMonth,
      econWorldDay,
      resolvedLifeCfg,
      nationCfg,
      allNodes,
      nationBuffsCfg,
      undefined,
      hostileTradeExtra
    );
    if (foeEconRes.changed) {
      nextPilotEcon = foeEconRes.pilot;
    }
    const nmMonthRes = applyMonthlyNanoMaterial(
      nextPilotEcon,
      Math.max(1, nextMonth - 1),
      econWorldDay,
      {
        baseLife: resolvedLifeCfg,
        nation: resolvedNationCfg,
      },
      allNodes
    );
    nextPilotEcon = nmMonthRes.pilot;
    if (nmMonthRes.worldNews.length > 0) {
      const newsCap = Math.max(1, resolvedLifeCfg.newsSize || 100);
      nextPilotEcon = {
        ...nextPilotEcon,
        worldNews: [
          ...(nextPilotEcon.worldNews ?? []),
          ...nmMonthRes.worldNews,
        ].slice(-newsCap),
      };
    }
    const prodMonthRes = applyMonthlyBaseProduction(
      nextPilotEcon,
      Math.max(1, nextMonth - 1),
      econWorldDay,
      {
        baseLife: resolvedLifeCfg,
        nation: resolvedNationCfg,
        ...(baseTypesCfg ? { baseTypes: sanitizeBaseTypesConfig(baseTypesCfg) } : {}),
      },
      allNodes
    );
    nextPilotEcon = prodMonthRes.pilot;
    if (prodMonthRes.worldNews.length > 0) {
      const newsCap = Math.max(1, resolvedLifeCfg.newsSize || 100);
      nextPilotEcon = {
        ...nextPilotEcon,
        worldNews: [
          ...(nextPilotEcon.worldNews ?? []),
          ...prodMonthRes.worldNews,
        ].slice(-newsCap),
      };
    }
    const jobsTickRes = applyMonthlyBaseJobsTick(
      nextPilotEcon,
      Math.max(1, nextMonth - 1),
      econWorldDay,
      {
        baseLife: resolvedLifeCfg,
        nation: resolvedNationCfg,
      },
      allNodes
    );
    nextPilotEcon = jobsTickRes.pilot;
    const socialStartYear =
      typeof worldTimeCfg?.startYear === 'number' &&
      Number.isFinite(worldTimeCfg.startYear)
        ? Math.floor(worldTimeCfg.startYear)
        : 2150;
    const socialWorldYear =
      socialStartYear + Math.floor(Math.max(0, nextMonth - 1) / 12);
    nextPilotEcon = applyMonthlySocialFundTick(
      nextPilotEcon,
      socialWorldYear,
      resolvedLifeCfg,
      {
        nodes: allNodes,
        getLoyaltyPctForBase: (l, bt) => getLoyaltyPct(l, bt, resolvedLifeCfg),
      }
    );
    const interestRes = applyMonthlyNationInterest(
      nextPilotEcon,
      econWorldDay,
      {
        baseLife: resolvedLifeCfg,
        nation: resolvedNationCfg,
      },
      allNodes
    );
    nextPilotEcon = interestRes.pilot;
    if (nationCfg?.switches?.enemyLeaders) {
      const foeRes = runMonthlyEnemyFactionTick(
        nextPilotEcon,
        nextMonth,
        nationCfg,
        resolvedLifeCfg,
        rng
      );
      nextPilotEcon = foeRes.pilot;
    }
    if (nationCfg?.switches?.enemyManagers) {
      const emRes = syncEnemyManagers(
        nextPilotEcon,
        nationCfg,
        resolvedLifeCfg
      );
      nextPilotEcon = emRes.pilot;
    }
    if (resolvedLifeCfg.switches.buildings) {
      nextPilotEcon = runMonthlyAutoExpansionForBases(
        nextPilotEcon,
        resolvedLifeCfg,
        econWorldDay
      ).pilot;
    }
    nextPilotEcon = refreshBaseEffects(nextPilotEcon, {
      nation: nationCfg,
      baseLife: resolvedLifeCfg,
    });
    if (resolvedLifeCfg.switches.life) {
      const refPolicyRes = runMonthlyRefugeePolicyTick(
        nextPilotEcon,
        econWorldDay,
        resolvedLifeCfg,
        { nodes: allNodes }
      );
      nextPilotEcon = refPolicyRes.pilot;
      if (refPolicyRes.news.length > 0) {
        const newsCap = Math.max(1, resolvedLifeCfg.newsSize || 100);
        nextPilotEcon = {
          ...nextPilotEcon,
          worldNews: [
            ...(nextPilotEcon.worldNews ?? []),
            ...refPolicyRes.news,
          ].slice(-newsCap),
        };
      }
      const ministryMonthRes = runMinistryAutoRelocation(
        nextPilotEcon,
        econWorldDay,
        { baseLife: resolvedLifeCfg },
        { nodes: allNodes }
      );
      nextPilotEcon = ministryMonthRes.pilot;
      nextPilotEcon = applyMonthlyPopReportRollover(
        nextPilotEcon,
        resolvedLifeCfg,
        econWorldDay,
        worldTimeCfg,
        nextMonth - 1
      ).pilot;
      nextPilotEcon = applyMonthlySecurityRollover(
        nextPilotEcon,
        resolvedLifeCfg,
        econWorldDay,
        worldTimeCfg,
        nextMonth - 1
      ).pilot;
      if (nextMonth > 1 && (nextMonth - 1) % 12 === 0) {
        const startYear =
          typeof worldTimeCfg?.startYear === 'number' &&
          Number.isFinite(worldTimeCfg.startYear)
            ? Math.floor(worldTimeCfg.startYear)
            : 2150;
        const newYear = startYear + Math.floor((nextMonth - 1) / 12);
        const settleRes = applyYearlySettlementPass(
          nextPilotEcon,
          newYear,
          econWorldDay,
          resolvedLifeCfg,
          allNodes
        );
        nextPilotEcon = settleRes.pilot;
        if (settleRes.news.length > 0) {
          const newsCap = Math.max(1, resolvedLifeCfg.newsSize || 100);
          nextPilotEcon = {
            ...nextPilotEcon,
            worldNews: [
              ...(nextPilotEcon.worldNews ?? []),
              ...settleRes.news,
            ].slice(-newsCap),
          };
        }
      }
    }

    // BR-5 ITEM 2: Apply monthly raid strike buff/flip consequences
    if (raidResults.length > 0) {
      for (const rr of raidResults) {
        if (rr.flipped) {
          // Already handled by applyBaseOwnerChange above (buffs reset + neighbour Hậu thuẫn).
          continue;
        } else {
          nextPilotEcon = recordCapitalDefenceBattle(
            nextPilotEcon,
            rr.sectorId,
            'allied',
            false,
            econWorldDay,
            nationBuffsCfg,
            { newsSize: resolvedLifeCfg?.newsSize }
          ).pilot;
          nextPilotEcon = addBaseBuffEvent(
            nextPilotEcon,
            rr.sectorId,
            {
              type: 'battle',
              source: 'raid',
              holderOutcome: 'lose',
              battleKind: 'defend',
            },
            econWorldDay,
            baseBuffsCfg as BaseBuffsConfig | null | undefined,
            nationCfg,
            nationBuffsCfg
          );
          if (rr.hpAfter < rr.hpBefore && rr.maxHp > 0) {
            nextPilotEcon = addBaseBuffEvent(
              nextPilotEcon,
              rr.sectorId,
              {
                type: 'siege',
                hpBefore: rr.hpBefore,
                hpAfter: rr.hpAfter,
                maxHp: rr.maxHp,
                fromNpcClash: true,
              },
              econWorldDay,
              baseBuffsCfg as BaseBuffsConfig | null | undefined
            );
          }
        }
      }
    }

    const completedMonth = Math.max(1, nextMonth - 1);
    nextPilotEcon = recordMonthlyHistoryOnPilot(
      nextPilotEcon,
      completedMonth,
      allNodes,
      resolvedLifeCfg,
      resolvedNationCfg,
      true,
      econRes.perBaseHistory
    );

    return {
      pilot: nextPilotEcon,
      newMonth: nextMonth,
      creditsEarned: econRes.creditsEarned,
      warPointsEarned: econRes.warPointsEarned,
      salaryWp: monthlyRoll.salaryWp,
      salaryCoef: monthlyRoll.salaryCoef,
      capturedSubBases: monthlyRoll.capturedSubBases,
      totalSubBases: monthlyRoll.totalSubBases,
      medals: monthlyRoll.medals,
      repairedSectorIds,
      raidedSectorIds,
      flippedSectorIds,
      lostSectorIds: [...flippedSectorIds],
      raidResults,
      baseFundEarned: econRes.baseFundEarned,
      nationFundEarned: econRes.nationFundEarned,
      commanderCreditsEarned: econRes.commanderCreditsEarned,
      upkeepPaid: econRes.upkeepPaid,
      subsidyPaid: econRes.subsidyPaid,
      desertedSectorIds: econRes.desertedSectorIds,
      ...(managerSalaryPaid !== undefined ? { managerSalaryPaid } : {}),
      ...(managersLeftIds !== undefined ? { managersLeftIds } : {}),
    };
  }

  let nextPilotPlain: PilotAccount = {
    ...pilotBase,
    campaignMonth: nextMonth,
    credits: pilot.credits + income.credits,
    warPoints: pilot.warPoints + income.warPoints + monthlyRoll.salaryWp,
    capturedSectorIds: nextCapturedSectorIds,
    baseStates: nextBaseStates,
    ...(Object.keys(nextMedals).length > 0 ? { medals: nextMedals } : {}),
    ...(nextSectorSupply ? { sectorSupply: nextSectorSupply } : {}),
    ...(nationCfg?.switches?.withdraw
      ? {
          nationWithdraw: {
            month: nextMonth,
            amount: 0,
            fundMonthStart: Math.max(0, Math.round(pilot.nationFund ?? 0)),
          },
        }
      : {}),
  };
  let managerSalaryPaid: number | undefined;
  let managersLeftIds: string[] | undefined;
  if (nationCfg?.switches?.managers || nationCfg?.switches?.hr) {
    const mgrRes = runMonthlyManagersTick(
      nextPilotPlain,
      nextMonth,
      nationCfg,
      baseLifeCfg,
      rng
    );
    nextPilotPlain = mgrRes.pilot;
    managerSalaryPaid = mgrRes.salaryPaid;
    managersLeftIds = mgrRes.leftIds;
  }
  if (raidResults.length > 0) {
    const plainWorldDay = workingPilot.worldClock?.worldDay ?? 0;
    for (const rr of raidResults) {
      if (rr.flipped) {
        // Already handled by applyBaseOwnerChange above (buffs reset + neighbour Hậu thuẫn).
        continue;
      } else {
        nextPilotPlain = recordCapitalDefenceBattle(
          nextPilotPlain,
          rr.sectorId,
          'allied',
          false,
          plainWorldDay,
          nationBuffsCfg
        ).pilot;
        nextPilotPlain = addBaseBuffEvent(
          nextPilotPlain,
          rr.sectorId,
          {
            type: 'battle',
            source: 'raid',
            holderOutcome: 'lose',
            battleKind: 'defend',
          },
          plainWorldDay,
          baseBuffsCfg as BaseBuffsConfig | null | undefined,
          nationCfg,
          nationBuffsCfg
        );
        if (rr.hpAfter < rr.hpBefore && rr.maxHp > 0) {
          nextPilotPlain = addBaseBuffEvent(
            nextPilotPlain,
            rr.sectorId,
            {
              type: 'siege',
              hpBefore: rr.hpBefore,
              hpAfter: rr.hpAfter,
              maxHp: rr.maxHp,
              fromNpcClash: true,
            },
            plainWorldDay,
            baseBuffsCfg as BaseBuffsConfig | null | undefined
          );
        }
      }
    }
  }
  if (nationCfg?.switches?.policies) {
    const polRes = runMonthlyPoliciesTick(
      nextPilotPlain,
      nextMonth,
      nationCfg,
      baseLifeCfg,
      rng,
      baseSiegeCfg
    );
    nextPilotPlain = polRes.pilot;
  }
  if (nationCfg?.switches?.enemyLeaders) {
    const foeRes = runMonthlyEnemyFactionTick(
      nextPilotPlain,
      nextMonth,
      nationCfg,
      baseLifeCfg,
      rng
    );
    nextPilotPlain = foeRes.pilot;
  }
  if (nationCfg?.switches?.enemyManagers) {
    const emRes = syncEnemyManagers(
      nextPilotPlain,
      nationCfg,
      baseLifeCfg
    );
    nextPilotPlain = emRes.pilot;
  }
  const plainLifeCfg = resolvedLifeCfg ?? (baseLifeCfg ? sanitizeBaseLifeConfig(baseLifeCfg) : null);
  if (plainLifeCfg?.switches.buildings) {
    nextPilotPlain = runMonthlyAutoExpansionForBases(
      nextPilotPlain,
      plainLifeCfg,
      nextPilotPlain.worldClock?.worldDay ?? 0
    ).pilot;
  }
  nextPilotPlain = refreshBaseEffects(nextPilotPlain, {
    nation: nationCfg,
    baseLife: baseLifeCfg,
  });

  nextPilotPlain = recordMonthlyHistoryOnPilot(
    nextPilotPlain,
    Math.max(1, nextMonth - 1),
    allNodes,
    plainLifeCfg,
    sanitizeNationConfig(nationCfg),
    economyEnabled
  );

  return {
    pilot: nextPilotPlain,
    newMonth: nextMonth,
    creditsEarned: income.credits,
    warPointsEarned: income.warPoints,
    salaryWp: monthlyRoll.salaryWp,
    salaryCoef: monthlyRoll.salaryCoef,
    capturedSubBases: monthlyRoll.capturedSubBases,
    totalSubBases: monthlyRoll.totalSubBases,
    medals: monthlyRoll.medals,
    repairedSectorIds,
    raidedSectorIds,
    flippedSectorIds,
    lostSectorIds: [...flippedSectorIds],
    raidResults,
    ...(managerSalaryPaid !== undefined ? { managerSalaryPaid } : {}),
    ...(managersLeftIds !== undefined ? { managersLeftIds } : {}),
  };
}

function recordMonthlyHistoryOnPilot(
  pilot: PilotAccount,
  month: number,
  allNodes: readonly SectorDefinition[],
  lifeCfg: ReturnType<typeof sanitizeBaseLifeConfig> | null,
  nationCfg: ReturnType<typeof sanitizeNationConfig>,
  economyEnabled: boolean,
  alliedDeltas?: Record<string, BaseMonthlyHistoryDelta>
): PilotAccount {
  let updated: Record<string, BaseRuntimeState> | null = null;
  const splitBasePct = lifeCfg
    ? Math.max(0, Math.min(100, lifeCfg.economy.splitBasePct))
    : 0;
  const baseWpMult = nationCfg.battleFund.baseWpMonthlyMult ?? 10;
  const taxWpPct = Math.max(0, Math.min(100, nationCfg.battleFund.taxWpPct));

  for (const node of allNodes) {
    const st = pilot.baseStates?.[node.id];
    if (!st?.life) continue;
    if (st.faction !== 'allied' && st.faction !== 'hostile') continue;

    let crIn = 0;
    let crOut = 0;
    let wpIn = 0;
    if (st.faction === 'allied' && alliedDeltas) {
      const d = alliedDeltas[node.id];
      if (d) {
        crIn = d.crIn;
        crOut = d.crOut;
        wpIn = d.wpIn;
      }
    } else if (st.faction === 'hostile' && economyEnabled && lifeCfg) {
      if (st.status === 'operational') {
        const totalCr = computeBaseLifeMonthlyCredits(node, st, lifeCfg);
        crIn = Math.max(0, Math.round((totalCr * splitBasePct) / 100));
        if (nationCfg.switches.battleFund && baseWpMult > 0) {
          const wp = computeBaseLifeMonthlyWarPoints(node, st, lifeCfg, baseWpMult);
          const taxWp = Math.round((wp * taxWpPct) / 100);
          wpIn = Math.max(0, wp - taxWp);
        }
      }
      crOut = computeBaseMonthlyUpkeep(st.life, lifeCfg);
    }

    if (!updated) {
      updated = { ...pilot.baseStates };
    }
    updated[node.id] = {
      ...st,
      life: {
        ...st.life,
        history: appendBaseHistoryMonth(st.life.history, {
          month,
          crIn,
          crOut,
          wpIn,
        }),
      },
    };
  }

  return updated ? { ...pilot, baseStates: updated } : pilot;
}

const MERC_CALLSIGNS: Record<MechClassId, string> = {
  striker: 'Valkyrie-X',
  interceptor: 'Phantom-09',
  siege: 'Bastion-7',
  support: 'Seraph-3',
};

export function hirePilotForNextBattle(
  pilot: PilotAccount,
  sectorId: string,
  classId: MechClassId = 'interceptor',
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): BaseActionResult {
  const sector = getSectorById(sectorId);
  const st = getBaseState(pilot, sector.id);
  if (!isBaseServicesAvailable(st)) {
    return { ok: false, reason: 'not_operational', pilot };
  }
  if (!sector.npcs.includes('pilot_for_hire')) {
    return { ok: false, reason: 'npc_unavailable', pilot };
  }
  if (pilot.hiredWingman) {
    return { ok: false, reason: 'already_active', pilot };
  }
  const cost = getHireWingmanCost(sector, pilot, nationBuffsCfg);
  if (pilot.credits < cost) {
    return { ok: false, reason: 'insufficient_credits', pilot };
  }

  return {
    ok: true,
    creditsSpent: cost,
    pilot: {
      ...pilot,
      credits: pilot.credits - cost,
      hiredWingman: {
        callsign: MERC_CALLSIGNS[classId],
        classId,
        bonusLevel: Math.max(1, Math.floor(sector.baseLevel / 3)),
        sourceSectorId: sector.id,
      },
    },
  };
}

export function acceptBaseBonusMission(
  pilot: PilotAccount,
  sectorId: string
): BaseActionResult {
  const sector = getSectorById(sectorId);
  const st = getBaseState(pilot, sector.id);
  if (!isBaseServicesAvailable(st)) {
    return { ok: false, reason: 'not_operational', pilot };
  }
  if (!sector.npcs.includes('mission_officer')) {
    return { ok: false, reason: 'npc_unavailable', pilot };
  }
  if (pilot.activeBonusMission && !pilot.activeBonusMission.completed) {
    return { ok: false, reason: 'already_active', pilot };
  }

  // BFS shortest lane-hop distance from the source base
  const hopDist = new Map<string, number>();
  hopDist.set(sector.id, 0);
  const queue: string[] = [sector.id];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const dist = hopDist.get(cur) ?? 0;
    for (const nb of neighbours(cur)) {
      if (!hopDist.has(nb)) {
        hopDist.set(nb, dist + 1);
        queue.push(nb);
      }
    }
  }

  // Target a CONTESTED node only: fewest lane hops from source base, ties broken by lower baseLevel
  const targetSector =
    SECTORS_CATALOG.filter((s) => isContested(pilot, s.id) && hopDist.has(s.id))
      .sort((a, b) => {
        const da = hopDist.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const db = hopDist.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
        return a.baseLevel - b.baseLevel;
      })[0] ?? null;

  if (!targetSector) {
    return { ok: false, reason: 'no_target_sector', pilot };
  }

  const mission: BonusMissionState = {
    id: `msn_${Date.now().toString(36)}`,
    sourceSectorId: sector.id,
    targetSectorId: targetSector.id,
    rewardCredits: 220 + targetSector.baseLevel * 45,
    rewardWarPoints: 18 + targetSector.baseLevel * 3,
    completed: false,
  };

  return {
    ok: true,
    pilot: {
      ...pilot,
      activeBonusMission: mission,
    },
  };
}

export function applyBaseEngineerBoost(
  pilot: PilotAccount,
  sectorId: string
): BaseActionResult {
  const sector = getSectorById(sectorId);
  const st = getBaseState(pilot, sector.id);
  if (!isBaseServicesAvailable(st)) {
    return { ok: false, reason: 'not_operational', pilot };
  }
  if (!sector.npcs.includes('engineer')) {
    return { ok: false, reason: 'npc_unavailable', pilot };
  }
  if (pilot.engineerShieldBoost) {
    return { ok: false, reason: 'already_active', pilot };
  }
  if (pilot.credits < ENGINEER_OVERCHARGE_COST) {
    return { ok: false, reason: 'insufficient_credits', pilot };
  }

  return {
    ok: true,
    creditsSpent: ENGINEER_OVERCHARGE_COST,
    pilot: {
      ...pilot,
      credits: pilot.credits - ENGINEER_OVERCHARGE_COST,
      engineerShieldBoost: true,
    },
  };
}

export interface SiegeBattleResult {
  sectorId: string;
  shieldBefore: number;
  shieldAfter: number;
  hpBefore: number;
  hpAfter: number;
  maxShield: number;
  maxHp: number;
  captured: boolean;
}

/**
 * Applies post-battle base capture / raid defense / bonus mission completion / hired wingman consumption.
 * Freshly captured bases ALWAYS start in "damaged" status (0 income, no services until repaired over 1-2 months).
 */
export function applyBattleBaseConsequences(
  pilot: PilotAccount,
  sectorId: string,
  won: boolean,
  kind: BattleKind = 'assault',
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  nationCfg?: Partial<NationConfig> | null,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  battleForce?: SiegeBattleForceInput | null,
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): {
  pilot: PilotAccount;
  bonusMissionCredits: number;
  bonusMissionWarPoints: number;
  capturedFreshly: boolean;
  siegeResult?: SiegeBattleResult;
} {
  const rule = BATTLE_KIND_RULES[kind];
  const siegeCfg = sanitizeBaseSiegeConfig(baseSiegeCfg);
  const sector = getMapNodeById(sectorId) ?? getSectorById(sectorId);
  const curBase = getBaseState(pilot, sectorId);
  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...(pilot.baseStates ?? createInitialBaseStates()),
  };
  let capturedFreshly = false;
  let siegeResult: SiegeBattleResult | undefined = undefined;

  if (rule.capturesOnWin) {
    if (won && curBase.faction !== 'allied') {
      const before = getBaseSiege(
        curBase,
        sector.baseType,
        siegeCfg,
        baseLifeCfg,
        undefined,
        sector.baseTypeVariant
      );
      const fallbackSideSize = Math.max(
        1,
        sector.squadSize ??
          getBaseTypeRow(
            sector.baseType,
            undefined,
            sector.baseTypeVariant
          ).battleSize ??
          4
      );
      const activeGearLv = Math.max(
        1,
        pilot.gears?.[pilot.activeGearId]?.level ?? 1
      );
      const effectiveForce: SiegeBattleForceInput =
        battleForce && battleForce.winnersCount > 0
          ? battleForce
          : {
              attackerTotalMaxHp:
                estimateGearMaxHp(activeGearLv) * fallbackSideSize,
              winnersCount: fallbackSideSize,
              losersCount: fallbackSideSize,
            };
      const dmg = applySiegeDamage(
        {
          attackerTotalMaxHp: effectiveForce.attackerTotalMaxHp,
          winnersCount: effectiveForce.winnersCount,
          losersCount: effectiveForce.losersCount,
          shield: before.shield,
          hp: before.hp,
          maxShield: before.maxShield,
          maxHp: before.maxHp,
          siegeDamageTakenPct: getBaseSiegeDamageTakenPct(
            curBase,
            sector.baseType,
            baseLifeCfg,
            undefined,
            sector.baseTypeVariant
          ),
          siegeDealtPct:
            getPolicyEffectSum(
              pilot,
              'allied',
              'siegeDealtPct',
              nationCfg
            ) + (effectiveForce.siegeDealtBonusPct ?? 0),
        },
        siegeCfg
      );
      siegeResult = {
        sectorId,
        shieldBefore: before.shield,
        shieldAfter: dmg.shield,
        hpBefore: before.hp,
        hpAfter: dmg.hp,
        maxShield: before.maxShield,
        maxHp: before.maxHp,
        captured: dmg.broken,
      };
      if (dmg.broken) {
        // Owner change (LOST, evacuation, 30%/30% siege, takeover, BR-5 reset, news) applied via applyBaseOwnerChange below.
        capturedFreshly = true;
      } else {
        nextBaseStates[sectorId] = {
          ...curBase,
          siegeShield: dmg.shield,
          siegeHp: dmg.hp,
          siegeMaxSnapshot: { hp: before.maxHp, shield: before.maxShield },
          lastAttackedMonth: curMonth,
        };
      }
    } else if (!won) {
      // Defeat or retreat leaves siege pool untouched, but marks lastAttackedMonth
      nextBaseStates[sectorId] = {
        ...curBase,
        lastAttackedMonth: curMonth,
      };
    }
  } else if (
    won &&
    rule.clearsRaid &&
    curBase.faction === 'allied' &&
    curBase.underAttack
  ) {
    // Successfully defended Allied base from incoming raid
    const {
      raidDeadlineDay: _clearedDeadline,
      raidFromWorldOp: _clearedWorldOpRaid,
      ...restBase
    } = curBase;
    nextBaseStates[sectorId] = {
      ...restBase,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
  }

  // Cumulative visibility history: add every visible node, never remove one
  const nextUnlocked = mergeVisibleUnlockedSectors({
    baseStates: nextBaseStates,
    unlockedSectorIds: pilot.unlockedSectorIds,
  });

  // Check Bonus Mission completion (overlay: assault or defend win at target base)
  let bonusMissionCredits = 0;
  let bonusMissionWarPoints = 0;
  let nextBonusMission = pilot.activeBonusMission;
  if (
    won &&
    rule.completesBonusMissionOnWin &&
    pilot.activeBonusMission &&
    !pilot.activeBonusMission.completed &&
    pilot.activeBonusMission.targetSectorId === sectorId
  ) {
    bonusMissionCredits = pilot.activeBonusMission.rewardCredits;
    bonusMissionWarPoints = pilot.activeBonusMission.rewardWarPoints;
    nextBonusMission = null;
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    credits: pilot.credits + bonusMissionCredits,
    warPoints: pilot.warPoints + bonusMissionWarPoints,
    unlockedSectorIds: nextUnlocked,
    baseStates: nextBaseStates,
    hiredWingman: null,
    engineerShieldBoost: false,
    activeBonusMission: nextBonusMission,
  };

  if (capturedFreshly) {
    const captureDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
    const capRes = applyBaseOwnerChange(
      nextPilot,
      sectorId,
      'allied',
      captureDay,
      'assault',
      {
        baseCaptureCfg,
        baseSiegeCfg: siegeCfg,
        baseLifeCfg,
        baseTypesCfg,
        baseBuffsCfg,
        nationCfg,
        nationBuffsCfg,
        month: curMonth,
      }
    );
    nextPilot = {
      ...capRes.pilot,
      unlockedSectorIds: mergeVisibleUnlockedSectors({
        baseStates: capRes.pilot.baseStates,
        unlockedSectorIds: capRes.pilot.unlockedSectorIds,
      }),
    };
  }

  if (capturedFreshly && nationCfg?.switches?.enemyManagers) {
    nextPilot = releaseEnemyManagersOnCapture(
      nextPilot,
      sectorId,
      nationCfg,
      baseLifeCfg,
      pilot
    ).pilot;
  }

  return {
    pilot: nextPilot,
    bonusMissionCredits,
    bonusMissionWarPoints,
    capturedFreshly,
    ...(siegeResult ? { siegeResult } : {}),
  };
}
