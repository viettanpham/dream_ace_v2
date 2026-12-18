// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { getMapNodes } from '../../data/maps';
import { getBattleEnemyIntel } from '../../engine/enemyFaction';
import { neighbours } from '../../engine/frontline';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import {
  countEnemySupplyUses,
  DEFAULT_PRESTAGE_CONFIG,
  sanitizePrestageConfig,
} from '../../engine/prestage';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BattleState,
  CombatUnit,
  MechClassId,
  PilotAccount,
} from '../../types/game';
import { AdminPanel } from '../AdminPanel';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const tVi = (k: TranslationKey, p?: Record<string, string | number>) =>
  translate('vi', k, p);

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  classId: MechClassId,
  level: number,
  overrides: Partial<CombatUnit> = {}
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: 'front',
    formationCol: 0,
    isPlayer: false,
    classId,
    level,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 1000,
      maxShield: 500,
      maxSp: 100,
      speed: 80,
      attackPower: 50,
      defenseRating: 25,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 40,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
    },
    hp: 1000,
    shield: 500,
    sp: 100,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
    ...overrides,
  };
}

function makeBattle(
  units: CombatUnit[],
  overrides: Partial<BattleState> = {}
): BattleState {
  return {
    sectorId: 'border_outpost',
    kind: 'assault',
    deployedGearId: 'striker',
    squadSize: 4 as BattleState['squadSize'],
    round: 1,
    turnCounter: 0,
    turnOrder: units.map((u) => u.id),
    activeTurnIndex: 0,
    units,
    selectedTargetId: units.find((u) => u.side === 'enemy')?.id ?? null,
    selectedAllyTargetId: units.find((u) => u.side === 'ally')?.id ?? null,
    lastPlayerTargetId: units.find((u) => u.side === 'enemy')?.id ?? null,
    autoStopNotice: null,
    wingmanChat: null,
    log: [],
    events: [],
    roundSnapshots: [],
    fxEvents: [],
    popups: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
    prestage: { active: true, appliedByUnit: {} },
    ...overrides,
  };
}

function buildIntelFixture(): {
  pilot: PilotAccount;
  alliedId: string;
  visibleRemoteId: string;
  neighbourHostileId: string;
  reconId: string;
} {
  const { pilot } = createFreshCampaignState('Prep3Tester', 'striker', () => 0.5);
  const nodes = getMapNodes();
  const alliedIds = nodes
    .filter((n) => (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === 'allied')
    .map((n) => n.id);
  const hostileIds = nodes
    .filter((n) => (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === 'hostile')
    .map((n) => n.id);
  const alliedId = alliedIds[0];
  const neighbourHostileId = hostileIds.find((id) =>
    neighbours(id).some((nid) => alliedIds.includes(nid))
  )!;
  const remoteHostileIds = hostileIds.filter(
    (id) => !neighbours(id).some((nid) => alliedIds.includes(nid))
  );
  const visibleRemoteId = remoteHostileIds[0];
  const reconId = remoteHostileIds[1] ?? visibleRemoteId;

  const baseStates = { ...pilot.baseStates };
  const prevRecon = baseStates[reconId];
  baseStates[reconId] = {
    ...(prevRecon ?? {
      faction: 'hostile' as const,
      status: 'operational' as const,
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    }),
    life: {
      ...(prevRecon?.life ?? {
        tier: 1,
        pop: 1000,
        supply: 50,
        score: 50,
        traits: [],
        fund: 0,
        garrison: { ready: 2, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        buildings: [],
        lastUpdateDay: 0,
      }),
      intelUntil: 50,
    },
  };

  const fixturePilot: PilotAccount = {
    ...pilot,
    unlockedSectorIds: Array.from(
      new Set([...(pilot.unlockedSectorIds ?? []), alliedId, visibleRemoteId, reconId])
    ),
    worldClock: { ...pilot.worldClock, worldDay: 40 },
    baseStates,
  };

  return { pilot: fixturePilot, alliedId, visibleRemoteId, neighbourHostileId, reconId };
}

describe('TASK PREP-3 — Enemy statuses & supply bag by intel level', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
    const fresh = createFreshCampaignState('Prep3Tester', 'striker', () => 0.5);
    useGameStore.setState({
      language: 'vi',
      screen: 'BATTLE',
      adminConfig: createDefaultAdminConfig(),
      pilot: fresh.pilot,
      battle: null,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('1) enemy status chips always visible in list & grouped views, colored rose for buff and emerald for debuff, without (ẩn)', () => {
    const listUnits = [
      makeUnit('a1', 'Cmdr', 'ally', 'striker', 10, {
        isPlayer: true,
        statuses: [{ type: 'atk_up', turnsRemaining: 2, magnitude: 0.2 }],
      }),
      makeUnit('e1', 'Vanguard', 'enemy', 'siege', 12, {
        isBoss: true,
        statuses: [
          { type: 'atk_up', turnsRemaining: 3, magnitude: 0.25 },
          { type: 'def_down', turnsRemaining: 2, magnitude: 0.2 },
        ],
      }),
    ];

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle: makeBattle(listUnits),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });

    const enemyPanel = container.querySelector('[data-testid="prestage-side-enemy"]');
    expect(enemyPanel?.textContent).not.toContain('(ẩn)');
    const enemyChips = Array.from(
      container.querySelectorAll<HTMLElement>(
        '[data-testid="prestage-unit-buffs-e1"] > span'
      )
    );
    expect(enemyChips.length).toBe(2);
    expect(enemyChips[0].className).toContain('bg-rose-500/15');
    expect(enemyChips[0].className).toContain('text-rose-200');
    expect(enemyChips[1].className).toContain('bg-emerald-500/15');
    expect(enemyChips[1].className).toContain('text-emerald-200');

    // Grouped mode also shows enemy rose/emerald status chips and never (ẩn)
    const groupedAdmin = {
      ...createDefaultAdminConfig(),
      prestage: { ...DEFAULT_PRESTAGE_CONFIG, groupFromSize: 4 },
    };
    const groupedUnits = [
      makeUnit('a1', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('e1', 'E1', 'enemy', 'siege', 12, {
        isBoss: true,
        statuses: [
          { type: 'def_up', turnsRemaining: 2, magnitude: 0.2 },
          { type: 'def_down', turnsRemaining: 2, magnitude: 0.2 },
        ],
      }),
      makeUnit('e2', 'E2', 'enemy', 'siege', 11),
      makeUnit('e3', 'E3', 'enemy', 'siege', 10),
      makeUnit('e4', 'E4', 'enemy', 'siege', 10),
      makeUnit('e5', 'E5', 'enemy', 'siege', 10),
    ];

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle: makeBattle(groupedUnits),
          supplyRows: [],
          adminConfig: groupedAdmin,
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });

    const groupedEnemy = container.querySelector('[data-testid="prestage-group-enemy-siege"]');
    expect(groupedEnemy?.textContent).not.toContain('(ẩn)');
    expect(groupedEnemy?.innerHTML).toContain('bg-rose-500/15');
    expect(groupedEnemy?.innerHTML).toContain('bg-emerald-500/15');
  });

  it('2) enemy supply bag strip shows Không có tình báo at level 1, hint at level 2, count at level 3 (no item types), and respects level 4 = never', () => {
    const { pilot, visibleRemoteId, neighbourHostileId, reconId } =
      buildIntelFixture();
    const units = [
      makeUnit('a1', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('e1', 'E1', 'enemy', 'siege', 12),
      makeUnit('e2', 'E2', 'enemy', 'interceptor', 11),
      makeUnit('e_dead', 'EDead', 'enemy', 'interceptor', 10, { alive: false }),
    ];
    const supplyByUnit = {
      e1: {
        usedThisTurn: 0,
        usedCountsByTemplate: {},
        cooldownsByTemplate: {},
        stockByTemplate: { hp_1: 10 },
      },
      e2: {
        usedThisTurn: 0,
        usedCountsByTemplate: {},
        cooldownsByTemplate: {},
        stockByTemplate: { shield_2: 4 },
      },
      e_dead: {
        usedThisTurn: 0,
        usedCountsByTemplate: {},
        cooldownsByTemplate: {},
        stockByTemplate: { hp_1: 99 },
      },
    };
    expect(countEnemySupplyUses(units, supplyByUnit)).toBe(14);

    // Intel level 1 -> Không có tình báo + chip Tình báo cấp 1
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: visibleRemoteId, supplyByUnit }),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-strip"]')
        ?.textContent
    ).toContain('Không có tình báo');
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-chip"]')
        ?.textContent
    ).toBe('Tình báo cấp 1');

    // Intel level 2 with supplies -> có mang vật tư; with 0 uses -> không mang
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: neighbourHostileId, supplyByUnit }),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-strip"]')
        ?.textContent
    ).toContain('Túi vật tư: có mang vật tư');
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-chip"]')
        ?.textContent
    ).toBe('Tình báo cấp 2');

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: neighbourHostileId, supplyByUnit: {} }),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-strip"]')
        ?.textContent
    ).toContain('Túi vật tư: không mang');

    // Intel level 3 -> còn 14 lượt and never item type names
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: reconId, supplyByUnit }),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    const strip3 = container.querySelector(
      '[data-testid="prestage-enemy-intel-strip"]'
    )?.textContent;
    expect(strip3).toContain('Túi vật tư: còn 14 lượt');
    expect(strip3).not.toContain('HP');
    expect(strip3).not.toContain('Khiên');

    // enemyBagCountLevel = 4 (never) falls back to hint at level 3
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot,
          battle: makeBattle(units, { sectorId: reconId, supplyByUnit }),
          supplyRows: [],
          adminConfig: {
            ...createDefaultAdminConfig(),
            prestage: {
              ...DEFAULT_PRESTAGE_CONFIG,
              enemyBagHintLevel: 2,
              enemyBagCountLevel: 4,
            },
          },
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-strip"]')
        ?.textContent
    ).toContain('Túi vật tư: có mang vật tư');
  });

  it('3) defend battle uses the raid source base intel level when attackFromSectorId is set, else 2', () => {
    const { pilot, alliedId, visibleRemoteId, reconId } = buildIntelFixture();

    const pilotFromLevel1: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          attackFromSectorId: visibleRemoteId,
        },
      },
    };
    expect(getBattleEnemyIntel(pilotFromLevel1, alliedId, 'defend')).toBe(1);
    expect(getBattleEnemyIntel(pilotFromLevel1, alliedId, 'patrol')).toBe(2);

    const pilotFromLevel3: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          attackFromSectorId: reconId,
        },
      },
    };
    expect(getBattleEnemyIntel(pilotFromLevel3, alliedId, 'defend')).toBe(3);

    const units = [
      makeUnit('a1', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('e1', 'Raider', 'enemy', 'siege', 12),
    ];
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          pilot: pilotFromLevel3,
          battle: makeBattle(units, {
            sectorId: alliedId,
            kind: 'defend',
            supplyByUnit: {
              e1: {
                usedThisTurn: 0,
                usedCountsByTemplate: {},
                cooldownsByTemplate: {},
                stockByTemplate: { hp_1: 14 },
              },
            },
          }),
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t: tVi,
          onConfirm: () => {},
        })
      );
    });
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-chip"]')
        ?.textContent
    ).toBe('Tình báo cấp 3');
    expect(
      container.querySelector('[data-testid="prestage-enemy-intel-strip"]')
        ?.textContent
    ).toContain('Túi vật tư: còn 14 lượt');
  });

  it('4) sanitizePrestageConfig clamps enemyBagHintLevel/enemyBagCountLevel to 0..4 and AdminPanel renders both fields with Vietnamese live examples', () => {
    expect(sanitizePrestageConfig(undefined)).toMatchObject({
      enemyBagHintLevel: 2,
      enemyBagCountLevel: 3,
    });
    expect(
      sanitizePrestageConfig({ enemyBagHintLevel: -3, enemyBagCountLevel: 9 })
    ).toMatchObject({
      enemyBagHintLevel: 0,
      enemyBagCountLevel: 4,
    });

    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root.render(createElement(AdminPanel));
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
        .click();
    });
    act(() => {
      container
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-turn-phase"]'
        )!
        .click();
    });

    expect(
      container.querySelector(
        '[data-testid="admin-prestage-enemy-bag-hint-level-input"]'
      )
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-testid="admin-prestage-enemy-bag-count-level-example"]'
      )?.textContent
    ).toContain('Tình báo cấp 3 trở lên: thấy số lượt');
  });
});
