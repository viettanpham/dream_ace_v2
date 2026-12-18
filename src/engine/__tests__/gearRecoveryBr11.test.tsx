// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PrestageDialog } from '../../components/PrestageDialog';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  CombatUnit,
  PilotAccount,
} from '../../types/game';
import { initBaseLife, runLifeUpdate } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { applyPostBattleGarrisonConsequences } from '../chiVien';
import { createInitialBattleState } from '../combat';
import {
  formatGroupReadinessText,
  getBaseSpareSlotsTotal,
  getGroupReadiness,
  SPARE_GEAR_BUILDING_ID,
} from '../gearRecovery';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { createDefaultPilotAccount } from '../stats';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeSeededRng(seed: number): () => number {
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
    pop: 10000,
    supply: 100,
    score: 25,
    traits: [],
    fund: 50000,
    garrison: { ready: 4, damagedUntil: [], restUntil: [] },
    support: { ready: 0, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeFreshPilotAndAdmin(): {
  pilot: PilotAccount;
  admin: AdminConfig;
} {
  const admin = createDefaultAdminConfig();
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.life = true;
  lifeCfg.switches.garrison = true;
  lifeCfg.switches.chiVien = false;
  lifeCfg.switches.economy = false;
  admin.baseLife = lifeCfg;
  admin.maxUnitsPerSide = 50;

  let pilot = createDefaultPilotAccount('Commander', 'striker');
  pilot = initBaseLife(pilot, lifeCfg, undefined, 'br11-seed', 0);
  pilot = {
    ...pilot,
    worldClock: { ...pilot.worldClock, worldDay: 0 },
    squadFormation: (pilot.squadFormation ?? []).filter((u) => u.isPlayer),
    hiredWingman: null,
  };
  return { pilot, admin };
}

function makeDestroyedBaseUnit(
  id: string,
  sectorId: string,
  opts?: {
    spare?: boolean;
    forceGroup?: 'garrison' | 'local' | 'orbital' | 'patrol';
  }
): CombatUnit {
  return {
    id,
    name: id,
    classId: 'striker',
    side: 'ally',
    isPlayer: false,
    isBoss: false,
    alive: false,
    hp: 0,
    shield: 0,
    sp: 0,
    maxSp: 100,
    level: 5,
    baseStats: {
      atk: 10,
      def: 10,
      hp: 100,
      shield: 50,
      speed: 10,
      crit: 5,
      dodge: 5,
      accuracy: 95,
    },
    derived: {
      maxHp: 1000,
      maxShield: 500,
      maxSp: 100,
      speed: 100,
      attackPower: 100,
      defenseRating: 50,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 100,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 10,
      passiveSkillDmgPct: 0,
    },
    row: 'front',
    skills: [],
    cooldowns: {},
    statuses: [],
    garrisonFrom: sectorId,
    forceGroup: opts?.forceGroup ?? 'garrison',
    ...(opts?.spare ? { spare: true } : {}),
  } as unknown as CombatUnit;
}

describe('TASK BR-11 — Lost GEAR recovery & Bến GEAR dự phòng', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
  });

  it('(a) defend LOST: 3 GEAR destroyed -> 3 entries repair 10 / rest 5, ready unchanged until day 10, none permanently removed', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const alliedNode = getMapNodes().find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital' &&
        n.baseType !== 'shipyard'
    )!;

    const prepared: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 0 },
      baseStates: {
        ...pilot.baseStates,
        [alliedNode.id]: {
          ...pilot.baseStates[alliedNode.id],
          faction: 'allied',
          life: makeLife({
            garrison: { ready: 4, damagedUntil: [], restUntil: [] },
          }),
        },
      },
    };

    const deadUnits = [
      makeDestroyedBaseUnit('ally_g1', alliedNode.id),
      makeDestroyedBaseUnit('ally_g2', alliedNode.id),
      makeDestroyedBaseUnit('ally_g3', alliedNode.id),
    ];

    // Defend LOST on day 0
    const afterLoss = applyPostBattleGarrisonConsequences(
      prepared,
      deadUnits,
      alliedNode.id,
      'defend',
      false,
      admin.baseLife,
      undefined,
      admin.baseBuffs,
      undefined,
      admin.gearRecovery,
      admin.baseTypes
    );

    const g0 = afterLoss.baseStates[alliedNode.id].life!.garrison;
    expect(g0.ready).toBe(1);
    expect(g0.damagedUntil).toEqual([10, 10, 10]);
    expect(g0.restUntil).toEqual([5, 5, 5]);
    expect(g0.ready + g0.damagedUntil.length).toBe(4); // none permanently removed

    const rDay0 = getGroupReadiness(g0, { currentDay: 0 });
    expect(rDay0).toEqual({
      ready: 1,
      total: 4,
      repairing: 3,
      resting: 0,
      spareFlying: 0,
    });
    expect(formatGroupReadinessText(rDay0, 'vi')).toBe(
      'Có thể xuất chiến 1/4 GEAR (Đang sửa 3/3)'
    );

    // Day 5: pilots rested, GEAR still repairing -> ready still 1
    const afterDay5 = runLifeUpdate(
      afterLoss,
      admin.baseLife!,
      5,
      makeSeededRng(1)
    );
    expect(afterDay5.pilot.baseStates[alliedNode.id].life!.garrison.ready).toBe(1);

    // Day 9: still repairing -> ready still 1
    const afterDay9 = runLifeUpdate(
      afterDay5.pilot,
      admin.baseLife!,
      9,
      makeSeededRng(2)
    );
    expect(afterDay9.pilot.baseStates[alliedNode.id].life!.garrison.ready).toBe(1);

    // Day 10: both repair (10) and rest (5) passed -> all 4 ready again
    const afterDay10 = runLifeUpdate(
      afterDay9.pilot,
      admin.baseLife!,
      10,
      makeSeededRng(3)
    );
    const g10 = afterDay10.pilot.baseStates[alliedNode.id].life!.garrison;
    expect(g10.ready).toBe(4);
    expect(g10.damagedUntil).toEqual([]);
    expect(g10.restUntil).toEqual([]);
  });

  it('(b) Bến tàu L3 repair -3 days reduces 10 repair days to 7', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const alliedNode = getMapNodes().find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'allied' &&
        n.baseType !== 'capital' &&
        n.baseType !== 'shipyard'
    )!;

    const prepared: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 10 },
      baseStates: {
        ...pilot.baseStates,
        [alliedNode.id]: {
          ...pilot.baseStates[alliedNode.id],
          faction: 'allied',
          life: makeLife({
            garrison: { ready: 2, damagedUntil: [], restUntil: [] },
            buildings: [{ id: 'ben_tau', level: 3, doneDay: null }],
            lastUpdateDay: 10,
          }),
        },
      },
    };

    const nextPilot = applyPostBattleGarrisonConsequences(
      prepared,
      [makeDestroyedBaseUnit('ally_g1', alliedNode.id)],
      alliedNode.id,
      'defend',
      false,
      admin.baseLife,
      undefined,
      admin.baseBuffs,
      undefined,
      admin.gearRecovery,
      admin.baseTypes
    );

    const g = nextPilot.baseStates[alliedNode.id].life!.garrison;
    expect(g.damagedUntil).toEqual([17]); // 10 + (10 - 3)
    expect(g.restUntil).toEqual([15]); // 10 + 5
  });

  it('(c) shipyard with Bến GEAR dự phòng L2 (4 slots): on day 6 two rested pilots fly spares at 85% stats; a destroyed spare blocks its slot 10 days', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const shipyardNode = getMapNodes().find(
      (n) => n.baseType === 'shipyard'
    )!;
    expect(shipyardNode).toBeDefined();

    const shipyardLife = makeLife({
      garrison: { ready: 2, damagedUntil: [10, 10], restUntil: [5, 5] },
      buildings: [{ id: SPARE_GEAR_BUILDING_ID, level: 2, doneDay: null }],
      lastUpdateDay: 6,
    });
    expect(
      getBaseSpareSlotsTotal(
        shipyardNode,
        shipyardLife,
        admin.baseLife,
        admin.baseTypes
      )
    ).toBe(4);

    const prepared: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 6 },
      baseStates: {
        ...pilot.baseStates,
        [shipyardNode.id]: {
          ...pilot.baseStates[shipyardNode.id],
          faction: 'allied',
          life: shipyardLife,
        },
      },
    };

    const adminFull: AdminConfig = {
      ...admin,
      forceCommit: {
        ...admin.forceCommit!,
        rows: {
          ...admin.forceCommit!.rows,
          local: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
          garrison: { defend: 100, assault: 0, patrol: 0, pirate: 0 },
          orbital: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
          patrol: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        },
      },
    };

    const battle = createInitialBattleState(
      prepared,
      shipyardNode.id,
      makeSeededRng(42),
      null,
      adminFull,
      'defend',
      null,
      undefined,
      undefined,
      true
    );

    const allyGarrisonUnits = battle.units.filter(
      (u) => u.side === 'ally' && !u.isPlayer && u.garrisonFrom === shipyardNode.id
    );
    const regularUnits = allyGarrisonUnits.filter((u) => !u.spare);
    const spareUnits = allyGarrisonUnits.filter((u) => u.spare);
    expect(regularUnits.length).toBe(2);
    expect(spareUnits.length).toBe(2);

    // Compare 85% spare stats vs identical 100% spare stats with same seed
    const refBattle = createInitialBattleState(
      prepared,
      shipyardNode.id,
      makeSeededRng(42),
      null,
      {
        ...adminFull,
        gearRecovery: {
          ...adminFull.gearRecovery!,
          spareStatPct: 100,
        },
      },
      'defend',
      null,
      undefined,
      undefined,
      true
    );
    const spareAt100 = refBattle.units.find(
      (u) => u.side === 'ally' && u.spare
    )!;
    const spareAt85 = spareUnits[0];
    expect(spareAt85.derived.maxHp).toBe(
      Math.max(1, Math.round(spareAt100.derived.maxHp * 0.85))
    );
    expect(spareAt85.derived.maxShield).toBe(
      Math.max(0, Math.round(spareAt100.derived.maxShield * 0.85))
    );
    expect(spareAt85.derived.attackPower).toBe(
      Math.max(1, Math.round(spareAt100.derived.attackPower * 0.85))
    );
    expect(spareAt85.derived.defenseRating).toBe(
      Math.max(0, Math.round(spareAt100.derived.defenseRating * 0.85))
    );

    // Destroy 1 spare unit on day 6 -> blocks 1 spare slot for 10 days (until day 16), no extra pilot rest
    const deadSpare: CombatUnit = { ...spareAt85, alive: false, hp: 0 };
    const afterSpareLoss = applyPostBattleGarrisonConsequences(
      prepared,
      [deadSpare],
      shipyardNode.id,
      'defend',
      true,
      adminFull.baseLife,
      undefined,
      adminFull.baseBuffs,
      undefined,
      adminFull.gearRecovery,
      adminFull.baseTypes
    );
    const nextLife = afterSpareLoss.baseStates[shipyardNode.id].life!;
    expect(nextLife.spareDamagedUntil).toEqual([16]);
    expect(nextLife.garrison.ready).toBe(2);
    expect(nextLife.garrison.damagedUntil).toEqual([10, 10]);
    expect(nextLife.garrison.restUntil).toEqual([5, 5]);
  });

  it('(d) old save pools load with restUntil filled, and turning the PrestageDialog spare switch OFF keeps spares home', () => {
    const { pilot, admin } = makeFreshPilotAndAdmin();
    const shipyardNode = getMapNodes().find(
      (n) => n.baseType === 'shipyard'
    )!;

    // Simulate an old v16 save where pools lack `restUntil` and adminConfig lacks `gearRecovery`
    const legacyLife = makeLife({
      garrison: { ready: 1, damagedUntil: [14, 18] },
      buildings: [{ id: SPARE_GEAR_BUILDING_ID, level: 2, doneDay: null }],
    });
    delete legacyLife.garrison.restUntil;

    const legacySave = {
      pilot: {
        ...pilot,
        baseStates: {
          ...pilot.baseStates,
          [shipyardNode.id]: {
            ...pilot.baseStates[shipyardNode.id],
            faction: 'allied',
            life: legacyLife,
          },
        },
      },
      adminConfig: {
        ...admin,
        gearRecovery: undefined,
      },
    };

    const migrated = migrateSaveData(
      legacySave,
      CURRENT_SAVE_VERSION,
      makeSeededRng(7)
    );
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const loadedGarrison =
      migrated.pilot.baseStates[shipyardNode.id].life!.garrison;
    expect(loadedGarrison.restUntil).toEqual([14, 18]);
    expect(migrated.adminConfig.gearRecovery?.switchOn).toBe(true);
    expect(migrated.adminConfig.gearRecovery?.spareStatPct).toBe(85);

    // PrestageDialog switch OFF removes ally spare units from battle (they stay home)
    const sparePilot: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 6 },
      baseStates: {
        ...pilot.baseStates,
        [shipyardNode.id]: {
          ...pilot.baseStates[shipyardNode.id],
          faction: 'allied',
          life: makeLife({
            garrison: { ready: 1, damagedUntil: [10, 10], restUntil: [5, 5] },
            buildings: [
              { id: SPARE_GEAR_BUILDING_ID, level: 2, doneDay: null },
            ],
            lastUpdateDay: 6,
          }),
        },
      },
    };
    const adminPrestage: AdminConfig = {
      ...admin,
      prestage: { enabled: true, countdownSec: 0, groupFromSize: 10 },
      forceCommit: {
        ...admin.forceCommit!,
        rows: {
          ...admin.forceCommit!.rows,
          local: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
          garrison: { defend: 100, assault: 0, patrol: 0, pirate: 0 },
          orbital: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
          patrol: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        },
      },
    };
    const battle = createInitialBattleState(
      sparePilot,
      shipyardNode.id,
      makeSeededRng(99),
      null,
      adminPrestage,
      'defend'
    );
    expect(
      battle.units.filter((u) => u.side === 'ally' && u.spare).length
    ).toBe(2);

    useGameStore.setState({
      pilot: sparePilot,
      adminConfig: adminPrestage,
      battle,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const t = (key: TranslationKey, params?: Record<string, string | number>) =>
      translate('vi', key, params);

    act(() => {
      root!.render(
        createElement(PrestageDialog, {
          battle: useGameStore.getState().battle!,
          supplyRows: [],
          adminConfig: adminPrestage,
          autoLoopActive: false,
          lang: 'vi',
          t,
          onConfirm: () => useGameStore.getState().confirmPrestage(),
          pilot: sparePilot,
        })
      );
    });

    const line = container.querySelector(
      '[data-testid="prestage-spare-gear-line"]'
    );
    expect(line?.textContent).toContain('GEAR dự phòng: 2 chiếc (85% chỉ số)');
    const toggle = container.querySelector(
      '[data-testid="prestage-spare-gear-switch"]'
    ) as HTMLButtonElement | null;
    expect(toggle).not.toBeNull();
    expect(toggle!.getAttribute('aria-checked')).toBe('true');

    // Click switch OFF -> ally spares removed from battle (they stay home)
    act(() => {
      toggle!.click();
    });
    const afterOff = useGameStore.getState().battle!;
    expect(
      afterOff.units.filter((u) => u.side === 'ally' && u.spare).length
    ).toBe(0);
    expect(afterOff.units.length).toBe(battle.units.length - 2);
  });
});
