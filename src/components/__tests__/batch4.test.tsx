// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { initBaseLife } from '../../engine/baseLife';
import { DEFAULT_BASE_SIEGE_CONFIG } from '../../engine/baseSiege';
import { neighbours } from '../../engine/frontline';
import {
  cloneAdminConfig,
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../../engine/migration';
import {
  cloneNationConfig,
  DEFAULT_INTEL_FEATURES,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { PilotAccount } from '../../types/game';
import { AdminPanel } from '../AdminPanel';
import { MapView } from '../MapView';
import { CommandIntelTab } from '../command/CommandIntelTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setSelectValue(select: HTMLSelectElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value'
  )!.set!;
  setter.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TASK BATCH-4 — Admin "Tình báo theo cấp" & hostile base intel lines', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Batch4Tester', 'striker');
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

  it('1) table edit level/toggle/remove/add persists and old prestage bag fields show moved note', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });

    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-nation-enemy-intel"]'
    )!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      toggle.click();
    });

    expect(
      container!.querySelector('[data-testid="admin-nation-enemy-intel-block"]')
    ).not.toBeNull();
    expect(
      container!.querySelectorAll('[data-testid^="admin-nation-intel-row-"]').length
    ).toBe(DEFAULT_INTEL_FEATURES.length);

    // Edit level baseSecurity 3 -> 2
    const levelSel = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-nation-intel-level-baseSecurity"]'
    )!;
    act(() => {
      setSelectValue(levelSel, '2');
    });
    expect(
      useGameStore
        .getState()
        .adminConfig.nation?.intelFeatures?.find((r) => r.key === 'baseSecurity')
        ?.minLevel
    ).toBe(2);

    // Toggle bagRecovery OFF
    const toggleBox = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-nation-intel-toggle-bagRecovery"]'
    )!;
    act(() => {
      toggleBox.click();
    });
    expect(
      useGameStore
        .getState()
        .adminConfig.nation?.intelFeatures?.find((r) => r.key === 'bagRecovery')
        ?.enabled
    ).toBe(false);
    expect(
      container!.querySelector('[data-testid="admin-nation-intel-ex-bagRecovery"]')
        ?.textContent
    ).toContain('Đang tắt');

    // Remove baseGarrison
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-intel-remove-baseGarrison"]'
        )!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="admin-nation-intel-row-baseGarrison"]')
    ).toBeNull();
    expect(
      useGameStore
        .getState()
        .adminConfig.nation?.intelFeatures?.some((r) => r.key === 'baseGarrison')
    ).toBe(false);

    // Re-add baseGarrison via "+ Thêm mục"
    const addSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-nation-intel-add"]'
    )!;
    expect(addSelect.disabled).toBe(false);
    act(() => {
      setSelectValue(addSelect, 'baseGarrison');
    });
    expect(
      container!.querySelector('[data-testid="admin-nation-intel-row-baseGarrison"]')
    ).not.toBeNull();
    expect(
      useGameStore
        .getState()
        .adminConfig.nation?.intelFeatures?.find((r) => r.key === 'baseGarrison')
    ).toEqual({ key: 'baseGarrison', minLevel: 3, enabled: true });

    // Check Battle tab moved note replaces old prestage bag fields
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-battle"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-expand-all"]')!
        .click();
    });
    const threeStepToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-three-step-turn"]'
    );
    if (threeStepToggle) {
      act(() => {
        threeStepToggle.click();
      });
    }
    expect(
      container!.querySelector('[data-testid="admin-prestage-intel-moved-note"]')
        ?.textContent
    ).toContain('Đã chuyển sang Quốc gia > Phe địch > Tình báo theo cấp');
    expect(
      container!.querySelector(
        '[data-testid="admin-prestage-enemy-bag-hint-level-input"]'
      )
    ).toBeNull();
  });

  it('2) live summary follows table edits, toggles, removals, and reset defaults', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-nation"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-nation-enemy-intel"]'
        )!
        .click();
    });

    const summary = () =>
      container!.querySelector('[data-testid="admin-nation-intel-summary"]')
        ?.textContent ?? '';

    expect(summary()).toContain('Cấp 1 thấy: tên trưởng căn cứ, HP/khiên');
    expect(summary()).toContain('công trình');
    expect(summary()).toContain('đồn trú, yên ổn');

    // Move baseBuildings to Cấp 1
    act(() => {
      setSelectValue(
        container!.querySelector<HTMLSelectElement>(
          '[data-testid="admin-nation-intel-level-baseBuildings"]'
        )!,
        '1'
      );
    });
    expect(summary()).toContain(
      'Cấp 1 thấy: tên trưởng căn cứ, HP/khiên, công trình'
    );

    // Disable baseSecurity and remove baseGarrison
    act(() => {
      container!
        .querySelector<HTMLInputElement>(
          '[data-testid="admin-nation-intel-toggle-baseSecurity"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-intel-remove-baseGarrison"]'
        )!
        .click();
    });
    expect(summary()).not.toContain('yên ổn');
    expect(summary()).not.toContain('đồn trú');

    // Restore defaults
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-nation-intel-reset"]'
        )!
        .click();
    });
    expect(summary()).toContain('Cấp 1 thấy: tên trưởng căn cứ, HP/khiên');
    expect(summary()).toContain('Cấp 2 thêm:');
    expect(summary()).toContain('công trình');
    expect(summary()).toContain('đồn trú, yên ổn');
  });

  it('3) briefing & Tình báo tab show level-gated hostile base lines and hide removed/disabled features', () => {
    const nodes = getMapNodes();
    const fresh = createFreshCampaignState('IntelUiTest', 'striker', () => 0.5);
    const withLife = initBaseLife(
      {
        ...fresh.pilot,
        worldClock: { ...fresh.pilot.worldClock, worldDay: 20 },
      },
      DEFAULT_BASE_LIFE_CONFIG
    );

    const alliedIds = nodes
      .filter((n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'allied')
      .map((n) => n.id);
    const hostileIds = nodes
      .filter((n) => (withLife.baseStates[n.id]?.faction ?? n.initialFaction) === 'hostile')
      .map((n) => n.id);

    const neighbourHostile = hostileIds.find((id) =>
      neighbours(id).some((nid) => alliedIds.includes(nid))
    )!;
    const remoteHostile = hostileIds.find(
      (id) => !neighbours(id).some((nid) => alliedIds.includes(nid))
    )!;
    const remoteNode = nodes.find((n) => n.id === remoteHostile)!;
    const neighbourNode = nodes.find((n) => n.id === neighbourHostile)!;

    const fiveBuildings = [
      { id: 'khu_dan_cu', level: 1, doneDay: null },
      { id: 'ben_tau', level: 1, doneDay: null },
      { id: 'kho_tiep_te', level: 1, doneDay: null },
      { id: 'mo_rong', level: 1, doneDay: null },
      { id: 'doanh_trai', level: 1, doneDay: null },
    ];

    const customAdmin = cloneAdminConfig(createDefaultAdminConfig());
    const baseSiegeCfg = customAdmin.baseSiege ?? DEFAULT_BASE_SIEGE_CONFIG;
    customAdmin.baseSiege = {
      ...baseSiegeCfg,
      byType: {
        ...baseSiegeCfg.byType,
        [remoteNode.baseType]: { maxShield: 800, maxHp: 2000 },
        [neighbourNode.baseType]: { maxShield: 800, maxHp: 2000 },
      },
    };
    customAdmin.nation = cloneNationConfig(DEFAULT_NATION_CONFIG);

    const setupPilot: PilotAccount = {
      ...withLife,
      unlockedSectorIds: [alliedIds[0], remoteHostile],
      baseStates: {
        ...withLife.baseStates,
        [remoteHostile]: {
          ...withLife.baseStates[remoteHostile],
          faction: 'hostile',
          siegeHp: 1200,
          siegeShield: 300,
          life: {
            ...withLife.baseStates[remoteHostile].life!,
            tier: 3,
            buildings: fiveBuildings,
            garrison: { ready: 6, damagedUntil: [] },
            score: 18,
            intelUntil: undefined,
          },
        },
        [neighbourHostile]: {
          ...withLife.baseStates[neighbourHostile],
          faction: 'hostile',
          siegeHp: 1200,
          siegeShield: 300,
          life: {
            ...withLife.baseStates[neighbourHostile].life!,
            tier: 3,
            buildings: fiveBuildings,
            garrison: { ready: 6, damagedUntil: [] },
            score: 18,
            intelUntil: undefined,
          },
        },
      },
    };

    // Level 1 (remote visible hostile): HP/khiên only
    act(() => {
      useGameStore.setState({
        adminConfig: customAdmin,
        pilot: setupPilot,
        selectedSectorId: remoteHostile,
      });
      root!.render(createElement(MapView));
    });

    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSiege"]')
        ?.textContent
    ).toBe('Căn cứ: HP 2.760/4.600 · Khiên 1.650/4.400');
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseBuildings"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseGarrison"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSecurity"]')
    ).toBeNull();

    // Level 2 (neighbour hostile): HP/khiên + buildings (max 4 + …), no garrison/security
    act(() => {
      useGameStore.getState().selectSector(neighbourHostile);
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSiege"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseBuildings"]')
        ?.textContent
    ).toBe(
      'Công trình: Khu dân cư, Bến tàu, Kho tiếp tế, Mở rộng căn cứ…'
    );
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseGarrison"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSecurity"]')
    ).toBeNull();

    // Level 3 (scouted): adds garrison + security in MapView AND CommandIntelTab
    const lvl3Pilot: PilotAccount = {
      ...setupPilot,
      baseStates: {
        ...setupPilot.baseStates,
        [neighbourHostile]: {
          ...setupPilot.baseStates[neighbourHostile],
          life: {
            ...setupPilot.baseStates[neighbourHostile].life!,
            intelUntil: 25,
          },
        },
      },
    };
    act(() => {
      useGameStore.setState({ pilot: lvl3Pilot });
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseGarrison"]')
        ?.textContent
    ).toBe('Đồn trú: 6 tàu');
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSecurity"]')
        ?.textContent
    ).toBe('Yên ổn: 🟢 Rất an toàn (18)');

    // Render CommandIntelTab at level 3 & level 1
    act(() => {
      root!.render(createElement(CommandIntelTab));
    });
    expect(
      container!.querySelector(`[data-testid="intel-base-siege-${remoteHostile}"]`)
        ?.textContent
    ).toBe('Căn cứ: HP 2.760/4.600 · Khiên 1.650/4.400');
    expect(
      container!.querySelector(
        `[data-testid="intel-base-buildings-${remoteHostile}"]`
      )
    ).toBeNull();
    expect(
      container!.querySelector(
        `[data-testid="intel-base-garrison-${neighbourHostile}"]`
      )?.textContent
    ).toBe('Đồn trú: 6 tàu');
    expect(
      container!.querySelector(
        `[data-testid="intel-base-security-${neighbourHostile}"]`
      )?.textContent
    ).toBe('Yên ổn: 🟢 Rất an toàn (18)');

    // Disabled or removed feature never shows even at level 3
    const strippedAdmin = cloneAdminConfig(customAdmin);
    strippedAdmin.nation = {
      ...cloneNationConfig(DEFAULT_NATION_CONFIG),
      intelFeatures: DEFAULT_INTEL_FEATURES
        .filter((r) => r.key !== 'baseGarrison')
        .map((r) =>
          r.key === 'baseBuildings' || r.key === 'baseSiege'
            ? { ...r, enabled: false }
            : { ...r }
        ),
    };
    act(() => {
      useGameStore.setState({ adminConfig: strippedAdmin });
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSiege"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-siege-block"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseBuildings"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseGarrison"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-briefing-intel-baseSecurity"]')
    ).not.toBeNull();
  });

  it('4) old saved rows (3,3,2) upgrade once via nation.intelDefaultsV2 and custom values survive', () => {
    const fresh = createFreshCampaignState('MigrateV2', 'striker', () => 0.5);
    const oldAdmin = { ...createDefaultAdminConfig() } as Record<string, unknown>;
    oldAdmin.nation = {
      ...DEFAULT_NATION_CONFIG,
      intelDefaultsV2: undefined,
      intelFeatures: [
        { key: 'mgrName', minLevel: 2, enabled: true }, // custom
        { key: 'baseSiege', minLevel: 3, enabled: true }, // old default -> 1
        { key: 'baseBuildings', minLevel: 3, enabled: true }, // old default -> 2
        { key: 'baseGarrison', minLevel: 2, enabled: true }, // old default -> 3
        { key: 'baseSecurity', minLevel: 1, enabled: true }, // custom -> keep 1
      ],
    };

    const migrated = migrateSaveData(
      {
        version: CURRENT_SAVE_VERSION,
        pilot: fresh.pilot,
        adminConfig: oldAdmin as never,
        shopStock: fresh.shopStock,
        battlesUntilRestock: 1,
        inventoryFilterState: fresh.inventoryFilterState,
        quickSellConfig: fresh.quickSellConfig,
      },
      CURRENT_SAVE_VERSION
    );

    const rows = migrated.adminConfig.nation?.intelFeatures ?? [];
    expect(migrated.adminConfig.nation?.intelDefaultsV2).toBe(true);
    expect(rows.find((r) => r.key === 'baseSiege')?.minLevel).toBe(1);
    expect(rows.find((r) => r.key === 'baseBuildings')?.minLevel).toBe(2);
    expect(rows.find((r) => r.key === 'baseGarrison')?.minLevel).toBe(3);
    expect(rows.find((r) => r.key === 'mgrName')?.minLevel).toBe(2);
    expect(rows.find((r) => r.key === 'baseSecurity')?.minLevel).toBe(1);

    // Custom values equal to old defaults AFTER intelDefaultsV2 is true must NOT be overwritten
    const customizedAfterV2 = sanitizeNationConfig({
      ...migrated.adminConfig.nation,
      intelDefaultsV2: true,
      intelFeatures: [
        { key: 'baseSiege', minLevel: 3, enabled: true },
        { key: 'baseBuildings', minLevel: 3, enabled: true },
        { key: 'baseGarrison', minLevel: 2, enabled: true },
      ],
    });
    expect(
      customizedAfterV2.intelFeatures?.find((r) => r.key === 'baseSiege')
        ?.minLevel
    ).toBe(3);
    expect(
      customizedAfterV2.intelFeatures?.find((r) => r.key === 'baseBuildings')
        ?.minLevel
    ).toBe(3);
    expect(
      customizedAfterV2.intelFeatures?.find((r) => r.key === 'baseGarrison')
        ?.minLevel
    ).toBe(2);
  });
});
