import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import type {
  AdminConfig,
  BaseRuntimeState,
  MechClassId,
  PilotAccount,
} from '../../types/game';
import { createInitialBattleState } from '../combatInit';
import { generateMapPack } from '../mapGenerator';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import { getStarterSupportMaxLevel } from '../starterSupport';
import {
  cloneWorldLevelConfig,
  DEFAULT_WORLD_LEVEL_CONFIG,
  getEffectiveStarterSupportWorldLevel,
  getWorldLevelView,
  updateWorldLevelPeaks,
} from '../worldLevel';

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

function buildPilotWithScenario(opts: {
  yearsPast: number;
  ownedGearLevels: number[];
  activeGearLevel?: number;
  allyCaptured: number;
  enemyCaptured: number;
}): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const rng = makeSeededRng(20261209);
  const fresh = createFreshCampaignState('WorldFloorTester', 'striker', rng);
  const adminConfig = createDefaultAdminConfig();
  adminConfig.worldLevel = cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG);
  adminConfig.worldTime = {
    ...adminConfig.worldTime!,
    daysPerMonth: 30,
  };

  const gearIds = Object.keys(fresh.pilot.gears) as MechClassId[];
  const gears = { ...fresh.pilot.gears };
  for (const id of gearIds) {
    gears[id] = { ...gears[id], owned: false, level: 1 };
  }

  let activeGearId: MechClassId = gearIds[0];
  opts.ownedGearLevels.forEach((lv, idx) => {
    const id = gearIds[idx];
    gears[id] = { ...gears[id], owned: true, level: lv };
  });

  if (opts.activeGearLevel !== undefined) {
    const activeIdx = opts.ownedGearLevels.length;
    activeGearId = gearIds[activeIdx];
    gears[activeGearId] = {
      ...gears[activeGearId],
      owned: true,
      level: opts.activeGearLevel,
    };
  }

  const nodes = getMapNodes();
  const baseStates: Record<string, BaseRuntimeState> = {};
  let allyCapLeft = opts.allyCaptured;
  let enemyCapLeft = opts.enemyCaptured;

  for (const node of nodes) {
    const st = fresh.pilot.baseStates[node.id];
    let faction = node.initialFaction;
    if (node.initialFaction !== 'allied' && allyCapLeft > 0) {
      faction = 'allied';
      allyCapLeft -= 1;
    } else if (node.initialFaction === 'allied' && enemyCapLeft > 0) {
      faction = 'hostile';
      enemyCapLeft -= 1;
    }
    baseStates[node.id] = {
      ...st,
      faction,
    };
  }

  const worldDay = opts.yearsPast * 30 * 12;
  const pilot: PilotAccount = {
    ...fresh.pilot,
    gears,
    activeGearId,
    baseStates,
    hiredWingman: null,
    squadFormation: [],
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay,
    },
  };

  return { pilot, adminConfig };
}

describe('LEVEL-FLOOR-1: World Level, VSS Support cap & enemy minimum level', () => {
  beforeAll(() => {
    const pack = generateMapPack({
      nodeCount: 24,
      seed: 'level-floor-1',
      lang: 'vi',
    });
    let extraAllied = 2;
    const adjustedNodes = pack.nodes.map((n) => {
      if (extraAllied > 0 && n.initialFaction !== 'allied' && n.baseType !== 'capital') {
        extraAllied -= 1;
        return { ...n, initialFaction: 'allied' as const };
      }
      return n;
    });
    setActiveMapPack({ ...pack, nodes: adjustedNodes });
  });

  afterAll(() => {
    setActiveMapPack(null);
  });
  it('(a) yearsPast 5 -> not active, support cap 55, enemy level identical to fixed BR-2 fixture', () => {
    const { pilot, adminConfig } = buildPilotWithScenario({
      yearsPast: 5,
      ownedGearLevels: [90, 85, 80],
      activeGearLevel: 25,
      allyCaptured: 6,
      enemyCaptured: 1,
    });

    const view = getWorldLevelView(pilot, adminConfig);
    expect(view.active).toBe(false);
    expect(view.yearsPast).toBe(5);

    const effWorld = getEffectiveStarterSupportWorldLevel(pilot, adminConfig);
    expect(effWorld).toBeUndefined();
    expect(
      getStarterSupportMaxLevel(adminConfig.starterSupport, effWorld)
    ).toBe(55);

    const hostileNode = getMapNodes().find(
      (n) => pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    const disabledAdmin: AdminConfig = {
      ...adminConfig,
      worldLevel: { ...adminConfig.worldLevel!, enabled: false },
    };

    const battleEnabled = createInitialBattleState(
      pilot,
      hostileNode.id,
      makeSeededRng(777),
      4,
      adminConfig,
      'assault'
    );
    const battleDisabled = createInitialBattleState(
      pilot,
      hostileNode.id,
      makeSeededRng(777),
      4,
      disabledAdmin,
      'assault'
    );

    const levelsEnabled = battleEnabled.units
      .filter((u) => u.side === 'enemy')
      .map((u) => u.level);
    const levelsDisabled = battleDisabled.units
      .filter((u) => u.side === 'enemy')
      .map((u) => u.level);
    expect(levelsEnabled).toEqual(levelsDisabled);
  });

  it('(b) year 11, GEAR 70/65/40 + lv0, ta 3, địch 0 -> ally 48, enemy 45, world 46, enemyFloor 32, support cap 53', () => {
    const { pilot, adminConfig } = buildPilotWithScenario({
      yearsPast: 11,
      ownedGearLevels: [70, 65, 40, 0],
      allyCaptured: 3,
      enemyCaptured: 0,
    });

    const view = getWorldLevelView(pilot, adminConfig);
    expect(view.active).toBe(true);
    expect(view.yearsPast).toBe(11);
    expect(view.timePart).toBe(12);
    expect(view.ally.value).toBe(48);
    expect(view.enemy.value).toBe(45);
    expect(view.worldValue).toBe(46);
    expect(view.enemyFloor).toBe(32);

    const effWorld = getEffectiveStarterSupportWorldLevel(pilot, adminConfig);
    expect(effWorld).toBe(46);
    expect(
      getStarterSupportMaxLevel(adminConfig.starterSupport, effWorld)
    ).toBe(53);
  });

  it('(c) year 20, GEAR 90/85/80, ta 8, địch 2 -> ally 75, enemy 69, world 72; losing 4 bases holds 72 with neverDecrease, drops when off', () => {
    const { pilot, adminConfig } = buildPilotWithScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      allyCaptured: 8,
      enemyCaptured: 2,
    });

    const initialView = getWorldLevelView(pilot, adminConfig);
    expect(initialView.active).toBe(true);
    expect(initialView.ally.value).toBe(75);
    expect(initialView.enemy.value).toBe(69);
    expect(initialView.worldValue).toBe(72);

    // Record peaks, then lose 4 captured bases back to hostile
    const peakedPilot = updateWorldLevelPeaks(pilot, adminConfig);
    let toRevert = 4;
    const lostBaseStates: Record<string, BaseRuntimeState> = {
      ...peakedPilot.baseStates,
    };
    for (const node of getMapNodes()) {
      if (
        toRevert > 0 &&
        node.initialFaction !== 'allied' &&
        lostBaseStates[node.id]?.faction === 'allied'
      ) {
        lostBaseStates[node.id] = {
          ...lostBaseStates[node.id],
          faction: node.initialFaction,
        };
        toRevert -= 1;
      }
    }
    const afterLossPilot: PilotAccount = {
      ...peakedPilot,
      baseStates: lostBaseStates,
    };

    const viewKeep = getWorldLevelView(afterLossPilot, adminConfig);
    expect(viewKeep.worldValue).toBe(72);

    const allowDecreaseAdmin: AdminConfig = {
      ...adminConfig,
      worldLevel: {
        ...adminConfig.worldLevel!,
        neverDecrease: false,
      },
    };
    const viewDrop = getWorldLevelView(afterLossPilot, allowDecreaseAdmin);
    expect(viewDrop.worldValue).toBeLessThan(72);
  });

  it('(d) plusGear -200 clamps each nation to T (30); plusFinal -10 with 3 captured clamps territoryPart to 0', () => {
    const { pilot, adminConfig } = buildPilotWithScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      allyCaptured: 3,
      enemyCaptured: 0,
    });

    const negGearAdmin: AdminConfig = {
      ...adminConfig,
      worldLevel: {
        ...adminConfig.worldLevel!,
        plusGear: -200,
      },
    };
    const viewNegGear = getWorldLevelView(pilot, negGearAdmin);
    expect(viewNegGear.timePart).toBe(30);
    expect(viewNegGear.ally.value).toBe(30);
    expect(viewNegGear.enemy.value).toBe(30);
    expect(viewNegGear.worldValue).toBe(30);

    const negTerrAdmin: AdminConfig = {
      ...adminConfig,
      worldLevel: {
        ...adminConfig.worldLevel!,
        territory: {
          ...adminConfig.worldLevel!.territory,
          plusFinal: -10,
        },
      },
    };
    const viewNegTerr = getWorldLevelView(pilot, negTerrAdmin);
    expect(viewNegTerr.ally.territoryPart).toBe(0);
    expect(viewNegTerr.enemy.territoryPart).toBe(0);
  });

  it('(e) world 72: Tấn công anchor 45 -> enemy in [50, 55]; anchor 30 -> enemy <= 40; Tuần tra -> BR-2 unchanged', () => {
    // Anchor 45 with top-3 owned GEAR 90/85/80 -> world 72, enemyFloor 50, gapMax 10
    const s45 = buildPilotWithScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      activeGearLevel: 45,
      allyCaptured: 8,
      enemyCaptured: 2,
    });
    expect(getWorldLevelView(s45.pilot, s45.adminConfig).worldValue).toBe(72);
    expect(getWorldLevelView(s45.pilot, s45.adminConfig).enemyFloor).toBe(50);

    const hostileNode = getMapNodes().find(
      (n) => s45.pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    const assault45 = createInitialBattleState(
      s45.pilot,
      hostileNode.id,
      makeSeededRng(901),
      4,
      s45.adminConfig,
      'assault'
    );
    const nonBoss45 = assault45.units.filter((u) => u.side === 'enemy' && !u.isBoss);
    expect(nonBoss45.length).toBeGreaterThan(0);
    for (const u of nonBoss45) {
      expect(u.level).toBeGreaterThanOrEqual(50);
      expect(u.level).toBeLessThanOrEqual(55);
    }

    // Anchor 30 -> enemyFloor 50 is capped by anchor + gapMax = 40
    const s30 = buildPilotWithScenario({
      yearsPast: 20,
      ownedGearLevels: [90, 85, 80],
      activeGearLevel: 30,
      allyCaptured: 8,
      enemyCaptured: 2,
    });
    const assault30 = createInitialBattleState(
      s30.pilot,
      hostileNode.id,
      makeSeededRng(902),
      4,
      s30.adminConfig,
      'assault'
    );
    const nonBoss30 = assault30.units.filter((u) => u.side === 'enemy' && !u.isBoss);
    expect(nonBoss30.length).toBeGreaterThan(0);
    for (const u of nonBoss30) {
      expect(u.level).toBeLessThanOrEqual(40);
      expect(u.level).toBe(40);
    }

    // Tuần tra (patrol) -> NOT in enemyFloor.kinds, identical to BR-2 with worldLevel disabled
    const alliedNode = getMapNodes().find(
      (n) => s30.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const disabledAdmin: AdminConfig = {
      ...s30.adminConfig,
      worldLevel: { ...s30.adminConfig.worldLevel!, enabled: false },
    };
    const patrolOn = createInitialBattleState(
      s30.pilot,
      alliedNode.id,
      makeSeededRng(903),
      4,
      s30.adminConfig,
      'patrol'
    );
    const patrolOff = createInitialBattleState(
      s30.pilot,
      alliedNode.id,
      makeSeededRng(903),
      4,
      disabledAdmin,
      'patrol'
    );
    expect(
      patrolOn.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    ).toEqual(
      patrolOff.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    );
  });
});
