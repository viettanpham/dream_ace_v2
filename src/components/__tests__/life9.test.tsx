// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, WorldNewsEntry } from '../../types/game';
import { MapView, registerBaseScreen } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number): void {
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

function makeLifeState(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 3,
    pop: 12400,
    supply: 70,
    score: 32,
    traits: [],
    fund: 8500,
    garrison: { ready: 6, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function enableLifeSwitches(opts: { life?: boolean; security?: boolean } = {}): void {
  const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  baseLife.switches.life = opts.life ?? true;
  baseLife.switches.security = opts.security ?? true;
  useGameStore.setState((s) => ({
    adminConfig: {
      ...s.adminConfig,
      baseLife,
    },
  }));
}

describe('TASK LIFE-9 — Map base-life UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    registerBaseScreen(false);
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().selectSector('aegis_relay');
    setViewport(1280, 800);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    registerBaseScreen(false);
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1) renders nothing when switches.life is OFF, and shows security chip with score (or enemy capital label) when ON', () => {
    act(() => {
      enableLifeSwitches({ life: false, security: false });
      root.render(createElement(MapView));
    });

    // Switches OFF -> zero LIFE-9 elements rendered
    expect(container.querySelector('[data-testid="map-briefing-life-block"]')).toBeNull();
    expect(container.querySelector('[data-testid="map-briefing-security-chip"]')).toBeNull();
    expect(container.querySelector('[data-testid="map-briefing-life-stats"]')).toBeNull();
    expect(container.querySelector('[data-testid="map-enter-base-btn"]')).toBeNull();
    expect(container.querySelector('[data-testid="map-intel-block"]')).toBeNull();
    expect(container.querySelector('[data-testid="map-tension-toggle"]')).toBeNull();
    expect(container.querySelector('[data-testid^="map-node-security-ring-"]')).toBeNull();

    // Enable life + security switches and set aegis_relay score = 32 ("Bình thường")
    act(() => {
      enableLifeSwitches({ life: true, security: true });
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          unlockedSectorIds: Array.from(
            new Set([...s.pilot.unlockedSectorIds, 'iron_citadel'])
          ),
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState({ score: 32 }),
            },
            iron_citadel: {
              ...s.pilot.baseStates.iron_citadel,
              faction: 'hostile',
              life: makeLifeState({ score: 95 }),
            },
          },
        },
      }));
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="map-list-card-aegis_relay"]')
        ?.click();
    });
    act(() => {
      document.body
        .querySelector<HTMLButtonElement>('[data-testid="map-dialog-toggle-base"]')
        ?.click();
    });

    const chip = document.body.querySelector('[data-testid="map-briefing-security-chip"]');
    expect(chip).not.toBeNull();
    expect(chip?.textContent).toContain('An toàn (32/100)');

    // Enemy capital shows configured label without numeric "/100" score
    act(() => {
      useGameStore.getState().selectSector('iron_citadel');
    });
    const baseToggleCapital = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="map-dialog-toggle-base"]'
    );
    if (baseToggleCapital?.getAttribute('aria-expanded') === 'false') {
      act(() => {
        baseToggleCapital.click();
      });
    }

    const capitalChip = document.body.querySelector('[data-testid="map-briefing-security-chip"]');
    expect(capitalChip).not.toBeNull();
    expect(capitalChip?.textContent).toContain(
      DEFAULT_BASE_LIFE_CONFIG.security.enemyCapitalLabelVi
    );
    expect(capitalChip?.textContent).not.toContain('/100');
  });

  it('2) shows allied mini-stats line, hides numbers on enemy/neutral bases, and gates Enter Base button on registration', () => {
    act(() => {
      enableLifeSwitches({ life: true, security: true });
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState({
                tier: 3,
                pop: 12400,
                supply: 70,
                fund: 8500,
                score: 32,
                garrison: { ready: 6, damagedUntil: [] },
              }),
            },
          },
        },
      }));
      root.render(createElement(MapView));
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="map-list-card-aegis_relay"]')
        ?.click();
    });
    act(() => {
      document.body
        .querySelector<HTMLButtonElement>('[data-testid="map-dialog-toggle-base"]')
        ?.click();
    });

    const statsLine = document.body.querySelector('[data-testid="map-briefing-life-stats"]');
    expect(statsLine).not.toBeNull();
    expect(statsLine?.textContent).toBe(
      'Dân 12.400 · Tiếp tế 70% · Quỹ 8.500 CR · Đồn trú 6/4'
    );
    // Until LIFE-7a registers a base screen, button stays hidden
    expect(document.body.querySelector('[data-testid="map-enter-base-btn"]')).toBeNull();

    // Once registered, allied base renders the button and opens that base screen
    act(() => {
      registerBaseScreen(true);
      root.render(createElement(MapView));
    });
    const enterBtn = document.body.querySelector(
      '[data-testid="map-enter-base-btn"]'
    ) as HTMLButtonElement | null;
    expect(enterBtn).not.toBeNull();
    expect(enterBtn?.textContent).toContain('Vào căn cứ');

    act(() => {
      enterBtn?.click();
    });
    expect(useGameStore.getState().openBaseScreenId).toBe('aegis_relay');

    // Hostile base shows only chip, no mini-stats and no enter button
    act(() => {
      useGameStore.getState().selectSector('border_outpost');
      root.render(createElement(MapView));
    });
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="map-list-card-border_outpost"]')
        ?.click();
    });
    const baseToggleHostile = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="map-dialog-toggle-base"]'
    );
    if (baseToggleHostile?.getAttribute('aria-expanded') === 'false') {
      act(() => {
        baseToggleHostile.click();
      });
    }
    expect(document.body.querySelector('[data-testid="map-briefing-security-chip"]')).not.toBeNull();
    expect(document.body.querySelector('[data-testid="map-briefing-life-stats"]')).toBeNull();
    expect(document.body.querySelector('[data-testid="map-enter-base-btn"]')).toBeNull();
  });

  it('3) renders collapsed intel block with top 5 frontier pairs sorted high-first, up to 20 newest news, and tap selects base', () => {
    const newsItems: WorldNewsEntry[] = Array.from({ length: 25 }, (_, i) => ({
      day: i + 1,
      kind: 'supply_low',
      sectorId: i === 24 ? 'border_outpost' : 'aegis_relay',
      params: { supply: 15 },
    }));

    act(() => {
      enableLifeSwitches({ life: true, security: true });
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          worldNews: newsItems,
          unlockedSectorIds: Array.from(
            new Set([
              ...s.pilot.unlockedSectorIds,
              'veridian_colony',
              'debris_belt',
              'vanguard_shipyard',
              'iron_citadel',
            ])
          ),
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState({ score: 10 }),
            },
            veridian_colony: {
              ...s.pilot.baseStates.veridian_colony,
              faction: 'allied',
              life: makeLifeState({ score: 30 }),
            },
            debris_belt: {
              ...s.pilot.baseStates.debris_belt,
              faction: 'allied',
              life: makeLifeState({ score: 80 }),
            },
            border_outpost: {
              ...s.pilot.baseStates.border_outpost,
              faction: 'hostile',
              life: makeLifeState({ score: 30 }),
            },
            vanguard_shipyard: {
              ...s.pilot.baseStates.vanguard_shipyard,
              faction: 'hostile',
              life: makeLifeState({ score: 80 }),
            },
            iron_citadel: {
              ...s.pilot.baseStates.iron_citadel,
              faction: 'hostile',
              life: makeLifeState({ score: 90 }),
            },
          },
        },
      }));
      root.render(createElement(MapView));
    });

    const toggle = container.querySelector(
      '[data-testid="map-intel-toggle"]'
    ) as HTMLButtonElement | null;
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-testid="map-intel-body"]')).toBeNull();

    // Expand intel block
    act(() => {
      toggle?.click();
    });
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');

    // 6 frontier pairs exist, capped to top 5 sorted descending (85, 80, 55, 55, 30)
    const pairButtons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-testid^="map-intel-pair-"]')
    );
    expect(pairButtons).toHaveLength(5);
    const tensions = pairButtons.map((btn) => {
      const m = btn.textContent?.match(/Căng thẳng (\d+)/);
      return m ? Number(m[1]) : -1;
    });
    expect(tensions).toEqual([85, 80, 55, 55, 30]);

    // 25 worldNews items -> newest 20 rendered (26/01/2150 down to 07/01/2150)
    const newsButtons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-testid^="map-intel-news-"]')
    );
    expect(newsButtons).toHaveLength(20);
    expect(newsButtons[0].textContent).toContain('26/01/2150');
    expect(newsButtons[19].textContent).toContain('07/01/2150');

    // Tapping a pair row selects its allied sector
    act(() => {
      pairButtons[0].click();
    });
    expect(useGameStore.getState().selectedSectorId).toBe('debris_belt');

    // Tapping newest news row selects its sectorId ('border_outpost')
    act(() => {
      newsButtons[0].click();
    });
    expect(useGameStore.getState().selectedSectorId).toBe('border_outpost');
  });

  it('4) toggles tension lanes with green/orange/red colors and renders pointer-events-none security rings only on visible nodes', () => {
    act(() => {
      enableLifeSwitches({ life: true, security: true });
      useGameStore.setState((s) => ({
        pilot: {
          ...s.pilot,
          baseStates: {
            ...s.pilot.baseStates,
            aegis_relay: {
              ...s.pilot.baseStates.aegis_relay,
              faction: 'allied',
              life: makeLifeState({ score: 10 }),
            },
            veridian_colony: {
              ...s.pilot.baseStates.veridian_colony,
              faction: 'allied',
              life: makeLifeState({ score: 30 }),
            },
            debris_belt: {
              ...s.pilot.baseStates.debris_belt,
              faction: 'allied',
              life: makeLifeState({ score: 80 }),
            },
            border_outpost: {
              ...s.pilot.baseStates.border_outpost,
              faction: 'hostile',
              life: makeLifeState({ score: 30 }),
            },
            vanguard_shipyard: {
              ...s.pilot.baseStates.vanguard_shipyard,
              faction: 'hostile',
              life: makeLifeState({ score: 80 }),
            },
            // Keep iron_citadel hostile; on this setup debris_belt is allied so iron_citadel is visible
            // Wait: keep iron_citadel hidden by NOT unlocking it and instead check hidden node below
            iron_citadel: {
              ...s.pilot.baseStates.iron_citadel,
              faction: 'hostile',
              life: makeLifeState({ score: 90 }),
            },
          },
        },
      }));
      root.render(createElement(MapView));
    });

    // Security ring rendered for visible node with pointer-events="none"
    const aegisRing = container.querySelector(
      '[data-testid="map-node-security-ring-aegis_relay"]'
    );
    expect(aegisRing).not.toBeNull();
    expect(aegisRing?.getAttribute('pointer-events')).toBe('none');

    // Tension toggle starts OFF
    const tensionBtn = container.querySelector(
      '[data-testid="map-tension-toggle"]'
    ) as HTMLButtonElement | null;
    expect(tensionBtn).not.toBeNull();
    expect(tensionBtn?.getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelector('[data-testid^="map-tension-lane-"]')).toBeNull();

    // Toggle ON -> renders colored tension lanes (<40 green, 40-69 orange, >=70 red)
    act(() => {
      tensionBtn?.click();
    });
    expect(tensionBtn?.getAttribute('aria-pressed')).toBe('true');

    const greenLane = container.querySelector(
      '[data-testid="map-tension-lane-lane_aegis_border"]'
    );
    const orangeLane = container.querySelector(
      '[data-testid="map-tension-lane-lane_veridian_shipyard"]'
    );
    const redLane = container.querySelector(
      '[data-testid="map-tension-lane-lane_caldera_helios"]'
    );
    expect(greenLane?.getAttribute('stroke')).toBe('#22C55E');
    expect(orangeLane?.getAttribute('stroke')).toBe('#F97316');
    expect(redLane?.getAttribute('stroke')).toBe('#EF4444');

    // On a fresh save (hidden nodes like iron_citadel), hidden nodes render no security ring
    act(() => {
      useGameStore.getState().resetCampaign();
      useGameStore.getState().startCampaign('Vance', 'striker');
      enableLifeSwitches({ life: true, security: true });
    });
    expect(
      container.querySelector('[data-testid="map-node-security-ring-iron_citadel"]')
    ).toBeNull();
  });
});
