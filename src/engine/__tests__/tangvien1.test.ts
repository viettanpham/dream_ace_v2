import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import type { AdminConfig, PilotAccount } from '../../types/game';
import {
  addBaseBuffEvent,
  BASE_BUFF_IDS,
  DEFAULT_BASE_BUFFS_CONFIG,
  getBaseBuffView,
  getTangVienInfo,
  getTangVienStacks,
  onBaseFactionChanged,
} from '../baseBuffs';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { sanitizeReinforcementsConfig } from '../battleSize';
import { createInitialBattleState } from '../combat';
import { sanitizeForceCommitConfig } from '../forceCommit';
import { createFreshCampaignState } from '../migration';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCleanAdminConfig(base: AdminConfig): AdminConfig {
  return {
    ...base,
    events: [],
    baseBuffs: DEFAULT_BASE_BUFFS_CONFIG,
    reinforcements: sanitizeReinforcementsConfig({
      ...(base.reinforcements ?? {}),
      enabled: false,
    }),
    baseLife: {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: false,
        garrison: false,
        chiVien: false,
        security: false,
      },
    },
    forceCommit: {
      ...sanitizeForceCommitConfig(base.forceCommit),
      switchOn: false,
    },
  };
}

describe('TASK TANGVIEN-1 — Base buff Tăng viện', () => {
  it('1. loss adds a stack to the winner up to cap 5, draw has no effect, and logs source lines', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    expect(alliedNode).toBeTruthy();

    let pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          buffs: undefined,
          tangVien: undefined,
        },
      },
    };

    // Lose 2 patrol battles -> hostile gets 2 stacks + source log "Thua 2 trận tuần tra: địch +2 Tăng viện"
    for (let i = 0; i < 2; i++) {
      pilot = addBaseBuffEvent(
        pilot,
        alliedNode.id,
        {
          type: 'battle',
          source: 'player',
          holderOutcome: 'lose',
          battleKind: 'patrol',
        },
        10 + i,
        DEFAULT_BASE_BUFFS_CONFIG
      );
    }
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(2);

    const viewAt2 = getBaseBuffView(
      pilot,
      alliedNode.id,
      'vi',
      DEFAULT_BASE_BUFFS_CONFIG
    );
    const tvRowAt2 = viewAt2.find((r) => r.id === BASE_BUFF_IDS.TANG_VIEN);
    expect(tvRowAt2).toBeDefined();
    expect(tvRowAt2?.reasonText).toBe('Thua 2 trận tuần tra: địch +2 Tăng viện');

    // Draw/retreat = no change
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'draw',
        battleKind: 'patrol',
      },
      12,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(2);

    // 1 more loss -> rank 3: "[Tăng viện R3] +3~6 GEAR"
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'lose',
        battleKind: 'defend',
      },
      13,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    const info3 = getTangVienInfo(
      pilot,
      alliedNode.id,
      DEFAULT_BASE_BUFFS_CONFIG,
      'hostile'
    );
    expect(info3).toEqual({ side: 'hostile', stacks: 3, gearRange: [3, 6] });
    const viewAt3 = getBaseBuffView(
      pilot,
      alliedNode.id,
      'vi',
      DEFAULT_BASE_BUFFS_CONFIG
    );
    const tvRowAt3 = viewAt3.find((r) => r.id === BASE_BUFF_IDS.TANG_VIEN);
    expect(`[${tvRowAt3?.name} R${tvRowAt3?.rank}] ${tvRowAt3?.effectText}`).toBe(
      '[Tăng viện R3] +3~6 GEAR'
    );

    // 5 more losses -> capped at maxStacks (5)
    for (let i = 0; i < 5; i++) {
      pilot = addBaseBuffEvent(
        pilot,
        alliedNode.id,
        {
          type: 'battle',
          source: 'raid',
          holderOutcome: 'lose',
          battleKind: 'defend',
        },
        20 + i,
        DEFAULT_BASE_BUFFS_CONFIG
      );
    }
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(5);
  });

  it('2. a win by the other side clears the stacked side, and ownership change clears all stacks', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    let pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          buffs: undefined,
          tangVien: undefined,
        },
      },
    };

    // Accumulate 3 hostile stacks
    for (let i = 0; i < 3; i++) {
      pilot = addBaseBuffEvent(
        pilot,
        alliedNode.id,
        {
          type: 'battle',
          source: 'player',
          holderOutcome: 'lose',
          battleKind: 'defend',
        },
        10 + i,
        DEFAULT_BASE_BUFFS_CONFIG
      );
    }
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(3);

    // Base holder wins 1 battle against hostile -> clears hostile stacks to 0
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'win',
        battleKind: 'defend',
      },
      15,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(0);
    expect(
      getTangVienInfo(pilot, alliedNode.id, DEFAULT_BASE_BUFFS_CONFIG, 'hostile')
    ).toBeNull();

    // Rebuild both hostile and pirate stacks, then change base ownership -> all cleared
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'player',
        holderOutcome: 'lose',
        battleKind: 'defend',
      },
      16,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'pirate',
        holderOutcome: 'lose',
        battleKind: 'pirate',
        isPirate: true,
      },
      17,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(1);
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'pirate', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(1);

    pilot = onBaseFactionChanged(
      pilot,
      alliedNode.id,
      'allied',
      'hostile',
      18,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(0);
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'pirate', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(0);
  });

  it('3. extra GEAR is rolled in [stacks*min, stacks*max] and trimmed by battleCeiling with trim count logged', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const baseAdmin = makeCleanAdminConfig(fresh.adminConfig);
    const adminNoCap: AdminConfig = {
      ...baseAdmin,
      maxUnitsPerSide: 20,
      sectorSizeRanges: {
        ...(baseAdmin.sectorSizeRanges ?? {}),
        [alliedNode.id]: { fixed: 4 },
      },
    };

    const cleanPilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          buffs: undefined,
          tangVien: undefined,
        },
      },
    };

    // Baseline battle without Tăng viện -> 4 enemies
    const baseline = createInitialBattleState(
      cleanPilot,
      alliedNode.id,
      makeSeededRng(42),
      null,
      adminNoCap,
      'patrol'
    );
    const baseEnemyCount = baseline.units.filter((u) => u.side === 'enemy').length;
    expect(baseEnemyCount).toBe(4);

    // Give hostile 3 stacks -> +3..6 extra GEAR
    let stackedPilot = cleanPilot;
    for (let i = 0; i < 3; i++) {
      stackedPilot = addBaseBuffEvent(
        stackedPilot,
        alliedNode.id,
        {
          type: 'battle',
          source: 'player',
          holderOutcome: 'lose',
          battleKind: 'patrol',
        },
        10 + i,
        DEFAULT_BASE_BUFFS_CONFIG
      );
    }

    const boosted = createInitialBattleState(
      stackedPilot,
      alliedNode.id,
      makeSeededRng(42),
      null,
      adminNoCap,
      'patrol'
    );
    const boostedEnemyCount = boosted.units.filter((u) => u.side === 'enemy').length;
    const added = boostedEnemyCount - baseEnemyCount;
    expect(added).toBeGreaterThanOrEqual(3);
    expect(added).toBeLessThanOrEqual(6);

    const tvLog = boosted.log.find((e) => e.templateKey === 'log.tangVien');
    expect(tvLog).toBeDefined();
    expect(tvLog?.params?.stacks).toBe(3);
    expect(tvLog?.params?.added).toBe(added);
    expect(tvLog?.params?.trimmed).toBe(0);

    // Tight ceiling = 6 -> base 4 + rolled (3..6) must trim to 6 and log trimmed > 0
    const adminTightCap: AdminConfig = {
      ...adminNoCap,
      maxUnitsPerSide: 6,
    };
    const trimmedBattle = createInitialBattleState(
      stackedPilot,
      alliedNode.id,
      makeSeededRng(42),
      null,
      adminTightCap,
      'patrol'
    );
    const trimmedEnemies = trimmedBattle.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    expect(trimmedEnemies).toBe(6);

    const trimmedLog = trimmedBattle.log.find(
      (e) => e.templateKey === 'log.tangVien'
    );
    expect(trimmedLog).toBeDefined();
    expect(trimmedLog?.params?.added).toBe(2);
    expect(Number(trimmedLog?.params?.trimmed ?? 0)).toBeGreaterThanOrEqual(1);
    const formattedVi = formatCombatLogMessage('vi', trimmedLog!);
    expect(formattedVi).toContain('Tăng viện x3');
    expect(formattedVi).toContain('cắt');
  });

  it('4. pirates gain independent stacks on pirate losses at that base and spawn extra pirate GEAR', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const baseAdmin = makeCleanAdminConfig(fresh.adminConfig);
    const adminCfg: AdminConfig = {
      ...baseAdmin,
      maxUnitsPerSide: 20,
      sectorSizeRanges: {
        ...(baseAdmin.sectorSizeRanges ?? {}),
        [alliedNode.id]: { fixed: 3 },
      },
    };

    let pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          buffs: undefined,
          tangVien: undefined,
        },
      },
    };

    // Lose 2 pirate battles (one player pirate, one auto pirate) -> pirates gain 2 stacks, hostile stays 0
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'pirate',
        holderOutcome: 'lose',
        battleKind: 'pirate',
        isPirate: true,
      },
      30,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'auto',
        holderOutcome: 'lose',
        battleKind: 'pirate',
        isPirate: true,
      },
      31,
      DEFAULT_BASE_BUFFS_CONFIG
    );

    expect(
      getTangVienStacks(pilot, alliedNode.id, 'pirate', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(2);
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'hostile', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(0);
    expect(
      getTangVienInfo(pilot, alliedNode.id, DEFAULT_BASE_BUFFS_CONFIG, 'pirate')
    ).toEqual({ side: 'pirate', stacks: 2, gearRange: [2, 4] });

    // Baseline pirate battle without Tăng viện
    const basePiratePilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedNode.id]: {
          ...pilot.baseStates[alliedNode.id],
          tangVien: undefined,
        },
      },
    };
    const basePirateBattle = createInitialBattleState(
      basePiratePilot,
      alliedNode.id,
      makeSeededRng(99),
      null,
      adminCfg,
      'event',
      'pir_1_1_test'
    );
    const basePirateCount = basePirateBattle.units.filter(
      (u) => u.side === 'enemy'
    ).length;

    // Pirate battle at that base gets +2..4 extra GEAR from 2 pirate stacks
    const pirateBattle = createInitialBattleState(
      pilot,
      alliedNode.id,
      makeSeededRng(99),
      null,
      adminCfg,
      'event',
      'pir_1_1_test'
    );
    const pirateEnemyCount = pirateBattle.units.filter(
      (u) => u.side === 'enemy'
    ).length;
    const pirateDelta = pirateEnemyCount - basePirateCount;
    expect(pirateDelta).toBeGreaterThanOrEqual(2);
    expect(pirateDelta).toBeLessThanOrEqual(4);

    // Winning a pirate battle clears pirate stacks
    pilot = addBaseBuffEvent(
      pilot,
      alliedNode.id,
      {
        type: 'battle',
        source: 'pirate',
        holderOutcome: 'win',
        battleKind: 'pirate',
        isPirate: true,
      },
      32,
      DEFAULT_BASE_BUFFS_CONFIG
    );
    expect(
      getTangVienStacks(pilot, alliedNode.id, 'pirate', DEFAULT_BASE_BUFFS_CONFIG)
    ).toBe(0);
  });
});
