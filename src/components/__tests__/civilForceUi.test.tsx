// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { initBaseLife } from '../../engine/baseLife';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { BaseCivilForceSection } from '../base/BaseCivilForceSection';
import { CommandFreelancerBlock } from '../command/CommandFreelancerBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let prevPilot: PilotAccount | null = null;
let prevAdmin: AdminConfig | null = null;

function mount(node: React.ReactElement) {
  if (root) {
    act(() => {
      root!.unmount();
    });
  }
  if (!container) {
    container = document.createElement('div');
    document.body.appendChild(container);
  }
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
}

function seedTwoAlliedBases(): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const fresh = createFreshCampaignState('Commander');
  const adminConfig = createDefaultAdminConfig();
  const initialized = initBaseLife(fresh.pilot);
  const alliedIds = new Set(['aegis_relay', 'border_outpost']);
  const nextStates = { ...initialized.baseStates };
  for (const node of getMapNodes()) {
    const bs = nextStates[node.id];
    if (!bs?.life) continue;
    nextStates[node.id] = {
      ...bs,
      faction: alliedIds.has(node.id) ? 'allied' : 'hostile',
      life: {
        ...bs.life,
        fund: node.id === 'border_outpost' ? 0 : 15000, // border_outpost has 0 fund so transfer consent refuses!
        security: 25,
        buildings: [
          ...bs.life.buildings.filter((b) => b.id !== 'doanh_trai'),
          { id: 'doanh_trai', level: 4, doneDay: null },
        ],
        freelancers: {
          idle: node.id === 'aegis_relay' ? 3 : 1,
          contracted: node.id === 'aegis_relay' ? 4 : 1,
          onMission: 0,
          wageMode: 'auto',
          autoRecruit: true,
          monthlyMissionHires: 0,
          unpaidMonths: 0,
          migratedFromSupport: true,
        },
        support: { ...bs.life.support, ready: 0 },
      },
    };
  }
  const pilot: PilotAccount = {
    ...initialized,
    baseStates: nextStates,
    worldClock: { ...initialized.worldClock, worldDay: 15 },
    civilForce: {
      openings: [
        {
          id: 'cvo_seed_1',
          sectorId: 'aegis_relay',
          faction: 'allied',
          needCount: 3,
          wageMonth: 180,
          postedBy: 'commander',
          createdDay: 12,
        },
      ],
      transit: [],
    },
  };
  return { pilot, adminConfig };
}

beforeEach(() => {
  const state = useGameStore.getState();
  prevPilot = state.pilot;
  prevAdmin = state.adminConfig;
  const { pilot, adminConfig } = seedTwoAlliedBases();
  useGameStore.setState({ pilot, adminConfig });
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
    container = null;
  }
  if (prevPilot && prevAdmin) {
    useGameStore.setState({ pilot: prevPilot, adminConfig: prevAdmin });
  }
});

describe('TASK FX-CV-FREE-ALL PART D — Civil Force UI', () => {
  it('1) Freelancer block renders totals, active openings, and one row per allied base', () => {
    mount(createElement(CommandFreelancerBlock, { defaultOpen: true }));
    expect(container!.querySelector('[data-testid="freelancer-totals"]')).not.toBeNull();
    // Total contracted = 4 + 1 = 5; idle = 3 + 1 = 4
    expect(container!.textContent).toContain('5');
    expect(container!.textContent).toContain('4');
    // Seeded opening rendered
    expect(
      container!.querySelector('[data-testid="freelancer-opening-cvo_seed_1"]')
    ).not.toBeNull();
    // One row per allied base (aegis_relay & border_outpost)
    expect(
      container!.querySelector('[data-testid="freelancer-base-row-aegis_relay"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="freelancer-base-row-border_outpost"]')
    ).not.toBeNull();
  });

  it('2) Post opening dialog calls engine and adds a new opening to store', () => {
    mount(createElement(CommandFreelancerBlock, { defaultOpen: true }));
    const openBtn = container!.querySelector(
      '[data-testid="freelancer-post-opening-btn"]'
    ) as HTMLButtonElement;
    expect(openBtn).not.toBeNull();
    act(() => {
      openBtn.click();
    });
    const dialog = container!.querySelector(
      '[data-testid="freelancer-post-dialog"]'
    );
    expect(dialog).not.toBeNull();
    const confirmBtn = container!.querySelector(
      '[data-testid="freelancer-post-confirm-btn"]'
    ) as HTMLButtonElement;
    const beforeCount =
      useGameStore.getState().pilot.civilForce?.openings.length ?? 0;
    act(() => {
      confirmBtn.click();
    });
    const afterCount =
      useGameStore.getState().pilot.civilForce?.openings.length ?? 0;
    expect(afterCount).toBe(beforeCount + 1);
  });

  it('3) Transfer dialog confirm button is disabled when one base refuses', () => {
    mount(createElement(CommandFreelancerBlock, { defaultOpen: true }));
    const transferBtn = container!.querySelector(
      '[data-testid="freelancer-transfer-open-btn"]'
    ) as HTMLButtonElement;
    expect(transferBtn).not.toBeNull();
    act(() => {
      transferBtn.click();
    });
    const confirmBtn = container!.querySelector(
      '[data-testid="freelancer-transfer-confirm-btn"]'
    ) as HTMLButtonElement;
    expect(confirmBtn).not.toBeNull();
    // border_outpost has fund = 0 -> receiver refuses -> confirm button MUST be disabled
    expect(confirmBtn.disabled).toBe(true);
    expect(
      container!.querySelector('[data-testid="freelancer-consent-from"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="freelancer-consent-to"]')
    ).not.toBeNull();
  });

  it('4) Base civil force section switches wage between auto and manual slider', () => {
    mount(createElement(BaseCivilForceSection, { sectorId: 'aegis_relay' }));
    // Starts in auto mode -> no manual slider
    expect(
      container!.querySelector('[data-testid="base-civil-wage-slider"]')
    ).toBeNull();

    // Switch to manual
    const manualBtn = container!.querySelector(
      '[data-testid="base-civil-wage-manual-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      manualBtn.click();
    });
    const slider = container!.querySelector(
      '[data-testid="base-civil-wage-slider"]'
    ) as HTMLInputElement;
    expect(slider).not.toBeNull();
    expect(
      useGameStore.getState().pilot.baseStates['aegis_relay'].life?.freelancers
        ?.wageMode
    ).toBe('manual');

    // Switch back to auto
    const autoBtn = container!.querySelector(
      '[data-testid="base-civil-wage-auto-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      autoBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="base-civil-wage-slider"]')
    ).toBeNull();
    expect(
      useGameStore.getState().pilot.baseStates['aegis_relay'].life?.freelancers
        ?.wageMode
    ).toBe('auto');
  });
});
