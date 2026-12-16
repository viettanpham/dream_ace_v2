import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState } from '../../types/game';
import { createFreshCampaignState } from '../migration';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  getBaseGarrisonCap,
  getBaseSupportCap,
  getBaseUnscaledGarrisonCap,
} from '../baseEconomy';
import { getBaseModifiers } from '../baseModifiers';
import { getBaseLevel, getBaseMk, getBuiltBaseLevel } from '../baseTypes';
import {
  getBaseBuildSlots,
  getBaseEffectivePopCap,
  getCapitalMkFloor,
  isCapitalScaled,
} from '../capitalScale';
import {
  DEFAULT_CAPITAL_DEFENSE_CONFIG,
  evaluateCapitalDefenseAtBattleStart,
  getCapitalSkill19RawDamage,
} from '../capitalDefense';
import { getChiVienKeepThreshold } from '../chiVien';
import {
  createInitialPilotFleets,
  DEFAULT_FLEETS_CONFIG,
  getCapitalAllocCeiling,
  getCapitalPoolCap,
} from '../fleets';
import { pickRandomPoolIndices } from '../forceCommit';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function legacyPickRandomPoolIndices(
  ready: number,
  count: number,
  rng: () => number
): number[] {
  if (count <= 0 || ready <= 0) return [];
  const take = Math.min(ready, count);
  const pool: number[] = [];
  for (let i = 0; i < ready; i++) pool.push(i);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(rng() * (ready - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, take);
}

describe('CAPITAL-1a — Capital scale (engine)', () => {
  const cfg = DEFAULT_BASE_LIFE_CONFIG;

  it('1) new world capital gets MK floor 14, Level 140, tier 5, slots 80, garrison cap 1,200,000, pop cap 1e11, start pop 5e10, and skill #19 raw damage uses built level', () => {
    const basePilot = createFreshCampaignState('CapTest', 'striker').pilot;
    const pilot = initBaseLife(basePilot, cfg);
    const capitals = getMapNodes().filter((n) => n.baseType === 'capital');
    expect(capitals.length).toBeGreaterThanOrEqual(1);

    const capitalNode = capitals[0];
    const life = pilot.baseStates[capitalNode.id]?.life;
    expect(life).toBeDefined();
    expect(life!.capitalScaled).toBe(true);
    expect(life!.mkFloor).toBe(14);
    expect(getCapitalMkFloor(cfg)).toBe(14);
    expect(isCapitalScaled(life, 'capital', cfg)).toBe(true);

    expect(getBaseMk(life, 'capital')).toBe(14);
    expect(getBaseLevel(life)).toBe(140);
    expect(life!.tier).toBe(5);
    expect(getBaseBuildSlots(life, 'capital', cfg)).toBe(80);
    expect(getBaseGarrisonCap(life!, 'capital', cfg)).toBe(1_200_000);
    expect(getBaseEffectivePopCap(life, 'capital', cfg, 100)).toBe(1e11);
    expect(life!.pop).toBe(5e10);

    // Skill #19 raw damage must use built level (not MK-floor Level 140)
    const builtLevel = getBuiltBaseLevel(life);
    expect(builtLevel).toBeLessThan(140);
    const damagedPilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [capitalNode.id]: {
          ...pilot.baseStates[capitalNode.id],
          siegeHp: 100,
          siegeShield: 100,
        },
      },
    };
    const capDefState = evaluateCapitalDefenseAtBattleStart({
      pilot: damagedPilot,
      sector: capitalNode,
      kind: 'defend',
    });
    expect(capDefState).not.toBeNull();
    expect(capDefState!.capitalLevel).toBe(builtLevel);

    const rawDmg = getCapitalSkill19RawDamage(
      capDefState!,
      DEFAULT_CAPITAL_DEFENSE_CONFIG,
      false
    );
    const expectedDmg = getCapitalSkill19RawDamage(
      { capitalTier: capDefState!.capitalTier, capitalLevel: builtLevel },
      DEFAULT_CAPITAL_DEFENSE_CONFIG,
      false
    );
    expect(rawDmg).toBe(expectedDmg);
  });

  it('2) old save capital (no capitalScaled flag) keeps today numbers', () => {
    const legacyLife: BaseLifeState = {
      tier: 3,
      pop: 1_500_000,
      supply: 100,
      score: 60,
      traits: [],
      fund: 0,
      garrison: { ready: 6, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [
        { id: 'doanh_trai', level: 1, doneDay: null, prebuilt: true },
        { id: 'ben_gear_du_phong', level: 1, doneDay: null },
      ],
      lastUpdateDay: 0,
    };

    expect(isCapitalScaled(legacyLife, 'capital', cfg)).toBe(false);
    expect(getBaseMk(legacyLife, 'capital')).toBe(0);
    expect(getBaseLevel(legacyLife)).toBe(2);
    // Capital keeps tier-5 build slots (8) in today's rule
    expect(getBaseBuildSlots(legacyLife, 'capital', cfg)).toBe(8);
    // Effective tier = MK(0)+1 = 1 -> garrisonCap = tier1 (4), popCap = tier1 (100,000)
    expect(getBaseGarrisonCap(legacyLife, 'capital', cfg)).toBe(
      cfg.tiers[0].garrisonCap
    );
    expect(getBaseEffectivePopCap(legacyLife, 'capital', cfg, 100)).toBe(
      100_000
    );
    // Unscaled support cap = 2 (ben_gear_du_phong lv1 gives +2 support slots)
    expect(getBaseSupportCap(legacyLife, 'capital', cfg)).toBe(2);
  });

  it('3) Khu dan cu +60% keeps scaled capital pop cap at 1e11 and supply/repair % effects unchanged', () => {
    const basePilot = createFreshCampaignState('CapPct', 'striker').pilot;
    const pilot = initBaseLife(basePilot, cfg);
    const capitalNode = getMapNodes().find((n) => n.baseType === 'capital')!;
    const baseLife = pilot.baseStates[capitalNode.id]!.life!;

    const buildingsWithHousingAndLogistics = [
      ...baseLife.buildings.filter(
        (b) => b.id !== 'khu_dan_cu' && b.id !== 'kho_tiep_te' && b.id !== 'ben_tau'
      ),
      { id: 'khu_dan_cu', level: 3, doneDay: null }, // +60% popCapPct
      { id: 'kho_tiep_te', level: 2, doneDay: null }, // supplyDecayPct
      { id: 'ben_tau', level: 2, doneDay: null }, // incomePct / repairFeePct
    ];

    const scaledLife = {
      ...baseLife,
      buildings: buildingsWithHousingAndLogistics,
    };
    const unscaledLife = {
      ...baseLife,
      capitalScaled: undefined,
      buildings: buildingsWithHousingAndLogistics,
    };

    const scaledMods = getBaseModifiers(
      {
        baseType: 'capital',
        tier: scaledLife.tier,
        traits: scaledLife.traits,
        buildings: scaledLife.buildings.map((b) => ({
          id: b.id,
          level: b.level,
          prebuilt: b.prebuilt,
        })),
        pop: scaledLife.pop,
        mkFloor: scaledLife.mkFloor,
        capitalScaled: true,
      },
      cfg
    );
    const unscaledMods = getBaseModifiers(
      {
        baseType: 'capital',
        tier: unscaledLife.tier,
        traits: unscaledLife.traits,
        buildings: unscaledLife.buildings.map((b) => ({
          id: b.id,
          level: b.level,
          prebuilt: b.prebuilt,
        })),
        pop: unscaledLife.pop,
        mkFloor: unscaledLife.mkFloor,
      },
      cfg
    );

    expect(scaledMods.popCapMultPct).toBe(160);
    expect(
      getBaseEffectivePopCap(scaledLife, 'capital', cfg, scaledMods.popCapMultPct)
    ).toBe(1e11);
    // Percent effects are NEVER multiplied
    expect(scaledMods.supplyDecayPct).toBe(unscaledMods.supplyDecayPct);
    expect(scaledMods.repairFeePct).toBe(unscaledMods.repairFeePct);
    expect(scaledMods.incomePct).toBe(unscaledMods.incomePct);
  });

  it('4) chi vien keep threshold of a scaled capital uses unscaled cap', () => {
    const basePilot = createFreshCampaignState('CapChiVien', 'striker').pilot;
    const pilot = initBaseLife(basePilot, cfg);
    const capitalNode = getMapNodes().find((n) => n.baseType === 'capital')!;
    const life = pilot.baseStates[capitalNode.id]!.life!;

    const scaledCap = getBaseGarrisonCap(life, 'capital', cfg);
    const unscaledCap = getBaseUnscaledGarrisonCap(life, 'capital', cfg);
    expect(scaledCap).toBe(1_200_000);
    expect(unscaledCap).toBe(12);

    const threshold = getChiVienKeepThreshold(life, 'capital', cfg);
    expect(threshold).toBe((unscaledCap * cfg.chiVien.keepPct) / 100);
  });

  it('5) fleet allocation ceiling at MK-XIV is 101,400,000 while real reserve GEAR pool stays 100 + 20 * 14 = 380', () => {
    const basePilot = createFreshCampaignState('CapFleets', 'striker').pilot;
    const pilot = initBaseLife(basePilot, cfg);

    expect(getCapitalAllocCeiling(pilot, 'ally', DEFAULT_FLEETS_CONFIG)).toBe(
      101_400_000
    );
    expect(getCapitalPoolCap(pilot, 'ally', DEFAULT_FLEETS_CONFIG)).toBe(380);

    const fleetsState = createInitialPilotFleets(
      pilot,
      DEFAULT_FLEETS_CONFIG,
      makeSeededRng(42)
    );
    const inFleets = fleetsState.ally.reduce((s, f) => s + f.pool.ready, 0);
    expect(inFleets + fleetsState.reserve.ally).toBe(380);
    expect(fleetsState.reserve.ally).toBe(280);
  });

  it('6) pickRandomPoolIndices matches legacy output for 3 seeds and handles ready=1,000,000 quickly', () => {
    const seeds = [101, 2026, 987654];
    for (const seed of seeds) {
      const legacy = legacyPickRandomPoolIndices(500, 35, makeSeededRng(seed));
      const sparse = pickRandomPoolIndices(500, 35, makeSeededRng(seed));
      expect(sparse).toEqual(legacy);
    }

    const start = Date.now();
    const big = pickRandomPoolIndices(1_000_000, 50, makeSeededRng(777));
    const elapsedMs = Date.now() - start;
    expect(big.length).toBe(50);
    expect(new Set(big).size).toBe(50);
    expect(big.every((idx) => idx >= 0 && idx < 1_000_000)).toBe(true);
    expect(elapsedMs).toBeLessThan(200);
  });
});
