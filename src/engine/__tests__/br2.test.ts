import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, GameEvent } from '../../types/game';

let mockBaseMkIndex: number | null = null;
let onAnchorComputed: (() => void) | null = null;

vi.mock('../enemyLevel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../enemyLevel')>();
  return {
    ...actual,
    getBaseMkIndex: (
      ...args: Parameters<typeof actual.getBaseMkIndex>
    ): number =>
      mockBaseMkIndex !== null
        ? mockBaseMkIndex
        : actual.getBaseMkIndex(...args),
    computePartyAnchorLevel: (
      ...args: Parameters<typeof actual.computePartyAnchorLevel>
    ): number => {
      onAnchorComputed?.();
      return actual.computePartyAnchorLevel(...args);
    },
  };
});

import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { createInitialBattleState } from '../combatInit';
import {
  computePartyAnchorLevel,
  DEFAULT_ENEMY_LEVEL_CONFIG,
} from '../enemyLevel';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  DEFAULT_THREAT_CONFIG,
  migrateSaveData,
} from '../migration';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK BR-2 — Party-anchor enemy level, MK offset, rangesV2 migration & patrol/pirate-only security band', () => {
  afterEach(() => {
    mockBaseMkIndex = null;
    onAnchorComputed = null;
  });

  it('(a) player 72 + three wingmen 70 -> anchor 71 and every assault enemy (no boss) stays within anchor + [0, 5] or peak 8 plus jitter, never above anchor + 10', () => {
    const campaign = createFreshCampaignState('AnchorTest', 'striker', () => 0.5);
    const activeGear = campaign.pilot.gears[campaign.pilot.activeGearId];
    const pilot = {
      ...campaign.pilot,
      squadFormation: [],
      formationCustomized: false,
      gears: {
        ...campaign.pilot.gears,
        [campaign.pilot.activeGearId]: {
          ...activeGear,
          level: 72,
        },
      },
    };
    const hostileNode =
      getMapNodes().find((n) => n.initialFaction === 'hostile') ?? getMapNodes()[0];
    const adminConfig: AdminConfig = {
      ...campaign.adminConfig,
      forceBoss: false,
      enemyLevel: {
        ...DEFAULT_ENEMY_LEVEL_CONFIG,
        rangesV2Applied: true,
      },
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: false,
        },
      },
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        ...campaign.adminConfig.threat,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
      },
    };

    const enemyRollSeeds = [0.01, 0.05, 0.15, 0.35, 0.55, 0.75, 0.95];
    for (const enemyRoll of enemyRollSeeds) {
      let inEnemyPhase = false;
      onAnchorComputed = () => {
        inEnemyPhase = true;
      };
      const rng = () => (inEnemyPhase ? enemyRoll : 0);
      const battle = createInitialBattleState(
        pilot,
        hostileNode.id,
        rng,
        4,
        adminConfig,
        'assault'
      );
      onAnchorComputed = null;
      const allies = battle.units.filter((u) => u.side === 'ally' && !u.isStructure);
      expect(allies.map((u) => u.level).sort((a, b) => b - a)).toEqual([
        72, 70, 70, 70,
      ]);
      const anchor = computePartyAnchorLevel(allies, 72);
      expect(anchor).toBe(71);

      const enemies = battle.units.filter((u) => u.side === 'enemy');
      expect(enemies.length).toBeGreaterThan(0);
      for (const e of enemies) {
        expect(e.isBoss).toBe(false);
        expect(e.level).toBeLessThanOrEqual(anchor + 10);
        const inNormalWithJitter =
          e.level >= anchor + 0 - 1 && e.level <= anchor + 5 + 1;
        const inPeakWithJitter =
          e.level >= anchor + 8 && e.level <= anchor + 8 + 1;
        expect(inNormalWithJitter || inPeakWithJitter).toBe(true);
      }
    }
  });

  it('(b) an Admin event enemyGear +5 with a peak roll is still capped at anchor + 10', () => {
    const campaign = createFreshCampaignState('CapTest', 'striker', () => 0.5);
    const activeGear = campaign.pilot.gears[campaign.pilot.activeGearId];
    const pilot = {
      ...campaign.pilot,
      gears: {
        ...campaign.pilot.gears,
        [campaign.pilot.activeGearId]: {
          ...activeGear,
          level: 50,
        },
      },
    };
    const hostileNode =
      getMapNodes().find((n) => n.initialFaction === 'hostile') ?? getMapNodes()[0];
    const gearBoostEvent: GameEvent = {
      id: 'adm_br2_gear_plus5',
      nameVi: 'Tăng GEAR địch +5',
      nameEn: 'Enemy GEAR +5',
      descriptionVi: 'Test',
      descriptionEn: 'Test',
      iconId: 'EV12',
      enabled: true,
      modifiers: [{ target: 'enemyGear', percent: 5, side: 'enemy' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 50,
    };
    const adminConfig: AdminConfig = {
      ...campaign.adminConfig,
      forceBoss: false,
      events: [...(campaign.adminConfig.events ?? []), gearBoostEvent],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        ...campaign.adminConfig.threat,
        enemyGearEnabled: true,
      },
      enemyLevel: {
        ...DEFAULT_ENEMY_LEVEL_CONFIG,
        peakChancePct: 100,
        capOverAnchor: 10,
        rangesV2Applied: true,
      },
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: false,
        },
      },
    };

    const battle = createInitialBattleState(
      pilot,
      hostileNode.id,
      makeSeededRng(42),
      4,
      adminConfig,
      'assault'
    );
    const anchor = computePartyAnchorLevel(
      battle.units.filter((u) => u.side === 'ally'),
      50
    );
    const enemies = battle.units.filter((u) => u.side === 'enemy');
    expect(enemies.length).toBeGreaterThan(0);
    for (const e of enemies) {
      expect(e.level).toBe(anchor + 10);
    }
  });

  it('(c) old admin config gets the new ranges once (rangesV2Applied flag), and a later Admin edit survives the next migration', () => {
    const campaign = createFreshCampaignState('MigTest', 'striker', () => 0.5);
    const oldSave = {
      saveVersion: CURRENT_SAVE_VERSION,
      pilot: campaign.pilot,
      adminConfig: {
        ...campaign.adminConfig,
        enemyLevel: {
          ranges: {
            patrol: { min: -5, max: 3, peak: 5 },
            pirate: { min: -3, max: 6, peak: 10 },
            assault: { min: 1, max: 10, peak: 15 },
            defend: { min: -3, max: 8, peak: 12 },
            boss: { min: 5, max: 10, peak: 12 },
          },
          peakChancePct: 10,
          enemyLevelCapOverMax: 10,
        },
      },
    };

    const migratedOnce = migrateSaveData(oldSave, CURRENT_SAVE_VERSION);
    const elOnce = migratedOnce.adminConfig.enemyLevel!;
    expect(elOnce.rangesV2Applied).toBe(true);
    expect(elOnce.ranges.patrol).toEqual({
      min: -5,
      max: 2,
      peak: 2,
    });
    expect(elOnce.ranges.pirate).toEqual({
      min: -3,
      max: 4,
      peak: 4,
    });
    expect(elOnce.ranges.assault).toEqual({
      min: 0,
      max: 5,
      peak: 8,
    });
    expect(elOnce.ranges.defend).toEqual({
      min: -3,
      max: 5,
      peak: 7,
    });

    const editedSave = {
      ...migratedOnce,
      adminConfig: {
        ...migratedOnce.adminConfig,
        enemyLevel: {
          ...elOnce,
          ranges: {
            ...elOnce.ranges,
            assault: { min: 2, max: 6, peak: 9 },
          },
        },
      },
    };
    const migratedTwice = migrateSaveData(editedSave, CURRENT_SAVE_VERSION);
    const elTwice = migratedTwice.adminConfig.enemyLevel!;
    expect(elTwice.rangesV2Applied).toBe(true);
    expect(elTwice.ranges.assault).toEqual({
      min: 2,
      max: 6,
      peak: 9,
    });
  });

  it('(d) a defend battle at a "Nguy hiểm cao" base ignores security band (same enemy count, our size not reduced); a patrol there gets band enemy % and +1 level', () => {
    const campaign = createFreshCampaignState('BandTest', 'striker', () => 0.5);
    const alliedNode =
      getMapNodes().find(
        (n) => n.initialFaction === 'allied' && n.baseType !== 'capital'
      ) ?? getMapNodes().find((n) => n.initialFaction === 'allied')!;

    const baseLifeOff = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: false,
        security: false,
        garrison: false,
        chiVien: false,
      },
    };
    const baseLifeOn = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: true,
        security: true,
        garrison: false,
        chiVien: false,
      },
    };

    const initedPilot = initBaseLife(campaign.pilot, baseLifeOn, undefined, 'br2-d', 0);
    const dangerPilot = {
      ...initedPilot,
      baseStates: {
        ...initedPilot.baseStates,
        [alliedNode.id]: {
          ...initedPilot.baseStates[alliedNode.id],
          faction: 'allied' as const,
          life: {
            ...initedPilot.baseStates[alliedNode.id].life!,
            score: 95, // nguy_hiem_cao
          },
        },
      },
    };

    const adminOff: AdminConfig = {
      ...campaign.adminConfig,
      battleLevelOffsetOverride: 0,
      baseLife: baseLifeOff,
    };
    const adminOn: AdminConfig = {
      ...campaign.adminConfig,
      battleLevelOffsetOverride: 0,
      baseLife: baseLifeOn,
    };

    const defendOff = createInitialBattleState(
      dangerPilot,
      alliedNode.id,
      makeSeededRng(321),
      null,
      adminOff,
      'defend'
    );
    const defendOn = createInitialBattleState(
      dangerPilot,
      alliedNode.id,
      makeSeededRng(321),
      null,
      adminOn,
      'defend'
    );
    expect(defendOn.units.filter((u) => u.side === 'enemy').length).toBe(
      defendOff.units.filter((u) => u.side === 'enemy').length
    );
    expect(defendOn.units.filter((u) => u.side === 'ally').length).toBe(
      defendOff.units.filter((u) => u.side === 'ally').length
    );

    const patrolOff = createInitialBattleState(
      dangerPilot,
      alliedNode.id,
      makeSeededRng(321),
      null,
      adminOff,
      'patrol'
    );
    const patrolOn = createInitialBattleState(
      dangerPilot,
      alliedNode.id,
      makeSeededRng(321),
      null,
      adminOn,
      'patrol'
    );
    const patrolOffEnemies = patrolOff.units.filter((u) => u.side === 'enemy');
    const patrolOnEnemies = patrolOn.units.filter((u) => u.side === 'enemy');
    expect(patrolOn.units.filter((u) => u.side === 'ally').length).toBeGreaterThanOrEqual(
      patrolOff.units.filter((u) => u.side === 'ally').length
    );
    expect(patrolOnEnemies.length).toBeGreaterThan(patrolOffEnemies.length);
    const offE1 = patrolOffEnemies.find((u) => u.id === 'enemy_1')!;
    const onE1 = patrolOnEnemies.find((u) => u.id === 'enemy_1')!;
    expect(onE1.level).toBe(offE1.level + 1);
  });

  it('(e) with getBaseMkIndex mocked to 2, an assault on an enemy base adds +2 and a defend at our base adds 0', () => {
    const campaign = createFreshCampaignState('MkTest', 'striker', () => 0.5);
    const activeGear = campaign.pilot.gears[campaign.pilot.activeGearId];
    const pilot = {
      ...campaign.pilot,
      gears: {
        ...campaign.pilot.gears,
        [campaign.pilot.activeGearId]: {
          ...activeGear,
          level: 40,
        },
      },
    };
    const enemyNode = getMapNodes().find((n) => n.initialFaction === 'hostile')!;
    const alliedNode = getMapNodes().find((n) => n.initialFaction === 'allied')!;

    const adminConfig: AdminConfig = {
      ...campaign.adminConfig,
      forceBoss: false,
      enemyLevel: {
        ...DEFAULT_ENEMY_LEVEL_CONFIG,
        peakChancePct: 0,
        ranges: {
          patrol: { min: 0, max: 0, peak: 0 },
          pirate: { min: 0, max: 0, peak: 0 },
          assault: { min: 0, max: 0, peak: 0 },
          defend: { min: 0, max: 0, peak: 0 },
          boss: { min: 5, max: 5, peak: 5 },
        },
        mkOffsetByMk: [0, 1, 2, 3],
        rangesV2Applied: true,
      },
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: false,
        },
      },
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        ...campaign.adminConfig.threat,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
      },
    };

    mockBaseMkIndex = 0;
    const assaultMk0 = createInitialBattleState(
      pilot,
      enemyNode.id,
      makeSeededRng(99),
      4,
      adminConfig,
      'assault'
    );
    const defendMk0 = createInitialBattleState(
      pilot,
      alliedNode.id,
      makeSeededRng(99),
      4,
      adminConfig,
      'defend'
    );

    mockBaseMkIndex = 2;
    const assaultMk2 = createInitialBattleState(
      pilot,
      enemyNode.id,
      makeSeededRng(99),
      4,
      adminConfig,
      'assault'
    );
    const defendMk2 = createInitialBattleState(
      pilot,
      alliedNode.id,
      makeSeededRng(99),
      4,
      adminConfig,
      'defend'
    );

    const a0 = assaultMk0.units.find((u) => u.id === 'enemy_1')!;
    const a2 = assaultMk2.units.find((u) => u.id === 'enemy_1')!;
    expect(a2.level).toBe(a0.level + 2);

    const d0 = defendMk0.units.find((u) => u.id === 'enemy_1')!;
    const d2 = defendMk2.units.find((u) => u.id === 'enemy_1')!;
    expect(d2.level).toBe(d0.level);
  });
});
