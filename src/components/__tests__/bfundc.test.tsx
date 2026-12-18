// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { getWpExchangeStatus } from '../../engine/battleFund';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { getSectorName, translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BattleSummary,
  PilotAccount,
} from '../../types/game';
import { BattleResultDialog } from '../BattleResultDialog';
import { BaseOverviewTab } from '../base/BaseOverviewTab';
import { CommandFundTab } from '../command/CommandFundTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
const initialExchangeNationWp = useGameStore.getState().exchangeNationWp;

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

function makeAdminWithWpExchange(overrides?: {
  wpExchange?: boolean;
  battleFund?: boolean;
  rateCrPerWp?: number;
  normalCap?: number;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const normBase = overrides?.normalCap ?? 1000;
  return {
    ...base,
    baseLife: {
      ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
      switches: {
        ...sanitizeBaseLifeConfig(base.baseLife ?? DEFAULT_BASE_LIFE_CONFIG)
          .switches,
        life: true,
        economy: true,
      },
    },
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        battleFund: overrides?.battleFund ?? true,
        wpExchange: overrides?.wpExchange ?? true,
      },
      wpExchange: {
        rateCrPerWp: overrides?.rateCrPerWp ?? 20,
        normal: { base: normBase, perLevel: 0, perTier: 0 },
        capital: { base: normBase, perLevel: 0, perTier: 0 },
        totalCapRatio: 1,
        autoCoverDeficit: true,
      },
    },
  };
}

function makeAlliedOnlyBaseStates(
  pilot: PilotAccount,
  onlySectorId: string
): PilotAccount['baseStates'] {
  const out: PilotAccount['baseStates'] = {};
  for (const n of getMapNodes()) {
    out[n.id] = {
      ...pilot.baseStates[n.id],
      faction: n.id === onlySectorId ? 'allied' : 'hostile',
    };
  }
  return out;
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: cloneAdmin(baseAdminSnapshot),
    language: 'vi',
    exchangeNationWp: initialExchangeNationWp,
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
  useGameStore.setState({
    exchangeNationWp: initialExchangeNationWp,
  });
});

describe('TASK BATTLE-FUND-c — Nation WP exchange UI, Base WP lines & BattleResult baseFund', () => {
  it('1) CommandFundTab displays remaining/cap text, WP balance, WP ledger unit, and bar width + color', () => {
    const sectorId = getMapNodes()[0].id;
    const admin = makeAdminWithWpExchange({
      rateCrPerWp: 20,
      normalCap: 1000,
    });
    const basePilot = clonePilot(useGameStore.getState().pilot);
    const pilot: PilotAccount = {
      ...basePilot,
      campaignMonth: 1,
      nationFund: 50_000,
      nationWp: 1240,
      wpExchange: { month: 1, usedWp: 200 }, // 800/1000 remaining = 80% -> green
      baseStates: makeAlliedOnlyBaseStates(basePilot, sectorId),
      nationLedger: [
        { day: 4, kind: 'battle_tax', amount: 300, sectorId },
        { day: 5, kind: 'battle_tax', amount: 15, currency: 'wp', sectorId },
      ],
    };

    act(() => {
      useGameStore.setState({ pilot, adminConfig: admin, language: 'vi' });
      root!.render(createElement(CommandFundTab));
    });

    expect(
      container!.querySelector('[data-testid="command-fund-wp-balance"]')?.textContent
    ).toBe('Quỹ WP quốc gia: 1.240 WP');
    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-status"]')
        ?.textContent
    ).toBe('Có thể đổi: 800 / 1.000 WP');
    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-hint"]')
        ?.textContent
    ).toContain('1 WP = 20 CR');

    // Green > 50%
    const barGreen = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-bar"]'
    ) as HTMLElement;
    expect(barGreen.style.width).toBe('80%');
    expect(barGreen.className).toContain('bg-emerald-500');

    // Ledger shows WP unit on currency: 'wp' row and CR on normal row
    const row0 = container!.querySelector(
      '[data-testid="command-fund-ledger-row-0"]'
    )?.textContent;
    const row1 = container!.querySelector(
      '[data-testid="command-fund-ledger-row-1"]'
    )?.textContent;
    expect(row0).toContain('+15 WP');
    expect(row1).toContain('+300 CR');

    // Amber 20-50% (remaining 400/1000 = 40%)
    act(() => {
      useGameStore.setState({
        pilot: { ...pilot, wpExchange: { month: 1, usedWp: 600 } },
      });
    });
    const barAmber = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-bar"]'
    ) as HTMLElement;
    expect(barAmber.style.width).toBe('40%');
    expect(barAmber.className).toContain('bg-amber-400');

    // Red < 20% (remaining 100/1000 = 10%)
    act(() => {
      useGameStore.setState({
        pilot: { ...pilot, wpExchange: { month: 1, usedWp: 900 } },
      });
    });
    const barRed = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-bar"]'
    ) as HTMLElement;
    expect(barRed.style.width).toBe('10%');
    expect(barRed.className).toContain('bg-rose-500');

    // Cap 0 -> empty grey bar
    act(() => {
      useGameStore.setState({
        adminConfig: makeAdminWithWpExchange({ normalCap: 0 }),
      });
    });
    const barGrey = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-bar"]'
    ) as HTMLElement;
    expect(barGrey.style.width).toBe('0%');
    expect(barGrey.className).toContain('bg-slate-600');

    // Switches OFF -> WP balance and exchange block hidden
    act(() => {
      useGameStore.setState({
        adminConfig: makeAdminWithWpExchange({
          battleFund: false,
          wpExchange: false,
        }),
      });
    });
    expect(
      container!.querySelector('[data-testid="command-fund-wp-balance"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-section"]')
    ).toBeNull();
  });

  it('2) at remaining 0 shows the monthly limit text and a grey disabled [Đổi] button', () => {
    const sectorId = getMapNodes()[0].id;
    const admin = makeAdminWithWpExchange({ normalCap: 500 });
    const basePilot = clonePilot(useGameStore.getState().pilot);
    const spy = vi.fn(() => ({ ok: false as const, reason: 'cap_reached' as const }));
    const pilot: PilotAccount = {
      ...basePilot,
      campaignMonth: 1,
      nationWp: 400,
      wpExchange: { month: 1, usedWp: 500 },
      baseStates: makeAlliedOnlyBaseStates(basePilot, sectorId),
    };

    expect(getWpExchangeStatus(pilot, admin).remaining).toBe(0);

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: admin,
        language: 'vi',
        exchangeNationWp: spy,
      });
      root!.render(createElement(CommandFundTab));
    });

    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-exhausted"]')
        ?.textContent
    ).toBe('Hết hạn mức — tháng sau quay lại');

    const btn = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-btn"]'
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.className).toContain('cursor-not-allowed');

    act(() => {
      btn.click();
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it('3) typing amount updates live preview, pressing [Đổi] calls exchangeNationWp(amount), and shows reasons on failure', () => {
    const sectorId = getMapNodes()[0].id;
    const admin = makeAdminWithWpExchange({ rateCrPerWp: 20, normalCap: 2200 });
    const basePilot = clonePilot(useGameStore.getState().pilot);
    const pilot: PilotAccount = {
      ...basePilot,
      campaignMonth: 1,
      nationWp: 1200,
      baseStates: makeAlliedOnlyBaseStates(basePilot, sectorId),
    };

    const spy = vi.fn(() => ({
      ok: true as const,
      wpSpent: 500,
      crGained: 10000,
      remaining: 1700,
    }));

    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: admin,
        language: 'vi',
        exchangeNationWp: spy,
      });
      root!.render(createElement(CommandFundTab));
    });

    const input = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-input"]'
    ) as HTMLInputElement;
    act(() => {
      setReactInputValue(input, '500');
    });

    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-preview"]')
        ?.textContent
    ).toBe('500 WP → 10.000 CR');

    const btn = container!.querySelector(
      '[data-testid="command-fund-wp-exchange-btn"]'
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);

    act(() => {
      btn.click();
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(500);

    // No nation WP failure -> shows "Quỹ WP trống"
    const spyNoWp = vi.fn(() => ({
      ok: false as const,
      reason: 'no_wp' as const,
      remaining: 2200,
    }));
    act(() => {
      useGameStore.setState({ exchangeNationWp: spyNoWp });
    });
    act(() => {
      setReactInputValue(input, '100');
    });
    act(() => {
      btn.click();
    });
    expect(
      container!.querySelector('[data-testid="command-fund-wp-exchange-reason"]')
        ?.textContent
    ).toBe('Quỹ WP trống');
  });

  it('4) BaseOverviewTab fund WP + current-month battleMonth & BattleResultDialog baseFund line (with/without capped, null sectorId, absent)', () => {
    const sector = getMapNodes()[0];
    const admin = makeAdminWithWpExchange();
    const basePilot = clonePilot(useGameStore.getState().pilot);
    const baseLife = {
      tier: 2,
      pop: 2000,
      supply: 80,
      score: 20,
      traits: [],
      fund: 12400,
      fundWp: 320,
      battleMonth: { month: 2, cr: 3300, wp: 86, n: 3 },
      garrison: { ready: 2, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
      lastUpdateDay: 5,
    };
    const pilotMonth2: PilotAccount = {
      ...basePilot,
      campaignMonth: 2,
      baseStates: {
        ...basePilot.baseStates,
        [sector.id]: {
          ...basePilot.baseStates[sector.id],
          faction: 'allied',
          life: baseLife,
        },
      },
    };

    act(() => {
      useGameStore.setState({ language: 'vi', pilot: pilotMonth2, adminConfig: admin });
      root!.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: pilotMonth2.baseStates[sector.id],
          life: baseLife,
          pilot: pilotMonth2,
          adminConfig: admin,
        })
      );
    });

    expect(
      container!.querySelector('[data-testid="base-overview-fund"]')?.textContent
    ).toBe('Quỹ: 12.400 CR · 320 WP');
    expect(
      container!.querySelector('[data-testid="base-overview-battle-month"]')
        ?.textContent
    ).toBe('Chiến công tháng này: +3.300 CR · +86 WP (3 trận)');

    // Old month battleMonth + undefined fundWp -> hides battleMonth and keeps base fund format
    const pilotMonth3: PilotAccount = { ...pilotMonth2, campaignMonth: 3 };
    const lifeNoWp = { ...baseLife, fundWp: undefined };
    act(() => {
      root!.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: pilotMonth3.baseStates[sector.id],
          life: lifeNoWp,
          pilot: pilotMonth3,
          adminConfig: admin,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="base-overview-fund"]')?.textContent
    ).toBe('Quỹ căn cứ 12.400 CR');
    expect(
      container!.querySelector('[data-testid="base-overview-battle-month"]')
    ).toBeNull();

    // BattleResultDialog: uncapped base, capped base, null sectorId, absent
    const t = (key: TranslationKey, params?: Record<string, string | number>) =>
      translate('vi', key, params);
    const sectorDisplayName = getSectorName('vi', sector.id);
    const baseSummary: BattleSummary = {
      outcome: 'victory',
      retreated: false,
      deployedGearId: 'striker',
      sectorId: sector.id,
      rounds: 4,
      expGained: 100,
      creditsGained: 500,
      warPointsGained: 20,
      baseCaptureBonusWp: 0,
      leveledUp: false,
      previousLevel: 5,
      newLevel: 5,
      statPointsGained: 0,
      battlesToNextLevel: 2,
      unlockedSectorId: null,
      enemiesDestroyed: 4,
      totalEnemies: 4,
      alliesSurviving: 4,
      droppedItems: [],
      baseFund: {
        sectorId: sector.id,
        cr: 773,
        wp: 20,
        taxCr: 331,
        taxWp: 9,
        capped: false,
      },
    };
    const noop = () => {};

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: baseSummary,
          squadSize: 4,
          lang: 'vi',
          t,
          onOpenReport: noop,
          onOpenLog: noop,
          onReturnHangar: noop,
          onNextSortie: noop,
        })
      );
    });
    const bfUncapped = container!.querySelector(
      '[data-testid="battle-result-base-fund"]'
    )?.textContent;
    expect(bfUncapped).toBe(
      `Căn cứ ${sectorDisplayName} nhận +773 CR · +20 WP · thuế quốc gia +331 CR · +9 WP`
    );

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: {
            ...baseSummary,
            baseFund: { ...baseSummary.baseFund!, capped: true },
          },
          squadSize: 4,
          lang: 'vi',
          t,
          onOpenReport: noop,
          onOpenLog: noop,
          onReturnHangar: noop,
          onNextSortie: noop,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="battle-result-base-fund"]')
        ?.textContent
    ).toBe(
      `Căn cứ ${sectorDisplayName} nhận +773 CR · +20 WP · thuế quốc gia +331 CR · +9 WP · đã chạm trần tháng`
    );

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: {
            ...baseSummary,
            baseFund: {
              sectorId: null,
              cr: 0,
              wp: 0,
              taxCr: 500,
              taxWp: 15,
              capped: false,
            },
          },
          squadSize: 4,
          lang: 'vi',
          t,
          onOpenReport: noop,
          onOpenLog: noop,
          onReturnHangar: noop,
          onNextSortie: noop,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="battle-result-base-fund"]')
        ?.textContent
    ).toBe('Quốc gia nhận +500 CR · +15 WP');

    act(() => {
      root!.render(
        createElement(BattleResultDialog, {
          summary: { ...baseSummary, baseFund: undefined },
          squadSize: 4,
          lang: 'vi',
          t,
          onOpenReport: noop,
          onOpenLog: noop,
          onReturnHangar: noop,
          onNextSortie: noop,
        })
      );
    });
    expect(
      container!.querySelector('[data-testid="battle-result-base-fund"]')
    ).toBeNull();
  });
});
