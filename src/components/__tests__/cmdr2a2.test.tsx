// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SECTORS_CATALOG } from '../../data/maps';
import '../../engine/commanderFleets';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
} from '../../engine/fleets';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, NationInboxItem, PilotAccount } from '../../types/game';
import { CommanderFleetsAdminBlock } from '../admin/CommanderFleetsAdminBlock';
import { CommandInboxTab } from '../command/CommandInboxTab';
import { getBaseForceBadges, getFleetForceKind } from '../mapForcesBadges';
import { MapView } from '../MapView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let origStartBattle: ReturnType<typeof useGameStore.getState>['startBattle'] | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeTestFleet(
  id: string,
  gear: number,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name: `VSS-${id}`,
    faction: 'ally',
    flagship: 'cruiser',
    role: 'assault',
    status: 'at_base',
    locationId: 'iron_citadel',
    pool: { ready: gear, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
  window.localStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  if (!origStartBattle) {
    origStartBattle = useGameStore.getState().startBattle;
  }

  const admin = cloneAdmin(baseAdminSnapshot);
  admin.fleets = {
    ...(admin.fleets ?? DEFAULT_FLEETS_CONFIG),
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      ...(admin.fleets?.commander ?? {}),
      switchOn: true,
    },
  };

  useGameStore.setState({
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'map',
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: admin,
    startBattle: origStartBattle,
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
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  if (basePilotSnapshot) {
    useGameStore.setState({ pilot: clonePilot(basePilotSnapshot) });
  }
  if (baseAdminSnapshot) {
    useGameStore.setState({ adminConfig: cloneAdmin(baseAdminSnapshot) });
  }
  if (origStartBattle) {
    useGameStore.setState({ startBattle: origStartBattle });
  }
  window.localStorage.clear();
});

describe('TASK CMDR-2a2 — Rest of VSS Commander UI', () => {
  it('1) an Admin field saves and its live example updates', () => {
    const t: Parameters<typeof CommanderFleetsAdminBlock>[0]['t'] = (
      key,
      params
    ) => translate('vi', key, params);
    let currentAdmin = cloneAdmin(useGameStore.getState().adminConfig);
    const adminUpdateConfig = vi.fn((patch: Partial<AdminConfig>) => {
      currentAdmin = {
        ...currentAdmin,
        ...patch,
      };
    });

    const renderBlock = () => {
      act(() => {
        root!.render(
          createElement(CommanderFleetsAdminBlock, {
            adminConfig: currentAdmin,
            adminUpdateConfig,
            t,
          })
        );
      });
    };

    renderBlock();
    const input = container!.querySelector(
      '[data-testid="admin-cmdr-upkeep-rate"]'
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();

    const beforeEx =
      container!.querySelector('[data-testid="admin-cmdr-upkeep-rate-ex"]')
        ?.textContent ?? '';

    act(() => {
      setInputValue(input!, '500');
    });

    expect(adminUpdateConfig).toHaveBeenCalledTimes(1);
    expect(currentAdmin.fleets?.commander?.upkeepPerGearMonth).toBe(500);

    renderBlock();
    const afterEx =
      container!.querySelector('[data-testid="admin-cmdr-upkeep-rate-ex"]')
        ?.textContent ?? '';
    expect(afterEx).not.toBe(beforeEx);
    expect(afterEx).toContain((500 * 100).toLocaleString());
  });

  it('2) the inbox card approve button lowers pilot.cmdrNationSharePct', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const itemId = 'inbox_cmdr_share_test';
    const shareItem: NationInboxItem = {
      id: itemId,
      kind: 'council_cmdr_share',
      action: 'council_policy',
      createdDay: 10,
      deadlineDay: 17,
      councilPick: 'approve',
      risk: 'safe',
      status: 'open',
      payload: {
        newPct: 15,
        oldPct: 30,
        textVi: 'Hội đồng: quỹ quốc gia thiếu. Đề xuất giảm phần quốc gia xuống 15%.',
        textEn: 'Council: national fund is short. Proposal to lower nation share to 15%.',
      },
    };
    pilot.cmdrNationSharePct = 30;
    pilot.worldClock = {
      worldDay: 12,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    };
    pilot.nationInbox = {
      ...(pilot.nationInbox ?? { items: [], nextId: 1 }),
      items: [shareItem],
    };

    useGameStore.setState({ pilot });

    act(() => {
      root!.render(createElement(CommandInboxTab, { isCommander: true }));
    });

    const card = container!.querySelector(`[data-testid="inbox-card-${itemId}"]`);
    expect(card).not.toBeNull();
    expect(
      container!.querySelector(`[data-testid="inbox-cmdr-share-title-${itemId}"]`)
        ?.textContent
    ).toContain('15%');

    const approveBtn = container!.querySelector(
      `[data-testid="inbox-btn-approve-${itemId}"]`
    ) as HTMLButtonElement | null;
    expect(approveBtn).not.toBeNull();

    act(() => {
      approveBtn!.click();
    });

    const nextPilot = useGameStore.getState().pilot;
    expect(nextPilot.cmdrNationSharePct).toBe(15);
    const resolved = nextPilot.nationInbox?.items?.find(
      (it) => it.id === itemId
    );
    expect(resolved?.status).toBe('approved');
  });

  it('3) the escort stepper passes escortCount to startBattle', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const alliedSectorId =
      SECTORS_CATALOG.find(
        (s) => (pilot.baseStates[s.id]?.faction ?? s.initialFaction) === 'allied'
      )?.id ?? pilot.unlockedSectorIds[0];

    pilot.fleets = {
      ally: [
        makeTestFleet('cmdr_escort_1', 6, {
          kind: 'commander',
          status: 'escort',
          locationId: alliedSectorId,
        }),
        makeTestFleet('cmdr_escort_2', 6, {
          kind: 'commander',
          status: 'escort',
          locationId: alliedSectorId,
        }),
      ],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };
    pilot.cmdrEscortOrder = ['cmdr_escort_1', 'cmdr_escort_2'];
    pilot.autoRuns = [];

    const startBattleSpy = vi.fn();
    useGameStore.setState({
      pilot,
      selectedSectorId: alliedSectorId,
      startBattle: startBattleSpy,
    });

    act(() => {
      root!.render(createElement(MapView));
    });

    act(() => {
      container!
        .querySelector<SVGGElement>(
          `[data-testid="map-node-${alliedSectorId}"]`
        )!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>(
      '[data-testid="map-detail-panel"]'
    )!;

    const escortRow = dialog.querySelector(
      '[data-testid^="map-option-escort-row-"]'
    ) as HTMLElement | null;
    expect(escortRow).not.toBeNull();

    const kind = escortRow!
      .getAttribute('data-testid')!
      .replace('map-option-escort-row-', '');

    const valEl = dialog.querySelector(
      `[data-testid="map-option-escort-val-${kind}"]`
    );
    const decBtn = dialog.querySelector(
      `[data-testid="map-option-escort-dec-${kind}"]`
    ) as HTMLButtonElement | null;
    const incBtn = dialog.querySelector(
      `[data-testid="map-option-escort-inc-${kind}"]`
    ) as HTMLButtonElement | null;
    expect(valEl).not.toBeNull();

    const beforeVal = Number(valEl!.textContent?.trim() ?? '0');
    const stepBtn = decBtn && !decBtn.disabled ? decBtn : incBtn;
    expect(stepBtn).not.toBeNull();
    expect(stepBtn!.disabled).toBe(false);

    act(() => {
      stepBtn!.click();
    });

    const steppedVal = Number(valEl!.textContent?.trim() ?? '0');
    expect(steppedVal).not.toBe(beforeVal);

    const deployBtn = dialog.querySelector(
      '[data-testid="map-deploy-btn"]'
    ) as HTMLButtonElement | null;
    expect(deployBtn).not.toBeNull();

    act(() => {
      deployBtn!.click();
    });

    expect(startBattleSpy).toHaveBeenCalledTimes(1);
    expect(startBattleSpy.mock.calls[0][0]).toBe(alliedSectorId);
    expect(startBattleSpy.mock.calls[0][1]?.escortCount).toBe(steppedVal);
  });

  it('4) a commander fleet gets the gold medal, while a national fleet with orderedBy commander does NOT', () => {
    const pilot = clonePilot(useGameStore.getState().pilot);
    const alliedSectorId =
      SECTORS_CATALOG.find(
        (s) => (pilot.baseStates[s.id]?.faction ?? s.initialFaction) === 'allied'
      )?.id ?? pilot.unlockedSectorIds[0];

    const cmdrFleet = makeTestFleet('f-true-cmdr', 5, {
      locationId: alliedSectorId,
      kind: 'commander',
      faction: 'ally',
    });
    const natOrderedFleet = makeTestFleet('f-nat-ordered', 3, {
      locationId: alliedSectorId,
      faction: 'ally',
      orderedBy: 'commander',
    });

    expect(getFleetForceKind(cmdrFleet)).toBe('commander');
    expect(getFleetForceKind(natOrderedFleet)).toBe('national');

    pilot.baseStates[alliedSectorId] = {
      ...(pilot.baseStates[alliedSectorId] ?? {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      }),
      faction: 'allied',
      life: {
        tier: 1,
        pop: 100,
        supply: 50,
        score: 50,
        traits: [],
        fund: 0,
        buildings: [],
        lastUpdateDay: 1,
        ...(pilot.baseStates[alliedSectorId]?.life ?? {}),
        garrison: { ready: 0, damagedUntil: [] },
        localSquad: { ready: 0, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        patrolSquad: { ready: 0, damagedUntil: [] },
      },
    };
    pilot.fleets = {
      ally: [cmdrFleet, natOrderedFleet],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    const badges = getBaseForceBadges(pilot, alliedSectorId);
    expect(badges.orbit).toEqual({ commander: 5, national: 3, base: 0 });
    expect(badges.visibleBadges.map((b) => [b.id, b.count])).toEqual([
      ['orbit_commander', 5],
      ['orbit_national', 3],
    ]);
  });
});
