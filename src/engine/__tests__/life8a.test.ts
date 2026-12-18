import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  checkBattleSource,
  clearBattleSourceProvidersForTests,
} from '../../data/battleKinds';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeConfig, BaseMission, PilotAccount } from '../../types/game';
import { initBaseLife, runLifeUpdate } from '../baseLife';
import { cloneBaseLifeConfig } from '../baseLifeConfig';
import {
  applyMissionBattleWin,
  DEFAULT_REWARD_CREDITS,
  DEFAULT_REWARD_WP,
  registerMissionBattleSourceProvider,
  SCOUT_COST_CREDITS,
} from '../baseMissions';
import { getBattleOptions, neighbours } from '../frontline';
import { registerPirateBattleSourceProvider } from '../pirates';
import { createDefaultPilotAccount } from '../stats';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';

function makeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig();
  cfg.switches = {
    ...cfg.switches,
    life: true,
    security: true,
    missions: true,
    ...overrides,
  };
  return cfg;
}

function makeSeededRng(seed = 80808): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK LIFE-8a — Base mission board engine', () => {
  beforeEach(() => {
    clearBattleSourceProvidersForTests();
    registerPirateBattleSourceProvider(
      () => useGameStore.getState().adminConfig?.pirates
    );
    registerMissionBattleSourceProvider(
      () => useGameStore.getState().adminConfig?.baseLife
    );
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('MissionTester', 'striker');
  });

  afterEach(() => {
    clearBattleSourceProvidersForTests();
    registerPirateBattleSourceProvider(
      () => useGameStore.getState().adminConfig?.pirates
    );
    registerMissionBattleSourceProvider(
      () => useGameStore.getState().adminConfig?.baseLife
    );
  });

  it('1) offers appear every 5 world days, never exceed 3 per base, and OFF makes 0 extra RNG rolls', () => {
    const basePilot = createDefaultPilotAccount('MissionsOffOn', 'striker');
    const offCfg = makeCfg({
      missions: false,
      security: false,
      clashes: false,
      garrison: false,
      chiVien: false,
      economy: false,
      buildings: false,
      traits: false,
    });
    const onCfg = makeCfg({ missions: true });

    const initializedOff = initBaseLife(basePilot, offCfg, makeSeededRng(11));
    let offRngCalls = 0;
    const offRes = runLifeUpdate(initializedOff, offCfg, 5, () => {
      offRngCalls += 1;
      return 0.4;
    });
    expect(offRngCalls).toBe(0);
    expect(offRes.pilot.baseStates.aegis_relay.life?.missions).toBeUndefined();

    const noAutoAdmin = { autoMissions: { switchOn: false } } as unknown as import('../../types/game').AdminConfig;

    // Non-multiple of 5 (day 4) emits no offers
    const day4 = runLifeUpdate(initializedOff, onCfg, 4, makeSeededRng(21), undefined, undefined, undefined, undefined, undefined, undefined, undefined, noAutoAdmin);
    expect(day4.pilot.baseStates.aegis_relay.life?.missions).toBeUndefined();

    // Day 5 tops up allied bases with life to <= 3 offers expiring on day 15
    const day5 = runLifeUpdate(day4.pilot, onCfg, 5, makeSeededRng(22), undefined, undefined, undefined, undefined, undefined, undefined, undefined, noAutoAdmin);
    const offersDay5 = day5.pilot.baseStates.aegis_relay.life?.missions ?? [];
    expect(offersDay5.length).toBeGreaterThan(0);
    expect(offersDay5.length).toBeLessThanOrEqual(3);
    for (const m of offersDay5) {
      expect(m.id.startsWith('bm_')).toBe(true);
      expect(m.expiresDay).toBe(15);
      expect(m.rewardCredits).toBe(DEFAULT_REWARD_CREDITS);
      expect(m.rewardWp).toBe(DEFAULT_REWARD_WP);
    }

    // Re-running on same day 5 does not regenerate or exceed 3
    const day5Repeat = runLifeUpdate(day5.pilot, onCfg, 5, makeSeededRng(23), undefined, undefined, undefined, undefined, undefined, undefined, undefined, noAutoAdmin);
    expect(day5Repeat.pilot.baseStates.aegis_relay.life?.missions).toEqual(
      offersDay5
    );

    // Day 15 drops expired (expiresDay <= 15) and generates fresh offers expiring day 25
    const day15 = runLifeUpdate(day5.pilot, onCfg, 15, makeSeededRng(24), undefined, undefined, undefined, undefined, undefined, undefined, undefined, noAutoAdmin);
    const offersDay15 = day15.pilot.baseStates.aegis_relay.life?.missions ?? [];
    expect(offersDay15.length).toBeLessThanOrEqual(3);
    expect(offersDay15.every((m) => m.expiresDay === 25)).toBe(true);
  });

  it('2) patrol win lowers base score and removes mission; loss keeps mission; provider & options respect switch', () => {
    const cfg = makeCfg({ missions: true });
    cfg.security.v2Enabled = false;
    const patrolMission: BaseMission = {
      id: 'bm_patrol_1',
      kind: 'tuan_tra',
      expiresDay: 20,
      size: 3,
      rewardCredits: 300,
      rewardWp: 20,
    };

    useGameStore.getState().adminUpdateConfig({
      baseLife: cfg,
      alwaysWin: false,
    });

    const initialized = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      makeSeededRng(31)
    );
    const aegis = initialized.baseStates.aegis_relay;
    const seededPilot: PilotAccount = {
      ...initialized,
      worldClock: { ...initialized.worldClock, worldDay: 5 },
      baseStates: {
        ...initialized.baseStates,
        aegis_relay: {
          ...aegis,
          faction: 'allied',
          life: {
            ...aegis.life!,
            score: 50,
            missions: [patrolMission],
          },
        },
      },
    };
    useGameStore.setState({ pilot: seededPilot });

    // Switch OFF -> no mission option
    expect(
      getBattleOptions(seededPilot, 'aegis_relay', {
        ...useGameStore.getState().adminConfig,
        baseLife: makeCfg({ missions: false }),
      }).some((o) => o.kind === 'mission')
    ).toBe(false);

    // Switch ON -> option offered + provider active with sizeOverride 3
    const opts = getBattleOptions(
      seededPilot,
      'aegis_relay',
      useGameStore.getState().adminConfig
    );
    const missionOpt = opts.find(
      (o) => o.kind === 'mission' && o.sourceId === 'bm_patrol_1'
    );
    expect(missionOpt).toEqual({
      kind: 'mission',
      allowed: true,
      sourceId: 'bm_patrol_1',
      sizeOverride: 3,
    });
    expect(
      checkBattleSource('mission', seededPilot, 'bm_patrol_1', 'aegis_relay')
    ).toEqual({
      active: true,
      sizeOverride: 3,
      rewardMult: 1,
    });

    // Losing / retreating keeps mission untouched until expiry
    useGameStore.getState().startBattle('aegis_relay', {
      kind: 'mission',
      sourceId: 'bm_patrol_1',
    });
    useGameStore.getState().retreatBattle();
    const afterLoss = useGameStore.getState().pilot;
    expect(afterLoss.baseStates.aegis_relay.life?.missions).toHaveLength(1);
    const scoreBeforeWin = afterLoss.baseStates.aegis_relay.life!.score;
    expect(scoreBeforeWin).toBe(65);

    // Winning removes mission and lowers security score via patrolWin (-15)
    const preWinCredits = afterLoss.credits;
    const preWinWp = afterLoss.warPoints;
    useGameStore.getState().startBattle('aegis_relay', {
      kind: 'mission',
      sourceId: 'bm_patrol_1',
    });
    useGameStore.getState().forceWinBattle();

    const afterWin = useGameStore.getState().pilot;
    expect(afterWin.baseStates.aegis_relay.faction).toBe('allied');
    expect(afterWin.baseStates.aegis_relay.life?.missions).toBeUndefined();
    expect(afterWin.baseStates.aegis_relay.life?.score).toBe(scoreBeforeWin - 15);
    expect(afterWin.credits).toBeGreaterThanOrEqual(preWinCredits + 300);
    expect(afterWin.warPoints).toBeGreaterThanOrEqual(preWinWp + 20);
    expect(
      afterWin.worldNews?.some(
        (n) => n.kind === 'mission' && n.params?.missionKind === 'tuan_tra'
      )
    ).toBe(true);
  });

  it('3) escort win raises target supply & lowers threat; pursuit win drops hostile score -15 & garrison.ready -1', () => {
    const cfg = makeCfg({ missions: true });
    cfg.security.v2Enabled = false;
    let pilot = initBaseLife(
      createDefaultPilotAccount('EscortPursuit', 'striker'),
      cfg,
      makeSeededRng(41)
    );
    const alliedTarget = 'veridian_colony';
    const hostileTarget = 'border_outpost';

    pilot = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 5 },
      baseStates: {
        ...pilot.baseStates,
        [alliedTarget]: {
          ...pilot.baseStates[alliedTarget],
          faction: 'allied',
          life: {
            ...pilot.baseStates[alliedTarget].life!,
            supply: 60,
            score: 40,
          },
        },
        [hostileTarget]: {
          ...pilot.baseStates[hostileTarget],
          faction: 'hostile',
          life: {
            ...pilot.baseStates[hostileTarget].life!,
            score: 75,
            garrison: { ready: 3, damagedUntil: [] },
          },
        },
      },
    };

    const escortMission: BaseMission = {
      id: 'bm_escort_1',
      kind: 'ho_tong',
      targetId: alliedTarget,
      expiresDay: 15,
      size: 4,
      rewardCredits: 300,
      rewardWp: 20,
    };
    const pursuitMission: BaseMission = {
      id: 'bm_pursuit_1',
      kind: 'truy_quet',
      targetId: hostileTarget,
      expiresDay: 15,
      size: 5,
      rewardCredits: 300,
      rewardWp: 20,
    };

    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        aegis_relay: {
          ...pilot.baseStates.aegis_relay,
          life: {
            ...pilot.baseStates.aegis_relay.life!,
            missions: [escortMission, pursuitMission],
          },
        },
      },
    };

    const afterEscort = applyMissionBattleWin(pilot, 'bm_escort_1', cfg, 5);
    expect(afterEscort.baseStates[alliedTarget].life?.supply).toBe(80);
    expect(afterEscort.baseStates[alliedTarget].life?.score).toBe(30);
    expect(afterEscort.baseStates.aegis_relay.life?.missions).toHaveLength(1);

    const afterPursuit = applyMissionBattleWin(
      afterEscort,
      'bm_pursuit_1',
      cfg,
      5
    );
    expect(afterPursuit.baseStates[hostileTarget].life?.score).toBe(60);
    expect(afterPursuit.baseStates[hostileTarget].life?.garrison.ready).toBe(2);
    expect(afterPursuit.baseStates.aegis_relay.life?.missions).toBeUndefined();
  });

  it('4) scouting sets intelUntil on neighbours, spends 500 from fund, grants reward, formats news & guards errors', () => {
    const cfgOn = makeCfg({ missions: true });
    const cfgOff = makeCfg({ missions: false });
    const initialized = initBaseLife(
      useGameStore.getState().pilot,
      cfgOn,
      makeSeededRng(51)
    );
    const scoutMission: BaseMission = {
      id: 'bm_scout_1',
      kind: 'trinh_sat',
      expiresDay: 15,
      rewardCredits: 300,
      rewardWp: 20,
    };

    const setupPilot = (fund: number): PilotAccount => ({
      ...initialized,
      worldClock: { ...initialized.worldClock, worldDay: 5 },
      baseStates: {
        ...initialized.baseStates,
        aegis_relay: {
          ...initialized.baseStates.aegis_relay,
          life: {
            ...initialized.baseStates.aegis_relay.life!,
            fund,
            missions: [scoutMission],
          },
        },
      },
    });

    // switch_off
    useGameStore.getState().adminUpdateConfig({ baseLife: cfgOff });
    useGameStore.setState({ pilot: setupPilot(1000) });
    expect(
      useGameStore.getState().doScoutMission('aegis_relay', 'bm_scout_1')
    ).toEqual({ ok: false, reason: 'switch_off' });

    // money
    useGameStore.getState().adminUpdateConfig({ baseLife: cfgOn });
    useGameStore.setState({ pilot: setupPilot(SCOUT_COST_CREDITS - 1) });
    expect(
      useGameStore.getState().doScoutMission('aegis_relay', 'bm_scout_1')
    ).toEqual({ ok: false, reason: 'money' });

    // no_mission
    expect(
      useGameStore.getState().doScoutMission('aegis_relay', 'bm_missing')
    ).toEqual({ ok: false, reason: 'no_mission' });

    // success
    const richPilot = setupPilot(1200);
    useGameStore.setState({ pilot: richPilot });
    const scoutRes = useGameStore
      .getState()
      .doScoutMission('aegis_relay', 'bm_scout_1');
    expect(scoutRes).toEqual({ ok: true });

    const updated = useGameStore.getState().pilot;
    expect(updated.baseStates.aegis_relay.life?.fund).toBe(700);
    expect(updated.baseStates.aegis_relay.life?.missions).toBeUndefined();
    expect(updated.credits).toBe(richPilot.credits + 300);
    expect(updated.warPoints).toBe(richPilot.warPoints + 20);
    for (const nid of neighbours('aegis_relay')) {
      expect(updated.baseStates[nid].life?.intelUntil).toBe(15);
    }

    const scoutNews = updated.worldNews?.find(
      (n) => n.kind === 'mission' && n.params?.missionKind === 'trinh_sat'
    );
    expect(scoutNews).toBeDefined();
    const formattedVi = formatWorldNewsEntry(scoutNews!, {
      lang: 'vi',
      t: (k, p) => {
        let s: string = VI_TRANSLATIONS[k];
        if (p) {
          for (const [pk, pv] of Object.entries(p)) {
            s = s.replace(`{${pk}}`, String(pv));
          }
        }
        return s;
      },
      bands: cfgOn.security.bands,
    });
    expect(formattedVi).toContain('Trinh sát');
    const formattedEn = formatWorldNewsEntry(scoutNews!, {
      lang: 'en',
      t: (k, p) => {
        let s: string = EN_TRANSLATIONS[k];
        if (p) {
          for (const [pk, pv] of Object.entries(p)) {
            s = s.replace(`{${pk}}`, String(pv));
          }
        }
        return s;
      },
      bands: cfgOn.security.bands,
    });
    expect(formattedEn).toContain('Scouting');
  });
});
