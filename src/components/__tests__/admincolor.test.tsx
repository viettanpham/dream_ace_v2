// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import adminTheme from '../../data/adminTheme.json';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { AdminSearch } from '../admin/AdminSearch';
import { AdminSection } from '../admin/AdminSection';
import {
  ADMIN_SECTION_META,
  ADMIN_THEME,
  getAdminGroupColor,
  getAdminSectionMeta,
  resolveAdminTheme,
  shadeForSection,
  type AdminThemeTabId,
} from '../admin/adminSectionMeta';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function hexHueDeg(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function circularHueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, 360 - diff);
}

describe('TASK ADMIN-COLOR — Per-section shades & overrides', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('ColorTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('1) every section in ADMIN_SECTION_META gets a valid, stable #rrggbb color within 40deg of its group hue', () => {
    for (const [id, entry] of Object.entries(ADMIN_SECTION_META)) {
      const metaA = getAdminSectionMeta(id);
      const metaB = getAdminSectionMeta(id);
      expect(metaA.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(metaA.color).toBe(metaB.color);

      const groupHex = getAdminGroupColor(entry.group);
      const dist = circularHueDistance(
        hexHueDeg(metaA.color),
        hexHueDeg(groupHex)
      );
      expect(dist).toBeLessThanOrEqual(40);
    }

    expect(shadeForSection('not-hex', 'battle-size')).toMatch(/^#[0-9a-f]{6}$/);
    expect(shadeForSection('#38bdf8', '')).toBe('#38bdf8');
    expect(getAdminSectionMeta('unknown-section-id').color).toBe(
      ADMIN_THEME.fallback
    );
  });

  it('2) sections of the same group get different shades and consumers (AdminSection & AdminSearch) match', () => {
    const byGroup = new Map<string, string[]>();
    for (const [id, entry] of Object.entries(ADMIN_SECTION_META)) {
      const list = byGroup.get(entry.group) ?? [];
      list.push(id);
      byGroup.set(entry.group, list);
    }

    const pair = Array.from(byGroup.values()).find((ids) => {
      if (ids.length < 2) return false;
      const colors = new Set(ids.map((id) => getAdminSectionMeta(id).color));
      return colors.size >= 2;
    });
    expect(pair).toBeDefined();

    const firstId = pair![0];
    const secondId = pair!.find(
      (id) => getAdminSectionMeta(id).color !== getAdminSectionMeta(firstId).color
    )!;
    const firstColor = getAdminSectionMeta(firstId).color;
    const secondColor = getAdminSectionMeta(secondId).color;
    expect(firstColor).not.toBe(secondColor);

    const tabLabels = Object.fromEntries(
      ['pilot', 'items', 'starter', 'shop', 'skills', 'battle', 'campaign', 'baselife', 'nation', 'formation', 'system', 'display'].map(
        (t) => [t, t]
      )
    ) as Record<AdminThemeTabId, string>;

    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(AdminSection, { id: firstId, title: firstId }),
          createElement(AdminSection, { id: secondId, title: secondId }),
          createElement(AdminSearch, {
            onSelectTab: () => {},
            tabLabels,
          })
        )
      );
    });

    const sec1 = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-${firstId}"]`
    )!;
    const icon1 = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-icon-${firstId}"]`
    )!;
    const sec2 = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-${secondId}"]`
    )!;
    expect(sec1.style.getPropertyValue('--admin-accent')).toBe(firstColor);
    expect(icon1.style.getPropertyValue('--admin-accent')).toBe(firstColor);
    expect(sec2.style.getPropertyValue('--admin-accent')).toBe(secondColor);

    const searchInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-search-input"]'
    )!;
    const firstTitle = translate('vi', ADMIN_SECTION_META[firstId].titleKey);
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(searchInput, firstTitle);
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const searchChip = container!.querySelector<HTMLElement>(
      `[data-testid="admin-search-result-${firstId}"]`
    )!;
    expect(searchChip).not.toBeNull();
    expect(searchChip.style.getPropertyValue('--admin-accent')).toBe(
      firstColor
    );
  });

  it('3) adminTheme.sections override and AdminSection color prop override both win over the shade', () => {
    const id = 'battle-size';
    const shaded = getAdminSectionMeta(id).color;
    const themeOverrideHex = '#10b981';
    const propOverrideHex = '#ec4899';

    const missingSectionsTheme = resolveAdminTheme({
      tabs: adminTheme.tabs,
      groups: adminTheme.groups,
    });
    expect(missingSectionsTheme.sections).toEqual({});
    expect(getAdminSectionMeta(id, missingSectionsTheme).color).toBe(shaded);

    const overriddenTheme = resolveAdminTheme({
      ...adminTheme,
      sections: { [id]: themeOverrideHex },
    });
    expect(getAdminSectionMeta(id, overriddenTheme).color).toBe(
      themeOverrideHex
    );

    ADMIN_THEME.sections[id] = themeOverrideHex;
    try {
      act(() => {
        root!.render(
          createElement(
            'div',
            null,
            createElement(AdminSection, { id, title: 'Via theme sections' }),
            createElement(AdminSection, {
              id: 'enemy-level',
              title: 'Via prop',
              color: propOverrideHex,
            })
          )
        );
      });

      const secViaTheme = container!.querySelector<HTMLElement>(
        `[data-testid="admin-section-${id}"]`
      )!;
      const iconViaTheme = container!.querySelector<HTMLElement>(
        `[data-testid="admin-section-icon-${id}"]`
      )!;
      expect(secViaTheme.style.getPropertyValue('--admin-accent')).toBe(
        themeOverrideHex
      );
      expect(iconViaTheme.style.getPropertyValue('--admin-accent')).toBe(
        themeOverrideHex
      );

      const secViaProp = container!.querySelector<HTMLElement>(
        '[data-testid="admin-section-enemy-level"]'
      )!;
      const iconViaProp = container!.querySelector<HTMLElement>(
        '[data-testid="admin-section-icon-enemy-level"]'
      )!;
      expect(secViaProp.style.getPropertyValue('--admin-accent')).toBe(
        propOverrideHex
      );
      expect(iconViaProp.style.getPropertyValue('--admin-accent')).toBe(
        propOverrideHex
      );
    } finally {
      delete ADMIN_THEME.sections[id];
    }
  });
});
