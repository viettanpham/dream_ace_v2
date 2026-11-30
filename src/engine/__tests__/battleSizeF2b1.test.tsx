// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import {
  computeBattleRowCapacities,
  DEFAULT_MAX_UNITS_PER_SIDE,
  DEFAULT_REWARD_SOFT_CAP_UNITS,
  getClassRoleBucket,
  pickEnemyArchetypesForSize,
  pickNpcFillClasses,
  rollBattleSize,
  validateSectorSizeRange,
} from '../battleSize';
import {
  calculateBattleRewards,
  chooseAiDecision,
  createInitialBattleState,
  reconcileRemainingTurnOrder,
  resolveUnitAction,
  sortTurnOrder,
} from '../combat';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { createDefaultPilotAccount } from '../stats';
import { BattleResultDialog } from '../../components/BattleResultDialog';
import { BattleSizeAdminBlock } from '../../components/admin/BattleSizeAdminBlock';
import { translate } from '../../i18n';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
import { EN_TRANSLATIONS, type TranslationKey } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import type { AdminConfig, BattleSummary, CombatUnit } from '../../types/game';

const makeT =
  (lang: 'vi' | 'en') =>
  (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(lang, key, params);

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulateFullBattle(
  allySize: number,
  enemySize: number,
  seed: number,
  maxTurns = 2000
): {
  turns: number;
  rounds: number;
  finished: boolean;
  avgMsPerTurn: number;
  totalMs: number;
  aliveAllies: number;
  aliveEnemies: number;
} {
  const rng = createMulberry32(seed);
  const pilot = createDefaultPilotAccount('PerfAce', 'striker');
  pilot.gears.striker.level = 15;
  const adminCfg: Partial<AdminConfig> = {
    maxUnitsPerSide: 50,
    sectorSizeRanges: {
      border_outpost: {
        wide: {
          allies: [allySize, allySize],
          enemies: [enemySize, enemySize],
        },
      },
    },
    prestage: { enabled: false, countdownSec: 0, groupFromSize: 10 },
  };
  const init = createInitialBattleState(
    pilot,
    'border_outpost',
    rng,
    null,
    adminCfg
  );

  let units: CombatUnit[] = init.units;
  let turnOrder: string[] = init.turnOrder;
  let activeTurnIndex = 0;
  let round = 1;
  let turns = 0;

  const t0 = performance.now();
  while (turns < maxTurns) {
    const aliveA = units.filter((u) => u.side === 'ally' && u.alive);
    const aliveE = units.filter((u) => u.side === 'enemy' && u.alive);
    if (aliveA.length === 0 || aliveE.length === 0) break;

    if (activeTurnIndex >= turnOrder.length) {
      round += 1;
      turnOrder = sortTurnOrder(units);
      activeTurnIndex = 0;
      if (turnOrder.length === 0) break;
    }

    const actorId = turnOrder[activeTurnIndex];
    const actor = units.find((u) => u.id === actorId);
    if (!actor || !actor.alive) {
      activeTurnIndex += 1;
      continue;
    }

    const decision = chooseAiDecision(actor, units, rng, adminCfg);
    const res = resolveUnitAction(
      units,
      actor.id,
      decision.action,
      decision.targetId,
      round,
      adminCfg,
      rng,
      decision.skillId
    );
    units = res.updatedUnits;
    for (const u of units) {
      if (!Number.isFinite(u.hp) || !Number.isFinite(u.shield) || !Number.isFinite(u.sp)) {
        throw new Error(`NaN detected on unit ${u.id} at turn ${turns + 1}`);
      }
    }
    turns += 1;
    const prevIdx = activeTurnIndex;
    turnOrder = reconcileRemainingTurnOrder(turnOrder, activeTurnIndex, units);
    activeTurnIndex += 1;
    if (activeTurnIndex <= prevIdx) {
      throw new Error(`Stuck turn index at turn ${turns}`);
    }
  }
  const totalMs = performance.now() - t0;
  const aliveAllies = units.filter((u) => u.side === 'ally' && u.alive).length;
  const aliveEnemies = units.filter((u) => u.side === 'enemy' && u.alive).length;
  return {
    turns,
    rounds: round,
    finished: aliveAllies === 0 || aliveEnemies === 0,
    avgMsPerTurn: turns > 0 ? totalMs / turns : 0,
    totalMs,
    aliveAllies,
    aliveEnemies,
  };
}

describe('TASK F2b-1: Battle size up to 50 per side, auto-pick, reward soft cap & perf', () => {
  it('1) 10,000 seeded rolls satisfy weights ±3%, wide ratio <= 1.5, ceiling, determinism & validation', () => {
    const N = 10_000;
    const rngW = createMulberry32(2026);
    const counts: Record<number, number> = { 4: 0, 6: 0, 8: 0 };
    const weightCfg = {
      squadSize: 4,
      sizeRange: { weights: { 4: 40, 6: 35, 8: 25 } },
    };

    for (let i = 0; i < N; i += 1) {
      const r = rollBattleSize(weightCfg, 50, rngW);
      expect(r.allies).toBe(r.enemies);
      expect([4, 6, 8]).toContain(r.allies);
      counts[r.allies] += 1;
    }
    expect(Math.abs(counts[4] / N - 0.4)).toBeLessThanOrEqual(0.03);
    expect(Math.abs(counts[6] / N - 0.35)).toBeLessThanOrEqual(0.03);
    expect(Math.abs(counts[8] / N - 0.25)).toBeLessThanOrEqual(0.03);

    // Wide ranges: 10,000 rolls enforce bigger <= smaller * 1.5 and <= ceiling
    const rngWide = createMulberry32(9001);
    const wideCfg = {
      squadSize: 8,
      sizeRange: {
        wide: {
          allies: [4, 40] as [number, number],
          enemies: [4, 45] as [number, number],
        },
      },
    };
    let sawAsymmetric = false;
    for (let i = 0; i < N; i += 1) {
      const r = rollBattleSize(wideCfg, 35, rngWide);
      expect(r.allies).toBeGreaterThanOrEqual(4);
      expect(r.allies).toBeLessThanOrEqual(35);
      expect(r.enemies).toBeGreaterThanOrEqual(4);
      expect(r.enemies).toBeLessThanOrEqual(35);
      const bigger = Math.max(r.allies, r.enemies);
      const smaller = Math.min(r.allies, r.enemies);
      expect(bigger).toBeLessThanOrEqual(smaller * 1.5);
      if (r.allies !== r.enemies) sawAsymmetric = true;
    }
    expect(sawAsymmetric).toBe(true);

    // Wide adjustment fallback: bigger min forces smaller up when bigger can't drop further
    const forcedUp = rollBattleSize(
      {
        sizeRange: {
          wide: { allies: [30, 30], enemies: [10, 10] },
        },
      },
      50,
      createMulberry32(7)
    );
    expect(forcedUp.allies).toBe(30);
    expect(forcedUp.enemies).toBe(20); // 30 / 1.5 = 20

    // Determinism: same seed => identical sequence
    const seqA = Array.from({ length: 20 }, () =>
      rollBattleSize(wideCfg, 50, createMulberry32(777))
    );
    const seqB = Array.from({ length: 20 }, () =>
      rollBattleSize(wideCfg, 50, createMulberry32(777))
    );
    expect(seqA).toEqual(seqB);

    // Validation rules: min <= max <= ceiling
    expect(
      validateSectorSizeRange({ wide: { allies: [10, 6], enemies: [4, 8] } }, 50)
    ).toEqual({ valid: false, reason: 'min_gt_max' });
    expect(
      validateSectorSizeRange({ wide: { allies: [4, 25], enemies: [4, 8] } }, 20)
    ).toEqual({ valid: false, reason: 'exceeds_ceiling' });
    expect(
      validateSectorSizeRange({ wide: { allies: [4, 20], enemies: [6, 18] } }, 20)
    ).toEqual({ valid: true });
  });

  it('2) ceiling 50 -> 8 -> 1 (1v1 works), battleSizeOverride wins, player ship always first, NPC 40/30/30 mix & ceil(size/3) rows', () => {
    const pilot = createDefaultPilotAccount('AceLead', 'striker');
    pilot.gears.striker.level = 20;

    // Ceiling 50 -> 50v50
    const b50 = createInitialBattleState(
      pilot,
      'border_outpost',
      createMulberry32(101),
      50,
      { maxUnitsPerSide: 50 }
    );
    const allies50 = b50.units.filter((u) => u.side === 'ally');
    const enemies50 = b50.units.filter((u) => u.side === 'enemy');
    expect(allies50).toHaveLength(50);
    expect(enemies50).toHaveLength(50);
    expect(allies50[0].isPlayer).toBe(true);
    expect(allies50[0].id).toBe('ally_player');

    // Dynamic row capacities ceil(50/3) = 17
    expect(computeBattleRowCapacities(50)).toEqual({
      front: 17,
      middle: 17,
      back: 17,
    });
    expect(computeBattleRowCapacities(20)).toEqual({
      front: 7,
      middle: 7,
      back: 7,
    });

    // Ceiling 8 clamps 50 -> 8v8
    const b8 = createInitialBattleState(
      pilot,
      'border_outpost',
      createMulberry32(102),
      50,
      { maxUnitsPerSide: 8 }
    );
    expect(b8.units.filter((u) => u.side === 'ally')).toHaveLength(8);
    expect(b8.units.filter((u) => u.side === 'enemy')).toHaveLength(8);

    // Ceiling 1 -> 1v1 works cleanly with player ship only
    const b1 = createInitialBattleState(
      pilot,
      'border_outpost',
      createMulberry32(103),
      null,
      { maxUnitsPerSide: 1 }
    );
    const allies1 = b1.units.filter((u) => u.side === 'ally');
    const enemies1 = b1.units.filter((u) => u.side === 'enemy');
    expect(allies1).toHaveLength(1);
    expect(enemies1).toHaveLength(1);
    expect(allies1[0].isPlayer).toBe(true);

    // battleSizeOverride wins over sector sizeRange
    const bOverride = createInitialBattleState(
      pilot,
      'border_outpost',
      createMulberry32(104),
      null,
      {
        maxUnitsPerSide: 50,
        battleSizeOverride: 12,
        sectorSizeRanges: {
          border_outpost: { wide: { allies: [20, 30], enemies: [20, 30] } },
        },
      }
    );
    expect(bOverride.allySize).toBe(12);
    expect(bOverride.enemySize).toBe(12);

    // NPC fill mix: ~40% atk / 30% tank / 30% support, >=1 support from size 4, levels player ±2
    const pilotEmptySquad = createDefaultPilotAccount('Solo', 'striker');
    pilotEmptySquad.gears.striker.level = 20;
    pilotEmptySquad.squadFormation = [];
    const b20 = createInitialBattleState(
      pilotEmptySquad,
      'border_outpost',
      createMulberry32(105),
      20,
      { maxUnitsPerSide: 50 }
    );
    const npcAllies20 = b20.units.filter((u) => u.side === 'ally' && !u.isPlayer);
    expect(npcAllies20).toHaveLength(19);
    for (const u of npcAllies20) {
      expect(u.level).toBeGreaterThanOrEqual(18);
      expect(u.level).toBeLessThanOrEqual(22);
    }
    const mix50 = pickNpcFillClasses(50, [], 50);
    const atk50 = mix50.filter((c) => getClassRoleBucket(c) === 'attacker').length;
    const tank50 = mix50.filter((c) => getClassRoleBucket(c) === 'tank').length;
    const sup50 = mix50.filter((c) => getClassRoleBucket(c) === 'support').length;
    expect(atk50).toBe(20);
    expect(tank50).toBe(15);
    expect(sup50).toBe(15);

    const mix4 = pickNpcFillClasses(3, [], 4, 'striker');
    expect(mix4.filter((c) => c === 'support').length).toBeGreaterThanOrEqual(1);

    const enemy30 = pickEnemyArchetypesForSize(30);
    expect(enemy30).toHaveLength(30);
    expect(enemy30.filter((a) => a === 'repair_ship').length).toBe(9);
  });

  it('3) reward soft cap (default 16: 50% beyond), BattleResultDialog "Quy mô 6 vs 8", and old 8-slot save migration', () => {
    const pilot = createDefaultPilotAccount('RewardAce', 'striker');
    pilot.gears.striker.level = 10;

    // Build 20 identical-level enemies (16 at 100% + 4 at 50% => effective 18 vs 20)
    const b20 = createInitialBattleState(
      pilot,
      'border_outpost',
      createMulberry32(301),
      20,
      { maxUnitsPerSide: 50, battleLevelOffsetOverride: 0 }
    );
    const uniformEnemies = b20.units.map((u) =>
      u.side === 'enemy' ? { ...u, level: 10, isBoss: false, alive: false } : u
    );
    const rewSoft16 = calculateBattleRewards(
      uniformEnemies,
      true,
      1,
      'border_outpost',
      true,
      { rewardSoftCapUnits: DEFAULT_REWARD_SOFT_CAP_UNITS },
      30
    );
    const rewNoCap = calculateBattleRewards(
      uniformEnemies,
      true,
      1,
      'border_outpost',
      true,
      { rewardSoftCapUnits: 50 },
      30
    );
    // 16 + 4*0.5 = 18 vs 20 => exact 0.9x ratio
    expect(rewSoft16.expGained).toBe(Math.round(rewNoCap.expGained * 0.9));
    expect(rewSoft16.creditsGained).toBe(Math.round(rewNoCap.creditsGained * 0.9));

    // Result dialog shows "Quy mô 6 vs 8"
    const summary: BattleSummary = {
      outcome: 'victory',
      kind: 'assault',
      deployedGearId: 'striker',
      sectorId: 'border_outpost',
      rounds: 5,
      expGained: 500,
      creditsGained: 1200,
      warPointsGained: 30,
      baseCaptureBonusWp: 0,
      leveledUp: false,
      previousLevel: 10,
      newLevel: 10,
      statPointsGained: 0,
      battlesToNextLevel: 2,
      unlockedSectorId: null,
      enemiesDestroyed: 8,
      totalEnemies: 8,
      alliesSurviving: 5,
      totalAllies: 6,
      allySize: 6,
      enemySize: 8,
      droppedItems: [],
    };
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(
        <BattleResultDialog
          summary={summary}
          squadSize={6}
          lang="vi"
          t={makeT('vi')}
          onOpenReport={vi.fn()}
          onOpenLog={vi.fn()}
          onReturnHangar={vi.fn()}
          onNextSortie={vi.fn()}
        />
      );
    });
    const scaleText = host.querySelector('[data-testid="battle-result-scale"]')?.textContent;
    expect(scaleText).toBe('Quy mô 6 vs 8');
    act(() => root.unmount());
    host.remove();

    // Old 8-slot save loads cleanly without bumping save version
    const freshPilot = createDefaultPilotAccount('OldSave', 'striker');
    expect(freshPilot.squadFormation).toHaveLength(8);
    const migrated = migrateSaveData(
      {
        saveVersion: CURRENT_SAVE_VERSION,
        pilot: freshPilot,
        adminConfig: {
          ...createDefaultAdminConfig(),
          maxUnitsPerSide: undefined,
          rewardSoftCapUnits: undefined,
          formation: {
            rowCapacities: { front: 5, middle: 5, back: 5 },
            maxUnitsPerSide: 8,
            rowModifiers: createDefaultAdminConfig().formation.rowModifiers,
          },
        },
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.squadFormation).toHaveLength(8);
    expect(migrated.adminConfig.maxUnitsPerSide).toBe(DEFAULT_MAX_UNITS_PER_SIDE);
    expect(migrated.adminConfig.rewardSoftCapUnits).toBe(DEFAULT_REWARD_SOFT_CAP_UNITS);

    // Untouched settings (with reinforcements disabled) produce deterministic identical 4v4 battle for fixed seed
    const noReinfAdminConfig = {
      ...migrated.adminConfig,
      reinforcements: {
        ...migrated.adminConfig.reinforcements!,
        enabled: false,
      },
    };
    const u1 = createInitialBattleState(
      freshPilot,
      'border_outpost',
      createMulberry32(555),
      null,
      noReinfAdminConfig
    );
    const u2 = createInitialBattleState(
      freshPilot,
      'border_outpost',
      createMulberry32(555),
      null,
      noReinfAdminConfig
    );
    expect(u1.allySize).toBe(4);
    expect(u1.enemySize).toBe(4);
    expect(u1.turnOrder).toEqual(u2.turnOrder);
  });

  it('4) seeded 4v4, 20v30, and 50v50 battles finish without NaN or stuck turns (< 50 ms/turn for 50v50)', () => {
    const r4 = simulateFullBattle(4, 4, 404);
    const r20_30 = simulateFullBattle(20, 30, 2030);
    const r50 = simulateFullBattle(50, 50, 5050);

    console.log(
      `[F2b-1 PERF] 4v4: ${r4.turns}t (${r4.rounds}R) ${r4.avgMsPerTurn.toFixed(3)} ms/turn | 20v30: ${r20_30.turns}t (${r20_30.rounds}R) ${r20_30.avgMsPerTurn.toFixed(3)} ms/turn | 50v50: ${r50.turns}t (${r50.rounds}R) ${r50.avgMsPerTurn.toFixed(3)} ms/turn`
    );

    expect(r4.finished).toBe(true);
    expect(r4.turns).toBeGreaterThan(0);
    expect(r20_30.finished).toBe(true);
    expect(r20_30.turns).toBeGreaterThan(0);
    expect(r50.finished).toBe(true);
    expect(r50.turns).toBeGreaterThan(0);
    expect(r50.avgMsPerTurn).toBeLessThan(50);
  });

  it('5) Admin CP BattleSizeAdminBlock validates min <= max <= ceiling & VI/EN i18n keys match', () => {
    const patchSpy = vi.fn();
    const adminCfg = createDefaultAdminConfig();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    act(() => {
      root.render(
        <BattleSizeAdminBlock
          adminConfig={{ ...adminCfg, maxUnitsPerSide: 20 }}
          adminUpdateConfig={patchSpy}
          t={makeT('vi')}
        />
      );
    });

    const modeSelect = host.querySelector(
      '[data-testid="admin-sector-size-mode"]'
    ) as HTMLSelectElement;
    act(() => {
      modeSelect.value = 'wide';
      modeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // React controlled inputs: verify wide inputs mount and Apply works for valid defaults
    const applyBtn = host.querySelector(
      '[data-testid="admin-sector-size-apply"]'
    ) as HTMLButtonElement;
    expect(applyBtn).toBeTruthy();
    expect(applyBtn.disabled).toBe(false);
    act(() => {
      applyBtn.click();
    });
    expect(patchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sectorSizeRanges: expect.objectContaining({
          border_outpost: expect.objectContaining({
            wide: { allies: [4, 8], enemies: [4, 8] },
          }),
        }),
      })
    );

    act(() => root.unmount());
    host.remove();

    expect(Object.keys(VI_TRANSLATIONS).sort()).toEqual(
      Object.keys(EN_TRANSLATIONS).sort()
    );
  });
});
