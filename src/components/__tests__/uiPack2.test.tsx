// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEGENDARY_ADMIRALS, resolveAdmiralById } from '../../engine/admirals';
import { initBaseLife } from '../../engine/baseLife';
import { getCommanderFleetsView } from '../../engine/commanderFleets';
import {
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import {
  DEFAULT_FORCE_COMMIT_CONFIG,
  DEFAULT_FORCE_COMMIT_MUSTER_CONFIG,
} from '../../engine/forceCommit';
import { grantMysteryBox } from '../../engine/mysteryBoxes';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, MusterOrder, PilotAccount } from '../../types/game';
import {
  ConfigTransferAdminBlock,
  buildConfigTransferPayload,
  buildPassedSectionsPatch,
  parseConfigTransferFile,
} from '../admin/ConfigTransferAdminBlock';
import { MysteryBoxAdminBlock } from '../admin/MysteryBoxAdminBlock';
import { CommandCmdrFleetDetail } from '../command/CommandCmdrFleetDetail';
import { CommandCmdrOfficerDialog } from '../command/CommandCmdrOfficerDialog';
import { GearView } from '../GearView';
import { MusterDialog } from '../MusterDialog';
import { loadAdminConfig } from '../../engine/configLoader';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeCmdrFleet(
  id: string,
  name: string,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name,
    kind: 'commander',
    faction: 'ally',
    flagship: 'balanced',
    admiralId: LEGENDARY_ADMIRALS[0].id,
    locationId: 'iron_citadel',
    role: 'reserve',
    status: 'capital',
    autoOrders: false,
    pool: { ready: 15, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    maxGear: 100,
    ...overrides,
  };
}

function makeTestPilot(): PilotAccount {
  const base = clonePilot(basePilotSnapshot ?? useGameStore.getState().pilot);
  const admin = cloneAdmin(
    baseAdminSnapshot ?? useGameStore.getState().adminConfig
  );
  const nextPilot: PilotAccount = {
    ...base,
    unlockedSectorIds: ['iron_citadel', 'debris_belt', 'vanguard_shipyard'],
    baseStates: {
      ...(base.baseStates ?? {}),
      iron_citadel: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      debris_belt: {
        faction: 'allied',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
      vanguard_shipyard: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    },
    worldClock: {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 300,
      paused: false,
    },
  };
  nextPilot.fleets = createInitialPilotFleets(
    nextPilot,
    admin.fleets ?? DEFAULT_FLEETS_CONFIG,
    () => 0.25
  );
  nextPilot.fleets.ally = nextPilot.fleets.ally.filter(
    (f) => f.kind !== 'commander'
  );
  return nextPilot;
}

function render(node: React.ReactElement) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
}

describe('UI-PACK-2', () => {
  beforeEach(() => {
    const st = useGameStore.getState();
    basePilotSnapshot = clonePilot(st.pilot);
    baseAdminSnapshot = cloneAdmin(st.adminConfig);
  });

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    container?.remove();
    container = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
        screen: 'HANGAR',
        battle: null,
      });
    }
  });

  it('1. officer dialog disables Move/Remove for captain and supports Replace', () => {
    const pilot = makeTestPilot();
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    const fleet = makeCmdrFleet('cmdr_1', 'VSS Alpha', {
      admiralId: LEGENDARY_ADMIRALS[0].id,
      command: { vices: [], officers: [], reserve: [] },
    });
    pilot.fleets!.ally.push(fleet);
    useGameStore.setState({ pilot, adminConfig: admin });

    const resolved = resolveAdmiralById(pilot, LEGENDARY_ADMIRALS[0].id)!;
    render(
      createElement(CommandCmdrOfficerDialog, {
        resolved,
        rankLabel: 'Hạm trưởng',
        rankPct: 100,
        isOfficerSeat: false,
        inactiveOfficerOnMain: false,
        inTransit: false,
        onClose: () => {},
        pilot,
        adminConfig: admin,
        fleet,
        seatRank: 'captain',
        seatIndex: 0,
      })
    );

    const removeBtn = document.body.querySelector(
      '[data-testid="cmdr-officer-remove-btn"]'
    ) as HTMLButtonElement | null;
    const moveBtn = document.body.querySelector(
      '[data-testid="cmdr-officer-move-btn"]'
    ) as HTMLButtonElement | null;
    const replaceBtn = document.body.querySelector(
      '[data-testid="cmdr-officer-replace-btn"]'
    ) as HTMLButtonElement | null;

    expect(removeBtn?.disabled).toBe(true);
    expect(moveBtn?.disabled).toBe(true);
    expect(replaceBtn?.disabled).toBe(false);
    expect(document.body.textContent).toContain(
      'Hạm trưởng là bắt buộc, hãy thay người trước'
    );

    act(() => {
      replaceBtn?.click();
    });
    expect(
      document.body.querySelector('[data-testid="cmdr-officer-replace-list"]')
    ).not.toBeNull();
  });

  it('2. blocked road card and switch toggles openRoadOff', () => {
    const pilot = makeTestPilot();
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    const fleet = makeCmdrFleet('cmdr_b', 'VSS Vanguard', {
      blockedBy: 'vanguard_shipyard',
      openRoadOff: false,
    });
    pilot.fleets!.ally.push(fleet);
    useGameStore.setState({ pilot, adminConfig: admin });

    const view = getCommanderFleetsView(pilot, admin);
    const row = view.rows.find((r) => r.id === fleet.id)!;

    render(
      createElement(CommandCmdrFleetDetail, {
        pilot,
        adminConfig: admin,
        row,
        fleet,
        capitalId: 'iron_citadel',
        commanderPos: 'iron_citadel',
        worldDay: 10,
        escortMinRequired: 5,
        sortedDispatchBases: [],
        renderDispatchOptionLabel: (b) => b.id,
        onBack: () => {},
        onOpenBuyGear: () => {},
      })
    );

    expect(
      container!.querySelector('[data-testid="cmdr-blocked-road-card"]')
    ).not.toBeNull();

    const toggle = container!.querySelector(
      '[data-testid="cmdr-open-road-switch"]'
    ) as HTMLInputElement;
    expect(toggle.checked).toBe(true);

    act(() => {
      toggle.click();
    });

    const updated = useGameStore
      .getState()
      .pilot.fleets?.ally.find((f) => f.id === 'cmdr_b');
    expect(updated?.openRoadOff).toBe(true);
  });

  it('3. config export/import round-trip keeps current values for broken sections', () => {
    const current = cloneAdmin(useGameStore.getState().adminConfig);
    const originalRewardMult = current.rewardMultiplier;
    const modified: AdminConfig = {
      ...cloneAdmin(current),
      rewardMultiplier: 2.5,
      maxLevel: 85,
    };

    const payload = buildConfigTransferPayload(modified);
    // Break the rewards section with invalid type while battle stays valid
    const brokenPayload = {
      ...payload,
      files: {
        ...payload.files,
        rewards: {
          version: 1,
          values: { rewardMultiplier: 'NOT_A_NUMBER' },
        },
      },
    };

    const parsed = parseConfigTransferFile(JSON.stringify(brokenPayload));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const loaded = loadAdminConfig(parsed.rawFiles);
    const battleRow = loaded.report.find((r) => r.section === 'battle');
    const rewardsRow = loaded.report.find((r) => r.section === 'rewards');
    expect(battleRow?.ok).toBe(true);
    expect(rewardsRow?.ok).toBe(false);

    const patch = buildPassedSectionsPatch(loaded.config, loaded.report);
    expect(patch.maxLevel).toBe(85);
    expect('rewardMultiplier' in patch).toBe(false);

    useGameStore.getState().adminUpdateConfig(patch);
    const after = useGameStore.getState().adminConfig;
    expect(after.maxLevel).toBe(85);
    expect(after.rewardMultiplier).toBe(originalRewardMult);

    render(createElement(ConfigTransferAdminBlock));
    expect(
      container!.querySelector('[data-testid="admin-config-export-btn"]')
    ).not.toBeNull();
  });

  it('4. opening a mystery box in Bag displays the result dialog lines', () => {
    const pilot = makeTestPilot();
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    const granted = grantMysteryBox(
      pilot.consumables ?? [],
      'hom_vat_tu_bi_an_thuong',
      2
    );
    pilot.consumables = granted.consumables;
    useGameStore.setState({
      pilot,
      adminConfig: admin,
      inventoryFilterState: {
        ...useGameStore.getState().inventoryFilterState,
        slot: 'consumables',
      },
    });

    render(createElement(GearView));
    const openBtn = container!.querySelector(
      '[data-testid="mystery-box-open1-hom_vat_tu_bi_an_thuong"]'
    ) as HTMLButtonElement | null;
    expect(openBtn).not.toBeNull();

    act(() => {
      openBtn!.click();
    });

    const dialog = document.body.querySelector(
      '[data-testid="mystery-box-result-dialog"]'
    );
    expect(dialog).not.toBeNull();
    expect(
      document.body.querySelectorAll('[data-testid^="mystery-box-result-item-"]')
        .length
    ).toBeGreaterThan(0);
  });

  it('5. Admin mystery box give block adds boxes to the commander', () => {
    const pilot = makeTestPilot();
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    useGameStore.setState({ pilot, adminConfig: admin });

    render(createElement(MysteryBoxAdminBlock));
    const qtyInput = container!.querySelector(
      '[data-testid="admin-mystery-give-qty"]'
    ) as HTMLInputElement;
    const giveBtn = container!.querySelector(
      '[data-testid="admin-mystery-give-btn"]'
    ) as HTMLButtonElement;

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(qtyInput, '3');
      qtyInput.dispatchEvent(new Event('input', { bubbles: true }));
      qtyInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => {
      giveBtn.click();
    });

    const box = useGameStore
      .getState()
      .pilot.consumables?.find(
        (c) =>
          c.kind === 'mystery_box' && c.templateId === 'hom_vat_tu_bi_an_thuong'
      );
    expect(box?.quantity).toBeGreaterThanOrEqual(3);
  });

  it('6. MusterDialog confirm sends non-zero selected rows', () => {
    let pilot = makeTestPilot();
    const admin = cloneAdmin(useGameStore.getState().adminConfig);
    pilot = initBaseLife(pilot, admin.baseLife, undefined, 'uipack2-seed', 10);
    admin.forceCommit = {
      ...DEFAULT_FORCE_COMMIT_CONFIG,
      switchOn: true,
      muster: {
        ...DEFAULT_FORCE_COMMIT_MUSTER_CONFIG,
        dialogOn: true,
      },
    };
    useGameStore.setState({ pilot, adminConfig: admin });

    const onConfirm = vi.fn<(order: MusterOrder) => void>();
    render(
      createElement(MusterDialog, {
        open: true,
        targetSectorId: 'vanguard_shipyard',
        onCancel: () => {},
        onConfirm,
      })
    );

    const dialog = document.body.querySelector('[data-testid="muster-dialog"]');
    expect(dialog).not.toBeNull();

    const confirmBtn = document.body.querySelector(
      '[data-testid="muster-confirm-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const order = onConfirm.mock.calls[0][0];
    expect(order.targetSectorId).toBe('vanguard_shipyard');
    expect(order.rows.every((r) => r.count > 0)).toBe(true);
  });
});
