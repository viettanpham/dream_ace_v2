import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState, BaseRuntimeState } from '../../types/game';
import {
  canBuild,
  completeFinishedBuildingsForLife,
  getEffectiveBaseTier,
  runMonthlyAutoExpansionForBases,
} from '../baseBuildingsEngine';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  computeBaseRepairAmount,
  computeWinsRemaining,
  computeWinsToCapture,
  getBaseSiege,
  getBaseSiegeMax,
} from '../baseSiege';
import {
  formatBaseSize,
  getBaseLevel,
  getBaseMk,
} from '../baseTypes';
import { getBaseMkIndex } from '../enemyLevel';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

function makeLife(
  buildings: Array<{ id: string; level: number; doneDay?: number | null }>,
  fund = 50000
): BaseLifeState {
  return {
    tier: 1,
    security: 70,
    score: 0,
    pop: 100000,
    supply: 100,
    fund,
    traits: [],
    buildings: buildings.map((b) => ({
      id: b.id,
      level: b.level,
      doneDay: b.doneDay ?? null,
    })),
    garrison: { ready: 2, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    lastUpdateDay: 0,
    buildsStarted: 0,
  };
}

describe('BR-3a: 16 base types, level/MK, gate & bậc, base HP/shield', () => {
  it('(a) shipyard MK-I L12 = 4,500 HP / 6,000 shield and capital = fortress x100', () => {
    const shipyardMax = getBaseSiegeMax('shipyard', undefined, 0, {
      level: 12,
      mk: 1,
    });
    expect(shipyardMax).toEqual({ maxHp: 4500, maxShield: 6000 });
    expect(formatBaseSize('shipyard', 12, 1)).toBe('Xưởng tàu · MK-I · Level 12');
    expect(formatBaseSize('shipyard', 5, 0)).toBe('Xưởng tàu · MK-0 · Level 5');

    const fortressL12Mk1 = getBaseSiegeMax('fortress', undefined, 0, {
      level: 12,
      mk: 1,
    });
    const capitalL12Mk1 = getBaseSiegeMax('capital', undefined, 0, {
      level: 12,
      mk: 1,
    });
    expect(capitalL12Mk1.maxHp).toBe(fortressL12Mk1.maxHp * 100);
    expect(capitalL12Mk1.maxShield).toBe(fortressL12Mk1.maxShield * 100);

    // Wins to capture & repair amount use the new max
    expect(
      computeWinsToCapture('shipyard', undefined, { level: 12, mk: 1 })
    ).toBe(
      computeWinsRemaining(
        { shield: 6000, hp: 4500, maxShield: 6000, maxHp: 4500 },
        undefined,
        { baseType: 'shipyard' }
      )
    );
    expect(
      computeBaseRepairAmount('hp', 'shipyard', undefined, { level: 12, mk: 1 })
    ).toBe(Math.round(4500 * 0.25));
  });

  it('(b) level 15 without Mở rộng = MK-0, with Mở rộng L1 = MK-I, level 20 + Mở rộng L2 = MK-II', () => {
    const lv15NoExp = makeLife([
      { id: 'khu_dan_cu', level: 5 },
      { id: 'ben_tau', level: 5 },
      { id: 'kho_tiep_te', level: 5 },
    ]);
    expect(getBaseLevel(lv15NoExp)).toBe(15);
    expect(getBaseMk(lv15NoExp)).toBe(0);
    expect(getEffectiveBaseTier(lv15NoExp, DEFAULT_BASE_LIFE_CONFIG, 'capital')).toBe(1);

    const lv15Exp1 = makeLife([
      { id: 'khu_dan_cu', level: 5 },
      { id: 'ben_tau', level: 5 },
      { id: 'kho_tiep_te', level: 4 },
      { id: 'mo_rong', level: 1 },
    ]);
    expect(getBaseLevel(lv15Exp1)).toBe(15);
    expect(getBaseMk(lv15Exp1)).toBe(1);
    expect(getEffectiveBaseTier(lv15Exp1, DEFAULT_BASE_LIFE_CONFIG)).toBe(2);

    const lv20Exp2 = makeLife([
      { id: 'khu_dan_cu', level: 6 },
      { id: 'ben_tau', level: 6 },
      { id: 'kho_tiep_te', level: 6 },
      { id: 'mo_rong', level: 2 },
    ]);
    expect(getBaseLevel(lv20Exp2)).toBe(20);
    expect(getBaseMk(lv20Exp2)).toBe(2);

    const save = createFreshCampaignState();
    const pilot = save.pilot;
    const secId = getMapNodes()[0].id;
    pilot.baseStates = {
      ...pilot.baseStates,
      [secId]: {
        ...(pilot.baseStates?.[secId] as BaseRuntimeState),
        life: lv20Exp2,
      },
    };
    expect(getBaseMkIndex(pilot, secId)).toBe(2);
  });

  it('(c) canBuild refuses L4 at MK-0 with mk_too_low and allows it at MK-I', () => {
    const cfg = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, buildings: true },
    };
    // Build doanh_trai (maxLevel 5) from L3 -> L4 at MK-0
    const lifeMk0 = makeLife([
      { id: 'khu_dan_cu', level: 3 },
      { id: 'ben_tau', level: 3 },
      { id: 'kho_tiep_te', level: 3 },
      { id: 'doanh_trai', level: 3 },
    ]);
    expect(getBaseMk(lifeMk0)).toBe(0);
    const refused = canBuild(lifeMk0, 'doanh_trai', cfg, 10, {
      baseType: 'outpost',
      payer: 'base',
    });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe('mk_too_low');
    expect(refused.requiredMk).toBe(1);

    // Same building at MK-I (level >= 10 + mo_rong L1) is allowed
    const lifeMk1 = {
      ...makeLife([
        { id: 'khu_dan_cu', level: 3 },
        { id: 'ben_tau', level: 3 },
        { id: 'kho_tiep_te', level: 3 },
        { id: 'doanh_trai', level: 3 },
        { id: 'mo_rong', level: 1 },
      ]),
      fundWp: 50,
    };
    expect(getBaseMk(lifeMk1)).toBe(1);
    const allowed = canBuild(lifeMk1, 'doanh_trai', cfg, 10, {
      baseType: 'outpost',
      payer: 'base',
    });
    expect(allowed.ok).toBe(true);
  });

  it('(d) auto upgrade starts Mở rộng when level and fund allow, logs once, does nothing when fund is short', () => {
    const save = createFreshCampaignState();
    const pilot = save.pilot;
    const nodes = getMapNodes();
    const alliedNode = nodes.find((n) => n.initialFaction === 'allied') ?? nodes[0];
    const hostileNode = nodes.find((n) => n.initialFaction === 'hostile') ?? nodes[1];
    const cfg = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, buildings: true },
    };

    const lv12Rich = makeLife(
      [
        { id: 'khu_dan_cu', level: 3 },
        { id: 'ben_tau', level: 3 },
        { id: 'kho_tiep_te', level: 3 },
        { id: 'doanh_trai', level: 3 },
      ],
      10000
    );
    const lv12Poor = makeLife(
      [
        { id: 'khu_dan_cu', level: 3 },
        { id: 'ben_tau', level: 3 },
        { id: 'kho_tiep_te', level: 3 },
        { id: 'doanh_trai', level: 3 },
      ],
      500
    );

    // Short fund -> does nothing and logs nothing
    const poorPilot = {
      ...pilot,
      worldNews: [],
      baseStates: {
        ...pilot.baseStates,
        [alliedNode.id]: {
          ...(pilot.baseStates?.[alliedNode.id] as BaseRuntimeState),
          faction: 'allied' as const,
          life: lv12Poor,
        },
      },
    };
    const poorRes = runMonthlyAutoExpansionForBases(poorPilot, cfg, 30);
    expect(poorRes.startedSectorIds).not.toContain(alliedNode.id);
    expect(poorRes.news).toHaveLength(0);

    // Sufficient fund -> starts mo_rong on both allied & hostile, logs once on allied
    const richPilot = {
      ...pilot,
      worldNews: [],
      baseStates: {
        ...pilot.baseStates,
        [alliedNode.id]: {
          ...(pilot.baseStates?.[alliedNode.id] as BaseRuntimeState),
          faction: 'allied' as const,
          life: lv12Rich,
        },
        [hostileNode.id]: {
          ...(pilot.baseStates?.[hostileNode.id] as BaseRuntimeState),
          faction: 'hostile' as const,
          life: { ...lv12Rich, buildings: lv12Rich.buildings.map((b) => ({ ...b })) },
        },
      },
    };
    const richRes = runMonthlyAutoExpansionForBases(richPilot, cfg, 30);
    expect(richRes.startedSectorIds).toContain(alliedNode.id);
    expect(richRes.startedSectorIds).toContain(hostileNode.id);
    expect(richRes.news.filter((n) => n.sectorId === alliedNode.id)).toHaveLength(1);
    expect(richRes.news[0].params?.type).toBe('auto_expansion');

    // Second monthly tick while build is still in progress does NOT start/log again
    const secondRes = runMonthlyAutoExpansionForBases(richRes.pilot, cfg, 31);
    expect(secondRes.startedSectorIds).not.toContain(alliedNode.id);
    expect(secondRes.news).toHaveLength(0);

    // Completing mo_rong logs mk_up
    const alliedLifeAfterStart = richRes.pilot.baseStates![alliedNode.id].life!;
    const expBuild = alliedLifeAfterStart.buildings.find((b) => b.id === 'mo_rong')!;
    expect(expBuild.doneDay).not.toBeNull();
    const completed = completeFinishedBuildingsForLife(
      alliedLifeAfterStart,
      alliedNode.id,
      true,
      expBuild.doneDay!,
      cfg
    );
    expect(getBaseMk(completed.life)).toBe(1);
    expect(completed.news.some((n) => n.params?.type === 'mk_up' && n.params?.mk === 1)).toBe(
      true
    );
  });

  it('(e) old save base at 50% HP keeps 50% after new max applies; old save with 6 old types loads unchanged', () => {
    const rawSave = createFreshCampaignState();
    const outpostNode = getMapNodes().find((n) => n.baseType === 'outpost')!;
    // Simulate legacy v16 save: outpost had legacy maxHp=600, maxShield=1000 -> 50% = 300 HP / 500 shield, no siegeMaxSnapshot, no adminConfig.baseTypes
    const legacyAdmin = { ...rawSave.adminConfig };
    delete (legacyAdmin as Record<string, unknown>).baseTypes;
    const legacyByTypeOnly6 = {
      outpost: { maxShield: 1000, maxHp: 600 },
      colony: { maxShield: 1000, maxHp: 600 },
      relay: { maxShield: 1000, maxHp: 600 },
      fortress: { maxShield: 1500, maxHp: 800 },
      shipyard: { maxShield: 1500, maxHp: 800 },
      capital: { maxShield: 5000, maxHp: 3000 },
    };
    const legacySave = {
      ...rawSave,
      version: 16,
      adminConfig: {
        ...legacyAdmin,
        baseSiege: {
          ...rawSave.adminConfig.baseSiege,
          byType: legacyByTypeOnly6,
        },
      },
      pilot: {
        ...rawSave.pilot,
        baseStates: {
          ...rawSave.pilot.baseStates,
          [outpostNode.id]: {
            faction: 'allied' as const,
            status: 'damaged' as const,
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
            siegeHp: 300, // 50% of legacy 600
            siegeShield: 500, // 50% of legacy 1000
          },
        },
      },
    };

    const migrated = migrateSaveData(legacySave, 16);
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(Object.keys(migrated.adminConfig.baseTypes!.rows)).toHaveLength(16);

    const migratedBase = migrated.pilot.baseStates![outpostNode.id];
    const siege = getBaseSiege(
      migratedBase,
      'outpost',
      migrated.adminConfig.baseSiege,
      migrated.adminConfig.baseLife,
      migrated.adminConfig.baseTypes
    );
    expect(siege.maxHp).toBe(1500);
    expect(siege.hp).toBe(750); // 50% preserved!
    expect(siege.maxShield).toBe(1000);
    expect(siege.shield).toBe(500);

    // Further max increase (e.g. level up to L12 MK-I) preserves 50% via siegeMaxSnapshot
    const leveledBase: BaseRuntimeState = {
      ...migratedBase,
      life: makeLife([
        { id: 'khu_dan_cu', level: 4 },
        { id: 'ben_tau', level: 4 },
        { id: 'kho_tiep_te', level: 3 },
        { id: 'mo_rong', level: 1 },
      ]),
    };
    const siegeAfterLevelUp = getBaseSiege(
      leveledBase,
      'outpost',
      migrated.adminConfig.baseSiege,
      migrated.adminConfig.baseLife,
      migrated.adminConfig.baseTypes
    );
    expect(Math.round((siegeAfterLevelUp.hp / siegeAfterLevelUp.maxHp) * 100)).toBe(50);
    expect(
      Math.round((siegeAfterLevelUp.shield / siegeAfterLevelUp.maxShield) * 100)
    ).toBe(50);
  });
});
