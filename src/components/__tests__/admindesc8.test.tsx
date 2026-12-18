// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function openTabAndSections(
  tabId: 'display' | 'formation' | 'system',
  sectionIds: readonly string[]
) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>(`[data-testid="admin-tab-${tabId}"]`)!
      .click();
  });
  for (const id of sectionIds) {
    const toggle = container!.querySelector<HTMLButtonElement>(
      `[data-testid="admin-section-toggle-${id}"]`
    );
    if (toggle && toggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        toggle.click();
      });
    }
  }
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: cloneAdmin(baseAdminSnapshot),
    adminPanelOpen: true,
    language: 'vi',
  });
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

describe('TASK ADMIN-DESC-8 — Display, Formation, and System hints & live examples', () => {
  it('1) vi/en key parity and <=110 chars for all new Display, Formation, and System hint keys', () => {
    const prefixes = [
      'admin.hint.frame-fx.',
      'admin.hint.card-popup.',
      'admin.hint.card-frames.',
      'admin.hint.log-rounds.',
      'admin.hint.formation-capacities.',
      'admin.hint.formation-modifiers.',
      'admin.hint.supply-give-test.',
      'admin.hint.system-save.',
      'admin.hint.contentSource.',
    ];
    const matchesHint = (k: string) => prefixes.some((p) => k.startsWith(p));
    const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
    const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

    expect(viHints.length).toBeGreaterThanOrEqual(28);
    expect(enHints.sort()).toEqual(viHints.slice().sort());

    const extraLiveKeys = [
      'admin.cardPopup.staggerMsEx',
      'admin.cardPopup.flightMsEx',
      'admin.cardPopup.maxConcurrentEx',
      'admin.cardPopup.zoneWidthEx',
      'admin.cardPopup.zoneHeightEx',
      'admin.cardPopup.radarStartScaleEx',
      'admin.cardPopup.radarSmallScaleEx',
      'admin.cardPopup.radarLargeScaleEx',
      'admin.cardPopup.radarBigMaxUnitsEx',
      'admin.statusDefaults.rowsEx',
      'admin.noticeBanner.durationEx',
      'admin.formation.modDefEx',
      'admin.formation.modDmgEx',
      'admin.formation.modRangedEx',
      'admin.liveBattle.skipRoundEx',
    ];

    for (const k of [...viHints, ...extraLiveKeys]) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(viVal?.trim().length, `missing vi: ${k}`).toBeGreaterThan(0);
      expect(enVal?.trim().length, `missing en: ${k}`).toBeGreaterThan(0);
      if (k.startsWith('admin.hint.')) {
        expect(viVal.length, `vi too long: ${k}`).toBeLessThanOrEqual(110);
      }
    }
  });

  it('2) renders at least one hint testid per group (Display, Formation, System)', () => {
    openTabAndSections('display', [
      'frame-fx',
      'card-popup',
      'card-frames',
      'log-rounds',
    ]);
    expect(
      container!.querySelector('[data-testid="admin-hint-frame-fx-maxTotal"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-card-popup-staggerMs"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-card-frames-desktop"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-log-rounds-recent"]')
    ).not.toBeNull();

    openTabAndSections('formation', [
      'formation-capacities',
      'formation-modifiers',
    ]);
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-formation-capacities-rowMax"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-formation-modifiers-def"]'
      )
    ).not.toBeNull();

    openTabAndSections('system', [
      'supply-give-test',
      'system-save',
      'contentSource',
    ]);
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-supply-give-test-item"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-system-save-importJson"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-contentSource-mode"]')
    ).not.toBeNull();
  });

  it('3) live example updates to reflect real current value of edited inputs', () => {
    openTabAndSections('display', ['card-popup', 'notice-banner']);

    const staggerInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-card-popup-stagger"]'
    )!;
    const noticeInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-notice-duration-input"]'
    )!;
    expect(staggerInput).not.toBeNull();
    expect(noticeInput).not.toBeNull();

    act(() => {
      setReactInputValue(staggerInput, '125');
      setReactInputValue(noticeInput, '15');
    });

    expect(
      container!.querySelector('[data-testid="admin-card-popup-stagger-ex"]')
        ?.textContent
    ).toContain('125');
    expect(
      container!.querySelector('[data-testid="admin-notice-duration-ex"]')
        ?.textContent
    ).toContain('15');
  });
});
