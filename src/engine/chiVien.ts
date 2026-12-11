import { getMapNodeById } from '../data/maps';
import type {
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseRuntimeState,
  BattleChiVienEntry,
  BattleKind,
  CombatUnit,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { registerChiVienAutoPowerProvider } from './baseClashes';
import {
  applySecurityJump,
  getSecurityBand,
  isSecurityV2Enabled,
  recordSecurityEvent,
} from './baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getSectorFaction, neighbours } from './frontline';
import { addBaseBuffEvent } from './baseBuffs';
import { isPirateIncidentId } from './pirates';

export interface ChiVienCandidate {
  id: string;
  hops: number;
  viaRelay: boolean;
  send: number;
  chancePct: number;
  tier: number;
}

export interface ChiVienRollResult {
  entries: BattleChiVienEntry[];
  arrivedBySender: Array<{ id: string; count: number; tier: number }>;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.doneDay !== null && b.doneDay !== undefined) continue;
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
 * Finds eligible allied chi viện senders within 1 hop (allied capitals up to capitalMaxHops, default 2):
 * allied, not under attack, ready > keepPct of garrison cap.
 */
export function getChiVienCandidates(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetSectorId: string,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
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

  // Hop 2..capitalMaxHops: allied capitals only
  if (capitalMaxHops >= 2) {
    let frontier = hop1Ids.filter((id) => id !== targetSectorId);
    for (let hop = 2; hop <= capitalMaxHops; hop++) {
      const nextFrontier: string[] = [];
      for (const midId of frontier) {
        const midNode = getMapNodeById(midId);
        const midViaRelay =
          (hopMap.get(midId)?.viaRelay ?? false) ||
          (midNode?.baseType === 'relay' &&
            getSectorFaction(pilot, midId) === 'allied');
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
    if (getSectorFaction(pilot, senderId) !== 'allied') continue;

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
      },
      cfg
    );
    const tierIdx = clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1;
    const tierRow = cfg.tiers[tierIdx] ?? cfg.tiers[0];
    const garrisonCapPct = mods.extra.garrisonCapPct ?? 0;
    const scaledTierCap =
      garrisonCapPct !== 0
        ? Math.round(tierRow.garrisonCap * Math.max(0, 1 + garrisonCapPct / 100))
        : tierRow.garrisonCap;
    const cap = Math.max(1, scaledTierCap + Math.round(mods.garrisonCapPlus));
    const ready = Math.max(0, Math.floor(senderLife.garrison.ready));
    const keepThreshold = (cap * cfg.chiVien.keepPct) / 100;
    if (ready <= keepThreshold) continue;

    let send = Math.floor((ready * cfg.chiVien.sendPct) / 100);
    if (send < 1 && ready >= 2) send = 1;
    send = Math.min(ready, send);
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
 */
export function rollChiVienForBattle(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetSectorId: string,
  cfg: BaseLifeConfig,
  rng: () => number = Math.random
): ChiVienRollResult {
  if (!cfg.switches.life || !cfg.switches.chiVien) {
    return { entries: [], arrivedBySender: [] };
  }
  const candidates = getChiVienCandidates(pilot, targetSectorId, cfg);
  const entries: BattleChiVienEntry[] = [];
  const arrivedBySender: Array<{ id: string; count: number; tier: number }> = [];

  for (const c of candidates) {
    const arrived = c.chancePct > 0 && rng() * 100 < c.chancePct;
    entries.push({ id: c.id, n: c.send, arrived });
    if (arrived) {
      arrivedBySender.push({ id: c.id, count: c.send, tier: c.tier });
    }
  }
  return { entries, arrivedBySender };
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

/**
 * Post-battle LIFE-4 accounting (ITEM 3):
 * - Per `unit.garrisonFrom` source id, count dead & surviving tagged allied units.
 * - Battle LOST: dead units removed from ready; in 'defend' battles, surviving joined units
 *   of the defended base also become damaged (`day + repairDays - repairDaysMinus`).
 * - Battle WON: dead units become damaged (`day + repairDays - repairDaysMinus`), and each
 *   pays `repairFee * (1 + repairFeePct/100)` from that base's `fund` (floored at 0).
 * - Applies `lostBattle` (on defeat) or `wonDefend` (on defend victory) security jump.
 * - Appends a capped `'garrison'` news entry when tagged units participated or suffered losses.
 */
export function applyPostBattleGarrisonConsequences(
  pilot: PilotAccount,
  units: readonly CombatUnit[],
  sectorId: string,
  battleKind: BattleKind,
  won: boolean,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  sourceId?: string,
  baseBuffsCfg?: Partial<import('../types/game').BaseBuffsConfig> | null
): PilotAccount {
  if (!cfg.switches.life) return pilot;

  const countsBySource = new Map<string, { dead: number; alive: number }>();
  for (const u of units) {
    if (u.side !== 'ally' || !u.garrisonFrom) continue;
    const entry = countsBySource.get(u.garrisonFrom) ?? { dead: 0, alive: 0 };
    if (u.alive) {
      entry.alive += 1;
    } else {
      entry.dead += 1;
    }
    countsBySource.set(u.garrisonFrom, entry);
  }

  const safeDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  let baseChanged = false;
  let totalLost = 0;
  let totalDamaged = 0;
  let totalRepairPaid = 0;

  for (const [sourceId, counts] of countsBySource.entries()) {
    const bs = nextBaseStates[sourceId];
    const life = bs?.life;
    if (!bs || !life) continue;

    const node = getMapNodeById(sourceId);
    const mods = getBaseModifiers(
      {
        baseType: node?.baseType ?? 'outpost',
        tier: life.tier,
        traits: life.traits,
        buildings: toCompletedBuildingInputs(life.buildings),
        pop: life.pop,
        effects: life.effectRows,
      },
      cfg
    );

    const rawRepairDays = Math.max(0, cfg.garrison.repairDays - mods.repairDaysMinus);
    const garrisonRepairPct = mods.extra.garrisonRepairPct ?? 0;
    const effectiveRepairDays =
      garrisonRepairPct !== 0
        ? Math.max(
            1,
            Math.round(rawRepairDays * Math.max(0, 1 - garrisonRepairPct / 100))
          )
        : Math.max(0, Math.round(rawRepairDays));
    const repairUntilDay = safeDay + effectiveRepairDays;
    const feePerUnit = Math.max(
      0,
      Math.round(cfg.garrison.repairFee * (1 + mods.repairFeePct / 100))
    );

    let nextGarrison = life.garrison;
    let nextSupport = life.support;
    let nextFund = life.fund;

    if (!won) {
      if (counts.dead > 0) {
        const deadRes = deductFromPools(
          nextGarrison,
          nextSupport,
          counts.dead,
          null
        );
        nextGarrison = deadRes.garrison;
        nextSupport = deadRes.support;
        totalLost += deadRes.affected;
      }
      if (
        battleKind === 'defend' &&
        sourceId === sectorId &&
        counts.alive > 0
      ) {
        const survRes = deductFromPools(
          nextGarrison,
          nextSupport,
          counts.alive,
          repairUntilDay
        );
        nextGarrison = survRes.garrison;
        nextSupport = survRes.support;
        totalDamaged += survRes.affected;
      }
    } else if (counts.dead > 0) {
      const dmgRes = deductFromPools(
        nextGarrison,
        nextSupport,
        counts.dead,
        repairUntilDay
      );
      nextGarrison = dmgRes.garrison;
      nextSupport = dmgRes.support;
      totalDamaged += dmgRes.affected;
      const totalFee = dmgRes.affected * feePerUnit;
      const paid = Math.min(Math.max(0, nextFund), totalFee);
      nextFund = Math.max(0, nextFund - totalFee);
      totalRepairPaid += paid;
    }

    if (
      nextGarrison !== life.garrison ||
      nextSupport !== life.support ||
      nextFund !== life.fund
    ) {
      nextBaseStates[sourceId] = {
        ...bs,
        life: {
          ...life,
          fund: nextFund,
          garrison: nextGarrison,
          support: nextSupport,
        },
      };
      baseChanged = true;
    }
  }

  let updatedPilot: PilotAccount = baseChanged
    ? { ...pilot, baseStates: nextBaseStates }
    : pilot;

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
      baseBuffsCfg as import('../types/game').BaseBuffsConfig | null | undefined
    );
  }

  return updatedPilot;
}
