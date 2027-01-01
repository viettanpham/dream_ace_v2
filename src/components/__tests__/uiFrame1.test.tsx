// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { getSectorName } from '../../i18n';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import { MAP_FORCES_PREFS_STORAGE_KEY } from '../../utils/statusDisplayPrefs';
import { localizeCatalogBaseNames } from '../../utils/worldNewsFormat';
import { GarageView } from '../GarageView';
import { MapView } from '../MapView';
import { MusterDialog } from '../MusterDialog';
import { ShopScreen } from '../ShopScreen';
import { SidebarNav } from '../SidebarNav';
import { SkillView } from '../SkillView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let initialStateSnapshot: ReturnType<typeof useGameStore.getState>;

beforeEach(() => {
  window.localStorage.clear();
  initialStateSnapshot = useGameStore.getState();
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
    pilot: initialStateSnapshot.pilot,
    adminConfig: initialStateSnapshot.adminConfig,
    activeTab: initialStateSnapshot.activeTab,
    language: initialStateSnapshot.language,
    screen: 'HANGAR',
    battle: null,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('TASK UI-FRAME-1 — UI layout, popups, text, phone nav, and page headers', () => {
  it('ITEM 2a: MapView forces legend never auto-opens when legendSeen is false; opens only via (i) button', () => {
    window.localStorage.setItem(
      MAP_FORCES_PREFS_STORAGE_KEY,
      JSON.stringify({ legendSeen: false })
    );

    act(() => {
      root!.render(createElement(MapView));
    });

    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).toBeNull();

    const legendBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-forces-legend-btn"]'
    );
    expect(legendBtn).not.toBeNull();

    act(() => {
      legendBtn!.click();
    });
    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).not.toBeNull();

    const closeBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="map-forces-legend-close"]'
    );
    act(() => {
      closeBtn!.click();
    });
    expect(
      document.body.querySelector('[data-testid="map-forces-legend"]')
    ).toBeNull();
  });

  it('ITEM 3: no R{rank} codes in nation buff news; pirate season banner & MusterDialog use localized map base names', () => {
    expect(VI_TRANSLATIONS['worldNews.nationBuff_on']).toContain('bậc {rank}');
    expect(VI_TRANSLATIONS['worldNews.nationBuff_on']).not.toMatch(/R\{rank\}/);
    expect(VI_TRANSLATIONS['worldNews.nationBuff_change']).toContain(
      'bậc {from} → bậc {to}'
    );
    expect(EN_TRANSLATIONS['worldNews.nationBuff_on']).toContain('rank {rank}');
    expect(EN_TRANSLATIONS['worldNews.nationBuff_on']).not.toMatch(/R\{rank\}/);
    expect(EN_TRANSLATIONS['worldNews.nationBuff_change']).toContain(
      'rank {from} → rank {to}'
    );

    const nodes = getMapNodes();
    const renamedNode = nodes.find((n) => {
      try {
        return getSectorName('vi', n.id) !== n.name;
      } catch {
        return false;
      }
    });
    expect(renamedNode).toBeDefined();
    const locName = getSectorName('vi', renamedNode!.id);
    const pirateText = `Mùa hải tặc tại ${renamedNode!.name}`;
    const localized = localizeCatalogBaseNames(
      pirateText,
      'vi',
      renamedNode!.name
    );
    expect(localized).toContain(locName);
    expect(localized).not.toContain(renamedNode!.name);

    act(() => {
      root!.render(
        createElement(MusterDialog, {
          open: true,
          targetSectorId: renamedNode!.id,
          onCancel: () => {},
          onConfirm: () => {},
        })
      );
    });

    const dialogText = document.body.textContent || '';
    expect(dialogText).toContain(locName);
    expect(dialogText).not.toContain(renamedNode!.name);
  });

  it('ITEM 5: phone tab bar has exactly 5 tabs, Thêm opens BottomSheet with remaining tabs, badge & battle lock', () => {
    const st = useGameStore.getState();
    const activeGear = st.pilot.gears[st.pilot.activeGearId];
    const baseLife = sanitizeBaseLifeConfig(st.adminConfig.baseLife);
    const fleets = sanitizeFleetsConfig(st.adminConfig.fleets);
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        gears: {
          ...st.pilot.gears,
          [st.pilot.activeGearId]: {
            ...activeGear,
            unspentPoints: 3,
          },
        },
      },
      adminConfig: {
        ...st.adminConfig,
        baseLife: {
          ...baseLife,
          switches: { ...baseLife.switches, economy: true },
        },
        fleets: {
          ...fleets,
          switchOn: true,
          commander: {
            ...sanitizeCommanderFleetsConfig(fleets.commander),
            switchOn: true,
          },
        },
      },
    });

    act(() => {
      root!.render(createElement(SidebarNav));
    });

    const mobileNav = container!.querySelector(
      'nav[aria-label="Mobile navigation"]'
    )!;
    const directBtns = Array.from(mobileNav.querySelectorAll('button'));
    expect(directBtns.map((b) => b.getAttribute('data-testid'))).toEqual([
      'nav-mobile-gear',
      'nav-mobile-map',
      'nav-mobile-fleets',
      'nav-mobile-command',
      'nav-mobile-more',
    ]);

    const moreBadge = mobileNav.querySelector(
      '[data-testid="nav-mobile-more-badge"]'
    );
    expect(moreBadge).not.toBeNull();

    const moreBtn = mobileNav.querySelector<HTMLButtonElement>(
      '[data-testid="nav-mobile-more"]'
    )!;
    act(() => {
      moreBtn.click();
    });

    const sheet = document.body.querySelector(
      '[data-testid="nav-mobile-more-sheet"]'
    );
    expect(sheet).not.toBeNull();
    for (const id of ['warehouse', 'garage', 'skill', 'shop', 'library']) {
      expect(
        sheet!.querySelector(`[data-testid="nav-mobile-${id}"]`)
      ).not.toBeNull();
    }
    expect(
      sheet!.querySelector('[data-testid="nav-mobile-garage-badge"]')
        ?.textContent
    ).toContain('+3');

    // Battle lock still disables warehouse inside sheet
    act(() => {
      useGameStore.getState().startBattle('border_outpost');
    });
    const whInBattle = sheet!.querySelector<HTMLButtonElement>(
      '[data-testid="nav-mobile-warehouse"]'
    )!;
    expect(whInBattle.disabled).toBe(true);
  });

  it('ITEM 6: Shop, Garage, and Skill headers hide long descriptions behind (i) and Garage omits repeated Credits & GEAR redirect card', () => {
    act(() => {
      root!.render(createElement(ShopScreen));
    });
    expect(
      container!.querySelector('[data-testid="shop-header-info-text"]')
    ).toBeNull();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="shop-header-info-btn"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="shop-header-info-text"]')
    ).not.toBeNull();

    act(() => {
      root!.render(createElement(GarageView));
    });
    expect(
      container!.querySelector('[data-testid="garage-header-info-text"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="garage-active-gear-bar"]')
    ).toBeNull();
    expect(container!.textContent).not.toContain(
      VI_TRANSLATIONS['shop.availableCredits']
    );
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="garage-header-info-btn"]'
        )!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="garage-header-info-text"]')
    ).not.toBeNull();

    act(() => {
      root!.render(createElement(SkillView));
    });
    expect(
      container!.querySelector('[data-testid="skill-header-info-text"]')
    ).toBeNull();
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="skill-header-info-btn"]'
        )!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="skill-header-info-text"]')
    ).not.toBeNull();
  });
});
