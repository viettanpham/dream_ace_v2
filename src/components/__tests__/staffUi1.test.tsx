// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { neighbours } from '../../engine/frontline';
import { getBaseManagerSeats } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { PilotAccount } from '../../types/game';
import { CommandStaffTab } from '../command/CommandStaffTab';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function buildFourBaseAlliedFixture(): {
  pilot: PilotAccount;
  capitalId: string;
  hop1Ids: [string, string];
  hop2Id: string;
  vss: ReturnType<typeof getRosterGroup>;
} {
  const pilot = clonePilot(useGameStore.getState().pilot);
  const nodes = getMapNodes();
  const cap = nodes.find((n) => n.baseType === 'capital') ?? nodes[0];
  const hop1 = neighbours(cap.id);
  expect(hop1.length).toBeGreaterThanOrEqual(2);
  const hop1Pair: [string, string] = [hop1[0], hop1[1]];
  const hop1Set = new Set(hop1);
  let hop2Id: string | undefined;
  for (const h1 of hop1) {
    const candidate = neighbours(h1).find(
      (id) => id !== cap.id && !hop1Set.has(id)
    );
    if (candidate) {
      hop2Id = candidate;
      break;
    }
  }
  expect(hop2Id).toBeTruthy();

  const chosenAllied = new Set<string>([
    cap.id,
    hop1Pair[0],
    hop1Pair[1],
    hop2Id!,
  ]);
  for (const n of nodes) {
    const prev = pilot.baseStates[n.id] ?? {
      faction: 'hostile',
      status: 'operational',
    };
    pilot.baseStates[n.id] = {
      ...prev,
      faction: chosenAllied.has(n.id) ? 'allied' : 'hostile',
      status: 'operational',
    };
  }
  pilot.unlockedSectorIds = Array.from(chosenAllied);

  const vss = getRosterGroup('vss_manager');
  return {
    pilot,
    capitalId: cap.id,
    hop1Ids: hop1Pair,
    hop2Id: hop2Id!,
    vss,
  };
}

describe('TASK STAFF-UI-1 — CommandStaffTab hop grouping, collapse, and map base links', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('StaffTester', 'striker');
    useGameStore.getState().setLanguage('vi');

    const admin = useGameStore.getState().adminConfig;
    const nation = sanitizeNationConfig(admin.nation);
    nation.switches.managers = true;
    nation.switches.hr = true;
    useGameStore.setState({
      adminConfig: { ...admin, nation },
      activeTab: 'command',
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('(a) groups allied bases by hop with correct headers and counts (capital + 2 hop1 + 1 hop2)', () => {
    const { pilot, capitalId, hop1Ids, hop2Id, vss } =
      buildFourBaseAlliedFixture();
    const state = useGameStore.getState();
    const totalSeats =
      getBaseManagerSeats(pilot, capitalId, state.adminConfig.nation, state.adminConfig.baseLife) +
      getBaseManagerSeats(pilot, hop1Ids[0], state.adminConfig.nation, state.adminConfig.baseLife) +
      getBaseManagerSeats(pilot, hop1Ids[1], state.adminConfig.nation, state.adminConfig.baseLife) +
      getBaseManagerSeats(pilot, hop2Id, state.adminConfig.nation, state.adminConfig.baseLife);

    pilot.managers = {
      byId: {
        [vss[0].id]: { status: 'active', sectorId: capitalId },
        [vss[1].id]: { status: 'active', sectorId: hop1Ids[0] },
        [vss[2].id]: { status: 'reserve' },
      },
      candidateIds: [],
      candidatesMonth: 1,
      auto: false,
    };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandStaffTab));
    });

    expect(
      container!.querySelector('[data-testid="staff-heading-active"]')
        ?.textContent
    ).toBe(`Đang bổ nhiệm (2 / ${totalSeats} vị trí)`);
    expect(
      container!.querySelector('[data-testid="staff-hop-toggle-0"]')
        ?.textContent
    ).toContain('Thủ đô - Liên Minh VSS');
    expect(
      container!.querySelector('[data-testid="staff-hop-toggle-1"]')
        ?.textContent
    ).toContain('2 căn cứ cách thủ đô 1 tuyến');
    expect(
      container!.querySelector('[data-testid="staff-hop-toggle-2"]')
        ?.textContent
    ).toContain('1 căn cứ cách thủ đô 2 tuyến');
    expect(
      container!.querySelector('[data-testid="staff-heading-reserve"]')
        ?.textContent
    ).toBe('Dự bị (1)');
  });

  it('(b) base row shows "x/y vị trí - thiếu z vị trí" (hidden when full) and lists 0-manager bases', () => {
    const { pilot, capitalId, hop1Ids, hop2Id, vss } =
      buildFourBaseAlliedFixture();
    const state = useGameStore.getState();
    const nation = sanitizeNationConfig(state.adminConfig.nation);
    nation.managers.seatsByTier = [1, 2, 2, 2, 2, 3];

    pilot.managers = {
      byId: {
        [vss[0].id]: { status: 'active', sectorId: hop1Ids[0] },
      },
      candidateIds: [],
      candidatesMonth: 1,
      auto: false,
    };

    const h1Seats = getBaseManagerSeats(
      pilot,
      hop1Ids[0],
      nation,
      state.adminConfig.baseLife
    );
    const h2Seats = getBaseManagerSeats(
      pilot,
      hop2Id,
      nation,
      state.adminConfig.baseLife
    );

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: { ...state.adminConfig, nation },
      });
      root!.render(createElement(CommandStaffTab));
    });

    const partialText =
      container!.querySelector(
        `[data-testid="staff-base-summary-${hop1Ids[0]}"]`
      )?.textContent ?? '';
    const h1Name = getSectorName('vi', hop1Ids[0]);
    expect(partialText).toContain(
      `${h1Name} đang bổ nhiệm 1/${h1Seats} vị trí`
    );
    if (h1Seats > 1) {
      expect(partialText).toContain(`thiếu ${h1Seats - 1} vị trí`);
    }

    // Base with 0 managers (hop2Id) and capital (0 managers) are still listed
    const zeroText =
      container!.querySelector(`[data-testid="staff-base-summary-${hop2Id}"]`)
        ?.textContent ?? '';
    const h2Name = getSectorName('vi', hop2Id);
    expect(zeroText).toBe(
      `${h2Name} đang bổ nhiệm 0/${h2Seats} vị trí - thiếu ${h2Seats} vị trí`
    );
    expect(
      container!.querySelector(`[data-testid="staff-base-group-${capitalId}"]`)
    ).not.toBeNull();
  });

  it('(c) collapse-all then expand-all toggles aria-expanded on every hop group and base row', () => {
    const { pilot, vss, capitalId } = buildFourBaseAlliedFixture();
    pilot.managers = {
      byId: {
        [vss[0].id]: { status: 'active', sectorId: capitalId },
      },
      candidateIds: [],
      candidatesMonth: 1,
      auto: false,
    };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandStaffTab));
    });

    const hopBtns = Array.from(
      container!.querySelectorAll<HTMLButtonElement>(
        '[data-testid^="staff-hop-toggle-"]'
      )
    );
    const baseBtns = Array.from(
      container!.querySelectorAll<HTMLButtonElement>(
        '[data-testid^="staff-base-toggle-"]'
      )
    );
    expect(hopBtns.length).toBeGreaterThanOrEqual(3);
    expect(baseBtns.length).toBe(4);
    for (const btn of [...hopBtns, ...baseBtns]) {
      expect(btn.getAttribute('aria-expanded')).toBe('true');
    }

    const toggleAllBtn = container!.querySelector(
      '[data-testid="staff-toggle-all"]'
    ) as HTMLButtonElement;
    expect(toggleAllBtn.textContent).toBe('Thu gọn tất cả');

    act(() => {
      toggleAllBtn.click();
    });
    expect(toggleAllBtn.textContent).toBe('Mở rộng tất cả');
    for (const btn of [...hopBtns, ...baseBtns]) {
      expect(btn.getAttribute('aria-expanded')).toBe('false');
    }

    act(() => {
      toggleAllBtn.click();
    });
    expect(toggleAllBtn.textContent).toBe('Thu gọn tất cả');
    for (const btn of [...hopBtns, ...baseBtns]) {
      expect(btn.getAttribute('aria-expanded')).toBe('true');
    }
  });

  it('(d) clicking base name link switches to map, selects sector, and requests map focus', () => {
    const { pilot, hop1Ids, vss } = buildFourBaseAlliedFixture();
    pilot.managers = {
      byId: {
        [vss[0].id]: { status: 'active', sectorId: hop1Ids[0] },
        [vss[1].id]: { status: 'reserve' },
      },
      candidateIds: [],
      candidatesMonth: 1,
      auto: false,
    };

    const st = useGameStore.getState();
    const setActiveTabSpy = vi.spyOn(st, 'setActiveTab');
    const selectSectorSpy = vi.spyOn(st, 'selectSector');

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandStaffTab));
    });

    // Reserve card has no base link
    expect(
      container!.querySelector(`[data-testid="staff-base-link-${vss[1].id}"]`)
    ).toBeNull();

    const baseLinkBtn = container!.querySelector(
      `[data-testid="staff-base-link-${vss[0].id}"]`
    ) as HTMLButtonElement | null;
    expect(baseLinkBtn).not.toBeNull();

    act(() => {
      baseLinkBtn!.click();
    });

    expect(setActiveTabSpy).toHaveBeenCalledWith('map');
    expect(selectSectorSpy).toHaveBeenCalledWith(hop1Ids[0]);
    expect(useGameStore.getState().activeTab).toBe('map');
    expect(useGameStore.getState().selectedSectorId).toBe(hop1Ids[0]);
    expect(useGameStore.getState().mapFocusRequest?.sectorId).toBe(hop1Ids[0]);

    // Mounting MapView consumes mapFocusRequest once
    act(() => {
      root!.render(createElement(MapView));
    });
    expect(useGameStore.getState().mapFocusRequest).toBeNull();

    setActiveTabSpy.mockRestore();
    selectSectorSpy.mockRestore();
  });
});
