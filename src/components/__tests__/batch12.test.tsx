// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { isVisible } from '../../engine/frontline';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { MapView } from '../MapView';
import { BaseLinkChip } from '../command/BaseLinkChip';
import { CommandReadOnlyProvider } from '../command/CommandReadOnlyContext';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
const initialSetActiveTab = useGameStore.getState().setActiveTab;
const initialSelectSector = useGameStore.getState().selectSector;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

describe('TASK BATCH-12 — BaseInfoDialog & Map Card Status Badges', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
    }
    container?.remove();
    container = null;
    root = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
        setActiveTab: initialSetActiveTab,
        selectSector: initialSelectSector,
      });
    }
    vi.restoreAllMocks();
  });

  it('1) clicking BaseLinkChip inside battle & readOnly opens base-info-dialog (z-[90]) without calling selectSector/setActiveTab', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const capitalNode = getMapNodes().find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied' && n.baseType === 'capital'
    ) ?? getMapNodes().find((n) => pilot.baseStates?.[n.id]?.faction === 'allied')!;

    const setActiveTabSpy = vi.fn();
    const selectSectorSpy = vi.fn();

    act(() => {
      useGameStore.setState({
        pilot,
        setActiveTab: setActiveTabSpy,
        selectSector: selectSectorSpy,
      });
      root!.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: true,
          inBattle: true,
          children: createElement(BaseLinkChip, { sectorId: capitalNode.id }),
        })
      );
    });

    const chip = container!.querySelector(
      `[data-testid="base-link-chip-${capitalNode.id}"]`
    ) as HTMLButtonElement | null;
    expect(chip).not.toBeNull();
    expect(chip!.disabled).toBe(false);

    act(() => {
      chip!.click();
    });

    const dialog = container!.querySelector(
      '[data-testid="base-info-dialog"]'
    ) as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog!.parentElement?.className).toContain('z-[90]');
    expect(setActiveTabSpy).not.toHaveBeenCalled();
    expect(selectSectorSpy).not.toHaveBeenCalled();

    const buttons = Array.from(dialog!.querySelectorAll('button'));
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent?.trim()).toBe('Đóng');

    act(() => {
      buttons[0].click();
    });
    expect(container!.querySelector('[data-testid="base-info-dialog"]')).toBeNull();
  });

  it('2) clicking BaseLinkChip for an unseen hostile base shows "Chưa có tình báo" and leaks no hidden numbers', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const hiddenHostile = getMapNodes().find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'hostile' &&
        !isVisible(pilot, n.id)
    )!;
    expect(hiddenHostile).toBeDefined();

    // Ensure no timed intel is active on this hidden hostile base
    if (pilot.baseStates?.[hiddenHostile.id]?.life) {
      pilot.baseStates[hiddenHostile.id].life!.intelUntil = undefined;
      pilot.baseStates[hiddenHostile.id].life!.intelLv2Until = undefined;
      pilot.baseStates[hiddenHostile.id].life!.score = 42;
      pilot.baseStates[hiddenHostile.id].life!.fund = 98765;
    }

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(BaseLinkChip, { sectorId: hiddenHostile.id }));
    });

    const chip = container!.querySelector(
      `[data-testid="base-link-chip-${hiddenHostile.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      chip.click();
    });

    const dialog = container!.querySelector(
      '[data-testid="base-info-dialog"]'
    ) as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Chưa có tình báo');
    expect(dialog.textContent).not.toContain(`Lv${hiddenHostile.baseLevel}`);
    expect(dialog.textContent).not.toContain('98.765');
    expect(dialog.textContent).not.toContain('(42)');
  });

  it('3) map card of a base with a pirate incident displays the "Cướp biển" status badge matching the marker', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.pirateIncidents = [
      {
        id: 'pir_card_1',
        nodeId: 'aegis_relay',
        size: 6,
        createdMonth: 1,
        expiresMonth: 3,
      },
    ];

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(MapView));
    });

    const card = container!.querySelector(
      '[data-testid="map-list-card-aegis_relay"]'
    );
    expect(card).not.toBeNull();
    const cardPirateBadge = card!.querySelector(
      '[data-testid="map-card-pirate-aegis_relay"]'
    );
    expect(cardPirateBadge).not.toBeNull();
    expect(cardPirateBadge!.textContent).toContain('Cướp biển');
    expect(
      container!.querySelector('[data-testid="map-node-pirate-aegis_relay"]')
    ).not.toBeNull();
  });
});
