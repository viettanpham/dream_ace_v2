// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateItemInstance } from '../../engine/equipment';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { ItemInstance } from '../../types/game';
import { GearSlotTile } from '../GearSlotTile';
import { GearView } from '../GearView';
import { GearSocketRow } from '../ModuleSocketList';
import { SupplyLoadoutBar } from '../SupplyLoadoutBar';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function makeModule(instanceId: string, templateId: string): ItemInstance {
  const inst = generateItemInstance(
    {
      templateId,
      tier: 2,
      rarity: 'rare',
      requiredLevel: 1,
      rollQuality: 78,
    },
    () => 0.5
  );
  return {
    ...inst,
    instanceId,
    rarity: 'rare',
    locked: false,
    favorited: false,
    isStarter: false,
    isNew: false,
    obtainedAt: 1700000000000,
  };
}

function makeWeapon(overrides: Partial<ItemInstance> = {}): ItemInstance {
  return {
    instanceId: 'inst_ux2_wpn',
    templateId: 'mw_plasma_repeater',
    slot: 'main_weapon',
    rarity: 'epic',
    tier: 3,
    requiredLevel: 12,
    classRestriction: null,
    rollQuality: 88,
    rolledBaseStats: { attack: 22 },
    affixes: [],
    suffixId: null,
    price: 540,
    enchantLevel: 2,
    locked: false,
    favorited: false,
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  useGameStore.setState({
    ...createFreshCampaignState('PilotUx2', 'striker'),
    language: 'vi',
  });
  useGameStore.getState().startCampaign('PilotUx2', 'striker');
  useGameStore.getState().setLanguage('vi');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
});

describe('TASK GEAR-UX-2 — GEAR visual upgrade', () => {
  it('1) SupplyLoadoutBar card shows top-left tier badge, bottom-right x-quantity, and name without trailing tier', () => {
    useGameStore.setState((s) => ({
      ...s,
      adminConfig: { ...s.adminConfig, supplyLoadoutSlots: 4 },
      pilot: {
        ...s.pilot,
        consumables: [
          {
            id: 'sup_ux2_hp',
            kind: 'battle_supply',
            templateId: 'sup_hp_t1',
            quantity: 99,
          },
          {
            id: 'sup_ux2_shd',
            kind: 'battle_supply',
            templateId: 'sup_shield_t4',
            quantity: 12,
          },
        ],
        gears: {
          ...s.pilot.gears,
          striker: {
            ...s.pilot.gears.striker,
            level: 25,
            supplyLoadout: ['sup_hp_t1', 'sup_shield_t4'],
          },
        },
      },
    }));

    const gear = useGameStore.getState().pilot.gears.striker;
    act(() => {
      root!.render(createElement(SupplyLoadoutBar, { variant: 'desktop', gear }));
    });

    const badge0 = container!.querySelector(
      '[data-testid="supply-tier-badge-desktop-0"]'
    ) as HTMLElement;
    const qty0 = container!.querySelector(
      '[data-testid="supply-qty-desktop-0"]'
    ) as HTMLElement;
    const slot0 = container!.querySelector(
      '[data-testid="supply-slot-desktop-0"]'
    ) as HTMLElement;
    expect(badge0?.textContent).toBe('T1');
    expect(badge0?.className).toContain('slate');
    expect(qty0?.textContent).toBe('x99');
    expect(slot0?.textContent).toContain('Sửa chữa');
    expect(slot0?.textContent).not.toContain('Sửa chữa T1');

    const badge1 = container!.querySelector(
      '[data-testid="supply-tier-badge-desktop-1"]'
    ) as HTMLElement;
    const qty1 = container!.querySelector(
      '[data-testid="supply-qty-desktop-1"]'
    ) as HTMLElement;
    expect(badge1?.textContent).toBe('T4');
    expect(badge1?.className).toContain('purple');
    expect(qty1?.textContent).toBe('x12');
  });

  it('2) GearSocketRow shows tier badge + stat line for mounted module and dashed + "Trống" for empty unlocked socket', () => {
    const atkMod = makeModule('mod_ux2_1', 'mod_stat_attack_t2');
    useGameStore.setState((s) => ({
      ...s,
      adminConfig: { ...s.adminConfig, extenderLevelsPerSocket: 10 },
      pilot: {
        ...s.pilot,
        inventory: [...s.pilot.inventory, atkMod],
        gears: {
          ...s.pilot.gears,
          striker: {
            ...s.pilot.gears.striker,
            level: 20,
            extenders: ['mod_ux2_1', null, null, null, null],
          },
        },
      },
    }));

    act(() => {
      root!.render(createElement(GearSocketRow, { onSelectSocket: () => {} }));
    });

    const tile1 = container!.querySelector(
      '[data-testid="gear-socket-tile-1"]'
    ) as HTMLElement;
    const tier1 = container!.querySelector(
      '[data-testid="gear-socket-tier-1"]'
    ) as HTMLElement;
    const stat1 = container!.querySelector(
      '[data-testid="gear-socket-stat-1"]'
    ) as HTMLElement;
    expect(tile1.className).toContain('border-sky-500/60');
    expect(tier1?.textContent).toBe('T2');
    expect(stat1).not.toBeNull();
    expect(stat1.textContent?.trim().length).toBeGreaterThan(0);

    const tile2 = container!.querySelector(
      '[data-testid="gear-socket-tile-2"]'
    ) as HTMLElement;
    expect(tile2.className).toContain('border-dashed');
    expect(tile2.textContent).toContain('+');
    expect(tile2.textContent).toContain('Trống');
  });

  it('3) GearSlotTile desktop empty shows dashed + "Trống"; filled shows tier badge, 2-line name, %, and selected ring', () => {
    const inst = makeWeapon();

    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(GearSlotTile, {
            slotKey: 'radar',
            label: 'Ra-đa',
            emptyLabel: 'Trống',
            variant: 'desktop',
          }),
          createElement(GearSlotTile, {
            slotKey: 'main_weapon',
            label: 'Chính',
            instance: inst,
            itemName: 'Súng Plasma Phóng Xạ Cực Mạnh',
            selected: true,
            variant: 'desktop',
          })
        )
      );
    });

    const emptyTile = container!.querySelector(
      '[data-testid="gear-slot-tile-desktop-radar"]'
    ) as HTMLElement;
    expect(emptyTile.className).toContain('border-dashed');
    expect(emptyTile.textContent).toContain('Trống');

    const filledTile = container!.querySelector(
      '[data-testid="gear-slot-tile-desktop-main_weapon"]'
    ) as HTMLElement;
    expect(filledTile.className).toContain('ring-2');
    expect(
      container!.querySelector('[data-testid="gear-slot-tier-main_weapon"]')
        ?.textContent
    ).toBe('T3');
    const nameEl = container!.querySelector(
      '[data-testid="gear-slot-name-main_weapon"]'
    ) as HTMLElement;
    expect(nameEl.className).toContain('line-clamp-2');
    expect(nameEl.textContent).toContain('Súng Plasma Phóng Xạ Cực Mạnh');
    expect(filledTile.textContent).toContain('Chính');
    expect(filledTile.textContent).toContain('88%');
  });

  it('4) GearView desktop collapses Ext 1-5 into one thin tile and puts gear-stats-bar inside center showcase before SupplyLoadoutBar', () => {
    act(() => {
      root!.render(createElement(GearView));
    });

    const collapsedExt = container!.querySelector(
      '[data-testid="gear-ext-locked-collapsed"]'
    ) as HTMLElement;
    expect(collapsedExt).not.toBeNull();
    expect(collapsedExt.textContent).toBe('Ext 1-5 · Sắp có');

    const railLeft = container!.querySelector(
      '[data-testid="gear-rail-left"]'
    ) as HTMLElement;
    const railRight = container!.querySelector(
      '[data-testid="gear-rail-right"]'
    ) as HTMLElement;
    expect(railLeft.querySelectorAll('[data-slot-key]')).toHaveLength(4);
    expect(railRight.querySelectorAll('[data-slot-key]')).toHaveLength(3);

    const statsBar = container!.querySelector(
      '[data-testid="gear-stats-bar"]'
    ) as HTMLElement;
    const supplyDesktop = container!.querySelector(
      '[data-testid="supply-loadout-bar-desktop"]'
    ) as HTMLElement;
    expect(statsBar).not.toBeNull();
    expect(supplyDesktop).not.toBeNull();

    // GEAR-UI-2a: single full-width gear-stats-bar sits above gear-paper-doll and SupplyLoadoutBar
    const paperDoll = container!.querySelector(
      '[data-testid="gear-paper-doll"]'
    ) as HTMLElement;
    expect(paperDoll).not.toBeNull();
    expect(
      Boolean(
        statsBar.compareDocumentPosition(paperDoll) &
          Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
    expect(
      Boolean(
        statsBar.compareDocumentPosition(supplyDesktop) &
          Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
  });
});
