// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  EVENT3_DICH_BENH_ID,
  EVENT3_HOI_CHO_GEAR_ID,
  EVENT3_THI_TRUONG_GEAR_ID,
  EVENT3_TO_CHUC_LE_HOI_ID,
  EVENT3_TRUONG_SINH_ID,
} from '../../data/events';
import { getMapNodes } from '../../data/maps';
import { getBaseEventCooldownKey, getMedicineCostForPop } from '../../engine/baseEvents';
import { initBaseLife } from '../../engine/baseLife';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import { getNationDisplayName, upsertEventInstance } from '../../engine/event3';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, NationInboxItem, PilotAccount } from '../../types/game';
import { TopHud } from '../TopHud';
import { BaseEventsSection } from '../base/BaseEventsSection';
import { CommandEventsTab } from '../command/CommandEventsTab';
import { CommandInboxTab } from '../command/CommandInboxTab';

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

function mount(node: React.ReactElement) {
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
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(node);
  });
}

function ensureAlliedAndEnemySectors(pilot: PilotAccount, admin: AdminConfig) {
  const initialized = initBaseLife(pilot, admin.baseLife);
  const nodes = getMapNodes();
  const alliedNode =
    nodes.find((n) => initialized.baseStates[n.id]?.faction === 'allied') ?? nodes[0];
  const enemyNode =
    nodes.find(
      (n) =>
        n.id !== alliedNode.id &&
        initialized.baseStates[n.id]?.faction === 'hostile' &&
        getEnemyIntelLevel(initialized, n.id) < 2
    ) ??
    nodes.find(
      (n) =>
        n.id !== alliedNode.id &&
        initialized.baseStates[n.id]?.faction === 'hostile'
    ) ??
    nodes.find((n) => n.id !== alliedNode.id) ??
    nodes[1];

  return { pilot: initialized, alliedId: alliedNode.id, enemyId: enemyNode.id };
}

describe('EVENT3-ALL PART C — UI', () => {
  beforeEach(() => {
    useGameStore.getState().setLanguage('vi');
    const st = useGameStore.getState();
    basePilotSnapshot = clonePilot(st.pilot);
    baseAdminSnapshot = cloneAdmin(st.adminConfig);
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
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
      });
    }
  });

  it('C2: CommandEventsTab shows additive totals, 3 layers, enemy nation name, and intel >= 2 gating for enemy base events', () => {
    const st = useGameStore.getState();
    const admin = cloneAdmin(st.adminConfig);
    const setup = ensureAlliedAndEnemySectors(clonePilot(st.pilot), admin);
    let pilot = setup.pilot;
    const { alliedId, enemyId } = setup;

    const worldDay = 40;
    pilot.worldClock = {
      ...(pilot.worldClock ?? { worldDay, lastTickMs: Date.now() }),
      worldDay,
    };
    pilot.eventInstances = [];

    // World +20% gearSale & Allied Base +20% gearSale => +40% total
    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_THI_TRUONG_GEAR_ID,
      layer: 'world',
      faction: 'both',
      startDay: worldDay,
      durationDays: 30,
    }).pilot;
    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_HOI_CHO_GEAR_ID,
      layer: 'base',
      faction: 'allied',
      sectorId: alliedId,
      startDay: worldDay,
      durationDays: 30,
    }).pilot;
    // Hostile nation event (should show enemy nation name)
    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_TRUONG_SINH_ID,
      layer: 'nation',
      faction: 'hostile',
      startDay: worldDay,
      durationDays: 15,
    }).pilot;
    // Hostile base event at enemyId (intel = 0 initially => hidden)
    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_TO_CHUC_LE_HOI_ID,
      layer: 'base',
      faction: 'hostile',
      sectorId: enemyId,
      startDay: worldDay,
      durationDays: 30,
    }).pilot;
    if (pilot.baseStates[enemyId]?.life) {
      pilot.baseStates[enemyId].life!.intelUntil = 0;
    }

    useGameStore.setState({ pilot, adminConfig: admin });
    mount(createElement(CommandEventsTab));

    const totals = container!.querySelector('[data-testid="command-events-totals"]');
    expect(totals).toBeTruthy();
    expect(totals!.textContent).toContain('Tổng cộng đang hưởng');
    expect(totals!.textContent).toContain('+40%');
    expect(totals!.textContent).toContain('Thị trường GEAR sôi động');
    expect(totals!.textContent).toContain('Hội chợ GEAR');

    // Switch to Nation tab: hostile nation event carries enemy nation name
    const nationBtn = container!.querySelector(
      '[data-testid="command-events-layer-nation"]'
    ) as HTMLButtonElement;
    expect(nationBtn).toBeTruthy();
    act(() => {
      nationBtn.click();
    });
    const enemyNationName = getNationDisplayName('hostile', 'vi', pilot);
    expect(container!.textContent).toContain('Lễ hội Trường Sinh');
    expect(container!.textContent).toContain(enemyNationName);

    // Switch to Base tab: allied base event visible, enemy base event hidden (intel < 2)
    const baseBtn = container!.querySelector(
      '[data-testid="command-events-layer-base"]'
    ) as HTMLButtonElement;
    act(() => {
      baseBtn.click();
    });
    expect(container!.textContent).toContain('Hội chợ GEAR');
    expect(container!.textContent).not.toContain('Tổ chức lễ hội');

    // Grant intel >= 2 on enemy base => enemy base event appears
    const pilotWithIntel = clonePilot(useGameStore.getState().pilot);
    if (pilotWithIntel.baseStates[enemyId]?.life) {
      pilotWithIntel.baseStates[enemyId].life!.intelUntil = worldDay + 30;
    }
    useGameStore.setState({ pilot: pilotWithIntel });
    mount(createElement(CommandEventsTab));
    const baseBtn2 = container!.querySelector(
      '[data-testid="command-events-layer-base"]'
    ) as HTMLButtonElement;
    act(() => {
      baseBtn2.click();
    });
    expect(container!.textContent).toContain('Tổ chức lễ hội');
  });

  it('C3: TopHud chip counts all active 3-layer events and popover groups by Thế giới / Quốc gia / Căn cứ', () => {
    const st = useGameStore.getState();
    const admin = cloneAdmin(st.adminConfig);
    const setup = ensureAlliedAndEnemySectors(clonePilot(st.pilot), admin);
    let pilot = setup.pilot;
    const { alliedId } = setup;

    // Disable legacy time-of-day/starter events so exact 3 active events are clear
    if (admin.starterSupport) {
      admin.starterSupport = { ...admin.starterSupport, enabled: false };
    }
    admin.events = (admin.events ?? []).map((ev) => ({
      ...ev,
      enabled:
        ev.id === EVENT3_THI_TRUONG_GEAR_ID ||
        ev.id === EVENT3_HOI_CHO_GEAR_ID ||
        ev.id === 'ngay_hoi_tuyen_quan',
    }));
    const worldDay = 60;
    pilot.worldClock = {
      ...(pilot.worldClock ?? { worldDay, lastTickMs: Date.now() }),
      worldDay,
    };
    pilot.eventInstances = [];

    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_THI_TRUONG_GEAR_ID,
      layer: 'world',
      faction: 'both',
      startDay: worldDay,
      durationDays: 30,
    }).pilot;
    pilot = upsertEventInstance(pilot, {
      rowId: 'ngay_hoi_tuyen_quan',
      layer: 'nation',
      faction: 'allied',
      startDay: worldDay,
      durationDays: 60,
    }).pilot;
    pilot = upsertEventInstance(pilot, {
      rowId: EVENT3_HOI_CHO_GEAR_ID,
      layer: 'base',
      faction: 'allied',
      sectorId: alliedId,
      startDay: worldDay,
      durationDays: 30,
    }).pilot;

    useGameStore.setState({
      pilot,
      adminConfig: admin,
      screen: 'HANGAR',
      activeTab: 'map',
    });
    mount(createElement(TopHud));

    const chips = container!.querySelectorAll('[data-testid="tophud-event-chip"]');
    expect(chips.length).toBeGreaterThan(0);
    const chip = chips[0] as HTMLButtonElement;
    expect(chip.textContent).toContain('3');

    act(() => {
      chip.click();
    });
    const popover = container!.querySelector('[data-testid="event-hud-popover"]');
    expect(popover).toBeTruthy();
    expect(
      popover!.querySelector('[data-testid="event-hud-layer-world"]')?.textContent
    ).toContain('Thế giới');
    expect(
      popover!.querySelector('[data-testid="event-hud-layer-nation"]')?.textContent
    ).toContain('Quốc gia');
    expect(
      popover!.querySelector('[data-testid="event-hud-layer-base"]')?.textContent
    ).toContain('Căn cứ');
  });

  it('C4: BaseEventsSection shows event line, negative Quỹ tổ chức sự kiện "(nợ)", scale dialog, and cooldown refusal with time left', () => {
    const st = useGameStore.getState();
    const admin = cloneAdmin(st.adminConfig);
    const setup = ensureAlliedAndEnemySectors(clonePilot(st.pilot), admin);
    const pilot = setup.pilot;
    const { alliedId } = setup;

    const worldDay = 100;
    pilot.worldClock = {
      ...(pilot.worldClock ?? { worldDay, lastTickMs: Date.now() }),
      worldDay,
    };
    pilot.eventInstances = [];

    const life = pilot.baseStates[alliedId].life!;
    life.pop = 500_000;
    life.fund = 500_000;
    life.eventFund = -120_000;
    pilot.eventCooldowns = {
      ...(pilot.eventCooldowns ?? {}),
      [getBaseEventCooldownKey(alliedId, EVENT3_TO_CHUC_LE_HOI_ID)]: worldDay - 5,
    };

    useGameStore.setState({ pilot, adminConfig: admin });
    mount(createElement(BaseEventsSection, { sectorId: alliedId, isAllied: true }));

    expect(container!.textContent).toContain('Sự kiện tại căn cứ:');
    const fundBox = container!.querySelector('[data-testid="base-event-fund-box"]');
    expect(fundBox).toBeTruthy();
    expect(fundBox!.textContent).toContain('Quỹ tổ chức sự kiện');
    expect(fundBox!.textContent).toContain('(nợ)');

    // Open paid event dialog for Tổ chức lễ hội (on cooldown)
    const openBtn = container!.querySelector(
      `[data-testid="base-organize-btn-${EVENT3_TO_CHUC_LE_HOI_ID}"]`
    ) as HTMLButtonElement;
    expect(openBtn).toBeTruthy();
    act(() => {
      openBtn.click();
    });

    const dialog = container!.querySelector('[data-testid="base-organize-dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.textContent).toContain('Bình thường');
    expect(dialog!.textContent).toContain('Lớn');
    expect(dialog!.textContent).toContain('Siêu lớn');
    expect(dialog!.textContent).toContain('Xác nhận');
    expect(dialog!.textContent).toContain('Hủy');
    // Refusal in words with time left
    const refusal = dialog!.querySelector('[data-testid="base-organize-refuse"]');
    expect(refusal).toBeTruthy();
    expect(refusal!.textContent).toContain('chờ');
  });

  it('C5: CommandInboxTab renders base_event card with days left, options cost/effect, auto-decision note, and resolves on click', () => {
    const st = useGameStore.getState();
    const admin = cloneAdmin(st.adminConfig);
    const setup = ensureAlliedAndEnemySectors(clonePilot(st.pilot), admin);
    const pilot = setup.pilot;
    const { alliedId } = setup;

    const worldDay = 50;
    pilot.worldClock = {
      ...(pilot.worldClock ?? { worldDay, lastTickMs: Date.now() }),
      worldDay,
    };
    pilot.baseStates[alliedId].life!.pop = 100_000;
    pilot.baseStates[alliedId].life!.fund = 200_000;

    const medCost = getMedicineCostForPop(100_000, admin);
    const item: NationInboxItem = {
      id: 'inbox_ev3_ui_1',
      kind: 'base_event',
      createdDay: worldDay,
      deadlineDay: worldDay + 30,
      risk: 'safe',
      status: 'open',
      action: 'spend_over_half_fund',
      councilPick: 'approve',
      sectorId: alliedId,
      amount: medCost,
      payload: {
        rowId: EVENT3_DICH_BENH_ID,
        sectorId: alliedId,
        costCr: medCost,
      },
    };
    pilot.nationInbox = { items: [item] };

    useGameStore.setState({ pilot, adminConfig: admin });
    mount(createElement(CommandInboxTab, { mode: 'decisions' }));

    const card = container!.querySelector(
      `[data-testid="event3-inbox-card-${item.id}"]`
    );
    expect(card).toBeTruthy();
    expect(card!.textContent).toContain('Dịch bệnh');
    expect(card!.textContent).toContain('Mua thuốc');
    expect(card!.textContent).toContain('2.000 CR');
    expect(card!.textContent).toContain('Cách ly');
    expect(card!.textContent).toContain('Bỏ mặc');
    expect(card!.textContent).toContain('Nếu không chọn: chính quyền tự quyết');

    // Click Mua thuốc (option 'approve') => resolves item and deducts 2000 CR
    const buyBtn = card!.querySelector(
      `[data-testid="event3-inbox-opt-${item.id}-approve"]`
    ) as HTMLButtonElement;
    expect(buyBtn).toBeTruthy();
    act(() => {
      buyBtn.click();
    });

    const updated = useGameStore.getState().pilot;
    const resolvedItem = updated.nationInbox?.items.find((x) => x.id === item.id);
    expect(resolvedItem?.status).toBe('approved');
    expect(updated.baseStates[alliedId].life!.fund).toBe(198_000);
  });
});
