import { getMapNodeById } from '../data/maps';
import type {
  BaseFaction,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  BaseTypesConfig,
  BattleChiVienEntry,
  BattleKind,
  CombatUnit,
  ForceCommitConfig,
  ForceCommitGroupId,
  GearRecoveryConfig,
  NationBuffsConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { registerChiVienAutoPowerProvider } from './baseClashes';
import {
  applySecurityJump,
  computeDailyChiVienKeepPct,
  getSecurityBand,
  isSecurityV2Enabled,
  recordSecurityEvent,
} from './baseLife';
export { computeDailyChiVienKeepPct };
import {
  getBaseGarrisonCap,
  getBaseUnscaledGarrisonCap,
} from './baseEconomy';
import { DEFAULT_BASE_LIFE_CONFIG } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { isCapitalScaled } from './capitalScale';
import {
  getBaseGroupPool,
  getEffectiveForceCommitPct,
  releaseBaseGear,
  sanitizeForceCommitConfig,
  setBaseGroupPool,
} from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  computeEffectiveGearRepairDays,
  recordDestroyedInPool,
  recordDestroyedSpares,
  sanitizeGearRecoveryConfig,
} from './gearRecovery';
import { addBaseBuffEvent } from './baseBuffs';
import {
  applyReductionFloor,
  getNationBuffsRepairTimePct,
} from './nationBuffs';
import { isPirateIncidentId } from './pirates';

export interface ChiVienCandidate {
  id: string;
  hops: number;
  viaRelay: boolean;
  send: number;
  chancePct: number;
  tier: number;
}

export interface ChiVienLateSender {
  id: string;
  count: number;
  tier: number;
  side: 'ally' | 'enemy';
  arriveRound: number;
}

export interface ChiVienRollResult {
  entries: BattleChiVienEntry[];
  arrivedBySender: Array<{
    id: string;
    count: number;
    tier: number;
    side: 'ally' | 'enemy';
  }>;
  lateBySender: ChiVienLateSender[];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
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

/**
 * Pure chi viện arrival probability (0..100):
 * baseChancePct - perExtraHopPct*(hops-1) - perDangerBandPct*max(0, bandIndex-2)
 * + (viaRelay ? relayBonusPct : 0) + traitChiVienPct, clamped 0..100.
 */
export function computeChiVienChancePct(
  params: {
    hops: number;
    senderBandIndex: number;
    viaRelay: boolean;
    traitChiVienPct: number;
  },
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const extraHops = Math.max(0, Math.floor(params.hops) - 1);
  const dangerSteps = Math.max(0, Math.floor(params.senderBandIndex) - 2);
  const raw =
    cfg.chiVien.baseChancePct -
    cfg.chiVien.perExtraHopPct * extraHops -
    cfg.chiVien.perDangerBandPct * dangerSteps +
    (params.viaRelay ? cfg.chiVien.relayBonusPct : 0) +
    (Number.isFinite(params.traitChiVienPct) ? params.traitChiVienPct : 0);
  return clamp(Math.round(raw * 100) / 100, 0, 100);
}

/**
 * CAPITAL-1a + CV-MID-a ITEM 0: computes a sender's chi viện keep threshold.
 * Uses `life.chiVienKeepPct` when set by the daily update, else `cfg.chiVien.keepPct`.
 * Scaled capitals use their UNSCALED cap so they keep sending chi viện normally.
 */
export function getChiVienKeepThreshold(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const cap = Math.max(1, getBaseGarrisonCap(life, baseType, cfg));
  const keepCap = isCapitalScaled(life, baseType, cfg)
    ? Math.max(1, getBaseUnscaledGarrisonCap(life, baseType, cfg))
    : cap;
  const effectiveKeepPct =
    typeof life.chiVienKeepPct === 'number' && Number.isFinite(life.chiVienKeepPct)
      ? clamp(life.chiVienKeepPct, 0, 100)
      : cfg.chiVien.keepPct;
  return (keepCap * effectiveKeepPct) / 100;
}

/**
 * CV-MID-a ITEM 0: minimum GEAR a sender must keep for ONE patrol
 * (consults BR-10 force commit patrol allocation; fallback: 1 GEAR).
 */
export function computeChiVienPatrolMinGear(
  pilot: Pick<PilotAccount, 'baseStates'>,
  senderId: string,
  senderLife: BaseLifeState,
  senderBaseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  forceCommitCfg?: Partial<ForceCommitConfig> | null
): number {
  const fcCfg = sanitizeForceCommitConfig(forceCommitCfg);
  if (!fcCfg.switchOn || !senderLife.patrolSquad) {
    return 1;
  }
  const keepCap = isCapitalScaled(senderLife, senderBaseType, cfg)
    ? Math.max(1, getBaseUnscaledGarrisonCap(senderLife, senderBaseType, cfg))
    : Math.max(1, getBaseGarrisonCap(senderLife, senderBaseType, cfg));
  const ready = Math.max(0, Math.floor(senderLife.garrison.ready));
  const { pct: garrisonPatrolPct } = getEffectiveForceCommitPct(
    pilot as PilotAccount,
    senderId,
    'garrison',
    'patrol',
    fcCfg
  );
  if (garrisonPatrolPct <= 0) return 1;
  const basis = Math.min(ready, keepCap);
  return Math.max(1, Math.ceil((basis * garrisonPatrolPct) / 100));
}

/**
 * Finds eligible chi viện senders for `sideFaction` ('allied' or 'hostile')
 * within 1 hop (same-faction capitals up to capitalMaxHops, default 2):
 * same faction, not under attack, ready > home keep reserve.
 * send = floor((ready - keep) * sendPct / 100) (min 1 if ready - keep >= 1).
 */
export function getChiVienCandidates(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetSectorId: string,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  sideFaction: Exclude<BaseFaction, 'neutral'> = 'allied',
  forceCommitCfg?: Partial<ForceCommitConfig> | null
): ChiVienCandidate[] {
  const targetNode = getMapNodeById(targetSectorId);
  if (!targetNode) return [];

  const capitalMaxHops = Math.max(1, Math.floor(cfg.chiVien.capitalHops));
  const hopMap = new Map<string, { hops: number; viaRelay: boolean }>();
  const targetIsRelay = targetNode.baseType === 'relay';

  // Hop 1: direct neighbours of targetSectorId
  const hop1Ids = neighbours(targetSectorId);
  for (const nid of hop1Ids) {
    if (nid === targetSectorId) continue;
    const node = getMapNodeById(nid);
    if (!node) continue;
    hopMap.set(nid, {
      hops: 1,
      viaRelay: targetIsRelay || node.baseType === 'relay',
    });
  }

  // Hop 2..capitalMaxHops: same-faction capitals only
  if (capitalMaxHops >= 2) {
    let frontier = hop1Ids.filter((id) => id !== targetSectorId);
    for (let hop = 2; hop <= capitalMaxHops; hop++) {
      const nextFrontier: string[] = [];
      for (const midId of frontier) {
        const midNode = getMapNodeById(midId);
        const midViaRelay =
          (hopMap.get(midId)?.viaRelay ?? false) ||
          (midNode?.baseType === 'relay' &&
            getSectorFaction(pilot, midId) === sideFaction);
        for (const nextId of neighbours(midId)) {
          if (nextId === targetSectorId) continue;
          const nextNode = getMapNodeById(nextId);
          if (!nextNode) continue;
          const existing = hopMap.get(nextId);
          const candidateViaRelay = midViaRelay || nextNode.baseType === 'relay';
          if (!existing) {
            hopMap.set(nextId, { hops: hop, viaRelay: candidateViaRelay });
            nextFrontier.push(nextId);
          } else if (existing.hops === hop && candidateViaRelay && !existing.viaRelay) {
            hopMap.set(nextId, { hops: hop, viaRelay: true });
          }
        }
      }
      frontier = nextFrontier;
    }
  }

  const out: ChiVienCandidate[] = [];
  for (const [senderId, info] of hopMap.entries()) {
    const senderNode = getMapNodeById(senderId);
    if (!senderNode) continue;
    if (info.hops > 1 && senderNode.baseType !== 'capital') continue;
    if (getSectorFaction(pilot, senderId) !== sideFaction) continue;

    const senderBase = pilot.baseStates?.[senderId];
    const senderLife = senderBase?.life;
    if (!senderBase || !senderLife || senderBase.underAttack) continue;

    const mods = getBaseModifiers(
      {
        baseType: senderNode.baseType,
        tier: senderLife.tier,
        traits: senderLife.traits,
        buildings: toCompletedBuildingInputs(senderLife.buildings),
        pop: senderLife.pop,
        effects: senderLife.effectRows,
        mkFloor: senderLife.mkFloor,
        capitalScaled: senderLife.capitalScaled,
      },
      cfg
    );
    const keepThreshold = getChiVienKeepThreshold(
      senderLife,
      senderNode.baseType,
      cfg
    );
    const patrolMinGear = computeChiVienPatrolMinGear(
      pilot,
      senderId,
      senderLife,
      senderNode.baseType,
      cfg,
      forceCommitCfg
    );
    const keep = Math.max(Math.ceil(keepThreshold), patrolMinGear);
    const ready = Math.max(0, Math.floor(senderLife.garrison.ready));
    const available = Math.max(0, ready - keep);
    if (available <= 0) continue;

    let send = Math.floor((available * cfg.chiVien.sendPct) / 100);
    if (send < 1 && available >= 1) send = 1;
    send = Math.min(available, send);
    if (send <= 0) continue;

    const bandIndex = getSecurityBand(senderLife.score, cfg).index;
    const chancePct = computeChiVienChancePct(
      {
        hops: info.hops,
        senderBandIndex: bandIndex,
        viaRelay: info.viaRelay,
        traitChiVienPct: mods.chiVienPct,
      },
      cfg
    );

    out.push({
      id: senderId,
      hops: info.hops,
      viaRelay: info.viaRelay,
      send,
      chancePct,
      tier: mods.effectiveTier,
    });
  }

  out.sort((a, b) => a.hops - b.hops || a.id.localeCompare(b.id));
  return out;
}

/**
 * Rolls chi viện arrival once per eligible neighbouring sender at battle init.
 * Senders that miss start arrival roll `lateChancePct` to arrive at round R
 * in [lateMinRound, lateMaxRound] (skipped completely when lateChancePct === 0).
 */
export function rollChiVienForBattle(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetSectorId: string,
  cfg: BaseLifeConfig,
  rng: () => number = Math.random,
  opts?: {
    side?: 'ally' | 'enemy';
    forceCommitCfg?: Partial<ForceCommitConfig> | null;
  }
): ChiVienRollResult {
  if (!cfg.switches.life || !cfg.switches.chiVien) {
    return { entries: [], arrivedBySender: [], lateBySender: [] };
  }
  const side: 'ally' | 'enemy' = opts?.side ?? 'ally';
  const sideFaction: Exclude<BaseFaction, 'neutral'> =
    side === 'enemy' ? 'hostile' : 'allied';
  const candidates = getChiVienCandidates(
    pilot,
    targetSectorId,
    cfg,
    sideFaction,
    opts?.forceCommitCfg
  );
  const entries: BattleChiVienEntry[] = [];
  const arrivedBySender: Array<{
    id: string;
    count: number;
    tier: number;
    side: 'ally' | 'enemy';
  }> = [];
  const lateBySender: ChiVienLateSender[] = [];

  const lateChancePct = clamp(cfg.chiVien.lateChancePct ?? 0, 0, 100);
  const lateMinRound = Math.max(2, Math.floor(cfg.chiVien.lateMinRound ?? 2));
  const lateMaxRound = Math.max(
    lateMinRound,
    Math.floor(cfg.chiVien.lateMaxRound ?? 5)
  );

  for (const c of candidates) {
    const arrivedStart = c.chancePct > 0 && rng() * 100 < c.chancePct;
    if (arrivedStart) {
      entries.push({ id: c.id, n: c.send, arrived: true, side, arriveRound: 1 });
      arrivedBySender.push({ id: c.id, count: c.send, tier: c.tier, side });
      continue;
    }

    if (lateChancePct > 0 && rng() * 100 < lateChancePct) {
      const span = lateMaxRound - lateMinRound + 1;
      const arriveRound = lateMinRound + Math.floor(rng() * span);
      entries.push({
        id: c.id,
        n: c.send,
        arrived: false,
        side,
        arriveRound,
      });
      lateBySender.push({
        id: c.id,
        count: c.send,
        tier: c.tier,
        side,
        arriveRound,
      });
    } else {
      entries.push({ id: c.id, n: c.send, arrived: false, side });
    }
  }
  return { entries, arrivedBySender, lateBySender };
}

/**
 * Provider registered with LIFE-3 (`baseClashes.ts`) so auto-resolved expired raids
 * include arrived chi viện power from neighbouring allied bases.
 */
export function computeChiVienAutoPower(
  pilot: PilotAccount,
  targetSectorId: string,
  cfg: BaseLifeConfig,
  rng: () => number
): number {
  if (!cfg.switches.life || !cfg.switches.chiVien) return 0;
  const rolled = rollChiVienForBattle(pilot, targetSectorId, cfg, rng);
  let bonusPower = 0;
  for (const arrived of rolled.arrivedBySender) {
    const node = getMapNodeById(arrived.id);
    const life = pilot.baseStates?.[arrived.id]?.life;
    const mods = life
      ? getBaseModifiers(
          {
            baseType: node?.baseType ?? 'outpost',
            tier: life.tier,
            traits: life.traits,
            buildings: toCompletedBuildingInputs(life.buildings),
            pop: life.pop,
            effects: life.effectRows,
            mkFloor: life.mkFloor,
            capitalScaled: life.capitalScaled,
          },
          cfg
        )
      : null;
    const defMult = 1 + (mods?.defPct ?? 0) / 100;
    bonusPower += arrived.count * 10 * defMult;
  }
  return Math.max(0, Math.round(bonusPower * 100) / 100);
}

registerChiVienAutoPowerProvider(computeChiVienAutoPower);

function deductFromPools(
  garrison: BaseLifeGarrisonState,
  support: BaseLifeGarrisonState,
  count: number,
  damageUntilDay: number | null
): {
  garrison: BaseLifeGarrisonState;
  support: BaseLifeGarrisonState;
  affected: number;
} {
  let remaining = Math.max(0, Math.floor(count));
  if (remaining === 0) {
    return { garrison, support, affected: 0 };
  }

  const fromGarrison = Math.min(garrison.ready, remaining);
  remaining -= fromGarrison;
  const fromSupport = Math.min(support.ready, remaining);
  remaining -= fromSupport;

  const nextGarrison: BaseLifeGarrisonState =
    fromGarrison > 0
      ? {
          ready: garrison.ready - fromGarrison,
          damagedUntil:
            damageUntilDay !== null
              ? [
                  ...garrison.damagedUntil,
                  ...Array<number>(fromGarrison).fill(damageUntilDay),
                ]
              : garrison.damagedUntil,
        }
      : garrison;

  const nextSupport: BaseLifeGarrisonState =
    fromSupport > 0
      ? {
          ready: support.ready - fromSupport,
          damagedUntil:
            damageUntilDay !== null
              ? [
                  ...support.damagedUntil,
                  ...Array<number>(fromSupport).fill(damageUntilDay),
                ]
              : support.damagedUntil,
        }
      : support;

  return {
    garrison: nextGarrison,
    support: nextSupport,
    affected: fromGarrison + fromSupport,
  };
}

function deductFromSinglePool(
  pool: BaseLifeGarrisonState,
  count: number,
  damageUntilDay: number | null
): { pool: BaseLifeGarrisonState; affected: number } {
  const remaining = Math.max(0, Math.floor(count));
  if (remaining === 0) return { pool, affected: 0 };
  const take = Math.min(Math.max(0, Math.floor(pool.ready)), remaining);
  if (take <= 0) return { pool, affected: 0 };
  return {
    pool: {
      ready: pool.ready - take,
      damagedUntil:
        damageUntilDay !== null
          ? [...pool.damagedUntil, ...Array<number>(take).fill(damageUntilDay)]
          : pool.damagedUntil,
    },
    affected: take,
  };
}

/**
 * Post-battle LIFE-4 / BR-10 accounting:
 * - Releases battle reservations (`forceRef`) back to `ready` before applying casualties.
 * - Per `(unit.garrisonFrom, unit.side, unit.forceGroup)`: applies dead/damaged/fees using
 *   the same rules as today across all 4 groups (`local`, `garrison`, `orbital`, `patrol`)
 *   and legacy untagged garrison/support pools, for both allied and enemy sides.
 */
export function applyPostBattleGarrisonConsequences(
  pilot: PilotAccount,
  units: readonly CombatUnit[],
  sectorId: string,
  battleKind: BattleKind,
  won: boolean,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  sourceId?: string,
  baseBuffsCfg?: Partial<import('../types/game').BaseBuffsConfig> | null,
  forceRef?: string,
  gearRecoveryCfg?: Partial<GearRecoveryConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): PilotAccount {
  const releasedPilot = forceRef ? releaseBaseGear(pilot, forceRef) : pilot;
  if (!cfg.switches.life) return releasedPilot;

  const recoveryCfg = sanitizeGearRecoveryConfig(gearRecoveryCfg);

  interface BucketCounts {
    sourceId: string;
    side: 'ally' | 'enemy';
    forceGroup?: ForceCommitGroupId;
    dead: number;
    alive: number;
    spareDead: number;
    spareAlive: number;
  }
  const countsByKey = new Map<string, BucketCounts>();
  for (const u of units) {
    if (!u.garrisonFrom || u.forceGroup === 'royal' || u.forceGroup === 'fleet') continue;
    const key = `${u.side}::${u.garrisonFrom}::${u.forceGroup ?? ''}`;
    const entry = countsByKey.get(key) ?? {
      sourceId: u.garrisonFrom,
      side: u.side,
      forceGroup: u.forceGroup,
      dead: 0,
      alive: 0,
      spareDead: 0,
      spareAlive: 0,
    };
    if (u.spare) {
      if (u.alive) {
        entry.spareAlive += 1;
      } else {
        entry.spareDead += 1;
      }
    } else if (u.alive) {
      entry.alive += 1;
    } else {
      entry.dead += 1;
    }
    countsByKey.set(key, entry);
  }

  const safeDay = Math.max(0, Math.floor(releasedPilot.worldClock?.worldDay ?? 0));
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...releasedPilot.baseStates,
  };
  let baseChanged = false;
  let totalLost = 0;
  let totalDamaged = 0;
  let totalRepairPaid = 0;
  const countsBySource = new Map<string, { dead: number; alive: number }>();

  for (const bucket of countsByKey.values()) {
    const srcId = bucket.sourceId;
    if (bucket.side === 'ally') {
      const prev = countsBySource.get(srcId) ?? { dead: 0, alive: 0 };
      prev.dead += bucket.dead + bucket.spareDead;
      prev.alive += bucket.alive + bucket.spareAlive;
      countsBySource.set(srcId, prev);
    }

    const bs = nextBaseStates[srcId];
    const life = bs?.life;
    if (!bs || !life) continue;

    const node = getMapNodeById(srcId);
    const mods = getBaseModifiers(
      {
        baseType: node?.baseType ?? 'outpost',
        ...(node?.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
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

    const baseRepairDays = recoveryCfg.switchOn
      ? recoveryCfg.repairDays
      : cfg.garrison.repairDays;
    const garrisonRepairPct = mods.extra.garrisonRepairPct ?? 0;
    const sideFaction = bucket.side === 'ally' ? 'allied' : 'hostile';
    const nationRepairPct = getNationBuffsRepairTimePct(
      releasedPilot,
      srcId,
      sideFaction,
      nationBuffsCfg
    );
    const effectiveRepairDays = computeEffectiveGearRepairDays(
      baseRepairDays,
      mods.repairDaysMinus,
      garrisonRepairPct,
      nationRepairPct,
      nationBuffsCfg
    );
    const repairUntilDay = safeDay + effectiveRepairDays;
    const restUntilDay = safeDay + recoveryCfg.pilotRestDays;
    const feePerUnit = Math.max(
      0,
      Math.round(
        mods.repairFeePct !== 0
          ? applyReductionFloor(
              cfg.garrison.repairFee,
              mods.repairFeePct,
              nationBuffsCfg
            )
          : cfg.garrison.repairFee
      )
    );

    const sideWon = bucket.side === 'ally' ? won : !won;
    let nextLife: BaseLifeState = life;
    let nextFund = life.fund;
    let lostHere = 0;
    let damagedHere = 0;
    let paidHere = 0;

    if (recoveryCfg.switchOn) {
      // BR-11: Pilot always escapes (won AND lost battles). Every destroyed regular GEAR enters
      // parallel repair + pilot rest; destroyed spare GEAR occupies its spare slot for effectiveRepairDays (no pilot rest).
      if (bucket.dead > 0) {
        if (bucket.forceGroup) {
          const grp = bucket.forceGroup;
          const res = recordDestroyedInPool(
            getBaseGroupPool(nextLife, grp),
            bucket.dead,
            repairUntilDay,
            restUntilDay
          );
          if (res.affected > 0) {
            nextLife = setBaseGroupPool(nextLife, grp, res.pool);
            damagedHere += res.affected;
          }
        } else {
          let rem = bucket.dead;
          const garRes = recordDestroyedInPool(
            nextLife.garrison,
            rem,
            repairUntilDay,
            restUntilDay
          );
          rem -= garRes.affected;
          const supRes =
            rem > 0
              ? recordDestroyedInPool(
                  nextLife.support,
                  rem,
                  repairUntilDay,
                  restUntilDay
                )
              : { pool: nextLife.support, affected: 0 };
          const affected = garRes.affected + supRes.affected;
          if (affected > 0) {
            nextLife = {
              ...nextLife,
              garrison: garRes.pool,
              support: supRes.pool,
            };
            damagedHere += affected;
          }
        }
      }

      if (bucket.spareDead > 0) {
        const nextSpareDamaged = recordDestroyedSpares(
          nextLife.spareDamagedUntil,
          bucket.spareDead,
          repairUntilDay
        );
        nextLife = {
          ...nextLife,
          ...(nextSpareDamaged ? { spareDamagedUntil: nextSpareDamaged } : {}),
        };
        damagedHere += bucket.spareDead;
      }

      if (damagedHere > 0) {
        const totalFee = damagedHere * feePerUnit;
        const paid = Math.min(Math.max(0, nextFund), totalFee);
        nextFund = Math.max(0, nextFund - totalFee);
        paidHere += paid;
        if (nextFund !== nextLife.fund) {
          nextLife = { ...nextLife, fund: nextFund };
        }
      }
    } else if (bucket.forceGroup) {
      const grp = bucket.forceGroup;
      let pool = getBaseGroupPool(nextLife, grp);
      if (!sideWon) {
        if (bucket.dead > 0) {
          const deadRes = deductFromSinglePool(pool, bucket.dead, null);
          pool = deadRes.pool;
          lostHere += deadRes.affected;
        }
        if (
          battleKind === 'defend' &&
          srcId === sectorId &&
          bucket.alive > 0
        ) {
          const survRes = deductFromSinglePool(
            pool,
            bucket.alive,
            repairUntilDay
          );
          pool = survRes.pool;
          damagedHere += survRes.affected;
        }
      } else if (bucket.dead > 0) {
        const dmgRes = deductFromSinglePool(pool, bucket.dead, repairUntilDay);
        pool = dmgRes.pool;
        damagedHere += dmgRes.affected;
        const totalFee = dmgRes.affected * feePerUnit;
        const paid = Math.min(Math.max(0, nextFund), totalFee);
        nextFund = Math.max(0, nextFund - totalFee);
        paidHere += paid;
      }
      if (pool !== getBaseGroupPool(nextLife, grp) || nextFund !== life.fund) {
        nextLife = {
          ...setBaseGroupPool(nextLife, grp, pool),
          fund: nextFund,
        };
      }
    } else {
      let nextGarrison = nextLife.garrison;
      let nextSupport = nextLife.support;
      if (!sideWon) {
        if (bucket.dead > 0) {
          const deadRes = deductFromPools(
            nextGarrison,
            nextSupport,
            bucket.dead,
            null
          );
          nextGarrison = deadRes.garrison;
          nextSupport = deadRes.support;
          lostHere += deadRes.affected;
        }
        if (
          battleKind === 'defend' &&
          srcId === sectorId &&
          bucket.alive > 0
        ) {
          const survRes = deductFromPools(
            nextGarrison,
            nextSupport,
            bucket.alive,
            repairUntilDay
          );
          nextGarrison = survRes.garrison;
          nextSupport = survRes.support;
          damagedHere += survRes.affected;
        }
      } else if (bucket.dead > 0) {
        const dmgRes = deductFromPools(
          nextGarrison,
          nextSupport,
          bucket.dead,
          repairUntilDay
        );
        nextGarrison = dmgRes.garrison;
        nextSupport = dmgRes.support;
        damagedHere += dmgRes.affected;
        const totalFee = dmgRes.affected * feePerUnit;
        const paid = Math.min(Math.max(0, nextFund), totalFee);
        nextFund = Math.max(0, nextFund - totalFee);
        paidHere += paid;
      }
      if (
        nextGarrison !== nextLife.garrison ||
        nextSupport !== nextLife.support ||
        nextFund !== life.fund
      ) {
        nextLife = {
          ...nextLife,
          fund: nextFund,
          garrison: nextGarrison,
          support: nextSupport,
        };
      }
    }

    if (bucket.side === 'ally') {
      totalLost += lostHere;
      totalDamaged += damagedHere;
      totalRepairPaid += paidHere;
    }

    if (nextLife !== life) {
      nextBaseStates[srcId] = {
        ...bs,
        life: nextLife,
      };
      baseChanged = true;
    }
  }

  let updatedPilot: PilotAccount = baseChanged
    ? { ...releasedPilot, baseStates: nextBaseStates }
    : releasedPilot;

  // Apply battle security event (v2: count in secMonth; v1: jump score) when switches.security is ON
  if (cfg.switches.security) {
    if (isSecurityV2Enabled(cfg)) {
      const ourGearCount = Math.max(
        1,
        units.filter((u) => u.side === 'ally' && !u.isStructure && !u.archetype)
          .length
      );
      const sectorFaction = getSectorFaction(updatedPilot, sectorId);
      if (sectorFaction === 'allied') {
        if (battleKind === 'patrol') {
          updatedPilot = recordSecurityEvent(
            updatedPilot,
            sectorId,
            {
              patrolSorties: ourGearCount,
              ...(won ? { wins: 1 } : { lost: 1 }),
            },
            cfg
          );
        } else if (battleKind === 'event' && isPirateIncidentId(sourceId)) {
          updatedPilot = recordSecurityEvent(
            updatedPilot,
            sectorId,
            {
              pirateSorties: ourGearCount,
              ...(won ? { wins: 1 } : { lost: 1 }),
            },
            cfg
          );
        } else if (battleKind === 'defend') {
          updatedPilot = applySecurityJump(
            updatedPilot,
            sectorId,
            won ? 'wonDefend' : 'lostBattle',
            cfg,
            ourGearCount
          );
        } else if (battleKind === 'mission') {
          if (!won) {
            updatedPilot = applySecurityJump(
              updatedPilot,
              sectorId,
              'lostBattle',
              cfg,
              ourGearCount
            );
          }
        } else {
          updatedPilot = recordSecurityEvent(
            updatedPilot,
            sectorId,
            won ? { wins: 1 } : { lost: 1 },
            cfg
          );
        }
      } else if (sectorFaction === 'hostile') {
        // Mirror for enemy-held base: player win = enemy loss, player loss = enemy win
        updatedPilot = recordSecurityEvent(
          updatedPilot,
          sectorId,
          won ? { lost: 1 } : { wins: 1 },
          cfg
        );
      }
    } else if (!won) {
      updatedPilot = applySecurityJump(
        updatedPilot,
        sectorId,
        'lostBattle',
        cfg
      );
    } else if (battleKind === 'defend') {
      updatedPilot = applySecurityJump(
        updatedPilot,
        sectorId,
        'wonDefend',
        cfg
      );
    }
  }

  // Emit capped garrison news line when tagged units participated
  if (countsBySource.size > 0) {
    const entry: WorldNewsEntry = {
      day: safeDay,
      kind: 'garrison',
      sectorId,
      params: {
        won,
        lost: totalLost,
        damaged: totalDamaged,
        repairPaid: totalRepairPaid,
      },
    };
    const newsCap = Math.max(0, Math.floor(cfg.newsSize));
    const combined = [...(updatedPilot.worldNews ?? []), entry];
    const capped =
      newsCap === 0
        ? []
        : combined.length > newsCap
          ? combined.slice(combined.length - newsCap)
          : combined;
    updatedPilot = {
      ...updatedPilot,
      worldNews: capped,
    };
  }

  // BR-5 ITEM 2: Chi viện deliveries to an allied base grant B4 Tiếp tế
  let chiVienSenders = 0;
  for (const srcId of countsBySource.keys()) {
    if (srcId !== sectorId) {
      chiVienSenders += 1;
    }
  }
  if (
    chiVienSenders > 0 &&
    updatedPilot.baseStates?.[sectorId]?.faction === 'allied'
  ) {
    updatedPilot = addBaseBuffEvent(
      updatedPilot,
      sectorId,
      { type: 'chi_vien', count: chiVienSenders },
      safeDay,
      baseBuffsCfg as import('../types/game').BaseBuffsConfig | null | undefined,
      undefined,
      nationBuffsCfg
    );
  }

  return updatedPilot;
}
