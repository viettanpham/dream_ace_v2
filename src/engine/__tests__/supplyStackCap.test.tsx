// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SupplyEconomyAdminBlock } from '../../components/admin/SupplyEconomyAdminBlock';
import { SupplyShopPanel } from '../../components/SupplyShopPanel';
import { useGameStore } from '../../store/useGameStore';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import {
  addSupplyToConsumables,
  getSupplyStackCap,
  getSupplyStockCount,
  sanitizeSupplyStackConfig,
  SUPPLY_STACK_CAP,
} from '../supplies';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('SUPPLY-CAP-1 — Admin-configurable supply stack cap', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Tester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('1) default cap 9999 lets stock reach 1,000 and sanitizes 1..999999999', () => {
    expect(SUPPLY_STACK_CAP).toBe(9999);
    expect(getSupplyStackCap(undefined)).toBe(9999);
    expect(sanitizeSupplyStackConfig({ cap: 0 }).cap).toBe(1);
    expect(sanitizeSupplyStackConfig({ cap: 9999999999 }).cap).toBe(999999999);

    const consumables = addSupplyToConsumables([], 'sup_hp_t1', 1000);
    expect(getSupplyStockCount(consumables, 'sup_hp_t1')).toBe(1000);
  });

  it('2) Admin cap 50 blocks buying past 50 with the notice and updates live example', () => {
    useGameStore.getState().adminUpdateConfig({ supplyStack: { cap: 50 } });
    useGameStore.setState((state) => ({
      pilot: {
        ...state.pilot,
        credits: 1_000_000,
        consumables: [
          {
            id: 'supply_sup_hp_t1',
            kind: 'battle_supply',
            templateId: 'sup_hp_t1',
            quantity: 48,
          },
        ],
      },
      supplyShopStock: [{ templateId: 'sup_hp_t1', remaining: 20 }],
    }));

    const buyRes = useGameStore.getState().buySupply('sup_hp_t1', 5);
    expect(buyRes.ok).toBe(true);
    expect(buyRes.bought).toBe(2);
    expect(
      getSupplyStockCount(useGameStore.getState().pilot.consumables, 'sup_hp_t1')
    ).toBe(50);
    expect(useGameStore.getState().buySupply('sup_hp_t1', 1)).toMatchObject({
      ok: false,
      reason: 'stack_full',
    });

    act(() => {
      root.render(createElement(SupplyShopPanel));
    });
    expect(container.textContent).toContain('Vượt tối đa 50');

    act(() => {
      root.render(createElement(SupplyEconomyAdminBlock));
    });
    expect(
      container.querySelector('[data-testid="admin-supply-stack-cap-example"]')
        ?.textContent
    ).toContain('Bộ sửa chữa T1: tối đa 50 cái');
  });

  it('3) old save with 99 items loads unchanged at save version 16', () => {
    const state = useGameStore.getState();
    const adminConfig = createDefaultAdminConfig();
    delete adminConfig.supplyStack;
    const legacy = {
      version: CURRENT_SAVE_VERSION,
      pilot: {
        ...state.pilot,
        consumables: [
          {
            id: 'supply_sup_hp_t1',
            kind: 'battle_supply' as const,
            templateId: 'sup_hp_t1',
            quantity: 99,
          },
        ],
      },
      adminConfig,
      shopStock: state.shopStock,
      supplyShopStock: state.supplyShopStock,
      battlesUntilRestock: state.battlesUntilRestock,
    };

    const migrated = migrateSaveData(legacy, CURRENT_SAVE_VERSION);
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(migrated.adminConfig.supplyStack).toEqual({ cap: 9999 });
    expect(
      getSupplyStockCount(migrated.pilot.consumables, 'sup_hp_t1')
    ).toBe(99);
  });
});
