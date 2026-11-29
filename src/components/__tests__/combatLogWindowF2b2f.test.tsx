// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import type { CombatLogEntry } from '../../types/game';
import { CombatLogList } from '../CombatLogList';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeRoundEntries(
  totalRounds: number,
  entriesPerRound = 2,
  idPrefix = 'log'
): CombatLogEntry[] {
  const entries: CombatLogEntry[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    for (let k = 0; k < entriesPerRound; k++) {
      const isAlly = k % 2 === 0;
      entries.push({
        id: `${idPrefix}_r${r}_${k}`,
        round: r,
        actorName: isAlly ? 'Vanguard-01' : 'Raider-01',
        actorSide: isAlly ? 'ally' : 'enemy',
        tag: 'ATTACK',
        templateKey: 'log.damage',
        params: {
          actor: isAlly ? 'Vanguard-01' : 'Raider-01',
          target: isAlly ? 'Raider-01' : 'Vanguard-01',
          action: 'basic',
          damage: 100 + r,
          shieldDmg: 0,
          hpDmg: 100 + r,
        },
      });
    }
  }
  return entries;
}

describe('TASK F2b-2f — Combat log round windowing for long battles', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    container = null;
    root = null;
  });

  it('1) 200 rounds renders only the newest 40 round groups + show-more row above them', () => {
    const entries = makeRoundEntries(200, 2);

    act(() => {
      root!.render(
        createElement(CombatLogList, {
          entries,
          active: true,
          order: 'newest',
        })
      );
    });

    const groups = container!.querySelectorAll(
      '[data-testid^="combat-log-round-group-"]'
    );
    expect(groups).toHaveLength(40);
    expect(groups[0].getAttribute('data-testid')).toBe(
      'combat-log-round-group-200'
    );
    expect(groups[39].getAttribute('data-testid')).toBe(
      'combat-log-round-group-161'
    );

    const showMoreBtn = container!.querySelector(
      '[data-testid="combat-log-show-more-rounds"]'
    ) as HTMLButtonElement | null;
    expect(showMoreBtn).not.toBeNull();
    expect(showMoreBtn!.textContent).toContain('Hiện thêm 40 vòng cũ hơn (160)');

    // 3 newest rounds open by default
    expect(
      container!
        .querySelector('[data-testid="combat-log-round-header-200"]')
        ?.getAttribute('data-round-open')
    ).toBe('true');
    expect(
      container!
        .querySelector('[data-testid="combat-log-round-header-198"]')
        ?.getAttribute('data-round-open')
    ).toBe('true');
    expect(
      container!
        .querySelector('[data-testid="combat-log-round-header-197"]')
        ?.getAttribute('data-round-open')
    ).toBe('false');
  });

  it('2) tapping show-more renders 80 groups and battle restart resets window to 40', () => {
    const entries = makeRoundEntries(200, 2, 'b1');

    act(() => {
      root!.render(
        createElement(CombatLogList, {
          entries,
          active: true,
          order: 'newest',
        })
      );
    });

    const showMoreBtn = container!.querySelector(
      '[data-testid="combat-log-show-more-rounds"]'
    ) as HTMLButtonElement;
    expect(showMoreBtn).not.toBeNull();

    act(() => {
      showMoreBtn.click();
    });

    const groupsAfterTap = container!.querySelectorAll(
      '[data-testid^="combat-log-round-group-"]'
    );
    expect(groupsAfterTap).toHaveLength(80);
    expect(groupsAfterTap[79].getAttribute('data-testid')).toBe(
      'combat-log-round-group-121'
    );
    expect(
      container!.querySelector('[data-testid="combat-log-show-more-rounds"]')
        ?.textContent
    ).toContain('Hiện thêm 40 vòng cũ hơn (120)');

    // Battle restarts -> window resets back to 40
    const nextBattleEntries = makeRoundEntries(200, 2, 'b2');
    act(() => {
      root!.render(
        createElement(CombatLogList, {
          entries: nextBattleEntries,
          active: true,
          order: 'newest',
        })
      );
    });

    expect(
      container!.querySelectorAll('[data-testid^="combat-log-round-group-"]')
    ).toHaveLength(40);
    expect(
      container!.querySelector('[data-testid="combat-log-show-more-rounds"]')
        ?.textContent
    ).toContain('Hiện thêm 40 vòng cũ hơn (160)');
  });

  it('3) 30 rounds renders no show-more row and keeps the exact same 30 groups', () => {
    const entries = makeRoundEntries(30, 2);

    act(() => {
      root!.render(
        createElement(CombatLogList, {
          entries,
          active: true,
          order: 'newest',
        })
      );
    });

    expect(
      container!.querySelector('[data-testid="combat-log-show-more-rounds"]')
    ).toBeNull();
    const groups = container!.querySelectorAll(
      '[data-testid^="combat-log-round-group-"]'
    );
    expect(groups).toHaveLength(30);
    expect(groups[0].getAttribute('data-testid')).toBe(
      'combat-log-round-group-30'
    );
    expect(groups[29].getAttribute('data-testid')).toBe(
      'combat-log-round-group-1'
    );
  });
});
