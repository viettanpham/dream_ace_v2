// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodeById, getMapNodes } from '../../data/maps';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../../engine/baseLifeConfig';
import { neighbours } from '../../engine/frontline';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState } from '../../types/game';
import { BaseLocationMiniMap } from '../base/BaseLocationMiniMap';
import { BaseOverviewTab } from '../base/BaseOverviewTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 55,
    traits: [],
    fund: 5000,
    localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
    garrison: { ready: 3, damagedUntil: [], restUntil: [] },
    support: { ready: 1, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true }],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK BASE-UI-2c — Base Tổng quan drawn location mini map', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    const s = useGameStore.getState();
    s.resetCampaign();
    s.startCampaign('Commander', 'striker');
    s.setLanguage('vi');

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.life = true;
    useGameStore.setState((st) => ({
      adminConfig: {
        ...st.adminConfig,
        baseLife,
      },
    }));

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

  it('(1) centre box shows base name and "Căn cứ này · Ta" plus hint & [Xem trên bản đồ]', () => {
    const sectorId = 'aegis_relay';
    const sector = getMapNodeById(sectorId)!;
    const life = makeLife();

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates: {
          ...st.pilot.baseStates,
          [sectorId]: {
            ...st.pilot.baseStates[sectorId],
            faction: 'allied',
            underAttack: false,
            life,
          },
        },
      },
    }));

    const st = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: st.pilot.baseStates[sectorId],
          life,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
        })
      );
    });

    const center = container.querySelector(
      '[data-testid="base-overview-location-center"]'
    );
    expect(center).not.toBeNull();
    expect(center!.textContent).toContain(getSectorName('vi', sectorId));
    expect(center!.textContent).toContain('Căn cứ này · Ta');

    const hint = container.querySelector(
      '[data-testid="base-overview-location-hint"]'
    );
    expect(hint?.textContent).toBe('Bấm vào một căn cứ để xem thông tin');

    const viewMapBtn = container.querySelector(
      '[data-testid="base-overview-view-map"]'
    );
    expect(viewMapBtn?.textContent).toContain('Xem trên bản đồ');
  });

  it('(2) renders one box per neighbour with right faction and hop state text', () => {
    const sectorId = 'aegis_relay';
    const sector = getMapNodeById(sectorId)!;
    const nbs = neighbours(sectorId).filter((id) => id !== sectorId);
    expect(nbs.length).toBeGreaterThanOrEqual(2);

    const life = makeLife();
    const baseStates = { ...useGameStore.getState().pilot.baseStates };
    baseStates[sectorId] = {
      ...baseStates[sectorId],
      faction: 'allied',
      underAttack: false,
      life,
    };
    baseStates[nbs[0]] = {
      ...baseStates[nbs[0]],
      faction: 'allied',
      underAttack: false,
    };
    baseStates[nbs[1]] = {
      ...baseStates[nbs[1]],
      faction: 'neutral',
      underAttack: false,
    };

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates,
      },
    }));

    const st = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: st.pilot.baseStates[sectorId],
          life,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
        })
      );
    });

    const svg = container.querySelector(
      '[data-testid="base-overview-location-minimap"]'
    );
    expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 560 \d+$/);

    const nodeEls = container.querySelectorAll(
      '[data-testid^="base-overview-location-node-"]'
    );
    expect(nodeEls.length).toBe(Math.min(6, nbs.length));

    const firstNb = container.querySelector(
      `[data-testid="base-overview-location-node-${nbs[0]}"]`
    );
    expect(firstNb?.textContent).toContain(getSectorName('vi', nbs[0]));
    expect(firstNb?.textContent).toMatch(/Ta · \d+ chặng/);

    const secondNb = container.querySelector(
      `[data-testid="base-overview-location-node-${nbs[1]}"]`
    );
    expect(secondNb?.textContent).toContain(getSectorName('vi', nbs[1]));
    expect(secondNb?.textContent).toMatch(/Trung lập · \d+ chặng/);
  });

  it('(3) fighting neighbour shows "đang giao tranh" and a dashed lane, calm neighbour has solid lane', () => {
    const sectorId = 'aegis_relay';
    const sector = getMapNodeById(sectorId)!;
    const nbs = neighbours(sectorId).filter((id) => id !== sectorId);
    expect(nbs.length).toBeGreaterThanOrEqual(2);

    const calmId = nbs[0];
    const fightId = nbs[1];
    const life = makeLife();
    const baseStates = { ...useGameStore.getState().pilot.baseStates };
    baseStates[sectorId] = {
      ...baseStates[sectorId],
      faction: 'allied',
      underAttack: false,
      life,
    };
    baseStates[calmId] = {
      ...baseStates[calmId],
      faction: 'allied',
      underAttack: false,
    };
    baseStates[fightId] = {
      ...baseStates[fightId],
      faction: 'hostile',
      underAttack: true,
    };

    useGameStore.setState((st) => ({
      pilot: {
        ...st.pilot,
        baseStates,
      },
    }));

    const st = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: st.pilot.baseStates[sectorId],
          life,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
        })
      );
    });

    const fightNode = container.querySelector(
      `[data-testid="base-overview-location-node-${fightId}"]`
    );
    expect(fightNode?.textContent).toContain('đang giao tranh');

    const fightLane = container.querySelector(
      `[data-testid="base-overview-location-lane-${fightId}"]`
    );
    expect(fightLane?.getAttribute('stroke-dasharray')).toBeTruthy();

    const calmLane = container.querySelector(
      `[data-testid="base-overview-location-lane-${calmId}"]`
    );
    expect(calmLane?.getAttribute('stroke-dasharray')).toBeNull();
  });

  it('(4) clicking a neighbour box opens BaseInfoDialog with [Xem trên bản đồ] and [Đóng]', () => {
    const sectorId = 'aegis_relay';
    const sector = getMapNodeById(sectorId)!;
    const nbs = neighbours(sectorId).filter((id) => id !== sectorId);
    const targetId = nbs[0];
    const life = makeLife();

    const st = useGameStore.getState();
    act(() => {
      root.render(
        createElement(BaseOverviewTab, {
          sector,
          baseState: st.pilot.baseStates[sectorId],
          life,
          pilot: st.pilot,
          adminConfig: st.adminConfig,
        })
      );
    });

    expect(container.querySelector('[data-testid="base-info-dialog"]')).toBeNull();

    const nbNode = container.querySelector(
      `[data-testid="base-overview-location-node-${targetId}"]`
    );
    expect(nbNode).not.toBeNull();
    act(() => {
      nbNode!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const dialog = container.querySelector('[data-testid="base-info-dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain(getSectorName('vi', targetId));
    expect(
      container.querySelector('[data-testid="base-info-view-map"]')
    ).not.toBeNull();

    const closeBtn = container.querySelector<HTMLButtonElement>(
      '[data-testid="base-info-close"]'
    );
    expect(closeBtn).not.toBeNull();
    act(() => {
      closeBtn!.click();
    });
    expect(container.querySelector('[data-testid="base-info-dialog"]')).toBeNull();
  });

  it('(5) more than 6 neighbours caps visible boxes at 6 and shows "và N căn cứ khác"', () => {
    const allNodes = getMapNodes();
    const sector = allNodes[0];
    const realOthers = allNodes
      .filter((n) => n.id !== sector.id)
      .map((n) => n.id);
    const eightNeighbourIds = [
      ...realOthers,
      'extra_nb_1',
      'extra_nb_2',
      'extra_nb_3',
    ].slice(0, 8);
    expect(eightNeighbourIds.length).toBe(8);

    const hopById = new Map<string, number>(
      eightNeighbourIds.map((id, i) => [id, (i % 3) + 1])
    );
    const st = useGameStore.getState();

    act(() => {
      root.render(
        createElement(BaseLocationMiniMap, {
          sector,
          pilot: st.pilot,
          neighbourIds: eightNeighbourIds,
          hopById,
          onViewOnMap: vi.fn(),
        })
      );
    });

    const nodeEls = container.querySelectorAll(
      '[data-testid^="base-overview-location-node-"]'
    );
    expect(nodeEls.length).toBe(6);

    const moreEl = container.querySelector(
      '[data-testid="base-overview-location-more"]'
    );
    expect(moreEl?.textContent).toBe('và 2 căn cứ khác');
  });
});
