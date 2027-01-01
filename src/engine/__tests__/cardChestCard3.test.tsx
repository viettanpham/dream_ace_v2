// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { CardShopAdminBlock } from '../../components/admin/CardShopAdminBlock';
import { GearView } from '../../components/GearView';
import { ShopScreen } from '../../components/ShopScreen';
import {
  getOpeningCardsList,
  getSkillById,
  getSkillCardPrice,
} from '../../data/skills';
import { useGameStore } from '../../store/useGameStore';
import type { ConsumableItem } from '../../types/game';
import {
  DEFAULT_CARD_SHOP_CHESTS_CONFIG,
  DEFAULT_CARD_SHOP_CONFIG,
  getSkillCardChestCandidates,
  getSkillCardChestChancePct,
  getSkillCardChestPriceWp,
  grantSkillCardChest,
  rollCardChestStock,
  rollSkillCardFromChest,
  sanitizeCardChestStock,
  sanitizeCardShopConfig,
} from '../cardShop';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { sanitizeConsumables, SUPPLY_STACK_CAP } from '../supplies';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

describe('CARD-3 — Skill card chests (active / passive)', () => {
  it('1) rollSkillCardFromChest picks only unowned cards of the right kind, is deterministic for a seed, and returns null when all owned', () => {
    const admin = createDefaultAdminConfig();
    const activeCandidates = getSkillCardChestCandidates('active', [], admin);
    const passiveCandidates = getSkillCardChestCandidates('passive', [], admin);
    expect(activeCandidates.length).toBeGreaterThan(0);
    expect(passiveCandidates.length).toBeGreaterThan(0);

    const activeIds = new Set(activeCandidates.map((c) => c.id));
    const passiveIds = new Set(passiveCandidates.map((c) => c.id));

    const ownedSubset = [activeCandidates[0].id, passiveCandidates[0].id];

    const pickA1 = rollSkillCardFromChest('active', ownedSubset, admin, makeSeededRng(9001));
    const pickA2 = rollSkillCardFromChest('active', ownedSubset, admin, makeSeededRng(9001));
    expect(pickA1).not.toBeNull();
    expect(pickA1).toBe(pickA2);
    expect(activeIds.has(pickA1!)).toBe(true);
    expect(ownedSubset).not.toContain(pickA1);
    const pickedActiveSkill = getSkillById(
      activeCandidates.find((c) => c.id === pickA1)!.skillId,
      admin
    )!;
    expect(pickedActiveSkill.category).not.toBe('passive');

    const pickP1 = rollSkillCardFromChest('passive', ownedSubset, admin, makeSeededRng(4242));
    const pickP2 = rollSkillCardFromChest('passive', ownedSubset, admin, makeSeededRng(4242));
    expect(pickP1).not.toBeNull();
    expect(pickP1).toBe(pickP2);
    expect(passiveIds.has(pickP1!)).toBe(true);
    expect(ownedSubset).not.toContain(pickP1);
    const pickedPassiveSkill = getSkillById(
      passiveCandidates.find((c) => c.id === pickP1)!.skillId,
      admin
    )!;
    expect(pickedPassiveSkill.category).toBe('passive');

    // All active owned -> null for active, still rolls passive
    const allActiveOwned = activeCandidates.map((c) => c.id);
    expect(rollSkillCardFromChest('active', allActiveOwned, admin, makeSeededRng(1))).toBeNull();
    expect(rollSkillCardFromChest('passive', allActiveOwned, admin, makeSeededRng(1))).not.toBeNull();

    // All passive owned -> null for passive
    const allPassiveOwned = passiveCandidates.map((c) => c.id);
    expect(rollSkillCardFromChest('passive', allPassiveOwned, admin, makeSeededRng(1))).toBeNull();
  });

  it('2) opening a chest adds 1 card, consumes 1 chest, and consumes nothing when all cards of that kind are owned', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('ChestOpener', 'striker');
    useGameStore.getState().setLanguage('vi');

    const admin = useGameStore.getState().adminConfig;
    const allPassiveIds = getSkillCardChestCandidates('passive', [], admin).map(
      (c) => c.id
    );

    useGameStore.setState((s) => ({
      ...s,
      pilot: {
        ...s.pilot,
        ownedOpeningCards: [],
        consumables: grantSkillCardChest(
          grantSkillCardChest([], 'active', 2),
          'passive',
          1
        ),
      },
      inventoryFilterState: {
        ...s.inventoryFilterState,
        slot: 'consumables',
      },
    }));

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(createElement(GearView));
    });

    const activeBtn = container.querySelector(
      '[data-testid="use-consumable-skill_chest_active"]'
    ) as HTMLButtonElement;
    expect(activeBtn).not.toBeNull();
    expect(activeBtn.textContent?.trim()).toBe('Mở');

    // Open 1 active chest via UI click
    act(() => {
      activeBtn.click();
    });
    const afterOpen = useGameStore.getState();
    expect(afterOpen.pilot.ownedOpeningCards.length).toBe(1);
    const activeStackAfter = afterOpen.pilot.consumables?.find(
      (c) => c.kind === 'skill_chest_active'
    );
    expect(activeStackAfter?.quantity).toBe(1);
    expect(
      container.querySelector('[data-testid="gear-inventory-notice"]')?.textContent
    ).toContain('Nhận thẻ:');

    // Now own all passive cards -> opening passive chest consumes nothing and shows all_owned feedback
    act(() => {
      useGameStore.setState((s) => ({
        ...s,
        pilot: {
          ...s.pilot,
          ownedOpeningCards: allPassiveIds,
        },
      }));
      root!.render(createElement(GearView));
    });

    const passiveBtn = container.querySelector(
      '[data-testid="use-consumable-skill_chest_passive"]'
    ) as HTMLButtonElement;
    expect(passiveBtn).not.toBeNull();

    act(() => {
      passiveBtn.click();
    });

    const afterAllOwned = useGameStore.getState();
    const passiveStackAfter = afterAllOwned.pilot.consumables?.find(
      (c) => c.kind === 'skill_chest_passive'
    );
    expect(passiveStackAfter?.quantity).toBe(1);
    expect(afterAllOwned.pilot.ownedOpeningCards).toEqual(allPassiveIds);
    expect(
      container.querySelector('[data-testid="gear-inventory-notice"]')?.textContent
    ).toContain('Chỉ huy đã sở hữu mọi thẻ loại này.');
  });

  it('3) stock roll respects chance factor, skips fully-owned kinds, loads old saves, and normalizer keeps/merges both chest kinds', () => {
    const admin = createDefaultAdminConfig();

    // Default chance: 10% * 0.5 = 5%
    expect(getSkillCardChestChancePct('active', admin)).toBe(5);
    expect(getSkillCardChestChancePct('passive', admin)).toBe(5);

    // factor = 0 -> never rolls any chest
    const factorZeroAdmin = {
      ...admin,
      cardShop: {
        ...DEFAULT_CARD_SHOP_CONFIG,
        chests: { enabled: true, factor: 0, priceMult: 1 },
      },
    };
    expect(rollCardChestStock([], factorZeroAdmin, () => 0)).toEqual([]);

    // large factor (>1, no upper cap) clamps effective chance at 100% -> always rolls both
    const sanitizedBig = sanitizeCardShopConfig({
      ...DEFAULT_CARD_SHOP_CONFIG,
      chests: { enabled: true, factor: 25, priceMult: 3.5 },
    });
    expect(sanitizedBig.chests?.factor).toBe(25);
    expect(sanitizedBig.chests?.priceMult).toBe(3.5);
    const bigAdmin = { ...admin, cardShop: sanitizedBig };
    expect(getSkillCardChestChancePct('active', bigAdmin)).toBe(100);
    expect(rollCardChestStock([], bigAdmin, () => 0.99)).toEqual([
      'active',
      'passive',
    ]);

    // enabled = false -> no chests in stock
    const disabledAdmin = {
      ...admin,
      cardShop: {
        ...DEFAULT_CARD_SHOP_CONFIG,
        chests: { enabled: false, factor: 100, priceMult: 1 },
      },
    };
    expect(rollCardChestStock([], disabledAdmin, () => 0)).toEqual([]);
    expect(sanitizeCardChestStock(['active', 'passive'], [], disabledAdmin)).toEqual([]);

    // Skips kind with no unowned cards
    const allActiveIds = getSkillCardChestCandidates('active', [], bigAdmin).map(
      (c) => c.id
    );
    expect(rollCardChestStock(allActiveIds, bigAdmin, () => 0.5)).toEqual([
      'passive',
    ]);

    // Drops unknown/duplicate values
    expect(
      sanitizeCardChestStock(
        ['active', 'unknown', 'active', 'passive', 42],
        [],
        bigAdmin
      )
    ).toEqual(['active', 'passive']);

    // Old save without cardChestStockWp or adminConfig.cardShop.chests loads cleanly and rolls once
    const baseSave = createFreshCampaignState('LegacyChest', 'striker', makeSeededRng(3));
    const legacySave: Record<string, unknown> = {
      ...baseSave,
      adminConfig: {
        ...baseSave.adminConfig,
        cardShop: {
          enabled: true,
          active: { ...DEFAULT_CARD_SHOP_CONFIG.active },
          passive: { ...DEFAULT_CARD_SHOP_CONFIG.passive },
        },
      },
    };
    delete legacySave.cardChestStockWp;
    const migrated = migrateSaveData(legacySave, CURRENT_SAVE_VERSION, () => 0);
    expect(migrated.adminConfig.cardShop?.chests).toEqual(
      DEFAULT_CARD_SHOP_CHESTS_CONFIG
    );
    expect(migrated.cardChestStockWp).toEqual(['active', 'passive']);

    // Consumable normalizer keeps & merges duplicate stacks of both chest kinds (capped at 99)
    const rawConsumables: ConsumableItem[] = [
      { id: 'c1', kind: 'skill_chest_active', quantity: 2 },
      { id: 'c2', kind: 'skill_chest_active', quantity: 3 },
      { id: 'p1', kind: 'skill_chest_passive', quantity: 60 },
      { id: 'p2', kind: 'skill_chest_passive', quantity: 55 },
    ];
    const normalized = sanitizeConsumables(rawConsumables, 99);
    const activeNorm = normalized.find((c) => c.kind === 'skill_chest_active');
    const passiveNorm = normalized.find((c) => c.kind === 'skill_chest_passive');
    expect(activeNorm?.quantity).toBe(5);
    expect(passiveNorm?.quantity).toBe(99);
  });

  it('4) buying a chest in ShopScreen costs computed WP price, adds chest, removes from stock, and Admin block resets & grants', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('ChestBuyer', 'striker');
    useGameStore.getState().setLanguage('vi');

    const baseAdmin = useGameStore.getState().adminConfig;
    const tunedAdmin = {
      ...baseAdmin,
      skillCardPriceMult: 2,
      cardShop: sanitizeCardShopConfig({
        ...DEFAULT_CARD_SHOP_CONFIG,
        chests: { enabled: true, factor: 0.5, priceMult: 1.5 },
      }),
    };

    const activeCards = getOpeningCardsList(tunedAdmin).filter((c) => {
      const s = getSkillById(c.skillId, tunedAdmin);
      return s && s.category !== 'passive';
    });
    const expectedPrice = Math.max(
      1,
      Math.round(
        (activeCards.reduce((sum, c) => sum + getSkillCardPrice(c, tunedAdmin), 0) /
          activeCards.length) *
          1.5
      )
    );
    expect(getSkillCardChestPriceWp('active', tunedAdmin)).toBe(expectedPrice);

    useGameStore.setState((s) => ({
      ...s,
      shopSubTab: 'warpoints',
      adminConfig: tunedAdmin,
      cardChestStockWp: ['active', 'passive'],
      pilot: {
        ...s.pilot,
        warPoints: expectedPrice + 100,
        consumables: [],
        ownedOpeningCards: [],
      },
    }));

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(createElement(ShopScreen));
    });

    expect(
      container.querySelector('[data-testid="shop-wp-chests-group"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="shop-wp-chest-price-active"]')
        ?.textContent
    ).toContain(`${expectedPrice.toLocaleString('vi-VN')} WP`);

    const buyActiveBtn = container.querySelector(
      '[data-testid="shop-wp-chest-buy-active"]'
    ) as HTMLButtonElement;
    act(() => {
      buyActiveBtn.click();
    });

    const afterBuy = useGameStore.getState();
    expect(afterBuy.pilot.warPoints).toBe(100);
    expect(afterBuy.cardChestStockWp).toEqual(['passive']);
    expect(
      afterBuy.pilot.consumables?.find((c) => c.kind === 'skill_chest_active')
        ?.quantity
    ).toBe(1);

    // Admin block: test grant buttons + reset restores chest fields
    act(() => {
      root!.render(createElement(CardShopAdminBlock));
    });
    expect(
      container.querySelector('[data-testid="admin-card-shop-chests-ex-chance-active"]')
        ?.textContent
    ).toContain('10%');
    expect(
      container.querySelector('[data-testid="admin-card-shop-chests-ex-price-active"]')
        ?.textContent
    ).toContain(`${expectedPrice} WP`);

    const givePassiveBtn = container.querySelector(
      '[data-testid="admin-card-shop-give-passive-chest"]'
    ) as HTMLButtonElement;
    act(() => {
      givePassiveBtn.click();
    });
    expect(
      useGameStore
        .getState()
        .pilot.consumables?.find((c) => c.kind === 'skill_chest_passive')
        ?.quantity
    ).toBe(1);

    const resetBtn = container.querySelector(
      '[data-testid="admin-card-shop-reset"]'
    ) as HTMLButtonElement;
    act(() => {
      resetBtn.click();
    });
    expect(useGameStore.getState().adminConfig.cardShop?.chests).toEqual(
      DEFAULT_CARD_SHOP_CHESTS_CONFIG
    );
  });
});
