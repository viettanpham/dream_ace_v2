// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tryAutoRefillBaseGarrison } from '../../engine/baseEconomy';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseScreen } from '../base/BaseScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLifeState(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3, // Tier 3 cap = 8
    pop: 12000,
    supply: 70,
    score: 32,
    traits: [],
    fund: 8500,
    garrison: { ready: 4, damagedUntil: [8, 10] }, // 6/8 occupied
    support: { ready: 1, damagedUntil: [] },
    buildings: [
      { id: 'mo_rong', level: 10, doneDay: null },
      { id: 'ben_gear_du_phong', level: 10, doneDay: null },
    ],
    lastUpdateDay: 5,
    ...overrides,
  };
}

function setBaseLifeSwitches(opts: {
  life?: boolean;
  garrison?: boolean;
  economy?: boolean;
  buildings?: boolean;
  autoRefill?: boolean;
  recruitCost?: number;
  supportHireCost?: number;
  buyCostPer10?: number;
} = {}): void {
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = opts.life ?? true;
  baseLife.switches.garrison = opts.garrison ?? true;
  baseLife.switches.economy = opts.economy ?? true;
  baseLife.switches.buildings = opts.buildings ?? true;
  if (opts.autoRefill !== undefined) {
    baseLife.garrison.autoRefill = opts.autoRefill;
  }
  if (opts.recruitCost !== undefined) {
    baseLife.garrison.recruitCost = opts.recruitCost;
  }
  if (opts.supportHireCost !== undefined) {
    baseLife.garrison.supportHireCost = opts.supportHireCost;
  }
  if (opts.buyCostPer10 !== undefined) {
    baseLife.supply.buyCostPer10 = opts.buyCostPer10;
  }
  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      baseLife,
    },
  }));
}

function openForcesTabForAegis(
  lifeOverrides: Partial<BaseLifeState> = {},
  extraPilot: { credits?: number; worldDay?: number; gearLevel?: number } = {}
): void {
  const state = useGameStore.getState();
  const activeGearId = state.pilot.activeGearId;
  useGameStore.setState((s) => ({
    pilot: {
      ...s.pilot,
      credits: extraPilot.credits ?? 5000,
      worldClock: {
        ...s.pilot.worldClock,
        worldDay: extraPilot.worldDay ?? 5,
      },
      gears: {
        ...s.pilot.gears,
        [activeGearId]: {
          ...s.pilot.gears[activeGearId],
          level: extraPilot.gearLevel ?? 6,
        },
      },
      baseStates: {
        ...s.pilot.baseStates,
        aegis_relay: {
          ...s.pilot.baseStates.aegis_relay,
          faction: 'allied',
          life: makeLifeState(lifeOverrides),
        },
      },
    },
    openBaseScreenId: 'aegis_relay',
  }));
}

function ensureSectionOpen(container: HTMLElement, sectionId: string): void {
  const toggle = container.querySelector(
    `[data-testid="base-section-toggle-${sectionId}"]`
  ) as HTMLButtonElement | null;
  expect(toggle).not.toBeNull();
  if (toggle && toggle.getAttribute('aria-expanded') !== 'true') {
    act(() => {
      toggle.click();
    });
  }
}

describe('TASK LIFE-7b — BaseScreen "Quân" tab', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setActiveTab('map');
    setBaseLifeSwitches();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1) rows reflect ready / damaged / empty slots with "Đang sửa · còn N ngày" and gate support section on finished doanh_trai', () => {
    act(() => {
      openForcesTabForAegis(
        {
          tier: 3,
          garrison: { ready: 4, damagedUntil: [8, 10] }, // worldDay 5 -> 3 ngày, 5 ngày; 2 empty
          buildings: [
            { id: 'mo_rong', level: 10, doneDay: null },
            { id: 'ben_gear_du_phong', level: 10, doneDay: null },
          ], // no doanh_trai yet
        },
        { worldDay: 5, gearLevel: 6 } // level = max(1, 6 - 2 + 3) = 7
      );
      root.render(createElement(BaseScreen));
    });

    const forcesToggle = container.querySelector(
      '[data-testid="base-section-toggle-forces"]'
    ) as HTMLButtonElement | null;
    expect(forcesToggle?.textContent).toContain('Lực lượng');
    ensureSectionOpen(container, 'forces');

    expect(
      container.querySelector('[data-testid="forces-garrison-heading"]')?.textContent
    ).toBe('Đồn trú 6/8');
    expect(container.querySelector('[data-testid="forces-support-section"]')).toBeNull();

    const slots = Array.from(
      container.querySelectorAll('[data-testid^="forces-garrison-slot-"]')
    );
    expect(slots.length).toBe(8);
    expect(slots[0].textContent).toContain('Lv.7');
    expect(slots[0].textContent).toContain('Sẵn sàng');
    expect(slots[4].textContent).toContain('Đang sửa · còn 3 ngày');
    expect(slots[5].textContent).toContain('Đang sửa · còn 5 ngày');
    expect(slots[6].textContent).toContain('Trống');
    expect(slots[7].textContent).toContain('Trống');

    // Finished doanh_trai level 1 unlocks support section with 2 slots
    act(() => {
      openForcesTabForAegis(
        {
          tier: 3,
          support: { ready: 1, damagedUntil: [] },
          buildings: [
            { id: 'doanh_trai', level: 1, doneDay: null },
            { id: 'mo_rong', level: 10, doneDay: null },
            { id: 'ben_gear_du_phong', level: 9, doneDay: null },
          ],
        },
        { worldDay: 5, gearLevel: 6 }
      );
    });
    expect(
      container.querySelector('[data-testid="forces-support-heading"]')?.textContent
    ).toBe('Lực lượng hỗ trợ 1/2');
    const supSlots = Array.from(
      container.querySelectorAll('[data-testid^="forces-support-slot-"]')
    );
    expect(supSlots.length).toBe(2);
    expect(supSlots[0].textContent).toContain('Sẵn sàng');
    expect(supSlots[1].textContent).toContain('Trống');
  });

  it('2) shows disabled reason texts for cap, money, crew, and switch off, and toggles per-base autoRefill override', () => {
    act(() => {
      openForcesTabForAegis(
        {
          tier: 3,
          pop: 12000,
          supply: 100,
          fund: 100,
          garrison: { ready: 8, damagedUntil: [] },
        },
        { credits: 100 }
      );
      root.render(createElement(BaseScreen));
    });
    ensureSectionOpen(container, 'forces');

    // Cap reached + supply full
    expect(
      container.querySelector('[data-testid="forces-recruit-disabled-reason"]')?.textContent
    ).toBe('Đủ biên chế');
    expect(
      container.querySelector('[data-testid="forces-supply-disabled-reason"]')?.textContent
    ).toBe('Tiếp tế đã đầy 100%');

    // Insufficient crew (pop 200 with 4 ready garrison using 4 * 50 = 200 pop -> 0 free)
    act(() => {
      openForcesTabForAegis(
        {
          tier: 3,
          pop: 200,
          supply: 70,
          fund: 8500,
          garrison: { ready: 4, damagedUntil: [] },
        },
        { credits: 5000 }
      );
    });
    expect(
      container.querySelector('[data-testid="forces-recruit-disabled-reason"]')?.textContent
    ).toContain('Thiếu nhân lực');

    // Insufficient money (both base fund & commander credits below recruitCost)
    act(() => {
      openForcesTabForAegis(
        {
          tier: 3,
          pop: 12000,
          supply: 70,
          fund: 100,
          garrison: { ready: 4, damagedUntil: [] },
        },
        { credits: 100 }
      );
    });
    expect(
      container.querySelector('[data-testid="forces-recruit-disabled-reason"]')?.textContent
    ).toBe('Không đủ tiền');
    expect(
      container.querySelector('[data-testid="forces-supply-disabled-reason"]')?.textContent
    ).toBe('Không đủ tiền');

    // Switch off
    act(() => {
      setBaseLifeSwitches({ economy: false, garrison: false });
    });
    expect(
      container.querySelector('[data-testid="forces-recruit-disabled-reason"]')?.textContent
    ).toBe('Chưa bật kinh tế căn cứ');
    expect(
      container.querySelector('[data-testid="forces-supply-disabled-reason"]')?.textContent
    ).toBe('Chưa bật kinh tế căn cứ');

    // Per-base autoRefill switch overrides admin config
    act(() => {
      setBaseLifeSwitches({ economy: true, garrison: true, autoRefill: true });
      openForcesTabForAegis({ garrison: { ready: 4, damagedUntil: [] }, fund: 5000 });
    });
    const toggleBtn = container.querySelector(
      '[data-testid="forces-auto-refill-toggle"]'
    ) as HTMLButtonElement;
    expect(toggleBtn.getAttribute('aria-checked')).toBe('true');

    act(() => {
      toggleBtn.click();
    });
    const updatedLife = useGameStore.getState().pilot.baseStates.aegis_relay.life!;
    expect(updatedLife.autoRefill).toBe(false);
    expect(toggleBtn.getAttribute('aria-checked')).toBe('false');

    // Engine respects per-base false override even when Admin config autoRefill is true
    const cfg = useGameStore.getState().adminConfig.baseLife!;
    const afterRefillBlocked = tryAutoRefillBaseGarrison(
      updatedLife,
      'relay',
      true,
      cfg.garrison.refillEveryDays,
      cfg
    );
    expect(afterRefillBlocked.garrison.ready).toBe(4);
  });

  it('3) buttons use config prices, call store actions with right payer & amount, and render one-line result', () => {
    act(() => {
      setBaseLifeSwitches({
        recruitCost: 1800,
        supportHireCost: 1200,
        buyCostPer10: 400,
      });
      openForcesTabForAegis(
        {
          tier: 3,
          pop: 12000,
          supply: 70,
          fund: 8500,
          garrison: { ready: 4, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [
            { id: 'doanh_trai', level: 2, doneDay: null },
            { id: 'mo_rong', level: 10, doneDay: null },
            { id: 'ben_gear_du_phong', level: 8, doneDay: null },
          ],
        },
        { credits: 6000 }
      );
    });

    const spyRecruit = vi.spyOn(useGameStore.getState(), 'recruitGarrison');
    const spyHire = vi.spyOn(useGameStore.getState(), 'hireSupport');
    const spySupply = vi.spyOn(useGameStore.getState(), 'buyBaseSupply');

    act(() => {
      root.render(createElement(BaseScreen));
    });
    ensureSectionOpen(container, 'forces');

    // Config-driven button prices
    expect(
      container.querySelector('[data-testid="forces-recruit-base-btn"]')?.textContent
    ).toContain('1.800 CR');
    expect(
      container.querySelector('[data-testid="forces-support-base-btn"]')?.textContent
    ).toContain('1.200 CR');
    expect(
      container.querySelector('[data-testid="forces-supply-base-btn"]')?.textContent
    ).toContain('400 CR');

    // Click recruit (base), hireSupport (commander), buyBaseSupply (base)
    act(() => {
      (
        container.querySelector(
          '[data-testid="forces-recruit-base-btn"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(spyRecruit).toHaveBeenCalledWith('aegis_relay', 'base');
    expect(
      container.querySelector('[data-testid="forces-recruit-result"]')?.textContent
    ).toBe('Đã tuyển 1 GEAR');

    act(() => {
      (
        container.querySelector(
          '[data-testid="forces-support-cmd-btn"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(spyHire).toHaveBeenCalledWith('aegis_relay', 'commander');
    expect(
      container.querySelector('[data-testid="forces-support-result"]')?.textContent
    ).toBe('Đã thuê 1 GEAR hỗ trợ');

    act(() => {
      (
        container.querySelector(
          '[data-testid="forces-supply-base-btn"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(spySupply).toHaveBeenCalledWith('aegis_relay', 'base', 1);
    expect(
      container.querySelector('[data-testid="forces-supply-result"]')?.textContent
    ).toBe('Đã mua +10% tiếp tế');
    expect(
      container.querySelector('[data-testid="forces-supply-heading"]')?.textContent
    ).toBe('Tiếp tế 80%');
  });
});
