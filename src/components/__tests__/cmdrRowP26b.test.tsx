// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SECTORS_CATALOG } from '../../data/maps';
import { DEFAULT_AUTO_MISSIONS_CONFIG } from '../../engine/autoMissions';
import { initBaseLife } from '../../engine/baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import { getSectorName } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function cloneObj<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeEscortFleet(id: string, locationId: string, ready: number): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    kind: 'commander',
    flagship: 'cruiser',
    role: 'assault',
    status: 'escort',
    locationId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = cloneObj(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneObj(useGameStore.getState().adminConfig);
  }

  const admin = cloneObj(baseAdminSnapshot);
  admin.fleets = {
    ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      ...(admin.fleets?.commander ?? {}),
      switchOn: true,
    },
  };
  admin.autoMissions = {
    ...DEFAULT_AUTO_MISSIONS_CONFIG,
    ...(admin.autoMissions ?? {}),
    switchOn: true,
    baseLeadGear: 1,
  };

  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'map',
    pilot: cloneObj(basePilotSnapshot),
    adminConfig: admin,
  });

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('P2-6b ITEM 0 — Clearer Commander fleet row on base missions', () => {
  it('1) mission with auto fleet 0 because commander is elsewhere shows both separate lines and the reason with both base names', () => {
    const otherBase =
      SECTORS_CATALOG.find((s) => s.initialFaction === 'allied') ??
      SECTORS_CATALOG[0];
    const thisBase =
      SECTORS_CATALOG.find((s) => s.id !== otherBase.id) ?? SECTORS_CATALOG[1];
    expect(otherBase).toBeDefined();
    expect(thisBase).toBeDefined();

    const state = useGameStore.getState();
    const p = initBaseLife(cloneObj(state.pilot), DEFAULT_BASE_LIFE_CONFIG);
    const otherBs = p.baseStates[otherBase.id]!;
    const bs = p.baseStates[thisBase.id]!;
    const life = cloneObj(bs.life!);
    life.garrison = { ready: 6, damagedUntil: [], restUntil: [] };
    p.lastBattleSectorId = otherBase.id;
    p.baseStates[otherBase.id] = {
      ...otherBs,
      faction: 'allied',
    };
    p.baseStates[thisBase.id] = {
      ...bs,
      faction: 'allied',
      life,
    };
    p.pirateIncidents = [
      {
        id: 'pir_p26b_ui',
        nodeId: thisBase.id,
        size: 6,
        createdMonth: 1,
        expiresMonth: 3,
      },
    ];
    // Ready escort fleet exists, but commander is at otherBase and no fleet is posted at thisBase
    p.fleets = {
      ally: [makeEscortFleet('fl_escort_elsewhere', otherBase.id, 4)],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    useGameStore.setState({
      selectedSectorId: thisBase.id,
      pilot: p,
    });

    act(() => {
      root!.render(createElement(MapView));
    });

    act(() => {
      container!
        .querySelector<SVGGElement>(`[data-testid="map-node-${thisBase.id}"]`)!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    act(() => {
      patrolRow.click();
    });

    const manualLine = dialog.querySelector(
      '[data-testid="map-option-escort-live-manual-patrol"]'
    );
    const autoLine = dialog.querySelector(
      '[data-testid="map-option-escort-live-auto-patrol"]'
    );
    const reasonLine = dialog.querySelector(
      '[data-testid="map-option-escort-auto-reason-patrol"]'
    );

    expect(manualLine).not.toBeNull();
    expect(autoLine).not.toBeNull();
    expect(reasonLine).not.toBeNull();

    // Two separate elements, never joined on one line
    expect(manualLine!.textContent).toContain('Đánh tay:');
    expect(manualLine!.textContent).not.toContain('Tự điều quân:');
    expect(autoLine!.textContent).toContain('Tự điều quân:');
    expect(autoLine!.textContent).toContain('hạm 0');
    expect(autoLine!.textContent).not.toContain('Đánh tay:');

    const otherName = getSectorName('vi', otherBase.id);
    const thisName = getSectorName('vi', thisBase.id);
    expect(reasonLine!.textContent).toContain(`Chỉ huy đang ở ${otherName}`);
    expect(reasonLine!.textContent).toContain(
      `Đánh 1 trận tại ${thisName} để đóng quân, hạm hộ vệ mới tham chiến được (hạm hộ vệ sẵn sàng: 4 GEAR)`
    );
  });
});
