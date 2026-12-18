// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, NationInboxItem, PilotAccount } from '../../types/game';
import { safeGetSectorDisplayName } from '../command/BaseLinkChip';
import { CommandInboxTab } from '../command/CommandInboxTab';
import { CommandReadOnlyProvider } from '../command/CommandReadOnlyContext';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
const initialResolveInbox = useGameStore.getState().resolveInboxItem;

function clonePilot(pilot: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(pilot)) as PilotAccount;
}

function getAlliedSectorId(pilot: PilotAccount): string {
  const nodes = getMapNodes();
  const allied = nodes.find(
    (n) => (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === 'allied'
  );
  return allied?.id ?? nodes[0].id;
}

function ensureAlliedLife(pilot: PilotAccount, sectorId: string): void {
  const existing = pilot.baseStates?.[sectorId];
  pilot.baseStates[sectorId] = {
    ...existing,
    faction: 'allied',
    status: 'operational',
    underAttack: false,
    life: existing?.life ?? {
      score: 10,
      pop: 10,
      supply: 100,
      fund: 0,
      tier: 1,
      traits: [],
      buildings: [],
      garrison: { ready: 2, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      lastUpdateDay: 5,
    },
  };
}

function makeAdmin(): AdminConfig {
  return {
    ...baseAdminSnapshot!,
    nation: {
      ...DEFAULT_NATION_CONFIG,
      ...(baseAdminSnapshot?.nation ?? {}),
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        subsidyInbox: true,
        policies: true,
        council: true,
      },
    },
  };
}

describe('TASK INBOX-FIX-1 — CommandInboxTab policy card, payer selector & clickable history', () => {
  beforeEach(() => {
    const cur = useGameStore.getState();
    basePilotSnapshot = clonePilot(cur.pilot);
    baseAdminSnapshot = JSON.parse(JSON.stringify(cur.adminConfig)) as AdminConfig;
    useGameStore.setState({
      language: 'vi',
      adminConfig: makeAdmin(),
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
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: basePilotSnapshot,
        adminConfig: baseAdminSnapshot,
        resolveInboxItem: initialResolveInbox,
      });
    }
  });

  it('(a) policy card shows slot, A, B, votes and only 2 buttons', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.worldClock = { ...pilot.worldClock, worldDay: 10 };
    pilot.nationPolicies = {
      slots: {
        posture: ['phong_thu_chieu_sau', 'phat_trien_hoa_binh'],
        domestic: [null, null],
        manualPosture: [false, false],
        manualDomestic: [false, false],
      },
    };
    const item: NationInboxItem = {
      id: 'ni_pol_1',
      kind: 'council_policy',
      action: 'council_policy',
      risk: 'medium',
      createdDay: 10,
      deadlineDay: 12.5,
      councilPick: 'approve',
      status: 'open',
      payload: {
        group: 'posture',
        slot: 0,
        from: 'phong_thu_chieu_sau',
        to: 'tong_tien_cong',
        votesFor: 3,
        votesAgainst: 1,
      },
    };
    pilot.nationInbox = { items: [item] };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandInboxTab));
    });

    const card = container!.querySelector('[data-testid="inbox-card-ni_pol_1"]')!;
    expect(card).not.toBeNull();
    const text = card.textContent ?? '';
    expect(text).toContain('Đề xuất hội đồng · Tư thế (ô 1)');
    expect(text).toContain('Trung bình');
    expect(text).toContain('Đang chạy: [Liên Minh VSS] Phòng thủ chiều sâu');
    expect(text).toContain(
      'Hội đồng muốn đổi sang: [Liên Minh VSS] Tổng tiến công'
    );
    expect(text).toContain('Được:');
    expect(text).toContain('Mất: Tăng rank Cảnh giác x0,75; Thu nhập căn cứ -10%');
    expect(text).toContain('Hội đồng: 3 thuận · 1 chống');
    expect(text).toContain('Hạn còn 2 ngày 12 giờ · Hết hạn: hội đồng tự quyết');
    expect(text).toContain('Xung khắc: đang chạy [Liên Minh VSS] Phát triển hòa bình');

    const buttons = Array.from(card.querySelectorAll('button')).map(
      (b) => b.textContent
    );
    expect(buttons).toEqual(['Chấp thuận', 'Từ chối']);
  });

  it('(b) subsidy card shows the selector, no old wallet button', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    const item: NationInboxItem = {
      id: 'ni_sub_b',
      kind: 'subsidy',
      action: 'subsidy_over_cap',
      sectorId,
      amount: 12000,
      risk: 'safe',
      createdDay: 5,
      deadlineDay: 8,
      councilPick: 'partial',
      councilAmount: 6000,
      status: 'open',
    };
    pilot.nationInbox = { items: [item] };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandInboxTab));
    });

    const card = container!.querySelector('[data-testid="inbox-card-ni_sub_b"]')!;
    const select = card.querySelector(
      '[data-testid="inbox-payer-select-ni_sub_b"]'
    ) as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(select.value).toBe('nation');
    const optionTexts = Array.from(select.options).map((o) => o.textContent);
    expect(optionTexts).toEqual(['Quỹ quốc gia', 'Ví chỉ huy']);
    expect(
      card.querySelector('[data-testid="inbox-btn-commander-ni_sub_b"]')
    ).toBeNull();
    expect(card.textContent).not.toContain('Ví chỉ huy trả');
    expect(
      card.querySelector('[data-testid="inbox-payer-chosen-ni_sub_b"]')?.textContent
    ).toBe('Nguồn: Quỹ quốc gia');
    expect(
      card.querySelector('[data-testid="inbox-btn-council-ni_sub_b"]')?.textContent
    ).toBe('Theo hội đồng');
    expect(
      card.querySelector('[data-testid="inbox-btn-approve-ni_sub_b"]')?.textContent
    ).toBe('Duyệt đủ');
    expect(
      card.querySelector('[data-testid="inbox-btn-reject-ni_sub_b"]')?.textContent
    ).toBe('Từ chối');
  });

  it('(c) "Ví chỉ huy" option hidden for a non-commander viewer', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    const item: NationInboxItem = {
      id: 'ni_sub_c',
      kind: 'subsidy',
      action: 'subsidy_over_cap',
      sectorId,
      amount: 8000,
      risk: 'safe',
      createdDay: 5,
      deadlineDay: 8,
      councilPick: 'approve',
      status: 'open',
    };
    pilot.nationInbox = { items: [item] };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandInboxTab, { isCommander: false }));
    });

    const card = container!.querySelector('[data-testid="inbox-card-ni_sub_c"]')!;
    const select = card.querySelector(
      '[data-testid="inbox-payer-select-ni_sub_c"]'
    ) as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'Quỹ quốc gia',
    ]);
    expect(card.textContent).not.toContain('Ví chỉ huy');

    act(() => {
      root!.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: true,
          children: createElement(CommandInboxTab),
        })
      );
    });
    expect(container!.textContent).not.toContain('Ví chỉ huy');
  });

  it('(d) approve with Ví chỉ huy resolves as commander_wallet', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    ensureAlliedLife(pilot, sectorId);
    pilot.nationFund = 0;
    pilot.credits = 20000;
    const item: NationInboxItem = {
      id: 'ni_sub_d',
      kind: 'subsidy',
      action: 'subsidy_over_cap',
      sectorId,
      amount: 5000,
      risk: 'safe',
      createdDay: 5,
      deadlineDay: 8,
      councilPick: 'approve',
      status: 'open',
    };
    pilot.nationInbox = { items: [item] };

    const realResolve = useGameStore.getState().resolveInboxItem;
    const spy = vi.fn(realResolve);

    act(() => {
      useGameStore.setState({ pilot, resolveInboxItem: spy });
      root!.render(createElement(CommandInboxTab));
    });

    const select = container!.querySelector(
      '[data-testid="inbox-payer-select-ni_sub_d"]'
    ) as HTMLSelectElement;
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value'
    )!.set!;
    act(() => {
      nativeSetter.call(select, 'commander');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(
      container!.querySelector('[data-testid="inbox-payer-chosen-ni_sub_d"]')
        ?.textContent
    ).toBe('Nguồn: Ví chỉ huy');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-btn-approve-ni_sub_d"]'
        ) as HTMLButtonElement
      ).click();
    });

    expect(spy).toHaveBeenCalledWith('ni_sub_d', 'approve', 'commander');
    const updated = useGameStore
      .getState()
      .pilot.nationInbox?.items.find((i) => i.id === 'ni_sub_d');
    expect(updated?.status).toBe('approved');
    expect(updated?.resolvedChoice).toBe('commander_wallet');
    expect(updated?.resolvedPayer).toBe('commander');
    expect(useGameStore.getState().pilot.credits).toBe(15000);
  });

  it('(e) clicking a history row toggles the detail panel with the "Kết quả" line', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const sectorId = getAlliedSectorId(pilot);
    const closedPolicy: NationInboxItem = {
      id: 'ni_hist_pol',
      kind: 'council_policy',
      action: 'council_policy',
      risk: 'medium',
      createdDay: 5,
      deadlineDay: 8,
      councilPick: 'approve',
      status: 'rejected',
      resolvedBy: 'commander',
      resolvedDay: 6,
      resolvedChoice: 'reject',
      payload: {
        group: 'posture',
        slot: 0,
        from: null,
        to: 'tong_tien_cong',
        votesFor: 2,
        votesAgainst: 1,
      },
    };
    const closedSubsidyLegacy: NationInboxItem = {
      id: 'ni_hist_sub',
      kind: 'subsidy',
      action: 'subsidy_over_cap',
      sectorId,
      amount: 4000,
      risk: 'safe',
      createdDay: 1,
      deadlineDay: 4,
      councilPick: 'approve',
      status: 'approved',
      resolvedBy: 'commander',
      resolvedChoice: 'commander_wallet',
    };
    pilot.nationInbox = { items: [closedSubsidyLegacy, closedPolicy] };

    act(() => {
      useGameStore.setState({ pilot });
      root!.render(createElement(CommandInboxTab, { mode: 'full' }));
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle"]'
        ) as HTMLButtonElement
      ).click();
    });

    const polSummary =
      container!.querySelector('[data-testid="inbox-closed-toggle-ni_hist_pol"]')
        ?.textContent ?? '';
    expect(polSummary).toContain('Đổi chính sách · Tư thế ô 1');
    expect(polSummary).toContain('ô trống → [Liên Minh VSS] Tổng tiến công');
    expect(polSummary).toContain('Đã từ chối');
    expect(polSummary).toContain('Chỉ huy');

    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle-ni_hist_pol"]'
        ) as HTMLButtonElement
      ).click();
    });

    const polDetail = container!.querySelector(
      '[data-testid="inbox-closed-detail-ni_hist_pol"]'
    );
    expect(polDetail).not.toBeNull();
    expect(polDetail!.textContent).toContain('Đề xuất lúc');
    expect(polDetail!.textContent).toContain('Nội dung:');
    expect(polDetail!.textContent).toContain('Phiếu hội đồng: 2 thuận · 1 chống');
    expect(
      container!.querySelector('[data-testid="inbox-closed-result-ni_hist_pol"]')
        ?.textContent
    ).toContain('Kết quả: Chỉ huy · ');
    expect(
      container!.querySelector('[data-testid="inbox-closed-result-ni_hist_pol"]')
        ?.textContent
    ).toContain('giữ nguyên');

    // Clicking the second row opens it and closes the first (one open at a time)
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle-ni_hist_sub"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container!.querySelector('[data-testid="inbox-closed-detail-ni_hist_pol"]')
    ).toBeNull();
    const subDetail = container!.querySelector(
      '[data-testid="inbox-closed-detail-ni_hist_sub"]'
    );
    expect(subDetail).not.toBeNull();
    expect(subDetail!.textContent).toContain('4.000 CR');
    expect(subDetail!.textContent).toContain(
      safeGetSectorDisplayName('vi', sectorId)
    );
    expect(subDetail!.textContent).toContain('Ví chỉ huy');
    expect(subDetail!.textContent).toContain('—');

    // Works in mode 'history' and collapses on second click
    act(() => {
      root!.render(createElement(CommandInboxTab, { mode: 'history' }));
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle-ni_hist_pol"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container!.querySelector('[data-testid="inbox-closed-detail-ni_hist_pol"]')
    ).not.toBeNull();
    act(() => {
      (
        container!.querySelector(
          '[data-testid="inbox-closed-toggle-ni_hist_pol"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container!.querySelector('[data-testid="inbox-closed-detail-ni_hist_pol"]')
    ).toBeNull();
  });
});
