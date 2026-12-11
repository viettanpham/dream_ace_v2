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
  DEFAULT_BASE_CAPTURE_CONFIG,
  getTakeoverStepOpenDay,
  getTakeoverStepPct,
  getTakeoverView,
} from '../baseCapture';
import { resolveClashesForDay } from '../baseClashes';
import { initBaseLife, runLifeUpdate } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { DEFAULT_BASE_SIEGE_CONFIG, getBaseSiege } from '../baseSiege';
import { createInitialBattleState } from '../combat';
import {
  advanceCampaignMonth,
  applyBattleBaseConsequences,
} from '../mapWorld';
import { createFreshCampaignState, migrateSaveData } from '../migration';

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

  it('(c) takeover: regen 10%/day, steps open days 1/4/7 with 20/13,3/6,7 %, unpressed step auto-applies at end of its day, full HP+shield ends takeover next day start with one summary log', () => {
    expect([1, 2, 3].map((k) => getTakeoverStepOpenDay(k, 10, 3))).toEqual([
      1, 4, 7,
    ]);
    const pcts = [1, 2, 3].map((k) =>
      Number(getTakeoverStepPct(k, 20, 3).toFixed(1))
    );
    expect(pcts).toEqual([20, 13.3, 6.7]);

    const fresh = createFreshCampaignState();
    const lifeCfg: BaseLifeConfig = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        life: true,
        clashes: false,
      },
    };
    const initialized = initBaseLife(fresh.pilot, lifeCfg, makeSeededRng(21));
    const targetNode = getMapNodes().find(
      (n) => initialized.baseStates[n.id]?.faction === 'hostile'
    )!;
    const startDay = 10;

    let pilot: PilotAccount = {
      ...initialized,
      worldClock: { ...initialized.worldClock, worldDay: startDay },
      worldNews: [],
    };
    const capRes = applyBaseOwnerChange(
      pilot,
      targetNode.id,
      'allied',
      startDay,
      'assault',
      {
        baseCaptureCfg: DEFAULT_BASE_CAPTURE_CONFIG,
        baseSiegeCfg: DEFAULT_BASE_SIEGE_CONFIG,
        baseLifeCfg: lifeCfg,
        baseTypesCfg: fresh.adminConfig.baseTypes,
        baseBuffsCfg: DEFAULT_BASE_BUFFS_CONFIG,
        nationCfg: fresh.adminConfig.nation,
      }
    );
    pilot = capRes.pilot;

    const maxHp = capRes.newMaxHp;
    const maxShield = capRes.newMaxShield;
    expect(pilot.baseStates[targetNode.id].siegeHp).toBe(Math.round(maxHp * 0.3));
    expect(pilot.baseStates[targetNode.id].siegeShield).toBe(
      Math.round(maxShield * 0.3)
    );

    const viewDay1 = getTakeoverView(
      pilot,
      targetNode.id,
      DEFAULT_BASE_CAPTURE_CONFIG,
      startDay
    );
    expect(viewDay1.active).toBe(true);
    expect(viewDay1.dayIndex).toBe(1);
    expect(viewDay1.canPressNow).toBe(true);
    expect(viewDay1.nextStepDay).toBe(1);
    expect(viewDay1.nextStepPct).toBe(20);

    // Day 2 (startDay + 1): player left step 1 unpressed on day 1 -> auto-applies (+20%) at end of day 1, then +10% regen -> 60%/60%
    const r2 = runLifeUpdate(
      pilot,
      lifeCfg,
      startDay + 1,
      makeSeededRng(22),
      DEFAULT_BASE_SIEGE_CONFIG,
      fresh.adminConfig.worldTime,
      fresh.adminConfig.nation,
      DEFAULT_BASE_BUFFS_CONFIG,
      DEFAULT_BASE_CAPTURE_CONFIG,
      fresh.adminConfig.baseTypes
    );
    pilot = r2.pilot;
    const step1AutoLog = r2.news.find(
      (n) =>
        n.kind === 'takeover' &&
        n.params?.scope === 'base' &&
        n.params?.phase === 'step' &&
        n.params?.step === 1 &&
        n.params?.mode === 'auto'
    );
    expect(step1AutoLog).toBeTruthy();
    expect(pilot.baseStates[targetNode.id].takeover?.stepsUsed).toBe(1);
    expect(pilot.baseStates[targetNode.id].siegeHp).toBe(
      Math.round(maxHp * 0.3) +
        Math.round(maxHp * 0.2) +
        Math.round(maxHp * 0.1)
    );

    // Advance days 3, 4, 5, 6:
    // Day 3 (d=3): +10% -> 70%
    // Day 4 (d=4): +10% -> 80% (step 2 opens on day 4)
    // Day 5 (d=5): unpressed step 2 auto-applies (+13.33% -> 93.3%) + regen (+10% -> clamped to 100%/100%)
    // Day 6 (d=6): first check sees HP & shield both at max -> ends takeover with ONE summary log!
    let summaryLogs = 0;
    for (let offset = 2; offset <= 6; offset++) {
      const r = runLifeUpdate(
        pilot,
        lifeCfg,
        startDay + offset,
        makeSeededRng(22 + offset),
        DEFAULT_BASE_SIEGE_CONFIG,
        fresh.adminConfig.worldTime,
        fresh.adminConfig.nation,
        DEFAULT_BASE_BUFFS_CONFIG,
        DEFAULT_BASE_CAPTURE_CONFIG,
        fresh.adminConfig.baseTypes
      );
      pilot = r.pilot;
      summaryLogs += r.news.filter(
        (n) =>
          n.kind === 'takeover' &&
          n.params?.scope === 'nation' &&
          (n.params?.phase === 'done_early' || n.params?.phase === 'done_timeout')
      ).length;
    }

    expect(pilot.baseStates[targetNode.id].takeover).toBeUndefined();
    expect(pilot.baseStates[targetNode.id].siegeHp).toBe(maxHp);
    expect(pilot.baseStates[targetNode.id].siegeShield).toBe(maxShield);
    expect(summaryLogs).toBe(1);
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
