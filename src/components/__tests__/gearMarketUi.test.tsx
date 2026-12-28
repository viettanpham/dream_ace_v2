// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import { neighbours } from '../../engine/frontline';
import {
  CHO_BUILDING_ID,
  quoteGearPurchase,
} from '../../engine/gearMarket';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  Fleet,
  GearShipment,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { BaseGearWarehouseSection } from '../base/BaseGearWarehouseSection';
import {
  closeEventMissionDialog,
  getEventMissionDialogTarget,
} from '../EventMissionDialog';
import { BaseLinkChip, safeGetSectorDisplayName } from '../command/BaseLinkChip';
import { CommandGearMarketTab } from '../command/CommandGearMarketTab';
import { CommandReadOnlyProvider } from '../command/CommandReadOnlyContext';
import { COMMAND_GROUPS, COMMAND_TABS } from '../command/CommandView';
import { GearBuyDialog } from '../command/GearBuyDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

const initialSetActiveTab = useGameStore.getState().setActiveTab;
const initialSelectSector = useGameStore.getState().selectSector;
const initialRequestMapFocus = useGameStore.getState().requestMapFocus;
const initialResolveInboxItem = useGameStore.getState().resolveInboxItem;
const initialBuyGearOrder = useGameStore.getState().buyGearOrder;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 50000,
    supply: 80,
    security: 60000,
    score: 35,
    fund: 500000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    patrolSquad: { ready: 6, damagedUntil: [] },
    traits: [],
    buildings: [
      { id: CHO_BUILDING_ID, level: 1, doneDay: null },
      { id: 'tram_van_tai', level: 2, doneDay: null },
    ],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function setupAlliedAndHostileNodes(pilot: PilotAccount) {
  const nodes = getMapNodes();
  const nextBaseStates = { ...pilot.baseStates };
  const capNode =
    nodes.find(
      (n) => nextBaseStates[n.id]?.faction === 'allied' && n.baseType === 'capital'
    ) ??
    nodes.find((n) => nextBaseStates[n.id]?.faction === 'allied') ??
    nodes[0];

  const targetAlliedCount = Math.min(
    Math.max(4, Math.floor(nodes.length / 2)),
    Math.max(4, nodes.length - 2)
  );
  const chain: string[] = [capNode.id];
  const visited = new Set<string>([capNode.id]);
  let qi = 0;
  while (qi < chain.length && chain.length < targetAlliedCount) {
    const cur = chain[qi++];
    for (const nb of neighbours(cur)) {
      if (!visited.has(nb) && chain.length < targetAlliedCount) {
        visited.add(nb);
        chain.push(nb);
      }
    }
  }

  for (const node of nodes) {
    const st = nextBaseStates[node.id];
    const faction = visited.has(node.id) ? 'allied' : 'hostile';
    nextBaseStates[node.id] = {
      ...(st ?? { faction, status: 'operational' as const }),
      faction,
      status: 'operational',
      life: makeLife(st?.life ?? {}),
    };
  }

  const nextPilot: PilotAccount = {
    ...pilot,
    nationFund: 5_000_000,
    credits: 5_000_000,
    baseStates: nextBaseStates,
  };

  const allied = nodes.filter((n) => nextBaseStates[n.id].faction === 'allied');
  const hostile = nodes.filter((n) => nextBaseStates[n.id].faction === 'hostile');
  return { pilot: nextPilot, allied, hostile };
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function setNativeSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value'
  )?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('GEAR-ECON-ALL PART C — UI (Command Chợ GEAR, Buy Dialog, Base Kho GEAR, Base Chips)', () => {
  beforeEach(() => {
    localStorage.clear();
    closeEventMissionDialog();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Vance', 'striker');
    useGameStore.getState().setLanguage('vi');
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    closeEventMissionDialog();
    if (root) {
      act(() => {
        root!.unmount();
      });
    }
    container?.remove();
    container = null;
    root = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: clonePilot(basePilotSnapshot),
        adminConfig: cloneAdmin(baseAdminSnapshot),
        setActiveTab: initialSetActiveTab,
        selectSector: initialSelectSector,
        requestMapFocus: initialRequestMapFocus,
        resolveInboxItem: initialResolveInboxItem,
        buyGearOrder: initialBuyGearOrder,
      });
    }
    vi.restoreAllMocks();
  });

  it('1) registers "Chợ GEAR" in COMMAND_TABS & COMMAND_GROUPS, renders summary, confirm price dialog (old & new), and resets to auto', () => {
    expect(COMMAND_TABS.some((tab) => tab.id === 'gear_market')).toBe(true);
    expect(
      COMMAND_GROUPS.some((g) => g.sections.includes('gear_market'))
    ).toBe(true);

    const { pilot: basePilot, allied } = setupAlliedAndHostileNodes(
      clonePilot(useGameStore.getState().pilot)
    );
    const seller = allied[0];
    const needy = allied[1];

    // Seller has surplus GEAR for sale; needy has garrison gap
    basePilot.baseStates[seller.id].life!.gearStock = [{ level: 5, count: 30 }];
    basePilot.baseStates[needy.id].life!.garrison = { ready: 2, damagedUntil: [] };

    act(() => {
      useGameStore.setState({ pilot: basePilot });
      root!.render(createElement(CommandGearMarketTab));
    });

    const summaryForSale = container!.querySelector(
      '[data-testid="gear-market-summary-forsale"]'
    );
    const summaryShortage = container!.querySelector(
      '[data-testid="gear-market-summary-shortage"]'
    );
    const summaryPrice = container!.querySelector(
      '[data-testid="gear-market-summary-price"]'
    );
    expect(summaryForSale?.textContent).toContain('GEAR');
    expect(summaryShortage?.textContent).toContain(
      safeGetSectorDisplayName('vi', needy.id)
    );
    expect(summaryPrice?.textContent).toContain('CR');

    // Open price confirm dialog -> shows old price & new price -> confirm updates nation override
    const adjustBtn = container!.querySelector(
      '[data-testid="gear-market-adjust-price-btn"]'
    ) as HTMLButtonElement;
    expect(adjustBtn.className).toContain('min-h-[44px]');
    act(() => {
      adjustBtn.click();
    });

    const oldEl = container!.querySelector('[data-testid="gear-price-dialog-old"]');
    const newEl = container!.querySelector('[data-testid="gear-price-dialog-new"]');
    const pctInput = container!.querySelector(
      '[data-testid="gear-price-dialog-input"]'
    ) as HTMLInputElement;
    expect(oldEl?.textContent).toContain('Giá cũ');
    expect(newEl?.textContent).toContain('Giá mới');

    act(() => {
      setNativeInputValue(pctInput, '200');
    });

    const confirmBtn = container!.querySelector(
      '[data-testid="gear-price-dialog-confirm"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });

    expect(useGameStore.getState().pilot.nationGearPriceOverridePct).toBe(200);
    expect(
      container!.querySelector('[data-testid="gear-market-override-active"]')
    ).not.toBeNull();

    // Click [Về tự động] -> clears override back to undefined/null
    const resetBtn = container!.querySelector(
      '[data-testid="gear-market-reset-auto-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      resetBtn.click();
    });
    expect(useGameStore.getState().pilot.nationGearPriceOverridePct).toBeUndefined();
  });

  it('2) renders active shipment sentence + [Xuất kích giải cứu] opening EventMissionDialog, and gear_aid card with amount edit, payer toggle, Approve/Reject', () => {
    const { pilot: basePilot, allied } = setupAlliedAndHostileNodes(
      clonePilot(useGameStore.getState().pilot)
    );
    const fromNode = allied[0];
    const toNode = allied[1];

    const shipment: GearShipment = {
      id: 'gship_ui_1',
      faction: 'allied',
      buyerKind: 'nation',
      fromSectorId: fromNode.id,
      toSectorId: toNode.id,
      gearLevel: 5,
      cargo: 8,
      cargoInitial: 8,
      unitPriceCr: 10000,
      totalPaidCr: 90000,
      status: 'ambushed',
      path: [fromNode.id, toNode.id],
      currentStepIndex: 0,
      startDay: 10,
      departDay: 10,
      arrivalDay: 14,
      totalDays: 4,
      escortName: 'Đoàn Bảo vệ',
      escortTotalCount: 6,
      escortRemaining: 6,
      escortSellerPatrolUsed: 4,
      escortHiredCount: 2,
      ambushBaseId: toNode.id,
      ambushMissionId: 'mis_ho_tong_1',
      ambushStrength: 7,
      ambushExpiresDay: 13,
    };

    const aidItem: NationInboxItem = {
      id: 'aid_ui_1',
      kind: 'gear_aid',
      action: 'subsidy_over_cap',
      sectorId: toNode.id,
      createdDay: 10,
      deadlineDay: 13,
      risk: 'safe',
      councilPick: 'approve',
      status: 'open',
      amount: 120000,
      payload: {
        gap: 6,
        minCount: 1,
        maxCount: 6,
        gearLevel: 5,
        fromSectorId: fromNode.id,
        minAmount: 40000,
        maxAmount: 160000,
      },
    };

    basePilot.worldClock = { ...basePilot.worldClock, worldDay: 11 };
    basePilot.gearShipments = [shipment];
    basePilot.nationInbox = {
      items: [aidItem],
    };

    const resolveSpy = vi.fn(() => ({ ok: true }));

    act(() => {
      useGameStore.setState({
        pilot: basePilot,
        resolveInboxItem: resolveSpy,
      });
      root!.render(createElement(CommandGearMarketTab));
    });

    const fromName = safeGetSectorDisplayName('vi', fromNode.id);
    const toName = safeGetSectorDisplayName('vi', toNode.id);
    const sentenceEl = container!.querySelector(
      `[data-testid="gear-shipment-sentence-${shipment.id}"]`
    );
    expect(sentenceEl?.textContent).toBe(
      `[${fromName}] → [${toName}]: đoàn hộ tống Đoàn Bảo vệ gồm 6 GEAR đang vận chuyển 8 GEAR, còn 3 ngày nữa sẽ tới căn cứ [${toName}] để bàn giao.`
    );

    // Click [Xuất kích giải cứu] -> opens EventMissionDialog for this gearShipment
    const rescueBtn = container!.querySelector(
      `[data-testid="gear-shipment-rescue-btn-${shipment.id}"]`
    ) as HTMLButtonElement;
    expect(rescueBtn).not.toBeNull();
    act(() => {
      rescueBtn.click();
    });
    expect(getEventMissionDialogTarget()).toEqual({
      kind: 'gearShipment',
      shipmentId: shipment.id,
      baseSectorId: toNode.id,
      missionId: 'mis_ho_tong_1',
    });

    // Aid card: edit amount, switch payer to commander, click Approve & Reject
    const amtInput = container!.querySelector(
      `[data-testid="gear-aid-amount-${aidItem.id}"]`
    ) as HTMLInputElement;
    const cmdrPayerBtn = container!.querySelector(
      `[data-testid="gear-aid-payer-commander-${aidItem.id}"]`
    ) as HTMLButtonElement;
    const approveBtn = container!.querySelector(
      `[data-testid="gear-aid-approve-${aidItem.id}"]`
    ) as HTMLButtonElement;
    const rejectBtn = container!.querySelector(
      `[data-testid="gear-aid-reject-${aidItem.id}"]`
    ) as HTMLButtonElement;

    act(() => {
      setNativeInputValue(amtInput, '95000');
      cmdrPayerBtn.click();
    });
    act(() => {
      approveBtn.click();
    });
    expect(resolveSpy).toHaveBeenCalledWith(
      aidItem.id,
      'approve',
      'commander',
      95000
    );

    act(() => {
      rejectBtn.click();
    });
    expect(resolveSpy).toHaveBeenCalledWith(aidItem.id, 'reject');
  });

  it('3) GearBuyDialog quotes directly from engine (escort combo, extra escorts, VSS fleet + collapsible info, route security in words, VAT & bold total) and confirms purchase', () => {
    const { pilot: basePilot, allied } = setupAlliedAndHostileNodes(
      clonePilot(useGameStore.getState().pilot)
    );
    const seller = allied.find((n) => n.baseType !== 'capital') ?? allied[0];
    const dest = allied.find((n) => n.id !== seller.id)!;

    basePilot.baseStates[seller.id].life!.gearStock = [{ level: 5, count: 25 }];
    basePilot.baseStates[seller.id].life!.patrolSquad = { ready: 2, damagedUntil: [] };
    const vssFleet: Fleet = {
      id: 'vss_ui_1',
      name: 'Hạm đội Sao Bắc Đẩu',
      faction: 'ally',
      status: 'at_base',
      locationId: seller.id,
      pool: { ready: 16, damagedUntil: [] },
      flagshipId: 'fs_1',
    } as unknown as Fleet;
    basePilot.fleets = {
      ally: [vssFleet],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    };

    const buySpy = vi.fn(() => ({
      ok: true,
      pilot: basePilot,
      quote: quoteGearPurchase(
        basePilot,
        { fromSectorId: seller.id, toSectorId: dest.id, level: 5, count: 4 },
        useGameStore.getState().adminConfig
      ),
    }));
    const onClose = vi.fn();

    act(() => {
      useGameStore.setState({ pilot: basePilot, buyGearOrder: buySpy });
      root!.render(
        createElement(GearBuyDialog, {
          open: true,
          fromSectorId: seller.id,
          level: 5,
          maxCount: 20,
          onClose,
        })
      );
    });

    // VIP combo option is disabled at non-capital seller with plain-text note
    const comboSelect = container!.querySelector(
      '[data-testid="gear-buy-combo"]'
    ) as HTMLSelectElement;
    if (seller.baseType !== 'capital') {
      const vipOpt = Array.from(comboSelect.options).find((o) => o.value === 'vip');
      expect(vipOpt?.disabled).toBe(true);
      expect(vipOpt?.textContent).toContain('Chỉ tại Thủ đô');
    }

    // Set quantity=4, dest, combo='thuong', extraEscorts=3, select VSS fleet + toggle collapsible info
    const qtyInput = container!.querySelector(
      '[data-testid="gear-buy-quantity"]'
    ) as HTMLInputElement;
    const destSelect = container!.querySelector(
      '[data-testid="gear-buy-deliver-to"]'
    ) as HTMLSelectElement;
    const extraInput = container!.querySelector(
      '[data-testid="gear-buy-extra-escorts"]'
    ) as HTMLInputElement;
    const vssSelect = container!.querySelector(
      '[data-testid="gear-buy-vss-fleet"]'
    ) as HTMLSelectElement;

    act(() => {
      setNativeInputValue(qtyInput, '4');
      setNativeSelectValue(destSelect, dest.id);
      setNativeSelectValue(comboSelect, 'thuong');
      setNativeInputValue(extraInput, '3');
      setNativeSelectValue(vssSelect, vssFleet.id);
    });

    // Collapsible VSS info starts closed, opens on click
    expect(
      container!.querySelector('[data-testid="gear-buy-vss-info-body"]')
    ).toBeNull();
    const infoToggle = container!.querySelector(
      '[data-testid="gear-buy-vss-info-toggle"]'
    ) as HTMLButtonElement;
    act(() => {
      infoToggle.click();
    });
    const infoBody = container!.querySelector(
      '[data-testid="gear-buy-vss-info-body"]'
    );
    expect(infoBody?.textContent).toContain('16 GEAR');

    // Route chips show security band in words
    const secBadge = container!.querySelector(
      `[data-testid="gear-buy-route-sec-${seller.id}"]`
    );
    expect(secBadge?.textContent?.trim().length).toBeGreaterThan(0);

    // Invoice matches engine quoteGearPurchase exactly
    const expectedQuote = quoteGearPurchase(
      basePilot,
      {
        fromSectorId: seller.id,
        toSectorId: dest.id,
        level: 5,
        count: 4,
        escortComboId: 'thuong',
        extraEscorts: 3,
        vssFleetId: vssFleet.id,
        vssGearCount: 4,
      },
      useGameStore.getState().adminConfig
    );
    expect(
      container!.querySelector('[data-testid="gear-buy-invoice-vat"]')?.textContent
    ).toContain(expectedQuote.vatCr.toLocaleString('vi-VN'));
    expect(
      container!.querySelector('[data-testid="gear-buy-invoice-total"]')?.textContent
    ).toContain(expectedQuote.invoiceTotalCr.toLocaleString('vi-VN'));

    // Click [XÁC NHẬN MUA]
    const confirmBtn = container!.querySelector(
      '[data-testid="gear-buy-confirm-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      confirmBtn.click();
    });
    expect(buySpy).toHaveBeenCalledWith('nation', seller.id, dest.id, 5, 4, {
      escortComboId: 'thuong',
      extraEscorts: 3,
      vssFleetId: vssFleet.id,
      vssGearCount: 4,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('4) BaseGearWarehouseSection renders "Kho GEAR — used/cap", per-level %, TRẠNG THÁI, production line, auto switch for allied; gates enemy by intel with no controls', () => {
    const { pilot: basePilot, allied, hostile } = setupAlliedAndHostileNodes(
      clonePilot(useGameStore.getState().pilot)
    );
    const alliedNode = allied[0];
    // Find a hostile node with intel 0 (or restrict allied set so one is deep in fog)
    basePilot.unlockedSectorIds = [alliedNode.id];
    let hostileNode = hostile.find((n) => getEnemyIntelLevel(basePilot, n.id) === 0);
    if (!hostileNode) {
      // Keep only alliedNode as allied so far hostile nodes are outside visibility radius
      for (const n of allied) {
        if (n.id !== alliedNode.id) {
          basePilot.baseStates[n.id].faction = 'hostile';
        }
      }
      hostileNode =
        getMapNodes().find(
          (n) =>
            n.id !== alliedNode.id &&
            getEnemyIntelLevel(basePilot, n.id) === 0
        ) ?? hostile[hostile.length - 1];
    }

    basePilot.baseStates[alliedNode.id].life!.gearStock = [
      { level: 3, count: 10 },
      { level: 5, count: 30 },
    ];
    basePilot.baseStates[alliedNode.id].life!.lastGearMonth = {
      made: 12,
      toGarrison: 4,
      sent: 0,
      sold: 2,
      spentCr: 50000,
      spentNm: 0,
      subsidy: 0,
    };

    basePilot.baseStates[hostileNode.id].life!.gearStock = [{ level: 4, count: 17 }];
    delete basePilot.baseStates[hostileNode.id].life!.intelUntil;
    delete basePilot.baseStates[hostileNode.id].life!.intelLv2Until;

    act(() => {
      useGameStore.setState({ pilot: basePilot });
      root!.render(createElement(BaseGearWarehouseSection, { sectorId: alliedNode.id }));
    });

    expect(
      container!.querySelector('[data-testid="base-gear-warehouse-title"]')?.textContent
    ).toContain('Kho GEAR — 40/');
    expect(
      container!.querySelector('[data-testid="base-gear-bucket-lv3"]')?.textContent
    ).toContain('25%');
    expect(
      container!.querySelector('[data-testid="base-gear-bucket-lv5"]')?.textContent
    ).toContain('75%');
    expect(
      container!.querySelector('[data-testid="base-gear-warehouse-status"]')?.textContent
    ).toContain('TRẠNG THÁI');
    expect(
      container!.querySelector('[data-testid="base-gear-production-line"]')?.textContent
    ).toContain('12');

    // Toggle "Chính quyền tự mua/bán" switch
    const autoSwitch = container!.querySelector(
      '[data-testid="base-gear-auto-switch"]'
    ) as HTMLButtonElement;
    expect(autoSwitch.getAttribute('aria-checked')).toBe('true');
    act(() => {
      autoSwitch.click();
    });
    expect(
      useGameStore.getState().pilot.baseStates[alliedNode.id].life?.gearMarketAuto
    ).toBe(false);

    // Enemy base intel 0 -> hidden, no numbers, no controls
    act(() => {
      root!.render(createElement(BaseGearWarehouseSection, { sectorId: hostileNode.id }));
    });
    expect(
      container!.querySelector('[data-testid="base-gear-warehouse-enemy-hidden"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="base-gear-auto-switch"]')
    ).toBeNull();

    // Enemy base with intelUntil >= worldDay -> shows buckets, STILL no controls
    const pilotIntelHigh = clonePilot(useGameStore.getState().pilot);
    pilotIntelHigh.baseStates[hostileNode.id].life!.intelUntil = 9999;
    act(() => {
      useGameStore.setState({ pilot: pilotIntelHigh });
      root!.render(createElement(BaseGearWarehouseSection, { sectorId: hostileNode.id }));
    });
    const lv2El = container!.querySelector(
      '[data-testid="base-gear-warehouse-enemy-lv2"]'
    );
    expect(lv2El?.textContent).toContain('17 GEAR');
    expect(
      container!.querySelector('[data-testid="base-gear-auto-switch"]')
    ).toBeNull();
  });

  it('5) Base chips jump directly to map outside battle, and open BaseInfoDialog only during battle (no map jump)', () => {
    const { pilot: basePilot, allied } = setupAlliedAndHostileNodes(
      clonePilot(useGameStore.getState().pilot)
    );
    const target = allied[0];

    const setActiveTabSpy = vi.fn();
    const selectSectorSpy = vi.fn();
    const requestMapFocusSpy = vi.fn();

    // Outside battle: jumps to map
    act(() => {
      useGameStore.setState({
        pilot: basePilot,
        setActiveTab: setActiveTabSpy,
        selectSector: selectSectorSpy,
        requestMapFocus: requestMapFocusSpy,
      });
      root!.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: false,
          inBattle: false,
          children: createElement(BaseLinkChip, {
            sectorId: target.id,
            jumpToMapOutOfBattle: true,
          }),
        })
      );
    });

    const chipOut = container!.querySelector(
      `[data-testid="base-link-chip-${target.id}"]`
    ) as HTMLButtonElement;
    expect(chipOut.className).toContain('min-h-[44px]');
    act(() => {
      chipOut.click();
    });

    expect(setActiveTabSpy).toHaveBeenCalledWith('map');
    expect(selectSectorSpy).toHaveBeenCalledWith(target.id);
    expect(requestMapFocusSpy).toHaveBeenCalledWith(target.id);
    expect(
      container!.querySelector('[data-testid="base-info-dialog"]')
    ).toBeNull();

    // Inside battle: opens info dialog ONLY (no map jump)
    setActiveTabSpy.mockClear();
    selectSectorSpy.mockClear();
    requestMapFocusSpy.mockClear();

    act(() => {
      root!.render(
        createElement(CommandReadOnlyProvider, {
          readOnly: true,
          inBattle: true,
          children: createElement(BaseLinkChip, {
            sectorId: target.id,
            jumpToMapOutOfBattle: true,
          }),
        })
      );
    });

    const chipIn = container!.querySelector(
      `[data-testid="base-link-chip-${target.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      chipIn.click();
    });

    expect(setActiveTabSpy).not.toHaveBeenCalled();
    expect(selectSectorSpy).not.toHaveBeenCalled();
    expect(requestMapFocusSpy).not.toHaveBeenCalled();
    expect(
      container!.querySelector('[data-testid="base-info-dialog"]')
    ).not.toBeNull();
  });
});
