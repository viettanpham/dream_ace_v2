// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodeById } from '../../data/maps';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  Fleet,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { CommanderFleetsAdminBlock } from '../admin/CommanderFleetsAdminBlock';
import { BaseMissionsTab } from '../base/BaseMissionsTab';
import { CmdrHelpInboxCard } from '../command/CmdrHelpInboxCard';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

const tVi = (key: TranslationKey, params?: Record<string, string | number>) => {
  let str: string = VI_TRANSLATIONS[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return str;
};

function makePilot(): PilotAccount {
  const base = clone(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = clone(baseAdminSnapshot ?? useGameStore.getState().adminConfig);
  const life: BaseLifeState = {
    tier: 2,
    pop: 1000,
    supply: 80,
    score: 65,
    traits: [],
    fund: 50000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 6, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 10,
    missions: [
      {
        id: 'm_patrol_1',
        kind: 'tuan_tra',
        expiresDay: 15,
        rewardCredits: 1000,
        rewardWp: 10,
        size: 3,
      },
    ],
  };
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: ['iron_citadel', 'debris_belt'],
    lastBattleSectorId: 'iron_citadel',
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
    baseStates: {
      ...(base.baseStates ?? {}),
      iron_citadel: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life,
      },
    },
    cmdrLoans: [
      {
        fleetId: 'cmdr_f1',
        sectorId: 'iron_citadel',
        purpose: 'mission',
        gearMax: 6,
        untilDay: null,
      },
    ],
  };
  nextPilot.fleets = createInitialPilotFleets(
    nextPilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  nextPilot.fleets.ally = nextPilot.fleets.ally.filter(
    (f) => f.kind !== 'commander'
  );
  const cmdrFleet: Fleet = {
    id: 'cmdr_f1',
    name: 'Bắc Đẩu',
    kind: 'commander',
    faction: 'ally',
    flagship: 'balanced',
    admiralId: 'A01',
    locationId: 'iron_citadel',
    role: 'defend',
    status: 'escort',
    autoOrders: false,
    pool: { ready: 10, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
  };
  nextPilot.fleets.ally.push(cmdrFleet);
  return nextPilot;
}

function makeAdmin(): AdminConfig {
  const admin = clone(baseAdminSnapshot ?? useGameStore.getState().adminConfig);
  admin.fleets = {
    ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
    },
  };
  admin.baseLife = {
    ...DEFAULT_BASE_LIFE_CONFIG,
    ...(admin.baseLife ?? {}),
    switches: {
      ...DEFAULT_BASE_LIFE_CONFIG.switches,
      ...(admin.baseLife?.switches ?? {}),
      missions: true,
    },
  };
  admin.autoMissions = {
    autoPatrolEveryDays: 7,
    rounds: 3,
    hoursPerRound: 24,
    lossPctLoser: 30,
    lossPctWinner: 10,
    defaultAutoPatrolOn: false,
    ...(admin.autoMissions ?? {}),
    switchOn: true,
  };
  return admin;
}

function makeHelpItem(extra = false): NationInboxItem {
  return {
    id: extra ? 'help_extra_1' : 'help_norm_1',
    kind: 'cmdr_help',
    action: 'subsidy_over_cap',
    status: 'open',
    sectorId: 'iron_citadel',
    amount: 3,
    createdDay: 10,
    deadlineDay: 13,
    councilPick: 'reject',
    risk: 'danger',
    payload: {
      sectorId: 'iron_citadel',
      purpose: 'mission',
      fleetId: 'cmdr_f1',
      fleetName: 'Bắc Đẩu',
      gear: 3,
      ...(extra
        ? {
            extra: true,
            used: 6,
            max: 6,
            missing: 3,
            standingMax: 6,
          }
        : {}),
    },
  };
}

function render(node: ReturnType<typeof createElement>) {
  act(() => {
    root?.render(node);
  });
}

describe('CMDR-2b1 UI', () => {
  beforeEach(() => {
    if (!basePilotSnapshot) {
      basePilotSnapshot = clone(useGameStore.getState().pilot);
      baseAdminSnapshot = clone(useGameStore.getState().adminConfig);
    }
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    useGameStore.setState({
      pilot: makePilot(),
      adminConfig: makeAdmin(),
      language: 'vi',
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
    vi.restoreAllMocks();
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clone(basePilotSnapshot),
        adminConfig: clone(baseAdminSnapshot),
        language: 'vi',
      });
    }
  });

  it('CmdrHelpInboxCard stepper choices call handler with edited amount and show escort tag', () => {
    const onResolve = vi.fn();
    const pilot = useGameStore.getState().pilot;
    const item = makeHelpItem(false);

    render(
      createElement(CmdrHelpInboxCard, {
        item,
        pilot,
        remainingDays: 3,
        isInteractive: true,
        onResolve,
      })
    );

    expect(
      container?.querySelector('[data-testid="inbox-cmdr-help-source-help_norm_1"]')?.textContent
    ).toContain('Lấy từ: đoàn đang hộ vệ chỉ huy');
    expect(
      container?.querySelector('[data-testid="inbox-cmdr-help-tag-help_norm_1"]')?.textContent
    ).toContain('Chỉ huy đang ở đây');

    act(() => {
      (
        container?.querySelector('[data-testid="inbox-cmdr-help-inc-help_norm_1"]') as HTMLButtonElement
      ).click();
    });
    expect(
      container?.querySelector('[data-testid="inbox-cmdr-help-count-help_norm_1"]')?.textContent
    ).toBe('4');

    act(() => {
      (
        container?.querySelector('[data-testid="inbox-btn-approve-help_norm_1"]') as HTMLButtonElement
      ).click();
      (
        container?.querySelector('[data-testid="inbox-btn-partial-help_norm_1"]') as HTMLButtonElement
      ).click();
      (
        container?.querySelector('[data-testid="inbox-btn-reject-help_norm_1"]') as HTMLButtonElement
      ).click();
    });

    expect(onResolve).toHaveBeenNthCalledWith(1, 'help_norm_1', 'approve', 4);
    expect(onResolve).toHaveBeenNthCalledWith(2, 'help_norm_1', 'partial', 4);
    expect(onResolve).toHaveBeenNthCalledWith(3, 'help_norm_1', 'reject');
  });

  it('CmdrHelpInboxCard extra mode displays used/max, missing, and extra buttons', () => {
    const onResolve = vi.fn();
    const pilot = useGameStore.getState().pilot;
    const item = makeHelpItem(true);

    render(
      createElement(CmdrHelpInboxCard, {
        item,
        pilot,
        remainingDays: 2,
        isInteractive: true,
        onResolve,
      })
    );

    const extraText =
      container?.querySelector('[data-testid="inbox-cmdr-help-extra-help_extra_1"]')
        ?.textContent ?? '';
    expect(extraText).toContain('6 / 6');
    expect(extraText).toContain('3');

    const approveBtn = container?.querySelector(
      '[data-testid="inbox-btn-approve-help_extra_1"]'
    ) as HTMLButtonElement;
    const partialBtn = container?.querySelector(
      '[data-testid="inbox-btn-partial-help_extra_1"]'
    ) as HTMLButtonElement;

    expect(approveBtn.textContent).toContain('Cho thêm lần này');
    expect(partialBtn.textContent).toContain('Nâng tối đa lên 9');

    act(() => {
      partialBtn.click();
    });
    expect(onResolve).toHaveBeenCalledWith('help_extra_1', 'partial', 9);
  });

  it('BaseMissionsTab passes cmdrPick to manual startBattle and auto startAutoRun', () => {
    const startBattleSpy = vi.fn();
    const startAutoRunSpy = vi.fn(() => ({ ok: true, pilot: useGameStore.getState().pilot }));
    const openBaseScreenSpy = vi.fn();
    useGameStore.setState({
      startBattle: startBattleSpy,
      startAutoRun: startAutoRunSpy as unknown as ReturnType<
        typeof useGameStore.getState
      >['startAutoRun'],
      openBaseScreen: openBaseScreenSpy,
    });

    const state = useGameStore.getState();
    const sector = getMapNodeById('iron_citadel')!;
    const baseState = state.pilot.baseStates!['iron_citadel'];

    render(
      createElement(BaseMissionsTab, {
        sector,
        baseState,
        life: baseState.life!,
        pilot: state.pilot,
        adminConfig: state.adminConfig,
      })
    );

    // Default max is 10 -> decrement twice to 8
    const dec = container?.querySelector(
      '[data-testid="base-missions-cmdr-dec"]'
    ) as HTMLButtonElement;
    act(() => {
      dec.click();
    });
    act(() => {
      dec.click();
    });
    expect(
      container?.querySelector('[data-testid="base-missions-cmdr-count"]')?.textContent
    ).toBe('8');

    act(() => {
      (
        container?.querySelector('[data-testid="base-mission-action-m_patrol_1"]') as HTMLButtonElement
      ).click();
    });
    expect(startBattleSpy).toHaveBeenCalledWith('iron_citadel', {
      kind: 'mission',
      sourceId: 'm_patrol_1',
      cmdrPick: 8,
    });

    act(() => {
      (
        container?.querySelector('[data-testid="base-mission-auto-m_patrol_1"]') as HTMLButtonElement
      ).click();
    });
    expect(startAutoRunSpy).toHaveBeenCalledWith(
      {
        kind: 'mission',
        sectorId: 'iron_citadel',
        sourceId: 'm_patrol_1',
      },
      { cmdrPick: 8 }
    );
  });

  it('BaseMissionsTab recall button calls recallCmdrLoan and removes the loan', () => {
    const state = useGameStore.getState();
    const sector = getMapNodeById('iron_citadel')!;
    const baseState = state.pilot.baseStates!['iron_citadel'];

    render(
      createElement(BaseMissionsTab, {
        sector,
        baseState,
        life: baseState.life!,
        pilot: state.pilot,
        adminConfig: state.adminConfig,
      })
    );

    const recallBtn = container?.querySelector(
      '[data-testid="base-missions-cmdr-recall-cmdr_f1"]'
    ) as HTMLButtonElement;
    expect(recallBtn.textContent).toBe('Gọi về');

    act(() => {
      recallBtn.click();
    });

    const nextLoans = useGameStore.getState().pilot.cmdrLoans ?? [];
    expect(nextLoans.length).toBe(0);
  });

  it('CommanderFleetsAdminBlock saves help* and openRoad* field updates', () => {
    const adminUpdateConfig = vi.fn();
    const adminConfig = useGameStore.getState().adminConfig;

    render(
      createElement(CommanderFleetsAdminBlock, {
        adminConfig,
        adminUpdateConfig,
        t: tVi,
      })
    );

    const setValue = (el: HTMLInputElement | HTMLSelectElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(el),
        'value'
      )?.set;
      act(() => {
        setter?.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    const modeSelect = container?.querySelector(
      '[data-testid="admin-cmdr-help-mode"]'
    ) as HTMLSelectElement;
    setValue(modeSelect, 'auto');
    expect(
      adminUpdateConfig.mock.calls.at(-1)?.[0]?.fleets?.commander?.helpMode
    ).toBe('auto');

    const minWinInput = container?.querySelector(
      '[data-testid="admin-cmdr-open-road-min-win-pct"]'
    ) as HTMLInputElement;
    setValue(minWinInput, '75');
    expect(
      adminUpdateConfig.mock.calls.at(-1)?.[0]?.fleets?.commander?.openRoad
        ?.minWinPct
    ).toBe(75);
  });
});
