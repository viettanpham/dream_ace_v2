// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import iconCatalogRaw from '../../data/iconCatalog.json';
import { getMapNodes } from '../../data/maps';
import { createInitialBattleState } from '../../engine/combatInit';
import {
  DEFAULT_PIRATE_SEASON_ROW,
  launchMothershipForFaction,
  setFactionMothershipMk,
  spawnFleetEventFromRow,
} from '../../engine/fleetEvents';
import { getSectorFaction, neighbours } from '../../engine/frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { createInitialPilotFleets } from '../../engine/fleets';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeState,
  CombatUnit,
  PilotAccount,
  SupplyConvoy,
} from '../../types/game';
import { BattleRadarView, getMarkerShape } from '../BattleRadarView';
import { BattleUnitCard } from '../BattleUnitCard';
import { CaptureBannerWatcher } from '../CaptureBannerWatcher';
import {
  closeEventMissionDialog,
  EventMissionDialog,
  getEventMissionDialogTarget,
} from '../EventMissionDialog';
import { BaseMissionsTab } from '../base/BaseMissionsTab';
import { CommandReadOnlyProvider } from '../command/CommandReadOnlyContext';
import { WorldOpsOverviewBlock } from '../command/WorldOpsOverviewBlock';
import { MapView } from '../MapView';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 100,
    supply: 80,
    security: 60000,
    score: 65,
    fund: 50000,
    garrison: { ready: 16, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setupFreshState(): {
  pilot: PilotAccount;
  adminConfig: ReturnType<typeof createDefaultAdminConfig>;
} {
  const fresh = createFreshCampaignState('Cmdr', 'striker');
  const adminConfig = createDefaultAdminConfig();
  const nextStates: PilotAccount['baseStates'] = { ...fresh.pilot.baseStates };
  for (const node of getMapNodes()) {
    const prev = nextStates[node.id];
    if (!prev) continue;
    nextStates[node.id] = {
      ...prev,
      life: prev.life ?? makeLife(),
    };
  }
  const pilot: PilotAccount = {
    ...fresh.pilot,
    baseStates: nextStates,
    fleets: createInitialPilotFleets(
      { ...fresh.pilot, baseStates: nextStates },
      adminConfig.fleets
    ),
    worldClock: { ...fresh.pilot.worldClock, worldDay: 800 },
  };
  useGameStore.setState({
    pilot,
    adminConfig,
    language: 'vi',
    screen: 'HANGAR',
    battle: null,
  });
  return { pilot, adminConfig };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  closeEventMissionDialog();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      closeEventMissionDialog();
      root!.unmount();
    });
    root = null;
  } else {
    closeEventMissionDialog();
  }
  if (container) {
    container.remove();
    container = null;
  }
});

describe('EVENT2-D: Mothership UI, EventMissionDialog, Clickable Banners, Map Chips, Command Overview', () => {
  it('1) renders Mothership 2-slot battle frame (full width on phone) with carried HP, shield, escorts/pool, skill names, MS01 icon row, and radar big blip with name', () => {
    // Icon catalog has MS01 Tàu mẹ
    const msRow = (iconCatalogRaw as Array<{ id: string; nameVi: string }>).find(
      (r) => r.id === 'MS01'
    );
    expect(msRow).toBeDefined();
    expect(msRow?.nameVi).toBe('Tàu mẹ');

    const { pilot, adminConfig } = setupFreshState();
    const pMk3 = setFactionMothershipMk(pilot, 'hostile', 3);
    const launched = launchMothershipForFaction(pMk3, 'hostile', 800, adminConfig, () => 0.2);
    expect(launched.ok).toBe(true);
    const ev = launched.event!;
    const damagedPilot: PilotAccount = {
      ...launched.pilot,
      fleetEvents: {
        ...launched.pilot.fleetEvents!,
        active: launched.pilot.fleetEvents!.active.map((item) =>
          item.id === ev.id ? { ...item, leaderHpPct: 62, leaderShieldPct: 50 } : item
        ),
      },
    };
    const battle = createInitialBattleState(
      damagedPilot,
      ev.centreSectorId,
      () => 0.3,
      null,
      adminConfig,
      'mission',
      ev.finalMissionId ?? null,
      10,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { eventId: ev.id, includeLeader: true, enemySizeOverride: 7 }
    );
    const msUnit = battle.units.find((u) => u.isMothership) as CombatUnit;
    expect(msUnit).toBeDefined();
    expect(getMarkerShape(msUnit)).toBe('mothership');

    useGameStore.setState({ pilot: damagedPilot, battle, screen: 'BATTLE' });

    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(BattleUnitCard, {
            unit: msUnit,
            isActiveTurn: false,
            isTargeted: false,
            canTarget: true,
            exploding: false,
            skipAnimations: true,
            popups: [],
            mothershipEscortsInBattle: 6,
            mothershipPoolRemaining: 24,
          }),
          createElement(BattleRadarView, {
            battle,
            activeUnitId: null,
            validBasicTargetIds: new Set(battle.units.map((u) => u.id)),
            canPlayerManualAct: false,
            hasSingleAllySkill: false,
            autoBattleEnabled: false,
            skipAnimations: true,
            speechBubblesEnabled: false,
            battleSpeed: 1,
            effectsMode: 'off',
            reducedMotionMode: 'on',
            effectsDebugEnabled: false,
            showStatusLabels: true,
            playerWeaponId: null,
            layoutMode: 'pc',
            selectedUnitId: null,
            onSelectEnemy: () => {},
            onSelectAlly: () => {},
            onInspectUnit: () => {},
          })
        )
      );
    });

    const card = container!.querySelector(`[data-testid="unit-row-${msUnit.id}"]`);
    expect(card).not.toBeNull();
    expect(card?.getAttribute('data-mothership')).toBe('true');
    expect(card?.className).toContain('col-span-full');
    expect(card?.className).toContain('sm:col-span-2');

    const header = container!.querySelector(
      `[data-testid="mothership-card-header-${msUnit.id}"]`
    )?.textContent;
    expect(header).toContain('TÀU MẸ · MK III');
    expect(header).toContain(msUnit.name);

    const hpText = container!.querySelector(
      `[data-testid="mothership-card-hp-text-${msUnit.id}"]`
    )?.textContent;
    expect(hpText).toContain('Máu 62% (giữ từ lần trước)');

    const shieldText = container!.querySelector(
      `[data-testid="mothership-card-shield-text-${msUnit.id}"]`
    )?.textContent;
    expect(shieldText).toContain('Khiên 50%');

    const escortsText = container!.querySelector(
      `[data-testid="mothership-card-escorts-${msUnit.id}"]`
    )?.textContent;
    expect(escortsText).toContain('Hộ tống trong trận 6 · còn trong đoàn R24');

    const skillsWrap = container!.querySelector(
      `[data-testid="mothership-skills-${msUnit.id}"]`
    );
    expect(skillsWrap?.textContent).toContain('Hộ vệ hạm đội');
    expect(skillsWrap?.textContent).toContain('Pháo hạng nặng');

    // Radar big blip + name label
    const blip = container!.querySelector(
      `[data-testid="radar-mothership-blip-${msUnit.id}"]`
    );
    const radarLabel = container!.querySelector(
      `[data-testid="radar-mothership-label-${msUnit.id}"]`
    );
    expect(blip).not.toBeNull();
    expect(radarLabel?.textContent).toBe(msUnit.name);
  });

  it('2) shows clickable banner with "Bấm để xem nhiệm vụ" over active battle and opens EventMissionDialog with disabled reasons in words', () => {
    const { pilot, adminConfig } = setupFreshState();
    const nodes = getMapNodes();
    const sectorId = nodes[0].id;
    const activeBattle = createInitialBattleState(
      pilot,
      sectorId,
      () => 0.4,
      null,
      adminConfig
    );

    // Put app into active BATTLE screen BEFORE news arrives
    useGameStore.setState({
      pilot,
      battle: activeBattle,
      screen: 'BATTLE',
    });

    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(CaptureBannerWatcher),
          createElement(EventMissionDialog)
        )
      );
    });

    // Spawn Pirate Season -> appends fleet_event start news
    const spawned = spawnFleetEventFromRow(
      pilot,
      DEFAULT_PIRATE_SEASON_ROW,
      sectorId,
      800,
      adminConfig,
      () => 0.2
    );
    expect(spawned.ok).toBe(true);

    act(() => {
      useGameStore.setState({ pilot: spawned.pilot });
    });

    const banner = container!.querySelector('[data-testid="capture-banner"]') as HTMLElement | null;
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Bấm để xem nhiệm vụ');

    // Click banner -> opens EventMissionDialog OVER the active battle
    act(() => {
      banner!.click();
    });

    const dialog = container!.querySelector('[data-testid="event-mission-dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain(spawned.event!.leaderName);
    expect(
      container!.querySelector('[data-testid="event-mission-base-link"]')
    ).not.toBeNull();

    // All action buttons disabled during active battle with explicit text reason (not colour alone)
    const deployBtn = container!.querySelector(
      '[data-testid="event-mission-btn-deploy"]'
    ) as HTMLButtonElement;
    const autoBtn = container!.querySelector(
      '[data-testid="event-mission-btn-auto"]'
    ) as HTMLButtonElement;
    const allInBtn = container!.querySelector(
      '[data-testid="event-mission-btn-allin"]'
    ) as HTMLButtonElement;
    expect(deployBtn.disabled).toBe(true);
    expect(autoBtn.disabled).toBe(true);
    expect(allInBtn.disabled).toBe(true);
    expect(deployBtn.className).toContain('min-h-[44px]');

    const reasons = container!.querySelector(
      '[data-testid="event-mission-disabled-reasons"]'
    )?.textContent;
    expect(reasons).toContain('Đang có trận chiến diễn ra');
  });

  it('3) renders the shared EventMissionCard on the base board for fleet event and counter-attack missions', () => {
    const { pilot, adminConfig } = setupFreshState();
    const launched = launchMothershipForFaction(pilot, 'hostile', 800, adminConfig, () => 0.2);
    expect(launched.ok).toBe(true);
    const ev = launched.event!;
    const alliedNode = getMapNodes().find(
      (n) => getSectorFaction(launched.pilot, n.id) === 'allied'
    )!;
    const baseState = launched.pilot.baseStates[alliedNode.id];
    const lifeWithMissions: BaseLifeState = {
      ...baseState.life!,
      missions: [
        {
          id: 'bm_tau_me_test',
          kind: 'tau_me',
          targetId: ev.centreSectorId,
          fleetEventId: ev.id,
          expiresDay: 830,
          size: 10,
          rewardCredits: 5000,
          rewardWp: 400,
        },
        {
          id: 'bm_phan_cong_test',
          kind: 'phan_cong',
          targetId: ev.centreSectorId,
          forceCount: 14,
          expiresDay: 803,
          size: 6,
          rewardCredits: 1200,
          rewardWp: 80,
        },
      ],
    };
    const nextPilot: PilotAccount = {
      ...launched.pilot,
      baseStates: {
        ...launched.pilot.baseStates,
        [alliedNode.id]: { ...baseState, life: lifeWithMissions },
      },
    };
    useGameStore.setState({ pilot: nextPilot, adminConfig, screen: 'HANGAR', battle: null });

    act(() => {
      root!.render(
        createElement(BaseMissionsTab, {
          sector: alliedNode,
          baseState: nextPilot.baseStates[alliedNode.id],
          life: lifeWithMissions,
          pilot: nextPilot,
          adminConfig,
        })
      );
    });

    const cards = container!.querySelectorAll('[data-testid="event-mission-card"]');
    expect(cards.length).toBe(2);
    expect(container!.textContent).toContain('Toàn lực xuất kích');
    expect(container!.textContent).toContain('Phản công');
  });

  it('4) renders Map chips "Tàu mẹ Rn" / "Cướp biển Rn" and convoy marker "Đoàn tiếp tế · N ngày"', () => {
    const { pilot, adminConfig } = setupFreshState();
    const nodes = getMapNodes();

    // Launch hostile mothership
    const msRes = launchMothershipForFaction(pilot, 'hostile', 800, adminConfig, () => 0.1);
    expect(msRes.ok).toBe(true);
    const msEv = msRes.event!;

    // Spawn Pirate Season on a visible allied node different from msEv
    const pirateCentre =
      nodes.find(
        (n) =>
          n.id !== msEv.centreSectorId &&
          getSectorFaction(msRes.pilot, n.id) === 'allied'
      ) ?? nodes.find((n) => n.id !== msEv.centreSectorId)!;
    const psRes = spawnFleetEventFromRow(
      msRes.pilot,
      DEFAULT_PIRATE_SEASON_ROW,
      pirateCentre.id,
      800,
      adminConfig,
      () => 0.2,
      { ignoreOverlap: true }
    );
    expect(psRes.ok).toBe(true);
    const psEv = psRes.event!;

    // Add an active supply convoy on an allied node
    const convoyNode = nodes.find(
      (n) => getSectorFaction(psRes.pilot, n.id) === 'allied'
    )!;
    const convoy: SupplyConvoy = {
      id: 'convoy_ui_test_1',
      faction: 'allied',
      fromSectorId: convoyNode.id,
      toSectorId: convoyNode.id,
      path: [convoyNode.id],
      currentStepIndex: 0,
      startDay: 799,
      arrivalDay: 805,
      totalDays: 6,
      cargo: 40,
      cargoInitial: 40,
      cargoValueCr: 800,
      status: 'in_transit',
    };
    const pWithAll: PilotAccount = {
      ...psRes.pilot,
      supplyConvoys: [convoy],
    };

    useGameStore.setState({ pilot: pWithAll, adminConfig, screen: 'HANGAR' });

    act(() => {
      root!.render(createElement(MapView));
    });

    const msChip = container!.querySelector(
      `[data-testid="map-chip-mothership-${msEv.centreSectorId}"]`
    );
    const psChip = container!.querySelector(
      `[data-testid="map-chip-pirate-${psEv.centreSectorId}"]`
    );
    const convoyMarker = container!.querySelector(
      `[data-testid="map-marker-convoy-${convoy.id}"]`
    );

    expect(msChip?.textContent).toBe(`Tàu mẹ R${msEv.pool}`);
    expect(psChip?.textContent).toBe(`Cướp biển R${psEv.pool}`);
    expect(convoyMarker?.textContent).toBe('Đoàn tiếp tế · 5 ngày');

    // Clicking the mothership map chip opens EventMissionDialog for that event
    act(() => {
      msChip!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(getEventMissionDialogTarget()).toEqual({
      kind: 'fleetEvent',
      eventId: msEv.id,
      baseSectorId: msEv.centreSectorId,
    });
  });

  it('5) renames Command Overview block to "Chiến dịch & sự kiện", keeps existing lines, and renders event/convoy [Tham chiến] + [Điều hạm đội] fleet picker with arrival days', () => {
    const { pilot, adminConfig } = setupFreshState();
    const nodes = getMapNodes();
    const alliedNode =
      nodes.find((n) => getSectorFaction(pilot, n.id) === 'allied') ?? nodes[0];
    const adjId = neighbours(alliedNode.id)[0] ?? alliedNode.id;
    const baseStatesWithTwoAllied: PilotAccount['baseStates'] = {
      ...pilot.baseStates,
      [alliedNode.id]: {
        ...pilot.baseStates[alliedNode.id],
        faction: 'allied',
      },
      [adjId]: {
        ...pilot.baseStates[adjId],
        faction: 'allied',
      },
    };
    const pilotWithFleets: PilotAccount = {
      ...pilot,
      baseStates: baseStatesWithTwoAllied,
      fleets: pilot.fleets
        ? {
            ...pilot.fleets,
            ally: pilot.fleets.ally.map((f, idx) => ({
              ...f,
              status: 'at_base',
              locationId: idx === 0 ? adjId : alliedNode.id,
            })),
          }
        : pilot.fleets,
    };
    const eventBase = alliedNode;

    const psRes = spawnFleetEventFromRow(
      pilotWithFleets,
      DEFAULT_PIRATE_SEASON_ROW,
      eventBase.id,
      800,
      adminConfig,
      () => 0.25
    );
    expect(psRes.ok).toBe(true);
    const ev = psRes.event!;

    const convoy: SupplyConvoy = {
      id: 'convoy_overview_1',
      faction: 'allied',
      fromSectorId: eventBase.id,
      toSectorId: eventBase.id,
      path: [eventBase.id],
      currentStepIndex: 0,
      startDay: 800,
      arrivalDay: 804,
      totalDays: 4,
      cargo: 35,
      cargoInitial: 35,
      cargoValueCr: 700,
      status: 'in_transit',
    };
    const nextPilot: PilotAccount = {
      ...psRes.pilot,
      supplyConvoys: [convoy],
    };
    useGameStore.setState({ pilot: nextPilot, adminConfig, screen: 'HANGAR' });

    act(() => {
      root!.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: false,
          children: createElement(WorldOpsOverviewBlock),
        })
      );
    });

    const combinedTitle = container!.querySelector(
      '[data-testid="overview-combined-title"]'
    )?.textContent;
    expect(combinedTitle).toBe('Chiến dịch & sự kiện');

    // Existing enemy ops title stays present
    expect(
      container!.querySelector('[data-testid="overview-enemy-ops-title"]')
    ).not.toBeNull();

    // Active fleet event & convoy lines with [Tham chiến] and [Điều hạm đội]
    const joinBtn = container!.querySelector(
      `[data-testid="overview-event-join-${ev.id}"]`
    ) as HTMLButtonElement;
    const dispatchBtn = container!.querySelector(
      `[data-testid="overview-event-dispatch-${ev.id}"]`
    ) as HTMLButtonElement;
    expect(joinBtn?.textContent).toBe('Tham chiến');
    expect(dispatchBtn?.textContent).toBe('Điều hạm đội');
    expect(joinBtn.className).toContain('min-h-[44px]');
    expect(dispatchBtn.className).toContain('min-h-[44px]');
    expect(
      container!.querySelector(`[data-testid="overview-convoy-${convoy.id}"]`)
    ).not.toBeNull();

    // Clicking [Điều hạm đội] opens VSS fleet picker showing fleets + arrival days
    act(() => {
      dispatchBtn.click();
    });
    const picker = container!.querySelector(
      `[data-testid="overview-fleet-picker-${ev.id}"]`
    );
    expect(picker).not.toBeNull();
    const vssFleets = nextPilot.fleets?.ally ?? [];
    expect(vssFleets.length).toBeGreaterThan(0);
    expect(picker?.textContent).toContain(vssFleets[0].name);
    expect(picker?.textContent ?? '').toMatch(/ngày|Tại chỗ/);
  });
});
