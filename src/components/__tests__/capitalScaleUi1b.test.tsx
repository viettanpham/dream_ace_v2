// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { initBaseLife } from '../../engine/baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseLifeCapitalScaleBlock } from '../admin/BaseLifeAdminBlocks';
import { BaseForcesTab } from '../base/BaseForcesTab';
import { BaseScreen } from '../base/BaseScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setupScaledCapitalWorld(): { capitalId: string; life: BaseLifeState } {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.garrison = true;
  cfg.switches.buildings = true;
  cfg.switches.economy = true;

  const capitals = getMapNodes().filter((n) => n.baseType === 'capital');
  const capitalNode = capitals[0];
  expect(capitalNode).toBeDefined();

  const fresh = createFreshCampaignState('CapUiTest', 'striker').pilot;
  const pilot = initBaseLife(fresh, cfg);
  const existingState = pilot.baseStates[capitalNode.id];
  const baseLife = existingState.life!;

  const patchedLife: BaseLifeState = {
    ...baseLife,
    capitalScaled: true,
    mkFloor: 14,
    tier: 5,
    garrison: { ready: 10, damagedUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
  };

  useGameStore.setState((s) => ({
    screen: 'HANGAR',
    activeTab: 'map',
    adminConfig: {
      ...s.adminConfig,
      baseLife: cfg,
    },
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [capitalNode.id]: {
          ...existingState,
          faction: 'allied',
          life: patchedLife,
        },
      },
    },
    openBaseScreenId: capitalNode.id,
  }));

  return { capitalId: capitalNode.id, life: patchedLife };
}

describe('CAPITAL-1b — Capital scale UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('CapUi', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1) list with ready 10 and 1.200.000 cap renders <= 51 rows and summary line', () => {
    const { capitalId, life } = setupScaledCapitalWorld();
    const state = useGameStore.getState();
    const sector = getMapNodes().find((n) => n.id === capitalId)!;

    act(() => {
      root.render(
        createElement(BaseForcesTab, {
          sector,
          baseState: state.pilot.baseStates[capitalId],
          life,
          pilot: state.pilot,
          adminConfig: state.adminConfig,
        })
      );
    });

    const heading = container.querySelector('[data-testid="forces-garrison-heading"]');
    expect(heading?.textContent).toContain('10/1.200.000');

    const rows = container.querySelectorAll('[data-testid^="forces-garrison-slot-"]');
    expect(rows.length).toBeLessThanOrEqual(50);
    expect(rows.length).toBe(50);

    const list = container.querySelector('[data-testid="forces-garrison-list"]');
    expect(list?.children.length).toBeLessThanOrEqual(51);

    const summary = container.querySelector('[data-testid="forces-garrison-summary"]');
    expect(summary).not.toBeNull();
    expect(summary?.textContent).toBe('… và 1.199.950 chỗ trống');
  });

  it('2) slot number is equal in Công trình and Tổng quan for a scaled capital (80)', () => {
    setupScaledCapitalWorld();

    act(() => {
      root.render(createElement(BaseScreen));
    });

    const overviewToggle = container.querySelector(
      '[data-testid="base-section-toggle-overview_info"]'
    ) as HTMLButtonElement | null;
    if (overviewToggle?.getAttribute('aria-expanded') !== 'true') {
      act(() => {
        overviewToggle?.click();
      });
    }

    const overviewBuildings = container.querySelector(
      '[data-testid="base-overview-summary-buildings"]'
    );
    expect(overviewBuildings?.textContent).toContain('1/80');

    const buildingsToggle = container.querySelector(
      '[data-testid="base-section-toggle-buildings"]'
    ) as HTMLButtonElement | null;
    expect(buildingsToggle?.textContent).toContain('1/80');

    if (buildingsToggle?.getAttribute('aria-expanded') !== 'true') {
      act(() => {
        buildingsToggle?.click();
      });
    }

    const showAllBtn = container.querySelector(
      '[data-testid="base-buildings-toggle-all"]'
    ) as HTMLButtonElement | null;
    act(() => {
      showAllBtn?.click();
    });

    const slotsLine = container.querySelector('[data-testid="buildings-slots-line"]');
    expect(slotsLine?.textContent).toBe('Ô xây: 1/80');
  });

  it('3) dashed "Còn N ô trống" card replaces N empty cards and opens the build dialog', () => {
    setupScaledCapitalWorld();

    act(() => {
      root.render(createElement(BaseScreen));
    });

    const buildingsToggle = container.querySelector(
      '[data-testid="base-section-toggle-buildings"]'
    ) as HTMLButtonElement | null;
    if (buildingsToggle?.getAttribute('aria-expanded') !== 'true') {
      act(() => {
        buildingsToggle?.click();
      });
    }
    const showAllBtn = container.querySelector(
      '[data-testid="base-buildings-toggle-all"]'
    ) as HTMLButtonElement | null;
    act(() => {
      showAllBtn?.click();
    });

    expect(
      container.querySelectorAll('[data-testid^="building-empty-slot-"]').length
    ).toBe(0);

    const dashedCard = container.querySelector(
      '[data-testid="building-empty-slots-card"]'
    ) as HTMLDivElement | null;
    expect(dashedCard).not.toBeNull();
    expect(dashedCard?.textContent).toContain('Còn 79 ô trống');

    expect(
      container.querySelector('[data-testid="buildings-build-dialog"]')
    ).toBeNull();

    act(() => {
      dashedCard?.click();
    });

    expect(
      container.querySelector('[data-testid="buildings-build-dialog"]')
    ).not.toBeNull();
  });

  it('4) Admin "Hệ số thủ đô" button opens confirm, calls action, and shows result', () => {
    setupScaledCapitalWorld();
    const originalApply = useGameStore.getState().applyCapitalScaleToCurrentWorld;
    const applySpy = vi.fn(() => {
      originalApply();
      return 2;
    });
    useGameStore.setState({ applyCapitalScaleToCurrentWorld: applySpy });

    act(() => {
      root.render(createElement(BaseLifeCapitalScaleBlock));
    });

    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-slotMult-ex"]')
        ?.textContent
    ).toBe('Ô xây thủ đô = 8 × 10 = 80 (tối đa 1.000)');
    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-gearMult-ex"]')
        ?.textContent
    ).toBe('GEAR đồn trú tối đa = 12 × 100.000 = 1.200.000');
    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-popCap-ex"]')
        ?.textContent
    ).toBe('Dân số tối đa 100.000.000.000');
    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-mkBelowMax-ex"]')
        ?.textContent
    ).toBe('MK thủ đô = MK tối đa 15 − 1 = MK-XIV · Level 140');
    expect(
      container.querySelector(
        '[data-testid="admin-baselife-capitalScale-buildingCapacityMult-ex"]'
      )?.textContent
    ).toBe('Sức chứa công trình ×10.000: Doanh trại tự do L5 = 5 → 50.000');
    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-storageCap-ex"]')
        ?.textContent
    ).toBe('Sức chứa kho thủ đô 100.000.000.000: dùng khi có công trình kho ở PHẦN 2');
    expect(
      container.querySelector('[data-testid="admin-baselife-capitalScale-note"]')
        ?.textContent
    ).toBe('Chỉ áp cho thế giới mới tạo');

    const applyBtn = container.querySelector(
      '[data-testid="admin-baselife-capitalScale-apply-btn"]'
    ) as HTMLButtonElement | null;
    expect(applyBtn).not.toBeNull();

    act(() => {
      applyBtn?.click();
    });

    const confirmBtn = container.querySelector(
      '[data-testid="admin-baselife-capitalScale-confirm-yes"]'
    ) as HTMLButtonElement | null;
    expect(confirmBtn).not.toBeNull();

    act(() => {
      confirmBtn?.click();
    });

    expect(applySpy).toHaveBeenCalledTimes(1);
    const result = container.querySelector(
      '[data-testid="admin-baselife-capitalScale-apply-result"]'
    );
    expect(result?.textContent).toBe('Đã áp cho 2 thủ đô');
  });
});
