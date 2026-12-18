// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { isVisible } from '../../engine/frontline';
import { DEFAULT_INTEL_MERCHANT_CONFIG, DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { DEFAULT_WORLD_TIME_CONFIG } from '../../engine/worldClock';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandIntelTab } from '../command/CommandIntelTab';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
const initialBuyIntelItem = useGameStore.getState().buyIntelItem;
const initialSummonIntelMerchant = useGameStore.getState().summonIntelMerchant;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeMerchantAdmin(overrides?: {
  enabled?: boolean;
  summonEnabled?: boolean;
  cooldownMonths?: number;
  enemyLeaders?: boolean;
}): AdminConfig {
  const base = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  return {
    ...base,
    worldTime: {
      ...DEFAULT_WORLD_TIME_CONFIG,
      ...(base.worldTime ?? {}),
      daysPerMonth: 30,
      monthSeconds: 5400,
    },
    nation: {
      ...DEFAULT_NATION_CONFIG,
      switches: {
        ...DEFAULT_NATION_CONFIG.switches,
        intelMerchant: overrides?.enabled ?? true,
        enemyLeaders: overrides?.enemyLeaders ?? false,
        enemyManagers: false,
      },
      intelMerchant: {
        ...DEFAULT_INTEL_MERCHANT_CONFIG,
        summon: {
          ...DEFAULT_INTEL_MERCHANT_CONFIG.summon,
          enabled: overrides?.summonEnabled ?? true,
          cooldownMonths: overrides?.cooldownMonths ?? 9,
        },
      },
    },
  };
}

function renderEl(el: ReturnType<typeof createElement>) {
  if (!container) {
    container = document.createElement('div');
    document.body.appendChild(container);
  }
  if (!root) {
    root = createRoot(container);
  }
  act(() => {
    root!.render(el);
  });
}

function findHostileHiddenAndVisible(pilot: PilotAccount) {
  const nodes = getMapNodes();
  const hidden = nodes.find(
    (n) => pilot.baseStates?.[n.id]?.faction === 'hostile' && !isVisible(pilot, n.id)
  );
  let visibleTarget = nodes.find(
    (n) =>
      n.id !== hidden?.id &&
      pilot.baseStates?.[n.id]?.faction === 'hostile' &&
      isVisible(pilot, n.id)
  );
  if (!visibleTarget) {
    visibleTarget = nodes.find(
      (n) =>
        n.id !== hidden?.id &&
        pilot.baseStates?.[n.id]?.faction === 'hostile'
    );
    if (visibleTarget) {
      pilot.unlockedSectorIds = [
        ...(pilot.unlockedSectorIds ?? []),
        visibleTarget.id,
      ];
    }
  }
  if (!hidden || !visibleTarget) {
    throw new Error('Expected at least 2 hostile nodes in test fixture');
  }
  return { hiddenId: hidden.id, visibleId: visibleTarget.id };
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  const cleanPilot = clonePilot(basePilotSnapshot);
  cleanPilot.unlockedSectorIds = [];
  cleanPilot.worldClock = {
    worldDay: 10,
    lastTickAt: null,
    paused: false,
    speedMode: 'normal',
    secondsPerDay: 180,
  };
  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'command',
    openBaseScreenId: null,
    selectedSectorId: undefined,
    pilot: cleanPilot,
    adminConfig: makeMerchantAdmin(),
    buyIntelItem: initialBuyIntelItem,
    summonIntelMerchant: initialSummonIntelMerchant,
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
    buyIntelItem: initialBuyIntelItem,
    summonIntelMerchant: initialSummonIntelMerchant,
  });
});

describe('FOE-3b Intel Merchant UI', () => {
  it('1. renders merchant card rows, defaults to nation payer chip, and hides invisible sector names', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const { hiddenId, visibleId } = findHostileHiddenAndVisible(pilot);
    const hiddenName = getSectorName('vi', hiddenId);
    const visibleName = getSectorName('vi', visibleId);

    pilot.nationFund = 200000;
    pilot.nationWp = 2500;
    pilot.credits = 50000;
    pilot.warPoints = 400;
    pilot.intelMerchant = {
      lastRollDay: 10,
      arrivedDay: 10,
      leaveDay: 22,
      items: [
        {
          id: 'it-l2',
          kind: 'l2',
          sectorId: hiddenId,
          hops: 2,
          priceCr: 100000,
          priceWp: 1000,
        },
        {
          id: 'it-l3',
          kind: 'l3',
          sectorId: visibleId,
          hops: 1,
          priceCr: 200000,
          priceWp: 2000,
        },
        {
          id: 'it-leader',
          kind: 'leader',
          priceCr: 500000,
          priceWp: 3000,
        },
      ],
    };

    useGameStore.setState({ pilot });
    renderEl(createElement(CommandIntelTab));

    const header = container!.querySelector(
      '[data-testid="intel-merchant-header"]'
    );
    expect(header?.textContent).toContain('Thương nhân tình báo · còn 12 ngày');

    const nationChip = container!.querySelector(
      '[data-testid="intel-merchant-payer-nation"]'
    ) as HTMLButtonElement | null;
    const cmdChip = container!.querySelector(
      '[data-testid="intel-merchant-payer-commander"]'
    ) as HTMLButtonElement | null;
    expect(nationChip?.getAttribute('aria-pressed')).toBe('true');
    expect(cmdChip?.getAttribute('aria-pressed')).toBe('false');
    expect(nationChip?.textContent).toContain('Quỹ quốc gia');
    expect(cmdChip?.textContent).toContain('Ví chỉ huy');

    const rowHidden = container!.querySelector(
      '[data-testid="intel-merchant-item-it-l2"]'
    );
    expect(rowHidden?.textContent).toContain('Tin cấp 2 · căn cứ địch cách 2 tuyến');
    expect(rowHidden?.textContent).not.toContain(hiddenName);

    const rowVisible = container!.querySelector(
      '[data-testid="intel-merchant-item-it-l3"]'
    );
    expect(rowVisible?.textContent).toContain(`Tin cấp 3 · ${visibleName}`);

    const rowLeader = container!.querySelector(
      '[data-testid="intel-merchant-item-it-leader"]'
    );
    expect(rowLeader?.textContent).toContain('Tin Chấp chính (lãnh đạo địch)');
  });

  it('2. disables [Mua] with exact CR/WP shortage and calls buyIntelItem with item id and chosen payer', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const { hiddenId } = findHostileHiddenAndVisible(pilot);
    const hiddenName = getSectorName('vi', hiddenId);

    pilot.nationFund = 50000;
    pilot.nationWp = 700;
    pilot.credits = 500000;
    pilot.warPoints = 5000;
    pilot.intelMerchant = {
      lastRollDay: 10,
      arrivedDay: 10,
      leaveDay: 22,
      items: [
        {
          id: 'it-l2',
          kind: 'l2',
          sectorId: hiddenId,
          hops: 2,
          priceCr: 100000,
          priceWp: 1000,
        },
        {
          id: 'it-sold',
          kind: 'leader',
          priceCr: 500000,
          priceWp: 3000,
          sold: true,
        },
      ],
    };

    const buySpy = vi.fn((itemId: string, payer: 'nation' | 'commander') => {
      const res = initialBuyIntelItem(itemId, payer);
      return res;
    });

    useGameStore.setState({ pilot, buyIntelItem: buySpy });
    renderEl(createElement(CommandIntelTab));

    const buyBtn = container!.querySelector(
      '[data-testid="intel-merchant-buy-it-l2"]'
    ) as HTMLButtonElement | null;
    const shortage = container!.querySelector(
      '[data-testid="intel-merchant-shortage-it-l2"]'
    );
    expect(buyBtn?.disabled).toBe(true);
    expect(shortage?.textContent).toContain('Thiếu 50.000 CR');
    expect(shortage?.textContent).toContain('Thiếu 300 WP');

    expect(
      container!.querySelector('[data-testid="intel-merchant-buy-it-sold"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="intel-merchant-sold-it-sold"]')
        ?.textContent
    ).toContain('Đã bán');

    const cmdChip = container!.querySelector(
      '[data-testid="intel-merchant-payer-commander"]'
    ) as HTMLButtonElement;
    act(() => {
      cmdChip.click();
    });

    const buyBtnAfter = container!.querySelector(
      '[data-testid="intel-merchant-buy-it-l2"]'
    ) as HTMLButtonElement;
    expect(buyBtnAfter.disabled).toBe(false);

    act(() => {
      buyBtnAfter.click();
    });

    expect(buySpy).toHaveBeenCalledTimes(1);
    expect(buySpy).toHaveBeenCalledWith('it-l2', 'commander');

    const feedback = container!.querySelector(
      '[data-testid="intel-merchant-feedback"]'
    );
    expect(feedback?.textContent).toContain(`Đã lộ ${hiddenName} (cấp 2, 10 ngày)`);
    expect(
      feedback?.querySelector(`[data-testid="base-link-chip-${hiddenId}"]`)
    ).not.toBeNull();
  });

  it('3. handles summon button states: ready, cooldown text, and hidden when present or disabled', () => {
    const summonSpy = vi.fn(() => ({ ok: true }));

    // Ready state (absent with pauseUntilDay: 18 at worldDay 10)
    const readyPilot = clonePilot(useGameStore.getState().pilot);
    readyPilot.intelMerchant = {
      lastRollDay: 10,
      pauseUntilDay: 18,
      items: [],
    };
    useGameStore.setState({ pilot: readyPilot, summonIntelMerchant: summonSpy });
    renderEl(createElement(CommandIntelTab));

    expect(
      container!.querySelector('[data-testid="intel-merchant-absent-wait"]')
        ?.textContent
    ).toContain('Có thể xuất hiện sau ~8 ngày');
    const readyBtn = container!.querySelector(
      '[data-testid="intel-merchant-summon-btn"]'
    ) as HTMLButtonElement | null;
    expect(readyBtn?.disabled).toBe(false);
    expect(readyBtn?.textContent).toContain(
      'Triệu tập thương nhân khẩn cấp (miễn phí)'
    );

    act(() => {
      readyBtn!.click();
    });
    expect(summonSpy).toHaveBeenCalledTimes(1);

    // Cooldown state (lastSummonDay: 10, worldDay: 28, cooldownMonths: 9 => 252 days = 8 tháng 12 ngày)
    const cdPilot = clonePilot(useGameStore.getState().pilot);
    cdPilot.worldClock = {
      worldDay: 28,
      lastTickAt: null,
      paused: false,
      speedMode: 'normal',
      secondsPerDay: 180,
    };
    cdPilot.intelMerchant = {
      lastRollDay: 28,
      lastSummonDay: 10,
      items: [],
    };
    act(() => {
      useGameStore.setState({ pilot: cdPilot });
    });
    renderEl(createElement(CommandIntelTab));

    const cdBtn = container!.querySelector(
      '[data-testid="intel-merchant-summon-btn"]'
    ) as HTMLButtonElement | null;
    expect(cdBtn?.disabled).toBe(true);
    expect(cdBtn?.textContent).toContain('Triệu tập lại sau 8 tháng 12 ngày');

    // summon.enabled false -> no button even when absent
    act(() => {
      useGameStore.setState({
        pilot: readyPilot,
        adminConfig: makeMerchantAdmin({ summonEnabled: false }),
      });
    });
    renderEl(createElement(CommandIntelTab));
    expect(
      container!.querySelector('[data-testid="intel-merchant-summon-btn"]')
    ).toBeNull();

    // Present -> summon button is not shown
    const presentPilot = clonePilot(useGameStore.getState().pilot);
    presentPilot.intelMerchant = {
      lastRollDay: 28,
      arrivedDay: 28,
      leaveDay: 40,
      items: [
        { id: 'it-leader', kind: 'leader', priceCr: 500000, priceWp: 3000 },
      ],
    };
    act(() => {
      useGameStore.setState({
        pilot: presentPilot,
        adminConfig: makeMerchantAdmin({ summonEnabled: true }),
      });
    });
    renderEl(createElement(CommandIntelTab));
    expect(
      container!.querySelector('[data-testid="intel-merchant-summon-btn"]')
    ).toBeNull();
  });

  it('4. shows command-tab-intel-dot and overview merchant line only while present and switch is on', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    pilot.intelMerchant = {
      lastRollDay: 10,
      arrivedDay: 10,
      leaveDay: 22,
      items: [
        { id: 'it-leader', kind: 'leader', priceCr: 500000, priceWp: 3000 },
      ],
    };

    useGameStore.setState({
      pilot,
      adminConfig: makeMerchantAdmin({ enabled: true }),
    });
    renderEl(createElement(CommandView));

    expect(
      container!.querySelector('[data-testid="command-tab-intel-dot"]')
    ).not.toBeNull();
    const overviewLine = container!.querySelector(
      '[data-testid="command-overview-merchant-line"]'
    );
    expect(overviewLine?.textContent).toContain(
      'Thương nhân tình báo đang ở · còn 12 ngày'
    );

    const viewBtn = container!.querySelector(
      '[data-testid="command-overview-merchant-view"]'
    ) as HTMLButtonElement;
    act(() => {
      viewBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="command-intel-tab"]')
    ).not.toBeNull();

    // Absent -> neither dot nor overview line renders
    const absentPilot = clonePilot(pilot);
    absentPilot.intelMerchant = {
      lastRollDay: 10,
      items: [],
    };
    act(() => {
      useGameStore.setState({ pilot: absentPilot });
    });
    renderEl(createElement(CommandView));
    expect(
      container!.querySelector('[data-testid="command-tab-intel-dot"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="command-overview-merchant-line"]')
    ).toBeNull();

    // Switch OFF even if present -> nothing rendered
    act(() => {
      useGameStore.setState({
        pilot,
        adminConfig: makeMerchantAdmin({ enabled: false }),
      });
    });
    renderEl(createElement(CommandView));
    expect(
      container!.querySelector('[data-testid="command-tab-intel-dot"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="command-overview-merchant-line"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="command-tab-intel"]')
    ).toBeNull();
  });
});
