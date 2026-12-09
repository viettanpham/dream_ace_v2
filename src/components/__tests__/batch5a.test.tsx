// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { BaseAidDialog } from '../command/BaseAidDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
const initialTransferNationToBase = useGameStore.getState().transferNationToBase;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('BATCH-5A BASE-AID-1 dialog UI', () => {
  beforeEach(() => {
    const fresh = createFreshCampaignState('Pilot', 'striker', () => 0.5);
    const admin = createDefaultAdminConfig();
    useGameStore.setState({
      language: 'vi',
      adminConfig: {
        ...admin,
        nation: {
          ...admin.nation!,
          baseAid: { maxPctOfFund: 30 },
        },
      },
      pilot: {
        ...fresh.pilot,
        nationFund: 200_000,
        nationWp: 1_000,
        baseStates: {
          ...fresh.pilot.baseStates,
          start: {
            faction: 'allied',
            status: 'operational',
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
            life: {
              tier: 2,
              pop: 2000,
              supply: 70,
              score: 15,
              traits: [],
              fund: 10_000,
              fundWp: 50,
              garrison: { ready: 2, damagedUntil: [] },
              support: { ready: 0, damagedUntil: [] },
              buildings: [],
              lastUpdateDay: 0,
            },
          },
        },
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    useGameStore.setState({
      transferNationToBase: initialTransferNationToBase,
    });
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  it('3) BaseAidDialog disables submit on over-cap, fills cap on [Tối đa], and calls store action with CR+WP', () => {
    const spy = vi.fn(() => ({
      ok: true,
      sentCr: 60_000,
      sentWp: 300,
      maxCr: 60_000,
      maxWp: 300,
    }));
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    useGameStore.setState({ transferNationToBase: spy });

    act(() => {
      root!.render(
        createElement(BaseAidDialog, {
          sectorId: 'start',
          onClose,
          onSuccess,
        })
      );
    });

    const crInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="base-aid-cr-input"]'
    )!;
    const wpInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="base-aid-wp-input"]'
    )!;
    const submitBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="base-aid-submit"]'
    )!;

    act(() => {
      setReactInputValue(crInput, '60001');
    });
    expect(submitBtn.disabled).toBe(true);
    expect(
      container!.querySelector('[data-testid="base-aid-over-cap"]')?.textContent
    ).toContain('30%');

    const maxCrBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="base-aid-max-cr-btn"]'
    )!;
    const maxWpBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="base-aid-max-wp-btn"]'
    )!;
    act(() => {
      maxCrBtn.click();
      maxWpBtn.click();
    });
    expect(crInput.value).toBe('60.000');
    expect(wpInput.value).toBe('300');
    expect(submitBtn.disabled).toBe(false);

    act(() => {
      submitBtn.click();
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('start', 60_000, 300);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
