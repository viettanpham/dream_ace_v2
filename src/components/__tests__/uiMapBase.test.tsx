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
import { getBattleOptions, pickDefaultBattle } from '../../engine/frontline';
import {
  getMusterView,
  sanitizeForceCommitConfig,
  sanitizeForceCommitMusterConfig,
} from '../../engine/forceCommit';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, Fleet } from '../../types/game';
import { MapView } from '../MapView';
import { MusterDialog } from '../MusterDialog';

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

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    score: 55,
    traits: [],
    fund: 5000,
    localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    garrison: { ready: 6, damagedUntil: [], restUntil: [] },
    support: { ready: 2, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [],
    missions: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeCmdrFleet(
  id: string,
  locationId: string,
  ready: number,
  status: Fleet['status'] = 'escort'
): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    kind: 'commander',
    flagship: 'cruiser',
    role: 'assault',
    status,
    locationId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };
}

function openBaseDialog(container: HTMLElement, sectorId: string): HTMLElement {
  const card = container.querySelector<HTMLButtonElement>(
    `[data-testid="map-list-card-${sectorId}"]`
  );
  if (card) {
    act(() => {
      card.click();
    });
  } else {
    const node = container.querySelector<SVGGElement>(
      `[data-testid="map-node-${sectorId}"]`
    );
    expect(node).not.toBeNull();
    act(() => {
      node!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
  const dialog = document.body.querySelector<HTMLElement>(
    '[data-testid="map-detail-panel"]'
  );
  expect(dialog).not.toBeNull();
  return dialog!;
}

describe('TASK UI-MAP-BASE — Base dialog radio battle rows & single sticky footer', () => {
  let container: HTMLDivElement;
  let root: Root;
  let origStartBattle: ReturnType<typeof useGameStore.getState>['startBattle'];
  let origJoinAutoRun: ReturnType<typeof useGameStore.getState>['joinAutoRun'];

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    setViewport(1280, 800);
    const s = useGameStore.getState();
    origStartBattle = s.startBattle;
    origJoinAutoRun = s.joinAutoRun;
    s.resetCampaign();
    useGameStore.getState().startCampaign('CmdrBase', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().setScreen('HANGAR');
    useGameStore.getState().setActiveTab('map');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    useGameStore.setState({
      startBattle: origStartBattle,
      joinAutoRun: origJoinAutoRun,
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('1) defaults to pickDefaultBattle, resets on base switch, falls back when selected vanishes, and distinguishes same-kind rows by sourceId', () => {
    const st0 = useGameStore.getState();
    const p0 = initBaseLife(
      JSON.parse(JSON.stringify(st0.pilot)),
      DEFAULT_BASE_LIFE_CONFIG
    );
    p0.baseStates.aegis_relay = {
      ...p0.baseStates.aegis_relay,
      faction: 'allied',
      underAttack: true,
      life: makeLife({
        missions: [
          {
            id: 'm_alpha',
            kind: 'tuan_tra',
            expiresDay: 20,
            rewardCredits: 400,
            rewardWp: 5,
          },
          {
            id: 'm_beta',
            kind: 'ho_tong',
            expiresDay: 20,
            rewardCredits: 600,
            rewardWp: 8,
          },
        ],
      }),
    };
    useGameStore.setState({ pilot: p0 });

    const expectedDefault = pickDefaultBattle(
      getBattleOptions(
        useGameStore.getState().pilot,
        'aegis_relay',
        useGameStore.getState().adminConfig
      )
    );
    expect(expectedDefault).toBe('defend');

    act(() => {
      root.render(createElement(MapView));
    });

    const dialog = openBaseDialog(container, 'aegis_relay');
    const defendRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-defend"]'
    )!;
    expect(defendRow.getAttribute('role')).toBe('radio');
    expect(defendRow.getAttribute('aria-checked')).toBe('true');

    // Two mission rows exist and are distinguished by data-source-id
    const missionRows = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        '[data-testid="map-option-row-mission"]'
      )
    );
    expect(missionRows).toHaveLength(2);
    expect(missionRows.map((r) => r.getAttribute('data-source-id'))).toEqual([
      'm_alpha',
      'm_beta',
    ]);

    // Select second mission row (m_beta)
    act(() => {
      missionRows[1].click();
    });
    expect(missionRows[0].getAttribute('aria-checked')).toBe('false');
    expect(missionRows[1].getAttribute('aria-checked')).toBe('true');
    expect(defendRow.getAttribute('aria-checked')).toBe('false');
    expect(
      dialog.querySelectorAll(
        '[data-testid^="map-option-preview-"]:not([data-testid^="map-option-preview-warn-"])'
      )
    ).toHaveLength(1);

    // If selected mission disappears, selection falls back to default (defend)
    act(() => {
      const cur = useGameStore.getState().pilot;
      useGameStore.setState({
        pilot: {
          ...cur,
          baseStates: {
            ...cur.baseStates,
            aegis_relay: {
              ...cur.baseStates.aegis_relay,
              life: {
                ...cur.baseStates.aegis_relay.life!,
                missions: [cur.baseStates.aegis_relay.life!.missions![0]],
              },
            },
          },
        },
      });
    });
    expect(
      dialog
        .querySelector('[data-testid="map-option-row-defend"]')
        ?.getAttribute('aria-checked')
    ).toBe('true');

    // Switching to another base (border_outpost) resets selection to that base's default (assault)
    const closeBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-dialog-close-btn"]'
    )!;
    act(() => {
      closeBtn.click();
    });
    const dialog2 = openBaseDialog(container, 'border_outpost');
    const assaultRow = dialog2.querySelector<HTMLElement>(
      '[data-testid="map-option-row-assault"]'
    )!;
    expect(assaultRow.getAttribute('aria-checked')).toBe('true');
  });

  it('2) picking another row (click or keyboard) launches that kind via the ONLY launch button in map-detail-panel', () => {
    const startBattleSpy = vi.fn();
    useGameStore.setState({ startBattle: startBattleSpy });

    act(() => {
      root.render(createElement(MapView));
    });

    const dialog = openBaseDialog(container, 'aegis_relay');

    // Zero inner map-option-deploy-* buttons, zero <button> inside rows, exactly ONE map-deploy-btn
    expect(
      dialog.querySelectorAll('[data-testid^="map-option-deploy-"]')
    ).toHaveLength(0);
    const rows = Array.from(
      dialog.querySelectorAll<HTMLElement>('[data-testid^="map-option-row-"]')
    );
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const row of rows) {
      expect(row.querySelectorAll('button')).toHaveLength(0);
    }
    expect(dialog.querySelectorAll('[data-testid="map-deploy-btn"]')).toHaveLength(
      1
    );

    const deployBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-deploy-btn"]'
    )!;
    expect(deployBtn.textContent).toContain('Xuất kích: Phòng thủ');

    // Use keyboard ArrowDown on defend row to select patrol row
    const defendRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-defend"]'
    )!;
    act(() => {
      defendRow.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })
      );
    });
    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    expect(patrolRow.getAttribute('aria-checked')).toBe('true');
    expect(deployBtn.textContent).toContain('Xuất kích: Tuần tra');

    // Footer button launches patrol
    act(() => {
      deployBtn.click();
    });
    expect(startBattleSpy).toHaveBeenCalledTimes(1);
    expect(startBattleSpy.mock.calls[0][0]).toBe('aegis_relay');
    expect(startBattleSpy.mock.calls[0][1]?.kind).toBe('patrol');
  });

  it('3) auto button appears only for selected auto-capable row, (i) is tap-only, header/summary text trimmed, and MusterDialog has no stray slash', () => {
    const st0 = useGameStore.getState();
    const p0 = initBaseLife(
      JSON.parse(JSON.stringify(st0.pilot)),
      DEFAULT_BASE_LIFE_CONFIG
    );
    p0.baseStates.aegis_relay = {
      ...p0.baseStates.aegis_relay,
      faction: 'allied',
      underAttack: true,
      life: makeLife(),
    };
    useGameStore.setState({
      pilot: p0,
      adminConfig: {
        ...st0.adminConfig,
        autoMissions: {
          ...DEFAULT_AUTO_MISSIONS_CONFIG,
          switchOn: true,
        },
      },
    });

    act(() => {
      root.render(createElement(MapView));
    });

    const dialog = openBaseDialog(container, 'aegis_relay');

    // Default selected is defend (does NOT support auto) -> no auto button in footer
    expect(
      dialog.querySelector('[data-testid^="map-option-auto-"]')
    ).toBeNull();
    // Selected row's enemy count holds map-enemy-estimate-value
    const defendRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-defend"]'
    )!;
    expect(
      defendRow.querySelector('[data-testid="map-enemy-estimate-value"]')
    ).not.toBeNull();

    // Select patrol (supports auto) -> auto button appears in footer & preview moves under patrol
    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    act(() => {
      patrolRow.click();
    });
    expect(
      dialog.querySelector('[data-testid="map-option-auto-patrol"]')
    ).not.toBeNull();
    expect(
      dialog.querySelector('[data-testid="map-option-preview-defend"]')
    ).toBeNull();
    expect(
      dialog.querySelector('[data-testid="map-option-preview-patrol"]')
    ).not.toBeNull();
    expect(
      patrolRow.querySelector('[data-testid="map-enemy-estimate-value"]')
    ).not.toBeNull();

    // Auto (i) does NOT open on mouseenter, opens only on tap/click
    const infoBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-option-auto-info-patrol"]'
    )!;
    expect(infoBtn).not.toBeNull();
    act(() => {
      infoBtn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    });
    expect(
      dialog.querySelector('[data-testid="map-option-auto-info-box-patrol"]')
    ).toBeNull();
    act(() => {
      infoBtn.click();
    });
    expect(
      dialog.querySelector('[data-testid="map-option-auto-info-box-patrol"]')
    ).not.toBeNull();

    // MusterDialog fleet line starts with "Sẵn " (no stray leading "/")
    const musterPilot = JSON.parse(JSON.stringify(useGameStore.getState().pilot));
    musterPilot.fleets = {
      ally: [makeCmdrFleet('fl_m1', 'aegis_relay', 8, 'escort')],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };
    act(() => {
      useGameStore.setState({ pilot: musterPilot });
    });
    const musterView = getMusterView(
      useGameStore.getState().pilot,
      'border_outpost',
      useGameStore.getState().adminConfig
    );
    expect(musterView.ok).toBe(true);
    const musterHost = document.createElement('div');
    document.body.appendChild(musterHost);
    const musterRoot = createRoot(musterHost);
    act(() => {
      musterRoot.render(
        createElement(MusterDialog, {
          open: true,
          targetSectorId: 'border_outpost',
          onCancel: () => {},
          onConfirm: () => {},
        })
      );
    });
    const musterDialogEl = document.body.querySelector(
      '[data-testid="muster-dialog"]'
    )!;
    expect(musterDialogEl).not.toBeNull();
    expect(musterDialogEl.textContent).toContain('Sẵn 8');
    expect(musterDialogEl.textContent).not.toContain('/ sẵn');
    act(() => {
      musterRoot.unmount();
    });
    musterHost.remove();
  });

  it('4) Commander GEAR stepper hides on assault when MusterDialog will open, shows when muster off or non-assault, and hides dead 0/0 controls when max=0', () => {
    const st0 = useGameStore.getState();
    const p0 = initBaseLife(
      JSON.parse(JSON.stringify(st0.pilot)),
      DEFAULT_BASE_LIFE_CONFIG
    );
    p0.baseStates.aegis_relay = {
      ...p0.baseStates.aegis_relay,
      faction: 'allied',
      underAttack: false,
      life: makeLife(),
    };
    p0.fleets = {
      ally: [makeCmdrFleet('fl_esc_1', 'aegis_relay', 5, 'escort')],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };
    const baseFc = sanitizeForceCommitConfig(st0.adminConfig.forceCommit);
    const startBattleSpy = vi.fn();
    useGameStore.setState({
      pilot: p0,
      startBattle: startBattleSpy,
      adminConfig: {
        ...st0.adminConfig,
        fleets: {
          ...DEFAULT_FLEETS_CONFIG,
          switchOn: true,
          commander: { ...DEFAULT_COMMANDER_FLEETS_CONFIG, switchOn: true },
        },
        forceCommit: {
          ...baseFc,
          switchOn: true,
          muster: {
            ...sanitizeForceCommitMusterConfig(baseFc.muster),
            dialogOn: true,
          },
        },
      },
    });

    act(() => {
      root.render(createElement(MapView));
    });

    // Assault with muster ON: stepper hidden, footer click opens MusterDialog (does not call startBattle directly)
    const assaultDialog = openBaseDialog(container, 'border_outpost');
    expect(
      assaultDialog.querySelector('[data-testid="map-option-escort-row-assault"]')
    ).toBeNull();
    act(() => {
      assaultDialog
        .querySelector<HTMLButtonElement>('[data-testid="map-deploy-btn"]')!
        .click();
    });
    expect(startBattleSpy).not.toHaveBeenCalled();
    expect(
      document.body.querySelector('[data-testid="muster-dialog"]')
    ).not.toBeNull();

    // Cancel muster and turn muster dialog OFF -> stepper shows on assault
    act(() => {
      document.body
        .querySelector<HTMLButtonElement>('[data-testid="muster-cancel-btn"]')!
        .click();
      useGameStore.setState((s) => {
        const fc = sanitizeForceCommitConfig(s.adminConfig.forceCommit);
        return {
          adminConfig: {
            ...s.adminConfig,
            forceCommit: {
              ...fc,
              switchOn: true,
              muster: {
                ...sanitizeForceCommitMusterConfig(fc.muster),
                dialogOn: false,
              },
            },
          },
        };
      });
    });
    const assaultDialogNoMuster = openBaseDialog(container, 'border_outpost');
    expect(
      assaultDialogNoMuster.querySelector(
        '[data-testid="map-option-escort-row-assault"]'
      )
    ).not.toBeNull();
    act(() => {
      assaultDialogNoMuster
        .querySelector<HTMLButtonElement>('[data-testid="map-dialog-close-btn"]')!
        .click();
    });

    // Patrol when ready escort exists but rowMax === 0 (battle ceiling full & commander elsewhere):
    // shows one-line reason ONLY, NO dead 0 / 0 controls or input
    const pZero = JSON.parse(JSON.stringify(useGameStore.getState().pilot));
    const otherSector =
      SECTORS_CATALOG.find(
        (s) => s.id !== 'aegis_relay' && pZero.baseStates[s.id]
      )?.id ?? 'border_outpost';
    pZero.lastBattleSectorId = otherSector;
    pZero.fleets = {
      ally: [makeCmdrFleet('fl_esc_full', otherSector, 5, 'escort')],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };
    act(() => {
      useGameStore.setState((s) => ({
        pilot: pZero,
        adminConfig: {
          ...s.adminConfig,
          maxUnitsPerSide: 1,
          battleSizeOverride: 1,
        },
      }));
    });
    const patrolDialog = openBaseDialog(container, 'aegis_relay');
    const zeroRow = patrolDialog.querySelector(
      '[data-testid="map-option-escort-row-patrol"]'
    );
    expect(zeroRow).not.toBeNull();
    expect(
      zeroRow!.querySelector('[data-testid="map-option-escort-input-patrol"]')
    ).toBeNull();
    expect(
      zeroRow!.querySelector('[data-testid="map-option-escort-inc-patrol"]')
    ).toBeNull();
    expect(zeroRow!.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('5) joining a running auto mission shows running tag, hides secondary auto button, and footer calls joinAutoRun', () => {
    const joinSpy = vi.fn(() => true);
    const st0 = useGameStore.getState();
    const p0 = initBaseLife(
      JSON.parse(JSON.stringify(st0.pilot)),
      DEFAULT_BASE_LIFE_CONFIG
    );
    p0.baseStates.aegis_relay = {
      ...p0.baseStates.aegis_relay,
      faction: 'allied',
      underAttack: false,
      life: makeLife(),
    };
    p0.autoRuns = [
      {
        id: 'ar_join_1',
        sectorId: 'aegis_relay',
        faction: 'allied',
        kind: 'patrol',
        sourceId: null,
        forceRef: 'ref_join',
        committedGroups: [
          { group: 'patrol', regularCount: 4, spareCount: 0, total: 4 },
        ],
        ourStart: 4,
        enemyStart: 4,
        enemyLevel: 2,
        rewardMult: 1,
        won: false,
        ourTotalLosses: 0,
        enemyTotalLosses: 1,
        round: 2,
        rounds: 5,
        hoursPerRound: 2,
        startedAtWorldDay: 1,
        nextRoundWorldDay: 2,
        ourLeft: 4,
        enemyLeft: 3,
        startedDay: 1,
      },
    ];
    useGameStore.setState({
      pilot: p0,
      joinAutoRun: joinSpy,
    });

    act(() => {
      root.render(createElement(MapView));
    });

    const dialog = openBaseDialog(container, 'aegis_relay');
    const patrolRow = dialog.querySelector<HTMLElement>(
      '[data-testid="map-option-row-patrol"]'
    )!;
    expect(patrolRow.getAttribute('aria-checked')).toBe('true');
    expect(
      patrolRow.querySelector('[data-testid="map-option-auto-running-patrol"]')
    ).not.toBeNull();
    // Secondary auto button hidden when already running
    expect(
      dialog.querySelector('[data-testid="map-option-auto-patrol"]')
    ).toBeNull();

    const deployBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-testid="map-deploy-btn"]'
    )!;
    expect(deployBtn.textContent).toContain('Tham chiến: Tuần tra');

    act(() => {
      deployBtn.click();
    });
    expect(joinSpy).toHaveBeenCalledTimes(1);
    expect(joinSpy).toHaveBeenCalledWith('ar_join_1');
  });
});
