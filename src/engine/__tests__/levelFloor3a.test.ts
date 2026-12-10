import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE_CONFIG } from '../../data/balance';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, MechClassId, PilotAccount } from '../../types/game';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import {
  buyPremiumRookieCardFromPilot,
  DEFAULT_ROOKIE_BOOST_CONFIG,
  getPremiumStockView,
  previewRookieBoost,
  ROOKIE_BOOST_BANNER_MSG,
  ROOKIE_BOOST_CARD_ID,
  stepPremiumStockOnWpRefresh,
  stepRookieBoostOnWorldDayTick,
} from '../rookieBoost';
import {
  cloneWorldLevelConfig,
  DEFAULT_WORLD_LEVEL_CONFIG,
} from '../worldLevel';

function makeSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFixture(opts: {
  worldValue: number;
  yearsPast?: number;
  startAfterYears?: number;
  gears: Partial<Record<MechClassId, { owned: boolean; level: number; exp?: number }>>;
  cards?: number;
  credits?: number;
  warPoints?: number;
}): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const rng = makeSeededRng(20261210);
  const fresh = createFreshCampaignState('RookieTester', 'striker', rng);
  const adminConfig = createDefaultAdminConfig();
  adminConfig.worldTime = {
    ...adminConfig.worldTime!,
    daysPerMonth: 30,
  };
  adminConfig.worldLevel = {
    ...cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG),
    enabled: true,
    startAfterYears: opts.startAfterYears ?? 5,
    timeBase: opts.worldValue,
    perYear: 0,
    weights: { timePct: 100, playerPct: 0, territoryPct: 0 },
    territory: {
      ...DEFAULT_WORLD_LEVEL_CONFIG.territory,
      enabled: false,
    },
  };
  adminConfig.rookieBoost = {
    ...DEFAULT_ROOKIE_BOOST_CONFIG,
    shop: { ...DEFAULT_ROOKIE_BOOST_CONFIG.shop },
  };

  const nextGears = { ...fresh.pilot.gears };
  for (const id of Object.keys(nextGears) as MechClassId[]) {
    nextGears[id] = {
      ...nextGears[id],
      owned: false,
      level: 1,
      exp: 0,
      unspentPoints: 0,
    };
  }
  for (const [id, spec] of Object.entries(opts.gears) as Array<
    [MechClassId, { owned: boolean; level: number; exp?: number }]
  >) {
    nextGears[id] = {
      ...nextGears[id],
      owned: spec.owned,
      level: spec.level,
      exp: spec.exp ?? 0,
      unspentPoints: 0,
    };
  }

  const yearsPast = opts.yearsPast ?? 6;
  const pilot: PilotAccount = {
    ...fresh.pilot,
    credits: opts.credits ?? 500_000_000,
    warPoints: opts.warPoints ?? 500_000,
    gears: nextGears,
    cards: opts.cards ? { [ROOKIE_BOOST_CARD_ID]: opts.cards } : {},
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay: yearsPast * 30 * 12,
    },
  };

  return { pilot, adminConfig };
}

describe('LEVEL-FLOOR-3a: Rookie Boost Card (legendary)', () => {
  beforeEach(() => {
    useGameStore.setState({
      systemToastQueue: [],
    });
  });

  it('(a) preview/use: world 72, owned 90/20 -> GEAR 20 goes to 54, EXP 0, card -1, stat points granted; GEAR 60 -> at_target, card kept', () => {
    const { pilot, adminConfig } = buildFixture({
      worldValue: 72,
      gears: {
        striker: { owned: true, level: 90 },
        interceptor: { owned: true, level: 20, exp: 145 },
        siege: { owned: true, level: 60, exp: 80 },
      },
      cards: 2,
    });

    const previewLow = previewRookieBoost(
      pilot,
      adminConfig,
      undefined,
      'interceptor'
    );
    expect(previewLow).toEqual({ ok: true, fromLevel: 20, toLevel: 54 });

    useGameStore.setState({ pilot, adminConfig });
    const useLow = useGameStore.getState().useRookieBoostCard('interceptor');
    expect(useLow).toEqual({ ok: true, fromLevel: 20, toLevel: 54 });

    const afterLow = useGameStore.getState().pilot;
    expect(afterLow.gears.interceptor.level).toBe(54);
    expect(afterLow.gears.interceptor.exp).toBe(0);
    expect(afterLow.gears.interceptor.unspentPoints).toBe(
      (54 - 20) * BALANCE_CONFIG.statPointsPerLevel
    );
    expect(afterLow.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);

    const useHigh = useGameStore.getState().useRookieBoostCard('siege');
    expect(useHigh).toEqual({
      ok: false,
      reason: 'at_target',
      fromLevel: 60,
      toLevel: 54,
    });
    const afterHigh = useGameStore.getState().pilot;
    expect(afterHigh.gears.siege.level).toBe(60);
    expect(afterHigh.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);
  });

  it('(b) returns not_active before the start year and never consumes a card', () => {
    const { pilot, adminConfig } = buildFixture({
      worldValue: 72,
      startAfterYears: 5,
      yearsPast: 3,
      gears: {
        striker: { owned: true, level: 80 },
        interceptor: { owned: true, level: 10 },
      },
      cards: 1,
    });

    const preview = previewRookieBoost(
      pilot,
      adminConfig,
      undefined,
      'interceptor'
    );
    expect(preview.ok).toBe(false);
    expect(preview.reason).toBe('not_active');

    useGameStore.setState({ pilot, adminConfig });
    const res = useGameStore.getState().useRookieBoostCard('interceptor');
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('not_active');
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);
  });

  it('(c) threshold gift fires once: 3 GEARs below target -> +3 cards, never again', () => {
    const { pilot, adminConfig } = buildFixture({
      worldValue: 50,
      gears: {
        striker: { owned: true, level: 60 },
        interceptor: { owned: true, level: 10 },
        siege: { owned: true, level: 20 },
        support: { owned: true, level: 30 },
      },
      cards: 0,
    });

    const first = stepRookieBoostOnWorldDayTick(pilot, adminConfig);
    expect(first.cardsAdded).toBe(3);
    expect(first.pushBanner).toBe(true);
    expect(first.pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(3);
    expect(first.pilot.rookieBoostState?.thresholdGifted).toBe(true);

    const second = stepRookieBoostOnWorldDayTick(first.pilot, adminConfig);
    expect(second.cardsAdded).toBe(0);
    expect(second.pushBanner).toBe(false);
    expect(second.pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(3);
  });

  it('(d) unlock gift at world >= 50 adds card + pendingUnlockPrompt + banner, none at 49', () => {
    const below = buildFixture({
      worldValue: 49,
      gears: {
        striker: { owned: true, level: 60 },
      },
      cards: 0,
      credits: 1_000_000,
    });
    useGameStore.setState({
      pilot: below.pilot,
      adminConfig: below.adminConfig,
      systemToastQueue: [],
    });
    const buyAt49 = useGameStore.getState().buyGear('interceptor');
    expect(buyAt49.ok).toBe(true);
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBeUndefined();
    expect(
      useGameStore.getState().pilot.rookieBoostState?.pendingUnlockPrompt
    ).toBeUndefined();
    expect(useGameStore.getState().systemToastQueue).toHaveLength(0);

    const at50 = buildFixture({
      worldValue: 50,
      gears: {
        striker: { owned: true, level: 60 },
      },
      cards: 0,
      credits: 1_000_000,
    });
    useGameStore.setState({
      pilot: at50.pilot,
      adminConfig: at50.adminConfig,
      systemToastQueue: [],
    });
    const buyAt50 = useGameStore.getState().buyGear('siege');
    expect(buyAt50.ok).toBe(true);
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);
    expect(
      useGameStore.getState().pilot.rookieBoostState?.pendingUnlockPrompt
    ).toEqual({ gearId: 'siege' });
    expect(useGameStore.getState().systemToastQueue[0]?.textVi).toBe(
      ROOKIE_BOOST_BANNER_MSG.vi
    );
  });

  it('(e) premium stock: seeded roll creates it, 30 refreshes remove it, buy requires both WP and CR', () => {
    const { pilot, adminConfig } = buildFixture({
      worldValue: 72,
      gears: { striker: { owned: true, level: 80 } },
      cards: 0,
      warPoints: 50_000,
      credits: 150_000_000,
    });

    // Find a deterministic seeded roll that triggers 0.5% chance
    const rng = makeSeededRng(1337);
    let current = pilot;
    let spawned = false;
    for (let i = 0; i < 2000; i += 1) {
      const step = stepPremiumStockOnWpRefresh(current, adminConfig, undefined, rng);
      current = step.pilot;
      if (step.created) {
        spawned = true;
        break;
      }
    }
    expect(spawned).toBe(true);
    const viewAfterSpawn = getPremiumStockView(current, adminConfig);
    expect(viewAfterSpawn.present).toBe(true);
    expect(viewAfterSpawn.refreshesLeft).toBe(30);
    expect(viewAfterSpawn.monthsLeft).toBe(12);

    // Buy requires BOTH WP (100,000) and CR (100,000,000)
    const lackWp = buyPremiumRookieCardFromPilot(current, adminConfig);
    expect(lackWp.ok).toBe(false);
    expect(lackWp.reason).toBe('no_wp');

    const lackCr = buyPremiumRookieCardFromPilot(
      { ...current, warPoints: 120_000, credits: 50_000_000 },
      adminConfig
    );
    expect(lackCr.ok).toBe(false);
    expect(lackCr.reason).toBe('no_cr');

    const bought = buyPremiumRookieCardFromPilot(
      { ...current, warPoints: 120_000, credits: 150_000_000 },
      adminConfig
    );
    expect(bought.ok).toBe(true);
    expect(bought.pilot.warPoints).toBe(20_000);
    expect(bought.pilot.credits).toBe(50_000_000);
    expect(bought.pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);
    expect(getPremiumStockView(bought.pilot, adminConfig).present).toBe(false);

    // 30 refreshes remove the stock when not bought
    let decaying = current;
    for (let r = 0; r < 30; r += 1) {
      decaying = stepPremiumStockOnWpRefresh(
        decaying,
        adminConfig,
        undefined,
        () => 0.99
      ).pilot;
    }
    expect(getPremiumStockView(decaying, adminConfig).present).toBe(false);
  });
});
