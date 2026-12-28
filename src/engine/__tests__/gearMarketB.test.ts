import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { getBaseGroupPool, setBaseGroupPool } from '../forceCommit';
import { launchWorldOpForFaction } from '../worldOps';
import {
  buyGear,
  CHO_BUILDING_ID,
  computeComboEscortCost,
  computeVssEscortCost,
  computeVssEscortRatio,
  DEFAULT_GEAR_ESCORT_COMBOS,
  getAllowedVssHireSizes,
  getBaseGearWarehouseStatus,
  quoteGearPurchase,
  resolveGearShipmentAmbushResult,
  tickGearShipmentsForDay,
  triggerGearShipmentAmbush,
} from '../gearMarket';
import type { AdminConfig, BaseLifeState, Fleet, PilotAccount } from '../../types/game';

const BASE_ADMIN: AdminConfig = createDefaultAdminConfig();

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 50000,
    supply: 80,
    security: 60000,
    score: 40,
    fund: 500000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [
      { id: CHO_BUILDING_ID, level: 1, doneDay: null },
      { id: 'tram_van_tai', level: 3, doneDay: null },
    ],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeWorldPilot(): PilotAccount {
  const base = createFreshCampaignState('Pilot', 'striker').pilot;
  const nodes = getMapNodes();
  const nextBaseStates = { ...base.baseStates };

  const capNode =
    nodes.find((n) => nextBaseStates[n.id]?.faction === 'allied' && n.baseType === 'capital') ??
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

  return {
    ...base,
    nationFund: 5_000_000,
    credits: 5_000_000,
    baseStates: nextBaseStates,
  };
}

function withBaseLife(
  pilot: PilotAccount,
  sectorId: string,
  patch: Partial<BaseLifeState>
): PilotAccount {
  const prev = pilot.baseStates[sectorId];
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...prev,
        status: 'operational',
        life: {
          ...prev.life!,
          ...patch,
        },
      },
    },
  };
}

function makeIdleVssFleet(id: string, sectorId: string, ready: number): Fleet {
  return {
    id,
    name: `VSS ${id}`,
    faction: 'ally',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready, damagedUntil: [] },
    flagshipId: `fs_${id}`,
  } as unknown as Fleet;
}

describe('GEAR-ECON-ALL PART B — Shipments, escorts, VSS elite, VAT & ambush', () => {
  it('1) waits when no transport fleet is free, departs once free, travels by hops, delivers GEAR and emits arrival news', () => {
    let pilot = makeWorldPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    const seller = allied[0];
    const buyer = allied.find((n) => n.id !== seller.id && neighbours(seller.id).includes(n.id)) ?? allied[1];

    // Seller has pop=0 => 0 crewed/free transport fleets, plus 30 lv5 GEAR in kho
    pilot = withBaseLife(pilot, seller.id, {
      pop: 0,
      buildings: [
        { id: CHO_BUILDING_ID, level: 1, doneDay: null },
        { id: 'tram_van_tai', level: 1, doneDay: null },
      ],
      gearStock: [{ level: 5, count: 30 }],
    });
    pilot = withBaseLife(pilot, buyer.id, {
      gearStock: [],
    });

    const buyRes = buyGear(pilot, 'nation', seller.id, buyer.id, 5, 6, BASE_ADMIN, {
      day: 1,
    });
    expect(buyRes.ok).toBe(true);
    expect(buyRes.shipment?.status).toBe('waiting_transport');

    // Restore seller pop so transport fleet becomes free -> next daily tick moves shipment to in_transit
    let p = withBaseLife(buyRes.pilot, seller.id, { pop: 50000 });
    const tick1 = tickGearShipmentsForDay(p, 2, BASE_ADMIN, () => 0.99);
    const shAfterDepart = (tick1.pilot.gearShipments ?? []).find(
      (s) => s.id === buyRes.shipment!.id
    );
    expect(shAfterDepart?.status).toBe('in_transit');

    // Advance past arrivalDay with no ambush -> arrives and delivers GEAR + emits arrived news
    const arrivalDay = shAfterDepart!.arrivalDay;
    const tickArrive = tickGearShipmentsForDay(
      tick1.pilot,
      arrivalDay,
      BASE_ADMIN,
      () => 0.99
    );
    const shDone = (tickArrive.pilot.gearShipments ?? []).find(
      (s) => s.id === buyRes.shipment!.id
    );
    expect(shDone?.status).toBe('arrived');
    expect(
      tickArrive.news.some(
        (n) => n.kind === 'gear_shipment' && n.params?.type === 'arrived'
      )
    ).toBe(true);

    // Buyer received GEAR (either into garrison gap or kho)
    const buyerWh = getBaseGearWarehouseStatus(tickArrive.pilot, buyer.id, BASE_ADMIN);
    const buyerGarAfter = getBaseGroupPool(
      tickArrive.pilot.baseStates[buyer.id].life!,
      'garrison'
    ).ready;
    const buyerGarBefore = getBaseGroupPool(
      pilot.baseStates[buyer.id].life!,
      'garrison'
    ).ready;
    expect(buyerWh.used + (buyerGarAfter - buyerGarBefore)).toBe(6);
  });

  it('2) prices normal escort combos (1680/2925/4480/8640), enforces VIP capital-only, extra n*500, and seller patrol shortfall', () => {
    const cfg = BASE_ADMIN.gearMarket!;
    const [thuong, anToan, baoVe, vip] = DEFAULT_GEAR_ESCORT_COMBOS;
    expect(computeComboEscortCost(thuong, cfg)).toBe(1680);
    expect(computeComboEscortCost(anToan, cfg)).toBe(2925);
    expect(computeComboEscortCost(baoVe, cfg)).toBe(4480);
    expect(computeComboEscortCost(vip, cfg)).toBe(8640);

    let pilot = makeWorldPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    const capitalNode = allied.find((n) => n.baseType === 'capital') ?? allied[0];
    const nonCapNode = allied.find((n) => n.baseType !== 'capital') ?? allied[1];

    // Give both sellers Cho + stock; give nonCapNode only 3 patrol GEAR
    pilot = withBaseLife(pilot, capitalNode.id, {
      buildings: [
        { id: CHO_BUILDING_ID, level: 1, doneDay: null },
        { id: 'tram_van_tai', level: 3, doneDay: null },
      ],
      gearStock: [{ level: 5, count: 40 }],
      patrolSquad: { ready: 10, damagedUntil: [] },
    });
    pilot = withBaseLife(pilot, nonCapNode.id, {
      buildings: [
        { id: CHO_BUILDING_ID, level: 1, doneDay: null },
        { id: 'tram_van_tai', level: 3, doneDay: null },
      ],
      gearStock: [{ level: 5, count: 40 }],
      patrolSquad: { ready: 3, damagedUntil: [] },
    });

    // VIP at non-capital seller is rejected
    const qVipBad = quoteGearPurchase(
      pilot,
      {
        fromSectorId: nonCapNode.id,
        toSectorId: capitalNode.id,
        level: 5,
        count: 2,
        escortComboId: 'vip',
      },
      BASE_ADMIN
    );
    expect(qVipBad.valid).toBe(false);
    expect(qVipBad.reason).toBe('vip_capital_only');

    // VIP at capital seller is valid and costs 8640
    if (capitalNode.baseType === 'capital') {
      const qVipOk = quoteGearPurchase(
        pilot,
        {
          fromSectorId: capitalNode.id,
          toSectorId: nonCapNode.id,
          level: 5,
          count: 2,
          escortComboId: 'vip',
        },
        BASE_ADMIN
      );
      expect(qVipOk.valid).toBe(true);
      expect(qVipOk.comboCostCr).toBe(8640);
    }

    // Bảo vệ (8) + 10 extra escorts (= 18 wanted) with only 3 seller patrol ready:
    // 3 from seller patrol, 15 hired shortfall; extra cost = 10 * 500 = 5000 (no cap)
    const qShortfall = quoteGearPurchase(
      pilot,
      {
        fromSectorId: nonCapNode.id,
        toSectorId: capitalNode.id,
        level: 5,
        count: 2,
        escortComboId: 'bao_ve',
        extraEscorts: 10,
      },
      BASE_ADMIN
    );
    expect(qShortfall.valid).toBe(true);
    expect(qShortfall.comboCostCr).toBe(4480);
    expect(qShortfall.extraEscortCostCr).toBe(5000);
    expect(qShortfall.escortSellerPatrolUsed).toBe(3);
    expect(qShortfall.escortHiredCount).toBe(15);
  });

  it('3) matches exact required VSS & VAT numbers: 12 VSS@0.5=26400, 3 hops=30360, allowed sizes, invoice 400000+1680+26400+VAT=470888', () => {
    const cfg = BASE_ADMIN.gearMarket!;

    // 12 VSS at seller (0 hops), ratio 0.5 => 2000 * 12 * (100 + 12*10)/100 * 0.5 = 52800 * 0.5 = 26400
    const vssLocal = computeVssEscortCost({
      n: 12,
      hopsToSeller: 0,
      ratio: 0.5,
      gearMarketCfg: cfg,
    });
    expect(vssLocal.finalCost).toBe(26400);

    // 12 VSS from capital 3 hops, ratio 0.5 => (52800 + 3 * 1200 * 2.2) * 0.5 = (52800 + 7920) * 0.5 = 30360
    const vss3Hops = computeVssEscortCost({
      n: 12,
      hopsToSeller: 3,
      ratio: 0.5,
      gearMarketCfg: cfg,
    });
    expect(vss3Hops.finalCost).toBe(30360);
    expect(vss3Hops.stagingDays).toBe(3);

    // Ratio progression: start 0.1, +0.1 per 30 world years, max 1.0 => 120 years = 0.5
    const daysPerYear = (BASE_ADMIN.worldTime?.daysPerMonth ?? 30) * 12;
    expect(computeVssEscortRatio(0, BASE_ADMIN)).toBe(0.1);
    expect(computeVssEscortRatio(120 * daysPerYear, BASE_ADMIN)).toBe(0.5);
    expect(computeVssEscortRatio(500 * daysPerYear, BASE_ADMIN)).toBe(1.0);

    // Allowed sizes: leftover must be 0 or >= 4
    // With 15 ready: 4 (left 11), 6 (left 9), 8 (left 7), NOT 12 (left 3 < 4), plus full 15 (left 0)
    expect(getAllowedVssHireSizes(15)).toEqual([4, 6, 8, 15]);
    // With 16 ready: 4, 6, 8, 12 (left 4 >= 4), 16 (left 0)
    expect(getAllowedVssHireSizes(16)).toEqual([4, 6, 8, 12, 16]);

    // Exact invoice check: goods 400000 + Thường (1680) + 12 VSS@0.5 (26400) = 428080; VAT 10% = 42808 => Total = 470888
    let pilot = makeWorldPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    const seller = allied[0];
    const buyer = allied.find((n) => n.id !== seller.id)!;
    const fleet = makeIdleVssFleet('vss_elite_1', seller.id, 16);

    pilot = withBaseLife(pilot, seller.id, {
      gearStock: [{ level: 5, count: 60 }],
      patrolSquad: { ready: 6, damagedUntil: [] },
    });
    pilot = {
      ...pilot,
      worldClock: { ...pilot.worldClock, worldDay: 120 * daysPerYear },
      fleets: {
        ally: [fleet],
        enemy: pilot.fleets?.enemy ?? [],
        reserve: pilot.fleets?.reserve ?? { ally: 0, enemy: 0 },
      },
      credits: 1_000_000,
      nationFund: 100_000,
    };

    // Quote with unitPriceOverrideCr so goods subtotal is 400000 (40 GEAR * 10000 CR)
    const exactUnitQuote = quoteGearPurchase(
      pilot,
      {
        fromSectorId: seller.id,
        toSectorId: buyer.id,
        level: 5,
        count: 40,
        escortComboId: 'thuong',
        vssFleetId: fleet.id,
        vssGearCount: 12,
        unitPriceOverrideCr: 10000,
      },
      BASE_ADMIN
    );
    expect(exactUnitQuote.valid).toBe(true);
    expect(exactUnitQuote.gearSubtotalCr).toBe(400000);
    expect(exactUnitQuote.comboCostCr).toBe(1680);
    expect(exactUnitQuote.vssCostCr).toBe(26400);
    expect(exactUnitQuote.preVatTotalCr).toBe(428080);
    expect(exactUnitQuote.vatCr).toBe(42808);
    expect(exactUnitQuote.invoiceTotalCr).toBe(470888);

    // Execute buyGear with chi_huy payer and verify VAT is credited to nationFund & nationLedger
    const nationBefore = pilot.nationFund ?? 0;
    const res = buyGear(pilot, 'chi_huy', seller.id, buyer.id, 5, 10, BASE_ADMIN, {
      escortComboId: 'thuong',
      vssFleetId: fleet.id,
      vssGearCount: 12,
      day: 120 * daysPerYear,
    });
    expect(res.ok).toBe(true);
    expect(res.quote.vatCr).toBe(
      Math.round((res.quote.preVatTotalCr * cfg.vatPct) / 100)
    );
    expect(res.pilot.nationFund).toBeGreaterThanOrEqual(nationBefore + res.quote.vatCr);
    expect(
      (res.pilot.nationLedger ?? []).some(
        (e) => e.kind === 'gear_market_vat' && e.amount === res.quote.vatCr
      )
    ).toBe(true);
  });

  it('4) triggers daily ambush roll & chan_doan_tiep_te targeting GEAR shipments with 2-day ho_tong_gear mission and ambush news', () => {
    let pilot = makeWorldPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    const seller = allied[0];
    const buyer = allied.find((n) => n.id !== seller.id)!;

    pilot = withBaseLife(pilot, seller.id, {
      gearStock: [{ level: 5, count: 30 }],
      score: 90, // high danger score -> high daily ambush chance
    });
    pilot = withBaseLife(pilot, buyer.id, { score: 90 });

    const bought = buyGear(pilot, 'nation', seller.id, buyer.id, 5, 10, BASE_ADMIN, {
      escortComboId: 'thuong',
      day: 5,
    });
    expect(bought.ok).toBe(true);
    expect(bought.shipment?.status).toBe('in_transit');

    // Daily ambush roll with rng=0 forces ambush on day 6
    const ambTick = tickGearShipmentsForDay(bought.pilot, 6, BASE_ADMIN, () => 0);
    const ambShip = (ambTick.pilot.gearShipments ?? []).find(
      (s) => s.id === bought.shipment!.id
    );
    expect(ambShip?.status).toBe('ambushed');
    expect(ambShip?.ambushStrength).toBeGreaterThanOrEqual(4);
    expect(ambShip?.ambushStrength).toBeLessThanOrEqual(12);
    expect(ambShip?.ambushExpiresDay).toBe(6 + BASE_ADMIN.gearMarket!.ambushMissionDays);
    expect(
      ambTick.news.some(
        (n) => n.kind === 'gear_shipment' && n.params?.type === 'ambush'
      )
    ).toBe(true);

    // Linked 2-day ho_tong_gear mission exists on ambushBaseId
    const ambushBase = ambShip!.ambushBaseId!;
    const mission = (ambTick.pilot.baseStates[ambushBase]?.life?.missions ?? []).find(
      (m) => m.kind === 'ho_tong_gear' && m.gearShipmentId === ambShip!.id
    );
    expect(mission).toBeDefined();
    expect(mission!.expiresDay).toBe(8);

    // Also test chan_doan_tiep_te world op targeting an in_transit allied GEAR shipment!
    const opRes = launchWorldOpForFaction(
      bought.pilot,
      'hostile',
      'chan_doan_tiep_te',
      bought.shipment!.id,
      6,
      BASE_ADMIN,
      () => 0,
      { free: true, skipQuietCheck: true }
    );
    expect(opRes.ok).toBe(true);
    const opShip = (opRes.pilot.gearShipments ?? []).find(
      (s) => s.id === bought.shipment!.id
    );
    expect(opShip?.status).toBe('ambushed');
  });

  it('5) destroys 50% cargo and persists escort losses on ambush defeat, while victory preserves cargo', () => {
    let pilot = makeWorldPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    const seller = allied[0];
    const buyer = allied.find((n) => n.id !== seller.id)!;

    pilot = withBaseLife(pilot, seller.id, {
      gearStock: [{ level: 5, count: 40 }],
      patrolSquad: { ready: 8, damagedUntil: [] },
    });

    const bought = buyGear(pilot, 'nation', seller.id, buyer.id, 5, 10, BASE_ADMIN, {
      escortComboId: 'an_toan',
      day: 10,
    });
    expect(bought.ok).toBe(true);
    const amb = triggerGearShipmentAmbush(
      bought.pilot,
      bought.shipment!.id,
      11,
      BASE_ADMIN,
      () => 0.5
    );
    expect(amb.ambushed).toBe(true);

    // Branch A: Loss -> 50% cargo destroyed (10 -> 5) and escort losses persist
    const lostRes = resolveGearShipmentAmbushResult(
      amb.pilot,
      bought.shipment!.id,
      false,
      11,
      BASE_ADMIN
    );
    const shipAfterLoss = (lostRes.pilot.gearShipments ?? []).find(
      (s) => s.id === bought.shipment!.id
    );
    expect(shipAfterLoss?.cargo).toBe(5);
    expect(shipAfterLoss!.escortRemaining).toBeLessThan(shipAfterLoss!.escortTotalCount);

    // Branch B: Win -> full cargo preserved (10 -> 10) and resumes in_transit
    const winRes = resolveGearShipmentAmbushResult(
      amb.pilot,
      bought.shipment!.id,
      true,
      11,
      BASE_ADMIN
    );
    const shipAfterWin = (winRes.pilot.gearShipments ?? []).find(
      (s) => s.id === bought.shipment!.id
    );
    expect(shipAfterWin?.cargo).toBe(10);
    expect(shipAfterWin?.status).toBe('in_transit');
  });
});
