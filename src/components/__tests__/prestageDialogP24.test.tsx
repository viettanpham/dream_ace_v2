// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BattleState,
  CombatUnit,
  Fleet,
  MechClassId,
  PilotAccount,
} from '../../types/game';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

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
    deployedGearId: 'striker',
    squadSize: 8 as BattleState['squadSize'],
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

function makeCommanderFleet(
  id: string,
  status: Fleet['status'],
  locationId: string,
  ready: number
): Fleet {
  return {
    id,
    name: `Fleet ${id}`,
    faction: 'ally',
    kind: 'commander',
    role: 'escort',
    status,
    locationId,
    homeSectorId: locationId,
    targetSectorId: null,
    route: [],
    routeIndex: 0,
    travelDaysLeft: 0,
    pool: { ready, damagedUntil: [], restUntil: [] },
    cap: Math.max(ready, 10),
    supply: 100,
    morale: 100,
    autoOrder: 'wait',
    createdDay: 1,
  } as unknown as Fleet;
}

describe('P2-4 ITEM 0 — PrestageDialog scroll layout & escort controls', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 800,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    useGameStore.setState({ battle: null, autoBattleEnabled: false });
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function setupPilotWithFleets(
    sectorId: string,
    allyFleets: Fleet[]
  ): PilotAccount {
    const fresh = createFreshCampaignState('Cmdr', 'striker', () => 0.5);
    const pilot: PilotAccount = {
      ...fresh.pilot,
      lastBattleSectorId: sectorId,
      baseStates: {
        ...fresh.pilot.baseStates,
        [sectorId]: {
          ...(fresh.pilot.baseStates?.[sectorId] ?? {
            faction: 'allied',
            level: 1,
            siegeHp: 1000,
            siegeShield: 500,
          }),
          faction: 'allied',
        },
      },
      fleets: {
        ...(fresh.pilot.fleets ?? { reserve: { ally: 0, enemy: 0 } }),
        ally: allyFleets,
        enemy: [],
      },
    };
    useGameStore.setState({
      language: 'vi',
      screen: 'BATTLE',
      autoBattleEnabled: false,
      adminConfig: createDefaultAdminConfig(),
      pilot,
      battle: null,
    });
    return pilot;
  }

  it('1) footer is outside prestage-scroll-body and escort line is inside it on both PC and phone', () => {
    const sectorId = 'border_outpost';
    setupPilotWithFleets(sectorId, [
      makeCommanderFleet('f_escort', 'escort', sectorId, 6),
    ]);
    const units = [
      makeUnit('a_cmdr', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('a_f1', 'Escort 1', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_escort',
      }),
      makeUnit('e1', 'Enemy 1', 'enemy', 'interceptor', 10),
    ];

    const renderAndCheck = () => {
      act(() => {
        root.render(
          createElement(PrestageDialog, {
            battle: makeBattle(units, { sectorId, kind: 'patrol' }),
            supplyRows: [],
            adminConfig: createDefaultAdminConfig(),
            autoLoopActive: false,
            lang: 'vi',
            t,
            onConfirm: () => {},
          })
        );
      });
      const scrollBody = container.querySelector(
        '[data-testid="prestage-scroll-body"]'
      );
      const footer = container.querySelector('[data-testid="prestage-footer"]');
      const escortLine = container.querySelector(
        '[data-testid="prestage-escort-line"]'
      );
      expect(scrollBody).not.toBeNull();
      expect(footer).not.toBeNull();
      expect(escortLine).not.toBeNull();
      expect(scrollBody!.contains(footer)).toBe(false);
      expect(scrollBody!.contains(escortLine)).toBe(true);
    };

    // Desktop
    renderAndCheck();

    // Phone 360px
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 360,
    });
    renderAndCheck();
  });

  it('2) typing a number over M clamps to M and shows cap note when available > M', () => {
    const sectorId = 'border_outpost';
    const adminConfig = createDefaultAdminConfig();
    adminConfig.maxUnitsPerSide = 6; // 1 player + up to 5 fleet GEAR => M <= 5 while available = 12
    setupPilotWithFleets(sectorId, [
      makeCommanderFleet('f_escort', 'escort', sectorId, 12),
    ]);
    const onChangeCmdrPick = vi.fn();
    const units = [
      makeUnit('a_cmdr', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      makeUnit('a_f1', 'Escort 1', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_escort',
      }),
      makeUnit('e1', 'Enemy 1', 'enemy', 'interceptor', 10),
    ];

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle: makeBattle(units, {
            sectorId,
            kind: 'patrol',
            enemySize: 6,
          }),
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t,
          onConfirm: () => {},
          onChangeCmdrPick,
        })
      );
    });

    const countLabel = container.querySelector(
      '[data-testid="prestage-escort-count"]'
    )?.textContent;
    const match = countLabel?.match(/\/\s*(\d+)/);
    expect(match).not.toBeNull();
    const maxM = Number(match![1]);
    expect(maxM).toBeGreaterThan(0);
    expect(maxM).toBeLessThan(12);

    const capNote = container.querySelector(
      '[data-testid="prestage-escort-cap-note"]'
    );
    expect(capNote?.textContent).toBe(
      `Có 12 GEAR, trận này nhận tối đa ${maxM}`
    );

    const input = container.querySelector(
      '[data-testid="prestage-escort-input"]'
    ) as HTMLInputElement;
    expect(input).not.toBeNull();

    const setNativeValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!;
    act(() => {
      setNativeValue.call(input, '999');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      );
    });

    expect(onChangeCmdrPick).toHaveBeenCalledWith(maxM);
    expect(input.value).toBe(String(maxM));
  });

  it('3) with posted + escort fleets, current counts both and Max sends M', () => {
    const sectorId = 'border_outpost';
    const adminConfig = createDefaultAdminConfig();
    adminConfig.maxUnitsPerSide = 8; // 1 player + up to 7 fleet GEAR
    setupPilotWithFleets(sectorId, [
      makeCommanderFleet('f_posted', 'at_base', sectorId, 3),
      makeCommanderFleet('f_escort', 'escort', sectorId, 6),
    ]);
    const onChangeCmdrPick = vi.fn();
    const units = [
      makeUnit('a_cmdr', 'Cmdr', 'ally', 'striker', 10, { isPlayer: true }),
      // 2 from posted fleet + 2 from escort fleet = 4 total commander GEAR in battle
      makeUnit('a_p1', 'Posted 1', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_posted',
      }),
      makeUnit('a_p2', 'Posted 2', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_posted',
      }),
      makeUnit('a_e1', 'Escort 1', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_escort',
      }),
      makeUnit('a_e2', 'Escort 2', 'ally', 'striker', 10, {
        forceGroup: 'fleet',
        fleetId: 'f_escort',
      }),
      makeUnit('e1', 'Enemy 1', 'enemy', 'interceptor', 10),
    ];

    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle: makeBattle(units, {
            sectorId,
            kind: 'patrol',
            enemySize: 8,
          }),
          supplyRows: [],
          adminConfig,
          autoLoopActive: false,
          lang: 'vi',
          t,
          onConfirm: () => {},
          onChangeCmdrPick,
        })
      );
    });

    const input = container.querySelector(
      '[data-testid="prestage-escort-input"]'
    ) as HTMLInputElement;
    expect(input.value).toBe('4');

    const countLabel = container.querySelector(
      '[data-testid="prestage-escort-count"]'
    )?.textContent;
    const maxM = Number(countLabel?.match(/\/\s*(\d+)/)?.[1]);
    expect(maxM).toBeGreaterThan(4);
    expect(maxM).toBeLessThanOrEqual(7);

    const maxBtn = container.querySelector(
      '[data-testid="prestage-escort-max"]'
    ) as HTMLButtonElement;
    act(() => {
      maxBtn.click();
    });
    expect(onChangeCmdrPick).toHaveBeenCalledWith(maxM);
  });
});
