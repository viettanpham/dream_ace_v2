// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { CommandResidentsTab } from '../command/CommandResidentsTab';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 60,
    traits: [],
    fund: 50000,
    socialFund: 12000,
    happiness: 72,
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 3, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    buildings: [
      { id: 'khu_dan_cu', level: 2, doneDay: null },
      { id: 'tram_van_tai', level: 2, doneDay: null },
    ],
    missions: [],
    lastUpdateDay: 5,
    lastPopMonth: {
      born: 300,
      died: 100,
      arrived: 50,
      left: 0,
      refugeesIn: 40,
      movedIn: 10,
      movedOut: 0,
    },
    ...overrides,
  };
}

describe('P2-10 — CommandResidentsTab & RelocationOrderDialog', () => {
  let container: HTMLDivElement;
  let root: Root;
  let alliedIds: string[];

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    s.resetCampaign();
    useGameStore.getState().startCampaign('Commander', 'striker');
    useGameStore.getState().setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.buildings = true;
    if (baseLife.transport) baseLife.transport.enabled = true;
    if (baseLife.relocation) baseLife.relocation.enabled = true;

    const nodes = getMapNodes();
    alliedIds = [nodes[0].id, nodes[1].id];

    const baseStates = { ...useGameStore.getState().pilot.baseStates };
    for (const n of nodes) {
      if (baseStates[n.id]?.faction === 'allied') {
        baseStates[n.id] = { ...baseStates[n.id], faction: 'hostile' };
      }
    }
    baseStates[alliedIds[0]] = {
      ...baseStates[alliedIds[0]],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ pop: 10000, socialFund: 12000, happiness: 70 }),
    };
    baseStates[alliedIds[1]] = {
      ...baseStates[alliedIds[1]],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ pop: 8000, socialFund: 8000, happiness: 80 }),
    };

    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
      },
      pilot: {
        ...st.pilot,
        worldClock: { ...st.pilot.worldClock, worldDay: 10 },
        baseStates,
        residents: {
          transit: [
            {
              faction: 'allied',
              from: alliedIds[0],
              to: alliedIds[1],
              count: 250,
              arriveDay: 14,
              kind: 'relocate',
            },
          ],
          reputation: { allied: 45, hostile: 0 },
          orders: [
            {
              id: 'ord_1',
              faction: 'allied',
              from: alliedIds[0],
              to: alliedIds[1],
              legs: [],
              routeDays: 3,
              fleets: 1,
              days: 10,
              daysDone: 2,
              startDay: 8,
              endDay: 18,
              by: 'chi_huy',
              status: 'active',
            },
          ],
          ministryAuto: false,
          log: [
            { day: 8, faction: 'allied', kind: 'settle', sectorId: alliedIds[0], n: 100 },
            { day: 9, faction: 'allied', kind: 'relocate', sectorId: alliedIds[0], otherId: alliedIds[1], n: 250 },
            { day: 9, faction: 'allied', kind: 'refugee', sectorId: alliedIds[1], n: 40 },
            { day: 10, faction: 'allied', kind: 'camp', sectorId: alliedIds[1], n: 20 },
            { day: 10, faction: 'allied', kind: 'policy', sectorId: alliedIds[0], n: 1 },
          ],
        },
      },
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
    vi.restoreAllMocks();
  });

  it('1) renders KPI header and one row per allied base inside CommandView Bases tab', () => {
    act(() => {
      root.render(createElement(CommandView));
    });

    const basesTabBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="command-tab-bases"]'
    )!;
    act(() => {
      basesTabBtn.click();
    });

    const resToggle = container.querySelector<HTMLButtonElement>(
      '[data-testid="command-section-toggle-residents"]'
    )!;
    expect(resToggle).not.toBeNull();
    act(() => {
      resToggle.click();
    });

    expect(
      container.querySelector('[data-testid="residents-kpi-pop"]')?.textContent
    ).toBe('18.000');
    expect(
      container.querySelector('[data-testid="residents-kpi-social-fund"]')?.textContent
    ).toBe('20.000 CR');
    expect(
      container.querySelector('[data-testid="residents-kpi-reputation"]')?.textContent
    ).toBe('45');
    expect(
      container.querySelector('[data-testid="residents-kpi-moving"]')?.textContent
    ).toBe('250');
    expect(
      container.querySelector('[data-testid="residents-kpi-refugees"]')?.textContent
    ).toBe('80');
    expect(
      container.querySelector('[data-testid="residents-kpi-happiness-bar"]')
    ).not.toBeNull();

    const rows = container.querySelectorAll('[data-testid^="residents-base-row-"]');
    expect(rows.length).toBe(2);
    expect(
      container.querySelectorAll('[data-testid^="residents-base-card-"]').length
    ).toBe(2);
  });

  it('2) creating a relocation order shows consent estimate and forwards dialog inputs', () => {
    const spy = vi
      .spyOn(useGameStore.getState(), 'createRelocationOrder')
      .mockReturnValue({
        ok: true,
        pilot: useGameStore.getState().pilot,
      });

    act(() => {
      root.render(createElement(CommandResidentsTab));
    });

    const openBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="residents-create-order-btn"]'
    )!;
    act(() => {
      openBtn.click();
    });

    expect(
      container.querySelector('[data-testid="relocation-order-dialog"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="relocation-consent-estimate"]')?.textContent
    ).toMatch(/Ước tính đồng thuận: \d+%/);

    const fleetsInput = container.querySelector<HTMLInputElement>(
      '[data-testid="relocation-fleets-input"]'
    )!;
    const daysInput = container.querySelector<HTMLInputElement>(
      '[data-testid="relocation-days-input"]'
    )!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )!.set!;
      setter.call(fleetsInput, '2');
      fleetsInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(daysInput, '12');
      daysInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const form = container.querySelector<HTMLFormElement>(
      '[data-testid="relocation-order-dialog"] form'
    )!;
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(spy).toHaveBeenCalledWith(alliedIds[0], alliedIds[1], 2, 12);
    expect(
      container.querySelector('[data-testid="relocation-order-dialog"]')
    ).toBeNull();
  });

  it('3) clicking [Hủy] cancels an active relocation order', () => {
    act(() => {
      root.render(createElement(CommandResidentsTab));
    });

    const cancelBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="residents-order-cancel-ord_1"]'
    )!;
    expect(cancelBtn).not.toBeNull();
    act(() => {
      cancelBtn.click();
    });

    const updated = useGameStore
      .getState()
      .pilot.residents?.orders?.find((o) => o.id === 'ord_1');
    expect(updated?.status).toBe('cancelled');
  });

  it('4) residents log filter chips filter entries by kind', () => {
    act(() => {
      root.render(createElement(CommandResidentsTab));
    });

    expect(
      container.querySelectorAll('[data-testid^="residents-log-row-"]').length
    ).toBe(5);

    const refugeeChip = container.querySelector<HTMLButtonElement>(
      '[data-testid="residents-log-chip-refugee"]'
    )!;
    act(() => {
      refugeeChip.click();
    });
    expect(
      container.querySelectorAll('[data-testid^="residents-log-row-"]').length
    ).toBe(1);
    expect(
      container.querySelector('[data-testid="residents-log-row-0"]')?.textContent
    ).toContain('Tị nạn');

    const policyChip = container.querySelector<HTMLButtonElement>(
      '[data-testid="residents-log-chip-policy"]'
    )!;
    act(() => {
      policyChip.click();
    });
    expect(
      container.querySelectorAll('[data-testid^="residents-log-row-"]').length
    ).toBe(1);
    expect(
      container.querySelector('[data-testid="residents-log-row-0"]')?.textContent
    ).toContain('Chính sách');
  });
});
