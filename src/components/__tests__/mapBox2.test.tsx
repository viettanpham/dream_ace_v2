// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getForceCommitView } from '../../engine/forceCommit';
import { isVisible } from '../../engine/frontline';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseInfoDialog } from '../command/BaseInfoDialog';
import { CommandReadOnlyProvider } from '../command/CommandReadOnlyContext';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeTestLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 50,
    traits: [],
    fund: 5000,
    localSquad: { ready: 3, damagedUntil: [], restUntil: [] },
    garrison: { ready: 1, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [999, 999], restUntil: [] },
    patrolSquad: { ready: 38, damagedUntil: [], restUntil: [] },
    buildings: [],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK MAP-BOX-2 — BaseInfoDialog view on map & MapView force groups/buttons', () => {
  let container: HTMLDivElement;
  let root: Root;

  let origActions: Pick<
    ReturnType<typeof useGameStore.getState>,
    'setActiveTab' | 'selectSector' | 'requestMapFocus'
  >;

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    origActions = {
      setActiveTab: s.setActiveTab,
      selectSector: s.selectSector,
      requestMapFocus: s.requestMapFocus,
    };
    s.resetCampaign();
    useGameStore.getState().startCampaign('Commander', 'striker');
    useGameStore.getState().setLanguage('vi');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    useGameStore.setState(origActions);
    container.remove();
    vi.restoreAllMocks();
  });

  it('(a) BaseInfoDialog not inBattle shows [Xem trên bản đồ] and click calls onClose + setActiveTab + selectSector + requestMapFocus', () => {
    const pilot = useGameStore.getState().pilot;
    const alliedNode =
      getMapNodes().find((n) => pilot.baseStates[n.id]?.faction === 'allied') ??
      getMapNodes()[0];

    const onClose = vi.fn();
    const setActiveTabSpy = vi.fn();
    const selectSectorSpy = vi.fn();
    const requestMapFocusSpy = vi.fn();

    useGameStore.setState({
      setActiveTab: setActiveTabSpy,
      selectSector: selectSectorSpy,
      requestMapFocus: requestMapFocusSpy,
    });

    act(() => {
      root.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: false,
          inBattle: false,
          children: createElement(BaseInfoDialog, {
            sectorId: alliedNode.id,
            onClose,
          }),
        })
      );
    });

    const viewMapBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-info-view-map"]'
    );
    expect(viewMapBtn).not.toBeNull();
    expect(viewMapBtn!.disabled).toBe(false);
    expect(viewMapBtn!.textContent?.trim()).toBe('Xem trên bản đồ');

    act(() => {
      viewMapBtn!.click();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(setActiveTabSpy).toHaveBeenCalledWith('map');
    expect(selectSectorSpy).toHaveBeenCalledWith(alliedNode.id);
    expect(requestMapFocusSpy).toHaveBeenCalledWith(alliedNode.id);
  });

  it('(b) BaseInfoDialog for non-visible base disables [Xem trên bản đồ] and renders reason text', () => {
    const pilot = useGameStore.getState().pilot;
    const hiddenNode = getMapNodes().find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'hostile' &&
        !isVisible(pilot, n.id)
    )!;
    expect(hiddenNode).toBeDefined();

    const onClose = vi.fn();
    const setActiveTabSpy = vi.fn();
    useGameStore.setState({ setActiveTab: setActiveTabSpy });

    act(() => {
      root.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: false,
          inBattle: false,
          children: createElement(BaseInfoDialog, {
            sectorId: hiddenNode.id,
            onClose,
          }),
        })
      );
    });

    const viewMapBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-info-view-map"]'
    );
    expect(viewMapBtn).not.toBeNull();
    expect(viewMapBtn!.disabled).toBe(true);

    const note = container.querySelector(
      '[data-testid="base-info-not-visible-note"]'
    );
    expect(note?.textContent).toContain('Chưa thấy căn cứ này trên bản đồ');

    act(() => {
      viewMapBtn!.click();
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(setActiveTabSpy).not.toHaveBeenCalled();
  });

  it('(c) BaseInfoDialog inBattle does not render [Xem trên bản đồ] button (read-only footer)', () => {
    const pilot = useGameStore.getState().pilot;
    const alliedNode =
      getMapNodes().find((n) => pilot.baseStates[n.id]?.faction === 'allied') ??
      getMapNodes()[0];

    act(() => {
      root.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: true,
          inBattle: true,
          children: createElement(BaseInfoDialog, {
            sectorId: alliedNode.id,
            onClose: () => {},
          }),
        })
      );
    });

    expect(
      container.querySelector('[data-testid="base-info-view-map"]')
    ).toBeNull();
    const dialog = container.querySelector('[data-testid="base-info-dialog"]')!;
    const buttons = Array.from(dialog.querySelectorAll('button'));
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent?.trim()).toBe('Đóng');
  });

  it('(d) map base box with force pool shows 4 group rows "ready/total" and no legacy ship icons; no-pool base keeps old icons', () => {
    const state = useGameStore.getState();
    const pilot = state.pilot;
    const nodes = getMapNodes();
    const alliedId = 'aegis_relay';
    const neutralNode =
      nodes.find((n) => pilot.baseStates[n.id]?.faction === 'neutral') ??
      nodes[nodes.length - 1];

    useGameStore.setState({
      pilot: {
        ...pilot,
        unlockedSectorIds: Array.from(
          new Set([...(pilot.unlockedSectorIds ?? []), alliedId, neutralNode.id])
        ),
        baseStates: {
          ...pilot.baseStates,
          [alliedId]: {
            ...pilot.baseStates[alliedId],
            faction: 'allied',
            life: makeTestLife(),
          },
          [neutralNode.id]: {
            ...pilot.baseStates[neutralNode.id],
            faction: 'neutral',
            life: undefined,
          },
        },
      },
    });
    useGameStore.getState().selectSector(alliedId);

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>(`[data-testid="map-node-${alliedId}"]`)!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    act(() => {
      dialog
        .querySelector<HTMLButtonElement>(
          '[data-testid="map-dialog-toggle-base"]'
        )!
        .click();
    });

    const forcesBox = dialog.querySelector(
      '[data-testid="map-base-forces-box"]'
    );
    expect(forcesBox).not.toBeNull();
    expect(forcesBox!.textContent).toContain('Lực lượng căn cứ');
    expect(forcesBox!.textContent).toContain('Quân tại chỗ 3/3');
    expect(forcesBox!.textContent).toContain('Quân phòng thủ 1/1');
    expect(forcesBox!.textContent).toContain('Chi viện quỹ đạo 2/4');
    expect(forcesBox!.textContent).toContain('Đội tuần tra 38/38');
    expect(
      dialog.querySelector('[data-testid="map-garrison-legacy-box"]')
    ).toBeNull();

    // Switch to a base without a force pool -> legacy icon box remains
    act(() => {
      useGameStore.getState().selectSector(neutralNode.id);
    });

    expect(
      dialog.querySelector('[data-testid="map-base-forces-box"]')
    ).toBeNull();
    const legacyBox = dialog.querySelector(
      '[data-testid="map-garrison-legacy-box"]'
    );
    expect(legacyBox).not.toBeNull();
    expect(legacyBox!.textContent).toContain('Hạm đội đồn trú (Garrison)');
    expect(legacyBox!.querySelectorAll('svg').length).toBeGreaterThan(0);
  });

  it('(e) battle row shows "Ta N · Địch ~M" matching getForceCommitView totals, and "Địch ?" at low intel', () => {
    const state = useGameStore.getState();
    const pilot = state.pilot;
    const nodes = getMapNodes();
    const alliedId = 'aegis_relay';
    const hostileFrontlineNode = nodes.find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'hostile' &&
        isVisible(pilot, n.id)
    )!;
    const hiddenHostileNode = nodes.find(
      (n) =>
        pilot.baseStates[n.id]?.faction === 'hostile' &&
        !isVisible(pilot, n.id)
    )!;
    expect(hostileFrontlineNode).toBeDefined();
    expect(hiddenHostileNode).toBeDefined();

    // 1) Visible frontline hostile base (intelLevel = 2 -> approx ~M)
    const updatedBaseStates = { ...pilot.baseStates };
    for (const n of nodes) {
      if (updatedBaseStates[n.id]?.faction === 'allied') {
        updatedBaseStates[n.id] = {
          ...updatedBaseStates[n.id],
          life: makeTestLife(),
        };
      }
    }
    updatedBaseStates[hostileFrontlineNode.id] = {
      ...updatedBaseStates[hostileFrontlineNode.id],
      faction: 'hostile',
      life: makeTestLife({
        localSquad: { ready: 5, damagedUntil: [], restUntil: [] },
        garrison: { ready: 10, damagedUntil: [], restUntil: [] },
        support: { ready: 6, damagedUntil: [], restUntil: [] },
        patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
      }),
    };
    useGameStore.setState({
      pilot: {
        ...pilot,
        baseStates: updatedBaseStates,
      },
    });
    useGameStore.getState().selectSector(hostileFrontlineNode.id);

    const updatedState = useGameStore.getState();
    const expectedView = getForceCommitView(
      updatedState.pilot,
      hostileFrontlineNode.id,
      'assault',
      updatedState.adminConfig,
      null,
      updatedState.adminConfig.battleSizeOverride
    );

    act(() => {
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<SVGGElement>(
          `[data-testid="map-node-${hostileFrontlineNode.id}"]`
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    act(() => {
      dialog
        .querySelector<HTMLButtonElement>(
          '[data-testid="map-dialog-toggle-base"]'
        )!
        .click();
    });

    const deployBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-deploy-btn"]'
    )!;
    const optionRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-assault"]'
    )!;
    const enemyEstimate = dialog.querySelector<HTMLElement>(
      '[data-testid="map-enemy-estimate-value"]'
    )!;
    const enemyBoxSummary = dialog.querySelector<HTMLElement>(
      '[data-testid="map-base-forces-enemy-summary"]'
    )!;

    const expectedPair = `Ta ${expectedView.ally.totalInBattle} · Địch ~${expectedView.enemy.totalInBattle}`;
    expect(deployBtn.textContent).toContain('Xuất kích: Tấn công');
    expect(optionRow.textContent).toContain('Tấn công');
    expect(optionRow.textContent).toContain(expectedPair);
    expect(enemyEstimate.textContent).toContain(
      `~${expectedView.enemy.totalInBattle}`
    );
    expect(enemyBoxSummary.textContent).toContain(
      `~${expectedView.enemy.totalInBattle} GEAR (theo tình báo)`
    );

    // 2) Low intel (intelLevel = 0: allied base raided from unseen hidden hostile base)
    act(() => {
      const s2 = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...s2.pilot,
          baseStates: {
            ...s2.pilot.baseStates,
            [alliedId]: {
              ...s2.pilot.baseStates[alliedId],
              faction: 'allied',
              underAttack: true,
              attackFromSectorId: hiddenHostileNode.id,
              life: makeTestLife(),
            },
          },
        },
      });
      useGameStore.getState().selectSector(alliedId);
    });

    const defendState = useGameStore.getState();
    const defendView = getForceCommitView(
      defendState.pilot,
      alliedId,
      'defend',
      defendState.adminConfig,
      null,
      defendState.adminConfig.battleSizeOverride
    );

    const defendBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-deploy-btn"]'
    )!;
    const defendRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-defend"]'
    )!;
    const lowIntelEstimate = dialog.querySelector<HTMLElement>(
      '[data-testid="map-enemy-estimate-value"]'
    )!;

    expect(defendBtn.textContent).toContain('Xuất kích: Phòng thủ');
    expect(defendRow.textContent).toContain('Phòng thủ');
    expect(defendRow.textContent).toContain(
      `Ta ${defendView.ally.totalInBattle} · Địch ?`
    );
    expect(lowIntelEstimate.textContent).toContain('?');
  });
});
