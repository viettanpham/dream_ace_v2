// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BattleState,
  CombatUnit,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { BattleRadioDialog } from '../BattleRadioDialog';
import { BattleScreen } from '../BattleScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

function makeInboxItem(
  id: string,
  status: NationInboxItem['status'] = 'open'
): NationInboxItem {
  return {
    id,
    kind: 'subsidy',
    action: 'subsidy_over_cap',
    sectorId: 'aegis_relay',
    amount: 5000,
    councilPick: 'approve',
    createdDay: 2,
    deadlineDay: 10,
    risk: 'safe',
    status,
    resolvedBy: status === 'open' ? undefined : 'commander',
  };
}

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row: 'front',
    formationCol: 0,
    isPlayer,
    isBoss: false,
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 800,
      maxShield: 200,
      maxSp: 80,
      speed: 80,
      attackPower: 140,
      defenseRating: 60,
      dodgeChance: 10,
      critChance: 15,
      skillPower: 25,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 5,
      passiveSkillDmgPct: 0,
    },
    hp: 800,
    shield: 200,
    sp: 50,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
  };
}

function makeBattle(): BattleState {
  const units = [
    makeUnit('ally_1', 'Vance', 'ally', true),
    makeUnit('enemy_1', 'Raider', 'enemy', false),
  ];
  return {
    sectorId: 'aegis_relay',
    deployedGearId: 'striker',
    kind: 'patrol',
    squadSize: 2,
    allySize: 2,
    enemySize: 2,
    round: 1,
    turnCounter: 1,
    units,
    turnOrder: ['ally_1', 'enemy_1'],
    activeTurnIndex: 0,
    selectedTargetId: 'enemy_1',
    selectedAllyTargetId: 'ally_1',
    lastPlayerTargetId: 'enemy_1',
    autoStopNotice: null,
    wingmanChat: null,
    log: [],
    events: [],
    roundSnapshots: [],
    fxEvents: [],
    popups: [],
    explodedUnitIds: [],
    isResolving: false,
    summary: null,
  };
}

describe('TASK BATTLE-VIEW-1 — BattleRadioDialog & top-bar mail button', () => {
  beforeEach(() => {
    setViewport(1280, 800);
    const cur = useGameStore.getState();
    basePilotSnapshot = JSON.parse(JSON.stringify(cur.pilot)) as PilotAccount;
    baseAdminSnapshot = JSON.parse(
      JSON.stringify(cur.adminConfig)
    ) as AdminConfig;

    act(() => {
      useGameStore.setState({
        language: 'vi',
        screen: 'BATTLE',
        battle: makeBattle(),
        autoBattleEnabled: false,
        autoRepeatSession: null,
        pilot: {
          ...basePilotSnapshot!,
          nationInbox: { items: [] },
        },
        adminConfig: {
          ...baseAdminSnapshot!,
          nation: {
            ...DEFAULT_NATION_CONFIG,
            ...(baseAdminSnapshot!.nation ?? {}),
            switches: {
              ...DEFAULT_NATION_CONFIG.switches,
              subsidyInbox: true,
              council: true,
            },
          },
        },
      });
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
        screen: 'HANGAR',
        battle: null,
      });
    }
  });

  it('(a) BattleRadioDialog renders 4 tab buttons with the 4 labels and keeps non-decision tabs read-only', () => {
    setViewport(360, 800);
    const pilot = useGameStore.getState().pilot;
    useGameStore.setState({
      pilot: {
        ...pilot,
        nationInbox: {
          items: [
            makeInboxItem('open_1', 'open'),
            makeInboxItem('closed_1', 'approved'),
          ],
        },
      },
    });

    act(() => {
      root!.render(createElement(BattleRadioDialog, { open: true, onClose: () => {} }));
    });

    const tabsContainer = document.body.querySelector(
      '[data-testid="battle-radio-tabs"]'
    ) as HTMLElement;
    expect(tabsContainer).not.toBeNull();
    expect(tabsContainer.className).toContain('flex-nowrap');
    expect(tabsContainer.className).toContain('overflow-x-auto');

    const tabButtons = Array.from(
      tabsContainer.querySelectorAll('[role="tab"]')
    ) as HTMLButtonElement[];
    expect(tabButtons.map((b) => b.dataset.testid)).toEqual([
      'battle-radio-tab-decisions',
      'battle-radio-tab-inbox',
      'battle-radio-tab-log',
      'battle-radio-tab-intel',
    ]);
    expect(tabButtons[0].textContent).toContain('Cần quyết định');
    expect(tabButtons[1].textContent).toContain('Hộp thư');
    expect(tabButtons[2].textContent).toContain('Nhật ký');
    expect(tabButtons[3].textContent).toContain('Tình báo');

    // "Cần quyết định" keeps decision buttons active
    expect(
      document.body.querySelector('[data-testid="inbox-btn-approve-open_1"]')
    ).not.toBeNull();

    // "Hộp thư" renders read-only without decision action buttons
    act(() => {
      tabButtons[1].click();
    });
    expect(
      document.body.querySelector('[data-testid="command-inbox-closed-list"]')
    ).not.toBeNull();
    expect(
      document.body.querySelector('[data-testid="inbox-btn-approve-open_1"]')
    ).toBeNull();

    // Only one scroll box inside the dialog content area
    const contentBox = document.body.querySelector(
      '[data-testid="battle-radio-content"]'
    ) as HTMLElement;
    expect(contentBox.className).toContain('overflow-y-auto');
    expect(contentBox.querySelectorAll('.overflow-y-auto')).toHaveLength(0);

    // "Nhật ký" and "Tình báo" mount cleanly inside the single scroll box
    act(() => {
      tabButtons[2].click();
    });
    expect(contentBox.querySelectorAll('.overflow-y-auto')).toHaveLength(0);
    act(() => {
      tabButtons[3].click();
    });
    expect(
      document.body.querySelector('[data-testid="command-intel-tab"]')
    ).not.toBeNull();
    expect(contentBox.querySelectorAll('.overflow-y-auto')).toHaveLength(0);
  });

  it('(b) opens on "Cần quyết định" when a pending decision exists and on "Hộp thư" otherwise', () => {
    const pilot = useGameStore.getState().pilot;

    // With pending decision -> opens on Cần quyết định
    useGameStore.setState({
      pilot: {
        ...pilot,
        nationInbox: { items: [makeInboxItem('pending_1', 'open')] },
      },
    });
    act(() => {
      root!.render(createElement(BattleRadioDialog, { open: true, onClose: () => {} }));
    });
    expect(
      document.body
        .querySelector('[data-testid="battle-radio-tab-decisions"]')
        ?.getAttribute('aria-selected')
    ).toBe('true');

    // Re-open with 0 pending decisions -> opens on Hộp thư
    act(() => {
      root!.render(createElement(BattleRadioDialog, { open: false, onClose: () => {} }));
    });
    useGameStore.setState({
      pilot: {
        ...useGameStore.getState().pilot,
        nationInbox: { items: [makeInboxItem('done_1', 'approved')] },
      },
    });
    act(() => {
      root!.render(createElement(BattleRadioDialog, { open: true, onClose: () => {} }));
    });
    expect(
      document.body
        .querySelector('[data-testid="battle-radio-tab-inbox"]')
        ?.getAttribute('aria-selected')
    ).toBe('true');
  });

  it('(c) battle-radio-btn exists in the battle screen and clicking it shows the dialog without pausing battle', () => {
    useGameStore.setState({
      autoBattleEnabled: true,
      autoRepeatSession: {
        active: true,
        sectorId: 'aegis_relay',
        limit: 5,
        completedRuns: 1,
        wins: 1,
        totalExp: 0,
        totalCredits: 0,
        totalWarPoints: 0,
        totalDrops: [],
        stopReason: null,
      },
    });

    act(() => {
      root!.render(createElement(BattleScreen));
    });

    const btn = container!.querySelector(
      '[data-testid="battle-radio-btn"]'
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(document.body.querySelector('[data-testid="battle-radio-dialog"]')).toBeNull();

    act(() => {
      btn.click();
    });

    expect(
      document.body.querySelector('[data-testid="battle-radio-dialog"]')
    ).not.toBeNull();
    expect(useGameStore.getState().autoBattleEnabled).toBe(true);
    expect(useGameStore.getState().autoRepeatSession?.active).toBe(true);
    expect(useGameStore.getState().battle?.summary).toBeNull();
  });

  it('(d) badge shows the pending count (and 9+ over 9) and is hidden at 0', () => {
    act(() => {
      root!.render(createElement(BattleScreen));
    });
    expect(
      container!.querySelector('[data-testid="battle-radio-badge"]')
    ).toBeNull();

    const pilot = useGameStore.getState().pilot;
    act(() => {
      useGameStore.setState({
        pilot: {
          ...pilot,
          nationInbox: {
            items: [
              makeInboxItem('p1', 'open'),
              makeInboxItem('p2', 'open'),
              makeInboxItem('c1', 'approved'),
            ],
          },
        },
      });
    });
    const badge = container!.querySelector(
      '[data-testid="battle-radio-badge"]'
    ) as HTMLElement;
    expect(badge).not.toBeNull();
    expect(badge.textContent).toBe('2');

    act(() => {
      useGameStore.setState({
        pilot: {
          ...useGameStore.getState().pilot,
          nationInbox: {
            items: Array.from({ length: 11 }, (_, i) =>
              makeInboxItem(`p_${i}`, 'open')
            ),
          },
        },
      });
    });
    expect(
      container!.querySelector('[data-testid="battle-radio-badge"]')?.textContent
    ).toBe('9+');
  });
});
