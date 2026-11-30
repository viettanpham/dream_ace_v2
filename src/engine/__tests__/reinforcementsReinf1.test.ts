import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import {
  DEFAULT_REINFORCEMENTS_CONFIG,
  rollReinforcements,
  sanitizeReinforcementsConfig,
} from '../battleSize';
import { createInitialBattleState } from '../combat';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBattleSideSizes(battle: ReturnType<typeof createInitialBattleState>) {
  const allies = battle.units.filter((u) => u.side === 'ally').length;
  const enemies = battle.units.filter((u) => u.side === 'enemy').length;
  return { allies, enemies };
}

describe('TASK REINF-1 — Defender reinforcements', () => {
  it('1) assault on a capital with a seeded rng adds 3..10 enemies, keeps allies unchanged, and logs SYSTEM line', () => {
    const { pilot } = createFreshCampaignState('Pilot', 'striker');
    const capital = getMapNodes().find((s) => s.baseType === 'capital')!;
    expect(capital).toBeDefined();
    const adminConfig = createDefaultAdminConfig();

    const baseBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(42),
      null,
      {
        ...adminConfig,
        reinforcements: {
          ...DEFAULT_REINFORCEMENTS_CONFIG,
          enabled: false,
        },
      },
      'assault'
    );
    const reinfBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(42),
      null,
      adminConfig,
      'assault'
    );

    const baseSizes = getBattleSideSizes(baseBattle);
    const reinfSizes = getBattleSideSizes(reinfBattle);
    const delta = reinfSizes.enemies - baseSizes.enemies;

    expect(reinfSizes.allies).toBe(baseSizes.allies);
    expect(delta).toBeGreaterThanOrEqual(3);
    expect(delta).toBeLessThanOrEqual(10);

    const reinfLog = reinfBattle.log.find(
      (entry) => entry.templateKey === 'log.defenderReinforcements'
    );
    expect(reinfLog).toBeDefined();
    expect(reinfLog!.tag).toBe('SYSTEM');
    expect(formatCombatLogMessage('vi', reinfLog!)).toBe(
      `Quân tiếp viện phòng thủ: +${delta} tàu (bên địch)`
    );
    expect(formatCombatLogMessage('en', reinfLog!)).toBe(
      `Defender reinforcements: +${delta} ships (enemy side)`
    );
  });

  it('2) defend on a base increases allySize with extra NPC wingmen and keeps enemySize unchanged', () => {
    const { pilot } = createFreshCampaignState('Pilot', 'striker');
    const capital = getMapNodes().find((s) => s.baseType === 'capital')!;
    const adminConfig = createDefaultAdminConfig();

    const baseBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(77),
      null,
      {
        ...adminConfig,
        reinforcements: {
          ...DEFAULT_REINFORCEMENTS_CONFIG,
          enabled: false,
        },
      },
      'defend'
    );
    const reinfBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(77),
      null,
      adminConfig,
      'defend'
    );

    const baseSizes = getBattleSideSizes(baseBattle);
    const reinfSizes = getBattleSideSizes(reinfBattle);
    const delta = reinfSizes.allies - baseSizes.allies;

    expect(reinfSizes.enemies).toBe(baseSizes.enemies);
    expect(delta).toBeGreaterThanOrEqual(3);
    expect(delta).toBeLessThanOrEqual(10);

    const reinfLog = reinfBattle.log.find(
      (entry) => entry.templateKey === 'log.defenderReinforcements'
    );
    expect(reinfLog).toBeDefined();
    expect(formatCombatLogMessage('vi', reinfLog!)).toBe(
      `Quân tiếp viện phòng thủ: +${delta} tàu (bên ta)`
    );
  });

  it('3) patrol, battleSizeOverride set, or disabled produces zero reinforcements and no log', () => {
    const { pilot } = createFreshCampaignState('Pilot', 'striker');
    const capital = getMapNodes().find((s) => s.baseType === 'capital')!;
    const adminConfig = createDefaultAdminConfig();

    // Disabled -> identical to baseline for a fixed seed, no log
    const disabledBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(99),
      null,
      {
        ...adminConfig,
        reinforcements: {
          ...DEFAULT_REINFORCEMENTS_CONFIG,
          enabled: false,
        },
      },
      'assault'
    );
    expect(
      disabledBattle.log.some(
        (entry) => entry.templateKey === 'log.defenderReinforcements'
      )
    ).toBe(false);
    expect(
      rollReinforcements(makeSeededRng(99), 'capital', {
        ...DEFAULT_REINFORCEMENTS_CONFIG,
        enabled: false,
      })
    ).toBe(0);
    expect(
      rollReinforcements(makeSeededRng(99), 'unknown_base', DEFAULT_REINFORCEMENTS_CONFIG)
    ).toBe(0);

    // Patrol -> no reinforcements
    const patrolBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(99),
      null,
      adminConfig,
      'patrol'
    );
    const patrolSizes = getBattleSideSizes(patrolBattle);
    expect(patrolSizes.enemies).toBe(capital.squadSize);
    expect(patrolSizes.allies).toBe(capital.squadSize);
    expect(
      patrolBattle.log.some(
        (entry) => entry.templateKey === 'log.defenderReinforcements'
      )
    ).toBe(false);

    // battleSizeOverride set -> override wins, no reinforcements
    const overrideBattle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(99),
      null,
      {
        ...adminConfig,
        battleSizeOverride: 6,
      },
      'assault'
    );
    const overrideSizes = getBattleSideSizes(overrideBattle);
    expect(overrideSizes.allies).toBe(6);
    expect(overrideSizes.enemies).toBe(6);
    expect(
      overrideBattle.log.some(
        (entry) => entry.templateKey === 'log.defenderReinforcements'
      )
    ).toBe(false);
  });

  it('4) reinforced defender size is clamped to maxUnitsPerSide ceiling', () => {
    const { pilot } = createFreshCampaignState('Pilot', 'striker');
    const capital = getMapNodes().find((s) => s.baseType === 'capital')!;
    const adminConfig = createDefaultAdminConfig();

    const battle = createInitialBattleState(
      pilot,
      capital.id,
      makeSeededRng(15),
      null,
      {
        ...adminConfig,
        maxUnitsPerSide: 10,
        reinforcements: {
          ...DEFAULT_REINFORCEMENTS_CONFIG,
          enabled: true,
          byBaseType: {
            ...DEFAULT_REINFORCEMENTS_CONFIG.byBaseType,
            capital: { min: 15, max: 20 },
          },
        },
      },
      'assault'
    );

    const sizes = getBattleSideSizes(battle);
    expect(sizes.allies).toBe(capital.squadSize);
    expect(sizes.enemies).toBe(10);
    const reinfLog = battle.log.find(
      (entry) => entry.templateKey === 'log.defenderReinforcements'
    );
    expect(reinfLog?.params?.n).toBe(10 - capital.squadSize);
  });

  it('5) sanitizeReinforcementsConfig swaps min > max, clamps >= 0 ints, and fills defaults for missing base types', () => {
    const sanitized = sanitizeReinforcementsConfig({
      enabled: false,
      byBaseType: {
        capital: { min: 12.9, max: 4.2 },
        outpost: { min: -5, max: 3 },
      },
    });

    expect(sanitized.enabled).toBe(false);
    expect(sanitized.byBaseType.capital).toEqual({ min: 4, max: 12 });
    expect(sanitized.byBaseType.outpost).toEqual({ min: 0, max: 3 });
    expect(sanitized.byBaseType.fortress).toEqual({ min: 1, max: 4 });
    expect(sanitized.byBaseType.shipyard).toEqual({ min: 1, max: 4 });
    expect(sanitized.byBaseType.colony).toEqual({ min: 1, max: 4 });
    expect(sanitized.byBaseType.relay).toEqual({ min: 1, max: 4 });
  });
});
