// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureStartingFleetAdmirals } from '../../engine/admirals';
import { DEFAULT_FLEETS_CONFIG, createInitialPilotFleets, orderMove } from '../../engine/fleets';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandView } from '../command/CommandView';

const { orderMoveMock } = vi.hoisted(() => ({
  orderMoveMock: vi.fn<typeof orderMove>(),
}));

vi.mock('../../engine/fleets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../engine/fleets')>();
  orderMoveMock.mockImplementation((...args) => actual.orderMove(...args));
  return {
    ...actual,
    orderMove: orderMoveMock,
  };
});

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeAlliedMapPilot(): PilotAccount {
  const base = clonePilot(
    basePilotSnapshot ?? useGameStore.getState().pilot
  );
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: [
      'iron_citadel',
      'debris_belt',
      'vanguard_shipyard',
      'border_outpost',
    ],
    baseStates: {
      ...(base.baseStates ?? {}),
      iron_citadel: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      debris_belt: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      vanguard_shipyard: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      border_outpost: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      veridian_colony: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      aegis_relay: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
  };
  nextPilot.fleets = createInitialPilotFleets(
    nextPilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  return ensureStartingFleetAdmirals(nextPilot, admin, () => 0.25);
}

function openFleetTab() {
  act(() => {
    root!.render(createElement(CommandView));
  });
  const milTabBtn = container!.querySelector(
    '[data-testid="command-tab-military"]'
  ) as HTMLButtonElement | null;
  expect(milTabBtn).not.toBeNull();
  act(() => {
    milTabBtn!.click();
  });
  const fleetToggle = container!.querySelector(
    '[data-testid="command-section-toggle-fleet"]'
  ) as HTMLButtonElement | null;
  if (fleetToggle && fleetToggle.getAttribute('aria-expanded') === 'false') {
    act(() => {
      fleetToggle.click();
    });
  }
}

function setSelectValue(el: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
  window.localStorage.clear();
  orderMoveMock.mockClear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'command',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: makeAlliedMapPilot(),
    adminConfig: cloneAdmin(baseAdminSnapshot),
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  if (basePilotSnapshot) {
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
});

describe('TASK BR-21 — CommandFleetTab ("Bộ Tư lệnh") UI', () => {
  it('(a) tab renders summary numbers, labelled status bar, and one card per fleet', () => {
    openFleetTab();

    const tab = container!.querySelector('[data-testid="command-fleet-tab"]');
    expect(tab).not.toBeNull();

    const summary = container!.querySelector('[data-testid="fleet-summary-line"]');
    expect(summary?.textContent).toContain('10 hạm đội chính quy');
    expect(summary?.textContent).toContain('200/100 GEAR');

    const labels = container!.querySelector('[data-testid="fleet-status-labels"]');
    expect(labels?.textContent).toContain('Tại thủ đô: 10');

    const allyFleets = useGameStore.getState().pilot.fleets!.ally;
    const regularFleets = allyFleets.filter((f) => f.kind !== 'commander');
    expect(allyFleets.length).toBe(15);
    expect(regularFleets.length).toBe(10);
    const cards = container!.querySelectorAll('[data-testid^="fleet-card-"]');
    expect(cards.length).toBe(10);

    for (const f of regularFleets) {
      const card = container!.querySelector(`[data-testid="fleet-card-${f.id}"]`);
      expect(card).not.toBeNull();
      expect(card?.textContent).toContain(f.name);
      if (f.admiralId) {
        expect(card?.textContent).toContain('Đô đốc ');
        expect(card?.textContent).toContain('Chuyên môn:');
      } else {
        expect(card?.textContent).toContain('Chưa bổ nhiệm đô đốc');
      }
    }
  });

  it('(b) Điều tới căn cứ shows route days, calls orderMove, and turns Tự điều switch off', () => {
    openFleetTab();

    const firstFleet = useGameStore.getState().pilot.fleets!.ally[0];
    expect(firstFleet.autoOrders).toBe(true);

    const expandBtn = container!.querySelector(
      `[data-testid="fleet-expand-${firstFleet.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      expandBtn.click();
    });

    const moveBtn = container!.querySelector(
      `[data-testid="fleet-btn-move-${firstFleet.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      moveBtn.click();
    });

    const baseSelect = container!.querySelector(
      '[data-testid="fleet-move-base-select"]'
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(baseSelect, 'debris_belt');
    });

    const routeDays = container!.querySelector(
      '[data-testid="fleet-move-route-days"]'
    );
    expect(routeDays?.textContent).toMatch(/Tổng thời gian hành quân: \d+ ngày/);

    const confirmBtn = container!.querySelector(
      '[data-testid="fleet-move-confirm"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });

    expect(orderMoveMock).toHaveBeenCalledTimes(1);
    expect(orderMoveMock.mock.calls[0][1]).toBe(firstFleet.id);
    expect(orderMoveMock.mock.calls[0][2]).toBe('debris_belt');

    const updated = useGameStore
      .getState()
      .pilot.fleets!.ally.find((f) => f.id === firstFleet.id)!;
    expect(updated.status).toBe('moving');
    expect(updated.autoOrders).toBe(false);

    const autoToggle = container!.querySelector(
      `[data-testid="fleet-auto-toggle-${firstFleet.id}"]`
    );
    expect(autoToggle?.getAttribute('aria-checked')).toBe('false');
    expect(autoToggle?.textContent).toContain('Tự điều TẮT');
  });

  it('(c) moving fleet shows progress + [Thu hồi]; enemy move hidden at intel 0 and shown as "hạm đội không rõ" at intel 1', () => {
    const pilot = makeAlliedMapPilot();
    const allyFleet = pilot.fleets!.ally[0];
    const movingPilot = orderMove(
      pilot,
      allyFleet.id,
      'debris_belt',
      'defend',
      10,
      DEFAULT_FLEETS_CONFIG,
      { source: 'commander' }
    ).pilot;

    // Make enemy fleet move toward aegis_relay (not unlocked & not adjacent to allied -> intel 0)
    const enemyFleet = movingPilot.fleets!.enemy[0];
    enemyFleet.admiralId = null;
    enemyFleet.status = 'moving';
    enemyFleet.locationId = 'border_outpost';
    enemyFleet.targetId = 'aegis_relay';
    enemyFleet.etaDay = 15;

    useGameStore.setState({
      pilot: {
        ...movingPilot,
        worldClock: { ...movingPilot.worldClock!, worldDay: 11.5 },
      },
    });

    openFleetTab();

    const moveRow = container!.querySelector(
      `[data-testid="marching-row-${allyFleet.id}"]`
    );
    expect(moveRow).not.toBeNull();
    expect(moveRow?.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(
      moveRow?.querySelector(`[data-testid="marching-progress-${allyFleet.id}"]`)
        ?.textContent
    ).toContain('%');
    const recallBtn = moveRow?.querySelector(
      `[data-testid="marching-recall-${allyFleet.id}"]`
    );
    expect(recallBtn?.textContent).toContain('Thu hồi');

    // Intel 0 -> enemy move hidden
    expect(
      container!.querySelector('[data-testid="marching-enemy-intel"]')
    ).toBeNull();

    // Raise intel on aegis_relay to level 1 (unlocked without adjacent allied base) -> "hạm đội không rõ"
    const nextPilot = clonePilot(useGameStore.getState().pilot);
    nextPilot.unlockedSectorIds = Array.from(
      new Set([...(nextPilot.unlockedSectorIds ?? []), 'aegis_relay'])
    );
    act(() => {
      useGameStore.setState({ pilot: nextPilot });
    });

    const enemyBlock = container!.querySelector(
      '[data-testid="marching-enemy-intel"]'
    );
    expect(enemyBlock).not.toBeNull();
    expect(enemyBlock?.textContent).toContain('hạm đội không rõ');
  });

  it('(d) log filters filter fleetLog entries by the 4 chips', () => {
    const pilot = makeAlliedMapPilot();
    const fid = pilot.fleets!.ally[0].id;
    pilot.fleetLog = [
      {
        day: 1,
        faction: 'ally',
        fleetId: fid,
        kind: 'order_cmd',
        params: { sectorId: 'n2' },
        textVi: 'Lệnh chỉ huy mẫu',
      },
      {
        day: 2,
        faction: 'ally',
        fleetId: fid,
        kind: 'order_auto',
        params: { sectorId: 'n3' },
        textVi: 'Tự điều mẫu',
      },
      {
        day: 3,
        faction: 'ally',
        fleetId: fid,
        kind: 'arrive',
        params: { sectorId: 'n2' },
        textVi: 'Hành quân tới nơi mẫu',
      },
      {
        day: 4,
        faction: 'ally',
        fleetId: fid,
        kind: 'battle',
        params: { sectorId: 'n2' },
        textVi: 'Tham chiến mẫu',
      },
    ];
    useGameStore.setState({ pilot });
    openFleetTab();

    // Log section is closed by default -> open it
    const logToggle = container!.querySelector(
      '[data-testid="fleet-section-toggle-log"]'
    ) as HTMLButtonElement;
    act(() => {
      logToggle.click();
    });

    expect(
      container!.querySelectorAll('[data-testid^="fleet-log-entry-"]').length
    ).toBe(4);

    // Filter to [Trận]
    const battleChip = container!.querySelector(
      '[data-testid="fleet-log-filter-battle"]'
    ) as HTMLButtonElement;
    act(() => {
      battleChip.click();
    });
    const battleEntries = container!.querySelectorAll(
      '[data-testid^="fleet-log-entry-"]'
    );
    expect(battleEntries.length).toBe(1);
    expect(battleEntries[0].textContent).toContain('Tham chiến mẫu');

    // Add [Lệnh của Chỉ huy] -> 2 entries
    const cmdChip = container!.querySelector(
      '[data-testid="fleet-log-filter-order_cmd"]'
    ) as HTMLButtonElement;
    act(() => {
      cmdChip.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="fleet-log-entry-"]').length
    ).toBe(2);

    // Unselect both -> all 4 back
    act(() => {
      battleChip.click();
      cmdChip.click();
    });
    expect(
      container!.querySelectorAll('[data-testid^="fleet-log-entry-"]').length
    ).toBe(4);
  });
});
