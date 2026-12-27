// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRosterById, getRosterGroup } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { getManagerFit } from '../../engine/managers';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, NationConfig, PilotAccount } from '../../types/game';
import { BaseOverviewTab } from '../base/BaseOverviewTab';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

const origActions = {
  hireManager: useGameStore.getState().hireManager,
  assignManager: useGameStore.getState().assignManager,
  recallManager: useGameStore.getState().recallManager,
  dismissManager: useGameStore.getState().dismissManager,
  setManagerLock: useGameStore.getState().setManagerLock,
  setManagersAuto: useGameStore.getState().setManagersAuto,
};

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeAdmin(overrides?: {
  managers?: boolean;
  hr?: boolean;
}): AdminConfig & { nation: NationConfig } {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  return {
    ...base,
    baseLife: sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        managers: overrides?.managers ?? true,
        hr: overrides?.hr ?? true,
      },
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
    activeTab: 'command',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: makeAdmin(),
    ...origActions,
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
  useGameStore.setState({ ...origActions });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('CMD-1b — Bộ chỉ huy tab Nhân sự + Base overview manager line', () => {
  it('1) gates Staff tab by switches.managers, renders 3 groups with counts, full stat names, portrait fallback, and Xem thêm (>6)', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const allied = ensureTwoAlliedNodes(pilot);
    const vss = getRosterGroup('vss_manager');
    const cIds = vss.slice(3, 11).map((c) => c.id); // 8 candidates

    pilot.worldClock = { ...pilot.worldClock, worldDay: 4 };
    pilot.managers = {
      byId: {
        [vss[0].id]: {
          status: 'active',
          sectorId: allied[0].id,
          locked: true,
        },
        [vss[1].id]: {
          status: 'transfer',
          sectorId: allied[1].id,
          arriveDay: 6,
        },
        [vss[2].id]: { status: 'reserve' },
      },
      candidateIds: cIds,
      candidatesMonth: 1,
      auto: true,
    };

    // When switches.managers is OFF, Staff tab is not listed
    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeAdmin({ managers: false, hr: false }),
      });
      root!.render(createElement(CommandView));
    });
    expect(
      container!.querySelector('[data-testid="command-tab-staff"]')
    ).toBeNull();

    // Enable switches.managers + hr
    act(() => {
      useGameStore.setState({
        adminConfig: makeAdmin({ managers: true, hr: true }),
      });
    });

    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-bases"]'
        ) as HTMLButtonElement
      ).click();
    });
    const staffToggleBtn = container!.querySelector(
      '[data-testid="command-section-toggle-staff"]'
    ) as HTMLButtonElement | null;
    expect(staffToggleBtn).not.toBeNull();
    act(() => {
      staffToggleBtn!.click();
    });

    expect(
      container!.querySelector('[data-testid="staff-heading-active"]')
        ?.textContent
    ).toBe('Đang bổ nhiệm (1 / 2 vị trí)');
    expect(
      container!.querySelector('[data-testid="staff-heading-reserve"]')
        ?.textContent
    ).toBe('Dự bị (1)');
    expect(
      container!.querySelector('[data-testid="staff-heading-candidates"]')
        ?.textContent
    ).toBe('Ứng viên tháng này (8)');

    // Active card shows stationed base + fit + lock icon; Transfer card shows countdown
    const activeStatus =
      container!.querySelector(`[data-testid="staff-status-${vss[0].id}"]`)
        ?.textContent ?? '';
    expect(activeStatus).toContain(getSectorName('vi', allied[0].id));
    expect(activeStatus).toContain('Phù hợp');
    expect(
      container!.querySelector(`[data-testid="staff-lock-icon-${vss[0].id}"]`)
    ).not.toBeNull();

    const transferStatus =
      container!.querySelector(`[data-testid="staff-status-${vss[1].id}"]`)
        ?.textContent ?? '';
    expect(transferStatus).toContain(getSectorName('vi', allied[1].id));
    expect(transferStatus).toContain('còn 2 ngày');

    // Full Vietnamese stat labels + silhouette fallback "Sắp có ảnh"
    const statsText =
      container!.querySelector(`[data-testid="staff-stats-${vss[0].id}"]`)
        ?.textContent ?? '';
    expect(statsText).toContain('Quân sự');
    expect(statsText).toContain('Kinh tế');
    expect(statsText).toContain('Hậu cần');
    expect(statsText).toContain('Dân sinh');
    expect(statsText).toContain('Tình báo');
    expect(container!.textContent).toContain('Sắp có ảnh');

    // More than 6 candidates -> shows 6 + Xem thêm (2)
    expect(
      container!.querySelectorAll(
        '[data-testid="staff-group-candidates"] article'
      )
    ).toHaveLength(6);
    const showMoreBtn = container!.querySelector(
      '[data-testid="staff-candidates-show-more"]'
    ) as HTMLButtonElement | null;
    expect(showMoreBtn?.textContent).toBe('Xem thêm (2)');

    act(() => {
      showMoreBtn!.click();
    });
    expect(
      container!.querySelectorAll(
        '[data-testid="staff-group-candidates"] article'
      )
    ).toHaveLength(8);
  });

  it('2) displays active effect lines normally and marks LATER effects as chờ PHẦN 2', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const allied = ensureTwoAlliedNodes(pilot);
    const gideon = getRosterById('m01-gideon')!;
    const admin = makeAdmin({ managers: true, hr: true });
    admin.nation.managerEffects = {
      ...admin.nation.managerEffects,
      [gideon.code]: [
        { key: 'defPct', value: 15 },
        { key: 'happinessPlus', value: 10 },
      ],
    };

    pilot.managers = {
      byId: {
        [gideon.id]: { status: 'active', sectorId: allied[0].id },
      },
      candidateIds: [],
      candidatesMonth: 1,
    };

    act(() => {
      useGameStore.setState({ pilot, adminConfig: admin });
      root!.render(createElement(CommandView));
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-bases"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-section-toggle-staff"]'
        ) as HTMLButtonElement
      ).click();
    });

    const effectLis = Array.from(
      container!.querySelectorAll(
        `[data-testid="staff-effects-${gideon.id}"] li`
      )
    );
    expect(effectLis).toHaveLength(2);
    expect(effectLis[0].getAttribute('data-effect-active')).toBe('true');
    expect(effectLis[0].textContent).not.toContain('Chưa hoạt động');

    expect(effectLis[1].getAttribute('data-effect-active')).toBe('true');
    expect(effectLis[1].textContent).toContain('Độ hài lòng +10 điểm');
    expect(effectLis[1].textContent).not.toContain('Chưa hoạt động');
  });

  it('3) hire/assign buttons call store actions with right args and display reasons when disabled or failed', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const allied = ensureTwoAlliedNodes(pilot);
    const vss = getRosterGroup('vss_manager');
    const candidateId = vss[4].id;
    const reserveId = vss[2].id;
    const transferId = vss[1].id;
    const lockedHolderId = vss[0].id;

    // Make allied[0] full & locked (1 seat) and allied[1] free
    pilot.nationFund = 100000;
    pilot.credits = 100000;
    pilot.baseStates[allied[0].id] = {
      ...pilot.baseStates[allied[0].id],
      life: {
        score: 20,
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
    pilot.worldClock = { ...pilot.worldClock, worldDay: 3 };
    pilot.managers = {
      byId: {
        [lockedHolderId]: {
          status: 'active',
          sectorId: allied[0].id,
          locked: true,
        },
        [transferId]: {
          status: 'transfer',
          sectorId: allied[1].id,
          arriveDay: 5,
        },
        [reserveId]: { status: 'reserve' },
      },
      candidateIds: [candidateId],
      candidatesMonth: 1,
    };

    const hireSpy = vi.fn(() => ({ ok: true, cost: 20000 }));
    const assignSpy = vi.fn(() => ({
      ok: false,
      reason: 'not_allied' as const,
    }));
    const admin = makeAdmin({ managers: true, hr: true });
    admin.nation.managers.seatsByTier = [1, 1, 1, 1, 1];

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: admin,
        hireManager: hireSpy,
        assignManager: assignSpy,
      });
      root!.render(createElement(CommandView));
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-tab-bases"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          '[data-testid="command-section-toggle-staff"]'
        ) as HTMLButtonElement
      ).click();
    });

    // Transferring card shows disabled transfer button + in_transfer reason
    const transferBtn = container!.querySelector(
      `[data-testid="staff-transfer-btn-${transferId}"]`
    ) as HTMLButtonElement;
    expect(transferBtn.disabled).toBe(true);
    expect(
      container!
        .querySelector(`[data-testid="staff-reason-${transferId}"]`)
        ?.getAttribute('data-reason')
    ).toBe('in_transfer');

    // Switch payer to commander & hire candidate
    act(() => {
      (
        container!.querySelector(
          '[data-testid="staff-payer-commander"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        container!.querySelector(
          `[data-testid="staff-hire-btn-${candidateId}"]`
        ) as HTMLButtonElement
      ).click();
    });
    expect(hireSpy).toHaveBeenCalledWith(candidateId, 'commander');

    // Open assign picker for reserveId
    act(() => {
      (
        container!.querySelector(
          `[data-testid="staff-assign-btn-${reserveId}"]`
        ) as HTMLButtonElement
      ).click();
    });

    const lockedBaseBtn = container!.querySelector(
      `[data-testid="staff-picker-base-${allied[0].id}"]`
    ) as HTMLButtonElement;
    expect(lockedBaseBtn.disabled).toBe(true);
    expect(
      container!
        .querySelector(`[data-testid="staff-picker-reason-${allied[0].id}"]`)
        ?.getAttribute('data-reason')
    ).toBe('seat_full_locked');

    const openBaseBtn = container!.querySelector(
      `[data-testid="staff-picker-base-${allied[1].id}"]`
    ) as HTMLButtonElement;
    expect(openBaseBtn.disabled).toBe(false);

    // Check fit order helper works and clicking calls assignManager(reserveId, allied[1].id)
    const expectedFit = getManagerFit(
      pilot,
      reserveId,
      allied[1].id,
      admin.nation,
      admin.baseLife
    );
    expect(openBaseBtn.textContent).toContain(`Phù hợp ${expectedFit}%`);

    act(() => {
      openBaseBtn.click();
    });
    expect(assignSpy).toHaveBeenCalledWith(reserveId, allied[1].id);
    expect(
      container!
        .querySelector('[data-testid="staff-picker-error"]')
        ?.getAttribute('data-reason')
    ).toBe('not_allied');

    // Close picker and verify no_money disabled state on candidate
    act(() => {
      (
        container!.querySelector(
          '[data-testid="staff-base-picker-close"]'
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      useGameStore.setState({
        pilot: { ...pilot, nationFund: 0, credits: 0 },
      });
    });
    const hireBtnNoMoney = container!.querySelector(
      `[data-testid="staff-hire-btn-${candidateId}"]`
    ) as HTMLButtonElement;
    expect(hireBtnNoMoney.disabled).toBe(true);
    expect(
      container!
        .querySelector(`[data-testid="staff-reason-${candidateId}"]`)
        ?.getAttribute('data-reason')
    ).toBe('no_money');
  });

  it('4) BaseOverviewTab shows manager line only when switches.managers is ON (deputy when empty, up to 3 on capital)', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const nodes = getMapNodes();
    const capital =
      nodes.find((n) => n.baseType === 'capital') ??
      ensureTwoAlliedNodes(pilot)[0];
    const baseState = pilot.baseStates[capital.id];
    const life = baseState.life ?? {
      score: 15,
      pop: 5000,
      supply: 90,
      fund: 10000,
      tier: 5,
      traits: [],
      buildings: [],
      garrison: { ready: 4, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      lastUpdateDay: 0,
    };

    const gideon = getRosterById('m01-gideon')!;
    const vss = getRosterGroup('vss_manager');

    // 1) switches.managers OFF -> hidden
    act(() => {
      root!.render(
        createElement(BaseOverviewTab, {
          sector: capital,
          baseState,
          life,
          pilot,
          adminConfig: makeAdmin({ managers: false }),
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="base-overview-manager-line"]')
    ).toBeNull();

    // 2) switches.managers ON, no manager -> deputy line
    act(() => {
      root!.render(
        createElement(BaseOverviewTab, {
          sector: capital,
          baseState,
          life,
          pilot,
          adminConfig: makeAdmin({ managers: true }),
        })
      );
    });
    const emptyLine = container!.querySelector(
      '[data-testid="base-overview-manager-line"]'
    );
    expect(emptyLine).not.toBeNull();
    expect(emptyLine!.textContent).toContain('Trưởng căn cứ:');
    expect(emptyLine!.textContent).toContain('Quyền quản lý (chưa có trưởng căn cứ)');

    // 3) switches.managers ON with 4 assigned -> shows up to 3 names + title + effect
    const pilotWith4 = clonePilot(pilot);
    pilotWith4.managers = {
      byId: {
        [gideon.id]: { status: 'active', sectorId: capital.id },
        [vss[1].id]: { status: 'active', sectorId: capital.id },
        [vss[2].id]: { status: 'active', sectorId: capital.id },
        [vss[3].id]: { status: 'active', sectorId: capital.id },
      },
      candidateIds: [],
      candidatesMonth: 1,
    };

    act(() => {
      root!.render(
        createElement(BaseOverviewTab, {
          sector: capital,
          baseState,
          life,
          pilot: pilotWith4,
          adminConfig: makeAdmin({ managers: true }),
        })
      );
    });

    const items = container!.querySelectorAll(
      '[data-testid^="base-overview-manager-item-"]'
    );
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toContain(gideon.name);
    expect(items[0].textContent).toContain(gideon.title);
  });
});
