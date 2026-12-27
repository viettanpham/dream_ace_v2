// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodeById } from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { canBuild } from '../../engine/baseBuildingsEngine';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseBuildingsTab } from '../base/BaseBuildingsTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 15000,
    supply: 80,
    score: 60,
    traits: [],
    fund: 500000,
    fundWp: 0,
    nmStock: 100000,
    mkFloor: 2,
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 3, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    buildings: [
      { id: 'ben_tau', level: 3, doneDay: null },
      { id: 'mo_rong', level: 2, doneDay: null },
      { id: 'nha_may_cong_nghiep', level: 1, doneDay: null },
    ],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function renderTab(container: HTMLDivElement, root: Root, sectorId = 'aegis_relay') {
  const st = useGameStore.getState();
  const sector = getMapNodeById(sectorId)!;
  const baseState = st.pilot.baseStates[sectorId];
  act(() => {
    root.render(
      createElement(BaseBuildingsTab, {
        sector,
        baseState,
        life: baseState.life!,
        pilot: st.pilot,
        adminConfig: st.adminConfig,
      })
    );
  });
}

describe('P2-8 — BaseBuildingsTab v2 & BuildingCard', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    s.resetCampaign();
    useGameStore.getState().startCampaign('Commander', 'striker');
    useGameStore.getState().setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    baseLife.switches.buildings = true;
    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
      },
      pilot: {
        ...st.pilot,
        nationWp: 0,
        warPoints: 500,
        worldClock: {
          ...st.pilot.worldClock,
          worldDay: 10,
        },
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            faction: 'allied',
            life: makeLife(),
          },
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
  });

  it('1) category filter chips filter displayed building cards and header shows base level & MK', () => {
    renderTab(container, root);

    expect(
      container.querySelector('[data-testid="buildings-base-level-mk"]')?.textContent
    ).toContain('MK-');
    expect(
      container.querySelector('[data-testid="building-card-ben_tau"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="building-card-nha_may_cong_nghiep"]')
    ).not.toBeNull();

    const ecoChip = container.querySelector<HTMLButtonElement>(
      '[data-testid="buildings-chip-economy"]'
    )!;
    act(() => {
      ecoChip.click();
    });
    expect(
      container.querySelector('[data-testid="building-card-nha_may_cong_nghiep"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="building-card-ben_tau"]')
    ).toBeNull();

    const allChip = container.querySelector<HTMLButtonElement>(
      '[data-testid="buildings-chip-all"]'
    )!;
    act(() => {
      allChip.click();
    });
    expect(
      container.querySelector('[data-testid="building-card-ben_tau"]')
    ).not.toBeNull();
  });

  it('2) Nâng bậc card shows Lv/max · Bậc I, button [Nâng bậc], and non-zero NM/WP costs', () => {
    const st = useGameStore.getState();
    const sector = getMapNodeById('aegis_relay')!;
    const life = st.pilot.baseStates.aegis_relay.life!;
    const check = canBuild(life, 'ben_tau', st.adminConfig.baseLife!, 10, {
      baseType: sector.baseType,
      faction: 'allied',
      payer: 'base',
      nationWp: 1000,
      nmStock: 100000,
    });
    expect(check.isBacStep).toBe(true);
    expect(check.wpCost).toBeGreaterThan(0);

    renderTab(container, root);

    expect(
      container.querySelector('[data-testid="building-bac-badge-ben_tau"]')?.textContent
    ).toContain('Lv 3/');
    expect(
      container.querySelector('[data-testid="building-bac-badge-ben_tau"]')?.textContent
    ).toContain('Bậc I');
    expect(
      container.querySelector('[data-testid="building-upgrade-btn-ben_tau"]')?.textContent
    ).toBe('Nâng bậc');

    const costText =
      container.querySelector('[data-testid="building-cost-ben_tau"]')?.textContent ?? '';
    expect(costText).toContain('CR ');
    expect(costText).toContain('WP ');
    if (check.nmCost > 0) {
      expect(costText).toContain('NM ');
    }
  });

  it('3) locked card disables action button and displays the reason in words', () => {
    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        nationWp: 0,
        warPoints: 0,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            life: makeLife({
              mkFloor: 0,
              buildings: [
                { id: 'ben_tau', level: 3, doneDay: null },
              ],
            }),
          },
        },
      },
    }));

    renderTab(container, root);

    const btn = container.querySelector<HTMLButtonElement>(
      '[data-testid="building-upgrade-btn-ben_tau"]'
    )!;
    const reason = container.querySelector(
      '[data-testid="building-upgrade-reason-ben_tau"]'
    );
    expect(btn.disabled).toBe(true);
    expect(reason).not.toBeNull();
    expect(reason!.textContent!.length).toBeGreaterThan(5);
  });

  it('4) WP shortfall confirm dialog pays exact missing WP from commander warPoints', () => {
    const stBefore = useGameStore.getState();
    const sector = getMapNodeById('aegis_relay')!;
    const life = stBefore.pilot.baseStates.aegis_relay.life!;
    const check = canBuild(life, 'ben_tau', stBefore.adminConfig.baseLife!, 10, {
      baseType: sector.baseType,
      faction: 'allied',
      payer: 'base',
      nationWp: 0,
      nmStock: 100000,
    });
    expect(check.wpCost).toBeGreaterThan(0);

    const baseWp = Math.max(0, check.wpCost - 10);
    const nationWp = 4;
    const expectedShortfall = check.wpCost - baseWp - nationWp;
    const startCmdrWp = 100;

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        nationWp,
        warPoints: startCmdrWp,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            life: makeLife({ fundWp: baseWp }),
          },
        },
      },
    }));

    renderTab(container, root);

    const upgradeBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="building-upgrade-btn-ben_tau"]'
    )!;
    expect(upgradeBtn.disabled).toBe(false);
    act(() => {
      upgradeBtn.click();
    });

    const dialog = container.querySelector('[data-testid="buildings-wp-confirm-dialog"]');
    expect(dialog).not.toBeNull();
    expect(
      container.querySelector('[data-testid="buildings-wp-confirm-message"]')?.textContent
    ).toBe(`Thiếu ${expectedShortfall.toLocaleString('vi-VN')} WP, dùng WP của chỉ huy?`);

    const yesBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="buildings-wp-confirm-yes"]'
    )!;
    act(() => {
      yesBtn.click();
    });

    const stAfter = useGameStore.getState();
    expect(stAfter.pilot.warPoints).toBe(startCmdrWp - expectedShortfall);
    expect(stAfter.pilot.nationWp).toBe(0);
    expect(stAfter.pilot.baseStates.aegis_relay.life!.fundWp).toBe(0);
    const benTau = stAfter.pilot.baseStates.aegis_relay.life!.buildings.find(
      (b) => b.id === 'ben_tau'
    )!;
    expect(benTau.doneDay).not.toBeNull();
    expect(benTau.buildWpCommanderPaid).toBe(expectedShortfall);
  });

  it('5) cancelling WP shortfall confirm changes nothing', () => {
    const startCmdrWp = 100;
    const startNationWp = 0;
    const startBaseWp = 0;

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        nationWp: startNationWp,
        warPoints: startCmdrWp,
        baseStates: {
          ...st.pilot.baseStates,
          aegis_relay: {
            ...st.pilot.baseStates.aegis_relay,
            life: makeLife({ fundWp: startBaseWp }),
          },
        },
      },
    }));

    renderTab(container, root);

    const upgradeBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="building-upgrade-btn-ben_tau"]'
    )!;
    act(() => {
      upgradeBtn.click();
    });
    expect(
      container.querySelector('[data-testid="buildings-wp-confirm-dialog"]')
    ).not.toBeNull();

    const cancelBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="buildings-wp-confirm-cancel"]'
    )!;
    act(() => {
      cancelBtn.click();
    });

    expect(
      container.querySelector('[data-testid="buildings-wp-confirm-dialog"]')
    ).toBeNull();

    const stAfter = useGameStore.getState();
    expect(stAfter.pilot.warPoints).toBe(startCmdrWp);
    expect(stAfter.pilot.nationWp).toBe(startNationWp);
    expect(stAfter.pilot.baseStates.aegis_relay.life!.fundWp).toBe(startBaseWp);
    const benTau = stAfter.pilot.baseStates.aegis_relay.life!.buildings.find(
      (b) => b.id === 'ben_tau'
    )!;
    expect(benTau.doneDay).toBeNull();
    expect(benTau.buildWpCommanderPaid).toBeUndefined();
  });
});
