import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeConfig,
  BaseLifeState,
  PilotAccount,
} from '../../types/game';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import {
  getBuildReserve,
  getGovernmentStatus,
  pickNextBuild,
  runBaseGovernment,
} from '../baseGovernment';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { initEnemyFactionState } from '../enemyFaction';
import { isFrontlineForFaction, neighbours } from '../frontline';
import { createFreshCampaignState } from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.buildings = true;
  cfg.switches.economy = true;
  cfg.autoBuild = {
    ...cfg.autoBuild!,
    enabled: true,
    everyDays: 5,
    cancelPauseDays: 30,
  };
  return cfg;
}

function makeFreshPilot(cfg: BaseLifeConfig, day = 10): PilotAccount {
  const fresh = createFreshCampaignState('GovTest', 'striker').pilot;
  const withDay: PilotAccount = {
    ...fresh,
    worldClock: {
      ...(fresh.worldClock ?? {
        lastTickAt: 0,
        speedMode: '1x' as const,
        secondsPerDay: 60,
        paused: false,
      }),
      worldDay: day,
    },
  };
  return initBaseLife(withDay, cfg, () => 0.5);
}

function makeAlliedWithNeighbors(
  pilot: PilotAccount,
  centerId: string
): { pilot: PilotAccount; neighborIds: string[] } {
  const neighborIds = neighbours(centerId);
  const nextStates = { ...pilot.baseStates };
  for (const id of [centerId, ...neighborIds]) {
    if (nextStates[id]) {
      nextStates[id] = {
        ...nextStates[id],
        faction: 'allied',
        status: 'operational',
        underAttack: false,
      };
    }
  }
  return {
    pilot: { ...pilot, baseStates: nextStates },
    neighborIds,
  };
}

describe('AUTO-BUILD-1b — Base government auto-build engine & overrides', () => {
  it('1) allied and hostile capitals both start several builds on first check and neither starts mo_rong', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 5);
    const capitals = getMapNodes().filter((n) => n.baseType === 'capital');
    expect(capitals.length).toBeGreaterThanOrEqual(1);
    const capNode = capitals[0];
    const capLifeTemplate: BaseLifeState = {
      ...basePilot.baseStates[capNode.id].life!,
      tier: 5,
      mkFloor: 14,
      capitalScaled: true,
      fund: 5_000_000,
      buildings: [],
      gov: undefined,
    };

    // Allied capital check
    const alliedPilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capNode.id]: {
          ...basePilot.baseStates[capNode.id],
          faction: 'allied',
          status: 'operational',
          life: capLifeTemplate,
        },
      },
    };
    const alliedRes = runBaseGovernment(alliedPilot, 5, cfg);
    const alliedStarted = alliedRes.startedBySector[capNode.id] ?? [];
    expect(alliedStarted.length).toBeGreaterThanOrEqual(2);
    expect(alliedStarted.some((b) => b.buildingId === 'mo_rong')).toBe(false);

    // ONE news line for allied capital
    const alliedNews = alliedRes.news.filter((n) => n.sectorId === capNode.id);
    expect(alliedNews.length).toBe(1);
    expect(alliedNews[0].kind).toBe('building');
    expect(alliedNews[0].params?.type).toBe('auto_build');
    const formattedVi = formatWorldNewsEntry(alliedNews[0], {
      lang: 'vi',
      t: (k, p) => translate('vi', k, p),
      bands: cfg.security.bands,
    });
    expect(formattedVi).toContain('Chính quyền');
    expect(formattedVi).toContain('CR)');

    // Hostile capital check
    const hostileCapNode = capitals[1] ?? capNode;
    const hostilePilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [hostileCapNode.id]: {
          ...basePilot.baseStates[hostileCapNode.id],
          faction: 'hostile',
          status: 'operational',
          life: capLifeTemplate,
        },
      },
    };
    const hostileRes = runBaseGovernment(hostilePilot, 5, cfg);
    const hostileStarted = hostileRes.startedBySector[hostileCapNode.id] ?? [];
    expect(hostileStarted.length).toBeGreaterThanOrEqual(2);
    expect(hostileStarted.some((b) => b.buildingId === 'mo_rong')).toBe(false);

    // NO news line for hostile capital
    const hostileNews = hostileRes.news.filter(
      (n) => n.sectorId === hostileCapNode.id
    );
    expect(hostileNews.length).toBe(0);
  });

  it('2) base fund never drops below reserve and commander credits / nation funds are untouched', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 5);
    const alliedNode = getMapNodes().find(
      (n) =>
        n.baseType !== 'capital' &&
        basePilot.baseStates[n.id]?.faction === 'allied'
    )!;
    expect(alliedNode).toBeDefined();

    const baseLife: BaseLifeState = {
      ...basePilot.baseStates[alliedNode.id].life!,
      tier: 3,
      supply: 100,
      garrison: { ready: 4, damagedUntil: [], restUntil: [] },
      buildings: [],
      gov: undefined,
    };
    const baseState = {
      ...basePilot.baseStates[alliedNode.id],
      faction: 'allied' as const,
      status: 'operational' as const,
      underAttack: false,
      life: baseLife,
    };
    const reserve = getBuildReserve(baseLife, alliedNode, baseState, cfg);
    expect(reserve).toBeGreaterThan(0);

    // Fund = reserve + 4000 -> can afford at most ONE 3000 CR build, leaving reserve + 1000
    const startFund = reserve + 4000;
    const foe = {
      ...initEnemyFactionState({
        seed: 'GOV-RESERVE-SEED',
        baseStates: basePilot.baseStates,
        nationCfg: DEFAULT_NATION_CONFIG,
        month: 1,
      }),
      fund: 777_777,
    };
    const pilot: PilotAccount = {
      ...basePilot,
      credits: 999_999,
      nationFund: 888_888,
      enemyFaction: foe,
      baseStates: {
        ...basePilot.baseStates,
        [alliedNode.id]: {
          ...baseState,
          life: {
            ...baseLife,
            fund: startFund,
          },
        },
      },
    };

    const res = runBaseGovernment(pilot, 5, cfg);
    const afterLife = res.pilot.baseStates[alliedNode.id].life!;

    expect(afterLife.fund).toBeGreaterThanOrEqual(reserve);
    expect(afterLife.fund).toBeLessThan(startFund);
    expect(res.pilot.credits).toBe(999_999);
    expect(res.pilot.nationFund).toBe(888_888);
    expect(res.pilot.enemyFaction?.fund).toBe(777_777);

    const status = getGovernmentStatus(res.pilot, alliedNode.id, cfg);
    expect(status.on).toBe(true);
    expect(status.reserve).toBe(reserve);
    expect(status.crewsBusy).toBeGreaterThanOrEqual(1);
  });

  it('3) frontline and interior bases pick different first buildings', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 5);
    const nodes = getMapNodes();
    const centerNode =
      nodes.find((n) => basePilot.baseStates[n.id]?.faction === 'allied') ??
      nodes[0];

    // Make centerNode + all its neighbors allied so centerNode is interior and a neighbor is frontline
    const { pilot: topoPilot, neighborIds } = makeAlliedWithNeighbors(
      basePilot,
      centerNode.id
    );
    const frontlineNode = nodes.find(
      (n) =>
        neighborIds.includes(n.id) &&
        isFrontlineForFaction(topoPilot, n.id, 'allied')
    )!;
    expect(isFrontlineForFaction(topoPilot, centerNode.id, 'allied')).toBe(
      false
    );
    expect(frontlineNode).toBeDefined();

    const cleanLife = (life: BaseLifeState): BaseLifeState => ({
      ...life,
      tier: 3,
      supply: 100,
      fund: 500_000,
      buildings: [],
      mkFloor: undefined,
      capitalScaled: undefined,
      gov: undefined,
    });

    const pilot: PilotAccount = {
      ...topoPilot,
      baseStates: {
        ...topoPilot.baseStates,
        [frontlineNode.id]: {
          ...topoPilot.baseStates[frontlineNode.id],
          life: cleanLife(topoPilot.baseStates[frontlineNode.id].life!),
        },
        [centerNode.id]: {
          ...topoPilot.baseStates[centerNode.id],
          life: cleanLife(topoPilot.baseStates[centerNode.id].life!),
        },
      },
    };

    const frontPick = pickNextBuild(
      pilot,
      frontlineNode,
      pilot.baseStates[frontlineNode.id],
      5,
      cfg
    );
    const interiorPick = pickNextBuild(
      pilot,
      centerNode,
      pilot.baseStates[centerNode.id],
      5,
      cfg
    );

    expect(frontPick.action).toBe('build');
    expect(interiorPick.action).toBe('build');
    expect(frontPick.buildingId).toBe('ben_gear_du_phong');
    expect(interiorPick.buildingId).toBe('khu_dan_cu');
    expect(frontPick.buildingId).not.toBe(interiorPick.buildingId);
  });

  it('4) switching off autoBuild at one base prevents building there while other bases still build', () => {
    const cfg = makeCfg();
    useGameStore.getState().startCampaign('GovToggleTest', 'striker');
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cfg,
      },
    });

    const initialPilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      () => 0.5
    );
    const nodes = getMapNodes().filter((n) => initialPilot.baseStates[n.id]?.life);
    expect(nodes.length).toBeGreaterThanOrEqual(2);
    const [offNode, onNode] = nodes;

    const seededPilot: PilotAccount = {
      ...initialPilot,
      baseStates: {
        ...initialPilot.baseStates,
        [offNode.id]: {
          ...initialPilot.baseStates[offNode.id],
          faction: 'allied',
          status: 'operational',
          life: {
            ...initialPilot.baseStates[offNode.id].life!,
            fund: 500_000,
            buildings: [],
            gov: undefined,
          },
        },
        [onNode.id]: {
          ...initialPilot.baseStates[onNode.id],
          faction: 'allied',
          status: 'operational',
          life: {
            ...initialPilot.baseStates[onNode.id].life!,
            fund: 500_000,
            buildings: [],
            gov: undefined,
          },
        },
      },
    };
    useGameStore.setState({ pilot: seededPilot });

    // Commander switches auto-build OFF at offNode only
    useGameStore.getState().setBaseAutoBuild(offNode.id, false);
    const afterToggle = useGameStore.getState().pilot;
    expect(afterToggle.baseStates[offNode.id].life?.gov?.manual?.autoBuildOff).toBe(true);
    expect(afterToggle.baseStates[offNode.id].life?.gov?.manual?.untilDay).toBeGreaterThan(
      afterToggle.worldClock?.worldDay ?? 0
    );

    const statusOff = getGovernmentStatus(afterToggle, offNode.id, cfg);
    expect(statusOff.on).toBe(false);
    expect(statusOff.waitReason).toBe('off');

    const res = runBaseGovernment(afterToggle, 5, cfg);
    expect(res.startedBySector[offNode.id]).toBeUndefined();
    expect(res.pilot.baseStates[offNode.id].life!.buildings.length).toBe(0);
    expect((res.startedBySector[onNode.id] ?? []).length).toBeGreaterThanOrEqual(
      1
    );
  });

  it('5) commander cancel pauses that building for 30 days; pin goes first and clears when started', () => {
    const cfg = makeCfg();
    useGameStore.getState().startCampaign('GovOverrideTest', 'striker');
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cfg,
      },
    });

    const initialPilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      () => 0.5
    );
    const nodes = getMapNodes();
    const interiorNode =
      nodes.find((n) => initialPilot.baseStates[n.id]?.faction === 'allied') ??
      nodes[0];

    // Make interiorNode + neighbors allied so interiorNode is interior (picks khu_dan_cu first)
    const { pilot: topoPilot } = makeAlliedWithNeighbors(
      initialPilot,
      interiorNode.id
    );
    expect(isFrontlineForFaction(topoPilot, interiorNode.id, 'allied')).toBe(
      false
    );

    const seededPilot: PilotAccount = {
      ...topoPilot,
      worldClock: {
        ...topoPilot.worldClock,
        worldDay: 10,
      },
      baseStates: {
        ...topoPilot.baseStates,
        [interiorNode.id]: {
          ...topoPilot.baseStates[interiorNode.id],
          faction: 'allied',
          status: 'operational',
          life: {
            ...topoPilot.baseStates[interiorNode.id].life!,
            tier: 2,
            supply: 100,
            fund: 500_000,
            buildings: [],
            mkFloor: undefined,
            capitalScaled: undefined,
            gov: undefined,
          },
        },
      },
    };
    useGameStore.setState({ pilot: seededPilot });

    // Start khu_dan_cu then cancel it on day 10 -> paused until day 40 (10 + 30)
    const startRes = useGameStore
      .getState()
      .startBuild(interiorNode.id, 'khu_dan_cu', 'base');
    expect(startRes.ok).toBe(true);
    const cancelRes = useGameStore
      .getState()
      .cancelBuild(interiorNode.id, 'khu_dan_cu');
    expect(cancelRes.ok).toBe(true);

    const afterCancelPilot = useGameStore.getState().pilot;
    expect(
      afterCancelPilot.baseStates[interiorNode.id].life?.gov?.pausedUntil?.[
        'khu_dan_cu'
      ]
    ).toBe(40);

    // Day 20 (< 40): khu_dan_cu is paused, so picker skips it
    const pickDay20 = pickNextBuild(
      afterCancelPilot,
      interiorNode,
      afterCancelPilot.baseStates[interiorNode.id],
      20,
      cfg
    );
    expect(pickDay20.action).toBe('build');
    expect(pickDay20.buildingId).not.toBe('khu_dan_cu');

    // Day 40 (>= 40): pause expired, khu_dan_cu is picked first again
    const pickDay40 = pickNextBuild(
      afterCancelPilot,
      interiorNode,
      afterCancelPilot.baseStates[interiorNode.id],
      40,
      cfg
    );
    expect(pickDay40.action).toBe('build');
    expect(pickDay40.buildingId).toBe('khu_dan_cu');

    // Pin 'doanh_trai' on day 20 -> picked first ahead of everything, and pin clears once started
    useGameStore.getState().pinBaseBuild(interiorNode.id, 'doanh_trai');
    const afterPinPilot = useGameStore.getState().pilot;
    expect(afterPinPilot.baseStates[interiorNode.id].life?.gov?.pinned).toBe(
      'doanh_trai'
    );

    const pickPinned = pickNextBuild(
      afterPinPilot,
      interiorNode,
      afterPinPilot.baseStates[interiorNode.id],
      20,
      cfg
    );
    expect(pickPinned.action).toBe('build');
    expect(pickPinned.buildingId).toBe('doanh_trai');

    const govRes = runBaseGovernment(afterPinPilot, 20, cfg);
    const started = govRes.startedBySector[interiorNode.id] ?? [];
    expect(started[0]?.buildingId).toBe('doanh_trai');
    expect(
      govRes.pilot.baseStates[interiorNode.id].life?.gov?.pinned
    ).toBeUndefined();
  });
});
