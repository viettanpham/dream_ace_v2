import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EVENT_CAPS,
  EVENT_ICON_ID_SET,
  EVENT_MODIFIER_TARGETS,
  SYS_EVENT_ENEMY_REINFORCE_ID,
} from '../../data/events';
import { getMapNodes } from '../../data/maps';
import { getEventModifierTargetLabel, sanitizeGameEvent } from '../events';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  DEFAULT_THREAT_CONFIG,
  migrateSaveData,
  sanitizeThreatConfig,
} from '../migration';
import {
  applyEnemyCountBonus,
  applyEnemyGearBonus,
  buildAlertEvent,
  countCapturedBases,
  resolveAlertTier,
} from '../threat';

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

describe('TASK THREAT-1a — Enemy strength targets, threat config & pure helpers', () => {
  it('1) sanitizer fills defaults, clamps fields, sorts/dedupes <= 10 tiers, and enforces enemyCount/enemyGear caps & modifier rules', () => {
    const def = sanitizeThreatConfig(undefined);
    expect(def).toEqual(DEFAULT_THREAT_CONFIG);
    expect(def.enemyCountEnabled).toBe(true);
    expect(def.enemyGearEnabled).toBe(true);
    expect(def.alert.enabled).toBe(false);
    expect(def.templateAdded).toBe(false);

    const dirty = sanitizeThreatConfig({
      enemyCountEnabled: true,
      alert: {
        enabled: true,
        maxShipPct: 180,
        maxGearPlus: -5,
        rewardSharePct: 140,
        minPlusOneShip: false,
        kinds: { patrol: true },
        tiers: [
          { minBases: 10, shipPct: 120, gearPlus: 5 },
          { minBases: 0, shipPct: 5.6, gearPlus: -2 },
          { minBases: 3, shipPct: 11, gearPlus: 1 },
          { minBases: 3, shipPct: 18, gearPlus: 2 },
          { minBases: 2, shipPct: 8, gearPlus: 1 },
          { minBases: 4, shipPct: 15, gearPlus: 1 },
          { minBases: 5, shipPct: 19, gearPlus: 1 },
          { minBases: 6, shipPct: 22, gearPlus: 2 },
          { minBases: 7, shipPct: 25, gearPlus: 2 },
          { minBases: 8, shipPct: 28, gearPlus: 3 },
          { minBases: 9, shipPct: 30, gearPlus: 3 },
          { minBases: 11, shipPct: 40, gearPlus: 4 },
        ],
      },
    });
    expect(dirty.enemyCountEnabled).toBe(true);
    expect(dirty.alert.maxShipPct).toBe(100);
    expect(dirty.alert.maxGearPlus).toBe(0);
    expect(dirty.alert.rewardSharePct).toBe(100);
    expect(dirty.alert.minPlusOneShip).toBe(false);
    expect(dirty.alert.kinds.patrol).toBe(true);
    expect(dirty.alert.kinds.assault).toBe(true);
    expect(dirty.alert.tiers).toHaveLength(10);
    expect(dirty.alert.tiers.map((t) => t.minBases)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    // Duplicate minBases=3 keeps the last entry
    expect(dirty.alert.tiers.find((t) => t.minBases === 3)).toEqual({
      minBases: 3,
      shipPct: 18,
      gearPlus: 2,
    });
    expect(dirty.alert.tiers[9].shipPct).toBe(100);

    // Event targets, caps, labels, and modifier sanitization
    expect(EVENT_MODIFIER_TARGETS).toContain('enemyCount');
    expect(EVENT_MODIFIER_TARGETS).toContain('enemyGear');
    expect(DEFAULT_EVENT_CAPS.enemyCount).toEqual({ maxPct: 200, minPct: -90 });
    expect(DEFAULT_EVENT_CAPS.enemyGear).toEqual({ maxPct: 30, minPct: -30 });
    expect(getEventModifierTargetLabel('enemyCount', 'vi')).toBe('Số tàu địch');
    expect(getEventModifierTargetLabel('enemyCount', 'en')).toBe('Enemy ships');
    expect(getEventModifierTargetLabel('enemyGear', 'vi')).toBe('Cấp GEAR địch');
    expect(getEventModifierTargetLabel('enemyGear', 'en')).toBe(
      'Enemy GEAR level'
    );

    const sanitizedEv = sanitizeGameEvent({
      id: 'mod_test',
      modifiers: [
        { target: 'enemyCount', percent: 14.6, side: 'player' },
        { target: 'enemyGear', percent: 2.4, side: 'both' },
      ],
    });
    expect(sanitizedEv?.modifiers).toEqual([
      { target: 'enemyCount', percent: 15, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
    ]);
  });

  it('2) resolveAlertTier picks the highest reached row and clamps to maxShipPct/maxGearPlus', () => {
    const alertCfg = {
      ...DEFAULT_THREAT_CONFIG.alert,
      enabled: true,
      maxShipPct: 35,
      maxGearPlus: 2,
      tiers: [
        { minBases: 3, shipPct: 10, gearPlus: 1 },
        { minBases: 6, shipPct: 20, gearPlus: 2 },
        { minBases: 10, shipPct: 50, gearPlus: 4 },
      ],
    };

    expect(resolveAlertTier(alertCfg, 2)).toEqual({
      level: 0,
      shipPct: 0,
      gearPlus: 0,
    });
    expect(resolveAlertTier(alertCfg, 6)).toEqual({
      level: 2,
      shipPct: 20,
      gearPlus: 2,
    });
    expect(resolveAlertTier(alertCfg, 12)).toEqual({
      level: 3,
      shipPct: 35,
      gearPlus: 2,
    });
  });

  it('3) buildAlertEvent returns null when off or level 0, and builds valid modifiers with rewardShare and omits zeroes', () => {
    const fresh = createFreshCampaignState('AlertTester', 'striker', mulberry32(7));
    const enemyNodes = getMapNodes().filter(
      (n) => n.initialFaction !== 'allied'
    );
    expect(enemyNodes.length).toBeGreaterThanOrEqual(3);

    const capturedPilot = {
      baseStates: {
        ...fresh.pilot.baseStates,
      },
    };
    for (const node of enemyNodes.slice(0, 3)) {
      capturedPilot.baseStates[node.id] = {
        ...(capturedPilot.baseStates[node.id] ?? {
          faction: node.initialFaction,
        }),
        faction: 'allied',
      };
    }
    expect(countCapturedBases(capturedPilot)).toBe(3);

    const defaultThreat = createDefaultAdminConfig().threat!;
    const cfgOff = {
      ...defaultThreat,
      alert: { ...defaultThreat.alert, enabled: false },
    };
    expect(buildAlertEvent(cfgOff, capturedPilot)).toBeNull();

    const cfgEnabled = {
      ...cfgOff,
      alert: {
        ...cfgOff.alert,
        enabled: true,
        tiers: [
          { minBases: 1, shipPct: 10, gearPlus: 1 },
          { minBases: 3, shipPct: 20, gearPlus: 2 },
        ],
        rewardSharePct: 50,
      },
    };
    expect(buildAlertEvent(cfgEnabled, fresh.pilot)).toBeNull();

    const ev = buildAlertEvent(cfgEnabled, capturedPilot)!;
    expect(ev).not.toBeNull();
    expect(ev.id).toBe('sys_threat_alert_t2');
    expect(ev.nameVi).toBe('Cảnh giác mức 2');
    expect(ev.nameEn).toBe('Alert level 2');
    expect(ev.descriptionVi).toBe('Địch tăng cường vì phe ta đã chiếm 3 căn cứ');
    expect(EVENT_ICON_ID_SET.has(ev.iconId)).toBe(true);
    expect(ev.enabled).toBe(true);
    expect(ev.scope).toBe('global');
    expect(ev.duration).toEqual({ kind: 'untilOff' });
    expect(ev.createdBy).toBe('sys');
    expect(ev.priority).toBe(100);
    // 20% shipPct * 50% rewardSharePct = 10
    expect(ev.modifiers).toEqual([
      { target: 'enemyCount', percent: 20, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
      { target: 'exp', percent: 10, side: 'player' },
      { target: 'credits', percent: 10, side: 'player' },
    ]);

    // Zero rewardSharePct or zero gearPlus omits zero modifiers
    const cfgNoRewardNoGear = {
      ...cfgEnabled,
      alert: {
        ...cfgEnabled.alert,
        rewardSharePct: 0,
        maxGearPlus: 0,
      },
    };
    const evFiltered = buildAlertEvent(cfgNoRewardNoGear, capturedPilot)!;
    expect(evFiltered.modifiers).toEqual([
      { target: 'enemyCount', percent: 20, side: 'enemy' },
    ]);
  });

  it('4) applyEnemyCountBonus & applyEnemyGearBonus compute size/level bonuses and clamp correctly', () => {
    expect(applyEnemyCountBonus(4, 10, 50, true)).toBe(5);
    expect(applyEnemyCountBonus(4, 10, 50, false)).toBe(4);
    expect(applyEnemyCountBonus(6, 30, 50, true)).toBe(8);
    expect(applyEnemyCountBonus(45, 30, 50, true)).toBe(50);
    expect(applyEnemyCountBonus(2, -90, 50, true)).toBe(1);

    expect(applyEnemyGearBonus(5, 2)).toBe(7);
    expect(applyEnemyGearBonus(2, -10)).toBe(1);
  });

  it('5) old-save migration appends sys_enemy_reinforce once and does not re-add it after deletion', () => {
    const base = createFreshCampaignState('Migrator', 'striker', mulberry32(99));
    const oldSave = {
      ...base,
      adminConfig: {
        ...base.adminConfig,
        events: base.adminConfig.events!.filter(
          (ev) => ev.id !== SYS_EVENT_ENEMY_REINFORCE_ID
        ),
      },
    } as Record<string, unknown>;
    delete (oldSave.adminConfig as Record<string, unknown>).threat;

    const firstMigrated = migrateSaveData(oldSave, 16, mulberry32(99));
    const added = firstMigrated.adminConfig.events?.find(
      (ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
    );
    expect(added).toBeDefined();
    expect(added!.enabled).toBe(false);
    expect(added!.nameVi).toBe('Địch tăng viện');
    expect(added!.nameEn).toBe('Enemy reinforcements');
    expect(added!.modifiers).toEqual([
      { target: 'enemyCount', percent: 30, side: 'enemy' },
      { target: 'enemyGear', percent: 2, side: 'enemy' },
    ]);
    expect(added!.duration).toEqual({ kind: 'combats', n: 5 });
    expect(firstMigrated.adminConfig.threat?.templateAdded).toBe(true);
    expect(firstMigrated.adminConfig.threat?.reinforceOffApplied).toBe(true);

    // Simulate user deleting sys_enemy_reinforce then migrating/loading again
    const afterDeleteSave = {
      ...firstMigrated,
      adminConfig: {
        ...firstMigrated.adminConfig,
        events: firstMigrated.adminConfig.events!.filter(
          (ev) => ev.id !== SYS_EVENT_ENEMY_REINFORCE_ID
        ),
      },
    };
    const secondMigrated = migrateSaveData(afterDeleteSave, 16, mulberry32(99));
    expect(
      secondMigrated.adminConfig.events?.some(
        (ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
      )
    ).toBe(false);
    expect(secondMigrated.adminConfig.threat?.templateAdded).toBe(true);
  });
});
