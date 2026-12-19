// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPolicyEffectItems } from '../../engine/baseEffects';
import { createFreshCampaignState } from '../../engine/migration';
import { getNationBuffView } from '../../engine/nationBuffs';
import { useGameStore } from '../../store/useGameStore';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  window.dispatchEvent(new Event('resize'));
}

function setupCampaignWithNationBuffs() {
  const base = createFreshCampaignState('PilotNB', 'striker');
  base.pilot.nationBuffs = {
    ally: {
      guard: { rank: 2, battleThisMonth: true },
      support: { rank: 1 },
      momentum: { rank: 1, idle: 0 },
    },
    enemy: {
      guard: { rank: 1, battleThisMonth: false },
      support: { rank: 0 },
      momentum: { rank: 2, idle: 0 },
    },
  };
  base.pilot.nationPolicies = {
    slots: {
      posture: ['tong_tien_cong', null],
      domestic: ['tong_dong_vien', null],
      manualPosture: [false, false],
      manualDomestic: [false, false],
    },
  };
  if (base.pilot.enemyFaction) {
    base.pilot.enemyFaction = {
      ...base.pilot.enemyFaction,
      policies: {
        posture: ['phong_thu_chieu_sau', null],
        domestic: ['uu_tien_kinh_te', null],
      },
    };
  }
  return base;
}

beforeEach(() => {
  window.localStorage.clear();
  setViewportWidth(1280);
  useGameStore.setState({
    ...setupCampaignWithNationBuffs(),
    language: 'vi',
    screen: 'HANGAR',
    adminUnlocked: false,
    adminPanelOpen: false,
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  vi.restoreAllMocks();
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

describe('TASK NATION-BUFF-UI-1 — Readable Nation Buffs & Policies', () => {
  it('(a) buildPolicyEffectItems formats incomePct, raidChancePct, and rankMult_* with exact polarity and x1,5 / x0,5 values', () => {
    const items = buildPolicyEffectItems(
      [
        { key: 'incomePct', value: 12 },
        { key: 'raidChancePct', value: -10 },
        { key: 'rankMult_si_khi', value: 150 },
        { key: 'rankMult_canh_giac', value: 50 },
      ],
      'vi'
    );

    expect(items).toHaveLength(4);
    expect(items[0]).toMatchObject({
      key: 'incomePct',
      valueText: '+12%',
      polarity: 'good',
      direction: 'up',
    });
    expect(items[1]).toMatchObject({
      key: 'raidChancePct',
      valueText: '-10%',
      polarity: 'good',
      direction: 'down',
    });
    expect(items[2]).toMatchObject({
      key: 'rankMult_si_khi',
      valueText: 'x1,5',
      polarity: 'good',
      direction: 'up',
    });
    expect(items[3]).toMatchObject({
      key: 'rankMult_canh_giac',
      valueText: 'x0,5',
      polarity: 'bad',
      direction: 'down',
    });
  });

  it('(b) commitShiftAll_* and commitBudgetDelta show "điểm" (never "%") and suppress redundant downsideVi', () => {
    const items = buildPolicyEffectItems(
      [
        { key: 'commitShiftAll_assault', value: 30 },
        { key: 'commitShiftAll_defend', value: -20 },
        { key: 'commitBudgetDelta', value: -30 },
      ],
      'vi'
    );

    expect(items[0].valueText).toBe('+30 điểm');
    expect(items[0].valueText).not.toContain('%');
    expect(items[1].valueText).toBe('-20 điểm');
    expect(items[2].valueText).toBe('-30 điểm');

    const { pilot, adminConfig } = useGameStore.getState();
    const view = getNationBuffView(pilot, adminConfig, 'vi');
    const allOut = view.allyRows.find((r) => r.id === 'policy:tong_tien_cong:allied');
    expect(allOut).toBeDefined();
    expect(allOut!.extraNote).toBeUndefined();
    expect(allOut!.effects?.some((e) => e.valueText === '+30 điểm')).toBe(true);
    expect(allOut!.effects?.some((e) => e.valueText === 'x1,5')).toBe(true);
    expect(allOut!.effectText).toContain('incomePct'); // preserved for legacy compat
  });

  it('(c) rendered sheet/popover contains no raw effect keys and no words "lợi" or "hại"', () => {
    setViewportWidth(360);
    act(() => {
      root!.render(createElement(TopHud));
    });

    const chip = container!.querySelector(
      '[data-testid="tophud-nation-buffs-chip"]'
    ) as HTMLButtonElement;
    expect(chip).not.toBeNull();

    act(() => {
      chip.click();
    });

    const sheet = document.body.querySelector(
      '[data-testid="tophud-nation-buffs-popover"]'
    ) as HTMLElement;
    expect(sheet).not.toBeNull();

    // Expand enemy section as well so all rows are checked
    const enemyToggle = sheet.querySelector(
      '[data-testid="nation-buffs-section-toggle-enemy"]'
    ) as HTMLButtonElement;
    act(() => {
      enemyToggle.click();
    });

    const text = sheet.textContent ?? '';
    expect(text).not.toMatch(/incomePct|rankMult_|commitShiftAll_|raidChancePct|garrisonUpkeepPct|atkPctAssault/);
    expect(text.toLowerCase()).not.toMatch(/(?:^|\s|[^\p{L}])(lợi|hại)(?=$|\s|[^\p{L}])/u);
    expect(text).toContain('+30 điểm');
    expect(text).toContain('x1,5');
    expect(text).toContain('▲');
    expect(text).toContain('▼');
  });

  it('(d) nation sections default our nation open and enemy nation collapsed, and toggle on click', () => {
    act(() => {
      root!.render(createElement(TopHud));
    });

    const chip = container!.querySelector(
      '[data-testid="tophud-nation-buffs-chip"]'
    ) as HTMLButtonElement;
    act(() => {
      chip.click();
    });

    const popover = document.body.querySelector(
      '[data-testid="tophud-nation-buffs-popover"]'
    ) as HTMLElement;
    expect(popover).not.toBeNull();

    const allyToggle = popover.querySelector(
      '[data-testid="nation-buffs-section-toggle-ally"]'
    ) as HTMLButtonElement;
    const enemyToggle = popover.querySelector(
      '[data-testid="nation-buffs-section-toggle-enemy"]'
    ) as HTMLButtonElement;

    expect(allyToggle.getAttribute('aria-expanded')).toBe('true');
    expect(enemyToggle.getAttribute('aria-expanded')).toBe('false');
    expect(
      popover.querySelector('[data-testid="nation-buffs-section-body-ally"]')
    ).not.toBeNull();
    expect(
      popover.querySelector('[data-testid="nation-buffs-section-body-enemy"]')
    ).toBeNull();

    // Expand enemy, collapse ally
    act(() => {
      enemyToggle.click();
      allyToggle.click();
    });

    expect(allyToggle.getAttribute('aria-expanded')).toBe('false');
    expect(enemyToggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      popover.querySelector('[data-testid="nation-buffs-section-body-ally"]')
    ).toBeNull();
    expect(
      popover.querySelector('[data-testid="nation-buffs-section-body-enemy"]')
    ).not.toBeNull();
  });
});
