import { describe, expect, it } from 'vitest';
import { getMapLanes, getMapNodeById, getMapNodes } from '../../data/maps';
import type { BaseLifeState, PilotAccount } from '../../types/game';
import {
  computeClashChancePct,
  getFrontierPairs,
  resolveClashesForDay,
} from '../baseClashes';
import {
  computeOwnerThreatDelta,
  initBaseLife,
  resolveVssSecurityScore,
  runLifeUpdate,
} from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  cloneBaseSiegeConfig,
  DEFAULT_BASE_SIEGE_CONFIG,
} from '../baseSiege';
import {
  getRevealedHiddenNodeIds,
  isHiddenIntelRevealed,
  isVisible,
  mergeVisibleUnlockedSectors,
  neighbours,
  visibleNodeIds,
} from '../frontline';
import { createFreshCampaignState } from '../migration';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 1000,
    supply: 80,
    score: 50,
    traits: [],
    fund: 50000,
    garrison: { ready: 2, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function findFrontierEdge(pilot: Pick<PilotAccount, 'baseStates'>): {
  alliedId: string;
  hostileId: string;
} {
  for (const lane of getMapLanes()) {
    const fA =
      pilot.baseStates?.[lane.from]?.faction ??
      getMapNodeById(lane.from)?.initialFaction;
    const fB =
      pilot.baseStates?.[lane.to]?.faction ??
      getMapNodeById(lane.to)?.initialFaction;
    if (fA === 'allied' && fB === 'hostile') {
      return { alliedId: lane.from, hostileId: lane.to };
    }
    if (fB === 'allied' && fA === 'hostile') {
      return { alliedId: lane.to, hostileId: lane.from };
    }
  }
  throw new Error('No frontier pair found on active map');
}

function clonePilotWithLife(
  basePilot: PilotAccount,
  overrides: Record<string, Partial<BaseLifeState>>
): PilotAccount {
  const baseStates: PilotAccount['baseStates'] = {};
  for (const [id, st] of Object.entries(basePilot.baseStates)) {
    const ov = overrides[id];
    baseStates[id] = {
      ...st,
      life: st.life
        ? {
            ...st.life,
            ...(ov ?? {}),
          }
        : ov
          ? makeLife(ov)
          : undefined,
    };
  }
  return {
    ...basePilot,
    baseStates,
  };
}

describe('TASK NAT-3c — Wire world effect keys (clashes, security, intel)', () => {
  it('1) pairTensionPct -20 lowers pair tension and clash chance (and empty rows preserve fixed-seed rolls)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    cfg.switches.clashes = true;
    const siegeCfg = cloneBaseSiegeConfig(DEFAULT_BASE_SIEGE_CONFIG);

    const fresh = createFreshCampaignState('ClashPilot', 'striker', mulberry32(11)).pilot;
    const seeded = initBaseLife(fresh, cfg, mulberry32(12), undefined, 1);
    const edge = findFrontierEdge(seeded);

    const basePilot = clonePilotWithLife(seeded, {
      [edge.alliedId]: { score: 80, effectRows: undefined },
      [edge.hostileId]: { score: 80, effectRows: undefined },
    });
    const calmedPilot = clonePilotWithLife(seeded, {
      [edge.alliedId]: {
        score: 80,
        effectRows: [{ src: 'manager:M18', key: 'pairTensionPct', value: -20 }],
      },
      [edge.hostileId]: { score: 80, effectRows: undefined },
    });

    const basePair = getFrontierPairs(basePilot, cfg).find(
      (p) => p.alliedId === edge.alliedId && p.hostileId === edge.hostileId
    );
    const calmedPair = getFrontierPairs(calmedPilot, cfg).find(
      (p) => p.alliedId === edge.alliedId && p.hostileId === edge.hostileId
    );

    expect(basePair?.tension).toBe(80);
    expect(calmedPair?.tension).toBe(64);
    expect(computeClashChancePct(calmedPair!.tension, cfg)).toBeLessThan(
      computeClashChancePct(basePair!.tension, cfg)
    );

    // No rows vs empty array: identical clash rolls for a fixed seed (no extra rng calls)
    const emptyRowsPilot = clonePilotWithLife(seeded, {
      [edge.alliedId]: { score: 80, effectRows: [] },
      [edge.hostileId]: { score: 80, effectRows: [] },
    });
    const runA = resolveClashesForDay(basePilot, cfg, 10, mulberry32(999), siegeCfg);
    const runB = resolveClashesForDay(emptyRowsPilot, cfg, 10, mulberry32(999), siegeCfg);
    expect(runB.clashesRolled).toBe(runA.clashesRolled);
    expect(runB.raidsTriggered).toBe(runA.raidsTriggered);
    expect(runB.skirmishesResolved).toBe(runA.skirmishesResolved);
    expect(runB.news).toEqual(runA.news);
  });

  it('2) raidChancePct 20 raises clash chance by +20 points (clamped 0-100) across both ends', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    cfg.switches.clashes = true;
    cfg.clashes.skirmishesPerUpdate = 10;
    const siegeCfg = cloneBaseSiegeConfig(DEFAULT_BASE_SIEGE_CONFIG);

    const baseChance = computeClashChancePct(60, cfg, 0);
    const boostedChance = computeClashChancePct(60, cfg, 20);
    expect(boostedChance).toBeCloseTo(Math.min(100, baseChance + 20), 6);
    expect(computeClashChancePct(100, cfg, 200)).toBe(100);
    expect(computeClashChancePct(10, cfg, -50)).toBe(0);

    // Below minBandKey normally has 0% chance; raidChancePct +20 (summed from both ends) raises it to 20%
    const fresh = createFreshCampaignState('RaidChancePilot', 'striker', mulberry32(21)).pilot;
    const seeded = initBaseLife(fresh, cfg, mulberry32(22), undefined, 1);
    const edge = findFrontierEdge(seeded);

    const allQuietOverrides: Record<string, Partial<BaseLifeState>> = {};
    for (const id of Object.keys(seeded.baseStates)) {
      allQuietOverrides[id] = { score: 10, effectRows: undefined };
    }
    const quietPilot = clonePilotWithLife(seeded, allQuietOverrides);
    const boostedPilot = clonePilotWithLife(seeded, {
      ...allQuietOverrides,
      [edge.alliedId]: {
        score: 10,
        effectRows: [{ src: 'manager:M18', key: 'raidChancePct', value: 12 }],
      },
      [edge.hostileId]: {
        score: 10,
        effectRows: [{ src: 'manager:enemy', key: 'raidChancePct', value: 8 }],
      },
    });

    // Roll value 0.15 (< 20%): 0% base does not trigger, +20% boosted triggers
    const quietRes = resolveClashesForDay(quietPilot, cfg, 10, () => 0.15, siegeCfg);
    const boostedRes = resolveClashesForDay(boostedPilot, cfg, 10, () => 0.15, siegeCfg);
    expect(quietRes.clashesRolled).toBe(0);
    expect(boostedRes.clashesRolled).toBe(1);
  });

  it('3) raidWarnDaysPlus 1 extends raid deadline by +1 day', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    cfg.switches.clashes = true;
    cfg.clashes.musterDays = 5;
    cfg.clashes.clashChanceAtMaxPct = 100;
    cfg.clashes.skirmishesPerUpdate = 10;
    const siegeCfg = cloneBaseSiegeConfig(DEFAULT_BASE_SIEGE_CONFIG);

    const fresh = createFreshCampaignState('WarnPilot', 'striker', mulberry32(31)).pilot;
    const seeded = initBaseLife(fresh, cfg, mulberry32(32), undefined, 1);
    const edge = findFrontierEdge(seeded);

    const onlyOneHotOverrides: Record<string, Partial<BaseLifeState>> = {};
    for (const id of Object.keys(seeded.baseStates)) {
      onlyOneHotOverrides[id] = { score: 0, effectRows: undefined };
    }
    onlyOneHotOverrides[edge.alliedId] = { score: 95, effectRows: undefined };
    onlyOneHotOverrides[edge.hostileId] = { score: 95, effectRows: undefined };

    const clearUnderAttack = (p: PilotAccount): PilotAccount => {
      const next: PilotAccount['baseStates'] = {};
      for (const [id, st] of Object.entries(p.baseStates)) {
        next[id] = {
          ...st,
          underAttack: false,
          raidDeadlineDay: undefined,
        };
      }
      return { ...p, baseStates: next };
    };

    const normalPilot = clearUnderAttack(
      clonePilotWithLife(seeded, onlyOneHotOverrides)
    );
    const warnedPilot = clearUnderAttack(
      clonePilotWithLife(seeded, {
        ...onlyOneHotOverrides,
        [edge.alliedId]: {
          score: 95,
          effectRows: [{ src: 'manager:M01', key: 'raidWarnDaysPlus', value: 1 }],
        },
      })
    );

    const day = 20;
    const normalRes = resolveClashesForDay(normalPilot, cfg, day, () => 0.01, siegeCfg);
    const warnedRes = resolveClashesForDay(warnedPilot, cfg, day, () => 0.01, siegeCfg);

    expect(normalRes.raidsTriggered).toBe(1);
    expect(warnedRes.raidsTriggered).toBe(1);
    expect(normalRes.pilot.baseStates[edge.alliedId].raidDeadlineDay).toBe(day + 5);
    expect(warnedRes.pilot.baseStates[edge.alliedId].raidDeadlineDay).toBe(day + 6);
  });

  it('4) securityOffset -10, securityCalmPct 20, and securityDeltaPerUpdate update allied & hostile scores as written', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    cfg.switches.traits = false;
    cfg.switches.buildings = false;

    const fresh = createFreshCampaignState('SecPilot', 'striker', mulberry32(41)).pilot;
    const seeded = initBaseLife(fresh, cfg, mulberry32(42), undefined, 1);
    const nonCapitalAllied = getMapNodes().find(
      (n) =>
        seeded.baseStates[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital'
    );
    const nonCapitalHostile = getMapNodes().find(
      (n) =>
        seeded.baseStates[n.id]?.faction === 'hostile' &&
        n.baseType !== 'capital'
    );
    expect(nonCapitalAllied).toBeTruthy();
    expect(nonCapitalHostile).toBeTruthy();

    const life = makeLife({
      score: 50,
      supply: cfg.security.supplyGoodAt,
      garrison: { ready: 4, damagedUntil: [] },
    });

    // Calm terms x (1 + 20/100)
    const baseDelta = computeOwnerThreatDelta(
      seeded,
      nonCapitalAllied!.id,
      'allied',
      life,
      0,
      cfg
    );
    const calmDelta = computeOwnerThreatDelta(
      seeded,
      nonCapitalAllied!.id,
      'allied',
      life,
      0,
      cfg,
      { securityCalmPct: 20 }
    );
    const expectedCalmTerms =
      life.garrison.ready * cfg.security.calmPerGarrisonGear +
      cfg.security.supplyGoodCalm;
    expect(calmDelta).toBeCloseTo(baseDelta - expectedCalmTerms * 0.2, 6);

    // + securityDeltaPerUpdate added to delta
    const deltaPlus = computeOwnerThreatDelta(
      seeded,
      nonCapitalAllied!.id,
      'allied',
      life,
      0,
      cfg,
      { securityDeltaPerUpdate: -3 }
    );
    expect(deltaPlus).toBeCloseTo(baseDelta - 3, 6);

    // securityOffset -10: allied VSS score drops by 10; hostile owner threat drops by 10 (VSS score rises by 10 -> helps enemy)
    const alliedBaseScore = resolveVssSecurityScore(
      seeded,
      nonCapitalAllied!.id,
      nonCapitalAllied!.baseType,
      life,
      0,
      cfg,
      false
    );
    const alliedOffsetScore = resolveVssSecurityScore(
      seeded,
      nonCapitalAllied!.id,
      nonCapitalAllied!.baseType,
      life,
      0,
      cfg,
      false,
      { securityOffset: -10 }
    );
    expect(alliedOffsetScore).toBeCloseTo(
      Math.max(0, alliedBaseScore - 10),
      2
    );

    const hostileBaseScore = resolveVssSecurityScore(
      seeded,
      nonCapitalHostile!.id,
      nonCapitalHostile!.baseType,
      life,
      0,
      cfg,
      false
    );
    const hostileOffsetScore = resolveVssSecurityScore(
      seeded,
      nonCapitalHostile!.id,
      nonCapitalHostile!.baseType,
      life,
      0,
      cfg,
      false,
      { securityOffset: -10 }
    );
    expect(hostileOffsetScore).toBeCloseTo(
      Math.min(100, hostileBaseScore + 10),
      2
    );

    // End-to-end check through runLifeUpdate with cached effectRows
    const pilotPlain = clonePilotWithLife(seeded, {
      [nonCapitalAllied!.id]: {
        score: 50,
        supply: cfg.security.supplyGoodAt,
        garrison: { ready: 4, damagedUntil: [] },
        effectRows: undefined,
      },
    });
    const pilotWithEffects = clonePilotWithLife(seeded, {
      [nonCapitalAllied!.id]: {
        score: 50,
        supply: cfg.security.supplyGoodAt,
        garrison: { ready: 4, damagedUntil: [] },
        effectRows: [
          { src: 'manager:M19', key: 'securityCalmPct', value: 20 },
          { src: 'manager:M20', key: 'securityOffset', value: -10 },
        ],
      },
    });
    const updPlain = runLifeUpdate(pilotPlain, cfg, 2, mulberry32(43));
    const updEffects = runLifeUpdate(pilotWithEffects, cfg, 2, mulberry32(43));
    expect(updEffects.pilot.baseStates[nonCapitalAllied!.id].life!.score).toBeLessThan(
      updPlain.pilot.baseStates[nonCapitalAllied!.id].life!.score
    );
  });

  it('5) intelRangePlus 1 makes a 2-hop node visible and revealHidden 1 reveals hiddenFromIntel in range', () => {
    const fresh = createFreshCampaignState('IntelPilot', 'striker', mulberry32(51)).pilot;
    const allNodes = getMapNodes();
    let originId: string | null = null;
    let twoHopId: string | null = null;
    let threeHopId: string | null = null;

    for (const candidate of allNodes) {
      const hop1 = new Set(neighbours(candidate.id));
      const hop2 = new Set<string>();
      for (const n1 of hop1) {
        for (const n2 of neighbours(n1)) {
          if (n2 !== candidate.id && !hop1.has(n2)) {
            hop2.add(n2);
          }
        }
      }
      if (hop2.size === 0) continue;
      const hop3 = new Set<string>();
      for (const n2 of hop2) {
        for (const n3 of neighbours(n2)) {
          if (n3 !== candidate.id && !hop1.has(n3) && !hop2.has(n3)) {
            hop3.add(n3);
          }
        }
      }
      if (hop3.size > 0) {
        originId = candidate.id;
        twoHopId = Array.from(hop2)[0];
        threeHopId = Array.from(hop3)[0];
        break;
      }
    }

    expect(originId).toBeTruthy();
    expect(twoHopId).toBeTruthy();
    expect(threeHopId).toBeTruthy();

    const makeSingleAlliedPilot = (
      effectRows?: BaseLifeState['effectRows']
    ): PilotAccount => {
      const baseStates: PilotAccount['baseStates'] = {};
      for (const node of allNodes) {
        const isOrigin = node.id === originId;
        baseStates[node.id] = {
          ...(fresh.baseStates[node.id] ?? {
            sectorId: node.id,
            faction: 'hostile',
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
          }),
          faction: isOrigin ? 'allied' : 'hostile',
          life: isOrigin ? makeLife({ effectRows }) : makeLife(),
        };
      }
      return {
        ...fresh,
        baseStates,
        unlockedSectorIds: [originId!],
      };
    };

    const basePilot = makeSingleAlliedPilot(undefined);
    expect(isVisible(basePilot, twoHopId!)).toBe(false);
    expect(visibleNodeIds(basePilot)).not.toContain(twoHopId!);
    expect(isHiddenIntelRevealed(basePilot, twoHopId!)).toBe(false);

    const extendedPilot = makeSingleAlliedPilot([
      { src: 'manager:M17', key: 'intelRangePlus', value: 1 },
      { src: 'manager:M17', key: 'revealHidden', value: 1 },
    ]);
    expect(isVisible(extendedPilot, twoHopId!)).toBe(true);
    expect(visibleNodeIds(extendedPilot)).toContain(twoHopId!);
    expect(isVisible(extendedPilot, threeHopId!)).toBe(false);
    expect(visibleNodeIds(extendedPilot)).not.toContain(threeHopId!);

    // History rule unchanged: existing unlockedSectorIds are preserved and newly visible 2-hop node is merged
    const merged = mergeVisibleUnlockedSectors({
      ...extendedPilot,
      unlockedSectorIds: [originId!, threeHopId!],
    });
    expect(merged).toContain(threeHopId!);
    expect(merged).toContain(twoHopId!);

    // revealHidden >= 1 covers nodes within 1 + intelRangePlus hops, not beyond
    const revealed = getRevealedHiddenNodeIds(extendedPilot);
    expect(revealed.has(twoHopId!)).toBe(true);
    expect(isHiddenIntelRevealed(extendedPilot, twoHopId!)).toBe(true);
    expect(isHiddenIntelRevealed(extendedPilot, threeHopId!)).toBe(false);
  });
});
