// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import adminTheme from '../../data/adminTheme.json';
import { useGameStore } from '../../store/useGameStore';
import { AdminPanel } from '../AdminPanel';
import {
  AdminSection,
  getAdminSectionStorageKey,
} from '../admin/AdminSection';
import {
  ADMIN_SECTION_META,
  getAdminGroupColor,
  getAdminTabColor,
  resolveAdminTheme,
  sanitizeAdminThemeColor,
} from '../admin/adminSectionMeta';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK ADMIN-UX-1 — Admin CP icons, colors, and zebra rows', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('UxTester', 'striker');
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

  it('1) every <AdminSection id> in AdminPanel.tsx has a real ADMIN_SECTION_META entry', () => {
    const adminPanelPath = path.resolve(__dirname, '../AdminPanel.tsx');
    const src = fs.readFileSync(adminPanelPath, 'utf8');
    const ids = [...src.matchAll(/<AdminSection[^>]*?\bid="([^"]+)"/gs)].map(
      (m) => m[1]
    );
    expect(ids.length).toBeGreaterThanOrEqual(50);

    const missing = ids.filter((id) => !ADMIN_SECTION_META[id]);
    expect(missing).toEqual([]);
  });

  it('2) AdminSection renders icon chip with group hex, keeps testids/aria-expanded, and syncs sessionStorage', () => {
    const id = 'battle-size';
    const expectedHex =
      adminTheme.groups[
        ADMIN_SECTION_META[id].group as keyof typeof adminTheme.groups
      ];

    act(() => {
      root!.render(
        createElement(AdminSection, {
          id,
          title: 'Battle size',
          description: 'Units per side',
        })
      );
    });

    const section = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-${id}"]`
    )!;
    const toggle = container!.querySelector<HTMLButtonElement>(
      `[data-testid="admin-section-toggle-${id}"]`
    )!;
    const body = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-body-${id}"]`
    )!;
    const chip = container!.querySelector<HTMLElement>(
      `[data-testid="admin-section-icon-${id}"]`
    )!;

    expect(section).not.toBeNull();
    expect(body).not.toBeNull();
    expect(chip.style.getPropertyValue('--admin-accent')).toBe(expectedHex);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(section.className).toContain('[&:nth-of-type(even)]:bg-[#131D31]');

    act(() => {
      toggle.click();
    });

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      window.sessionStorage.getItem(getAdminSectionStorageKey(id))
    ).toBe('1');
  });

  it('3) invalid hex in theme falls back to fallback color', () => {
    const resolved = resolveAdminTheme({
      tabs: { pilot: 'not-a-hex', shop: '#fbbf24' },
      groups: { 'battle-rules': 'rgb(1,2,3)' },
      fallback: 'bad',
    });

    expect(resolved.fallback).toBe(adminTheme.fallback);
    expect(getAdminTabColor('pilot', resolved)).toBe(adminTheme.fallback);
    expect(getAdminTabColor('shop', resolved)).toBe('#fbbf24');
    expect(getAdminGroupColor('battle-rules', resolved)).toBe(
      adminTheme.fallback
    );
    expect(sanitizeAdminThemeColor('#xyz', adminTheme.fallback)).toBe(
      adminTheme.fallback
    );
  });

  it('4) active tab button in AdminPanel uses its own accent color, not amber', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    const battleTab = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-tab-battle"]'
    )!;
    expect(battleTab).not.toBeNull();

    act(() => {
      battleTab.click();
    });

    expect(battleTab.style.getPropertyValue('--admin-accent')).toBe(
      adminTheme.tabs.battle
    );
    expect(battleTab.className).toContain('border-[var(--admin-accent)]');
    expect(battleTab.className).toContain('text-[var(--admin-accent)]');
    expect(battleTab.className).not.toContain('amber');
  });
});
