import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_PREBUILT_BY_TIER,
} from '../../data/baseBuildings';
import { DEFAULT_BASE_TRAITS, rollBaseTraits } from '../../data/baseTraits';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';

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

describe('TASK LIFE-1b — Base traits, buildings catalog & getBaseModifiers', () => {
  it('1) rollBaseTraits seeded: capital picks positives only, distinct, never exceeds maxPerBase, and config defaults hold 20 traits & 5 buildings', () => {
    expect(DEFAULT_BASE_TRAITS).toHaveLength(20);
    expect(DEFAULT_BASE_BUILDINGS).toHaveLength(5);

    const sanitizedDef = sanitizeBaseLifeConfig(undefined);
    expect(sanitizedDef.traits.table).toHaveLength(20);
    expect(sanitizedDef.buildings.catalog).toHaveLength(5);
    expect(sanitizedDef.buildings.prebuiltByTier).toEqual(
      DEFAULT_PREBUILT_BY_TIER
    );

    const traitById = new Map(DEFAULT_BASE_TRAITS.map((t) => [t.id, t]));
    const rngCap = mulberry32(9001);
    let capNonEmpty = 0;
    for (let i = 0; i < 40; i++) {
      const rolled = rollBaseTraits(rngCap, DEFAULT_BASE_LIFE_CONFIG, true);
      expect(rolled.length).toBeLessThanOrEqual(
        DEFAULT_BASE_LIFE_CONFIG.traits.maxPerBase
      );
      expect(new Set(rolled).size).toBe(rolled.length);
      for (const id of rolled) {
        expect(traitById.get(id)?.positive).toBe(true);
      }
      if (rolled.length > 0) capNonEmpty += 1;
    }
    expect(capNonEmpty).toBeGreaterThan(0);

    const rngNormal = mulberry32(4242);
    for (let i = 0; i < 40; i++) {
      const rolled = rollBaseTraits(rngNormal, DEFAULT_BASE_LIFE_CONFIG, false);
      expect(rolled.length).toBeLessThanOrEqual(
        DEFAULT_BASE_LIFE_CONFIG.traits.maxPerBase
      );
      expect(new Set(rolled).size).toBe(rolled.length);
    }
  });

  it('2) getBaseModifiers sums tier row + trait + half-staffed building (staffAvailable / staffNeeded = 0.5) and prebuilt/expansion rules', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.traits = true;
    cfg.switches.buildings = true;

    // Tier 1 (incomeMultPct 80) + trait nga_ba_thuong_mai (incomePct +15) + ben_tau lv1 (needs 200 staff, pop=100 => share 0.5)
    const mods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: 1,
        traits: ['nga_ba_thuong_mai', 'vanh_dai_tieu_hanh_tinh'],
        buildings: [{ id: 'ben_tau', level: 1 }],
        pop: 100,
      },
      cfg
    );

    expect(mods.effectiveTier).toBe(1);
    expect(mods.incomePct).toBe(95); // 80 + 15
    expect(mods.defPct).toBe(10);
    expect(mods.pirateMult).toBe(0.5);
    expect(mods.repairFeePct).toBe(-10); // -20 * 0.5
    expect(mods.repairDaysMinus).toBe(0.5); // 1 * 0.5
    expect(mods.popCapMultPct).toBe(100);

    // Prebuilt buildings count as soon as switches.life is true even when switches.buildings is false,
    // while non-prebuilt (doanh_trai) is ignored until switches.buildings is true
    const prebuiltOnlyCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    prebuiltOnlyCfg.switches.life = true;
    prebuiltOnlyCfg.switches.buildings = false;
    const prebuiltMods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: 1,
        buildings: [
          { id: 'khu_dan_cu', level: 2 }, // prebuilt at tier 1 -> counts at level 1 when buildings switch OFF
          { id: 'doanh_trai', level: 2 }, // not prebuilt -> ignored
        ],
        pop: 100, // 100 / 200 = 0.5 share
      },
      prebuiltOnlyCfg
    );
    expect(prebuiltMods.popCapMultPct).toBe(110); // 100 + 20 * 0.5
    expect(prebuiltMods.supportSlots).toBe(0);
  });

  it('3) switches.traits false -> traits are ignored in getBaseModifiers', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.traits = false;
    cfg.switches.buildings = true;

    const mods = getBaseModifiers(
      {
        baseType: 'colony', // start tier 2 => incomeMultPct 100
        traits: [
          'nga_ba_thuong_mai',
          'mat_khuat_hanh_tinh',
          'phao_dai_co',
          'vanh_dai_tieu_hanh_tinh',
        ],
        buildings: [{ id: 'khu_dan_cu', level: 1 }],
        pop: 200,
      },
      cfg
    );

    expect(mods.incomePct).toBe(100);
    expect(mods.defPct).toBe(0);
    expect(mods.garrisonCapPlus).toBe(0);
    expect(mods.pirateMult).toBe(1);
    expect(mods.hiddenFromIntel).toBe(false);
    expect(mods.popCapMultPct).toBe(120);
  });
});
