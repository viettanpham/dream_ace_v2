import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CARD_TIERS_CONFIG } from '../cardTiers';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  migrateSaveData,
} from '../migration';
import { makeCardId } from '../starterEvent';
import {
  DEFAULT_VALUE_CARD_SHOP_CONFIG,
  getValueCardPrice,
  getValueCardRatePct,
  rollValueCardStock,
} from '../valueCardShop';
import { useGameStore } from '../../store/useGameStore';

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK CARD-SHOP-1 — Instant EXP / Credit cards in shops', () => {
  beforeEach(() => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Pilot', 'striker');
  });

  it('1) rates match 40/30/22.5/16.9/12.7 (Credit) and 80/60/45/33.8/25.3 (WP) with floor respected', () => {
    const crRates = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardRatePct('credit', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );
    const wpRates = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardRatePct('wp', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );
    expect(crRates).toEqual([40, 30, 22.5, 16.9, 12.7]);
    expect(wpRates).toEqual([80, 60, 45, 33.8, 25.3]);

    const floored = {
      ...DEFAULT_VALUE_CARD_SHOP_CONFIG,
      creditShop: {
        ...DEFAULT_VALUE_CARD_SHOP_CONFIG.creditShop,
        baseRatePct: 2,
        stepFactor: 0.1,
        minRatePct: 1,
      },
    };
    expect(getValueCardRatePct('credit', 5, floored)).toBe(1);
    expect(getValueCardRatePct('wp', 5, floored)).toBe(2);
  });

  it('2) prices match EXP WP 100..1200, EXP Credit 2000..24000, Credit cards 600..12000 WP', () => {
    const expWp = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardPrice('wp', 'exp', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );
    const expCr = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardPrice('credit', 'exp', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );
    const creditWp = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardPrice('wp', 'credit', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );
    const creditCr = ([1, 2, 3, 4, 5] as const).map((tier) =>
      getValueCardPrice('credit', 'credit', tier, DEFAULT_VALUE_CARD_SHOP_CONFIG)
    );

    expect(expWp).toEqual([100, 250, 400, 700, 1200]);
    expect(expCr).toEqual([2000, 5000, 8000, 14000, 24000]);
    expect(creditWp).toEqual([600, 1200, 3000, 6000, 12000]);
    expect(creditCr).toEqual([null, null, null, null, null]);
  });

  it('3) seeded roll stays in each tier range, excludes Credit cards from Credit shop by default, and returns [] when disabled', () => {
    const adminCfg = createDefaultAdminConfig();
    const creditCards = new Set(
      DEFAULT_CARD_TIERS_CONFIG.credit.values.map((v: number) =>
        makeCardId('credit', v)
      )
    );
    const expTierById = new Map<string, number>(
      DEFAULT_CARD_TIERS_CONFIG.exp.values.map((v: number, idx: number) => [
        makeCardId('exp', v),
        idx,
      ])
    );

    for (let seed = 1; seed <= 12; seed++) {
      const crRoll = rollValueCardStock(
        'credit',
        DEFAULT_VALUE_CARD_SHOP_CONFIG,
        adminCfg,
        makeRng(seed * 101)
      );
      for (const item of crRoll) {
        expect(creditCards.has(item.cardId)).toBe(false);
        const idx = expTierById.get(item.cardId)!;
        const [min, max] = DEFAULT_VALUE_CARD_SHOP_CONFIG.amountCredit[idx];
        expect(item.remaining).toBeGreaterThanOrEqual(min);
        expect(item.remaining).toBeLessThanOrEqual(max);
      }

      const wpRoll = rollValueCardStock(
        'wp',
        DEFAULT_VALUE_CARD_SHOP_CONFIG,
        adminCfg,
        makeRng(seed * 211)
      );
      for (const item of wpRoll) {
        const expIdx = expTierById.get(item.cardId);
        const creditIdx = DEFAULT_CARD_TIERS_CONFIG.credit.values.findIndex(
          (v: number) => makeCardId('credit', v) === item.cardId
        );
        const idx = expIdx !== undefined ? expIdx : creditIdx;
        expect(idx).toBeGreaterThanOrEqual(0);
        const [min, max] = DEFAULT_VALUE_CARD_SHOP_CONFIG.amountWp[idx];
        expect(item.remaining).toBeGreaterThanOrEqual(min);
        expect(item.remaining).toBeLessThanOrEqual(max);
      }
    }

    const offCfg = { ...DEFAULT_VALUE_CARD_SHOP_CONFIG, enabled: false };
    expect(rollValueCardStock('credit', offCfg, adminCfg, makeRng(1))).toEqual([]);
    expect(rollValueCardStock('wp', offCfg, adminCfg, makeRng(1))).toEqual([]);
  });

  it('4) buyValueCard works with WP and CR, refuses insufficient funds and sold_out, and old saves without key load defaults', () => {
    const exp1Id = makeCardId('exp', DEFAULT_CARD_TIERS_CONFIG.exp.values[0]);
    const credit1Id = makeCardId(
      'credit',
      DEFAULT_CARD_TIERS_CONFIG.credit.values[0]
    );

    useGameStore.setState((s) => ({
      ...s,
      pilot: {
        ...s.pilot,
        credits: 5000,
        warPoints: 800,
        cards: {},
      },
      valueCardStockCredit: [{ cardId: exp1Id, remaining: 3 }],
      valueCardStockWp: [
        { cardId: exp1Id, remaining: 2 },
        { cardId: credit1Id, remaining: 1 },
      ],
    }));

    // Buy 2x EXP T1 with CR (2 * 2000 = 4000 CR)
    const crBuy = useGameStore.getState().buyValueCard(exp1Id, 2, 'CR');
    expect(crBuy).toEqual({ ok: true, bought: 2 });
    expect(useGameStore.getState().pilot.credits).toBe(1000);
    expect(useGameStore.getState().pilot.cards?.[exp1Id]).toBe(2);
    expect(useGameStore.getState().valueCardStockCredit?.[0].remaining).toBe(1);

    // Insufficient CR on remaining 1x (needs 2000 CR, has 1000 CR)
    const crFail = useGameStore.getState().buyValueCard(exp1Id, 1, 'CR');
    expect(crFail).toEqual({ ok: false, bought: 0, reason: 'insufficient_cr' });

    // Buy 1x Credit T1 with WP (600 WP)
    const wpBuy = useGameStore.getState().buyValueCard(credit1Id, 1, 'WP');
    expect(wpBuy).toEqual({ ok: true, bought: 1 });
    expect(useGameStore.getState().pilot.warPoints).toBe(200);
    expect(useGameStore.getState().pilot.cards?.[credit1Id]).toBe(1);
    expect(
      useGameStore
        .getState()
        .valueCardStockWp?.find((x) => x.cardId === credit1Id)?.remaining
    ).toBe(0);

    // Sold out on Credit T1 in WP
    const soldOut = useGameStore.getState().buyValueCard(credit1Id, 1, 'WP');
    expect(soldOut).toEqual({ ok: false, bought: 0, reason: 'sold_out' });

    // Insufficient WP on EXP T2 (needs 250 WP, has 200 WP)
    const exp2Id = makeCardId('exp', DEFAULT_CARD_TIERS_CONFIG.exp.values[1]);
    useGameStore.setState((s) => ({
      ...s,
      valueCardStockWp: [{ cardId: exp2Id, remaining: 3 }],
    }));
    const wpFail = useGameStore.getState().buyValueCard(exp2Id, 1, 'WP');
    expect(wpFail).toEqual({ ok: false, bought: 0, reason: 'insufficient_wp' });

    // Old save without adminConfig.valueCardShop or valueCardStock* migrates with defaults
    const oldSave = createFreshCampaignState('Old', 'striker', () => 0.5) as unknown as Record<
      string,
      unknown
    >;
    delete (oldSave.adminConfig as Record<string, unknown>).valueCardShop;
    delete oldSave.valueCardStockCredit;
    delete oldSave.valueCardStockWp;
    const migrated = migrateSaveData(oldSave, 16, () => 0.25);
    expect(migrated.adminConfig.valueCardShop).toEqual(
      DEFAULT_VALUE_CARD_SHOP_CONFIG
    );
    expect(Array.isArray(migrated.valueCardStockCredit)).toBe(true);
    expect(Array.isArray(migrated.valueCardStockWp)).toBe(true);
  });
});
