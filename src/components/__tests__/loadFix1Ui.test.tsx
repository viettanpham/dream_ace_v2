// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CampaignLoadingOverlay } from '../CampaignLoadingOverlay';
import { CmdrHelpInboxCard } from '../command/CmdrHelpInboxCard';
import { TitleScreen } from '../TitleScreen';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getDerivedSecondsPerDay } from '../../engine/worldClock';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem } from '../../types/game';
import { writePerfMode } from '../../utils/perfPrefs';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function mount(node: React.ReactElement) {
  if (!container) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(node);
  });
  return container;
}

afterEach(() => {
  useGameStore.getState().cancelWorldCatchUp();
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
  vi.restoreAllMocks();
});

describe('LOAD-FIX-1 — UI: flying-ship loading screen, error recovery, fleetless cmdr_help card, TitleScreen 360px bar', () => {
  it('1) loading scene appears immediately on Continue press, shows days left, and ends on the map', async () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('PilotLoading', 'interceptor');
    useGameStore.getState().setLanguage('vi');
    writePerfMode('full');

    const baseTime = 1_000_000;
    const daysPerMonth = 30;
    const monthSeconds = 3000;
    const msPerDay =
      getDerivedSecondsPerDay({
        monthSeconds,
        daysPerMonth,
        calendarV2: true,
      }) * 1000;

    useGameStore.setState((s) => ({
      screen: 'TITLE',
      hasSaveData: true,
      adminConfig: {
        ...s.adminConfig,
        worldTime: {
          ...s.adminConfig.worldTime,
          monthSeconds,
          daysPerMonth,
          maxCatchUpDays: 90,
          maxMonthsPerTick: 12,
          pauseInBattle: true,
          tickSeconds: 5,
          calendarV2: true,
        },
        baseLife: {
          ...sanitizeBaseLifeConfig(s.adminConfig.baseLife),
          switches: {
            ...sanitizeBaseLifeConfig(s.adminConfig.baseLife).switches,
            life: false,
          },
        },
      },
      pilot: {
        ...s.pilot,
        activeGearId: 'interceptor',
        worldClock: {
          ...s.pilot.worldClock,
          worldDay: 1,
          lastTickAt: baseTime,
          paused: false,
          nextMonthAtDay: 31,
        },
      },
    }));

    const el = mount(createElement(CampaignLoadingOverlay));
    expect(
      el.querySelector('[data-testid="campaign-loading-overlay"]')
    ).toBeNull();

    // Pause before first yieldFrame so we can observe the initial loading state & days left
    let releaseFirstFrame: (() => void) | null = null;
    let firstFrameHeld = true;
    const enterPromise = useGameStore
      .getState()
      .enterCampaignWithLoading('continue', {
        nowMs: baseTime + 12 * msPerDay,
        yieldFrame: () => {
          if (firstFrameHeld) {
            firstFrameHeld = false;
            return new Promise<void>((res) => {
              releaseFirstFrame = res;
            });
          }
          return Promise.resolve();
        },
        waitMs: async () => {},
        minHoldBeforeExitMs: 0,
        exitDurationMs: 0,
      });

    // Re-render to observe immediate overlay paint
    act(() => {
      root!.render(createElement(CampaignLoadingOverlay));
    });

    const overlay = el.querySelector('[data-testid="campaign-loading-overlay"]');
    expect(overlay).not.toBeNull();
    expect(
      el.querySelector('[data-testid="campaign-loading-ship"] svg')
    ).not.toBeNull();
    expect(
      el.querySelector('[data-testid="campaign-loading-status"]')?.textContent
    ).toContain('Đang cập nhật thế giới: còn 12 ngày');
    expect(
      el.querySelector('[data-testid="campaign-loading-progress"]')
    ).not.toBeNull();

    // Release catch-up and let it complete
    await act(async () => {
      releaseFirstFrame?.();
      await enterPromise;
    });

    expect(useGameStore.getState().screen).toBe('HANGAR');
    expect(useGameStore.getState().activeTab).toBe('map');
    expect(useGameStore.getState().pilot.worldClock.worldDay).toBeCloseTo(
      13,
      6
    );
    expect(
      el.querySelector('[data-testid="campaign-loading-overlay"]')
    ).toBeNull();
  });

  it('2) loading scene closes and enters map if catch-up throws an error (player never stuck)', async () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('PilotErr', 'striker');
    useGameStore.setState({ screen: 'TITLE', hasSaveData: true });

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const originalRun = useGameStore.getState().runWorldCatchUp;
    useGameStore.setState({
      runWorldCatchUp: async () => {
        throw new Error('simulated catch-up boom');
      },
    });

    const el = mount(createElement(CampaignLoadingOverlay));

    await act(async () => {
      await useGameStore.getState().enterCampaignWithLoading('continue', {
        yieldFrame: async () => {},
        waitMs: async () => {},
        minHoldBeforeExitMs: 0,
        exitDurationMs: 0,
      });
    });

    expect(errorSpy).toHaveBeenCalled();
    expect(useGameStore.getState().screen).toBe('HANGAR');
    expect(useGameStore.getState().activeTab).toBe('map');
    expect(useGameStore.getState().worldCatchUp).toBeNull();
    expect(
      el.querySelector('[data-testid="campaign-loading-overlay"]')
    ).toBeNull();

    useGameStore.setState({ runWorldCatchUp: originalRun });
  });

  it('3) new game shows "Đang vào chiến dịch", perf low mode keeps ship still, and banner mode shows top line only', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().setLanguage('vi');
    writePerfMode('low');

    useGameStore.setState({
      worldCatchUp: {
        active: true,
        mode: 'full',
        phase: 'running',
        totalDays: 0,
        doneDays: 0,
        remainingDays: 0,
        startedAtMs: Date.now(),
        classId: 'siege',
      },
    });

    const el = mount(createElement(CampaignLoadingOverlay));
    const overlay = el.querySelector('[data-testid="campaign-loading-overlay"]');
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute('data-still')).toBe('true');
    expect(
      el.querySelector('[data-testid="campaign-loading-status"]')?.textContent
    ).toBe('Đang vào chiến dịch');

    // Tab return banner mode: only subtle top banner, never full-screen overlay
    act(() => {
      useGameStore.setState({
        worldCatchUp: {
          active: true,
          mode: 'banner',
          phase: 'running',
          totalDays: 18,
          doneDays: 6,
          remainingDays: 12,
          startedAtMs: Date.now(),
        },
      });
    });
    expect(
      el.querySelector('[data-testid="campaign-loading-overlay"]')
    ).toBeNull();
    const banner = el.querySelector('[data-testid="world-catchup-banner"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Đang cập nhật thế giới: còn 12 ngày');
  });

  it('4) CmdrHelpInboxCard without a valid fleet hides stepper & approve buttons and offers prefilled task force dispatch + reject', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('CmdrUi', 'striker');
    useGameStore.getState().setLanguage('vi');
    const pilot = useGameStore.getState().pilot;

    const fleetlessItem: NationInboxItem = {
      id: 'help-no-fleet',
      kind: 'cmdr_help',
      action: 'cmdr_help',
      sectorId: 'sec_aegis',
      amount: 8,
      createdDay: 10,
      deadlineDay: 20,
      status: 'open',
      councilPick: 'reject',
      risk: 'danger',
      payload: {
        sectorId: 'sec_aegis',
        purpose: 'defend',
        fleetId: '',
        fleetName: '',
        gear: 8,
        noFreeFleet: true,
      },
    };

    const onResolve = vi.fn();
    const el = mount(
      createElement(CmdrHelpInboxCard, {
        item: fleetlessItem,
        pilot,
        remainingDays: 5,
        isInteractive: true,
        onResolve,
      })
    );

    // Stepper & both approve buttons are hidden
    expect(
      el.querySelector('[data-testid="inbox-cmdr-help-dec-help-no-fleet"]')
    ).toBeNull();
    expect(
      el.querySelector('[data-testid="inbox-cmdr-help-inc-help-no-fleet"]')
    ).toBeNull();
    expect(
      el.querySelector('[data-testid="inbox-cmdr-help-count-help-no-fleet"]')
    ).toBeNull();
    expect(
      el.querySelector('[data-testid="inbox-btn-approve-help-no-fleet"]')
    ).toBeNull();
    expect(
      el.querySelector('[data-testid="inbox-btn-partial-help-no-fleet"]')
    ).toBeNull();

    // Shows "Chưa có hạm nào được chọn", "Chọn hạm gửi đi", and "Từ chối"
    expect(
      el.querySelector('[data-testid="inbox-cmdr-help-no-fleet-help-no-fleet"]')
        ?.textContent
    ).toBe('Chưa có hạm nào được chọn');

    const pickBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="inbox-cmdr-help-pick-fleet-help-no-fleet"]'
    );
    expect(pickBtn?.textContent).toBe('Chọn hạm gửi đi');

    const rejectBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="inbox-btn-reject-help-no-fleet"]'
    );
    expect(rejectBtn?.textContent).toBe('Từ chối');

    // Clicking "Chọn hạm gửi đi" opens task force dispatch prefilled with base, mission, and sourceInboxItemId
    act(() => {
      pickBtn!.click();
    });
    const draft = useGameStore.getState().pendingTaskForceDraft;
    expect(draft).not.toBeNull();
    expect(draft?.targetSectorId).toBe('sec_aegis');
    expect(draft?.assignedBases).toEqual(['sec_aegis']);
    expect(draft?.mission).toBe('border');
    expect(draft?.sourceInboxItemId).toBe('help-no-fleet');

    // Clicking "Từ chối" calls onResolve('help-no-fleet', 'reject')
    act(() => {
      rejectBtn!.click();
    });
    expect(onResolve).toHaveBeenCalledWith('help-no-fleet', 'reject');
  });

  it('5) TitleScreen top bar keeps aria-labels and 44px phone targets for compact 360px fit', () => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().setLanguage('vi');
    const el = mount(createElement(TitleScreen));

    const saveBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="title-save-transfer-btn"]'
    );
    expect(saveBtn).not.toBeNull();
    expect(saveBtn?.getAttribute('aria-label')).toBeTruthy();
    expect(saveBtn?.className).toContain('min-h-[44px]');
    expect(saveBtn?.className).toContain('min-w-[44px]');
    // Text inside save button is hidden on phone (< sm) so it never squeezes to 3 lines
    const labelSpan = saveBtn?.querySelector('span');
    expect(labelSpan?.className).toContain('hidden sm:inline');
  });
});
