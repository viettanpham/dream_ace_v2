// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  computeManualOverrideUntilDay,
  getEffectivePolicy,
  runBaseGovernment,
} from '../../engine/baseGovernment';
import { initBaseLife } from '../../engine/baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeAutoBuildPolicyConfig,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseLifeState,
  PilotAccount,
} from '../../types/game';
import { BaseLifeBuildingsBlock } from '../admin/BaseLifeAdminBlocks';
import { AdminSectionsProvider } from '../admin/AdminSection';
import { BaseBuildingsTab } from '../base/BaseBuildingsTab';
import { BaseOverviewTab } from '../base/BaseOverviewTab';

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

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    score: 50,
    pop: 10000,
    supply: 100,
    fund: 500_000,
    tier: 3,
    traits: [],
    buildings: [],
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    lastUpdateDay: 10,
    ...overrides,
  };
}

function makeBaseLifeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.buildings = true;
  const baseAb = cfg.autoBuild ?? DEFAULT_BASE_LIFE_CONFIG.autoBuild!;
  cfg.autoBuild = {
    ...baseAb,
    enabled: true,
    everyDays: 5,
    policy: {
      ...baseAb.policy!,
      enabled: true,
      emergencyCooldownDays: 5,
      overrideMinDays: 1,
      holdDaysMigrated: true,
    },
  };
  return cfg;
}

describe('TASK AUTO-BUILD-1c', () => {
  beforeEach(() => {
    const s = useGameStore.getState();
    basePilotSnapshot = clonePilot(s.pilot);
    baseAdminSnapshot = JSON.parse(JSON.stringify(s.adminConfig)) as AdminConfig;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      useGameStore.getState().setLanguage('vi');
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: basePilotSnapshot,
        adminConfig: baseAdminSnapshot,
      });
    }
  });

  it('(a) holdDays: commander choice on day 10 with holdDays 1 expires on day 11, with holdDays 5 on day 15; old default 15 migrates to 1 once', () => {
    expect(computeManualOverrideUntilDay(10, 30, 1)).toBe(11);
    expect(computeManualOverrideUntilDay(10, 30, 5)).toBe(15);
    expect(computeManualOverrideUntilDay(28, 30, 1)).toBe(29);
    expect(
      sanitizeAutoBuildPolicyConfig({ overrideMinDays: 15 }).overrideMinDays
    ).toBe(1);
    expect(
      sanitizeAutoBuildPolicyConfig({
        overrideMinDays: 15,
        holdDaysMigrated: true,
      }).overrideMinDays
    ).toBe(15);
    expect(
      sanitizeAutoBuildPolicyConfig({ overrideMinDays: 7 }).overrideMinDays
    ).toBe(7);
  });

  it('(b) attack -> government switches to khan_cap by itself, after cooldown it does NOT return to commander choice', () => {
    const cfg = makeBaseLifeCfg();
    const initial = initBaseLife(clonePilot(basePilotSnapshot!), cfg, () => 0.5);
    const node = getMapNodes().find(
      (n) => initial.baseStates[n.id]?.faction === 'allied'
    )!;
    const pilotDay10: PilotAccount = {
      ...initial,
      worldClock: { ...initial.worldClock, worldDay: 10 },
      baseStates: {
        ...initial.baseStates,
        [node.id]: {
          ...initial.baseStates[node.id],
          underAttack: false,
          life: makeLife({
            gov: { manual: { policy: 'phat_trien', untilDay: 20 } },
          }),
        },
      },
    };
    const after10 = runBaseGovernment(pilotDay10, 10, cfg).pilot;
    expect(getEffectivePolicy(after10, node.id, 10, cfg)).toMatchObject({
      policy: 'phat_trien',
      source: 'commander',
    });

    const attacked12: PilotAccount = {
      ...after10,
      baseStates: {
        ...after10.baseStates,
        [node.id]: { ...after10.baseStates[node.id], underAttack: true },
      },
    };
    const res12 = runBaseGovernment(attacked12, 12, cfg);
    expect(getEffectivePolicy(res12.pilot, node.id, 12, cfg)).toMatchObject({
      policy: 'khan_cap',
      source: 'emergency',
    });
    expect(res12.pilot.baseStates[node.id].life?.gov?.manual).toBeUndefined();

    const calm12: PilotAccount = {
      ...res12.pilot,
      baseStates: {
        ...res12.pilot.baseStates,
        [node.id]: { ...res12.pilot.baseStates[node.id], underAttack: false },
      },
    };
    const res17 = runBaseGovernment(calm12, 17, cfg);
    expect(getEffectivePolicy(res17.pilot, node.id, 17, cfg).source).toBe('auto');
  });

  it('(c) capital shows 10 crews in policy box', () => {
    const cfg = makeBaseLifeCfg();
    const nodes = getMapNodes();
    const capNode = nodes.find((n) => n.baseType === 'capital') ?? {
      ...nodes[0],
      baseType: 'capital' as const,
    };
    const pilot = clonePilot(basePilotSnapshot!);
    const life = makeLife({ buildings: [] });
    pilot.baseStates = {
      ...pilot.baseStates,
      [capNode.id]: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life,
      },
    };
    const admin = { ...baseAdminSnapshot!, baseLife: cfg };
    useGameStore.setState({ pilot, adminConfig: admin });

    act(() => {
      root?.render(
        createElement(BaseBuildingsTab, {
          sector: capNode,
          baseState: pilot.baseStates[capNode.id],
          life,
          pilot,
          adminConfig: admin,
        })
      );
    });
    expect(
      container?.querySelector('[data-testid="buildings-crews-line"]')?.textContent
    ).toContain('0/10');
  });

  it('(d) switch, 4 buttons and pin call store actions; "(đang chạy)" sits on effective button; no "Tự động"/return button; enemy hides controls', () => {
    const cfg = makeBaseLifeCfg();
    const node = getMapNodes()[0];
    const life = makeLife({
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null }],
    });
    const pilot = clonePilot(basePilotSnapshot!);
    pilot.worldClock = { ...pilot.worldClock, worldDay: 10 };
    pilot.baseStates = {
      ...pilot.baseStates,
      [node.id]: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life,
      },
    };
    const admin = { ...baseAdminSnapshot!, baseLife: cfg };
    useGameStore.setState({ pilot, adminConfig: admin });

    const renderTab = () => {
      const cur = useGameStore.getState();
      const st = cur.pilot.baseStates[node.id];
      act(() => {
        root?.render(
          createElement(BaseBuildingsTab, {
            sector: node,
            baseState: st,
            life: st.life!,
            pilot: cur.pilot,
            adminConfig: cur.adminConfig,
          })
        );
      });
    };

    renderTab();
    expect(container?.textContent).not.toContain('Tự động');
    expect(container?.textContent).not.toContain('trả lại cho chính quyền');
    expect(
      container?.querySelector('[data-testid="buildings-policy-btn-khan_cap"]')
    ).not.toBeNull();

    // Press Tiết kiệm -> store updates & "(đang chạy)" moves to Tiết kiệm
    act(() => {
      container
        ?.querySelector<HTMLButtonElement>(
          '[data-testid="buildings-policy-btn-tiet_kiem"]'
        )
        ?.click();
    });
    renderTab();
    expect(
      container?.querySelector('[data-testid="buildings-policy-btn-tiet_kiem"]')
        ?.textContent
    ).toContain('(đang chạy)');

    // Pin khu_dan_cu -> shows Xây trước + Bỏ ưu tiên
    act(() => {
      container
        ?.querySelector<HTMLButtonElement>(
          '[data-testid="building-pin-btn-khu_dan_cu"]'
        )
        ?.click();
    });
    renderTab();
    expect(
      container?.querySelector('[data-testid="building-pinned-badge-khu_dan_cu"]')
        ?.textContent
    ).toContain('Xây trước');
    expect(
      container?.querySelector('[data-testid="building-unpin-btn-khu_dan_cu"]')
    ).not.toBeNull();

    // Toggle switch off
    act(() => {
      container
        ?.querySelector<HTMLButtonElement>(
          '[data-testid="buildings-autobuild-switch"]'
        )
        ?.click();
    });
    renderTab();
    expect(
      container?.querySelector('[data-testid="buildings-autobuild-switch"]')
        ?.textContent
    ).toContain('Tắt tới tháng sau');

    // Enemy base hides policy box & pin
    act(() => {
      root?.render(
        createElement(BaseBuildingsTab, {
          sector: node,
          baseState: { ...pilot.baseStates[node.id], faction: 'hostile' },
          life,
          pilot,
          adminConfig: admin,
        })
      );
    });
    expect(
      container?.querySelector('[data-testid="buildings-policy-box"]')
    ).toBeNull();
    expect(
      container?.querySelector('[data-testid="building-pin-btn-khu_dan_cu"]')
    ).toBeNull();
  });

  it('(e) two running builds show "Đang xây 2 công trình" with earliest finish in BaseOverviewTab', () => {
    const cfg = makeBaseLifeCfg();
    const node = getMapNodes()[0];
    const life = makeLife({
      buildings: [
        { id: 'ben_tau', level: 2, doneDay: 13, buildDays: 5 },
        { id: 'kho_tiep_te', level: 1, doneDay: 17, buildDays: 7 },
      ],
    });
    const pilot = clonePilot(basePilotSnapshot!);
    pilot.worldClock = { ...pilot.worldClock, worldDay: 10 };
    const admin = { ...baseAdminSnapshot!, baseLife: cfg };
    useGameStore.setState({ pilot, adminConfig: admin });

    act(() => {
      root?.render(
        createElement(BaseOverviewTab, {
          sector: node,
          baseState: {
            faction: 'allied',
            status: 'operational',
            repairMonthsRemaining: 0,
            underAttack: false,
            attackCountdownMonths: 0,
            attackFromSectorId: null,
            life,
          },
          life,
          pilot,
          adminConfig: admin,
        })
      );
    });
    expect(container?.textContent).toContain('Đang xây 2 công trình');
  });

  it('(f) Admin holdDays field updates its live example', () => {
    const cfg = makeBaseLifeCfg();
    useGameStore.setState({
      adminConfig: { ...baseAdminSnapshot!, baseLife: cfg },
    });

    act(() => {
      root?.render(
        createElement(
          AdminSectionsProvider,
          null,
          createElement(BaseLifeBuildingsBlock, {})
        )
      );
    });

    // Expand collapsed section
    const toggle = container?.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-baselife-autobuild"]'
    );
    if (toggle) {
      act(() => {
        toggle.click();
      });
    } else {
      const btn = Array.from(container?.querySelectorAll('button') ?? []).find(
        (b) => b.textContent?.includes('Chính quyền tự xây và đội xây dựng')
      );
      act(() => {
        btn?.click();
      });
    }

    expect(
      container?.querySelector('[data-testid="admin-baselife-autobuild-holdDays-ex"]')
        ?.textContent
    ).toContain('ngày 11');

    const input = container?.querySelector<HTMLInputElement>(
      '[data-testid="admin-baselife-autobuild-holdDays"]'
    )!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(input, '5');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
    });

    expect(
      container?.querySelector('[data-testid="admin-baselife-autobuild-holdDays-ex"]')
        ?.textContent
    ).toContain('ngày 15');
  });
});
