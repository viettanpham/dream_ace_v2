import { describe, expect, it } from 'vitest';
import { getSupplyTemplateById } from '../../data/consumables';
import { DEFAULT_MYSTERY_BOXES_CONFIG } from '../../data/mysteryBoxes';
import { useGameStore } from '../../store/useGameStore';
import {
  DEFAULT_CAPITAL_GUARDIAN_CONFIG,
  grantGuardianReward,
} from '../capitalGuardian';
import { getCardTier } from '../cardTiers';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import {
  applyMysteryBoxRoll,
  getMysteryBoxStockCount,
  getSupplySellPrice,
  rollMysteryBox,
} from '../mysteryBoxes';
import { getCardDisplayName } from '../starterEvent';
import { getSupplyStockCount } from '../supplies';
import { addSupplyWithOverflow } from '../supplyRewards';

function makeSeqRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i += 1;
    return v;
  };
}

describe('BOX-1a mystery boxes & merit cards', () => {
  it('1) card_wp 2 x 5.000 = +10.000 WP via redeemCard', () => {
    const fresh = createFreshCampaignState();
    useGameStore.setState({
      pilot: fresh.pilot,
      adminConfig: fresh.adminConfig,
      battle: null,
      autoRepeatSession: null,
    });

    const startWp = useGameStore.getState().pilot.warPoints;
    const grantRes = useGameStore
      .getState()
      .adminGrantBoxItem('card_wp_5000', 2);
    expect(grantRes.ok).toBe(true);
    expect(grantRes.kind).toBe('card_wp');
    expect(grantRes.added).toBe(2);
    expect(getCardTier('wp', 5000)).toBe(5);
    expect(getCardDisplayName('card_wp_5000', 'vi')).toContain('Thẻ chiến công');
    expect(getCardDisplayName('card_wp_5000', 'en')).toContain('Merit Card');

    const res = useGameStore.getState().redeemCard('card_wp_5000', 2);
    expect(res.ok).toBe(true);
    expect(res.kind).toBe('wp');
    expect(res.wp).toBe(10000);
    expect(useGameStore.getState().pilot.warPoints).toBe(startWp + 10000);
    expect(useGameStore.getState().pilot.cards?.['card_wp_5000']).toBeUndefined();
  });

  it('2) forced jackpot Thần thoại gives T4/T5, Thường gives T3, normal stays in pool, qty in range', () => {
    const cfg = DEFAULT_MYSTERY_BOXES_CONFIG;
    const admin = createDefaultAdminConfig();

    // Thần thoại jackpot -> T4 (tier roll 0.1) and T5 (tier roll 0.9)
    const mythicT4 = rollMysteryBox(
      'hom_vat_tu_bi_an_than_thoai',
      cfg,
      makeSeqRng([0.01, 0.2, 0.1, 0.0, 0.5]),
      admin
    );
    expect(mythicT4).not.toBeNull();
    expect(mythicT4!.jackpot).toBe(true);
    expect(mythicT4!.tier).toBe(4);
    expect(mythicT4!.qty).toBeGreaterThanOrEqual(10);
    expect(mythicT4!.qty).toBeLessThanOrEqual(100);

    const mythicT5 = rollMysteryBox(
      'hom_vat_tu_bi_an_than_thoai',
      cfg,
      makeSeqRng([0.01, 0.2, 0.9, 0.0, 0.5]),
      admin
    );
    expect(mythicT5).not.toBeNull();
    expect(mythicT5!.jackpot).toBe(true);
    expect(mythicT5!.tier).toBe(5);
    expect(mythicT5!.qty).toBeGreaterThanOrEqual(10);
    expect(mythicT5!.qty).toBeLessThanOrEqual(100);

    // Thường jackpot -> T3, qty 1..5
    const commonJackpot = rollMysteryBox(
      'hom_vat_tu_bi_an_thuong',
      cfg,
      makeSeqRng([0.01, 0.2, 0.5]),
      admin
    );
    expect(commonJackpot).not.toBeNull();
    expect(commonJackpot!.jackpot).toBe(true);
    expect(commonJackpot!.tier).toBe(3);
    expect(commonJackpot!.qty).toBeGreaterThanOrEqual(1);
    expect(commonJackpot!.qty).toBeLessThanOrEqual(5);

    // Normal pools: Thường in [1,2], Thần thoại in [1,2,3]
    const commonNormal = rollMysteryBox(
      'hom_vat_tu_bi_an_thuong',
      cfg,
      makeSeqRng([0.5, 0.1, 0.8, 0.5]),
      admin
    );
    expect(commonNormal!.jackpot).toBe(false);
    expect([1, 2]).toContain(commonNormal!.tier);
    expect(commonNormal!.qty).toBeGreaterThanOrEqual(1);
    expect(commonNormal!.qty).toBeLessThanOrEqual(5);

    const mythicNormal = rollMysteryBox(
      'hom_vat_tu_bi_an_than_thoai',
      cfg,
      makeSeqRng([0.5, 0.1, 0.95, 0.5]),
      admin
    );
    expect(mythicNormal!.jackpot).toBe(false);
    expect([1, 2, 3]).toContain(mythicNormal!.tier);
    expect(mythicNormal!.qty).toBeGreaterThanOrEqual(10);
    expect(mythicNormal!.qty).toBeLessThanOrEqual(100);
  });

  it('3) module box Hiếm jackpot = one T4 module instance in inventory', () => {
    const fresh = createFreshCampaignState();
    const cfg = DEFAULT_MYSTERY_BOXES_CONFIG;
    const roll = rollMysteryBox(
      'hom_module_bi_an_hiem',
      cfg,
      makeSeqRng([0.01, 0.5, 0.5]),
      fresh.adminConfig
    );
    expect(roll).not.toBeNull();
    expect(roll!.jackpot).toBe(true);
    expect(roll!.itemKind).toBe('module');
    expect(roll!.tier).toBe(4);
    expect(roll!.qty).toBe(1);

    const prevCount = fresh.pilot.inventory.length;
    const applied = applyMysteryBoxRoll(
      fresh.pilot,
      roll!,
      cfg,
      fresh.adminConfig,
      () => 0.5
    );
    expect(applied.createdItems).toHaveLength(1);
    expect(applied.pilot.inventory).toHaveLength(prevCount + 1);
    expect(applied.createdItems[0].slot).toBe('module');
    expect(applied.createdItems[0].tier).toBe(4);
    expect(applied.createdItems[0].templateId).toBe(roll!.itemId);
  });

  it('4) supply overflow over the cap is sold for Credit', () => {
    const fresh = createFreshCampaignState();
    const admin = {
      ...fresh.adminConfig,
      supplyStack: { cap: 10 },
    };
    const tpl = getSupplyTemplateById('sup_hp_t1')!;
    const seeded = addSupplyWithOverflow(
      fresh.pilot.consumables ?? [],
      tpl.id,
      8,
      10
    );
    const pilotWith8 = {
      ...fresh.pilot,
      consumables: seeded.consumables,
    };

    const applied = applyMysteryBoxRoll(
      pilotWith8,
      {
        rowId: 'hom_vat_tu_bi_an_thuong',
        content: 'vat_tu',
        itemKind: 'supply',
        jackpot: false,
        family: 'hp_kit',
        tier: 1,
        itemId: tpl.id,
        qty: 5,
      },
      { ...DEFAULT_MYSTERY_BOXES_CONFIG, overflow: 'sell' },
      admin
    );

    const expectedSell = 3 * getSupplySellPrice(tpl, admin);
    expect(expectedSell).toBeGreaterThan(0);
    expect(getSupplyStockCount(applied.pilot.consumables, tpl.id)).toBe(10);
    expect(applied.granted.qty).toBe(2);
    expect(applied.granted.lostQty).toBe(3);
    expect(applied.soldForCredit).toBe(expectedSell);
    expect(applied.pilot.credits).toBe(pilotWith8.credits + expectedSell);
  });

  it('5) grantGuardianReward grants 50/5/30/10 Thần thoại boxes + 10 Thẻ chiến công T5 with no skip line', () => {
    const fresh = createFreshCampaignState();
    const res = grantGuardianReward(
      fresh.pilot,
      DEFAULT_CAPITAL_GUARDIAN_CONFIG,
      undefined,
      () => 0.5,
      fresh.adminConfig
    );

    expect(res.skippedNames).toEqual([]);
    expect(res.logs).toEqual([]);
    expect(res.logEntries).toEqual([]);

    expect(
      getMysteryBoxStockCount(
        res.pilot.consumables,
        'hom_vat_tu_bi_an_than_thoai'
      )
    ).toBe(50);
    expect(
      getMysteryBoxStockCount(
        res.pilot.consumables,
        'hom_module_bi_an_than_thoai'
      )
    ).toBe(5);
    expect(
      getMysteryBoxStockCount(
        res.pilot.consumables,
        'hom_the_bi_an_than_thoai'
      )
    ).toBe(30);
    expect(
      getMysteryBoxStockCount(
        res.pilot.consumables,
        'hom_the_chien_cong_bi_an_than_thoai'
      )
    ).toBe(10);
    expect(res.pilot.cards?.['card_wp_5000']).toBe(10);
  });
});
