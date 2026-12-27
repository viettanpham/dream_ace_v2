// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRosterGroup } from '../../data/characterRoster';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
const initialSetPolicySlot = useGameStore.getState().setPolicySlot;
const initialSetPolicySlotAuto = useGameStore.getState().setPolicySlotAuto;
const initialResolveInboxItem = useGameStore.getState().resolveInboxItem;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeAdmin(overrides?: {
  policies?: boolean;
  council?: boolean;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  return {
    ...base,
    baseLife: {
      ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
    },
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        policies: overrides?.policies ?? false,
        council: overrides?.council ?? false,
      },
    },
  };
}

function renderCommandViewAndOpenPolicyTab() {
  act(() => {
    root!.render(createElement(CommandView));
  });
  const nationTab = container!.querySelector(
    '[data-testid="command-tab-nation"]'
  ) as HTMLButtonElement | null;
  expect(nationTab).not.toBeNull();
  act(() => {
    nationTab!.click();
  });
  const policyToggle = container!.querySelector(
    '[data-testid="command-section-toggle-policy"]'
  ) as HTMLButtonElement | null;
  if (policyToggle && policyToggle.getAttribute('aria-expanded') === 'false') {
    act(() => {
      policyToggle.click();
    });
  }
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
    setPolicySlot: initialSetPolicySlot,
    setPolicySlotAuto: initialSetPolicySlotAuto,
    resolveInboxItem: initialResolveInboxItem,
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
    setPolicySlot: initialSetPolicySlot,
    setPolicySlotAuto: initialSetPolicySlotAuto,
    resolveInboxItem: initialResolveInboxItem,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('CMD-3 — Bộ chỉ huy tab Chính sách', () => {
  it('1) hidden when both switches OFF; renders "Chính sách áp dụng 1/2", Tự động/Anh chọn chips and "Trống"', () => {
    // Both switches OFF -> tab hidden
    act(() => {
      root!.render(createElement(CommandView));
    });
    expect(
      container!.querySelector('[data-testid="command-tab-policy"]')
    ).toBeNull();

    const pilot = clonePilot(useGameStore.getState().pilot);
    // Slot 0 = auto, Slot 1 = empty; also verify manual chip in a second pass
    pilot.nationPolicies = {
      slots: {
        posture: [null, null],
        domestic: ['tong_dong_vien', null],
        manualPosture: [false, false],
        manualDomestic: [false, false],
      },
    };

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ policies: true, council: false }),
      });
    });

    renderCommandViewAndOpenPolicyTab();

    const tabContent = container!.querySelector(
      '[data-testid="command-policy-tab"]'
    )!;
    expect(tabContent.textContent).toContain('Chính sách đang áp dụng (1/4)');
    expect(tabContent.textContent).not.toMatch(/Ô\s*[12]/);

    const card0 = container!.querySelector(
      '[data-testid="policy-active-card-domestic-0"]'
    )!;
    const card1 = container!.querySelector(
      '[data-testid="policy-active-card-domestic-1"]'
    )!;
    expect(card0.textContent).toContain('Chính sách áp dụng 1');
    expect(card0.textContent).toContain('Tổng động viên');
    expect(card0.textContent).toContain('Tự động');
    expect(card0.textContent).toContain('Chi phí tuyển quân -50%');
    expect(card1.textContent).toContain('Chính sách áp dụng 2');
    expect(card1.textContent).toContain('Trống');

    // Manual slot shows "Chỉ huy chọn" and [Trả về tự động] + inactive effect tag when applicable
    const adminWithLater = makeAdmin({ policies: true, council: false });
    adminWithLater.nation = {
      ...adminWithLater.nation!,
      policies: {
        postureSlots: 2,
        domesticSlots: 2,
        slots: 2,
        list: [
          ...DEFAULT_NATION_CONFIG.policies.list,
          {
            id: 'chinh_sach_dan_cu',
            nameVi: 'An sinh cư dân',
            nameEn: 'Civic Welfare',
            effects: [{ key: 'happinessPlus', value: 5 }],
          },
        ],
      },
    };
    const pilotManual = clonePilot(pilot);
    pilotManual.nationPolicies = {
      slots: {
        posture: [null, null],
        domestic: ['chinh_sach_dan_cu', null],
        manualPosture: [false, false],
        manualDomestic: [true, false],
      },
    };
    act(() => {
      useGameStore.setState({ pilot: pilotManual, adminConfig: adminWithLater });
    });

    const card0Manual = container!.querySelector(
      '[data-testid="policy-active-card-domestic-0"]'
    )!;
    expect(card0Manual.textContent).toContain('An sinh cư dân');
    expect(card0Manual.textContent).toContain('Chỉ huy chọn');
    expect(card0Manual.textContent).not.toContain('Chưa hoạt động');
    expect(
      container!.querySelector('[data-testid="policy-return-auto-domestic-0"]')
    ).not.toBeNull();
  });

  it('2) [Áp dụng] fills first empty slot; when all slots full opens replace dialog and calls setPolicySlot with chosen slot', () => {
    const setPolicySlotSpy = vi.fn(() => ({ ok: true }));
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.nationPolicies = {
      slots: {
        posture: [null, null],
        domestic: ['tong_dong_vien', null],
        manualPosture: [false, false],
        manualDomestic: [false, false],
      },
    };

    useGameStore.setState({
      pilot,
      adminConfig: makeAdmin({ policies: true, council: false }),
      setPolicySlot: setPolicySlotSpy,
    });

    renderCommandViewAndOpenPolicyTab();

    // First empty slot (index 1) should be targeted directly
    const applyEconomyBtn = container!.querySelector(
      '[data-testid="policy-apply-btn-uu_tien_kinh_te"]'
    ) as HTMLButtonElement | null;
    expect(applyEconomyBtn).not.toBeNull();

    act(() => {
      applyEconomyBtn!.click();
    });

    expect(setPolicySlotSpy).toHaveBeenCalledTimes(1);
    expect(setPolicySlotSpy).toHaveBeenLastCalledWith(
      1,
      'uu_tien_kinh_te',
      'domestic'
    );
    expect(container!.textContent).toContain(
      'Chính sách này sẽ do chỉ huy chọn, không tự động đổi nữa'
    );

    // Now make all slots full -> clicking [Áp dụng] on another policy opens replace dialog
    const fullPilot = clonePilot(pilot);
    fullPilot.nationPolicies = {
      slots: {
        posture: [null, null],
        domestic: ['tong_dong_vien', 'uu_tien_kinh_te'],
        manualPosture: [false, false],
        manualDomestic: [false, false],
      },
    };
    act(() => {
      useGameStore.setState({ pilot: fullPilot });
    });

    const applyPatrolsBtn = container!.querySelector(
      '[data-testid="policy-apply-btn-tang_cuong_tuan_tra"]'
    ) as HTMLButtonElement | null;
    expect(applyPatrolsBtn).not.toBeNull();

    act(() => {
      applyPatrolsBtn!.click();
    });

    const dialog = container!.querySelector(
      '[data-testid="policy-replace-dialog"]'
    );
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain('Thay chính sách nào?');
    expect(dialog!.textContent).toContain('Tổng động viên');
    expect(dialog!.textContent).toContain('Ưu tiên kinh tế');
    expect(dialog!.textContent).toContain(
      'Chính sách này sẽ do chỉ huy chọn, không tự động đổi nữa'
    );

    const opt1 = container!.querySelector(
      '[data-testid="policy-replace-option-1"]'
    ) as HTMLButtonElement;
    act(() => {
      opt1.click();
    });

    const confirmBtn = container!.querySelector(
      '[data-testid="policy-replace-confirm"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });

    expect(setPolicySlotSpy).toHaveBeenCalledTimes(2);
    expect(setPolicySlotSpy).toHaveBeenLastCalledWith(
      1,
      'tang_cuong_tuan_tra',
      'domestic'
    );
    expect(
      container!.querySelector('[data-testid="policy-replace-dialog"]')
    ).toBeNull();
  });

  it('3) council card displays vote counts and voters, and [Phủ quyết] / [Ủng hộ] call resolveInboxItem with reject / approve', () => {
    const resolveInboxSpy = vi.fn(() => ({ ok: true }));
    const vssManagers = getRosterGroup('vss_manager');
    const mgrA = vssManagers[0];
    const mgrB = vssManagers[1];
    expect(mgrA).toBeDefined();
    expect(mgrB).toBeDefined();

    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.worldClock = {
      ...(pilot.worldClock ?? {
        worldDay: 10,
        lastSimTimestamp: 0,
        lastMonthProcessed: 0,
        lastYearProcessed: 0,
        paused: false,
      }),
      worldDay: 10,
    };
    pilot.nationPolicies = {
      slots: {
        posture: [null, null],
        domestic: ['tong_dong_vien', null],
        manualPosture: [false, false],
        manualDomestic: [false, false],
      },
      lastProposalMonth: 3,
    };
    pilot.managers = {
      byId: {
        [mgrA.id]: {
          status: 'active',
          sectorId: 's-1',
        },
        [mgrB.id]: {
          status: 'active',
          sectorId: 's-2',
        },
      },
      candidateIds: [],
      candidatesMonth: 0,
    };

    const proposalItem: NationInboxItem = {
      id: 'council-prop-1',
      kind: 'council_policy',
      action: 'council_policy',
      createdDay: 10,
      deadlineDay: 12.21,
      risk: 'medium',
      status: 'open',
      councilPick: 'approve',
      payload: {
        slot: 0,
        from: 'tong_dong_vien',
        to: 'tang_cuong_tuan_tra',
        votesFor: 4,
        votesAgainst: 2,
        votes: [{ [mgrA.id]: true }, { [mgrB.id]: false }],
      },
    };
    pilot.nationInbox = { items: [proposalItem] };

    useGameStore.setState({
      pilot,
      adminConfig: makeAdmin({ policies: true, council: true }),
      resolveInboxItem: resolveInboxSpy,
    });

    renderCommandViewAndOpenPolicyTab();

    const councilSection = container!.querySelector(
      '[data-testid="policy-council-section"]'
    )!;
    expect(councilSection.textContent).toContain(
      'Hội đồng (2 trưởng căn cứ đang nhiệm)'
    );
    expect(councilSection.textContent).toContain(
      'Đề xuất: [Liên Minh VSS] Tổng động viên → [Liên Minh VSS] Tăng cường tuần tra · 4 thuận / 2 chống · còn'
    );
    expect(councilSection.textContent).toContain(`${mgrA.name} ✓`);
    expect(councilSection.textContent).toContain(`${mgrB.name} ✗`);
    expect(councilSection.textContent).toContain(
      'Hết hạn mà chỉ huy không bấm: kết quả hội đồng được áp dụng'
    );
    expect(councilSection.textContent).toContain('Đề xuất tiếp theo: tháng 06/2150');

    const vetoBtn = container!.querySelector(
      '[data-testid="policy-council-veto-btn"]'
    ) as HTMLButtonElement;
    const supportBtn = container!.querySelector(
      '[data-testid="policy-council-support-btn"]'
    ) as HTMLButtonElement;

    act(() => {
      vetoBtn.click();
    });
    expect(resolveInboxSpy).toHaveBeenCalledWith('council-prop-1', 'reject');

    act(() => {
      supportBtn.click();
    });
    expect(resolveInboxSpy).toHaveBeenCalledWith('council-prop-1', 'approve');
  });
});
