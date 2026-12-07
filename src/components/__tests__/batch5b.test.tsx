// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_MAP_NAME_SET_ID,
  getEnemyBaseNamePool,
} from '../../engine/mapGenerator';
import { createDefaultAdminConfig } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { WorldGenAdminBlock } from '../admin/WorldGenAdminBlock';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

describe('BATCH-5B Enemy capital random name button', () => {
  beforeEach(() => {
    useGameStore.setState({
      language: 'vi',
      adminConfig: createDefaultAdminConfig(),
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
    container?.remove();
    container = null;
  });

  it('1) clicking 🎲 fills enemy capital input from getEnemyBaseNamePool and updates preview capital name', () => {
    act(() => {
      root!.render(createElement(WorldGenAdminBlock));
    });

    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="world-gen-enemy-capital-input"]'
    )!;
    const randomBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="world-gen-enemy-capital-random"]'
    )!;
    const example = container!.querySelector(
      '[data-testid="world-gen-enemy-capital-example"]'
    )!;

    expect(input).not.toBeNull();
    expect(randomBtn).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="world-gen-allied-capital-random"]')
    ).toBeNull();

    const pool = getEnemyBaseNamePool(DEFAULT_MAP_NAME_SET_ID);
    expect(pool.length).toBeGreaterThan(1);
    const beforeExample = example.textContent ?? '';

    act(() => {
      randomBtn.click();
    });

    const picked = input.value;
    expect(pool).toContain(picked);
    expect(example.textContent).toContain(picked);
    expect(example.textContent).not.toBe(beforeExample);
  });
});
