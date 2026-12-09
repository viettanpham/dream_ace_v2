// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mapNamesData from '../../data/mapNames.json';
import { generateMapPack } from '../../engine/mapGenerator';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent } from '../../types/game';
import { formatThousands, parseThousands } from '../../utils/numberInput';
import { EventToastWatcher } from '../EventToastWatcher';
import { NumberTextInput } from '../NumberTextInput';
import { WorldGenAdminBlock } from '../admin/WorldGenAdminBlock';
import { CommandFundTab } from '../command/CommandFundTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK BATCH-10 — Dotted Inputs, Banner Countdown, Starfront Name Sets', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Batch10Tester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('(a) formatThousands/parseThousands round-trip 1000000 <-> "1.000.000", paste handling, and CommandFundTab dotted input', () => {
    expect(formatThousands(1000000)).toBe('1.000.000');
    expect(formatThousands(0)).toBe('0');
    expect(formatThousands(null)).toBe('');
    expect(parseThousands('1.000.000')).toBe(1000000);
    expect(parseThousands('1,000,000')).toBe(1000000);
    expect(parseThousands(' 1 000 000 ')).toBe(1000000);
    expect(parseThousands('')).toBeNull();
    expect(parseThousands('abc')).toBeNull();

    const received: Array<number | null> = [];
    let currentVal: number | null = null;
    const renderControlled = () => {
      root!.render(
        createElement(NumberTextInput, {
          value: currentVal,
          max: 999_999_999,
          'data-testid': 'test-num-input',
          onChange: (next) => {
            currentVal = next;
            received.push(next);
            renderControlled();
          },
        })
      );
    };

    act(() => {
      renderControlled();
    });
    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="test-num-input"]'
    )!;
    expect(input.type).toBe('text');
    expect(input.inputMode).toBe('numeric');

    // Paste raw digits "1000000" -> displayed as "1.000.000", callback receives 1000000
    act(() => {
      setInputValue(input, '1000000');
    });
    expect(input.value).toBe('1.000.000');
    expect(received[received.length - 1]).toBe(1000000);

    // Clear -> empty
    act(() => {
      setInputValue(input, '');
    });
    expect(input.value).toBe('');
    expect(received[received.length - 1]).toBeNull();

    // Paste already dotted "1.000.000"
    act(() => {
      setInputValue(input, '1.000.000');
    });
    expect(input.value).toBe('1.000.000');
    expect(received[received.length - 1]).toBe(1000000);

    // CommandFundTab deposit input formats "250000" -> "250.000"
    const st = useGameStore.getState();
    act(() => {
      useGameStore.setState({
        adminConfig: {
          ...st.adminConfig,
          nation: {
            ...DEFAULT_NATION_CONFIG,
            switches: {
              ...DEFAULT_NATION_CONFIG.switches,
              wpExchange: true,
            },
          },
        },
        pilot: {
          ...st.pilot,
          credits: 500000,
          nationFund: 1000000,
          nationWp: 1200,
        },
      });
      root!.render(createElement(CommandFundTab));
    });

    const depositInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="command-fund-deposit-input"]'
    )!;
    expect(depositInput.inputMode).toBe('numeric');
    act(() => {
      setInputValue(depositInput, '250000');
    });
    expect(depositInput.value).toBe('250.000');
    expect(
      container!.querySelector('[data-testid="command-fund-balance"]')?.textContent
    ).toContain('1.000.000');
  });

  it('(b) EventToastWatcher displays countdown seconds and decrements with fake timers', () => {
    vi.useFakeTimers();

    const st = useGameStore.getState();
    act(() => {
      useGameStore.setState({
        adminConfig: {
          ...st.adminConfig,
          noticeDurationSec: 5,
        },
      });
      root!.render(createElement(EventToastWatcher));
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    const ev: GameEvent = {
      id: 'b10_ev_countdown',
      nameVi: 'Tăng viện biên giới',
      nameEn: 'Border Reinforcement',
      descriptionVi: 'Test',
      descriptionEn: 'Test',
      iconId: 'star',
      enabled: true,
      modifiers: [],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 10,
    };

    act(() => {
      const cur = useGameStore.getState().adminConfig;
      useGameStore.getState().adminUpdateConfig({
        events: [...(cur.events ?? []), ev],
      });
    });

    const countdown = () =>
      container!.querySelector('[data-testid="event-toast-countdown"]')
        ?.textContent ?? '';

    expect(countdown()).toContain('Tự đóng sau 5s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(countdown()).toContain('Tự đóng sau 4s');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(countdown()).toContain('Tự đóng sau 2s');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();
  });

  it('(c) mapNames.json keeps defaultSetId ace_online and both Starfront sets have 18/18/20 unique non-empty names', () => {
    expect(mapNamesData.defaultSetId).toBe('ace_online');
    const sets = mapNamesData.sets as Record<
      string,
      { label: string; ally: string[]; enemy: string[]; neutral: string[] }
    >;

    for (const id of ['starfront_vn', 'starfront_intl'] as const) {
      const set = sets[id];
      expect(set).toBeDefined();
      expect(set.label.trim().length).toBeGreaterThan(0);
      expect(set.ally).toHaveLength(18);
      expect(set.enemy).toHaveLength(18);
      expect(set.neutral).toHaveLength(20);

      const allNames = [...set.ally, ...set.enemy, ...set.neutral];
      for (const name of allNames) {
        expect(name.trim().length).toBeGreaterThan(0);
      }
      expect(new Set(allNames).size).toBe(56);
    }
  });

  it('(d) generateMapPack with nameSetId starfront_vn at 30 bases produces 30 unique base names', () => {
    const pack = generateMapPack({
      nodeCount: 30,
      seed: 'batch10-vn-30',
      lang: 'vi',
      nameSetId: 'starfront_vn',
    });

    expect(pack.nodes).toHaveLength(30);
    const names = pack.nodes.map((n) => n.name);
    expect(names.every((n) => n.trim().length > 0)).toBe(true);
    expect(new Set(names).size).toBe(30);
    expect(names).toContain('Liên Minh VSS');
    expect(names).toContain('Rãnh Void Sovereign');
  });

  it('(e) Admin "Bộ tên" dropdown lists all 3 map name sets', () => {
    act(() => {
      root!.render(createElement(WorldGenAdminBlock));
    });

    const select = container!.querySelector<HTMLSelectElement>(
      '[data-testid="world-gen-name-set"]'
    );
    expect(select).not.toBeNull();
    const values = Array.from(select!.options).map((o) => o.value);
    const labels = Array.from(select!.options).map((o) => o.textContent);
    expect(values).toEqual(['ace_online', 'starfront_vn', 'starfront_intl']);
    expect(labels).toEqual([
      'ACE Online',
      'Starfront – Việt',
      'Starfront – Quốc tế',
    ]);
  });
});
