import { afterEach, describe, expect, it } from 'vitest';
import {
  getBuiltInMapPack,
  getMapNodes,
  setActiveMapPack,
} from '../../data/maps';
import { formatCombatLogMessage } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, MapPackDefinition } from '../../types/game';
import { createInitialBattleState } from '../combat';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  DEFAULT_THREAT_CONFIG,
} from '../migration';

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

function build8NodeTestMapPack(): MapPackDefinition {
  const base = getBuiltInMapPack();
  const templateAllied =
    base.nodes.find((n) => n.initialFaction === 'allied') ?? base.nodes[0];
  const templateHostile =
    base.nodes.find((n) => n.initialFaction !== 'allied') ?? base.nodes[1];

  const nodes = [
    { ...templateAllied, id: 't_home', initialFaction: 'allied' as const },
    ...Array.from({ length: 8 }, (_, idx) => ({
      ...templateHostile,
      id: `t_h${idx + 1}`,
      name: `Target ${idx + 1}`,
      initialFaction: 'hostile' as const,
      squadSize: 6 as const,
      sizeRange: { fixed: 6 },
      levelOffset: 0,
      hasBoss: idx === 7,
      mapPos: { x: 100 + idx * 50, y: 120 },
    })),
  ];

  return {
    ...base,
    defaultSelectedNodeId: 't_h8',
    initialRaid: null,
    nodes,
    lanes: nodes.slice(1).map((n, idx) => ({
      id: `t_lane_${idx + 1}`,
      from: 't_home',
      to: n.id,
    })),
  };
}

function make7CapturedPilot() {
  const fresh = createFreshCampaignState('Threat1b', 'striker', mulberry32(11));
  const pilot = {
    ...fresh.pilot,
    baseStates: { ...fresh.pilot.baseStates },
  };
  const nonAllied = getMapNodes().filter((n) => n.initialFaction !== 'allied');
  for (const node of nonAllied.slice(0, 7)) {
    pilot.baseStates[node.id] = {
      ...(pilot.baseStates[node.id] ?? { faction: node.initialFaction }),
      faction: 'allied',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
  }
  return pilot;
}

describe('TASK THREAT-1b — Enemy ship %, enemy GEAR +N, rewards & battle log', () => {
  afterEach(() => {
    setActiveMapPack(null);
    useGameStore.getState().resetCampaign();
  });

  it('1) all switches off -> exact same enemy count and levels as baseline for a fixed seed', () => {
    setActiveMapPack(build8NodeTestMapPack());
    const pilot = make7CapturedPilot();
    const baseAdmin = {
      ...createDefaultAdminConfig(),
      events: [],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...DEFAULT_THREAT_CONFIG.alert, enabled: false },
      },
    };
    const sectorId = 't_h8';

    const baseline = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(4242),
      null,
      baseAdmin,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );

    // Even with a manual enemyCount/enemyGear event enabled, threat switches OFF keeps battle identical
    const switchesOffWithManual: AdminConfig = {
      ...baseAdmin,
      events: [
        ...(baseAdmin.events ?? []),
        {
          id: 'mod_manual_enemy_boost',
          nameVi: 'Manual',
          nameEn: 'Manual',
          descriptionVi: '',
          iconId: 'EV11',
          enabled: true,
          modifiers: [
            { target: 'enemyCount', percent: 50, side: 'enemy' },
            { target: 'enemyGear', percent: 3, side: 'enemy' },
          ],
          scope: 'global',
          duration: { kind: 'untilOff' },
          createdBy: 'mods',
          priority: 50,
        },
      ],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...DEFAULT_THREAT_CONFIG.alert, enabled: false },
      },
    };

    const actual = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(4242),
      null,
      switchesOffWithManual,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );

    expect(actual.enemySize).toBe(baseline.enemySize);
    expect(
      actual.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    ).toEqual(
      baseline.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    );
    expect(
      actual.log.some((l) => l.templateKey === 'log.enemyThreat')
    ).toBe(false);
  });

  it('2) global alert never triggers with alert.enabled true; manual enemyCount event increases enemy count (with minPlusOne & ceiling) and emits log.enemyThreat', () => {
    setActiveMapPack(build8NodeTestMapPack());
    const pilot = make7CapturedPilot();
    const baseAdmin = createDefaultAdminConfig();
    const sectorId = 't_h8';

    // Global alert OFF for good: even with alert.enabled: true and 7 captured bases, no alert event is injected
    const alertOnlyAdmin: AdminConfig = {
      ...baseAdmin,
      events: [],
      reinforcements: {
        ...baseAdmin.reinforcements!,
        enabled: false,
      },
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: true,
        enemyGearEnabled: false,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: true,
        },
      },
    };
    const noAlertBattle = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(101),
      null,
      alertOnlyAdmin,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );
    expect(noAlertBattle.enemySize).toBe(6);
    expect(
      noAlertBattle.activeEventIds?.some((id) => id.startsWith('sys_threat_alert'))
    ).toBe(false);
    expect(
      noAlertBattle.log.some((l) => l.templateKey === 'log.enemyThreat')
    ).toBe(false);

    // Manual Admin enemyCount +20% event: 6 * 1.2 = 7.2 -> 7 ships
    const adminOn: AdminConfig = {
      ...alertOnlyAdmin,
      events: [
        {
          id: 'mod_test_enemy_count_20',
          nameVi: 'Tăng tàu 20%',
          nameEn: 'Enemy +20%',
          descriptionVi: '',
          iconId: 'EV11',
          enabled: true,
          modifiers: [{ target: 'enemyCount', percent: 20, side: 'enemy' }],
          scope: 'global',
          duration: { kind: 'untilOff' },
          createdBy: 'mods',
          priority: 50,
        },
      ],
    };
    const b = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(101),
      null,
      adminOn,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );
    expect(b.enemySize).toBe(7);

    const threatLogs = b.log.filter((l) => l.templateKey === 'log.enemyThreat');
    expect(threatLogs).toHaveLength(1);
    expect(formatCombatLogMessage('vi', threatLogs[0])).toBe(
      'Địch tăng cường: 6 → 7 tàu'
    );
    expect(formatCombatLogMessage('en', threatLogs[0])).toBe(
      'Enemy reinforcements: 6 → 7 ships'
    );

    // minPlusOneShip check: 4 enemies + 10% (4.4 -> 4) becomes 5 when minPlusOne=true,
    // and battleSizeOverride still wins over ship bonus
    const adminSmall10: AdminConfig = {
      ...adminOn,
      events: [
        {
          id: 'mod_test_enemy_count_10',
          nameVi: 'Tăng tàu 10%',
          nameEn: 'Enemy +10%',
          descriptionVi: '',
          iconId: 'EV11',
          enabled: true,
          modifiers: [{ target: 'enemyCount', percent: 10, side: 'enemy' }],
          scope: 'global',
          duration: { kind: 'untilOff' },
          createdBy: 'mods',
          priority: 50,
        },
      ],
      sectorSizeRanges: { t_h8: { fixed: 4 } },
      threat: {
        ...adminOn.threat!,
        alert: {
          ...adminOn.threat!.alert,
          minPlusOneShip: true,
        },
      },
    };
    const bMinPlusOne = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(101),
      null,
      adminSmall10,
      'assault'
    );
    expect(bMinPlusOne.enemySize).toBe(5);

    const bOverridden = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(101),
      4,
      adminOn,
      'assault'
    );
    expect(bOverridden.enemySize).toBe(4);
  });

  it('3) enemyGear on with manual enemyGear event -> every enemy unit (boss included) gets +2 GEAR level vs same seed off', () => {
    setActiveMapPack(build8NodeTestMapPack());
    const pilot = make7CapturedPilot();
    const baseAdmin: AdminConfig = {
      ...createDefaultAdminConfig(),
      events: [],
      battleLevelOffsetOverride: 5,
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...DEFAULT_THREAT_CONFIG.alert, enabled: false },
      },
    };
    const sectorId = 't_h8';

    const offBattle = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(515),
      null,
      baseAdmin,
      'assault'
    );
    const onAdmin: AdminConfig = {
      ...baseAdmin,
      events: [
        {
          id: 'mod_test_enemy_gear_2',
          nameVi: 'Tăng GEAR +2',
          nameEn: 'Enemy GEAR +2',
          descriptionVi: '',
          iconId: 'EV11',
          enabled: true,
          modifiers: [{ target: 'enemyGear', percent: 2, side: 'enemy' }],
          scope: 'global',
          duration: { kind: 'untilOff' },
          createdBy: 'mods',
          priority: 50,
        },
      ],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: true,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: true,
        },
      },
    };
    const onBattle = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(515),
      null,
      onAdmin,
      'assault'
    );

    const offLevels = offBattle.units
      .filter((u) => u.side === 'enemy')
      .map((u) => u.level);
    const onLevels = onBattle.units
      .filter((u) => u.side === 'enemy')
      .map((u) => u.level);

    const baseExpected = pilot.gears[pilot.activeGearId].level + 5;
    // Boss (index 0) has 0 jitter -> exact +2; every unit shifts from [base, base+1] to [base+2, base+3]
    expect(offLevels[0]).toBe(baseExpected);
    expect(onLevels[0]).toBe(offLevels[0] + 2);
    expect(offLevels.every((lv) => lv >= baseExpected && lv <= baseExpected + 1)).toBe(true);
    expect(onLevels.every((lv) => lv >= baseExpected + 2 && lv <= baseExpected + 3)).toBe(true);

    const log = onBattle.log.find((l) => l.templateKey === 'log.enemyThreat')!;
    expect(log).toBeDefined();
    expect(formatCombatLogMessage('vi', log)).toBe('Địch tăng cường: GEAR +2');
  });

  it('4) battleKind patrol with default kinds -> no ship/gear/alert change', () => {
    setActiveMapPack(build8NodeTestMapPack());
    const pilot = make7CapturedPilot();
    const baseAdmin: AdminConfig = {
      ...createDefaultAdminConfig(),
      events: [],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...DEFAULT_THREAT_CONFIG.alert, enabled: false },
      },
    };
    const sectorId = 't_h8';

    const offBattle = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(808),
      null,
      baseAdmin,
      'patrol'
    );
    const allOnAdmin: AdminConfig = {
      ...baseAdmin,
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: true,
        enemyGearEnabled: true,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: true,
          kinds: {
            ...DEFAULT_THREAT_CONFIG.alert.kinds,
            patrol: false,
          },
        },
      },
    };
    const patrolBattle = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(808),
      null,
      allOnAdmin,
      'patrol'
    );

    expect(patrolBattle.enemySize).toBe(offBattle.enemySize);
    expect(
      patrolBattle.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    ).toEqual(
      offBattle.units.filter((u) => u.side === 'enemy').map((u) => u.level)
    );
    expect(
      patrolBattle.log.some(
        (l) =>
          l.templateKey === 'log.enemyThreat' ||
          (l.templateKey === 'log.activeEvent' &&
            String(l.params.eventId ?? '').startsWith('sys_threat_alert'))
      )
    ).toBe(false);
  });

  it('5) reward finalize never grants global alert EXP/Credit bonus even with alert.enabled true and 7 captured bases', () => {
    setActiveMapPack(build8NodeTestMapPack());
    const pilot = make7CapturedPilot();
    const baseAdmin: AdminConfig = {
      ...createDefaultAdminConfig(),
      events: [],
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...DEFAULT_THREAT_CONFIG.alert, enabled: false },
      },
    };
    const sectorId = 't_h8';

    const assaultOff = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(303),
      4,
      baseAdmin,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );
    useGameStore.setState({
      pilot,
      adminConfig: baseAdmin,
      battle: assaultOff,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const baseSummary = useGameStore.getState().battle!.summary!;

    const alertAdmin: AdminConfig = {
      ...baseAdmin,
      threat: {
        ...DEFAULT_THREAT_CONFIG,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: {
          ...DEFAULT_THREAT_CONFIG.alert,
          enabled: true,
          rewardSharePct: 50,
          kinds: {
            ...DEFAULT_THREAT_CONFIG.alert.kinds,
            patrol: false,
          },
        },
      },
    };
    const assaultOn = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(303),
      4,
      alertAdmin,
      'assault',
      null,
      undefined,
      1_700_000_000_000
    );
    useGameStore.setState({
      pilot,
      adminConfig: alertAdmin,
      battle: assaultOn,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const alertSummary = useGameStore.getState().battle!.summary!;

    expect(alertSummary.expGained).toBe(baseSummary.expGained);
    expect(alertSummary.creditsGained).toBe(baseSummary.creditsGained);
    expect(alertSummary.eventBonusLines).toBeUndefined();

    // Patrol kind excludes alert bonus
    const patrolBase = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(303),
      4,
      baseAdmin,
      'patrol',
      null,
      undefined,
      1_700_000_000_000
    );
    useGameStore.setState({
      pilot,
      adminConfig: baseAdmin,
      battle: patrolBase,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const patrolBaseSummary = useGameStore.getState().battle!.summary!;

    const patrolOn = createInitialBattleState(
      pilot,
      sectorId,
      mulberry32(303),
      4,
      alertAdmin,
      'patrol',
      null,
      undefined,
      1_700_000_000_000
    );
    useGameStore.setState({
      pilot,
      adminConfig: alertAdmin,
      battle: patrolOn,
      selectedSectorId: sectorId,
      screen: 'BATTLE',
    });
    useGameStore.getState().forceWinBattle();
    const patrolOnSummary = useGameStore.getState().battle!.summary!;

    expect(patrolOnSummary.expGained).toBe(patrolBaseSummary.expGained);
    expect(patrolOnSummary.eventBonusLines).toBeUndefined();
  });
});
