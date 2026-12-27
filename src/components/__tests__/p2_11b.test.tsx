// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BaseLifeCampAdminBlock,
  BaseLifeGovAidAdminBlock,
  BaseLifeJobsAdminBlock,
  BaseLifeMigrationAdminBlock,
  BaseLifeMoodAdminBlock,
  BaseLifeNanoAdminBlock,
  BaseLifeProductionAdminBlock,
  BaseLifeRelocationAdminBlock,
} from '../admin/ResidentsAdminBlocks';
import { createDefaultAdminConfig } from '../../engine/migration';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { searchAdminSections } from '../../utils/adminSearch';

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('P2-11b — Admin blocks for economy and residents', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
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
      act(() => root!.unmount());
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('1) renders all 8 blocks with their top switches defaulted ON', () => {
    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(BaseLifeNanoAdminBlock),
          createElement(BaseLifeJobsAdminBlock),
          createElement(BaseLifeMoodAdminBlock),
          createElement(BaseLifeMigrationAdminBlock),
          createElement(BaseLifeCampAdminBlock),
          createElement(BaseLifeRelocationAdminBlock),
          createElement(BaseLifeGovAidAdminBlock),
          createElement(BaseLifeProductionAdminBlock)
        )
      );
    });

    const switchIds = [
      'admin-nano-enabled',
      'admin-jobs-enabled',
      'admin-jobs-nationInterest',
      'admin-mood-enabled',
      'admin-migration-enabled',
      'admin-migration-policyAuto',
      'admin-camp-enabled',
      'admin-camp-social-enabled',
      'admin-reloc-enabled',
      'admin-reloc-ministryAuto',
      'admin-trans-enabled',
      'admin-govaid-enabled',
      'admin-govaid-prio-enabled',
      'admin-prod-enabled',
      'admin-prod-subsidy-enabled',
    ];
    for (const id of switchIds) {
      const el = container!.querySelector(
        `[data-testid="${id}"]`
      ) as HTMLInputElement | null;
      expect(el, id).not.toBeNull();
      expect(el!.checked, id).toBe(true);
    }
  });

  it('2) editing a number field updates its live example and saves to store', () => {
    act(() => {
      root!.render(createElement(BaseLifeNanoAdminBlock));
    });

    const input = container!.querySelector(
      '[data-testid="admin-nano-crPerNm"]'
    ) as HTMLInputElement;
    const exBefore = container!.querySelector(
      '[data-testid="admin-nano-crPerNm-ex"]'
    )!.textContent;

    act(() => {
      setInputValue(input, '125');
    });

    const exAfter = container!.querySelector(
      '[data-testid="admin-nano-crPerNm-ex"]'
    )!.textContent;
    expect(exAfter).not.toBe(exBefore);
    expect(exAfter).toContain('125.000');
    expect(useGameStore.getState().adminConfig.baseLife!.nano!.crPerNm).toBe(125);
  });

  it('3) adds and removes a camp feed tier in the table and persists to store', () => {
    act(() => {
      root!.render(createElement(BaseLifeCampAdminBlock));
    });

    const initialCount =
      useGameStore.getState().adminConfig.baseLife!.camp!.feedTiers.length;
    expect(
      container!.querySelectorAll('[data-testid^="admin-camp-feed-row-"]').length
    ).toBe(initialCount);

    act(() => {
      (
        container!.querySelector(
          '[data-testid="admin-camp-feed-add"]'
        ) as HTMLButtonElement
      ).click();
    });

    const afterAddCount =
      useGameStore.getState().adminConfig.baseLife!.camp!.feedTiers.length;
    expect(afterAddCount).toBe(initialCount + 1);
    expect(
      container!.querySelectorAll('[data-testid^="admin-camp-feed-row-"]').length
    ).toBe(afterAddCount);

    act(() => {
      (
        container!.querySelector(
          `[data-testid="admin-camp-feed-remove-${afterAddCount - 1}"]`
        ) as HTMLButtonElement
      ).click();
    });

    expect(
      useGameStore.getState().adminConfig.baseLife!.camp!.feedTiers.length
    ).toBe(initialCount);
  });

  it('4) Admin search finds "Trại tạm cư" and returns baselife-camp section', () => {
    const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
      translate('vi', key, params);
    const results = searchAdminSections('Trại tạm cư', t);
    expect(results.some((r) => r.id === 'baselife-camp' && r.tab === 'baselife')).toBe(
      true
    );
  });
});
