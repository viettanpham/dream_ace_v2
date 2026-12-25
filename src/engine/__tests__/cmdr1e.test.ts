import { afterEach, describe, expect, it } from 'vitest';
import {
  createInitialBaseStates,
  getBuiltInMapPack,
  setActiveMapPack,
} from '../../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseType,
  Fleet,
  MapPackDefinition,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import {
  DEFAULT_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  getCommanderPickOptions,
  joinEscort,
  orderMove,
  setCommanderFleetOpenRoadOff,
} from '../fleets';
import { getCommanderFleetsView } from '../commanderFleets';
import {
  drainCommanderPendingOrdersForDay,
  resumeOrRepickOpenRoadFleets,
  runDailyCommanderOpenRoadPass,
  runDailyFleetCommandPassWithEvents,
} from '../fleetCommand';
import { createInitialBattleState } from '../combatInit';
import { getBaseSiege } from '../baseSiege';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';
import { translate } from '../../i18n';

interface NodeSpec {
  id: string;
  name: string;
  baseType: BaseType;
  faction: BaseFaction;
}

function installTestMap(
  nodeSpecs: readonly NodeSpec[],
  edges: ReadonlyArray<readonly [string, string]>
): void {
  const builtIn = getBuiltInMapPack();
  const template = builtIn.nodes[0];
  const nodes: SectorDefinition[] = nodeSpecs.map((spec, idx) => ({
    ...template,
    id: spec.id,
    name: spec.name,
    baseType: spec.baseType,
    initialFaction: spec.faction,
    mapPos: { x: 40 + (idx % 12) * 50, y: 100 + Math.floor(idx / 12) * 120 },
  }));
  const lanes = edges.map(([from, to], idx) => ({
    id: `lane_${idx}_${from}_${to}`,
    from,
    to,
    bidirectional: true,
    control: 'open' as const,
  }));
  const pack: MapPackDefinition = {
    ...builtIn,
    mapId: 'cmdr1e_test_map',
    nameVi: 'CMDR-1e Test Map',
    nameEn: 'CMDR-1e Test Map',
    defaultSelectedNodeId: nodes[0].id,
    nodes,
    lanes,
    initialRaid: null,
  };
  setActiveMapPack(pack);
}

function makeCmdrFleet(overrides: Partial<Fleet> = {}): Fleet {
  return {
    id: 'cmdr_nova',
    name: 'CMDR-Nova',
    faction: 'ally',
    kind: 'commander',
    maxGear: 20,
    flagship: 'command_cruiser',
    role: 'defend',
    status: 'at_base',
    locationId: 'b_hold',
    pool: {
      ready: 20,
      damagedUntil: [],
      restUntil: [],
    },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    currentOrder: { kind: 'defend', priority: 5, day: 1 },
    ...overrides,
  };
}

function makeTestPilot(
  allyFleets: Fleet[],
  enemyFleets: Fleet[] = [],
  worldDay = 10
): { pilot: PilotAccount; admin: AdminConfig } {
  const fresh = createFreshCampaignState('Vance', 'striker');
  const admin = createDefaultAdminConfig();
  admin.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    autoCommandOn: false,
    commander: {
      ...DEFAULT_FLEETS_CONFIG.commander!,
      switchOn: true,
      escortMin: 0,
      openRoad: {
        on: true,
        everyDays: 3,
        minReadyPct: 50,
        minWinPct: 40,
        help: true,
      },
    },
  };
  const baseStates = createInitialBaseStates();
  const pilot: PilotAccount = {
    ...fresh.pilot,
    baseStates,
    worldClock: {
      worldDay,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    fleets: {
      ally: allyFleets,
      enemy: enemyFleets,
      reserve: { ally: 0, enemy: 0 },
    },
    fleetLog: [],
    worldNews: [],
  };
  return { pilot, admin };
}

afterEach(() => {
  setActiveMapPack(getBuiltInMapPack());
});

describe('CMDR-1e: Order priority, blocked-road auto openRoad & manual battle cmdrPick', () => {
  it('(a) a fleet defending a base under attack queues a priority-4 join and obeys priority 1 at once', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Aegis', baseType: 'capital', faction: 'allied' },
        { id: 'front', name: 'Vanguard', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'Void Core', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'front'],
        ['front', 'ecap'],
      ]
    );

    const nova = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'front',
      status: 'at_base',
      role: 'defend',
      currentOrder: { kind: 'defend', priority: 5, day: 1 },
    });
    const { pilot: basePilot, admin } = makeTestPilot([nova], [], 10);
    // Mark 'front' under attack -> effective priority elevates to emergencyDefend (2)
    const attackedPilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        front: {
          ...basePilot.baseStates.front,
          underAttack: true,
        },
      },
    };

    // Priority 4 joinEscort loses to emergencyDefend (2) -> queued with base name
    const qRes = joinEscort(attackedPilot, ['cmdr_nova'], 10, admin, {
      priority: 4,
    });
    expect(qRes.ok).toBe(false);
    expect(qRes.reason).toBe('queued');
    expect(qRes.queuedBaseId).toBe('front');
    expect(qRes.queuedBaseName).toBe('Vanguard');
    const queuedFleet = qRes.pilot.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(queuedFleet.status).toBe('at_base');
    expect(queuedFleet.pendingOrder?.action).toBe('joinEscort');
    expect(queuedFleet.pendingOrder?.priority).toBe(4);

    // View exposes elevated priority (2) and pendingText
    const view = getCommanderFleetsView(qRes.pilot, admin, 'vi');
    const row = view.rows.find((r) => r.id === 'cmdr_nova')!;
    expect(row.priority).toBe(2);
    expect(row.pendingText).toContain('4');

    // Once attack ends, daily drain starts the queued joinEscort on day 11
    const calmPilot: PilotAccount = {
      ...qRes.pilot,
      baseStates: {
        ...qRes.pilot.baseStates,
        front: {
          ...qRes.pilot.baseStates.front,
          underAttack: false,
        },
      },
    };
    const drained = drainCommanderPendingOrdersForDay(calmPilot, 11, admin);
    const drainedFleet = drained.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(drainedFleet.status).toBe('joining');
    expect(drainedFleet.pendingOrder).toBeUndefined();

    // Priority 1 joinEscort beats emergencyDefend (2) and obeys AT ONCE
    const urgentRes = joinEscort(attackedPilot, ['cmdr_nova'], 10, admin, {
      priority: 1,
    });
    expect(urgentRes.ok).toBe(true);
    const urgentFleet = urgentRes.pilot.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(urgentFleet.status).toBe('joining');
    expect(urgentFleet.currentOrder?.priority).toBe(1);
    expect(urgentFleet.pendingOrder).toBeUndefined();
  });

  it('(b) cut off -> goes to the block point, continues when the road opens', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Aegis', baseType: 'capital', faction: 'allied' },
        { id: 'b_hold', name: 'Kestrel', baseType: 'fortress', faction: 'allied' },
        { id: 'sec_varn', name: 'Varn', baseType: 'outpost', faction: 'hostile' },
        { id: 'sec_orina', name: 'Orina', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'Void Core', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'b_hold'],
        ['b_hold', 'sec_varn'],
        ['sec_varn', 'sec_orina'],
        ['sec_orina', 'ecap'],
      ]
    );

    const nova = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'cap',
      status: 'capital',
      role: 'reserve',
      currentOrder: { kind: 'wait', priority: 10, day: 1 },
    });
    const { pilot, admin } = makeTestPilot([nova], [], 10);

    // Order CMDR-Nova to Orina (cut off by hostile Varn) -> goes to Kestrel (closest reachable allied base)
    const moveRes = orderMove(pilot, 'cmdr_nova', 'sec_orina', 'defend', 10, admin.fleets, {
      adminConfig: admin,
    });
    expect(moveRes.ok).toBe(true);
    expect(moveRes.blockedBy).toBe('sec_varn');
    const movingFleet = moveRes.pilot.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(movingFleet.role).toBe('defend');
    expect(movingFleet.targetId).toBe('b_hold');
    expect(movingFleet.currentOrder?.kind).toBe('openRoad');
    expect(movingFleet.blockedBy).toBe('sec_varn');
    expect(movingFleet.finalGoal?.targetId).toBe('sec_orina');

    // View classifies cut-off fleet in group 'blocked' with blockedBy
    const view = getCommanderFleetsView(moveRes.pilot, admin, 'vi');
    expect(view.blockedCount).toBe(1);
    const row = view.rows.find((r) => r.id === 'cmdr_nova')!;
    expect(row.group).toBe('blocked');
    expect(row.blockedBy).toBe('sec_varn');

    // Arrive at b_hold, then Varn becomes allied -> road opens -> fleet continues to Orina
    const arrivedAtHold: PilotAccount = {
      ...moveRes.pilot,
      baseStates: {
        ...moveRes.pilot.baseStates,
        sec_varn: {
          ...moveRes.pilot.baseStates.sec_varn,
          faction: 'allied',
        },
      },
      fleets: {
        ...moveRes.pilot.fleets!,
        ally: moveRes.pilot.fleets!.ally.map((f) =>
          f.id === 'cmdr_nova'
            ? {
                ...f,
                status: 'at_base',
                locationId: 'b_hold',
                targetId: undefined,
                route: undefined,
                etaDay: undefined,
              }
            : f
        ),
      },
    };
    const resumed = resumeOrRepickOpenRoadFleets(arrivedAtHold, 12, admin);
    const resumedFleet = resumed.pilot.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(resumedFleet.status).toBe('moving');
    expect(resumedFleet.targetId).toBe('sec_orina');
    expect(resumedFleet.blockedBy).toBeUndefined();
    expect(resumedFleet.finalGoal).toBeUndefined();
    expect(
      (resumed.pilot.fleetLog ?? []).some((e) =>
        (e.textVi ?? '').includes('Đường tới Orina đã thông, CMDR-Nova đi tiếp')
      )
    ).toBe(true);
  });

  it('(c) no attack below 40% win chance or below 50% ready; neutral blocker reports without attacking', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Aegis', baseType: 'capital', faction: 'allied' },
        { id: 'b_hold', name: 'Kestrel', baseType: 'fortress', faction: 'allied' },
        { id: 'sec_varn', name: 'Varn', baseType: 'fortress', faction: 'hostile' },
        { id: 'sec_orina', name: 'Orina', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'Void Core', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'b_hold'],
        ['b_hold', 'sec_varn'],
        ['sec_varn', 'sec_orina'],
        ['sec_orina', 'ecap'],
      ]
    );

    // 1. Below 50% ready: 4 ready + 6 damaged = 40% < 50% -> NO attack
    const lowReadyFleet = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'b_hold',
      status: 'at_base',
      role: 'defend',
      pool: {
        ready: 4,
        damagedUntil: [20, 20, 20, 20, 20, 20],
        restUntil: [],
      },
      currentOrder: { kind: 'openRoad', priority: 3, day: 10 },
      blockedBy: 'sec_varn',
      finalGoal: {
        action: 'move',
        kind: 'defend',
        priority: 5,
        day: 10,
        targetId: 'sec_orina',
        role: 'defend',
      },
    });
    const { pilot: pLowReady, admin } = makeTestPilot([lowReadyFleet], [], 10);
    const siegeBefore = getBaseSiege(
      pLowReady.baseStates.sec_varn,
      'fortress',
      admin.baseSiege,
      admin.baseLife
    );
    const resLowReady = runDailyCommanderOpenRoadPass(pLowReady, 10, admin, {
      rng: () => 0,
    });
    const siegeAfterLowReady = getBaseSiege(
      resLowReady.pilot.baseStates.sec_varn,
      'fortress',
      admin.baseSiege,
      admin.baseLife
    );
    expect(siegeAfterLowReady.shield).toBe(siegeBefore.shield);
    expect(siegeAfterLowReady.hp).toBe(siegeBefore.hp);
    expect(resLowReady.news).toHaveLength(0);

    // 2. Ready 100% (2 GEAR -> power 24) vs huge enemy posted fleet (50 GEAR -> power 500+) -> winPct < 40% -> hold ("chưa đủ quân")
    const smallFleet = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'b_hold',
      status: 'at_base',
      role: 'defend',
      pool: { ready: 2, damagedUntil: [], restUntil: [] },
      currentOrder: { kind: 'openRoad', priority: 3, day: 10 },
      blockedBy: 'sec_varn',
      finalGoal: {
        action: 'move',
        kind: 'defend',
        priority: 5,
        day: 10,
        targetId: 'sec_orina',
        role: 'defend',
      },
    });
    const hugeEnemyFleet: Fleet = {
      id: 'ef_1',
      name: 'VOID-1',
      faction: 'enemy',
      flagship: 'command_cruiser',
      role: 'defend',
      status: 'at_base',
      locationId: 'sec_varn',
      pool: { ready: 50, damagedUntil: [], restUntil: [] },
      missionPct: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
      autoOrders: false,
      admiralId: null,
    };
    const { pilot: pLowWin } = makeTestPilot([smallFleet], [hugeEnemyFleet], 10);
    const resLowWin = runDailyCommanderOpenRoadPass(pLowWin, 10, admin, {
      rng: () => 0,
    });
    const siegeAfterLowWin = getBaseSiege(
      resLowWin.pilot.baseStates.sec_varn,
      'fortress',
      admin.baseSiege,
      admin.baseLife
    );
    expect(siegeAfterLowWin.shield).toBe(siegeBefore.shield);
    expect(resLowWin.news).toHaveLength(0);
    expect(
      (resLowWin.pilot.fleetLog ?? []).some((e) =>
        (e.textVi ?? '').includes('chưa đủ quân')
      )
    ).toBe(true);

    // 3. Neutral blocker -> no attack, emits report
    const pNeutral: PilotAccount = {
      ...pLowWin,
      baseStates: {
        ...pLowWin.baseStates,
        sec_varn: {
          ...pLowWin.baseStates.sec_varn,
          faction: 'neutral',
        },
      },
    };
    const resNeutral = runDailyCommanderOpenRoadPass(pNeutral, 10, admin, {
      rng: () => 0,
    });
    expect(resNeutral.pilot.baseStates.sec_varn.faction).toBe('neutral');
    expect(
      resNeutral.news.some(
        (n) => n.kind === 'fleet' && n.params?.type === 'open_road_neutral'
      )
    ).toBe(true);
  });

  it('(d) a win damages shield then HP, a broken base becomes ours, enemy capital is never captured, switch off = only holds', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Aegis', baseType: 'capital', faction: 'allied' },
        { id: 'b_hold', name: 'Kestrel', baseType: 'fortress', faction: 'allied' },
        { id: 'sec_varn', name: 'Varn', baseType: 'outpost', faction: 'hostile' },
        { id: 'sec_orina', name: 'Orina', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'Void Core', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'b_hold'],
        ['b_hold', 'sec_varn'],
        ['sec_varn', 'sec_orina'],
        ['sec_orina', 'ecap'],
      ]
    );

    const strongNova = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'b_hold',
      status: 'at_base',
      role: 'defend',
      pool: { ready: 30, damagedUntil: [], restUntil: [] },
      currentOrder: { kind: 'openRoad', priority: 3, day: 10 },
      blockedBy: 'sec_varn',
      finalGoal: {
        action: 'move',
        kind: 'defend',
        priority: 5,
        day: 10,
        targetId: 'sec_orina',
        role: 'defend',
      },
    });
    const { pilot: p0, admin } = makeTestPilot([strongNova], [], 10);

    // 1. Switch OFF (global & per-fleet) -> only holds, zero damage
    const adminOff: AdminConfig = {
      ...admin,
      fleets: {
        ...admin.fleets!,
        commander: {
          ...admin.fleets!.commander!,
          openRoad: { ...admin.fleets!.commander!.openRoad!, on: false },
        },
      },
    };
    const resGlobalOff = runDailyCommanderOpenRoadPass(p0, 10, adminOff, {
      rng: () => 0,
    });
    expect(resGlobalOff.news).toHaveLength(0);
    expect(resGlobalOff.pilot.baseStates.sec_varn.status).toBe('operational');

    const perFleetOff = setCommanderFleetOpenRoadOff(
      p0,
      'cmdr_nova',
      true,
      admin.fleets
    ).pilot;
    const resFleetOff = runDailyCommanderOpenRoadPass(perFleetOff, 10, admin, {
      rng: () => 0,
    });
    expect(resFleetOff.news).toHaveLength(0);

    // 2. Win with full shield -> damages shield only, formats exact news, pays commander reward
    const beforeSiege = getBaseSiege(
      p0.baseStates.sec_varn,
      'outpost',
      admin.baseSiege,
      admin.baseLife
    );
    const pHighShield: PilotAccount = {
      ...p0,
      baseStates: {
        ...p0.baseStates,
        sec_varn: {
          ...p0.baseStates.sec_varn,
          siegeShield: beforeSiege.maxShield,
          siegeHp: beforeSiege.maxHp,
        },
      },
    };
    const creditsBefore = pHighShield.credits;
    const resWinShield = runDailyFleetCommandPassWithEvents(pHighShield, 10, admin, {
      rng: () => 0,
    });
    expect(resWinShield.pilot.baseStates.sec_varn.siegeShield!).toBeLessThan(
      beforeSiege.maxShield
    );
    expect(resWinShield.pilot.baseStates.sec_varn.siegeHp).toBe(beforeSiege.maxHp);
    expect(resWinShield.pilot.baseStates.sec_varn.faction).toBe('hostile');
    expect(resWinShield.pilot.credits).toBeGreaterThan(creditsBefore);

    const winNews = resWinShield.news.find(
      (n) => n.kind === 'fleet' && n.params?.type === 'open_road_win'
    )!;
    expect(winNews).toBeDefined();
    const formattedWin = formatWorldNewsParts(winNews, {
      lang: 'vi',
      t: (key, params) => translate('vi', key as never, params),
      bands: admin.baseLife!.security.bands,
    });
    expect(formattedWin.bodyText).toMatch(
      /^CMDR-Nova đánh Varn mở đường: thắng, khiên −\d+$/
    );

    // 3. Lose -> fleet losses only, enemy base untouched, formats exact defeat news
    const resLose = runDailyCommanderOpenRoadPass(pHighShield, 10, admin, {
      rng: () => 0.999999,
    });
    expect(resLose.pilot.baseStates.sec_varn.siegeShield).toBe(beforeSiege.maxShield);
    const loseNews = resLose.news.find(
      (n) => n.kind === 'fleet' && n.params?.type === 'open_road_lose'
    )!;
    expect(loseNews).toBeDefined();
    const formattedLose = formatWorldNewsParts(loseNews, {
      lang: 'vi',
      t: (key, params) => translate('vi', key as never, params),
      bands: admin.baseLife!.security.bands,
    });
    expect(formattedLose.bodyText).toMatch(
      /^CMDR-Nova đánh Varn mở đường: thua, mất \d+ GEAR \(đang sửa\)$/
    );

    // 4. Win on low-HP enemy base -> breaks & captures with reason 'fleet_open_road', same-day resume to Orina
    const pLowHp: PilotAccount = {
      ...p0,
      baseStates: {
        ...p0.baseStates,
        sec_varn: {
          ...p0.baseStates.sec_varn,
          siegeShield: 0,
          siegeHp: 1,
          siegeMaxSnapshot: { hp: 500, shield: 500 },
        },
      },
    };
    const resCap = runDailyCommanderOpenRoadPass(pLowHp, 10, admin, {
      rng: () => 0,
    });
    expect(resCap.pilot.baseStates.sec_varn.faction).toBe('allied');
    const captureNews = resCap.news.find((n) => n.kind === 'capture');
    expect(captureNews?.params?.cause).toBe('fleet_open_road');
    const openNews = resCap.news.find(
      (n) => n.kind === 'fleet' && n.params?.type === 'open_road_capture'
    )!;
    expect(openNews).toBeDefined();
    const formattedCap = formatWorldNewsParts(openNews, {
      lang: 'vi',
      t: (key, params) => translate('vi', key as never, params),
      bands: admin.baseLife!.security.bands,
    });
    expect(formattedCap.bodyText).toBe('Đã chiếm Varn, đường tới Orina đã thông');
    // Same-day resume: CMDR-Nova is now moving toward Orina with blockedBy cleared
    const afterCapFleet = resCap.pilot.fleets!.ally.find((f) => f.id === 'cmdr_nova')!;
    expect(afterCapFleet.status).toBe('moving');
    expect(afterCapFleet.targetId).toBe('sec_orina');
    expect(afterCapFleet.blockedBy).toBeUndefined();

    // 5. Enemy capital can be damaged down to 1 HP, NEVER captured
    const capNova = makeCmdrFleet({
      id: 'cmdr_nova',
      name: 'CMDR-Nova',
      locationId: 'sec_orina',
      status: 'at_base',
      role: 'defend',
      pool: { ready: 40, damagedUntil: [], restUntil: [] },
      currentOrder: { kind: 'openRoad', priority: 3, day: 10 },
      blockedBy: 'ecap',
      finalGoal: {
        action: 'move',
        kind: 'defend',
        priority: 5,
        day: 10,
        targetId: 'ecap',
        role: 'defend',
      },
    });
    const { pilot: pEcap } = makeTestPilot([capNova], [], 10);
    const pWeakEcap: PilotAccount = {
      ...pEcap,
      baseStates: {
        ...pEcap.baseStates,
        ecap: {
          ...pEcap.baseStates.ecap,
          siegeShield: 0,
          siegeHp: 1,
          siegeMaxSnapshot: { hp: 5000, shield: 5000 },
        },
      },
    };
    const resEcap = runDailyCommanderOpenRoadPass(pWeakEcap, 10, admin, {
      rng: () => 0,
    });
    expect(resEcap.pilot.baseStates.ecap.faction).toBe('hostile');
    expect(resEcap.pilot.baseStates.ecap.siegeHp).toBe(1);
    expect(resEcap.pilot.baseStates.ecap.status).toBe('damaged');
  });

  it('(e) manual battle with cmdrPick 8 brings 8; without it behaviour is unchanged', () => {
    installTestMap(
      [
        { id: 'cap', name: 'Aegis', baseType: 'capital', faction: 'allied' },
        { id: 'front', name: 'Vanguard', baseType: 'fortress', faction: 'allied' },
        { id: 'ecap', name: 'Void Core', baseType: 'capital', faction: 'hostile' },
      ],
      [
        ['cap', 'front'],
        ['front', 'ecap'],
      ]
    );

    const postedFleet = makeCmdrFleet({
      id: 'cmdr_posted',
      name: 'CMDR-Posted',
      locationId: 'front',
      status: 'at_base',
      role: 'defend',
      pool: { ready: 5, damagedUntil: [], restUntil: [] },
      missionPct: { defend: 100, assault: 100, patrol: 100, pirate: 100 },
    });
    const escortFleet = makeCmdrFleet({
      id: 'cmdr_escort',
      name: 'CMDR-Escort',
      locationId: '',
      status: 'escort',
      role: 'defend',
      pool: { ready: 6, damagedUntil: [], restUntil: [] },
    });
    const { pilot: rawPilot, admin } = makeTestPilot(
      [postedFleet, escortFleet],
      [],
      10
    );
    // Position chỉ huy at 'front' so getCommanderPickOptions = 5 posted + 6 escort = 11
    const pilot: PilotAccount = {
      ...rawPilot,
      lastBattleSectorId: 'front',
    };
    const pickOpts = getCommanderPickOptions(pilot, 'front', admin);
    expect(pickOpts).toEqual({ max: 11, posted: 5, escort: 6 });

    // Manual battle with cmdrPick: 8 brings exactly 8 commander fleet GEAR (5 posted + 3 escort)
    const battleWithPick = createInitialBattleState(
      pilot,
      'front',
      () => 0.5,
      null,
      admin,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      undefined,
      8
    );
    const cmdrUnitsWithPick = battleWithPick.units.filter(
      (u) =>
        u.side === 'ally' &&
        u.forceGroup === 'fleet' &&
        (u.fleetId === 'cmdr_posted' || u.fleetId === 'cmdr_escort')
    );
    expect(cmdrUnitsWithPick).toHaveLength(8);
    expect(
      cmdrUnitsWithPick.filter((u) => u.fleetId === 'cmdr_posted')
    ).toHaveLength(5);
    expect(
      cmdrUnitsWithPick.filter((u) => u.fleetId === 'cmdr_escort')
    ).toHaveLength(3);

    // Without cmdrPick: existing escort + posted fleet rules stay intact (unchanged)
    const battleNoPick = createInitialBattleState(
      pilot,
      'front',
      () => 0.5,
      null,
      admin,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      undefined,
      undefined
    );
    const battleNoPick2 = createInitialBattleState(
      pilot,
      'front',
      () => 0.5,
      null,
      admin,
      'defend'
    );
    const countFleetUnits = (b: typeof battleNoPick) =>
      b.units.filter((u) => u.side === 'ally' && u.forceGroup === 'fleet').length;
    expect(countFleetUnits(battleNoPick)).toBeGreaterThan(0);
    expect(countFleetUnits(battleNoPick)).toBe(countFleetUnits(battleNoPick2));
  });
});
