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

function openBattleSections(sectionIds: readonly string[]) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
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

function assertTranslationKeys(
  hintPrefixes: readonly string[],
  exactKeys: readonly string[],
  expectedHintCount: number
) {
  const matchesHint = (k: string) => hintPrefixes.some((p) => k.startsWith(p));
  const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
  const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

  expect(viHints.length).toBe(expectedHintCount);
  expect(enHints.sort()).toEqual(viHints.slice().sort());

  for (const k of [...viHints, ...exactKeys]) {
    const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
    const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
    expect(typeof viVal).toBe('string');
    expect(typeof enVal).toBe('string');
    expect(viVal.trim().length).toBeGreaterThan(0);
    expect(enVal.trim().length).toBeGreaterThan(0);
    if (k.startsWith('admin.hint.')) {
      expect(viVal.length).toBeLessThanOrEqual(110);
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

describe('TASK ADMIN-DESC-3b — Admin tab Chiến đấu (part 2) hints & live examples', () => {
  it('1) ITEM 1 & 2: supply-economy, battle-rewards, reward-mult keys + AdminFieldHint + dynamic live examples', () => {
    assertTranslationKeys(
      ['admin.hint.supply-economy.'],
      [
        'admin.supplyEconomy.maxUsesEx',
        'admin.supplyEconomy.spPriceMultEx',
        'admin.supplyEconomy.scanCountEx',
        'admin.supplyEconomy.limitMultEx',
        'admin.battleRewards.defeatExpEx',
        'admin.battleRewards.defeatCreditEx',
        'admin.battleRewards.defeatWpEx',
        'admin.battleRewards.retreatRewardEx',
        'admin.rewardMultEx',
      ],
      5
    );

    openBattleSections(['supply-economy', 'battle-rewards', 'reward-mult']);

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-supply-economy-"]'
      ).length
    ).toBe(5);
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-supply-economy-section"] [data-testid$="-example"]'
      ).length
    ).toBe(12); // 2 existing + 1 buff + 3 scalar + 6 limitMult

    const spMultInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-supply-sp-price-mult"]'
    )!;
    act(() => {
      setReactInputValue(spMultInput, '3');
    });
    expect(
      container!.querySelector(
        '[data-testid="admin-supply-sp-price-mult-example"]'
      )?.textContent
    ).toBe('Vật tư SP giá gốc 100 CR → bán 300 CR');

    const defeatCreditInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-battle-rewards-defeatCreditPct"]'
    )!;
    act(() => {
      setReactInputValue(defeatCreditInput, '40');
    });
    expect(
      container!.querySelector(
        '[data-testid="admin-battle-rewards-defeatCreditPct-ex"]'
      )?.textContent
    ).toBe('Trận thắng được 1.000 CR → thua nhận 400 CR');

    const fiveXBtn = Array.from(
      container!.querySelectorAll<HTMLButtonElement>(
        '[data-testid="admin-section-body-reward-mult"] button'
      )
    ).find((b) => b.textContent?.trim() === '5x')!;
    act(() => {
      fiveXBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="admin-reward-mult-ex"]')
        ?.textContent
    ).toBe('Thắng gốc 1.000 CR → nhận 5.000 CR');
  });

  it('2) ITEM 3: supply-rewards + npc-supply keys, AdminFieldHint, and live examples', () => {
    assertTranslationKeys(
      ['admin.hint.supply-rewards.', 'admin.hint.npc-supply.'],
      [
        'admin.npcSupply.qtyMinEx',
        'admin.npcSupply.qtyMaxEx',
        'admin.npcSupply.maxPerTypeEx',
        'admin.npcSupply.typesMinEx',
        'admin.npcSupply.typesMaxEx',
        'admin.npcSupply.emptyMobPctEx',
        'admin.npcSupply.threshHpEx',
        'admin.npcSupply.threshShieldEx',
        'admin.npcSupply.threshSpEx',
        'admin.npcSupply.drainEx',
        'admin.npcSupply.regenEx',
      ],
      16
    );

    openBattleSections(['supply-rewards', 'npc-supply']);

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-supply-rewards-"]'
      ).length
    ).toBe(5);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-npc-supply-"]')
        .length
    ).toBe(13);
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-npc-supply-section"] [data-testid$="-ex"]'
      ).length
    ).toBe(11);

    const drainInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-npc-supply-drain"]'
    )!;
    act(() => {
      setReactInputValue(drainInput, '35');
    });
    expect(
      container!.querySelector('[data-testid="admin-npc-supply-drain-ex"]')
        ?.textContent
    ).toBe('Kho 100 điểm sau 1 trận còn 65 điểm');
  });

  it('3) ITEM 4: npc-buff-cards + voice-lines keys and AdminFieldHint', () => {
    assertTranslationKeys(
      ['admin.hint.npc-buff-cards.', 'admin.hint.voice-lines.'],
      [],
      13
    );

    openBattleSections(['npc-buff-cards', 'voice-lines']);

    expect(
      container!.querySelectorAll(
        '[data-testid^="admin-hint-npc-buff-cards-"]'
      ).length
    ).toBe(9);
    expect(
      container!.querySelectorAll('[data-testid^="admin-hint-voice-lines-"]')
        .length
    ).toBe(4);
  });
});
