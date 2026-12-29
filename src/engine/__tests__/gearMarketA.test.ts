import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { getBaseGarrisonCap } from '../baseEconomy';
import { computeGearUnitPrice, getGearSaleMult } from '../baseProduction';
import { estimateGearMaxHp } from '../baseSiege';
import { sanitizeBaseLifeConfig } from '../baseLifeConfig';
import { SPARE_GEAR_BUILDING_ID } from '../gearRecovery';
import { expireInbox } from '../nationInbox';
import { sanitizeNationConfig } from '../nationConfig';
import {
  buyGear,
  CHO_BUILDING_ID,
  computeGearMarketUnitPrice,
  computeGearPurchaseTax,
  computeGearWarehouseCapacity,
  computeGraphHopsBetween,
  depositProducedGearToWarehouse,
  getBaseGearWarehouseStatus,
  getGearStockTotal,
  getGearTradeBoard,
  migrateSpareDockToGearStock,
  setBaseGearPriceOverride,
  setNationGearPriceOverride,
  tickGearMarketAutoForDay,
  TRAM_THUONG_MAI_BUILDING_ID,
} from '../gearMarket';
import type { AdminConfig, BaseLifeState, PilotAccount } from '../../types/game';

const BASE_ADMIN: AdminConfig = createDefaultAdminConfig();

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 80,
    security: 60000,
    score: 40,
    fund: 50000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makePilot(): PilotAccount {
  const base = createFreshCampaignState('Pilot', 'striker').pilot;
  const nodes = getMapNodes();
  const nextBaseStates = { ...base.baseStates };

  // Build a connected cluster of at least 6 allied bases starting from allied capital (or node 0)
  const capNode =
    nodes.find((n) => nextBaseStates[n.id]?.faction === 'allied' && n.baseType === 'capital') ??
    nodes.find((n) => nextBaseStates[n.id]?.faction === 'allied') ??
    nodes[0];

  const targetAlliedCount = Math.min(Math.max(4, Math.floor(nodes.length / 2)), Math.max(4, nodes.length - 2));
  const alliedChain: string[] = [capNode.id];
  const visited = new Set<string>([capNode.id]);
  let qi = 0;
  while (qi < alliedChain.length && alliedChain.length < targetAlliedCount) {
    const cur = alliedChain[qi++];
    for (const nb of neighbours(cur)) {
      if (!visited.has(nb) && alliedChain.length < targetAlliedCount) {
        visited.add(nb);
        alliedChain.push(nb);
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

  return {
    ...base,
    baseStates: nextBaseStates,
  };
}

function getAlliedNodes(pilot: PilotAccount) {
  return getMapNodes().filter(
    (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
  );
}

function getHostileNodes(pilot: PilotAccount) {
  return getMapNodes().filter(
    (n) => pilot.baseStates?.[n.id]?.faction === 'hostile'
  );
}

function withBaseLife(
  pilot: PilotAccount,
  sectorId: string,
  patch: Partial<BaseLifeState>,
  factionOverride?: 'allied' | 'hostile'
): PilotAccount {
  const prev = pilot.baseStates[sectorId];
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...prev,
        ...(factionOverride ? { faction: factionOverride } : {}),
        status: 'operational',
        life: {
          ...prev.life!,
          ...patch,
        },
      },
    },
  };
}

describe('GEAR-ECON-ALL PART A — Kho GEAR, pricing, board, buyGear & gear_aid', () => {
  it('1) migrates spare dock stock into life.gearStock and computes capacity across base types', () => {
    const pilot = makePilot();
    const baseLifeCfg = sanitizeBaseLifeConfig(BASE_ADMIN.baseLife);
    const nodes = getMapNodes();
    const capitalNode = nodes.find((n) => n.baseType === 'capital') ?? {
      ...nodes[0],
      baseType: 'capital' as const,
    };
    const normalNode =
      nodes.find((n) => n.baseType === 'outpost' || n.baseType === 'colony') ??
      { ...nodes[1], baseType: 'outpost' as const };
    const shipyardNode =
      nodes.find(
        (n) =>
          n.baseType === 'shipyard' ||
          n.baseType === 'fortress' ||
          n.baseType === 'logistics_hub'
      ) ?? { ...normalNode, baseType: 'shipyard' as const };

    const lifeWithDock: BaseLifeState = {
      ...pilot.baseStates[normalNode.id].life!,
      buildings: [{ id: SPARE_GEAR_BUILDING_ID, level: 5, doneDay: null }],
      gearStock: undefined,
      spareDamagedUntil: undefined,
    };

    // Level 5 dock => base 100 + 10*(5-1) = 140
    expect(
      computeGearWarehouseCapacity(normalNode, lifeWithDock, BASE_ADMIN.gearMarket)
    ).toBe(140);
    expect(
      computeGearWarehouseCapacity(shipyardNode, lifeWithDock, BASE_ADMIN.gearMarket)
    ).toBe(280);
    expect(
      computeGearWarehouseCapacity(capitalNode, lifeWithDock, BASE_ADMIN.gearMarket)
    ).toBe(14000);

    // Spare dock migration seeds life.gearStock from free spare slots
    const migrated = migrateSpareDockToGearStock(
      lifeWithDock,
      normalNode,
      pilot,
      baseLifeCfg,
      BASE_ADMIN.baseTypes,
      BASE_ADMIN.gearMarket
    );
    expect(Array.isArray(migrated.gearStock)).toBe(true);
    expect(getGearStockTotal(migrated.gearStock)).toBeGreaterThan(0);

    // Calling migration again is idempotent (preserves existing gearStock)
    const migratedAgain = migrateSpareDockToGearStock(
      migrated,
      normalNode,
      pilot,
      baseLifeCfg,
      BASE_ADMIN.baseTypes,
      BASE_ADMIN.gearMarket
    );
    expect(migratedAgain.gearStock).toEqual(migrated.gearStock);
  });

  it('2) routes production into own garrison gap -> spare reserve -> offer rest, and sells oldest surplus when full', () => {
    let pilot = makePilot();
    const baseLifeCfg = sanitizeBaseLifeConfig(BASE_ADMIN.baseLife);
    const allied = getAlliedNodes(pilot);
    const baseNode = allied.find((n) => n.baseType !== 'capital') ?? allied[0];
    const baseLife = pilot.baseStates[baseNode.id].life!;
    const gCap = getBaseGarrisonCap(baseLife, baseNode.baseType, baseLifeCfg);

    // Put base 4 GEAR short of garrison cap, with small kho capacity (10)
    const smallCapAdmin: AdminConfig = {
      ...BASE_ADMIN,
      gearMarket: {
        ...BASE_ADMIN.gearMarket!,
        warehouseBaseCap: 10,
        warehouseCapPerLevel: 0,
      },
    };
    pilot = withBaseLife(pilot, baseNode.id, {
      garrison: { ready: Math.max(0, gCap - 4), damagedUntil: [] },
      buildings: [{ id: CHO_BUILDING_ID, level: 1, doneDay: null }],
      gearStock: [{ level: 2, count: 6 }],
      fund: 0,
    });

    // Produce 12 GEAR at level 6:
    // 4 fill garrison gap -> 8 go into kho (existing 6 at lv2 + 8 at lv6 = 14) -> cap 10 => overflow 4 sold from oldest (lv2)!
    const res = depositProducedGearToWarehouse(
      pilot,
      baseNode.id,
      6,
      12,
      10,
      smallCapAdmin
    );
    expect(res.toGarrison).toBe(4);
    expect(res.overflowSold).toBe(4);
    expect(res.overflowSoldCr).toBeGreaterThan(0);

    const status = getBaseGearWarehouseStatus(res.pilot, baseNode.id, smallCapAdmin);
    expect(status.used).toBe(10);
    // Oldest lv2 bucket reduced from 6 -> 2; newest lv6 kept intact at 8
    expect(status.buckets.find((b) => b.level === 2)?.total).toBe(2);
    expect(status.buckets.find((b) => b.level === 6)?.total).toBe(8);
    // Reserve takes highest levels first, rest offered for sale
    expect(status.reservedTotal + status.offeredTotal).toBe(10);
    expect(res.pilot.baseStates[baseNode.id].life!.fund).toBeGreaterThan(0);
  });

  it('3) computes demand unit price, applies manual % overrides (base > council > admin) until reset, and splits purchase tax', () => {
    let pilot = makePilot();
    const allied = getAlliedNodes(pilot);
    const sellerNode = allied.find((n) => n.baseType !== 'capital') ?? allied[0];
    pilot = withBaseLife(pilot, sellerNode.id, {
      buildings: [{ id: CHO_BUILDING_ID, level: 1, doneDay: null }],
      gearStock: [{ level: 5, count: 20 }],
    });

    const baseLifeCfg = sanitizeBaseLifeConfig(BASE_ADMIN.baseLife);
    const hp = estimateGearMaxHp(5);
    const prodCostCr = computeGearUnitPrice(
      { level: 5, hp },
      baseLifeCfg.production
    ).cr;
    const saleMult = getGearSaleMult(sellerNode);

    // Exact demand formula with stock=50, gap=50 -> ratio 0.5 -> 1.3 - 0.25 = 1.05
    const pAuto = computeGearMarketUnitPrice(pilot, sellerNode.id, 5, BASE_ADMIN, {
      stockOverride: 50,
      gapOverride: 50,
    });
    const expectedAuto = Math.round(prodCostCr * 1.5 * 1.05 * saleMult);
    expect(pAuto.overrideLayer).toBe('auto');
    expect(pAuto.unitPriceCr).toBe(expectedAuto);

    // Extreme surplus (stock=100, gap=0) -> clamped to 0.8
    const pLow = computeGearMarketUnitPrice(pilot, sellerNode.id, 5, BASE_ADMIN, {
      stockOverride: 100,
      gapOverride: 0,
    });
    expect(pLow.demandMult).toBeCloseTo(0.8, 4);

    // Admin override -> overridden by council -> overridden by base -> reset back to auto
    const adminOverCfg: AdminConfig = {
      ...BASE_ADMIN,
      gearMarket: { ...BASE_ADMIN.gearMarket!, manualPricePct: 200 },
    };
    const pAdmin = computeGearMarketUnitPrice(pilot, sellerNode.id, 5, adminOverCfg);
    expect(pAdmin.overrideLayer).toBe('admin');
    expect(pAdmin.unitPriceCr).toBe(Math.round(prodCostCr * 2.0 * saleMult));

    const withCouncil = setNationGearPriceOverride(pilot, 'allied', 175);
    const pCouncil = computeGearMarketUnitPrice(withCouncil, sellerNode.id, 5, adminOverCfg);
    expect(pCouncil.overrideLayer).toBe('council');
    expect(pCouncil.unitPriceCr).toBe(Math.round(prodCostCr * 1.75 * saleMult));

    const withBase = setBaseGearPriceOverride(withCouncil, sellerNode.id, 140);
    const pBase = computeGearMarketUnitPrice(withBase, sellerNode.id, 5, adminOverCfg);
    expect(pBase.overrideLayer).toBe('base');
    expect(pBase.unitPriceCr).toBe(Math.round(prodCostCr * 1.4 * saleMult));

    // Reset base & council overrides -> falls back to auto when admin override is 0
    const resetPilot = setNationGearPriceOverride(
      setBaseGearPriceOverride(withBase, sellerNode.id, null),
      'allied',
      null
    );
    const pReset = computeGearMarketUnitPrice(resetPilot, sellerNode.id, 5, BASE_ADMIN);
    expect(pReset.overrideLayer).toBe('auto');

    // Purchase tax comes out of gross price (base + nation + sellerNet = gross)
    const taxAdmin: AdminConfig = {
      ...BASE_ADMIN,
      baseLife: {
        ...baseLifeCfg,
        jobs: {
          ...baseLifeCfg.jobs!,
          purchaseTax: { basePct: 5, nationPct: 3 },
        },
      },
    };
    const tax = computeGearPurchaseTax(
      100000,
      sellerNode,
      pilot.baseStates[sellerNode.id].life!,
      taxAdmin
    );
    expect(tax.baseTaxCr + tax.nationTaxCr + tax.sellerNetCr).toBe(100000);
    expect(tax.baseTaxCr).toBeGreaterThanOrEqual(5000);
    expect(tax.nationTaxCr).toBe(3000);
  });

  it('4) enforces Cho requirement, Trade Centre global listing vs 2-hop local visibility, and blocks cross-faction trade', () => {
    let pilot = makePilot();
    const allied = getAlliedNodes(pilot);
    const hostile = getHostileNodes(pilot);
    expect(allied.length).toBeGreaterThanOrEqual(4);
    expect(hostile.length).toBeGreaterThanOrEqual(1);

    // Find two non-capital allied nodes with maximal hop distance
    let viewerNode = allied[0];
    let farSeller = allied[allied.length - 1];
    let maxHops = -1;
    for (const a of allied) {
      for (const b of allied) {
        if (a.id === b.id || a.baseType === 'capital' || b.baseType === 'capital') continue;
        const res = computeGraphHopsBetween(a.id, b.id, 'allied', pilot);
        const h = res ? res.hops : -1;
        if (h > maxHops) {
          maxHops = h;
          viewerNode = a;
          farSeller = b;
        }
      }
    }

    // Remove capital operational status temporarily so faction has NO Trade Centre
    for (const n of allied) {
      if (n.baseType === 'capital') {
        pilot = {
          ...pilot,
          baseStates: {
            ...pilot.baseStates,
            [n.id]: { ...pilot.baseStates[n.id], status: 'damaged' },
          },
        };
      }
    }

    // Give farSeller a Cho and surplus GEAR; give hostile[0] a Cho and surplus GEAR
    pilot = withBaseLife(pilot, farSeller.id, {
      buildings: [{ id: CHO_BUILDING_ID, level: 1, doneDay: null }],
      gearStock: [{ level: 4, count: 40 }],
    });
    pilot = withBaseLife(pilot, hostile[0].id, {
      buildings: [{ id: CHO_BUILDING_ID, level: 1, doneDay: null }],
      gearStock: [{ level: 4, count: 40 }],
    });

    // Without Trade Centre and maxHops > 2, viewerNode cannot see farSeller
    if (maxHops > 2) {
      const localBoard = getGearTradeBoard(pilot, 'allied', BASE_ADMIN, viewerNode.id);
      expect(localBoard.hasTradeCentre).toBe(false);
      expect(localBoard.listings.some((r) => r.sectorId === farSeller.id)).toBe(false);
    }
    // Hostile seller NEVER appears on allied board
    const alliedBoardNoHub = getGearTradeBoard(pilot, 'allied', BASE_ADMIN, viewerNode.id);
    expect(alliedBoardNoHub.listings.some((r) => r.sectorId === hostile[0].id)).toBe(false);

    // Adding a tram_thuong_mai (Trade Centre) makes every allied Cho visible globally
    pilot = withBaseLife(pilot, viewerNode.id, {
      buildings: [{ id: TRAM_THUONG_MAI_BUILDING_ID, level: 1, doneDay: null }],
    });
    const hubBoard = getGearTradeBoard(pilot, 'allied', BASE_ADMIN, viewerNode.id);
    expect(hubBoard.hasTradeCentre).toBe(true);
    expect(hubBoard.listings.some((r) => r.sectorId === farSeller.id)).toBe(true);
    expect(hubBoard.listings.some((r) => r.sectorId === hostile[0].id)).toBe(false);

    // Removing Cho from farSeller removes it from the board
    pilot = withBaseLife(pilot, farSeller.id, { buildings: [] });
    const afterRemoveCho = getGearTradeBoard(pilot, 'allied', BASE_ADMIN, viewerNode.id);
    expect(afterRemoveCho.listings.some((r) => r.sectorId === farSeller.id)).toBe(false);

    // Cross-faction buyGear is rejected
    const crossRes = buyGear(
      pilot,
      'nation',
      hostile[0].id,
      viewerNode.id,
      4,
      1,
      BASE_ADMIN
    );
    expect(crossRes.ok).toBe(false);
  });

  it('5) auto-buys when cheaper than recruiting, creates gear_aid inbox when broke, and council auto-approves on timeout with nation fund', () => {
    let pilot = makePilot();
    const baseLifeCfg = sanitizeBaseLifeConfig(BASE_ADMIN.baseLife);
    const nationCfg = sanitizeNationConfig(BASE_ADMIN.nation);
    const allied = getAlliedNodes(pilot);
    const sellerNode = allied.find((n) => n.baseType === 'capital') ?? allied[0];
    const richBuyer = allied.find((n) => n.id !== sellerNode.id)!;
    const brokeBuyer = allied.find(
      (n) => n.id !== sellerNode.id && n.id !== richBuyer.id
    )!;

    // Make market price very cheap (10% of prod cost) so it is guaranteed cheaper than recruiting
    const cheapAdmin: AdminConfig = {
      ...BASE_ADMIN,
      gearMarket: {
        ...BASE_ADMIN.gearMarket!,
        manualPricePct: 10,
      },
    };

    // Seller has Cho, transport fleet crew, and plenty of GEAR for sale
    pilot = withBaseLife(pilot, sellerNode.id, {
      pop: 50000,
      buildings: [
        { id: CHO_BUILDING_ID, level: 1, doneDay: null },
        { id: 'tram_van_tai', level: 3, doneDay: null },
      ],
      gearStock: [{ level: 5, count: 60 }],
      gearMarketAuto: true,
    });

    // Rich buyer has a garrison gap and plenty of fund -> auto-buys immediately
    const richCap = getBaseGarrisonCap(
      pilot.baseStates[richBuyer.id].life!,
      richBuyer.baseType,
      baseLifeCfg
    );
    pilot = withBaseLife(pilot, richBuyer.id, {
      garrison: { ready: Math.max(0, richCap - 5), damagedUntil: [] },
      fund: 5_000_000,
      gearStock: [],
      gearMarketAuto: true,
    });

    // Broke buyer has a garrison gap and 0 fund -> emits 'gear_aid' inbox item
    const brokeCap = getBaseGarrisonCap(
      pilot.baseStates[brokeBuyer.id].life!,
      brokeBuyer.baseType,
      baseLifeCfg
    );
    pilot = withBaseLife(pilot, brokeBuyer.id, {
      garrison: { ready: Math.max(0, brokeCap - 4), damagedUntil: [] },
      fund: 0,
      gearStock: [],
      gearMarketAuto: true,
    });
    pilot = {
      ...pilot,
      nationFund: 10_000_000,
      nationInbox: { items: [] },
    };

    const tickRes = tickGearMarketAutoForDay(pilot, 5, cheapAdmin);
    expect(tickRes.boughtCount).toBeGreaterThan(0);
    expect(tickRes.aidRequestsCreated).toBeGreaterThanOrEqual(1);

    const aidItem = (tickRes.pilot.nationInbox?.items ?? []).find(
      (it) => it.kind === 'gear_aid' && it.sectorId === brokeBuyer.id
    );
    expect(aidItem).toBeDefined();
    expect(aidItem!.status).toBe('open');

    // Advance past deadlineDay -> expireInbox auto-approves using nation fund!
    const nationFundBefore = tickRes.pilot.nationFund ?? 0;
    const shipCountBefore = (tickRes.pilot.gearShipments ?? []).length;
    const expired = expireInbox(
      tickRes.pilot,
      aidItem!.deadlineDay + 1,
      nationCfg,
      baseLifeCfg
    );
    const resolvedItem = (expired.pilot.nationInbox?.items ?? []).find(
      (it) => it.id === aidItem!.id
    );
    expect(resolvedItem?.status).toBe('approved');
    expect(resolvedItem?.resolvedBy).toBe('council');
    expect(expired.pilot.nationFund ?? 0).toBeLessThan(nationFundBefore);
    // Either created a shipment for brokeBuyer or funded brokeBuyer directly
    const createdShip = (expired.pilot.gearShipments ?? []).length > shipCountBefore;
    const fundedBase =
      (expired.pilot.baseStates[brokeBuyer.id].life?.fund ?? 0) > 0;
    expect(createdShip || fundedBase).toBe(true);
  });
});
