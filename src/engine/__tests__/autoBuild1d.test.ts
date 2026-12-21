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
  getEffectivePolicy,
  getGovernmentStatus,
  runBaseGovernment,
} from '../baseGovernment';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { isFrontlineForFaction, neighbours } from '../frontline';
import {
  createFreshCampaignState,
  DEFAULT_WORLD_TIME_CONFIG,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.buildings = true;
  cfg.switches.economy = true;
  cfg.autoBuild = {
    ...cfg.autoBuild!,
    enabled: true,
    everyDays: 5,
    policy: {
      enabled: true,
      emergencySupply: 15,
      emergencySiegeHpPct: 50,
      emergencyReserveMonths: 1,
      emergencyCooldownDays: 5,
      overrideMinDays: 1,
      holdDaysMigrated: true,
    },
  };
  return cfg;
}

function makeFreshPilot(cfg: BaseLifeConfig, day = 10): PilotAccount {
  const fresh = createFreshCampaignState('PolicyTest', 'striker').pilot;
  return initBaseLife(
    {
      ...fresh,
      worldClock: {
        ...fresh.worldClock,
        worldDay: day,
      },
    },
    cfg,
    () => 0.5
  );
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

describe('AUTO-BUILD-1d — Base government spending policy, commander override, and emergencies', () => {
  it('1) auto picks tiet_kiem / quoc_phong / phat_trien for three fixtures (and phong_thu_chieu_sau turns phat_trien into quoc_phong)', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 10);
    const nodes = getMapNodes();
    const centerNode =
      nodes.find((n) => basePilot.baseStates[n.id]?.faction === 'allied') ??
      nodes[0];

    const { pilot: topoPilot, neighborIds } = makeAlliedWithNeighbors(
      basePilot,
      centerNode.id
    );
    const frontNode = nodes.find(
      (n) =>
        neighborIds.includes(n.id) &&
        isFrontlineForFaction(topoPilot, n.id, 'allied')
    )!;
    expect(isFrontlineForFaction(topoPilot, centerNode.id, 'allied')).toBe(
      false
    );
    expect(frontNode).toBeDefined();

    const makeCleanLife = (
      life: BaseLifeState,
      fund: number
    ): BaseLifeState => ({
      ...life,
      tier: 3,
      supply: 100,
      fund,
      garrison: { ready: 4, damagedUntil: [], restUntil: [] },
      buildings: [],
      mkFloor: undefined,
      capitalScaled: undefined,
      gov: undefined,
    });

    // Fixture A: low fund (< reserve) -> tiet_kiem
    const poorLife = makeCleanLife(topoPilot.baseStates[centerNode.id].life!, 0);
    const poorPilot: PilotAccount = {
      ...topoPilot,
      baseStates: {
        ...topoPilot.baseStates,
        [centerNode.id]: {
          ...topoPilot.baseStates[centerNode.id],
          underAttack: false,
          life: poorLife,
        },
      },
    };
    expect(
      getBuildReserve(
        poorLife,
        centerNode,
        poorPilot.baseStates[centerNode.id],
        cfg
      )
    ).toBeGreaterThan(0);
    const effPoor = getEffectivePolicy(poorPilot, centerNode.id, 10, cfg);
    expect(effPoor.policy).toBe('tiet_kiem');
    expect(effPoor.source).toBe('auto');

    // Fixture B: frontline with ample fund -> quoc_phong
    const richPilot: PilotAccount = {
      ...topoPilot,
      baseStates: {
        ...topoPilot.baseStates,
        [frontNode.id]: {
          ...topoPilot.baseStates[frontNode.id],
          underAttack: false,
          life: makeCleanLife(
            topoPilot.baseStates[frontNode.id].life!,
            500_000
          ),
        },
        [centerNode.id]: {
          ...topoPilot.baseStates[centerNode.id],
          underAttack: false,
          life: makeCleanLife(
            topoPilot.baseStates[centerNode.id].life!,
            500_000
          ),
        },
      },
    };
    const effFront = getEffectivePolicy(richPilot, frontNode.id, 10, cfg);
    expect(effFront.policy).toBe('quoc_phong');
    expect(effFront.source).toBe('auto');

    // Fixture C: interior with ample fund -> phat_trien
    const effInterior = getEffectivePolicy(richPilot, centerNode.id, 10, cfg);
    expect(effInterior.policy).toBe('phat_trien');
    expect(effInterior.source).toBe('auto');

    // Nation policy `phong_thu_chieu_sau` turns interior phat_trien into quoc_phong
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.policies = true;
    const withDepthDefense: PilotAccount = {
      ...richPilot,
      nationPolicies: {
        slots: {
          posture: ['phong_thu_chieu_sau'],
          domestic: [null],
          manualPosture: [false],
          manualDomestic: [false],
        },
      },
    };
    const effDepth = getEffectivePolicy(
      withDepthDefense,
      centerNode.id,
      10,
      cfg,
      { nationCfg }
    );
    expect(effDepth.policy).toBe('quoc_phong');
    expect(effDepth.source).toBe('auto');
  });

  it('2) commander phat_trien on day 10 with holdDays 1 expires on day 11; with holdDays 5 expires on day 15', () => {
    const cfg = makeCfg();
    useGameStore.getState().startCampaign('OverrideExpiryTest', 'striker');
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cfg,
        worldTime: {
          ...DEFAULT_WORLD_TIME_CONFIG,
          ...(useGameStore.getState().adminConfig.worldTime ?? {}),
          daysPerMonth: 30,
        },
      },
    });

    const initial = initBaseLife(useGameStore.getState().pilot, cfg, () => 0.5);
    const frontNode = getMapNodes().find(
      (n) => initial.baseStates[n.id]?.faction === 'allied'
    )!;
    expect(frontNode).toBeDefined();

    // Seed frontline base on day 10 with ample fund (auto would pick quoc_phong)
    useGameStore.setState({
      pilot: {
        ...initial,
        worldClock: { ...initial.worldClock, worldDay: 10 },
        baseStates: {
          ...initial.baseStates,
          [frontNode.id]: {
            ...initial.baseStates[frontNode.id],
            underAttack: false,
            life: {
              ...initial.baseStates[frontNode.id].life!,
              tier: 3,
              supply: 100,
              fund: 500_000,
              buildings: [],
              gov: undefined,
            },
          },
        },
      },
    });

    // Choose phat_trien on day 10 with holdDays = 1 -> untilDay = 11
    useGameStore.getState().setBasePolicy(frontNode.id, 'phat_trien');
    const pilotDay10 = useGameStore.getState().pilot;
    expect(pilotDay10.baseStates[frontNode.id].life?.gov?.manual).toEqual({
      policy: 'phat_trien',
      untilDay: 11,
    });
    expect(getEffectivePolicy(pilotDay10, frontNode.id, 10, cfg)).toMatchObject(
      { policy: 'phat_trien', source: 'commander' }
    );

    // At day 11, manual override expires and emits log line
    const resDay11 = runBaseGovernment(pilotDay10, 11, cfg);
    expect(
      resDay11.pilot.baseStates[frontNode.id].life?.gov?.manual
    ).toBeUndefined();
    expect(
      getEffectivePolicy(resDay11.pilot, frontNode.id, 11, cfg).source
    ).toBe('auto');
    const expNews = resDay11.news.find(
      (n) =>
        n.sectorId === frontNode.id && n.params?.event === 'manual_expired'
    );
    expect(expNews).toBeDefined();
    expect(
      formatWorldNewsEntry(expNews!, {
        lang: 'vi',
        t: (k, p) => translate('vi', k, p),
        bands: cfg.security.bands,
      })
    ).toContain('Lựa chọn của chỉ huy hết hạn: chính quyền tự quyết');

    // Choose phat_trien on day 10 with holdDays = 5 -> untilDay = 15
    const baseAb = cfg.autoBuild ?? DEFAULT_BASE_LIFE_CONFIG.autoBuild!;
    const cfg5: BaseLifeConfig = {
      ...cfg,
      autoBuild: {
        ...baseAb,
        policy: {
          ...baseAb.policy!,
          overrideMinDays: 5,
          holdDaysMigrated: true,
        },
      },
    };
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cfg5,
      },
      pilot: {
        ...resDay11.pilot,
        worldClock: { ...resDay11.pilot.worldClock, worldDay: 10 },
      },
    });
    useGameStore.getState().setBasePolicy(frontNode.id, 'phat_trien');
    const pilotHold5 = useGameStore.getState().pilot;
    expect(
      pilotHold5.baseStates[frontNode.id].life?.gov?.manual?.untilDay
    ).toBe(15);
    expect(
      getEffectivePolicy(pilotHold5, frontNode.id, 14, cfg5)
    ).toMatchObject({ policy: 'phat_trien', source: 'commander' });
    expect(
      getEffectivePolicy(pilotHold5, frontNode.id, 15, cfg5).source
    ).toBe('auto');
  });

  it('3) attack 3 days after commander choice switches to khan_cap at once, and after cooldown does NOT return to commander choice', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 10);
    const node = getMapNodes().find(
      (n) => basePilot.baseStates[n.id]?.faction === 'allied'
    )!;

    // Day 10: commander chose phat_trien until day 30; gov checked on day 10
    const pilotDay10: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [node.id]: {
          ...basePilot.baseStates[node.id],
          underAttack: false,
          life: {
            ...basePilot.baseStates[node.id].life!,
            tier: 3,
            supply: 100,
            fund: 500_000,
            buildings: [],
            gov: {
              manual: { policy: 'phat_trien', untilDay: 30 },
            },
          },
        },
      },
    };
    const afterDay10 = runBaseGovernment(pilotDay10, 10, cfg).pilot;
    expect(
      getEffectivePolicy(afterDay10, node.id, 10, cfg)
    ).toMatchObject({ policy: 'phat_trien', source: 'commander' });

    // Day 13 (3 days later, off the 5-day cadence): base comes under attack!
    const attackedDay13: PilotAccount = {
      ...afterDay10,
      baseStates: {
        ...afterDay10.baseStates,
        [node.id]: {
          ...afterDay10.baseStates[node.id],
          underAttack: true,
        },
      },
    };
    expect(
      getEffectivePolicy(attackedDay13, node.id, 13, cfg)
    ).toMatchObject({
      policy: 'khan_cap',
      source: 'emergency',
      emergencyReason: 'attack',
    });

    const resDay13 = runBaseGovernment(attackedDay13, 13, cfg);
    const enterNews = resDay13.news.find(
      (n) =>
        n.sectorId === node.id && n.params?.event === 'enter_emergency'
    );
    expect(enterNews).toBeDefined();
    expect(
      formatWorldNewsEntry(enterNews!, {
        lang: 'vi',
        t: (k, p) => translate('vi', k, p),
        bands: cfg.security.bands,
      })
    ).toContain('Căn cứ bị tấn công: chính quyền chuyển sang Khẩn cấp');
    // Government cleared commander's old manual policy choice on emergency switch
    expect(resDay13.pilot.baseStates[node.id].life?.gov?.manual).toBeUndefined();

    // Day 14: attack ends, still in 5-day cooldown (13 + 5 = 18)
    const calmPilot: PilotAccount = {
      ...resDay13.pilot,
      baseStates: {
        ...resDay13.pilot.baseStates,
        [node.id]: {
          ...resDay13.pilot.baseStates[node.id],
          underAttack: false,
        },
      },
    };
    expect(getEffectivePolicy(calmPilot, node.id, 17, cfg)).toMatchObject({
      policy: 'khan_cap',
      source: 'emergency',
    });

    // Day 18: cooldown elapsed -> government re-evaluates by auto rules (NOT back to commander choice)
    const resDay18 = runBaseGovernment(calmPilot, 18, cfg);
    expect(getEffectivePolicy(resDay18.pilot, node.id, 18, cfg).source).toBe(
      'auto'
    );
    const leaveNews = resDay18.news.find(
      (n) =>
        n.sectorId === node.id &&
        n.params?.event === 'switched_emergency'
    );
    expect(leaveNews).toBeDefined();
    expect(
      formatWorldNewsEntry(leaveNews!, {
        lang: 'vi',
        t: (k, p) => translate('vi', k, p),
        bands: cfg.security.bands,
      })
    ).toContain('Chính quyền thành phố đã đổi thành chính sách:');
  });

  it('4) autoBuildOff base still starts kho_tiep_te in an emergency and cancels no running builds', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 10);
    // Pick a fortress (2 crews) so 1 crew is running khu_dan_cu and 1 crew is free for emergency
    const fortressNode =
      getMapNodes().find((n) => n.baseType === 'fortress') ?? getMapNodes()[0];

    const pilot: PilotAccount = {
      ...basePilot,
      worldClock: { ...basePilot.worldClock, worldDay: 10 },
      baseStates: {
        ...basePilot.baseStates,
        [fortressNode.id]: {
          ...basePilot.baseStates[fortressNode.id],
          faction: 'allied',
          status: 'operational',
          underAttack: false,
          life: {
            ...basePilot.baseStates[fortressNode.id].life!,
            tier: 3,
            supply: 10, // < emergencySupply (15)
            fund: 500_000,
            buildings: [
              // Existing running build that must NOT be cancelled
              {
                id: 'khu_dan_cu',
                level: 1,
                doneDay: 50,
                buildPayer: 'base',
                buildCost: 6000,
                buildDays: 40,
              },
            ],
            gov: {
              manual: { autoBuildOff: true, untilDay: 30 },
              // Emergency must also override a paused emergency building
              pausedUntil: { kho_tiep_te: 99 },
            },
          },
        },
      },
    };

    const status = getGovernmentStatus(pilot, fortressNode.id, cfg);
    expect(status.on).toBe(true);
    expect(status.policy).toBe('khan_cap');
    expect(status.source).toBe('emergency');
    expect(status.emergencyReason).toBe('supply');
    expect(status.manualUntilDay).toBe(30);

    const res = runBaseGovernment(pilot, 10, cfg);
    const started = res.startedBySector[fortressNode.id] ?? [];
    expect(started.some((s) => s.buildingId === 'kho_tiep_te')).toBe(true);

    // Running khu_dan_cu was NOT cancelled and manual.autoBuildOff was preserved
    const afterLife = res.pilot.baseStates[fortressNode.id].life!;
    const runningKhuDanCu = afterLife.buildings.find(
      (b) => b.id === 'khu_dan_cu'
    );
    expect(runningKhuDanCu?.doneDay).toBe(50);
    expect(afterLife.gov?.manual).toEqual({ autoBuildOff: true, untilDay: 30 });
  });

  it('5) hostile base ignores manual override and uses auto policy', () => {
    const cfg = makeCfg();
    const basePilot = makeFreshPilot(cfg, 10);
    const hostileNode = getMapNodes().find(
      (n) => basePilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(hostileNode).toBeDefined();

    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [hostileNode.id]: {
          ...basePilot.baseStates[hostileNode.id],
          faction: 'hostile',
          status: 'operational',
          underAttack: false,
          life: {
            ...basePilot.baseStates[hostileNode.id].life!,
            tier: 3,
            supply: 100,
            fund: 500_000,
            buildings: [],
            gov: {
              manual: {
                policy: 'tiet_kiem',
                autoBuildOff: true,
                untilDay: 90,
              },
            },
          },
        },
      },
    };

    const eff = getEffectivePolicy(pilot, hostileNode.id, 10, cfg);
    expect(eff.source).toBe('auto');
    expect(eff.policy).not.toBe('tiet_kiem');
    expect(eff.manualActive).toBe(false);
    expect(eff.autoBuildOff).toBe(false);

    const res = runBaseGovernment(pilot, 10, cfg);
    expect(
      (res.startedBySector[hostileNode.id] ?? []).length
    ).toBeGreaterThanOrEqual(1);
  });
});
