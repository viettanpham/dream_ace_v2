// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFreshCampaignState } from '../../engine/migration';
import { shouldStopAutoRepeat } from '../../engine/tactics';
import { useGameStore } from '../../store/useGameStore';
import type {
  AutoRepeatSession,
  BattleState,
  CombatRow,
  CombatUnit,
} from '../../types/game';
import { BattleScreen } from '../BattleScreen';
import { BottomSheet } from '../BottomSheet';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name.slice(0, 4).toUpperCase(),
    side,
    isPlayer,
    isBoss: false,
    isStructure: false,
    classId: 'striker',
    level: 10,
    skillLevel: 1,
    stats: {
      attack: 20,
      defense: 20,
      fuel: 20,
      spirit: 20,
      shield: 20,
      evasion: 20,
    },
    row,
    formationCol: 0,
    hp: 1000,
    shield: 400,
    sp: 100,
    alive: true,
    isDefending: false,
    statuses: [],
    equippedSkillIds: [],
    skillLevels: {},
    skillCooldowns: {},
    usedOnceSkills: [],
    derived: {
      maxHp: 1000,
      maxShield: 400,
      maxSp: 100,
      speed: 120,
      attackPower: 140,
      defenseRating: 80,
      dodgeChance: 10,
      critChance: 15,
      skillPower: 100,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 5,
      passiveSkillDmgPct: 0,
    },
    animState: 'idle',
  };
}

function makeBattle(
  sectorId: string,
  kind: BattleState['kind']
): BattleState {
  const units = [
    makeUnit('p1', 'Vanguard', 'ally', 'front', true),
    makeUnit('e1', 'Raider', 'enemy', 'front', false),
  ];
  return {
    sectorId,
    kind,
    deployedGearId: 'striker',
    squadSize: 4,
    round: 1,
    turnCounter: 1,
    units,
    turnOrder: ['p1', 'e1'],
    activeTurnIndex: 0,
    selectedTargetId: 'e1',
    selectedAllyTargetId: 'p1',
    lastPlayerTargetId: null,
    log: [],
    events: [],
    roundSnapshots: [],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    wingmanChat: null,
    isResolving: false,
    autoStopNotice: null,
    summary: null,
  };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  window.localStorage.clear();
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: 1280,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: 800,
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
  }
  container = null;
});

describe('TASK LOOP-SIEGE', () => {
  it('1) BottomSheet renders dialog as a child of document.body, not inside render container', () => {
    act(() => {
      root!.render(
        createElement(BottomSheet, {
          open: true,
          onClose: () => {},
          title: 'Supplies',
          testId: 'portal-sheet',
          children: createElement('div', null, 'Inner'),
        })
      );
    });

    expect(container!.querySelector('[data-testid="portal-sheet"]')).toBeNull();
    const dialog = document.body.querySelector(
      '[data-testid="portal-sheet"]'
    ) as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.parentElement).toBe(document.body);
  });

  it('2) initial autoRepeatLimit in store defaults to 20', () => {
    expect(useGameStore.getInitialState().autoRepeatLimit).toBe(20);
  });

  it('3) shouldStopAutoRepeat with limit until_capture continues at 20 and stops completed at 50', () => {
    const baseSession: AutoRepeatSession = {
      active: true,
      limit: 'until_capture',
      sectorId: 'border_outpost',
      completedRuns: 20,
      wins: 20,
      consecutiveDefeats: 0,
      totalExp: 0,
      totalCredits: 0,
      totalWarPoints: 0,
      totalDrops: [],
      stopReason: null,
    };

    expect(
      shouldStopAutoRepeat(baseSession, 'victory', false, 10, 100)
    ).toEqual({ stop: false, reason: null });

    expect(
      shouldStopAutoRepeat(
        { ...baseSession, completedRuns: 50, wins: 50 },
        'victory',
        false,
        10,
        100
      )
    ).toEqual({ stop: true, reason: 'completed' });
  });

  it('4) loop popover shows "Đến khi chiếm (~N)" for an enemy target and hides it for an allied target', () => {
    const fresh = createFreshCampaignState('PilotLoopSiege', 'striker');
    useGameStore.setState({
      pilot: fresh.pilot,
      adminConfig: fresh.adminConfig,
      language: 'vi',
      screen: 'BATTLE',
      autoRepeatLimit: 20,
      autoRepeatSession: null,
      battle: makeBattle('border_outpost', 'assault'),
    });

    act(() => {
      root!.render(createElement(BattleScreen));
    });

    const loopBtnEnemy = container!.querySelector(
      '[data-testid="battle-loop-btn"]'
    ) as HTMLButtonElement;
    expect(loopBtnEnemy).not.toBeNull();
    act(() => {
      loopBtnEnemy.click();
    });

    const untilCaptureBtn = document.body.querySelector(
      '[data-testid="battle-loop-opt-until_capture"]'
    ) as HTMLButtonElement | null;
    expect(untilCaptureBtn).not.toBeNull();
    expect(untilCaptureBtn?.textContent?.trim()).toMatch(
      /^Đến khi chiếm \(~\d+\)$/
    );

    // Close popover, switch battle to allied home base, reopen
    act(() => {
      loopBtnEnemy.click();
    });
    act(() => {
      useGameStore.setState({
        battle: makeBattle('aegis_relay', 'patrol'),
      });
    });
    const loopBtnAlly = container!.querySelector(
      '[data-testid="battle-loop-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      loopBtnAlly.click();
    });

    expect(
      document.body.querySelector('[data-testid="battle-loop-popover"]')
    ).not.toBeNull();
    expect(
      document.body.querySelector(
        '[data-testid="battle-loop-opt-until_capture"]'
      )
    ).toBeNull();
  });
});
