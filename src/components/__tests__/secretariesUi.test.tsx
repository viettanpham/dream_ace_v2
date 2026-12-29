// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import {
  createInitialPilotAdmiralsState,
  LEGENDARY_ADMIRALS,
  resolveAdmiralById,
} from '../../engine/admirals';
import { initBaseLife } from '../../engine/baseLife';
import {
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { createFreshCampaignState } from '../../engine/migration';
import {
  appointSecretary,
  DEFAULT_SECRETARIES_CONFIG,
} from '../../engine/secretaries';
import { computeRoute } from '../../engine/travel';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { CommandCmdrDispatch } from '../command/CommandCmdrDispatch';
import { CommandCmdrOfficerDialog } from '../command/CommandCmdrOfficerDialog';
import { CommandCmdrTab } from '../command/CommandCmdrTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let baseLangSnapshot: 'vi' | 'en' = 'vi';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeCmdrFleet(
  id: string,
  name: string,
  locationId: string,
  ready: number,
  admiralId: string,
  viceId?: string
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: Math.max(30, ready),
    flagship: 'cruiser',
    role: 'defend',
    status: 'at_base',
    locationId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId,
    command: {
      vices: [viceId ?? null, null],
      officers: [null, null],
      reserve: [],
    },
  };
}

function makeFixture(): {
  pilot: PilotAccount;
  admin: AdminConfig;
  cmdrFleet1: Fleet;
  cmdrFleet2: Fleet;
  officer1Id: string;
  officer2Id: string;
  capitalId: string;
  twoDayTargetId: string;
} {
  const fresh = createFreshCampaignState();
  const fleetsCfg = sanitizeFleetsConfig({
    switchOn: true,
    commander: sanitizeCommanderFleetsConfig({
      switchOn: true,
      escortMin: 0,
    }),
  });
  const admin: AdminConfig = {
    ...fresh.adminConfig,
    fleets: fleetsCfg,
    secretaries: clone(DEFAULT_SECRETARIES_CONFIG),
  };

  let pilot: PilotAccount = {
    ...fresh.pilot,
    worldClock: {
      ...(fresh.pilot.worldClock ?? {
        worldDay: 10,
        lastTickAt: null,
        speedMode: 'normal',
        secondsPerDay: 300,
        paused: false,
      }),
      worldDay: 10,
    },
  };
  pilot = initBaseLife(pilot, admin.baseLife, undefined, 'sec-ui-seed', 0);

  const capitalId =
    getCapitalSectorIdForFaction(pilot, 'ally') ?? 'iron_citadel';
  const nextBaseStates = { ...pilot.baseStates };
  for (const node of getMapNodes()) {
    if (nextBaseStates[node.id]) {
      nextBaseStates[node.id] = {
        ...nextBaseStates[node.id],
        faction: 'allied',
        underAttack: false,
      };
    }
  }
  pilot = { ...pilot, baseStates: nextBaseStates };

  const officer1Id = LEGENDARY_ADMIRALS[0].id;
  const officer2Id = LEGENDARY_ADMIRALS[1].id;
  const vice1Id = LEGENDARY_ADMIRALS[2].id;

  const cmdrFleet1 = makeCmdrFleet(
    'cmdr_ui_1',
    'CMDR-001',
    capitalId,
    12,
    officer1Id,
    vice1Id
  );
  const cmdrFleet2 = makeCmdrFleet(
    'cmdr_ui_2',
    'CMDR-002',
    capitalId,
    10,
    officer2Id
  );

  const admState = createInitialPilotAdmiralsState();
  admState.legendary[officer1Id] = { fleetId: cmdrFleet1.id };
  admState.legendary[vice1Id] = { fleetId: cmdrFleet1.id };
  admState.legendary[officer2Id] = { fleetId: cmdrFleet2.id };

  pilot = {
    ...pilot,
    admirals: admState,
    fleets: {
      ...(pilot.fleets ?? {
        ally: [],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      }),
      ally: [cmdrFleet1, cmdrFleet2],
      enemy: [],
    },
    secretaries: [],
  };

  // Find a base that is exactly 2 travel days (48h) away from capitalId
  let twoDayTargetId = '';
  for (const node of getMapNodes()) {
    if (node.id === capitalId) continue;
    const route = computeRoute(pilot, 'ally', capitalId, node.id, cmdrFleet1, admin);
    if (route && route.totalDays === 2) {
      twoDayTargetId = node.id;
      break;
    }
  }
  if (!twoDayTargetId) {
    throw new Error('Could not find a 2-day allied target from capital');
  }

  return {
    pilot,
    admin,
    cmdrFleet1,
    cmdrFleet2,
    officer1Id,
    officer2Id,
    capitalId,
    twoDayTargetId,
  };
}

function mountIntoStore(pilot: PilotAccount, admin: AdminConfig) {
  useGameStore.setState({
    pilot,
    adminConfig: admin,
    language: 'vi',
  });
}

beforeEach(() => {
  const st = useGameStore.getState();
  basePilotSnapshot = st.pilot ? clone(st.pilot) : null;
  baseAdminSnapshot = st.adminConfig ? clone(st.adminConfig) : null;
  baseLangSnapshot = st.language;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
  root = null;
  useGameStore.setState({
    pilot: basePilotSnapshot ?? undefined,
    adminConfig: baseAdminSnapshot ?? useGameStore.getState().adminConfig,
    language: baseLangSnapshot,
  });
});

describe('SEC-ALL PART B — Secretary UI', () => {
  it('1. appoints a secretary from CommandCmdrOfficerDialog and persists to store', () => {
    const { pilot, admin, cmdrFleet1, officer1Id } = makeFixture();
    mountIntoStore(pilot, admin);

    const resolved = resolveAdmiralById(pilot, officer1Id, admin.admirals);
    expect(resolved).toBeTruthy();

    function Harness() {
      const livePilot = useGameStore((s) => s.pilot) ?? pilot;
      const liveAdmin = useGameStore((s) => s.adminConfig);
      const liveFleet =
        livePilot.fleets?.ally.find((f) => f.id === cmdrFleet1.id) ??
        cmdrFleet1;
      return createElement(CommandCmdrOfficerDialog, {
        resolved: resolved!,
        rankLabel: 'Hạm trưởng',
        rankPct: 100,
        isOfficerSeat: false,
        inactiveOfficerOnMain: false,
        inTransit: false,
        onClose: () => {},
        pilot: livePilot,
        adminConfig: liveAdmin,
        fleet: liveFleet,
        seatRank: 'captain',
        seatIndex: 0,
      });
    }

    act(() => {
      root!.render(createElement(Harness));
    });

    const section = document.body.querySelector(
      '[data-testid="cmdr-officer-secretary-section"]'
    );
    expect(section).toBeTruthy();
    expect(section?.textContent).toContain('Chức kiêm');

    const appointBtn = document.body.querySelector(
      '[data-testid="sec-officer-appoint-btn"]'
    ) as HTMLButtonElement | null;
    expect(appointBtn).toBeTruthy();
    expect(appointBtn?.textContent).toContain('Bổ nhiệm thư ký');

    act(() => {
      appointBtn!.click();
    });

    const l3Btn = document.body.querySelector(
      '[data-testid="sec-pick-level-L3"]'
    ) as HTMLButtonElement | null;
    expect(l3Btn).toBeTruthy();
    expect(l3Btn?.textContent).toContain('Thư ký Commander');
    expect(l3Btn?.textContent).toContain('0/5');

    act(() => {
      l3Btn!.click();
    });

    const updatedPilot = useGameStore.getState().pilot!;
    expect(updatedPilot.secretaries).toHaveLength(1);
    expect(updatedPilot.secretaries?.[0]).toMatchObject({
      admiralId: officer1Id,
      levelId: 'L3',
      posting: 'with_fleet',
    });

    const currentRole = document.body.querySelector(
      '[data-testid="sec-officer-current-role"]'
    );
    expect(currentRole?.textContent).toContain('Thư ký Commander');
    expect(currentRole?.textContent).toContain('Đi cùng hạm đội');
    expect(
      document.body.querySelector('[data-testid="sec-officer-posting-btn"]')
    ).toBeTruthy();
    expect(
      document.body.querySelector('[data-testid="sec-officer-dismiss-btn"]')
    ).toBeTruthy();
  });

  it('2. refuses appointment when level max is reached and explains in words', () => {
    const {
      pilot: rawPilot,
      admin,
      cmdrFleet2,
      officer1Id,
      officer2Id,
    } = makeFixture();
    admin.secretaries!.levels = admin.secretaries!.levels.map((l) =>
      l.id === 'L3' ? { ...l, max: 1 } : l
    );
    const firstRes = appointSecretary(rawPilot, officer1Id, 'L3', admin);
    expect(firstRes.ok).toBe(true);
    const pilot = firstRes.pilot;
    mountIntoStore(pilot, admin);

    const resolved2 = resolveAdmiralById(pilot, officer2Id, admin.admirals);
    expect(resolved2).toBeTruthy();

    act(() => {
      root!.render(
        createElement(CommandCmdrOfficerDialog, {
          resolved: resolved2!,
          rankLabel: 'Hạm trưởng',
          rankPct: 100,
          isOfficerSeat: false,
          inactiveOfficerOnMain: false,
          inTransit: false,
          onClose: () => {},
          pilot,
          adminConfig: admin,
          fleet: cmdrFleet2,
          seatRank: 'captain',
          seatIndex: 0,
        })
      );
    });

    const appointBtn = document.body.querySelector(
      '[data-testid="sec-officer-appoint-btn"]'
    ) as HTMLButtonElement | null;
    act(() => {
      appointBtn!.click();
    });

    const l3Btn = document.body.querySelector(
      '[data-testid="sec-pick-level-L3"]'
    ) as HTMLButtonElement | null;
    expect(l3Btn).toBeTruthy();
    expect(l3Btn?.textContent).toContain('1/1');

    act(() => {
      l3Btn!.click();
    });

    const errEl = document.body.querySelector(
      '[data-testid="sec-officer-err"]'
    );
    expect(errEl).toBeTruthy();
    expect(errEl?.textContent).toContain('1/1');
    expect(errEl?.textContent).toContain('Thư ký Commander');
    expect(useGameStore.getState().pilot?.secretaries).toHaveLength(1);
  });

  it('3. shows Secretaries block in CommandCmdrTab with usage counts, fleet, posting, and [Xem] opens officer dialog', () => {
    const { pilot: rawPilot, admin, cmdrFleet1, officer1Id } = makeFixture();
    const res = appointSecretary(rawPilot, officer1Id, 'L3', admin);
    expect(res.ok).toBe(true);
    const pilot = res.pilot;
    mountIntoStore(pilot, admin);

    act(() => {
      root!.render(createElement(CommandCmdrTab));
    });

    const secBlock = container!.querySelector(
      '[data-testid="cmdr-secretaries-block"]'
    );
    expect(secBlock).toBeTruthy();
    expect(secBlock?.textContent).toContain('Thư ký');

    const l3Usage = container!.querySelector(
      '[data-testid="cmdr-sec-usage-L3"]'
    );
    expect(l3Usage?.textContent).toContain('1/5');

    const row = container!.querySelector(
      `[data-testid="cmdr-sec-row-${officer1Id}"]`
    );
    expect(row).toBeTruthy();
    expect(row?.textContent).toContain('Thư ký Commander');
    expect(row?.textContent).toContain(cmdrFleet1.name);
    expect(row?.textContent).toContain('Đi cùng hạm đội');

    const viewBtn = container!.querySelector(
      `[data-testid="cmdr-sec-view-${officer1Id}"]`
    ) as HTMLButtonElement | null;
    expect(viewBtn).toBeTruthy();
    expect(viewBtn?.textContent).toContain('Xem');

    act(() => {
      viewBtn!.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="cmdr-officer-dialog"]'
    );
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Thư ký Commander');
  });

  it('4. displays travel hours with secretary savings on the dispatch screen', () => {
    const {
      pilot: rawPilot,
      admin,
      cmdrFleet1,
      officer1Id,
      twoDayTargetId,
    } = makeFixture();
    const res = appointSecretary(rawPilot, officer1Id, 'L3', admin);
    expect(res.ok).toBe(true);
    const pilot = res.pilot;
    mountIntoStore(pilot, admin);

    // 2 travel days (48h) with default L3 secretary:
    // saves max(20% of 48 = 9.6, 18) = 18h -> arrives in 30h.
    act(() => {
      root!.render(
        createElement(CommandCmdrDispatch, {
          pilot,
          adminConfig: admin,
          worldDay: 10,
          sortedDispatchBases: [
            {
              id: twoDayTargetId,
              underAttack: false,
              hasPirate: false,
              travelDays: 2,
            },
          ],
          initialTargetId: twoDayTargetId,
          onClose: () => {},
          onDispatched: () => {},
        })
      );
    });

    const etaEl = container!.querySelector(
      `[data-testid="cmdr-tf-eta-${cmdrFleet1.id}"]`
    );
    expect(etaEl).toBeTruthy();
    expect(etaEl?.textContent).toContain('tới sau 30 giờ (thư ký giảm 18 giờ)');
  });
});
