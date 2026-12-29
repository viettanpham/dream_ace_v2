// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import { getMapLanes, getMapNodes } from '../../data/maps';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { isVisible } from '../../engine/frontline';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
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
const initialTransferToNation = useGameStore.getState().transferCommanderToNation;
const initialWithdrawNation = useGameStore.getState().withdrawNationToCommander;
const initialResolveInbox = useGameStore.getState().resolveInboxItem;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeAdmin(overrides?: {
  economy?: boolean;
  withdraw?: boolean;
  subsidyInbox?: boolean;
  council?: boolean;
  managers?: boolean;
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
        ...DEFAULT_NATION_CONFIG.switches,
        withdraw: overrides?.withdraw ?? false,
        subsidyInbox: overrides?.subsidyInbox ?? false,
        council: overrides?.council ?? false,
        managers: overrides?.managers ?? false,
      },
    },
  };
}

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function getAlliedSectorId(pilot: PilotAccount): string {
  const nodes = getMapNodes();
  const allied = nodes.find(
    (n) => pilot.baseStates?.[n.id]?.faction === 'allied' && isVisible(pilot, n.id)
  );
  return allied?.id ?? nodes[0].id;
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
    activeTab: 'command',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: makeAdmin(),
    setActiveTab: initialSetActiveTab,
    selectSector: initialSelectSector,
    transferCommanderToNation: initialTransferToNation,
    withdrawNationToCommander: initialWithdrawNation,
    resolveInboxItem: initialResolveInbox,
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
    transferCommanderToNation: initialTransferToNation,
    withdrawNationToCommander: initialWithdrawNation,
    resolveInboxItem: initialResolveInbox,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('CMD-2 — Nation Fund, Inbox, Sidebar Badge & Base Situation Dialog', () => {
  it('1) renders Quỹ quốc gia balance, last month ledger summary, withdraw limit text, and capped 20 newest-first ledger', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);

    // Switches OFF: new tabs do NOT appear
    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ managers: true }),
      });
      root!.render(createElement(CommandView));
    });
    expect(container!.querySelector('[data-testid="command-tab-fund"]')).toBeNull();
    expect(container!.querySelector('[data-testid="command-tab-inbox"]')).toBeNull();

    // Enable economy + withdraw
    pilot.campaignMonth = 2;
    pilot.nationFund = 125400;
    pilot.credits = 20000;
    pilot.worldClock = { ...pilot.worldClock, worldDay: 35 };
    pilot.nationLedger = [
      // Out of last-month window (day 1)
      { day: 1, kind: 'income', amount: 5000, sectorId },
      // 22 entries within last month (day 10..34) to test 20-line cap + newest-first order
      ...Array.from({ length: 19 }, (_, idx) => ({
        day: 10 + idx,
        kind: 'deposit' as const,
        amount: 100,
      })),
      { day: 30, kind: 'income', amount: 8200, sectorId },
      { day: 30, kind: 'subsidy_auto', amount: -2000, sectorId },
      { day: 30, kind: 'salary', amount: -9800 },
    ];

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ economy: true, withdraw: true }),
      });
    });

    const fundTabBtn = container!.querySelector(
      '[data-testid="command-tab-nation"]'
    ) as HTMLButtonElement | null;
    expect(fundTabBtn).not.toBeNull();

    act(() => {
      fundTabBtn!.click();
    });

    expect(
      container!.querySelector('[data-testid="command-fund-balance"]')?.textContent
    ).toBe('125.400 CR');
    expect(
      container!.querySelector('[data-testid="command-fund-last-month"]')
        ?.textContent
    ).toBe(
      'Tháng trước: +8.200 thu từ căn cứ · −2.000 trợ cấp · −9.800 lương nhân sự'
    );
    expect(
      container!.querySelector('[data-testid="command-fund-withdraw-limit"]')
        ?.textContent
    ).toBe('Tháng này rút tối đa 3.762 CR (3% quỹ, trần 1.000.000) · đã rút 0');
    expect(
      container!.querySelector('[data-testid="command-fund-wp-note"]')?.textContent
    ).toContain('WP của quốc gia không rút được');

    const ledgerRows = Array.from(
      container!.querySelectorAll('[data-testid^="command-fund-ledger-row-"]')
    );
    expect(ledgerRows).toHaveLength(20);
    // Newest first (salary at day 30 is last appended -> first rendered)
    expect(ledgerRows[0].textContent).toContain('Lương nhân sự');
    expect(ledgerRows[2].textContent).toContain(getSectorName('vi', sectorId));
  });

  it('2) deposit and withdraw call store actions and display errors / update limit', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.campaignMonth = 1;
    pilot.nationFund = 100000;
    pilot.credits = 50000;
    pilot.warPoints = 500;

    const depositSpy = vi.fn((amount: number) =>
      initialTransferToNation(amount)
    );
    const withdrawSpy = vi.fn((amount: number) =>
      initialWithdrawNation(amount)
    );

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ economy: true, withdraw: true }),
        transferCommanderToNation: depositSpy,
        withdrawNationToCommander: withdrawSpy,
      });
      root!.render(createElement(CommandView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-nation"]'
        ) as HTMLButtonElement
      ).click();
    });

    const depInput = container!.querySelector(
      '[data-testid="command-fund-deposit-input"]'
    ) as HTMLInputElement;
    const depBtn = container!.querySelector(
      '[data-testid="command-fund-deposit-btn"]'
    ) as HTMLButtonElement;

    act(() => {
      setReactInputValue(depInput, '1500');
    });
    act(() => {
      depBtn.click();
    });

    expect(depositSpy).toHaveBeenCalledWith(1500);
    expect(useGameStore.getState().pilot.nationFund).toBe(101500);
    expect(useGameStore.getState().pilot.credits).toBe(48500);

    const wdInput = container!.querySelector(
      '[data-testid="command-fund-withdraw-input"]'
    ) as HTMLInputElement;
    const wdBtn = container!.querySelector(
      '[data-testid="command-fund-withdraw-btn"]'
    ) as HTMLButtonElement;

    act(() => {
      setReactInputValue(wdInput, '1000');
    });
    act(() => {
      wdBtn.click();
    });

    expect(withdrawSpy).toHaveBeenCalledWith(1000);
    expect(useGameStore.getState().pilot.credits).toBe(49500);
    expect(useGameStore.getState().pilot.warPoints).toBe(500);
    expect(
      container!.querySelector('[data-testid="command-fund-withdraw-limit"]')
        ?.textContent
    ).toContain('đã rút 1.000');

    // Over-limit withdraw shows failure reason
    act(() => {
      setReactInputValue(wdInput, '50000');
    });
    act(() => {
      wdBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="command-fund-withdraw-reason"]')
        ?.textContent
    ).toContain('Vượt hạn mức rút tháng này');
  });

  it('3) Hộp thư renders open/closed cards, expiry texts, and the 4 decision buttons call resolveInboxItem with the right choice/payer', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    // 2 days 5 hours remaining from worldDay 9.7916 to deadline 12 => 2.2084d
    pilot.worldClock = { ...pilot.worldClock, worldDay: 9 + 19 / 24 };
    pilot.nationFund = 50000;
    pilot.credits = 50000;

    const items: NationInboxItem[] = [
      {
        id: 'ni_sub_1',
        kind: 'subsidy',
        action: 'subsidy_over_cap',
        sectorId,
        amount: 12000,
        risk: 'safe',
        createdDay: 9,
        deadlineDay: 12,
        councilPick: 'partial',
        councilAmount: 8000,
        status: 'open',
      },
      {
        id: 'ni_danger_1',
        kind: 'council_policy',
        action: 'national_policy_change',
        risk: 'danger',
        createdDay: 9,
        deadlineDay: 12,
        councilPick: 'approve',
        status: 'open',
      },
      {
        id: 'ni_closed_1',
        kind: 'subsidy',
        action: 'subsidy_over_cap',
        sectorId,
        amount: 4000,
        risk: 'safe',
        createdDay: 1,
        deadlineDay: 4,
        councilPick: 'reject',
        status: 'rejected',
        resolvedBy: 'commander',
      },
    ];
    pilot.nationInbox = { items };

    const resolveSpy = vi.fn((id, choice, payer) => {
      if (id === 'ni_sub_1' && choice === 'approve' && payer === 'nation') {
        return { ok: false as const, reason: 'no_money' as const };
      }
      return initialResolveInbox(id, choice, payer);
    });

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ subsidyInbox: true, council: true }),
        resolveInboxItem: resolveSpy,
      });
      root!.render(createElement(CommandView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-inbox"]'
        ) as HTMLButtonElement
      ).click();
    });

    const safeCardText =
      container!.querySelector('[data-testid="inbox-card-ni_sub_1"]')
        ?.textContent ?? '';
    expect(safeCardText).toContain('Xin trợ cấp');
    expect(safeCardText).toContain(getSectorName('vi', sectorId));
    expect(safeCardText).toContain('12.000 CR');
    expect(safeCardText).toContain('Hội đồng đề xuất: Duyệt 8.000');
    expect(safeCardText).toContain('Hạn: còn 2 ngày 5 giờ');
    expect(safeCardText).toContain('An toàn');
    expect(
      container!.querySelector('[data-testid="inbox-expiry-rule-ni_sub_1"]')
        ?.textContent
    ).toBe('Hết hạn: hội đồng tự quyết');

    expect(
      container!.querySelector('[data-testid="inbox-risk-ni_danger_1"]')
        ?.textContent
    ).toBe('Nguy hiểm');
    expect(
      container!.querySelector('[data-testid="inbox-expiry-rule-ni_danger_1"]')
        ?.textContent
    ).toBe('Hết hạn: không làm gì, chờ chỉ huy quyết định');

    // Closed section is collapsed by default
    expect(
      container!.querySelector('[data-testid="inbox-closed-toggle"]')?.textContent
    ).toContain('Đã xử lý (1)');
    expect(
      container!.querySelector('[data-testid="command-inbox-closed-list"]')
    ).toBeNull();
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container!.querySelector('[data-testid="command-inbox-closed-list"]')
    ).not.toBeNull();

    // Test failure reason on approve then commander_wallet, council, reject
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-btn-approve-ni_sub_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(resolveSpy).toHaveBeenLastCalledWith('ni_sub_1', 'approve', 'nation');
    expect(
      container!.querySelector('[data-testid="inbox-reason-ni_sub_1"]')
        ?.textContent
    ).toContain('Không đủ CR để chi trả');

    const payerSelect = container!.querySelector(
      '[data-testid="inbox-payer-select-ni_sub_1"]'
    ) as HTMLSelectElement;
    expect(payerSelect).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        'value'
      )?.set;
      setter?.call(payerSelect, 'commander');
      payerSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-btn-approve-ni_sub_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(resolveSpy).toHaveBeenLastCalledWith(
      'ni_sub_1',
      'approve',
      'commander'
    );

    // Put another open item to verify [Theo hội đồng] and [Từ chối]
    act(() => {
      const cur = clonePilot(useGameStore.getState().pilot);
      cur.nationInbox = {
        items: [
          ...cur.nationInbox!.items,
          {
            id: 'ni_sub_2',
            kind: 'subsidy',
            action: 'subsidy_over_cap',
            sectorId,
            amount: 3000,
            risk: 'medium',
            createdDay: 9,
            deadlineDay: 12,
            councilPick: 'partial',
            councilAmount: 1500,
            status: 'open',
          },
        ],
      };
      useGameStore.setState({ pilot: cur });
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-btn-council-ni_sub_2"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(resolveSpy).toHaveBeenLastCalledWith('ni_sub_2', 'partial', 'nation');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-btn-reject-ni_danger_1"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(resolveSpy).toHaveBeenLastCalledWith('ni_danger_1', 'reject');
  });

  it('4) shows red open-item badge count on Sidebar Bộ chỉ huy & Hộp thư tab, hidden at 0 or when switches OFF', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    pilot.nationInbox = {
      items: [
        {
          id: 'ni_b1',
          kind: 'subsidy',
          action: 'subsidy_over_cap',
          sectorId,
          amount: 5000,
          risk: 'safe',
          createdDay: 1,
          deadlineDay: 4,
          councilPick: 'partial',
          councilAmount: 2500,
          status: 'open',
        },
        {
          id: 'ni_b2',
          kind: 'council_policy',
          action: 'national_policy_change',
          risk: 'danger',
          createdDay: 1,
          deadlineDay: 4,
          councilPick: 'approve',
          status: 'open',
        },
        {
          id: 'ni_b3',
          kind: 'subsidy',
          action: 'subsidy_over_cap',
          sectorId,
          amount: 1000,
          risk: 'safe',
          createdDay: 1,
          deadlineDay: 4,
          councilPick: 'reject',
          status: 'rejected',
          resolvedBy: 'commander',
        },
      ],
    };

    // Renders both SidebarNav and CommandView together
    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ subsidyInbox: true }),
      });
      root!.render(
        createElement(
          'div',
          null,
          createElement(SidebarNav),
          createElement(CommandView)
        )
      );
    });

    expect(
      container!.querySelector('[data-testid="nav-desktop-command-badge"]')
        ?.textContent
    ).toBe('2');
    expect(
      container!.querySelector('[data-testid="nav-mobile-command-badge"]')
        ?.textContent
    ).toBe('2');
    expect(
      container!.querySelector('[data-testid="command-tab-inbox-badge"]')
        ?.textContent
    ).toBe('2');

    // Close both open items -> badge disappears
    act(() => {
      const cur = clonePilot(useGameStore.getState().pilot);
      cur.nationInbox = {
        items: cur.nationInbox!.items.map((it) => ({
          ...it,
          status: 'approved',
          resolvedBy: 'commander',
        })),
      };
      useGameStore.setState({ pilot: cur });
    });

    expect(
      container!.querySelector('[data-testid="nav-desktop-command-badge"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="nav-mobile-command-badge"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="command-tab-inbox-badge"]')
    ).toBeNull();
  });

  it('5) clicking base chip in inbox card opens BaseSituationDialog (no map jump) with economy/clash/manager lines, decision closes it, and Xem trên bản đồ navigates', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    const lanes = getMapLanes();
    const frontierLane = lanes.find(
      (l) =>
        isVisible(pilot, l.from) &&
        pilot.baseStates?.[l.from]?.faction === 'allied'
    );
    const sectorId = frontierLane?.from ?? getAlliedSectorId(pilot);
    const otherId =
      frontierLane?.to ?? nodes.find((n) => n.id !== sectorId)!.id;

    pilot.baseStates[otherId] = {
      ...pilot.baseStates[otherId],
      faction: 'hostile',
      status: 'operational',
    };
    const vssManagers = getRosterGroup('vss_manager');
    pilot.worldClock = { ...pilot.worldClock, worldDay: 10 };
    pilot.nationFund = 40000;
    pilot.baseStates[sectorId] = {
      ...pilot.baseStates[sectorId],
      faction: 'allied',
      status: 'operational',
      underAttack: true,
      attackFromSectorId: otherId,
      raidDeadlineDay: 12,
      life: {
        score: 65,
        pop: 2500,
        supply: 75,
        fund: 1000,
        tier: 2,
        traits: [],
        buildings: [],
        garrison: { ready: 3, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        lastUpdateDay: 10,
      },
    };
    pilot.managers = {
      byId: {
        [vssManagers[0].id]: { status: 'active', sectorId },
      },
      candidateIds: [],
      candidatesMonth: 1,
    };
    pilot.nationInbox = {
      items: [
        {
          id: 'ni_dlg_1',
          kind: 'subsidy',
          action: 'subsidy_over_cap',
          sectorId,
          amount: 12000,
          risk: 'safe',
          createdDay: 9,
          deadlineDay: 12,
          councilPick: 'partial',
          councilAmount: 8000,
          status: 'open',
        },
      ],
    };

    const setActiveTabSpy = vi.fn((tab) => {
      useGameStore.setState({ activeTab: tab });
    });
    const selectSectorSpy = vi.fn((id: string) => {
      useGameStore.setState({ selectedSectorId: id });
    });

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({
          economy: true,
          subsidyInbox: true,
          managers: true,
        }),
        setActiveTab: setActiveTabSpy,
        selectSector: selectSectorSpy,
      });
      root!.render(createElement(CommandView));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-inbox"]'
        ) as HTMLButtonElement
      ).click();
    });

    // Click base chip -> must NOT navigate to map, must open BaseSituationDialog
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-base-chip-ni_dlg_1"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(setActiveTabSpy).not.toHaveBeenCalled();
    const dialog = container!.querySelector(
      '[data-testid="base-situation-dialog"]'
    );
    expect(dialog).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="base-situation-title"]')
        ?.textContent
    ).toBe(`Tình hình căn cứ · ${getSectorName('vi', sectorId)}`);

    const econText =
      container!.querySelector('[data-testid="base-situation-economy"]')
        ?.textContent ?? '';
    expect(econText).toContain('Quỹ căn cứ: 1.000 CR');
    expect(econText).toContain('Thu hàng tháng');
    expect(econText).toContain('Chi phí tháng');
    expect(econText).toContain('Thâm hụt tháng này: 12.000 CR');
    expect(econText).toContain('Đồn trú: 3/');
    expect(econText).toContain('Tiếp tế: 75%');

    const clashText =
      container!.querySelector('[data-testid="base-situation-clash"]')
        ?.textContent ?? '';
    expect(clashText).toContain(
      `Đang bị tập kích từ ${getSectorName('vi', otherId)} · hạn còn 2 ngày`
    );
    expect(clashText).toContain('Căng thẳng biên giới');

    expect(
      container!.querySelector('[data-testid="base-situation-manager"]')
        ?.textContent
    ).toContain(vssManagers[0].name);

    // Decision button inside dialog resolves item and closes dialog
    act(() => {
      (
        container!.querySelector(
          '[data-testid="base-situation-btn-reject"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container!.querySelector('[data-testid="base-situation-dialog"]')
    ).toBeNull();
    expect(useGameStore.getState().pilot.nationInbox!.items[0].status).toBe(
      'rejected'
    );

    // Open closed or new open item dialog & test "Xem trên bản đồ"
    act(() => {
      const cur = clonePilot(useGameStore.getState().pilot);
      cur.nationInbox = {
        items: [
          {
            id: 'ni_dlg_2',
            kind: 'subsidy',
            action: 'subsidy_over_cap',
            sectorId,
            amount: 5000,
            risk: 'safe',
            createdDay: 10,
            deadlineDay: 13,
            councilPick: 'partial',
            councilAmount: 3000,
            status: 'open',
          },
        ],
      };
      useGameStore.setState({ pilot: cur });
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-base-chip-ni_dlg_2"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="base-situation-view-map"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(setActiveTabSpy).toHaveBeenCalledWith('map');
    expect(selectSectorSpy).toHaveBeenCalledWith(sectorId);
  });
});
