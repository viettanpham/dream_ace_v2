// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SECTORS_CATALOG } from '../../data/maps';
import {
  DEFAULT_AUTO_MISSIONS_CONFIG,
  finalizeAutoMissionRun,
  startAutoMissionRun,
} from '../../engine/autoMissions';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import { initBaseLife } from '../../engine/baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { sanitizeForceCommitConfig } from '../../engine/forceCommit';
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
let origStartBattle: ReturnType<typeof useGameStore.getState>['startBattle'] | null = null;
let origStartAutoRun: ReturnType<typeof useGameStore.getState>['startAutoRun'] | null = null;

function cloneObj<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCmdrFleet(
  id: string,
  sectorId: string,
  ready: number,
  status: Fleet['status'] = 'at_base'
): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    kind: 'commander',
    flagship: 'cruiser',
    role: 'assault',
    status,
    locationId: sectorId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };
}

function buildAutoSetup(opts: {
  basePatrolReady: number;
  cmdrReady: number;
  baseLeadGear?: number;
}) {
  const sector =
    SECTORS_CATALOG.find(
      (s) => s.initialFaction === 'allied' && s.baseType !== 'capital'
    ) ?? SECTORS_CATALOG.find((s) => s.initialFaction === 'allied')!;
  const sectorId = sector.id;
  const pilot0 = initBaseLife(
    cloneObj(useGameStore.getState().pilot),
    DEFAULT_BASE_LIFE_CONFIG
  );
  const life = cloneObj(pilot0.baseStates[sectorId]!.life!);
  life.score = 50;
  life.buildings = [];
  life.localSquad = { ready: 0, damagedUntil: [], restUntil: [] };
  life.garrison = { ready: opts.basePatrolReady, damagedUntil: [], restUntil: [] };
  life.support = { ready: 0, damagedUntil: [], restUntil: [] };
  life.patrolSquad = { ready: 0, damagedUntil: [], restUntil: [] };

  const adminConfig: AdminConfig = {
    ...cloneObj(useGameStore.getState().adminConfig),
    gearRecovery: {
      ...(useGameStore.getState().adminConfig.gearRecovery ?? {}),
      switchOn: false,
    } as AdminConfig['gearRecovery'],
    baseLife: {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: {
        ...DEFAULT_BASE_LIFE_CONFIG.switches,
        security: false,
      },
    },
    autoMissions: {
      ...DEFAULT_AUTO_MISSIONS_CONFIG,
      switchOn: true,
      baseLeadGear: opts.baseLeadGear ?? 1,
    },
    forceCommit: {
      ...sanitizeForceCommitConfig(useGameStore.getState().adminConfig.forceCommit),
      rowBudget: 200,
      rows: {
        local: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        garrison: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
        orbital: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        patrol: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
        fleet: { defend: 0, assault: 0, patrol: 0, pirate: 0 },
      },
    },
    fleets: {
      ...DEFAULT_FLEETS_CONFIG,
      switchOn: true,
      commander: {
        ...DEFAULT_COMMANDER_FLEETS_CONFIG,
        switchOn: true,
      },
    },
  };

  const pilot: PilotAccount = {
    ...pilot0,
    lastBattleSectorId: sectorId,
    nationForceCommit: undefined,
    nationPolicies: undefined,
    baseStates: {
      ...pilot0.baseStates,
      [sectorId]: {
        ...(pilot0.baseStates[sectorId] ?? {
          sectorId,
          faction: 'allied',
          underAttack: false,
          lastEventAt: 0,
        }),
        faction: 'allied',
        underAttack: false,
        keepHomePct: 0,
        forceCommit: undefined,
        life,
      },
    },
    fleets: {
      ally:
        opts.cmdrReady > 0
          ? [makeCmdrFleet('fl_cmdr_1', sectorId, opts.cmdrReady, 'at_base')]
          : [],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
    pirateIncidents: [
      {
        id: 'pir_p25_1',
        nodeId: sectorId,
        size: 8,
        createdMonth: 1,
        expiresMonth: 3,
      },
    ],
  };

  return { pilot, sectorId, adminConfig };
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = cloneObj(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneObj(useGameStore.getState().adminConfig);
  }
  if (!origStartBattle) {
    origStartBattle = useGameStore.getState().startBattle;
  }
  if (!origStartAutoRun) {
    origStartAutoRun = useGameStore.getState().startAutoRun;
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
    startBattle: origStartBattle,
    startAutoRun: origStartAutoRun,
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

describe('P2-5 ITEM 0 — Commander GEAR on EVERY base mission', () => {
  it('(1) auto run of size 8 with enough fleets = base 1 + commander 7 and pays commander reward share', () => {
    const { pilot, sectorId, adminConfig } = buildAutoSetup({
      basePatrolReady: 8,
      cmdrReady: 12,
      baseLeadGear: 1,
    });
    const started = startAutoMissionRun(
      pilot,
      { kind: 'pirate', sectorId, sourceId: 'pir_p25_1', sizeOverride: 8 },
      adminConfig,
      makeSeededRng(11),
      { worldDayFloat: 5 }
    );
    expect(started.ok).toBe(true);
    expect(started.run!.ourStart).toBe(8);
    expect(
      started.run!.committedGroups.reduce((sum, g) => sum + g.total, 0)
    ).toBe(1);
    expect(started.run!.cmdrGearSent).toBe(7);

    // Finalizing a winning run credits commander wallet share for the 7/8 sent
    const forcedWinRun = { ...started.run!, won: true };
    const beforeCr = started.pilot.credits;
    const finalized = finalizeAutoMissionRun(
      started.pilot,
      forcedWinRun,
      10,
      adminConfig,
      makeSeededRng(12)
    );
    expect(finalized.pilot.credits).toBeGreaterThan(beforeCr);
  });

  it('(2) commander only 4 ready and no other fleet = base 4 + commander 4', () => {
    const { pilot, sectorId, adminConfig } = buildAutoSetup({
      basePatrolReady: 8,
      cmdrReady: 4,
      baseLeadGear: 1,
    });
    const started = startAutoMissionRun(
      pilot,
      { kind: 'pirate', sectorId, sourceId: 'pir_p25_1', sizeOverride: 8 },
      adminConfig,
      makeSeededRng(21),
      { worldDayFloat: 5 }
    );
    expect(started.ok).toBe(true);
    expect(started.run!.ourStart).toBe(8);
    expect(
      started.run!.committedGroups.reduce((sum, g) => sum + g.total, 0)
    ).toBe(4);
    expect(started.run!.cmdrGearSent).toBe(4);
  });

  it('(3) typed cmdrPick 2 is respected by the auto run (base 6 + commander 2)', () => {
    const { pilot, sectorId, adminConfig } = buildAutoSetup({
      basePatrolReady: 8,
      cmdrReady: 12,
      baseLeadGear: 1,
    });
    const started = startAutoMissionRun(
      pilot,
      { kind: 'pirate', sectorId, sourceId: 'pir_p25_1', sizeOverride: 8 },
      adminConfig,
      makeSeededRng(31),
      { worldDayFloat: 5, cmdrPick: 2 }
    );
    expect(started.ok).toBe(true);
    expect(started.run!.ourStart).toBe(8);
    expect(
      started.run!.committedGroups.reduce((sum, g) => sum + g.total, 0)
    ).toBe(6);
    expect(started.run!.cmdrGearSent).toBe(2);
  });

  it('(4) every mission option of a base renders the commander row with controls and breakdown line', () => {
    const state = useGameStore.getState();
    const alliedSector = SECTORS_CATALOG.find(
      (s) => s.initialFaction === 'allied'
    )!;
    const sectorId = alliedSector.id;
    const p = initBaseLife(cloneObj(state.pilot), DEFAULT_BASE_LIFE_CONFIG);
    const bs = p.baseStates[sectorId];
    const life = cloneObj(bs!.life!);
    life.garrison = { ready: 6, damagedUntil: [], restUntil: [] };
    life.missions = [
      {
        id: 'm_p25_clear',
        kind: 'tuan_tra',
        expiresDay: 30,
        rewardCredits: 1000,
        rewardWp: 2,
      },
      {
        id: 'm_p25_escort',
        kind: 'ho_tong',
        expiresDay: 30,
        rewardCredits: 1000,
        rewardWp: 2,
      },
    ];
    p.lastBattleSectorId = sectorId;
    p.baseStates[sectorId] = {
      ...(bs ?? {
        sectorId,
        faction: 'allied',
        underAttack: false,
        lastEventAt: 0,
      }),
      faction: 'allied',
      life,
    };
    p.pirateIncidents = [
      {
        id: 'pir_ui_p25',
        nodeId: sectorId,
        size: 6,
        createdMonth: 1,
        expiresMonth: 3,
      },
    ];
    p.fleets = {
      ally: [
        makeCmdrFleet('fl_posted', sectorId, 5, 'at_base'),
        makeCmdrFleet('fl_escort', sectorId, 3, 'escort'),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    const startAutoSpy = vi.fn().mockReturnValue({ ok: true });
    useGameStore.setState({
      selectedSectorId: sectorId,
      pilot: p,
      startAutoRun: startAutoSpy as unknown as ReturnType<
        typeof useGameStore.getState
      >['startAutoRun'],
    });

    act(() => {
      root!.render(createElement(MapView));
    });

    act(() => {
      container!
        .querySelector<SVGGElement>(`[data-testid="map-node-${sectorId}"]`)!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;
    const optionRows = Array.from(
      dialog.querySelectorAll<HTMLElement>('[data-testid^="map-option-row-"]')
    );
    expect(optionRows.length).toBeGreaterThanOrEqual(3);

    // Selecting each option shows its Commander GEAR row inside its details with Min, -, input, +, Max, Default and live breakdown text
    optionRows.forEach((optRow) => {
      act(() => {
        optRow.click();
      });
      const escortRows = dialog.querySelectorAll(
        '[data-testid^="map-option-escort-row-"]'
      );
      expect(escortRows.length).toBe(1);
      const row = escortRows[0];
      expect(row.querySelector('[data-testid^="map-option-escort-min-"]')).not.toBeNull();
      expect(row.querySelector('[data-testid^="map-option-escort-dec-"]')).not.toBeNull();
      expect(row.querySelector('[data-testid^="map-option-escort-input-"]')).not.toBeNull();
      expect(row.querySelector('[data-testid^="map-option-escort-inc-"]')).not.toBeNull();
      expect(row.querySelector('[data-testid^="map-option-escort-max-"]')).not.toBeNull();
      expect(row.querySelector('[data-testid^="map-option-escort-default-"]')).not.toBeNull();
      const liveText =
        row.querySelector('[data-testid^="map-option-escort-live-"]')?.textContent ?? '';
      expect(liveText.toLowerCase()).toContain('căn cứ');
      expect(liveText.toLowerCase()).toContain('hạm');
    });
  });
});
