// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BuildingCatalogAdminBlock } from '../admin/BuildingCatalogAdminBlock';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { createDefaultAdminConfig } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('P2-11a BuildingCatalogAdminBlock', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    const adminConfig = createDefaultAdminConfig();
    adminConfig.baseLife = sanitizeBaseLifeConfig(undefined);
    useGameStore.setState({ language: 'vi', adminConfig });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('edits an effect formula, updates Lv 7 live example, and saves to store', () => {
    act(() => {
      root!.render(createElement(BuildingCatalogAdminBlock));
    });
    const target =
      DEFAULT_BASE_BUILDINGS.find(
        (b) => Array.isArray(b.effects) && b.effects.length > 0
      ) ?? DEFAULT_BASE_BUILDINGS[0];

    act(() => {
      (
        container!.querySelector(
          `[data-testid="admin-bld-toggle-${target.id}"]`
        ) as HTMLButtonElement
      ).click();
    });

    if (!container!.querySelector(`[data-testid="admin-bld-eff-ex-${target.id}-0"]`)) {
      act(() => {
        (
          container!.querySelector(
            `[data-testid="admin-bld-add-effect-${target.id}"]`
          ) as HTMLButtonElement
        ).click();
      });
    }

    const exBefore =
      container!.querySelector(
        `[data-testid="admin-bld-eff-ex-${target.id}-0"]`
      )?.textContent ?? '';
    const atL1Input = container!.querySelector(
      `[data-testid="admin-bld-eff-atL1-${target.id}-0"]`
    ) as HTMLInputElement;

    act(() => {
      setInputValue(atL1Input, '42');
    });

    const exAfter =
      container!.querySelector(
        `[data-testid="admin-bld-eff-ex-${target.id}-0"]`
      )?.textContent ?? '';
    expect(exAfter).not.toBe(exBefore);

    const saved = useGameStore
      .getState()
      .adminConfig.baseLife?.buildings.catalog.find((b) => b.id === target.id);
    expect(saved?.effects?.[0]?.atL1).toBe(42);
  });

  it('adds a custom building and deletes it with inactive note', () => {
    act(() => {
      root!.render(createElement(BuildingCatalogAdminBlock));
    });
    const initialLen =
      useGameStore.getState().adminConfig.baseLife!.buildings.catalog.length;

    act(() => {
      (
        container!.querySelector('[data-testid="admin-bld-add"]') as HTMLButtonElement
      ).click();
    });

    const afterAddCatalog =
      useGameStore.getState().adminConfig.baseLife!.buildings.catalog;
    expect(afterAddCatalog.length).toBe(initialLen + 1);
    const created = afterAddCatalog[afterAddCatalog.length - 1];
    expect(
      container!.querySelector(`[data-testid="admin-bld-edit-${created.id}"]`)
    ).not.toBeNull();

    act(() => {
      (
        container!.querySelector(
          `[data-testid="admin-bld-delete-${created.id}"]`
        ) as HTMLButtonElement
      ).click();
    });

    const afterDeleteCatalog =
      useGameStore.getState().adminConfig.baseLife!.buildings.catalog;
    expect(afterDeleteCatalog.length).toBe(initialLen);
    expect(
      container!.querySelector('[data-testid="admin-bld-status-note"]')
    ).not.toBeNull();
  });

  it('restores a built-in building row back to its default values', () => {
    act(() => {
      root!.render(createElement(BuildingCatalogAdminBlock));
    });
    const target = DEFAULT_BASE_BUILDINGS[0];

    act(() => {
      (
        container!.querySelector(
          `[data-testid="admin-bld-toggle-${target.id}"]`
        ) as HTMLButtonElement
      ).click();
    });

    const nameInput = container!.querySelector(
      `[data-testid="admin-bld-nameVi-${target.id}"]`
    ) as HTMLInputElement;
    const costInput = container!.querySelector(
      `[data-testid="admin-bld-costL1-${target.id}"]`
    ) as HTMLInputElement;

    act(() => {
      setInputValue(nameInput, 'Tên thử nghiệm');
      setInputValue(costInput, '98765');
    });

    let saved = useGameStore
      .getState()
      .adminConfig.baseLife!.buildings.catalog.find((b) => b.id === target.id);
    expect(saved?.nameVi).toBe('Tên thử nghiệm');
    expect(saved?.costL1).toBe(98765);

    act(() => {
      (
        container!.querySelector(
          `[data-testid="admin-bld-restore-${target.id}"]`
        ) as HTMLButtonElement
      ).click();
    });

    saved = useGameStore
      .getState()
      .adminConfig.baseLife!.buildings.catalog.find((b) => b.id === target.id);
    expect(saved?.nameVi).toBe(target.nameVi);
    expect(saved?.costL1).toBe(target.costL1);
  });
});
