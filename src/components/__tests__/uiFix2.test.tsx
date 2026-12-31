// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getActiveMap } from '../../data/maps';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import { formatClockCompact } from '../../utils/worldClockView';
import { formatWorldNewsParts } from '../../utils/worldNewsFormat';
import {
  MAP_SVG_LABEL_FONT_SIZE,
  MapView,
  computeFitVisibleBasesView,
} from '../MapView';
import { ShopScreen } from '../ShopScreen';
import { SkillView } from '../SkillView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let initialSnapshot: ReturnType<typeof useGameStore.getState>;

beforeEach(() => {
  window.localStorage.clear();
  initialSnapshot = useGameStore.getState();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  const fresh = createFreshCampaignState();
  useGameStore.setState({
    ...fresh,
    adminConfig: createDefaultAdminConfig(),
    language: 'vi',
    screen: 'HANGAR',
    battle: null,
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  useGameStore.setState({
    pilot: initialSnapshot.pilot,
    adminConfig: initialSnapshot.adminConfig,
    language: initialSnapshot.language,
    screen: 'HANGAR',
    battle: null,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('TASK UI-FIX-2 — leftover UI-FRAME-1 fixes', () => {
  it('ITEM 1 & 6: phone map (390x800) uses compact toolbar, closed-by-default legend toggle, and non-truncated income chip', () => {
    setViewport(390, 800);
    act(() => {
      root!.render(createElement(MapView));
    });

    const compactHeader = container!.querySelector(
      '[data-testid="map-compact-header"]'
    )!;
    expect(compactHeader).not.toBeNull();
    expect(compactHeader.querySelector('h1')).toBeNull();

    const incomeChip = container!.querySelector<HTMLElement>(
      '[data-testid="map-income-chip"]'
    )!;
    expect(incomeChip).not.toBeNull();
    expect(incomeChip.className).not.toContain('truncate');
    expect(incomeChip.textContent).not.toContain('/th');
    expect(incomeChip.textContent).toContain('CR');
    expect(incomeChip.textContent).toContain('WP');

    expect(
      container!.querySelector('[data-testid="map-legend-strip"]')
    ).toBeNull();
    const toggleBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-legend-toggle-btn"]'
    )!;
    expect(toggleBtn).not.toBeNull();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn.textContent).toContain('Chú giải');

    act(() => {
      toggleBtn.click();
    });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(
      container!.querySelector('[data-testid="map-legend-strip"]')
    ).not.toBeNull();

    const actionBar = container!.querySelector(
      '[data-testid="map-phone-action-bar"]'
    );
    expect(actionBar).not.toBeNull();
    expect(actionBar!.textContent).toContain('Qua tháng');
    expect(actionBar!.textContent).toContain('Xuất kích');
  });

  it('ITEM 2: computeFitVisibleBasesView keeps node radius and long label "Trạm Tiếp Sóng Aegis" inside bounds at all sizes', () => {
    const bounds = getActiveMap().bounds;
    const items = [
      { x: 110, y: 155, label: 'Trạm Tiếp Sóng Aegis', radius: 24 },
      { x: 340, y: 120, label: 'Tiền Đồn Biên Giới', radius: 24 },
      { x: 540, y: 205, label: 'Pháo Đài Khởi Nguyên', radius: 28 },
    ];
    const sizes = [
      { width: 370, height: 460 },
      { width: 620, height: 960 },
      { width: 960, height: 630 },
      { width: 1220, height: 710 },
      { width: 1700, height: 890 },
    ];

    for (const s of sizes) {
      const { zoom, pan } = computeFitVisibleBasesView(items, s.width, s.height, bounds);
      const baseScale = Math.min(s.width / bounds.width, s.height / bounds.height);
      const toScreenX = (x: number) => s.width / 2 + pan.x + (x - bounds.width / 2) * baseScale * zoom;
      const toScreenY = (y: number) => s.height / 2 + pan.y + (y - bounds.height / 2) * baseScale * zoom;

      for (const item of items) {
        const halfLabel = (item.label.length * MAP_SVG_LABEL_FONT_SIZE * 0.6) / 2;
        const left = toScreenX(item.x - Math.max(item.radius, halfLabel));
        const right = toScreenX(item.x + Math.max(item.radius, halfLabel));
        const top = toScreenY(item.y - item.radius);
        const bottom = toScreenY(item.y + item.radius + 32);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(s.width);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(s.height);
      }
    }
  });

  it('ITEM 3: Skill and Chợ titles stay short in translations and duplicate h1 titles are replaced by HubTabs + (i) help', () => {
    expect(VI_TRANSLATIONS['skill.pageTitle']).toBe('Kỹ năng');
    expect(VI_TRANSLATIONS['shop.title']).toBe('Chợ');
    expect(EN_TRANSLATIONS['skill.pageTitle']).toBe('Skills');
    expect(EN_TRANSLATIONS['shop.title']).toBe('Market');

    act(() => {
      root!.render(createElement(SkillView));
    });
    expect(container!.querySelector('h1')).toBeNull();
    expect(
      container!.querySelector('[data-testid="hub-tabs-aircraft"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="skill-header-info-btn"]')
    ).not.toBeNull();

    act(() => {
      root!.render(createElement(ShopScreen));
    });
    expect(container!.querySelector('h1')).toBeNull();
    expect(
      container!.querySelector('[data-testid="hub-tabs-logistics"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="shop-header-info-btn"]')
    ).not.toBeNull();
  });

  it('ITEM 4: formatClockCompact shows readable DD/MM/YYYY · HH:MM date with year', () => {
    const sample = {
      dayOfMonth: 2,
      monthOfYear: 4,
      year: 2150,
      hour: 18,
      minute: 31,
    };
    expect(formatClockCompact(sample, 'vi')).toBe('02/04/2150 · 18:31');
    expect(formatClockCompact(sample, 'en')).toBe('02/04/2150 · 18:31');
  });

  it('ITEM 5: world news never renders empty "[]" brackets for world_op when enemy nation name is unset', () => {
    const t = (key: string, params?: Record<string, string | number>) => {
      let s = (VI_TRANSLATIONS as Record<string, string>)[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          s = s.split(`{${k}}`).join(String(v));
        }
      }
      return s;
    };
    const parts = formatWorldNewsParts(
      {
        day: 10,
        kind: 'world_op',
        sectorId: 'border_outpost',
        params: {
          faction: 'hostile',
          kind: 'pha_hoai',
          phase: 'buy',
        },
      },
      { lang: 'vi', startYear: 2150, bands: [], t: t as never }
    );
    expect(parts.bodyText).not.toContain('[]');
    expect(parts.bodyText).toContain('Khởi động chiến dịch');
  });
});
