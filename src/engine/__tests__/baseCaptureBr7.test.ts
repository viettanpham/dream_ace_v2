import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, BaseLifeConfig, PilotAccount } from '../../types/game';
import {
  DEFAULT_BASE_BUFFS_CONFIG,
  getBaseBuffMods,
  getBaseBuffView,
} from '../baseBuffs';
import {
  applyBaseOwnerChange,
  applyTakeoverRepairStep,
  DEFAULT_BASE_CAPTURE_CONFIG,
  getTakeoverChargePct,
  getTakeoverChargesAvailable,
  getTakeoverStepOpenDay,
  getTakeoverView,
  sanitizeBaseCaptureConfig,
  tickTakeoversForDay,
} from '../baseCapture';
import { resolveClashesForDay } from '../baseClashes';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { DEFAULT_BASE_SIEGE_CONFIG, getBaseSiege } from '../baseSiege';
import { createInitialBattleState } from '../combat';
import {
  advanceCampaignMonth,
  applyBattleBaseConsequences,
} from '../mapWorld';
import { createFreshCampaignState, migrateSaveData } from '../migration';
import { translate } from '../../i18n';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK BR-7 — Base owner change (LOST + evacuation + takeover)', () => {
  it('(a) assault capture of an enemy base with L9 building, 10.000 CR, 500 WP, pop 1.000 -> L6, 6.000 CR kept, 0 WP, pop 700, enemyFaction.treasuryCr +2.000, siege 30%/30%', () => {
    const fresh = createFreshCampaignState();
    const lifeCfg: BaseLifeConfig = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, life: true },
    };
    const initialized = initBaseLife(fresh.pilot, lifeCfg, makeSeededRng(7));
    const hostileNode = getMapNodes().find(
      (n) => initialized.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(hostileNode).toBeTruthy();

    const prevBase = initialized.baseStates[hostileNode.id];
    const prevTreasury = initialized.enemyFaction?.treasuryCr ?? 0;
    const captureDay = 25;

    const pilotReady: PilotAccount = {
      ...initialized,
      worldClock: { ...initialized.worldClock, worldDay: captureDay },
      baseStates: {
        ...initialized.baseStates,
        [hostileNode.id]: {
          ...prevBase,
          faction: 'hostile',
          siegeShield: 0,
          siegeHp: 1,
          life: {
            ...prevBase.life!,
            buildings: [{ id: 'trai_linh', level: 9, doneDay: null }],
            fund: 10_000,
            fundWp: 500,
            pop: 1_000,
          },
        },
      },
    };

    const res = applyBattleBaseConsequences(
      pilotReady,
      hostileNode.id,
      true,
      'assault',
      DEFAULT_BASE_SIEGE_CONFIG,
      fresh.adminConfig.nation,
      lifeCfg,
      { attackerTotalMaxHp: 1_000_000, winnersCount: 4, losersCount: 4 },
      DEFAULT_BASE_BUFFS_CONFIG,
      DEFAULT_BASE_CAPTURE_CONFIG,
      fresh.adminConfig.baseTypes
    );

    expect(res.capturedFreshly).toBe(true);
    const afterBase = res.pilot.baseStates[hostileNode.id];
    expect(afterBase.faction).toBe('allied');
    expect(afterBase.life?.buildings.find((b) => b.id === 'trai_linh')?.level).toBe(6);
    expect(afterBase.life?.fund).toBe(6_000);
    expect(afterBase.life?.fundWp).toBe(0);
    expect(afterBase.life?.pop).toBe(700);
    expect(res.pilot.enemyFaction?.treasuryCr).toBe(prevTreasury + 2_000);

    const siege = getBaseSiege(
      afterBase,
      hostileNode.baseType,
      DEFAULT_BASE_SIEGE_CONFIG,
      lifeCfg,
      fresh.adminConfig.baseTypes,
      hostileNode.baseTypeVariant
    );
    expect(afterBase.siegeHp).toBe(Math.round(siege.maxHp * 0.3));
    expect(afterBase.siegeShield).toBe(Math.round(siege.maxShield * 0.3));
    expect(afterBase.takeover).toEqual({
      faction: 'allied',
      startDay: captureDay,
      stepsUsed: 0,
    });

    const capNews = (res.pilot.worldNews ?? []).find(
      (n) => n.kind === 'capture' && n.sectorId === hostileNode.id
    );
    expect(capNews).toBeTruthy();
    expect(capNews?.params?.evacuatedCr).toBe(2_000);
  });

  it('(b) our base lost to a raid -> nationFund +20% of its old CR fund and a ledger line', () => {
    const fresh = createFreshCampaignState();
    const lifeCfg: BaseLifeConfig = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: true,
        clashes: true,
      },
    };
    const initialized = initBaseLife(fresh.pilot, lifeCfg, makeSeededRng(11));
    const nonCapNode = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const hostileNode = getMapNodes().find(
      (n) => n.id !== nonCapNode.id && initialized.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(nonCapNode).toBeTruthy();
    expect(hostileNode).toBeTruthy();

    const day = 40;
    const baseOldFund = 10_000;
    const prevNationFund = 5_000;

    const pilotBeforeRaid: PilotAccount = {
      ...initialized,
      worldClock: { ...initialized.worldClock, worldDay: day },
      nationFund: prevNationFund,
      nationLedger: [],
      baseStates: {
        ...initialized.baseStates,
        [nonCapNode.id]: {
          ...initialized.baseStates[nonCapNode.id],
          faction: 'allied',
          underAttack: true,
          attackFromSectorId: hostileNode.id,
          raidDeadlineDay: day,
          siegeShield: 0,
          siegeHp: 1,
          life: {
            ...initialized.baseStates[nonCapNode.id].life!,
            fund: baseOldFund,
            garrison: {
              ...initialized.baseStates[nonCapNode.id].life!.garrison,
              ready: 0,
            },
          },
        },
      },
    };

    const clashRes = resolveClashesForDay(
      pilotBeforeRaid,
      lifeCfg,
      day,
      makeSeededRng(12),
      DEFAULT_BASE_SIEGE_CONFIG,
      () => 0,
      DEFAULT_BASE_BUFFS_CONFIG,
      DEFAULT_BASE_CAPTURE_CONFIG,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseTypes
    );

    expect(clashRes.pilot.baseStates[nonCapNode.id].faction).toBe('hostile');
    expect(clashRes.pilot.nationFund).toBe(prevNationFund + 2_000);
    const evacLedger = (clashRes.pilot.nationLedger ?? []).find(
      (e) => e.kind === 'evacuation' && e.sectorId === nonCapNode.id
    );
    expect(evacLedger).toBeTruthy();
    expect(evacLedger?.amount).toBe(2_000);
  });

  it('(c1 / BR-7b a) charges arrive on days 1/4/7 and bank (day 5 none used = 2 available; never above 3)', () => {
    expect([1, 2, 3].map((k) => getTakeoverStepOpenDay(k, 10, 3))).toEqual([
      1, 4, 7,
    ]);
    expect(getTakeoverChargePct(DEFAULT_BASE_CAPTURE_CONFIG)).toBe(13.3);
    expect(getTakeoverChargesAvailable(1, 0, 10, 3)).toBe(1);
    expect(getTakeoverChargesAvailable(3, 0, 10, 3)).toBe(1);
    expect(getTakeoverChargesAvailable(4, 0, 10, 3)).toBe(2);
    expect(getTakeoverChargesAvailable(5, 0, 10, 3)).toBe(2);
    expect(getTakeoverChargesAvailable(7, 0, 10, 3)).toBe(3);
    expect(getTakeoverChargesAvailable(10, 0, 10, 3)).toBe(3);
    expect(getTakeoverChargesAvailable(25, 0, 10, 3)).toBe(3);
    expect(getTakeoverChargesAvailable(5, 1, 10, 3)).toBe(1);
    expect(getTakeoverChargesAvailable(1, 1, 10, 3)).toBe(0);

    const fresh = createFreshCampaignState();
    const targetNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const pilotDay5: PilotAccount = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 14 },
      baseStates: {
        ...fresh.pilot.baseStates,
        [targetNode.id]: {
          ...fresh.pilot.baseStates[targetNode.id],
          faction: 'allied',
          siegeHp: 300,
          siegeShield: 300,
          takeover: { faction: 'allied', startDay: 10, stepsUsed: 0 },
        },
      },
    };
    const view = getTakeoverView(
      pilotDay5,
      targetNode.id,
      DEFAULT_BASE_CAPTURE_CONFIG,
      14
    );
    expect(view.active).toBe(true);
    expect(view.dayIndex).toBe(5);
    expect(view.chargesAvailable).toBe(2);
    expect(view.chargesMax).toBe(3);
    expect(view.chargePct).toBe(13.3);
    expect(view.nextChargeDay).toBe(7);
    expect(view.autoUsePct).toBe(70);
    expect(view.canPressNow).toBe(true);
  });

  it('(c2 / BR-7b b) press: consumes 1 (+13.3% HP & shield of max); 0 charges -> no_charge; both full -> already_full not consumed; enemy base player press -> not_allied', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const hostileNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    const startDay = 10;

    const alliedSiege = getBaseSiege(
      fresh.pilot.baseStates[alliedNode.id],
      alliedNode.baseType,
      DEFAULT_BASE_SIEGE_CONFIG,
      DEFAULT_BASE_LIFE_CONFIG,
      fresh.adminConfig.baseTypes,
      alliedNode.baseTypeVariant
    );
    const startHp = Math.round(alliedSiege.maxHp * 0.3);
    const startShield = Math.round(alliedSiege.maxShield * 0.3);

    const pilot: PilotAccount = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock, worldDay: startDay },
      worldNews: [],
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          faction: 'allied',
          siegeHp: startHp,
          siegeShield: startShield,
          siegeMaxSnapshot: { hp: alliedSiege.maxHp, shield: alliedSiege.maxShield },
          takeover: { faction: 'allied', startDay, stepsUsed: 0 },
        },
        [hostileNode.id]: {
          ...fresh.pilot.baseStates[hostileNode.id],
          faction: 'hostile',
          siegeHp: 300,
          siegeShield: 300,
          takeover: { faction: 'hostile', startDay, stepsUsed: 0 },
        },
      },
    };

    const opts = {
      baseCaptureCfg: DEFAULT_BASE_CAPTURE_CONFIG,
      baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
      baseLifeCfg: DEFAULT_BASE_LIFE_CONFIG,
      baseTypesCfg: fresh.adminConfig.baseTypes,
    };

    // Enemy base player press -> 'not_allied'
    const enemyRes = applyTakeoverRepairStep(
      pilot,
      hostileNode.id,
      startDay,
      'player',
      opts
    );
    expect(enemyRes.ok).toBe(false);
    expect(enemyRes.reason).toBe('not_allied');

    // Allied base press on day 1 -> consumes 1, +13.3% max HP & max shield
    const okRes = applyTakeoverRepairStep(
      pilot,
      alliedNode.id,
      startDay,
      'player',
      opts
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.step).toBe(1);
    expect(okRes.stepPct).toBe(13.3);
    expect(okRes.pilot!.baseStates[alliedNode.id].takeover?.stepsUsed).toBe(1);
    expect(okRes.pilot!.baseStates[alliedNode.id].siegeHp).toBe(
      startHp + Math.round((alliedSiege.maxHp * 13.3) / 100)
    );
    expect(okRes.pilot!.baseStates[alliedNode.id].siegeShield).toBe(
      startShield + Math.round((alliedSiege.maxShield * 13.3) / 100)
    );

    // 0 charges left on day 1 -> 'no_charge'
    const noChargeRes = applyTakeoverRepairStep(
      okRes.pilot!,
      alliedNode.id,
      startDay,
      'player',
      opts
    );
    expect(noChargeRes.ok).toBe(false);
    expect(noChargeRes.reason).toBe('no_charge');

    // Both HP & shield full on day 4 (charge 2 available) -> 'already_full', NOT consumed, nothing logged
    const fullPilot: PilotAccount = {
      ...okRes.pilot!,
      worldNews: [],
      baseStates: {
        ...okRes.pilot!.baseStates,
        [alliedNode.id]: {
          ...okRes.pilot!.baseStates[alliedNode.id],
          siegeHp: alliedSiege.maxHp,
          siegeShield: alliedSiege.maxShield,
        },
      },
    };
    const fullView = getTakeoverView(
      fullPilot,
      alliedNode.id,
      DEFAULT_BASE_CAPTURE_CONFIG,
      startDay + 3,
      DEFAULT_BASE_SIEGE_CONFIG,
      DEFAULT_BASE_LIFE_CONFIG,
      fresh.adminConfig.baseTypes
    );
    expect(fullView.chargesAvailable).toBe(1);
    expect(fullView.canPressNow).toBe(false);

    const fullRes = applyTakeoverRepairStep(
      fullPilot,
      alliedNode.id,
      startDay + 3,
      'player',
      opts
    );
    expect(fullRes.ok).toBe(false);
    expect(fullRes.reason).toBe('already_full');
    expect(fullPilot.baseStates[alliedNode.id].takeover?.stepsUsed).toBe(1);
    expect(fullPilot.worldNews).toHaveLength(0);
  });

  it('(c3 / BR-7b c) auto-use: base at 40% avg with 1 charge uses it at daily tick (both allied & enemy), base at 80% keeps it; autoUsePct 0 disables', () => {
    const fresh = createFreshCampaignState();
    const alliedNodes = getMapNodes().filter(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    );
    const hostileNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    const lowAllied = alliedNodes[0];
    const highAllied = alliedNodes[1] ?? getMapNodes().find(
      (n) => n.id !== lowAllied.id && n.id !== hostileNode.id
    )!;
    const startDay = 20;

    const getMax = (node: typeof lowAllied) =>
      getBaseSiege(
        fresh.pilot.baseStates[node.id],
        node.baseType,
        DEFAULT_BASE_SIEGE_CONFIG,
        DEFAULT_BASE_LIFE_CONFIG,
        fresh.adminConfig.baseTypes,
        node.baseTypeVariant
      );
    const lowMax = getMax(lowAllied);
    const highMax = getMax(highAllied);
    const enemyMax = getMax(hostileNode);

    // Start at 30% -> after +10% passive regen = 40% avg (< 70%) -> uses 1 charge automatically.
    // High base starts at 70% -> after +10% passive regen = 80% avg (>= 70%) -> keeps its charge.
    const basePilot: PilotAccount = {
      ...fresh.pilot,
      worldNews: [],
      baseStates: {
        ...fresh.pilot.baseStates,
        [lowAllied.id]: {
          ...fresh.pilot.baseStates[lowAllied.id],
          faction: 'allied',
          siegeHp: Math.round(lowMax.maxHp * 0.3),
          siegeShield: Math.round(lowMax.maxShield * 0.3),
          siegeMaxSnapshot: { hp: lowMax.maxHp, shield: lowMax.maxShield },
          takeover: { faction: 'allied', startDay, stepsUsed: 0 },
        },
        [hostileNode.id]: {
          ...fresh.pilot.baseStates[hostileNode.id],
          faction: 'hostile',
          siegeHp: Math.round(enemyMax.maxHp * 0.3),
          siegeShield: Math.round(enemyMax.maxShield * 0.3),
          siegeMaxSnapshot: { hp: enemyMax.maxHp, shield: enemyMax.maxShield },
          takeover: { faction: 'hostile', startDay, stepsUsed: 0 },
        },
        [highAllied.id]: {
          ...fresh.pilot.baseStates[highAllied.id],
          faction: 'allied',
          siegeHp: Math.round(highMax.maxHp * 0.7),
          siegeShield: Math.round(highMax.maxShield * 0.7),
          siegeMaxSnapshot: { hp: highMax.maxHp, shield: highMax.maxShield },
          takeover: { faction: 'allied', startDay, stepsUsed: 0 },
        },
      },
    };

    const tickDefault = tickTakeoversForDay(basePilot, startDay, {
      baseCaptureCfg: DEFAULT_BASE_CAPTURE_CONFIG,
      baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
      baseLifeCfg: DEFAULT_BASE_LIFE_CONFIG,
      baseTypesCfg: fresh.adminConfig.baseTypes,
    });
    expect(tickDefault.pilot.baseStates[lowAllied.id].takeover?.stepsUsed).toBe(1);
    expect(tickDefault.pilot.baseStates[hostileNode.id].takeover?.stepsUsed).toBe(1);
    expect(tickDefault.pilot.baseStates[highAllied.id].takeover?.stepsUsed).toBe(0);
    expect(
      tickDefault.news.filter(
        (n) =>
          n.kind === 'takeover' &&
          n.params?.phase === 'step' &&
          n.params?.mode === 'auto'
      )
    ).toHaveLength(2);

    // autoUsePct: 0 disables auto-use for both allied and hostile bases
    const tickDisabled = tickTakeoversForDay(basePilot, startDay, {
      baseCaptureCfg: {
        ...DEFAULT_BASE_CAPTURE_CONFIG,
        takeover: { ...DEFAULT_BASE_CAPTURE_CONFIG.takeover, autoUsePct: 0 },
      },
      baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
      baseLifeCfg: DEFAULT_BASE_LIFE_CONFIG,
      baseTypesCfg: fresh.adminConfig.baseTypes,
    });
    expect(tickDisabled.pilot.baseStates[lowAllied.id].takeover?.stepsUsed).toBe(0);
    expect(tickDisabled.pilot.baseStates[hostileNode.id].takeover?.stepsUsed).toBe(0);
    expect(tickDisabled.pilot.baseStates[highAllied.id].takeover?.stepsUsed).toBe(0);
  });

  it('(c4 / BR-7b d) end of takeover: unused charges vanish, summary has unusedCharges + text; chargePct 20 changes repair amount', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const startDay = 10;
    const siege = getBaseSiege(
      fresh.pilot.baseStates[alliedNode.id],
      alliedNode.baseType,
      DEFAULT_BASE_SIEGE_CONFIG,
      DEFAULT_BASE_LIFE_CONFIG,
      fresh.adminConfig.baseTypes,
      alliedNode.baseTypeVariant
    );

    const cfg20 = {
      ...DEFAULT_BASE_CAPTURE_CONFIG,
      takeover: {
        ...DEFAULT_BASE_CAPTURE_CONFIG.takeover,
        chargePct: 20,
        autoUsePct: 0,
      },
    };

    // Press with chargePct: 20 -> +20% of max HP and max shield
    const startHp = Math.round(siege.maxHp * 0.3);
    const startShield = Math.round(siege.maxShield * 0.3);
    const pilotPress: PilotAccount = {
      ...fresh.pilot,
      worldNews: [],
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          faction: 'allied',
          siegeHp: startHp,
          siegeShield: startShield,
          siegeMaxSnapshot: { hp: siege.maxHp, shield: siege.maxShield },
          takeover: { faction: 'allied', startDay, stepsUsed: 0 },
        },
      },
    };
    const press20 = applyTakeoverRepairStep(
      pilotPress,
      alliedNode.id,
      startDay,
      'player',
      {
        baseCaptureCfg: cfg20,
        baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
        baseLifeCfg: DEFAULT_BASE_LIFE_CONFIG,
        baseTypesCfg: fresh.adminConfig.baseTypes,
      }
    );
    expect(press20.ok).toBe(true);
    expect(press20.stepPct).toBe(20);
    expect(press20.pilot!.baseStates[alliedNode.id].siegeHp).toBe(
      startHp + Math.round(siege.maxHp * 0.2)
    );
    expect(press20.pilot!.baseStates[alliedNode.id].siegeShield).toBe(
      startShield + Math.round(siege.maxShield * 0.2)
    );

    // Timeout on day 11 (startDay + 10) with stepsUsed = 1 -> 2 unused charges vanish, summary reports unusedCharges = 2
    const endRes = tickTakeoversForDay(press20.pilot!, startDay + 10, {
      baseCaptureCfg: cfg20,
      baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
      baseLifeCfg: DEFAULT_BASE_LIFE_CONFIG,
      baseTypesCfg: fresh.adminConfig.baseTypes,
    });
    expect(endRes.pilot.baseStates[alliedNode.id].takeover).toBeUndefined();
    const summary = endRes.news.find(
      (n) =>
        n.kind === 'takeover' &&
        n.params?.scope === 'nation' &&
        n.params?.phase === 'done_timeout'
    );
    expect(summary).toBeTruthy();
    expect(summary?.params?.unusedCharges).toBe(2);

    const formatted = formatWorldNewsParts(summary!, {
      lang: 'vi',
      t: (key, params) => translate('vi', key, params),
      bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
    });
    expect(formatted.bodyText).toContain(' (còn 2 lượt chưa dùng)');

    const viewAfter = getTakeoverView(
      endRes.pilot,
      alliedNode.id,
      cfg20,
      startDay + 10
    );
    expect(viewAfter.active).toBe(false);
    expect(viewAfter.chargesAvailable).toBe(0);
  });

  it('(c5 / BR-7b e) old saved takeover {stepsUsed: 1} and old config with firstStepPct load and sanitize cleanly', () => {
    const sanitizedCfg = sanitizeBaseCaptureConfig({
      takeover: {
        firstStepPct: 20,
        steps: 3,
        days: 10,
      } as unknown as typeof DEFAULT_BASE_CAPTURE_CONFIG.takeover,
    });
    expect(sanitizedCfg.takeover.chargePct).toBe(13.3);
    expect(sanitizedCfg.takeover.autoUsePct).toBe(70);
    expect('firstStepPct' in sanitizedCfg.takeover).toBe(false);

    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const legacySave = JSON.parse(JSON.stringify(fresh));
    legacySave.adminConfig.baseCapture = {
      switchOn: true,
      takeover: {
        switchOn: true,
        days: 10,
        steps: 3,
        firstStepPct: 20,
      },
    };
    legacySave.pilot.baseStates[alliedNode.id].takeover = {
      faction: 'allied',
      startDay: 12,
      stepsUsed: 1,
    };

    const loaded = migrateSaveData(legacySave, 16);
    expect(loaded.adminConfig.baseCapture?.takeover.chargePct).toBe(13.3);
    expect(loaded.adminConfig.baseCapture?.takeover.autoUsePct).toBe(70);
    expect(loaded.pilot.baseStates[alliedNode.id].takeover).toEqual({
      faction: 'allied',
      startDay: 12,
      stepsUsed: 1,
    });
  });

  it('(d) fading DEF/EVA for the holder on day 1 (+13.5% / +8.1%) and day 10 (0) and nothing for the attacker', () => {
    const fresh = createFreshCampaignState();
    const alliedNode = getMapNodes().find(
      (n) => fresh.pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    const startDay = 50;

    const adminCfg: AdminConfig = {
      ...fresh.adminConfig,
      events: [],
      baseBuffs: DEFAULT_BASE_BUFFS_CONFIG,
      baseCapture: DEFAULT_BASE_CAPTURE_CONFIG,
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        switches: {
          ...DEFAULT_BASE_LIFE_CONFIG.switches,
          life: false,
          garrison: false,
          chiVien: false,
        },
      },
    };

    const pilotNoTakeover: PilotAccount = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock, worldDay: startDay },
      baseStates: {
        ...fresh.pilot.baseStates,
        [alliedNode.id]: {
          ...fresh.pilot.baseStates[alliedNode.id],
          faction: 'allied',
          buffs: undefined,
          takeover: undefined,
        },
      },
    };

    const pilotDay1: PilotAccount = {
      ...pilotNoTakeover,
      baseStates: {
        ...pilotNoTakeover.baseStates,
        [alliedNode.id]: {
          ...pilotNoTakeover.baseStates[alliedNode.id],
          takeover: { faction: 'allied', startDay, stepsUsed: 0 },
        },
      },
    };

    const modsDay1 = getBaseBuffMods(
      pilotDay1,
      alliedNode.id,
      'defend',
      DEFAULT_BASE_BUFFS_CONFIG,
      false,
      DEFAULT_BASE_CAPTURE_CONFIG
    );
    expect(modsDay1?.holderSide).toBe('ally');
    expect(modsDay1?.defPct).toBeCloseTo(13.5, 2);
    expect(modsDay1?.evaPct).toBeCloseTo(8.1, 2);

    const viewRows = getBaseBuffView(
      pilotDay1,
      alliedNode.id,
      'vi',
      DEFAULT_BASE_BUFFS_CONFIG,
      DEFAULT_BASE_CAPTURE_CONFIG
    );
    const takeoverRow = viewRows.find((r) => r.id === 'takeover');
    expect(takeoverRow).toEqual({
      id: 'takeover',
      name: 'Tiếp quản - Phòng thủ',
      icon: 'shield_lock',
      rank: 0,
      effectText: 'DEF +13,5% · EVA +8,1%',
      reasonText: 'Đang tiếp quản (còn 10 ngày)',
    });

    // Verify in actual battle state: holder (ally) gets higher DEF/EVA, attacker (enemy) gets nothing
    const bBase = createInitialBattleState(
      pilotNoTakeover,
      alliedNode.id,
      makeSeededRng(99),
      2,
      adminCfg,
      'defend'
    );
    const bDay1 = createInitialBattleState(
      pilotDay1,
      alliedNode.id,
      makeSeededRng(99),
      2,
      adminCfg,
      'defend'
    );
    const allyBase = bBase.units.find((u) => u.side === 'ally' && u.isPlayer)!;
    const allyDay1 = bDay1.units.find((u) => u.side === 'ally' && u.isPlayer)!;
    const enemyBase = bBase.units.find((u) => u.side === 'enemy')!;
    const enemyDay1 = bDay1.units.find((u) => u.side === 'enemy')!;
    expect(allyDay1.derived.defenseRating).toBeGreaterThan(
      allyBase.derived.defenseRating
    );
    expect(allyDay1.derived.dodgeChance).toBeCloseTo(
      allyBase.derived.dodgeChance + 8.1,
      2
    );
    expect(enemyDay1.derived.defenseRating).toBe(
      enemyBase.derived.defenseRating
    );
    expect(enemyDay1.derived.dodgeChance).toBe(enemyBase.derived.dodgeChance);

    // Day 10 of 10 (startDay + 9): (10 - 10)/10 = 0 -> no bonus
    const pilotDay10: PilotAccount = {
      ...pilotDay1,
      worldClock: { ...pilotDay1.worldClock, worldDay: startDay + 9 },
    };
    const modsDay10 = getBaseBuffMods(
      pilotDay10,
      alliedNode.id,
      'defend',
      DEFAULT_BASE_BUFFS_CONFIG,
      false,
      DEFAULT_BASE_CAPTURE_CONFIG
    );
    expect(modsDay10).toBeNull();
    const viewDay10 = getTakeoverView(
      pilotDay10,
      alliedNode.id,
      DEFAULT_BASE_CAPTURE_CONFIG
    );
    expect(viewDay10.active).toBe(true);
    expect(viewDay10.defPct).toBe(0);
    expect(viewDay10.evaPct).toBe(0);
  });

  it('(e) allied capital still never flips; an old save loads with no takeover state', () => {
    const fresh = createFreshCampaignState();
    const capitalNode = getMapNodes().find((n) => n.baseType === 'capital')!;
    expect(capitalNode).toBeTruthy();

    const pilotWithAlliedCapital: PilotAccount = {
      ...fresh.pilot,
      baseStates: {
        ...fresh.pilot.baseStates,
        [capitalNode.id]: {
          ...fresh.pilot.baseStates[capitalNode.id],
          faction: 'allied',
          takeover: undefined,
        },
      },
    };

    // Direct owner change attempt on allied capital -> blocked
    const directRes = applyBaseOwnerChange(
      pilotWithAlliedCapital,
      capitalNode.id,
      'hostile',
      10,
      'raid_strike',
      { baseCaptureCfg: DEFAULT_BASE_CAPTURE_CONFIG }
    );
    expect(directRes.changed).toBe(false);
    expect(directRes.pilot.baseStates[capitalNode.id].faction).toBe('allied');
    expect(directRes.pilot.baseStates[capitalNode.id].takeover).toBeUndefined();

    // Monthly raid strike hitting allied capital at 1 HP -> never flips
    const pilotCapRaided: PilotAccount = {
      ...pilotWithAlliedCapital,
      baseStates: {
        ...pilotWithAlliedCapital.baseStates,
        [capitalNode.id]: {
          ...pilotWithAlliedCapital.baseStates[capitalNode.id],
          faction: 'allied',
          underAttack: true,
          attackCountdownMonths: 1,
          siegeShield: 0,
          siegeHp: 1,
        },
      },
    };
    const monthRes = advanceCampaignMonth(
      pilotCapRaided,
      10,
      DEFAULT_BASE_SIEGE_CONFIG,
      fresh.adminConfig.monthlyEconomy,
      makeSeededRng(33),
      { ...DEFAULT_BASE_LIFE_CONFIG, switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, clashes: false } },
      fresh.adminConfig.nation,
      fresh.adminConfig.worldTime,
      DEFAULT_BASE_BUFFS_CONFIG,
      DEFAULT_BASE_CAPTURE_CONFIG,
      fresh.adminConfig.baseTypes
    );
    expect(monthRes.pilot.baseStates[capitalNode.id].faction).toBe('allied');
    expect(monthRes.flippedSectorIds).not.toContain(capitalNode.id);

    // Old v16 save without adminConfig.baseCapture or any takeover fields loads cleanly
    const legacySave = JSON.parse(JSON.stringify(fresh));
    delete legacySave.adminConfig.baseCapture;
    for (const bs of Object.values(
      legacySave.pilot.baseStates as Record<string, Record<string, unknown>>
    )) {
      delete bs.takeover;
    }
    const loaded = migrateSaveData(legacySave, 16);
    expect(loaded.adminConfig.baseCapture).toEqual(DEFAULT_BASE_CAPTURE_CONFIG);
    for (const bs of Object.values(loaded.pilot.baseStates)) {
      expect(bs.takeover).toBeUndefined();
    }
  });
});
