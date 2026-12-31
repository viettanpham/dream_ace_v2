// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { computeMonthlyIncomeSplit } from '../../engine/baseEconomy';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { sanitizeFleetsConfig } from '../../engine/fleets';
import { isVisible } from '../../engine/frontline';
import {
  computeMonthlyManagerSalaryTotal,
  getBaseManagerSeats,
} from '../../engine/managers';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { SidebarNav } from '../SidebarNav';
import { CommandView } from '../command/CommandView';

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

function makeAdmin(overrides?: {
  economy?: boolean;
  managers?: boolean;
  enemyLeaders?: boolean;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  return {
    ...base,
    baseLife: {
      ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
      switches: {
        ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG)
          .switches,
        economy: overrides?.economy ?? false,
      },
    },
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...(Object.fromEntries(
          Object.keys(DEFAULT_NATION_CONFIG.switches).map((k) => [k, false])
        ) as unknown as typeof DEFAULT_NATION_CONFIG.switches),
        managers: overrides?.managers ?? false,
        enemyLeaders: overrides?.enemyLeaders ?? false,
      },
    },
    fleets: {
      ...sanitizeFleetsConfig(base.fleets),
      switchOn: false,
    },
  };
}

function ensureTwoAlliedNodes(pilot: PilotAccount) {
  const nodes = getMapNodes();
  const allied = nodes.filter(
    (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
  );
  if (allied.length >= 2) return allied;
  const candidate = nodes.find((n) => !allied.some((a) => a.id === n.id))!;
  const prev = pilot.baseStates[candidate.id];
  pilot.baseStates[candidate.id] = {
    ...prev,
    faction: 'allied',
    status: 'operational',
  };
  return nodes.filter((n) => pilot.baseStates?.[n.id]?.faction === 'allied');
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'gear',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: makeAdmin(),
    setActiveTab: initialSetActiveTab,
    selectSector: initialSelectSector,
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
  useGameStore.setState({
    setActiveTab: initialSetActiveTab,
    selectSector: initialSelectSector,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('CMD-1a — Bộ chỉ huy VSS screen', () => {
  it('1) hides sidebar command item when all switches are OFF and shows it when economy or a nation switch is ON', () => {
    act(() => {
      root!.render(createElement(SidebarNav));
    });

    expect(
      container!.querySelector('[data-testid="nav-item-command"]')
    ).toBeNull();

    act(() => {
      useGameStore.setState({ adminConfig: makeAdmin({ managers: true }) });
    });

    const desktopBtn = container!.querySelector(
      '[data-testid="nav-item-command"]'
    );
    expect(desktopBtn).not.toBeNull();
    expect(desktopBtn?.textContent).toContain('Bộ chỉ huy');

    act(() => {
      useGameStore.setState({ adminConfig: makeAdmin({ economy: true }) });
    });
    expect(
      container!.querySelector('[data-testid="nav-item-command"]')
    ).not.toBeNull();
  });

  it('2) renders Overview numbers from fixture and switches to Nhật ký on "Xem tất cả"', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    const alliedNodes = ensureTwoAlliedNodes(pilot);
    expect(alliedNodes.length).toBeGreaterThanOrEqual(2);

    const firstId = alliedNodes[0].id;
    const secondId = alliedNodes[1].id;
    const vssManagers = getRosterGroup('vss_manager');
    pilot.name = 'Hưng Đạo';
    pilot.nationFund = 125400;
    pilot.baseStates[secondId] = {
      ...pilot.baseStates[secondId],
      underAttack: false,
    };
    pilot.baseStates[firstId] = {
      ...pilot.baseStates[firstId],
      underAttack: true,
      life: {
        score: 25,
        pop: 2000,
        supply: 90,
        fund: 5000,
        tier: 2,
        traits: [],
        buildings: [],
        garrison: { ready: 4, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        lastUpdateDay: 0,
      },
    };
    pilot.managers = {
      byId: {
        [vssManagers[0].id]: { status: 'active', sectorId: firstId },
        [vssManagers[1].id]: { status: 'reserve' },
      },
      candidateIds: [],
      candidatesMonth: 1,
    };
    pilot.worldNews = [
      {
        day: 5,
        kind: 'mission',
        sectorId: firstId,
        params: { missionKind: 'tuan_tra' },
      },
      {
        day: 12,
        kind: 'skirmish',
        sectorId: firstId,
        otherId: secondId,
        params: { winner: 'allied' },
      },
    ];

    const admin = makeAdmin({ economy: true, managers: true, enemyLeaders: true });
    const lifeCfg = sanitizeBaseLifeConfig(admin.baseLife);
    const expectedSplit = computeMonthlyIncomeSplit(
      pilot.baseStates,
      lifeCfg,
      nodes
    );
    const expectedSeats = alliedNodes.reduce(
      (sum, n) => sum + getBaseManagerSeats(pilot, n.id, admin.nation, lifeCfg),
      0
    );
    const expectedSalary = computeMonthlyManagerSalaryTotal(
      pilot.managers,
      admin.nation
    );

    act(() => {
      useGameStore.setState({ pilot, adminConfig: admin, activeTab: 'command' });
      root!.render(createElement(CommandView));
    });

    const vssToggle = container!.querySelector(
      '[data-testid="overview-vss-leader-toggle"]'
    ) as HTMLButtonElement | null;
    if (vssToggle && vssToggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        vssToggle.click();
      });
    }
    const leaderCardText =
      container!.querySelector('[data-testid="overview-vss-leader-card"]')
        ?.textContent ?? '';
    expect(leaderCardText).toContain('Tổng chỉ huy');
    expect(leaderCardText).toContain('Hưng Đạo');
    expect(leaderCardText).toContain('VSS');
    expect(
      container!.querySelector('[data-testid="command-nation-fund"]')
        ?.textContent
    ).toContain((125400).toLocaleString('vi-VN'));
    expect(
      container!.querySelector('[data-testid="command-monthly-split"]')
        ?.textContent
    ).toContain(expectedSplit.nationFundEarned.toLocaleString('vi-VN'));

    const countsText =
      container!.querySelector('[data-testid="command-overview-counts"]')
        ?.textContent ?? '';
    expect(countsText).toContain(`Căn cứ ta ${alliedNodes.length}`);
    expect(countsText).toContain('Bị tập kích 1');
    expect(countsText).toContain(`Trưởng căn cứ 1/${expectedSeats} ghế`);
    expect(countsText).toContain(
      `Lương nhân sự ${expectedSalary.toLocaleString('vi-VN')} CR/tháng`
    );

    const seeAllBtn = container!.querySelector(
      '[data-testid="command-overview-see-all"]'
    ) as HTMLButtonElement | null;
    expect(seeAllBtn).not.toBeNull();

    act(() => {
      seeAllBtn!.click();
    });

    expect(
      container!.querySelector('[data-testid="command-log-list"]')
    ).not.toBeNull();
  });

  it('3) sorts Bases table by danger score descending with non-clickable rows', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const alliedNodes = ensureTwoAlliedNodes(pilot);
    expect(alliedNodes.length).toBeGreaterThanOrEqual(2);

    const lowDangerId = alliedNodes[0].id;
    const highDangerId = alliedNodes[1].id;
    pilot.worldClock = {
      ...pilot.worldClock,
      worldDay: 6,
    };
    pilot.baseStates[lowDangerId] = {
      ...pilot.baseStates[lowDangerId],
      life: {
        score: 12,
        pop: 1500,
        supply: 80,
        fund: 2000,
        tier: 1,
        traits: [],
        buildings: [],
        garrison: { ready: 2, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        lastUpdateDay: 0,
      },
    };
    pilot.baseStates[highDangerId] = {
      ...pilot.baseStates[highDangerId],
      life: {
        score: 72,
        pop: 1800,
        supply: 65,
        fund: 4500,
        tier: 2,
        traits: [],
        buildings: [{ id: 'khu_dan_cu', level: 0, doneDay: 10 }],
        garrison: { ready: 5, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        lastUpdateDay: 0,
      },
    };

    const admin = makeAdmin({ economy: true, managers: false });
    act(() => {
      useGameStore.setState({ pilot, adminConfig: admin, activeTab: 'command' });
      root!.render(createElement(CommandView));
    });

    const basesTabBtn = container!.querySelector(
      '[data-testid="command-tab-bases"]'
    ) as HTMLButtonElement;
    act(() => {
      basesTabBtn.click();
    });

    const rows = Array.from(
      container!.querySelectorAll(
        '[data-testid="command-bases-table"] tbody tr'
      )
    );
    expect(rows.length).toBe(alliedNodes.length);
    expect(rows[0].getAttribute('data-testid')).toBe(
      `command-base-row-${highDangerId}`
    );
    expect(rows[0].textContent).toContain('(72)');
    expect(rows[0].textContent).toContain('Quyền quản lý');
    expect(rows[0].textContent).toContain('còn 4 ngày');

    // Row click must NOT navigate or select anything; only BaseLinkChip does.
    act(() => {
      (rows[0] as HTMLElement).click();
    });
    expect(useGameStore.getState().activeTab).toBe('command');
    expect(useGameStore.getState().selectedSectorId).toBeUndefined();
  });

  it('4) BaseLinkChip splits news names into chips and opens read-only BaseInfoDialog for visible and hidden sectors', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    const visibleNode = nodes.find(
      (n) =>
        pilot.baseStates?.[n.id]?.faction === 'allied' &&
        isVisible(pilot, n.id)
    )!;
    const hiddenNode = nodes.find((n) => !isVisible(pilot, n.id))!;
    expect(visibleNode).toBeDefined();
    expect(hiddenNode).toBeDefined();

    pilot.worldNews = [
      {
        day: 9,
        kind: 'skirmish',
        sectorId: visibleNode.id,
        otherId: hiddenNode.id,
        params: { winner: 'allied' },
      },
    ];

    const setActiveTabSpy = vi.fn((tab) => {
      useGameStore.setState({ activeTab: tab });
    });
    const selectSectorSpy = vi.fn((sectorId: string) => {
      if (!isVisible(useGameStore.getState().pilot, sectorId)) return;
      useGameStore.setState({ selectedSectorId: sectorId });
    });

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ economy: true }),
        activeTab: 'command',
        setActiveTab: setActiveTabSpy,
        selectSector: selectSectorSpy,
      });
      root!.render(createElement(CommandView));
    });

    const newsToggle = container!.querySelector(
      '[data-testid="overview-news-toggle"]'
    ) as HTMLButtonElement | null;
    if (newsToggle && newsToggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        newsToggle.click();
      });
    }

    const visibleChip = container!.querySelector(
      `[data-testid="base-link-chip-${visibleNode.id}"]`
    ) as HTMLButtonElement | null;
    const hiddenChip = container!.querySelector(
      `[data-testid="base-link-chip-${hiddenNode.id}"]`
    ) as HTMLButtonElement | null;

    expect(visibleChip).not.toBeNull();
    expect(visibleChip!.textContent).toBe(getSectorName('vi', visibleNode.id));
    expect(visibleChip!.disabled).toBe(false);

    expect(hiddenChip).not.toBeNull();
    expect(hiddenChip!.textContent).toBe(getSectorName('vi', hiddenNode.id));
    expect(hiddenChip!.disabled).toBe(false);

    act(() => {
      visibleChip!.click();
    });

    expect(setActiveTabSpy).not.toHaveBeenCalled();
    expect(selectSectorSpy).not.toHaveBeenCalled();
    expect(useGameStore.getState().activeTab).toBe('command');

    const visibleDialog = container!.querySelector(
      '[data-testid="base-info-dialog"]'
    );
    expect(visibleDialog).not.toBeNull();
    expect(
      visibleDialog!.querySelector('[data-testid="base-info-title"]')?.textContent
    ).toContain(getSectorName('vi', visibleNode.id));

    const closeBtn = visibleDialog!.querySelector(
      '[data-testid="base-info-close"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn).not.toBeNull();
    act(() => {
      closeBtn!.click();
    });
    expect(
      container!.querySelector('[data-testid="base-info-dialog"]')
    ).toBeNull();

    act(() => {
      hiddenChip!.click();
    });
    const hiddenDialog = container!.querySelector(
      '[data-testid="base-info-dialog"]'
    );
    expect(hiddenDialog).not.toBeNull();
    expect(
      hiddenDialog!.querySelector('[data-testid="base-info-title"]')?.textContent
    ).toContain(getSectorName('vi', hiddenNode.id));
    expect(
      hiddenDialog!.querySelector('[data-testid="base-info-no-intel"]')
    ).not.toBeNull();
  });

  it('5) Nhật ký orders worldNews newest first and filters by Tập kích / Xung đột / Nhiệm vụ', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    const s1 = nodes[0].id;
    const s2 = nodes[1].id;

    pilot.worldNews = [
      {
        day: 1,
        kind: 'pop_milestone',
        sectorId: s1,
        params: { toPct: 50, pop: 1200 },
      },
      {
        day: 2,
        kind: 'mission',
        sectorId: s1,
        params: { missionKind: 'tuan_tra' },
      },
      {
        day: 3,
        kind: 'skirmish',
        sectorId: s1,
        otherId: s2,
        params: { winner: 'allied' },
      },
      {
        day: 4,
        kind: 'raid',
        sectorId: s1,
        otherId: s2,
        params: { outcome: 'started', musterDays: 3 },
      },
    ];

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ economy: true }),
        activeTab: 'command',
      });
      root!.render(createElement(CommandView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-section-toggle-log"]'
        ) as HTMLButtonElement
      ).click();
    });

    const getItemsText = () =>
      Array.from(
        container!.querySelectorAll('[data-testid="command-log-list"] li')
      ).map((li) => li.textContent ?? '');

    const allItems = getItemsText();
    expect(allItems).toHaveLength(4);
    expect(allItems[0]).toContain('05/01/2150');
    expect(allItems[3]).toContain('02/01/2150');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-log-filter-raid"]'
        ) as HTMLButtonElement
      ).click();
    });
    const raidItems = getItemsText();
    expect(raidItems).toHaveLength(1);
    expect(raidItems[0]).toContain('05/01/2150');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-log-filter-clash"]'
        ) as HTMLButtonElement
      ).click();
    });
    const clashItems = getItemsText();
    expect(clashItems).toHaveLength(1);
    expect(clashItems[0]).toContain('04/01/2150');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-log-filter-mission"]'
        ) as HTMLButtonElement
      ).click();
    });
    const missionItems = getItemsText();
    expect(missionItems).toHaveLength(1);
    expect(missionItems[0]).toContain('03/01/2150');
  });
});
