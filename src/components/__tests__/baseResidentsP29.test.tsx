// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { exchangeAtMarket } from '../../engine/nanoMaterial';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseResidentsSection } from '../base/BaseResidentsSection';
import { BaseScreen } from '../base/BaseScreen';
import { MarketExchangeDialog } from '../base/MarketExchangeDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 12000,
    supply: 80,
    score: 20,
    happiness: 72,
    settled: 9000,
    cohorts: [3000],
    unrest: 0,
    settledV1Applied: true,
    traits: [],
    fund: 50000,
    fundWp: 100,
    nmStock: 200,
    lastNmMonth: {
      mined: 45,
      industry: 0,
      loot: 0,
      shared: 0,
      spent: 0,
      sold: 0,
    },
    lastPopMonth: {
      born: 120,
      died: 15,
      arrived: 40,
      left: 10,
    },
    socialFund: 8000,
    campSharePct: 70,
    localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    garrison: { ready: 6, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [
      { id: 'khu_dan_cu', level: 3, doneDay: null, prebuilt: true },
      { id: 'trai_tam_cu', level: 1, doneDay: null, prebuilt: false },
    ],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setRangeValue(el: HTMLInputElement, value: number) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, String(value));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setSelectValue(el: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('P2-9 — Base residents section & MarketExchangeDialog', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    s.resetCampaign();
    s.startCampaign('Commander', 'striker');
    s.setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.buildings = true;
    baseLife.switches.economy = true;
    baseLife.jobs = { ...baseLife.jobs!, enabled: true };
    baseLife.mood = { ...baseLife.mood!, enabled: true };
    baseLife.nano = { ...baseLife.nano!, enabled: true };
    baseLife.camp = { ...baseLife.camp!, enabled: true };

    useGameStore.setState((st) => ({
      adminConfig: { ...st.adminConfig, baseLife },
      screen: 'HANGAR',
      activeTab: 'map',
    }));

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

  function setupAlliedBase(overrides: Partial<BaseLifeState> = {}) {
    const sector = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const life = makeLife(overrides);
    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [sector.id]: {
            ...st.pilot.baseStates[sector.id],
            faction: 'allied',
            underAttack: false,
            life,
          },
        },
      },
      openBaseScreenId: sector.id,
    }));
    return sector;
  }

  it('1) renders "Cư dân" summary text in BaseScreen and opens/closes section', () => {
    setupAlliedBase();
    act(() => {
      root.render(createElement(BaseScreen));
    });

    const toggle = container.querySelector(
      '[data-testid="base-section-toggle-residents"]'
    ) as HTMLButtonElement | null;
    const summary = container.querySelector(
      '[data-testid="base-section-summary-residents"]'
    );
    expect(toggle).not.toBeNull();
    expect(summary?.textContent).toMatch(
      /^Dân [\d.]+\/[\d.]+ · Hài lòng \d+ · Gắn bó \d+% · Thất nghiệp \d+%$/
    );

    act(() => {
      toggle!.click();
    });
    expect(
      container.querySelector('[data-testid="base-residents-section"]')
    ).not.toBeNull();
  });

  it('2) tax slider sets manual tax (with "Thuế rất nặng" warn) and auto button returns to auto', () => {
    const sector = setupAlliedBase();
    const render = () => {
      const st = useGameStore.getState();
      const baseState = st.pilot.baseStates[sector.id];
      act(() => {
        root.render(
          createElement(BaseResidentsSection, {
            sector,
            baseState,
            life: baseState.life!,
            pilot: st.pilot,
            adminConfig: st.adminConfig,
          })
        );
      });
    };

    render();
    const slider = container.querySelector(
      '[data-testid="residents-tax-slider-mining"]'
    ) as HTMLInputElement;
    expect(slider).not.toBeNull();

    act(() => {
      setRangeValue(slider, 90);
    });
    expect(useGameStore.getState().pilot.baseStates[sector.id].life?.tax?.mining).toBe(
      90
    );

    render();
    const warn = container.querySelector(
      '[data-testid="residents-tax-warn-mining"]'
    );
    expect(warn?.textContent).toContain('Thuế rất nặng');

    const autoBtn = container.querySelector(
      '[data-testid="residents-tax-auto-mining"]'
    ) as HTMLButtonElement;
    act(() => {
      autoBtn.click();
    });
    expect(
      useGameStore.getState().pilot.baseStates[sector.id].life?.tax?.mining
    ).toBeUndefined();
  });

  it('3) refugee policy select updates policy to manual and camp line appears only when camp > 0', () => {
    const sector = setupAlliedBase({ camp: undefined });
    const render = () => {
      const st = useGameStore.getState();
      const baseState = st.pilot.baseStates[sector.id];
      act(() => {
        root.render(
          createElement(BaseResidentsSection, {
            sector,
            baseState,
            life: baseState.life!,
            pilot: st.pilot,
            adminConfig: st.adminConfig,
          })
        );
      });
    };

    render();
    act(() => {
      (
        container.querySelector(
          '[data-testid="residents-toggle-refugee"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(
      container.querySelector('[data-testid="residents-refugee-camp-line"]')
    ).toBeNull();

    const select = container.querySelector(
      '[data-testid="residents-refugee-select"]'
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(select, 'nhan_dao');
    });
    const policy =
      useGameStore.getState().pilot.baseStates[sector.id].life?.refugeePolicy;
    expect(policy?.mode).toBe('manual');
    expect(policy?.value).toBe('nhan_dao');

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [sector.id]: {
            ...st.pilot.baseStates[sector.id],
            life: {
              ...st.pilot.baseStates[sector.id].life!,
              camp: { pop: 500, openedDay: 1 },
            },
          },
        },
      },
    }));
    render();
    expect(
      container.querySelector('[data-testid="residents-refugee-camp-line"]')
        ?.textContent
    ).toContain('Trại tị nạn:');
  });

  it('4) MarketExchangeDialog preview equals exchangeAtMarket result and confirm updates base stock only', () => {
    const sector = setupAlliedBase({ nmStock: 100, fund: 10000 });
    const st = useGameStore.getState();
    const initialCredits = st.pilot.credits;
    const worldDay = Math.max(0, Math.floor(st.pilot.worldClock?.worldDay ?? 0));
    const daysPerMonth = Math.max(
      1,
      Math.floor(st.adminConfig.worldTime?.daysPerMonth ?? 30)
    );
    const month = Math.floor(worldDay / daysPerMonth) + 1;

    const expected = exchangeAtMarket(
      st.pilot,
      sector.id,
      'nm',
      'cr',
      10,
      'chi_huy',
      st.adminConfig,
      { worldDay, month, baseType: sector.baseType }
    );
    expect(expected.ok).toBe(true);
    if (!expected.ok) return;

    act(() => {
      root.render(
        createElement(MarketExchangeDialog, {
          isOpen: true,
          onClose: () => {},
          sector,
          life: st.pilot.baseStates[sector.id].life!,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
        })
      );
    });

    const preview = container.querySelector(
      '[data-testid="market-exchange-preview"]'
    )?.textContent;
    expect(preview).toContain(expected.received.toLocaleString('vi-VN'));
    expect(preview).toContain(expected.fee.toLocaleString('vi-VN'));

    const confirmBtn = container.querySelector(
      '[data-testid="market-exchange-confirm-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });

    const after = useGameStore.getState().pilot;
    expect(after.credits).toBe(initialCredits);
    expect(after.baseStates[sector.id].life?.nmStock).toBe(
      expected.pilot.baseStates[sector.id].life?.nmStock
    );
    expect(after.baseStates[sector.id].life?.fund).toBe(
      expected.pilot.baseStates[sector.id].life?.fund
    );
  });

  it('5) enemy base is read-only and has zero interactive controls', () => {
    const sector = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const life = makeLife();
    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [sector.id]: {
            ...st.pilot.baseStates[sector.id],
            faction: 'hostile',
            underAttack: false,
            life,
          },
        },
      },
    }));

    const st = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseResidentsSection, {
          sector,
          baseState: st.pilot.baseStates[sector.id],
          life,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
          isEnemy: true,
          intelLevel: 0,
        })
      );
    });

    expect(
      container.querySelector('[data-testid="residents-enemy-readonly"]')
    ).not.toBeNull();
    expect(container.querySelectorAll('button, input, select').length).toBe(0);
    expect(
      container.querySelector('[data-testid="residents-enemy-security"]')
    ).toBeNull();
  });
});
