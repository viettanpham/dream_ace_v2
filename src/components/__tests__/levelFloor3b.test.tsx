// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE_CONFIG } from '../../data/balance';
import {
  DEFAULT_ROOKIE_BOOST_CONFIG,
  ROOKIE_BOOST_CARD_ID,
} from '../../engine/rookieBoost';
import {
  cloneWorldLevelConfig,
  DEFAULT_WORLD_LEVEL_CONFIG,
} from '../../engine/worldLevel';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, MechClassId, PilotAccount } from '../../types/game';
import { ShopScreen } from '../ShopScreen';
import { CardVoucherPanel } from '../warehouse/CardVoucherPanel';
import { RookieBoostUnlockWatcher } from '../warehouse/RookieBoostDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function setupWorldScenario(opts: {
  worldValue?: number;
  gears?: Partial<Record<MechClassId, { owned: boolean; level: number }>>;
  cards?: number;
  credits?: number;
  warPoints?: number;
  pendingUnlockGearId?: MechClassId;
  premiumStock?: { appearedDay: number; expiresDay: number; refreshesLeft: number };
}) {
  const state = useGameStore.getState();
  const basePilot = state.pilot;
  const worldDay = 6 * 30 * 12;
  const adminConfig: AdminConfig = {
    ...state.adminConfig,
    worldTime: {
      ...state.adminConfig.worldTime!,
      daysPerMonth: 30,
    },
    worldLevel: {
      ...cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG),
      enabled: true,
      startAfterYears: 5,
      timeBase: opts.worldValue ?? 72,
      perYear: 0,
      weights: { timePct: 100, playerPct: 0, territoryPct: 0 },
      territory: {
        ...DEFAULT_WORLD_LEVEL_CONFIG.territory,
        enabled: false,
      },
    },
    rookieBoost: {
      ...DEFAULT_ROOKIE_BOOST_CONFIG,
      shop: { ...DEFAULT_ROOKIE_BOOST_CONFIG.shop },
    },
  };

  const nextGears = { ...basePilot.gears };
  for (const id of Object.keys(nextGears) as MechClassId[]) {
    nextGears[id] = {
      ...nextGears[id],
      owned: false,
      level: 1,
      exp: 0,
      unspentPoints: 0,
    };
  }
  const gearSpecs = opts.gears ?? {
    striker: { owned: true, level: 90 },
    interceptor: { owned: true, level: 20 },
    siege: { owned: true, level: 60 },
  };
  for (const [id, spec] of Object.entries(gearSpecs) as Array<
    [MechClassId, { owned: boolean; level: number }]
  >) {
    nextGears[id] = {
      ...nextGears[id],
      owned: spec.owned,
      level: spec.level,
      exp: 0,
      unspentPoints: 0,
    };
  }

  const rookieBoostState: PilotAccount['rookieBoostState'] = {};
  if (opts.pendingUnlockGearId) {
    rookieBoostState.pendingUnlockPrompt = { gearId: opts.pendingUnlockGearId };
  }
  if (opts.premiumStock) {
    rookieBoostState.premiumStock = opts.premiumStock;
  }

  const { rookieBoostState: _old, ...pilotBase } = basePilot;
  const pilot: PilotAccount = {
    ...pilotBase,
    credits: opts.credits ?? 200_000_000,
    warPoints: opts.warPoints ?? 200_000,
    gears: nextGears,
    cards: opts.cards ? { [ROOKIE_BOOST_CARD_ID]: opts.cards } : {},
    worldClock: {
      ...basePilot.worldClock,
      worldDay,
    },
    ...(Object.keys(rookieBoostState).length > 0 ? { rookieBoostState } : {}),
  };

  useGameStore.setState({
    screen: 'HANGAR',
    activeTab: 'warehouse',
    shopSubTab: 'warpoints',
    battle: null,
    pilot,
    adminConfig,
  });
}

describe('TASK LEVEL-FLOOR-3b — Rookie Boost Card UI & WP Shop Premium Zone', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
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

  it('1) card row + GEAR picker shows Lv previews and greyed at_target line', () => {
    setupWorldScenario({ worldValue: 72, cards: 2 });

    act(() => {
      root!.render(createElement(CardVoucherPanel));
    });

    const row = container!.querySelector(
      `[data-testid="warehouse-card-row-${ROOKIE_BOOST_CARD_ID}"]`
    );
    expect(row).not.toBeNull();
    expect(row?.textContent).toContain('Thẻ nâng cấp tân binh (huyền thoại)');
    expect(row?.textContent).toContain('×2');
    expect(row?.textContent).toContain(
      'Thẻ module chức năng hỗ trợ nâng cấp GEAR lên một cấp nhất định.'
    );

    const useBtn = container!.querySelector(
      `[data-testid="warehouse-card-use-${ROOKIE_BOOST_CARD_ID}"]`
    ) as HTMLButtonElement | null;
    expect(useBtn).not.toBeNull();

    act(() => {
      useBtn!.click();
    });

    const picker = document.body.querySelector(
      '[data-testid="rookie-boost-gear-picker"]'
    );
    expect(picker).not.toBeNull();

    const lowPick = document.body.querySelector(
      '[data-testid="rookie-boost-pick-interceptor"]'
    ) as HTMLButtonElement | null;
    expect(lowPick?.disabled).toBe(false);
    expect(lowPick?.textContent).toContain('Lv 20 → Lv 54');

    const highPick = document.body.querySelector(
      '[data-testid="rookie-boost-pick-siege"]'
    ) as HTMLButtonElement | null;
    expect(highPick?.disabled).toBe(true);
    expect(highPick?.textContent).toContain('Đã đạt mức nâng');
  });

  it('2) confirm dialog calls useRookieBoostCard and shows unspent stat-point line + allocate button', () => {
    setupWorldScenario({ worldValue: 72, cards: 2 });

    act(() => {
      root!.render(createElement(CardVoucherPanel));
    });

    act(() => {
      (
        container!.querySelector(
          `[data-testid="warehouse-card-use-${ROOKIE_BOOST_CARD_ID}"]`
        ) as HTMLButtonElement
      ).click();
    });
    act(() => {
      (
        document.body.querySelector(
          '[data-testid="rookie-boost-pick-interceptor"]'
        ) as HTMLButtonElement
      ).click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="rookie-boost-confirm-dialog"]'
    );
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Lv 20 → Lv 54');
    expect(
      document.body.querySelector('[data-testid="rookie-boost-later-btn"]')
    ).toBeNull();

    act(() => {
      (
        document.body.querySelector(
          '[data-testid="rookie-boost-confirm-btn"]'
        ) as HTMLButtonElement
      ).click();
    });

    const expectedPoints = (54 - 20) * BALANCE_CONFIG.statPointsPerLevel;
    const statLine = document.body.querySelector(
      '[data-testid="rookie-boost-stat-points-line"]'
    );
    expect(statLine?.textContent).toContain(
      `+${expectedPoints} điểm chỉ số chưa phân bổ`
    );
    expect(useGameStore.getState().pilot.gears.interceptor.level).toBe(54);
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);

    const allocBtn = document.body.querySelector(
      '[data-testid="rookie-boost-allocate-btn"]'
    ) as HTMLButtonElement | null;
    expect(allocBtn).not.toBeNull();
    act(() => {
      allocBtn!.click();
    });
    expect(useGameStore.getState().activeTab).toBe('gear');
    expect(useGameStore.getState().pilot.activeGearId).toBe('interceptor');
  });

  it('3) pendingUnlockPrompt shows [Để sau] and every button (Để sau, HỦY, XÁC NHẬN) clears it', () => {
    // (a) [Để sau] clears prompt & keeps card
    setupWorldScenario({
      worldValue: 72,
      cards: 1,
      pendingUnlockGearId: 'interceptor',
    });
    act(() => {
      root!.render(createElement(RookieBoostUnlockWatcher));
    });

    const laterBtn = document.body.querySelector(
      '[data-testid="rookie-boost-later-btn"]'
    ) as HTMLButtonElement | null;
    expect(laterBtn).not.toBeNull();
    expect(laterBtn?.textContent).toContain('Để sau');

    act(() => {
      laterBtn!.click();
    });
    expect(
      useGameStore.getState().pilot.rookieBoostState?.pendingUnlockPrompt
    ).toBeUndefined();
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);

    // (b) [HỦY] clears prompt & keeps card
    act(() => {
      setupWorldScenario({
        worldValue: 72,
        cards: 1,
        pendingUnlockGearId: 'interceptor',
      });
    });
    const cancelBtn = document.body.querySelector(
      '[data-testid="rookie-boost-cancel-btn"]'
    ) as HTMLButtonElement | null;
    expect(cancelBtn).not.toBeNull();
    act(() => {
      cancelBtn!.click();
    });
    expect(
      useGameStore.getState().pilot.rookieBoostState?.pendingUnlockPrompt
    ).toBeUndefined();
    expect(useGameStore.getState().pilot.cards?.[ROOKIE_BOOST_CARD_ID]).toBe(1);

    // (c) [XÁC NHẬN] clears prompt & upgrades GEAR
    act(() => {
      setupWorldScenario({
        worldValue: 72,
        cards: 1,
        pendingUnlockGearId: 'interceptor',
      });
    });
    const confirmBtn = document.body.querySelector(
      '[data-testid="rookie-boost-confirm-btn"]'
    ) as HTMLButtonElement | null;
    expect(confirmBtn).not.toBeNull();
    act(() => {
      confirmBtn!.click();
    });
    expect(
      useGameStore.getState().pilot.rookieBoostState?.pendingUnlockPrompt
    ).toBeUndefined();
    expect(useGameStore.getState().pilot.gears.interceptor.level).toBe(54);
  });

  it('4) WP shop Premium Zone is hidden when empty, and disables [Mua] with missing CR/WP when present', () => {
    // Hidden when empty
    setupWorldScenario({
      worldValue: 72,
      credits: 50_000_000,
      warPoints: 80_000,
    });
    act(() => {
      root!.render(createElement(ShopScreen));
    });
    expect(
      container!.querySelector('[data-testid="shop-wp-premium-section"]')
    ).toBeNull();

    // Shown with missing WP + missing CR when present
    const worldDay = 6 * 30 * 12;
    act(() => {
      setupWorldScenario({
        worldValue: 72,
        credits: 50_000_000,
        warPoints: 80_000,
        premiumStock: {
          appearedDay: worldDay - 30,
          expiresDay: worldDay + 11 * 30,
          refreshesLeft: 28,
        },
      });
    });

    const section = container!.querySelector(
      '[data-testid="shop-wp-premium-section"]'
    );
    expect(section).not.toBeNull();
    expect(section?.textContent).toContain('Khu Cao cấp');
    expect(section?.textContent).toContain('100.000 WP + 100.000.000 CR');
    expect(section?.textContent).toContain('Còn 11 tháng · còn 28 lần làm mới');

    const buyBtn = container!.querySelector(
      '[data-testid="shop-wp-premium-buy-btn"]'
    ) as HTMLButtonElement | null;
    expect(buyBtn?.disabled).toBe(true);

    const missingLine = container!.querySelector(
      '[data-testid="shop-wp-premium-missing"]'
    );
    expect(missingLine?.textContent).toContain('Thiếu 20.000 WP');
    expect(missingLine?.textContent).toContain('Thiếu 50.000.000 CR');
  });
});
