import { afterEach, describe, expect, it } from 'vitest';
import {
  SYS_EVENT_INTEL_FESTIVAL_ID,
  SYS_EVENT_SCOUT_CONTEST_ID,
} from '../../data/events';
import {
  createInitialBaseStates,
  getMapNodeById,
  getMapNodes,
  setActiveMapPack,
} from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  getEnemyIntelLevel,
  getEnemyLeaderIntel,
  initEnemyFactionState,
} from '../enemyFaction';
import { isVisible, visibleNodeIds } from '../frontline';
import {
  advanceIntelMerchantToDay,
  applyBuyIntelItem,
  applySummonIntelMerchant,
  computeIntelMerchantAppearChance,
  computeIntelMerchantWeights,
  getSummonStatus,
  isIntelMerchantPresent,
} from '../intelMerchant';
import { generateMapPack } from '../mapGenerator';
import { createFreshCampaignState } from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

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

function makeMerchantFixture(seed = 7): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const pack = generateMapPack({ nodeCount: 20, seed: `FOE3A_${seed}` });
  setActiveMapPack(pack);
  const fresh = createFreshCampaignState(
    'MerchantTester',
    'striker',
    mulberry32(seed)
  );
  const baseStates = createInitialBaseStates();
  const withLife = initBaseLife(
    {
      ...fresh.pilot,
      baseStates,
      credits: 2_000_000,
      warPoints: 50_000,
      nationFund: 2_000_000,
      nationWp: 50_000,
      worldClock: {
        ...fresh.pilot.worldClock,
        worldDay: 0,
      },
    },
    DEFAULT_BASE_LIFE_CONFIG
  );
  const enemyFaction = initEnemyFactionState({
    seed: `FOE3A_${seed}`,
    baseStates: withLife.baseStates,
    nationCfg: DEFAULT_NATION_CONFIG,
    month: 1,
  });
  return {
    pilot: {
      ...withLife,
      enemyFaction,
    },
    adminConfig: {
      ...fresh.adminConfig,
      mapPack: pack,
    },
  };
}

afterEach(() => {
  setActiveMapPack(null);
});

describe('FOE-3a — Intel merchant engine v2', () => {
  it('1) switch off -> pilot unchanged', () => {
    const { pilot, adminConfig } = makeMerchantFixture(1);
    const nationOff = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationOff.switches.intelMerchant = false;
    const offCfg: AdminConfig = { ...adminConfig, nation: nationOff };

    const tickRes = advanceIntelMerchantToDay(
      pilot,
      15,
      offCfg,
      () => 0,
      false
    );
    expect(tickRes.changed).toBe(false);
    expect(tickRes.pilot).toBe(pilot);
    expect(tickRes.pilot.intelMerchant).toBeUndefined();

    const summonRes = applySummonIntelMerchant(pilot, 15, offCfg, () => 0.2);
    expect(summonRes.ok).toBe(false);
    expect(summonRes.reason).toBe('switch_off');
  });

  it('2) seeded spawn: items in range, never capital, <= 3 hops, held bases raise chance/shift weights, events raise upgrades & add items', () => {
    const { pilot, adminConfig } = makeMerchantFixture(2);

    const lowChance = computeIntelMerchantAppearChance(
      DEFAULT_NATION_CONFIG.intelMerchant!,
      1
    );
    const highChance = computeIntelMerchantAppearChance(
      DEFAULT_NATION_CONFIG.intelMerchant!,
      5
    );
    expect(highChance).toBeGreaterThan(lowChance);

    const lowWeights = computeIntelMerchantWeights(
      DEFAULT_NATION_CONFIG.intelMerchant!,
      1
    );
    const highWeights = computeIntelMerchantWeights(
      DEFAULT_NATION_CONFIG.intelMerchant!,
      6
    );
    expect(highWeights.l2).toBeLessThan(lowWeights.l2);
    expect(highWeights.l3).toBeGreaterThan(lowWeights.l3);
    expect(highWeights.leader).toBeGreaterThan(lowWeights.leader);

    const rng = mulberry32(42);
    let p = pilot;
    let arrivedState = p.intelMerchant;
    for (let d = 1; d <= 60; d += 1) {
      const res = advanceIntelMerchantToDay(p, d, adminConfig, rng, false);
      p = res.pilot;
      if (isIntelMerchantPresent(p.intelMerchant)) {
        arrivedState = p.intelMerchant;
        break;
      }
    }
    expect(arrivedState).toBeDefined();
    expect(isIntelMerchantPresent(arrivedState)).toBe(true);
    expect(arrivedState!.items.length).toBeGreaterThanOrEqual(1);
    expect(arrivedState!.items.length).toBeLessThanOrEqual(8);

    const seenSectors = new Set<string>();
    for (const item of arrivedState!.items) {
      if (item.kind === 'leader') continue;
      expect(item.sectorId).toBeTruthy();
      expect(seenSectors.has(item.sectorId!)).toBe(false);
      seenSectors.add(item.sectorId!);
      const node = getMapNodeById(item.sectorId!);
      expect(node?.baseType).not.toBe('capital');
      expect(item.hops).toBeGreaterThanOrEqual(1);
      expect(item.hops).toBeLessThanOrEqual(3);
    }

    // Active sys_scout_contest at worldDay 225 adds +1..2 extra items.
    const fixedNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    fixedNation.intelMerchant!.itemsMin = 1;
    fixedNation.intelMerchant!.itemsMax = 1;
    fixedNation.intelMerchant!.peakChancePct = 0;
    fixedNation.intelMerchant!.appearChancePctPerDay = 100;
    fixedNation.intelMerchant!.summon.minItems = 1;

    const contestRes = advanceIntelMerchantToDay(
      {
        ...pilot,
        worldClock: { ...pilot.worldClock, worldDay: 224 },
      },
      225,
      { ...adminConfig, nation: fixedNation },
      mulberry32(99),
      false,
      { fallbackStartDay: 224 }
    );
    expect(contestRes.spawned).toBe(true);
    expect(contestRes.pilot.intelMerchant!.items.length).toBeGreaterThanOrEqual(2);
    expect(contestRes.pilot.intelMerchant!.items.length).toBeLessThanOrEqual(3);

    // Active sys_intel_festival at worldDay 45 raises higher-tier upgrade frequency.
    const festivalDisabledEvents = (adminConfig.events ?? []).map((ev) =>
      ev.id === SYS_EVENT_INTEL_FESTIVAL_ID ? { ...ev, enabled: false } : ev
    );
    const festivalNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    festivalNation.intelMerchant!.itemsMin = 4;
    festivalNation.intelMerchant!.itemsMax = 4;
    festivalNation.intelMerchant!.peakChancePct = 0;
    festivalNation.intelMerchant!.appearChancePctPerDay = 100;

    let highTierOff = 0;
    let highTierOn = 0;
    for (let s = 1; s <= 40; s += 1) {
      const offRes = advanceIntelMerchantToDay(
        { ...pilot, worldClock: { ...pilot.worldClock, worldDay: 44 } },
        45,
        { ...adminConfig, nation: festivalNation, events: festivalDisabledEvents },
        mulberry32(s),
        false,
        { fallbackStartDay: 44 }
      );
      highTierOff += (offRes.pilot.intelMerchant?.items ?? []).filter(
        (i) => i.kind === 'l3' || i.kind === 'leader'
      ).length;

      const onRes = advanceIntelMerchantToDay(
        { ...pilot, worldClock: { ...pilot.worldClock, worldDay: 44 } },
        45,
        { ...adminConfig, nation: festivalNation },
        mulberry32(s),
        false,
        { fallbackStartDay: 44 }
      );
      highTierOn += (onRes.pilot.intelMerchant?.items ?? []).filter(
        (i) => i.kind === 'l3' || i.kind === 'leader'
      ).length;
    }
    expect(highTierOn).toBeGreaterThan(highTierOff);
  });

  it('3) buy needs both CR and WP, sets intelUntil -> level 3 on a deep base, leader sets leaderIntelUntil', () => {
    const { pilot, adminConfig } = makeMerchantFixture(3);
    const day = 10;
    const deepHostile = getMapNodes().find(
      (n) =>
        n.baseType !== 'capital' &&
        pilot.baseStates[n.id]?.faction === 'hostile' &&
        !isVisible(pilot, n.id)
    );
    expect(deepHostile).toBeDefined();
    const deepId = deepHostile!.id;

    const stagedPilot: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: day },
      intelMerchant: {
        lastRollDay: day,
        arrivedDay: day,
        leaveDay: day + 30,
        items: [
          {
            id: 'item_deep_l3',
            kind: 'l3',
            sectorId: deepId,
            hops: 2,
            priceCr: 200_000,
            priceWp: 2_000,
          },
          {
            id: 'item_leader',
            kind: 'leader',
            priceCr: 300_000,
            priceWp: 3_000,
          },
        ],
      },
    };

    const noCrRes = applyBuyIntelItem(
      { ...stagedPilot, credits: 100_000 },
      'item_deep_l3',
      'commander',
      adminConfig
    );
    expect(noCrRes.ok).toBe(false);
    expect(noCrRes.reason).toBe('no_cr');

    const noWpRes = applyBuyIntelItem(
      { ...stagedPilot, warPoints: 100 },
      'item_deep_l3',
      'commander',
      adminConfig
    );
    expect(noWpRes.ok).toBe(false);
    expect(noWpRes.reason).toBe('no_wp');

    const buyDeep = applyBuyIntelItem(
      stagedPilot,
      'item_deep_l3',
      'commander',
      adminConfig
    );
    expect(buyDeep.ok).toBe(true);
    const pAfterDeep = buyDeep.pilot!;
    expect(pAfterDeep.baseStates[deepId]?.life?.intelUntil).toBe(day + 10);
    expect(isVisible(pAfterDeep, deepId)).toBe(true);
    expect(visibleNodeIds(pAfterDeep)).toContain(deepId);
    expect(getEnemyIntelLevel(pAfterDeep, deepId)).toBe(3);

    // After expiry, deep base stays on map as level 1 (unlockedSectorIds preserved).
    const pAfterExpiry: PilotAccount = {
      ...pAfterDeep,
      worldClock: { ...pAfterDeep.worldClock, worldDay: day + 15 },
    };
    expect(isVisible(pAfterExpiry, deepId)).toBe(true);
    expect(getEnemyIntelLevel(pAfterExpiry, deepId)).toBe(1);

    // Nation buys leader intel -> deducts nationFund + nationWp & writes both 'merchant' ledger rows.
    const buyLeader = applyBuyIntelItem(
      pAfterDeep,
      'item_leader',
      'nation',
      adminConfig
    );
    expect(buyLeader.ok).toBe(true);
    const pAfterLeader = buyLeader.pilot!;
    expect(pAfterLeader.enemyFaction?.leaderIntelUntil).toBe(day + 30);
    expect(getEnemyLeaderIntel(pAfterLeader)).toBe(3);
    const pLeaderOnlyAtDay25: PilotAccount = {
      ...pAfterLeader,
      worldClock: { ...pAfterLeader.worldClock, worldDay: day + 15 },
    };
    expect(getEnemyIntelLevel(pLeaderOnlyAtDay25, deepId)).toBe(1);
    expect(getEnemyLeaderIntel(pLeaderOnlyAtDay25)).toBe(3);
    expect(pAfterLeader.nationFund).toBe(2_000_000 - 300_000);
    expect(pAfterLeader.nationWp).toBe(50_000 - 3_000);
    const merchantLedger = (pAfterLeader.nationLedger ?? []).filter(
      (e) => e.kind === 'merchant'
    );
    expect(merchantLedger).toHaveLength(2);
    expect(merchantLedger.some((e) => !e.currency && e.amount === -300_000)).toBe(
      true
    );
    expect(
      merchantLedger.some((e) => e.currency === 'wp' && e.amount === -3_000)
    ).toBe(true);
  });

  it('4) merchant stays while battleActive, keeps >= 5 days after battle, leaves early when all sold and pauses 30 days', () => {
    const { pilot, adminConfig } = makeMerchantFixture(4);
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.intelMerchant!.appearChancePctPerDay = 0; // avoid random respawn during stay test
    const cfg: AdminConfig = { ...adminConfig, nation: nationCfg };

    const hostileId = getMapNodes().find(
      (n) =>
        n.baseType !== 'capital' &&
        pilot.baseStates[n.id]?.faction === 'hostile'
    )!.id;

    let p: PilotAccount = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 10 },
      intelMerchant: {
        lastRollDay: 10,
        arrivedDay: 1,
        leaveDay: 12,
        items: [
          {
            id: 'stay_item_1',
            kind: 'l3',
            sectorId: hostileId,
            hops: 1,
            priceCr: 100_000,
            priceWp: 1_000,
          },
          {
            id: 'stay_item_2',
            kind: 'leader',
            priceCr: 100_000,
            priceWp: 1_000,
          },
        ],
      },
    };

    // Battle keeps merchant past leaveDay (day 15 > leaveDay 12).
    const inBattleRes = advanceIntelMerchantToDay(p, 15, cfg, () => 0.99, true);
    p = { ...inBattleRes.pilot, worldClock: { ...p.worldClock, worldDay: 15 } };
    expect(isIntelMerchantPresent(p.intelMerchant)).toBe(true);
    expect(inBattleRes.left).toBe(false);

    // Battle ends at day 15 -> leaveDay extends to >= 15 + 5 = 20.
    const postBattleRes = advanceIntelMerchantToDay(
      p,
      15,
      cfg,
      () => 0.99,
      false,
      { battleEnded: true }
    );
    p = postBattleRes.pilot;
    expect(isIntelMerchantPresent(p.intelMerchant)).toBe(true);
    expect(p.intelMerchant!.leaveDay).toBeGreaterThanOrEqual(20);

    // Still stays at day 19, leaves when buying the last remaining items -> pauses 30 days.
    const day19 = advanceIntelMerchantToDay(
      { ...p, worldClock: { ...p.worldClock, worldDay: 19 } },
      19,
      cfg,
      () => 0.99,
      false
    );
    expect(isIntelMerchantPresent(day19.pilot.intelMerchant)).toBe(true);

    const buy1 = applyBuyIntelItem(
      { ...day19.pilot, worldClock: { ...pilot.worldClock, worldDay: 19 } },
      'stay_item_1',
      'commander',
      cfg
    );
    expect(buy1.ok).toBe(true);
    expect(isIntelMerchantPresent(buy1.pilot!.intelMerchant)).toBe(true);

    const buy2 = applyBuyIntelItem(
      buy1.pilot!,
      'stay_item_2',
      'commander',
      cfg
    );
    expect(buy2.ok).toBe(true);
    expect(isIntelMerchantPresent(buy2.pilot!.intelMerchant)).toBe(false);
    expect(buy2.pilot!.intelMerchant!.pauseUntilDay).toBe(19 + 30);

    // Even with 100% spawn chance during pause (days 20..48), skip roll until day 49.
    const pauseNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    pauseNation.intelMerchant!.appearChancePctPerDay = 100;
    const pauseCfg: AdminConfig = { ...adminConfig, nation: pauseNation };
    const duringPause = advanceIntelMerchantToDay(
      buy2.pilot!,
      48,
      pauseCfg,
      () => 0,
      false
    );
    expect(isIntelMerchantPresent(duringPause.pilot.intelMerchant)).toBe(false);

    const afterPause = advanceIntelMerchantToDay(
      duringPause.pilot,
      49,
      pauseCfg,
      () => 0,
      false
    );
    expect(isIntelMerchantPresent(afterPause.pilot.intelMerchant)).toBe(true);
  });

  it('5) summon spawns with >= 3 items, then cooldown 12 months, second summon refused while present', () => {
    const { pilot, adminConfig } = makeMerchantFixture(5);
    const storeState = useGameStore.getState();

    // Ensure clean pilot/adminConfig with default merchantEventsV1 + summon enabled.
    const eventsIds = new Set((adminConfig.events ?? []).map((e) => e.id));
    expect(eventsIds.has(SYS_EVENT_INTEL_FESTIVAL_ID)).toBe(true);
    expect(eventsIds.has(SYS_EVENT_SCOUT_CONTEST_ID)).toBe(true);

    useGameStore.setState({
      pilot: {
        ...pilot,
        worldClock: { ...pilot.worldClock, worldDay: 5 },
      },
      adminConfig,
      hasSaveData: true,
    });

    expect(getSummonStatus(useGameStore.getState().pilot, 5, adminConfig)).toEqual({
      ready: true,
      daysLeft: 0,
    });

    const first = useGameStore.getState().summonIntelMerchant();
    expect(first.ok).toBe(true);
    const afterFirst = useGameStore.getState().pilot;
    expect(isIntelMerchantPresent(afterFirst.intelMerchant)).toBe(true);
    expect(afterFirst.intelMerchant!.items.length).toBeGreaterThanOrEqual(3);
    expect(afterFirst.intelMerchant!.lastSummonDay).toBe(5);

    // Second summon while present is refused as 'present'.
    const secondWhilePresent = useGameStore.getState().summonIntelMerchant();
    expect(secondWhilePresent.ok).toBe(false);
    expect(secondWhilePresent.reason).toBe('present');

    // After merchant leaves (e.g. day 36 > leaveDay 35), cooldown still blocks until day 5 + 360 = 365.
    const leftRes = advanceIntelMerchantToDay(
      afterFirst,
      36,
      adminConfig,
      () => 0.99,
      false
    );
    expect(isIntelMerchantPresent(leftRes.pilot.intelMerchant)).toBe(false);
    const cdStatus = getSummonStatus(leftRes.pilot, 36, adminConfig);
    expect(cdStatus.ready).toBe(false);
    expect(cdStatus.daysLeft).toBe(365 - 36);

    const summonCd = applySummonIntelMerchant(leftRes.pilot, 36, adminConfig);
    expect(summonCd.ok).toBe(false);
    expect(summonCd.reason).toBe('cooldown');

    const readyStatus = getSummonStatus(leftRes.pilot, 365, adminConfig);
    expect(readyStatus).toEqual({ ready: true, daysLeft: 0 });
    const summonAfterCd = applySummonIntelMerchant(
      leftRes.pilot,
      365,
      adminConfig,
      mulberry32(77)
    );
    expect(summonAfterCd.ok).toBe(true);
    expect(isIntelMerchantPresent(summonAfterCd.pilot!.intelMerchant)).toBe(
      true
    );

    // Restore original store snapshot cleanly.
    useGameStore.setState({
      pilot: storeState.pilot,
      adminConfig: storeState.adminConfig,
      hasSaveData: storeState.hasSaveData,
    });
  });
});
