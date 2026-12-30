// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FORMATION_CONFIG } from '../../data/formationConfig';
import mapNamesData from '../../data/mapNames.json';
import { getMapNodes, setActiveMapPack } from '../../data/maps';
import { sanitizeFormationConfig } from '../../engine/formation';
import { isVisible } from '../../engine/frontline';
import {
  buildNameTagMap,
  generateMapPack,
  pickBaseNameForType,
} from '../../engine/mapGenerator';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../../engine/migration';
import { createDefaultPilotAccount } from '../../engine/stats';
import { useGameStore } from '../../store/useGameStore';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const initialSelectSector = useGameStore.getState().selectSector;
const initialRequestMapFocus = useGameStore.getState().requestMapFocus;

describe('TASK BATCH-11 — Formation Defaults, Clickable Map Banners, Type-Matched Names', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    setActiveMapPack(null);
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Batch11Tester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    useGameStore.setState({
      selectSector: initialSelectSector,
      requestMapFocus: initialRequestMapFocus,
    });
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
    setActiveMapPack(null);
  });

  it('(1) formation defaults are 25 / 25 / 30, total 50, mins 0 and a stored Admin value is not overwritten', () => {
    expect(DEFAULT_FORMATION_CONFIG.rowCapacities).toEqual({
      front: 25,
      middle: 25,
      back: 30,
    });
    expect(DEFAULT_FORMATION_CONFIG.maxUnitsPerSide).toBe(50);
    expect(DEFAULT_FORMATION_CONFIG.rowMinimums).toEqual({
      front: 0,
      middle: 0,
      back: 0,
    });

    const freshAdmin = createDefaultAdminConfig();
    expect(freshAdmin.formation.rowCapacities).toEqual({
      front: 25,
      middle: 25,
      back: 30,
    });

    const stored = {
      pilot: createDefaultPilotAccount('StoredAdmin', 'striker'),
      adminConfig: {
        ...freshAdmin,
        formation: {
          ...freshAdmin.formation,
          rowCapacities: { front: 12, middle: 18, back: 10 },
          maxUnitsPerSide: 40,
          rowMinimums: { front: 2, middle: 3, back: 1 },
        },
      },
      hasSaveData: true,
      language: 'vi' as const,
    };
    const migrated = migrateSaveData(stored, CURRENT_SAVE_VERSION);
    expect(migrated.adminConfig.formation.rowCapacities).toEqual({
      front: 12,
      middle: 18,
      back: 10,
    });
    expect(migrated.adminConfig.formation.maxUnitsPerSide).toBe(40);
    expect(migrated.adminConfig.formation.rowMinimums).toEqual({
      front: 2,
      middle: 3,
      back: 1,
    });

    expect(sanitizeFormationConfig(undefined).rowCapacities).toEqual({
      front: 25,
      middle: 25,
      back: 30,
    });
  });

  it('(2) banner click calls selectSector + requestMapFocus and × close button does not', () => {
    const nodes = getMapNodes();
    const st = useGameStore.getState();
    const visibleTargets = nodes.filter((n) => isVisible(st.pilot, n.id));
    const missionTarget = visibleTargets[1]?.id ?? visibleTargets[0].id;
    const raidTarget = visibleTargets[2]?.id ?? visibleTargets[0].id;

    const selectSpy = vi.fn((id: string) => initialSelectSector(id));
    const focusSpy = vi.fn((id: string) => initialRequestMapFocus(id));

    act(() => {
      useGameStore.setState({
        selectSector: selectSpy,
        requestMapFocus: focusSpy,
        pilot: {
          ...st.pilot,
          activeBonusMission: {
            id: 'bm_1',
            sourceSectorId: visibleTargets[0].id,
            targetSectorId: missionTarget,
            rewardCredits: 500,
            rewardWarPoints: 10,
            completed: false,
          },
        },
        lastRaidNotice: [
          {
            sectorId: raidTarget,
            flipped: false,
            capitalHeld: false,
            shieldBefore: 100,
            shieldAfter: 100,
            hpBefore: 100,
            hpAfter: 100,
            maxShield: 100,
            maxHp: 100,
            musterDaysLeft: 3,
          },
        ],
      });
      root!.render(createElement(MapView));
    });

    const expandBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-alerts-expand-btn"]'
    );
    if (expandBtn) {
      act(() => {
        expandBtn.click();
      });
    }

    const missionBtn = container!.querySelector<HTMLButtonElement>(
      'button[data-testid="map-mission-banner"]'
    );
    expect(missionBtn).not.toBeNull();
    expect(missionBtn!.tabIndex).toBe(0);
    expect(missionBtn!.className).toContain('cursor-pointer');

    act(() => {
      missionBtn!.click();
    });
    expect(selectSpy).toHaveBeenCalledWith(missionTarget);
    expect(focusSpy).toHaveBeenCalledWith(missionTarget);

    selectSpy.mockClear();
    focusSpy.mockClear();

    const raidBtn = container!.querySelector<HTMLButtonElement>(
      `button[data-testid="map-raid-notice-line-${raidTarget}"]`
    );
    expect(raidBtn).not.toBeNull();
    expect(raidBtn!.className).toContain('cursor-pointer');

    act(() => {
      raidBtn!.click();
    });
    expect(selectSpy).toHaveBeenCalledWith(raidTarget);
    expect(focusSpy).toHaveBeenCalledWith(raidTarget);

    selectSpy.mockClear();
    focusSpy.mockClear();

    const closeBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-raid-notice-close"]'
    )!;
    act(() => {
      closeBtn.click();
    });
    expect(selectSpy).not.toHaveBeenCalled();
    expect(focusSpy).not.toHaveBeenCalled();
    expect(container!.querySelector('[data-testid="map-raid-notice"]')).toBeNull();
  });

  it('(3) a hidden sector banner is plain text and not a button', () => {
    const st = useGameStore.getState();
    const hiddenNode = getMapNodes().find((n) => !isVisible(st.pilot, n.id));
    expect(hiddenNode).toBeDefined();

    act(() => {
      useGameStore.setState({
        pilot: {
          ...st.pilot,
          activeBonusMission: {
            id: 'bm_hidden',
            sourceSectorId: st.selectedSectorId ?? 'home',
            targetSectorId: hiddenNode!.id,
            rewardCredits: 400,
            rewardWarPoints: 8,
            completed: false,
          },
        },
        lastRaidNotice: [
          {
            sectorId: hiddenNode!.id,
            flipped: false,
            capitalHeld: false,
            shieldBefore: 100,
            shieldAfter: 100,
            hpBefore: 100,
            hpAfter: 100,
            maxShield: 100,
            maxHp: 100,
            musterDaysLeft: 2,
          },
        ],
      });
      root!.render(createElement(MapView));
    });

    const expandBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="map-alerts-expand-btn"]'
    );
    if (expandBtn) {
      act(() => {
        expandBtn.click();
      });
    }

    const missionEl = container!.querySelector('[data-testid="map-mission-banner"]');
    expect(missionEl).not.toBeNull();
    expect(missionEl!.tagName).toBe('DIV');
    expect(container!.querySelector('button[data-testid="map-mission-banner"]')).toBeNull();

    const raidEl = container!.querySelector(
      `[data-testid="map-raid-notice-line-${hiddenNode!.id}"]`
    );
    expect(raidEl).not.toBeNull();
    expect(raidEl!.tagName).toBe('DIV');
    expect(
      container!.querySelector(`button[data-testid="map-raid-notice-line-${hiddenNode!.id}"]`)
    ).toBeNull();
  });

  it('(4) picker returns a name tagged for the node type and falls back without duplicates', () => {
    const sets = mapNamesData.sets as Record<
      string,
      {
        label: string;
        ally: string[];
        enemy: string[];
        neutral: string[];
        types?: Record<string, string[]>;
      }
    >;

    // Verify Starfront sets tag every single name in exactly one type
    for (const id of ['starfront_vn', 'starfront_intl'] as const) {
      const s = sets[id];
      const all = [...s.ally, ...s.enemy, ...s.neutral];
      const tagged = Object.values(s.types ?? {}).flat();
      expect(tagged).toHaveLength(all.length);
      expect(new Set(tagged).size).toBe(all.length);
      expect(new Set(tagged)).toEqual(new Set(all));
    }

    const starfrontVn = sets.starfront_vn;
    const tagByName = buildNameTagMap(starfrontVn);
    const used = new Set<string>();
    const pick1 = pickBaseNameForType({
      nameSet: starfrontVn,
      tagByName,
      poolOrder: ['ally', 'neutral', 'enemy'],
      baseType: 'shipyard',
      usedNames: used,
      rng: () => 0,
    });
    expect(tagByName.get(pick1)).toBe('shipyard');
    expect(starfrontVn.ally).toContain(pick1);
    used.add(pick1);

    // Exhaust all names on a synthetic small set to verify fallback + Roman numeral without duplicates
    const tinySet = {
      ally: ['Dock A', 'Port B'],
      neutral: ['Relay C'],
      enemy: ['Fort D'],
      types: {
        shipyard: ['Dock A'],
        colony: ['Port B'],
        relay: ['Relay C'],
        fortress: ['Fort D'],
      },
    };
    const tinyUsed = new Set<string>();
    const picks: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const next = pickBaseNameForType({
        nameSet: tinySet,
        poolOrder: ['ally', 'neutral', 'enemy'],
        baseType: 'shipyard',
        usedNames: tinyUsed,
        rng: () => 0,
      });
      expect(tinyUsed.has(next)).toBe(false);
      tinyUsed.add(next);
      picks.push(next);
    }
    expect(picks).toEqual([
      'Dock A',
      'Port B',
      'Relay C',
      'Fort D',
      'Dock A II',
      'Port B II',
    ]);
  });

  it('(5) same seed gives identical baseTypes, positions, factions, and lanes across name sets', () => {
    const ace = generateMapPack({
      nodeCount: 24,
      seed: 'SEED_INVARIANT_11',
      lang: 'vi',
      nameSetId: 'ace_online',
    });
    const vn = generateMapPack({
      nodeCount: 24,
      seed: 'SEED_INVARIANT_11',
      lang: 'vi',
      nameSetId: 'starfront_vn',
    });
    const intl = generateMapPack({
      nodeCount: 24,
      seed: 'SEED_INVARIANT_11',
      lang: 'vi',
      nameSetId: 'starfront_intl',
    });

    const shapeOf = (p: typeof ace) => ({
      bounds: p.bounds,
      lanes: p.lanes,
      nodes: p.nodes.map((n) => ({
        id: n.id,
        baseType: n.baseType,
        baseLevel: n.baseLevel,
        initialFaction: n.initialFaction,
        mapPos: n.mapPos,
      })),
    });

    expect(shapeOf(vn)).toEqual(shapeOf(ace));
    expect(shapeOf(intl)).toEqual(shapeOf(ace));
    expect(new Set(vn.nodes.map((n) => n.name)).size).toBe(24);
    expect(vn.nodes.map((n) => n.name)).not.toEqual(ace.nodes.map((n) => n.name));
  });
});
