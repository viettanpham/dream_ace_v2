import { describe, expect, it } from 'vitest';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseMission,
  Fleet,
  PilotAccount,
} from '../../types/game';
import {
  ADMIRAL_CLASSES,
  assignFleetLeader,
  computeBattleAdmiralPlan,
  createInitialPilotAdmiralsState,
  LEGENDARY_ADMIRALS,
  sanitizeAdmiralsConfig,
} from '../admirals';
import { initBaseLife } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { createCommanderFleet, getCommanderFleetsView } from '../commanderFleets';
import {
  createDetachment,
  formatDefaultDetachmentName,
  recallDetachment,
  transferLeader,
} from '../detachments';
import {
  createInitialPilotFleets,
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  getFleetCommandSeatInfo,
  getFleetGearCap,
  isFleetLeaderInTransit,
  joinEscort,
  moveGear,
  orderMove,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  sanitizePilotFleets,
  tickFleetsForDayWithEvents,
} from '../fleets';
import {
  checkCommanderHelpRequestsForDay,
  createLoan,
  getCommanderLendable,
  recallLoan,
} from '../fleetSupport';
import { createFreshCampaignState, CURRENT_SAVE_VERSION } from '../migration';
import { resolveInboxItem } from '../nationInbox';
import { computeRoute } from '../travel';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCleanLifeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.clashes = true;
  cfg.switches.chiVien = false;
  cfg.clashes.skirmishesPerUpdate = 0;
  return cfg;
}

function makeRecruit(
  id: string,
  classId: string,
  opts?: { faction?: 'ally' | 'enemy'; fleetId?: string | null }
) {
  return {
    id,
    name: `Recruit ${id}`,
    faction: opts?.faction ?? ('ally' as const),
    classId,
    fleetId: opts?.fleetId ?? null,
  };
}

function buildTestCampaign(opts?: {
  fleets?: Fleet[];
  baseReady?: number;
  missions?: BaseMission[];
}): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  capitalId: string;
  sectorId: string;
  otherSectorId: string;
} {
  const fresh = createFreshCampaignState();
  const baseLife = makeCleanLifeCfg();
  const fleetsCfg = sanitizeFleetsConfig({
    switchOn: true,
    commander: sanitizeCommanderFleetsConfig({
      switchOn: true,
      escortMin: 10,
      helpRetryDays: 30,
      helpDeadlineDays: 3,
    }),
  });
  const admiralsCfg = sanitizeAdmiralsConfig({ switchOn: true });
  const adminConfig: AdminConfig = {
    ...fresh.adminConfig,
    baseLife,
    fleets: fleetsCfg,
    admirals: admiralsCfg,
  };

  let pilot: PilotAccount = {
    ...fresh.pilot,
    credits: 500_000,
    worldClock: {
      ...(fresh.pilot.worldClock ?? {
        worldDay: 10,
        worldYear: 1,
        worldMonth: 1,
        dayOfMonth: 10,
      }),
      worldDay: 10,
    },
    admirals: createInitialPilotAdmiralsState(),
  };
  pilot = initBaseLife(pilot, baseLife, undefined, 'cmdr1f-seed', 0);

  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? 'iron_citadel';
  const sectorId = 'veridian_colony';
  const otherSectorId = 'border_outpost';

  const nextBaseStates = { ...pilot.baseStates };
  for (const allyId of [
    capitalId,
    sectorId,
    otherSectorId,
    'aegis_relay',
    'vanguard_shipyard',
  ]) {
    if (nextBaseStates[allyId]) {
      nextBaseStates[allyId] = {
        ...nextBaseStates[allyId],
        faction: 'allied',
      };
    }
  }

  const baseReady = opts?.baseReady ?? 0;
  const targetBs = nextBaseStates[sectorId];
  pilot = {
    ...pilot,
    baseStates: {
      ...nextBaseStates,
      [sectorId]: {
        ...targetBs,
        cmdrHelp: 'ask',
        life: {
          ...targetBs.life!,
          garrison: { ready: baseReady, damagedUntil: [], restUntil: [] },
          localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          support: { ready: 0, damagedUntil: [], restUntil: [] },
          missions: opts?.missions ?? [],
        },
      },
    },
    fleets: {
      ally: opts?.fleets ?? [],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
  };

  return { pilot, adminConfig, capitalId, sectorId, otherSectorId };
}

function makeFleet(overrides: Partial<Fleet> = {}): Fleet {
  return {
    id: 'fl_cmdr_1',
    name: 'CMDR-Phoenix',
    faction: 'ally',
    kind: 'commander',
    role: 'defend',
    flagship: 'cruiser',
    maxGear: 100,
    locationId: 's1',
    status: 'at_base',
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100, assault: 100 },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

describe('CMDR-1f — Fleet ranks, detachments, leader transfers, and loan fixes', () => {
  it('1) 20 GEAR -> 1 vice + 1 officer, "Lính" = 17 with both seated; national maxGear = max(100, current) & carrier +10', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const { pilot: basePilot, adminConfig, sectorId } = buildTestCampaign();
    const leg1 = LEGENDARY_ADMIRALS[0];
    const cls1 = ADMIRAL_CLASSES[0].classId;
    const cls2 = ADMIRAL_CLASSES[1].classId;
    const recVice = makeRecruit('rec_vice_1', cls1);
    const recOfficer = makeRecruit('rec_off_1', cls2);

    const cmdrFleet = makeFleet({
      id: 'fl_cmdr_seats',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
    });
    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [recVice, recOfficer],
      },
    };

    const capRes = assignFleetLeader(pilot, cmdrFleet.id, 'captain', 0, leg1.id, adminConfig);
    expect(capRes.ok).toBe(true);
    pilot = capRes.pilot;

    const viceRes = assignFleetLeader(pilot, cmdrFleet.id, 'vice', 0, recVice.id, adminConfig);
    expect(viceRes.ok).toBe(true);
    pilot = viceRes.pilot;

    const offRes = assignFleetLeader(pilot, cmdrFleet.id, 'officer', 0, recOfficer.id, adminConfig);
    expect(offRes.ok).toBe(true);
    pilot = offRes.pilot;

    // Legendary cannot take officer seat (recruit-only)
    const badOff = assignFleetLeader(pilot, cmdrFleet.id, 'officer', 0, leg1.id, adminConfig);
    expect(badOff.ok).toBe(false);
    expect(badOff.reason).toBe('recruit_only');

    const updated = pilot.fleets!.ally[0];
    const seatInfo = getFleetCommandSeatInfo(updated, adminConfig.fleets?.ranks);
    expect(seatInfo.viceSeats).toBe(1);
    expect(seatInfo.officerSeats).toBe(1);
    expect(seatInfo.seatedLeaders).toBe(3);
    expect(seatInfo.soldiers).toBe(17);

    // ITEM 1: National start fleets still start with 20 GEAR, maxGear = max(100, current), carrier +10
    const initFleets = createInitialPilotFleets(
      { baseStates: basePilot.baseStates },
      adminConfig.fleets,
      makeSeededRng(11)
    );
    expect(initFleets.ally.length).toBeGreaterThan(0);
    for (const nf of initFleets.ally) {
      expect(nf.pool.ready).toBe(20);
      expect(nf.maxGear).toBe(100);
      expect(getFleetGearCap(nf, adminConfig.fleets)).toBe(100);
    }

    // Old national save without maxGear + big fleet (130 GEAR) + carrier (+10)
    const oldCarrier: Fleet = {
      ...initFleets.ally[0],
      flagship: 'carrier',
      maxGear: undefined,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
    };
    const oldBig: Fleet = {
      ...initFleets.ally[0],
      id: 'fl_nat_big',
      flagship: 'cruiser',
      maxGear: undefined,
      pool: { ready: 130, damagedUntil: [], restUntil: [] },
    };
    const sanitized = sanitizePilotFleets(
      { ally: [oldCarrier, oldBig], enemy: [] },
      { baseStates: basePilot.baseStates },
      adminConfig.fleets,
      makeSeededRng(12)
    );
    const sanCarrier = sanitized.ally.find((f) => f.id === oldCarrier.id)!;
    const sanBig = sanitized.ally.find((f) => f.id === oldBig.id)!;
    expect(sanCarrier.maxGear).toBe(100);
    expect(getFleetGearCap(sanCarrier, adminConfig.fleets)).toBe(110);
    expect(sanBig.maxGear).toBe(130);
    expect(getFleetGearCap(sanBig, adminConfig.fleets)).toBe(130);
  });

  it('2) 10 GEAR -> officer moves to reserve (never deleted); global 1-seat uniqueness enforced', () => {
    const { pilot: basePilot, adminConfig, sectorId } = buildTestCampaign();
    const leg1 = LEGENDARY_ADMIRALS[0];
    const recVice = makeRecruit('rec_v2', ADMIRAL_CLASSES[0].classId);
    const recOfficer = makeRecruit('rec_o2', ADMIRAL_CLASSES[1].classId);
    const recCap2 = makeRecruit('rec_c2', ADMIRAL_CLASSES[2].classId);

    const fleetA = makeFleet({
      id: 'fl_a',
      name: 'CMDR-Alpha',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
    });
    const fleetB = makeFleet({
      id: 'fl_b',
      name: 'CMDR-Beta',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      admiralId: recCap2.id,
    });
    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [fleetA, fleetB], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [recVice, recOfficer, { ...recCap2, fleetId: fleetB.id }],
      },
    };

    pilot = assignFleetLeader(pilot, fleetA.id, 'captain', 0, leg1.id, adminConfig).pilot;
    pilot = assignFleetLeader(pilot, fleetA.id, 'vice', 0, recVice.id, adminConfig).pilot;
    pilot = assignFleetLeader(pilot, fleetA.id, 'officer', 0, recOfficer.id, adminConfig).pilot;

    // Move 10 GEAR from fleetA to fleetB -> fleetA drops to 10 GEAR (1 vice, 0 officers)
    const mv = moveGear(pilot, 'ally', fleetA.id, fleetB.id, 10, adminConfig.fleets);
    expect(mv.ok).toBe(true);
    pilot = mv.pilot;

    const afterA = pilot.fleets!.ally.find((f) => f.id === fleetA.id)!;
    const seatInfoA = getFleetCommandSeatInfo(afterA, adminConfig.fleets?.ranks);
    expect(afterA.pool.ready).toBe(10);
    expect(seatInfoA.viceSeats).toBe(1);
    expect(seatInfoA.officerSeats).toBe(0);
    expect(afterA.command?.vices).toEqual([recVice.id]);
    expect(afterA.command?.officers).toEqual([]);
    // Officer moved to reserve, NOT deleted!
    expect(afterA.command?.reserve).toContain(recOfficer.id);
    expect(pilot.admirals!.recruits.some((r) => r.id === recOfficer.id)).toBe(true);

    // Global 1-seat uniqueness: assigning recVice to fleetB vacates recVice on fleetA
    const moveSeat = assignFleetLeader(pilot, fleetB.id, 'vice', 0, recVice.id, adminConfig);
    expect(moveSeat.ok).toBe(true);
    pilot = moveSeat.pilot;
    const finalA = pilot.fleets!.ally.find((f) => f.id === fleetA.id)!;
    const finalB = pilot.fleets!.ally.find((f) => f.id === fleetB.id)!;
    expect(finalA.command?.vices[0]).toBeNull();
    expect(finalB.command?.vices[0]).toBe(recVice.id);
  });

  it('3) Battle buffs: vice of another class adds 90%, same class counts once (strongest kept), officer adds nothing on normal fleet', () => {
    const { pilot: basePilot, adminConfig, sectorId } = buildTestCampaign();
    // Pick 3 classes that have always-active fleet-scoped or side-scoped battle effects
    const battleClasses = ADMIRAL_CLASSES.filter((c) =>
      c.effects.some(
        (e) =>
          (e.scope === 'fleet' || e.scope === 'side') &&
          e.key !== 'fleet_level_plus' &&
          e.when === 'always'
      )
    );
    expect(battleClasses.length).toBeGreaterThanOrEqual(3);
    const classA = battleClasses[0];
    const classB = battleClasses[1];
    const classC = battleClasses[2];

    const capA = makeRecruit('adm_cap_a', classA.classId, { fleetId: 'fl_buff' });
    const viceB = makeRecruit('adm_vice_b', classB.classId, { fleetId: 'fl_buff' });
    const viceSameA = makeRecruit('adm_vice_a_hi', classA.classId, { fleetId: 'fl_buff' });
    const offC = makeRecruit('adm_off_c', classC.classId, { fleetId: 'fl_buff' });

    const fleetNoCmd = makeFleet({
      id: 'fl_plain',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      admiralId: capA.id,
    });
    const fleetBuff = makeFleet({
      id: 'fl_buff',
      locationId: sectorId,
      pool: { ready: 100, damagedUntil: [], restUntil: [] },
      admiralId: capA.id,
      command: {
        vices: [viceB.id, viceSameA.id],
        officers: [offC.id],
        reserve: [],
      },
    });

    // Fleet without command behaves exactly as before (100% captain only)
    const pilotPlain: PilotAccount = {
      ...basePilot,
      fleets: { ally: [fleetNoCmd], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [{ ...capA, fleetId: fleetNoCmd.id }],
      },
    };
    const planPlain = computeBattleAdmiralPlan({
      pilot: pilotPlain,
      sectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: [fleetNoCmd.id],
      enemyFleetIds: [],
      adminConfig,
    });
    const plainEffects = [
      ...planPlain.allySideEffects,
      ...(planPlain.allyFleetEffects[fleetNoCmd.id] ?? []),
    ];
    expect(plainEffects.length).toBeGreaterThan(0);

    // Baseline for viceB at 100% as captain to compare exact 90% scaling
    const pilotViceSolo: PilotAccount = {
      ...basePilot,
      fleets: {
        ally: [
          makeFleet({
            id: 'fl_b_solo',
            locationId: sectorId,
            admiralId: viceB.id,
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
      admirals: {
        ...basePilot.admirals!,
        recruits: [{ ...viceB, fleetId: 'fl_b_solo' }],
      },
    };
    const planViceSolo = computeBattleAdmiralPlan({
      pilot: pilotViceSolo,
      sectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: ['fl_b_solo'],
      enemyFleetIds: [],
      adminConfig,
    });
    const soloBEffects = [
      ...planViceSolo.allySideEffects,
      ...(planViceSolo.allyFleetEffects['fl_b_solo'] ?? []),
    ].filter((e) => e.classId === classB.classId);
    expect(soloBEffects.length).toBeGreaterThan(0);

    // Full fleet with captain (classA), vice1 (classB -> 90%), vice2 (classA -> 90%, deduped with capA), officer (classC -> 0%)
    const pilotFull: PilotAccount = {
      ...basePilot,
      fleets: { ally: [fleetBuff], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [capA, viceB, viceSameA, offC],
      },
    };
    const planFull = computeBattleAdmiralPlan({
      pilot: pilotFull,
      sectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: [fleetBuff.id],
      enemyFleetIds: [],
      adminConfig,
    });
    const fullEffects = [
      ...planFull.allySideEffects,
      ...(planFull.allyFleetEffects[fleetBuff.id] ?? []),
    ];

    // 1) Vice of another class (classB) is present and scaled to 90%
    const bInFull = fullEffects.filter((e) => e.classId === classB.classId);
    expect(bInFull.length).toBeGreaterThan(0);
    for (const soloEff of soloBEffects) {
      const matched = bInFull.find(
        (e) => e.key === soloEff.key && e.when === soloEff.when
      );
      expect(matched).toBeDefined();
      expect(matched!.value).toBeCloseTo(soloEff.value * 0.9, 2);
    }

    // 2) Same class (classA) counts ONCE per (key, when) — strongest kept!
    const aKeys = new Set<string>();
    for (const eff of fullEffects.filter((e) => e.classId === classA.classId)) {
      const sig = `${eff.scope}::${eff.key}::${eff.when}`;
      expect(aKeys.has(sig)).toBe(false);
      aKeys.add(sig);
    }

    // 3) Officer (classC) gives NOTHING on a normal fleet
    expect(fullEffects.filter((e) => e.classId === classC.classId).length).toBe(0);
  });

  it('4) Detachment: without leader refused, default name, vice gets 90%, travels, returns & merges with damage timers kept, limits enforced', () => {
    const { pilot: basePilot, adminConfig, sectorId, otherSectorId } =
      buildTestCampaign();
    expect(otherSectorId).not.toBe(sectorId);

    const battleClasses = ADMIRAL_CLASSES.filter((c) =>
      c.effects.some(
        (e) =>
          (e.scope === 'fleet' || e.scope === 'side') &&
          e.key !== 'fleet_level_plus' &&
          e.when === 'always'
      )
    );
    const capRec = makeRecruit('det_cap', battleClasses[0].classId, {
      fleetId: 'fl_src',
    });
    const viceRec = makeRecruit('det_vice', battleClasses[1].classId, {
      fleetId: 'fl_src',
    });

    const srcFleet = makeFleet({
      id: 'fl_src',
      name: 'CMDR-Phoenix',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 25, damagedUntil: [], restUntil: [] },
      admiralId: capRec.id,
      command: { vices: [viceRec.id], officers: [], reserve: [] },
    });

    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [srcFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [capRec, viceRec],
      },
    };

    // Refused without leader when targeting another base
    const noLeader = createDetachment(
      pilot,
      srcFleet.id,
      10,
      otherSectorId,
      'defend',
      6,
      null,
      undefined,
      { currentDay: 10, adminConfig, rng: makeSeededRng(1) }
    );
    expect(noLeader.ok).toBe(false);
    expect(noLeader.reason).toBe('leader_required');

    // Succeeds with vice leader
    const detRes = createDetachment(
      pilot,
      srcFleet.id,
      10,
      otherSectorId,
      'defend',
      6,
      viceRec.id,
      undefined,
      { currentDay: 10, adminConfig, rng: makeSeededRng(2) }
    );
    expect(detRes.ok).toBe(true);
    pilot = detRes.pilot;
    const det = detRes.detachment!;
    expect(det.kind).toBe('commander');
    expect(det.name).toBe(
      formatDefaultDetachmentName('CMDR-Phoenix', otherSectorId, 10)
    );
    expect(det.detachedFrom?.fleetId).toBe(srcFleet.id);
    expect(det.detachedFrom?.leaderRank).toBe('vice');
    expect(det.detachedFrom?.returnDay).toBe(16);
    expect(det.status).toBe('moving');
    expect(det.admiralId).toBe(viceRec.id);

    // Source lost 10 ready GEAR and vice seat vacated while away
    const srcAfter = pilot.fleets!.ally.find((f) => f.id === srcFleet.id)!;
    expect(srcAfter.pool.ready).toBe(15);
    expect(srcAfter.command?.vices[0]).toBeNull();

    // Detachments do NOT count toward max commander fleets
    const view = getCommanderFleetsView(pilot, adminConfig);
    expect(view.total).toBe(1);
    const max2Admin: AdminConfig = {
      ...adminConfig,
      fleets: {
        ...adminConfig.fleets!,
        commander: { ...adminConfig.fleets!.commander!, maxBase: 2 },
      },
    };
    const createRes = createCommanderFleet(
      pilot,
      { name: 'CMDR-Second', flagship: 'cruiser' },
      max2Admin,
      makeSeededRng(9)
    );
    expect(createRes.ok).toBe(true);

    // Cannot split a detachment again
    const reSplit = createDetachment(
      pilot,
      det.id,
      5,
      sectorId,
      'defend',
      null,
      viceRec.id,
      undefined,
      { currentDay: 10, adminConfig }
    );
    expect(reSplit.ok).toBe(false);
    expect(reSplit.reason).toBe('cannot_split_detachment');

    // Detachment with vice gets 90% in battle
    const soloPilot: PilotAccount = {
      ...basePilot,
      fleets: {
        ally: [
          makeFleet({
            id: 'fl_vice_full',
            locationId: otherSectorId,
            admiralId: viceRec.id,
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
      admirals: {
        ...basePilot.admirals!,
        recruits: [{ ...viceRec, fleetId: 'fl_vice_full' }],
      },
    };
    const soloPlan = computeBattleAdmiralPlan({
      pilot: soloPilot,
      sectorId: otherSectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: ['fl_vice_full'],
      enemyFleetIds: [],
      adminConfig,
    });
    const detPlan = computeBattleAdmiralPlan({
      pilot,
      sectorId: otherSectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: [det.id],
      enemyFleetIds: [],
      adminConfig,
    });
    const soloVals = [
      ...soloPlan.allySideEffects,
      ...(soloPlan.allyFleetEffects['fl_vice_full'] ?? []),
    ];
    const detVals = [
      ...detPlan.allySideEffects,
      ...(detPlan.allyFleetEffects[det.id] ?? []),
    ];
    expect(detVals.length).toBeGreaterThan(0);
    for (const sv of soloVals) {
      const dv = detVals.find((e) => e.key === sv.key && e.when === sv.when);
      expect(dv).toBeDefined();
      expect(dv!.value).toBeCloseTo(sv.value * 0.9, 2);
    }

    // Advance travel until detachment arrives at otherSectorId
    const arrivalEta = det.etaDay ?? 12;
    for (let d = 11; d <= arrivalEta; d++) {
      pilot = tickFleetsForDayWithEvents(pilot, d, adminConfig).pilot;
    }
    const arrivedDet = pilot.fleets!.ally.find((f) => f.id === det.id)!;
    expect(arrivedDet.locationId).toBe(otherSectorId);
    expect(arrivedDet.status).not.toBe('moving');

    // Simulate battle damage & rest timers on the detachment before return
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === det.id
            ? {
                ...f,
                pool: {
                  ready: 7,
                  damagedUntil: [25, 27],
                  restUntil: [24, 26],
                },
              }
            : f
        ),
      },
    };

    // Recall (or reach returnDay) and tick until returned & merged into source
    const recRes = recallDetachment(pilot, det.id, arrivalEta, adminConfig);
    expect(recRes.ok).toBe(true);
    pilot = recRes.pilot;
    const returningDet = pilot.fleets!.ally.find((f) => f.id === det.id);
    const returnEta = returningDet?.etaDay ?? arrivalEta + 4;
    for (let d = arrivalEta + 1; d <= returnEta + 1; d++) {
      pilot = tickFleetsForDayWithEvents(pilot, d, adminConfig).pilot;
    }

    // Detachment merged and removed; source recovered ready + damagedUntil + restUntil + vice
    expect(pilot.fleets!.ally.some((f) => f.id === det.id)).toBe(false);
    const mergedSrc = pilot.fleets!.ally.find((f) => f.id === srcFleet.id)!;
    expect(mergedSrc.pool.ready).toBe(15 + 7);
    expect(mergedSrc.pool.damagedUntil).toEqual([25, 27]);
    expect(mergedSrc.pool.restUntil).toEqual([24, 26]);
    expect(mergedSrc.command?.vices[0]).toBe(viceRec.id);
  });

  it('5) transferLeader: CMDR -> VSS refused, CMDR -> CMDR works, captain needs replacement, cross-base transit disables buff until arrival', () => {
    const { pilot: basePilot, adminConfig, sectorId, otherSectorId } =
      buildTestCampaign();
    const battleClass = ADMIRAL_CLASSES.find((c) =>
      c.effects.some(
        (e) =>
          (e.scope === 'fleet' || e.scope === 'side') &&
          e.key !== 'fleet_level_plus' &&
          e.when === 'always'
      )
    )!;
    const otherClasses = ADMIRAL_CLASSES.filter(
      (c) => c.classId !== battleClass.classId
    );
    const recCapA = makeRecruit('tr_cap_a', battleClass.classId, { fleetId: 'fl_cmdr_a' });
    const recViceA = makeRecruit('tr_vice_a', battleClass.classId, { fleetId: 'fl_cmdr_a' });
    const recCapB = makeRecruit('tr_cap_b', otherClasses[0].classId, { fleetId: 'fl_cmdr_b' });
    const recCapNat = makeRecruit('tr_cap_nat', otherClasses[1].classId, { fleetId: 'fl_vss_1' });
    const recRepl = makeRecruit('tr_repl', otherClasses[2].classId, { fleetId: null });

    const cmdrA = makeFleet({
      id: 'fl_cmdr_a',
      name: 'CMDR-One',
      kind: 'commander',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      admiralId: recCapA.id,
      command: { vices: [recViceA.id], officers: [], reserve: [] },
    });
    const cmdrB = makeFleet({
      id: 'fl_cmdr_b',
      name: 'CMDR-Two',
      kind: 'commander',
      locationId: otherSectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      admiralId: recCapB.id,
      command: { vices: [null], officers: [null], reserve: [] },
    });
    const vssFleet = makeFleet({
      id: 'fl_vss_1',
      name: 'VSS-First',
      kind: 'national',
      locationId: sectorId,
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      admiralId: recCapNat.id,
      command: { vices: [null], officers: [null], reserve: [] },
    });

    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [cmdrA, cmdrB, vssFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      admirals: {
        ...basePilot.admirals!,
        recruits: [recCapA, recViceA, recCapB, recCapNat, recRepl],
      },
    };

    // CMDR -> VSS refused ('wrong_kind')
    const wrongKind = transferLeader(pilot, recViceA.id, vssFleet.id, 'vice', null, {
      currentDay: 10,
      adminConfig,
    });
    expect(wrongKind.ok).toBe(false);
    expect(wrongKind.reason).toBe('wrong_kind');

    // Moving a captain without replacement refused ('replacement_required')
    const noRepl = transferLeader(pilot, recCapA.id, cmdrB.id, 'vice', null, {
      currentDay: 10,
      adminConfig,
    });
    expect(noRepl.ok).toBe(false);
    expect(noRepl.reason).toBe('replacement_required');

    // CMDR -> CMDR across different bases enters "đang điều chuyển"
    const route = computeRoute(pilot, 'ally', sectorId, otherSectorId, cmdrB, adminConfig);
    expect(route).not.toBeNull();
    const expectedDays = Math.max(1, route!.totalDays);

    const trRes = transferLeader(pilot, recViceA.id, cmdrB.id, 'vice', null, {
      currentDay: 10,
      adminConfig,
    });
    expect(trRes.ok).toBe(true);
    expect(trRes.travelDays).toBe(expectedDays);
    expect(trRes.arriveDay).toBe(10 + expectedDays);
    pilot = trRes.pilot;

    const bInTransit = pilot.fleets!.ally.find((f) => f.id === cmdrB.id)!;
    expect(bInTransit.command?.vices[0]).toBe(recViceA.id);
    expect(isFleetLeaderInTransit(bInTransit, recViceA.id, 10)).toBe(true);

    // During transit, recViceA provides NO buff in battle
    const planDuring = computeBattleAdmiralPlan({
      pilot: { ...pilot, worldClock: { ...pilot.worldClock!, worldDay: 10 } },
      sectorId: otherSectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: [cmdrB.id],
      enemyFleetIds: [],
      adminConfig,
    });
    const effectsDuring = [
      ...planDuring.allySideEffects,
      ...(planDuring.allyFleetEffects[cmdrB.id] ?? []),
    ];
    expect(effectsDuring.some((e) => e.sourceAdmiralId === recViceA.id)).toBe(false);

    // Tick to arrival day -> transit cleared, buff active
    const arriveDay = 10 + expectedDays;
    pilot = tickFleetsForDayWithEvents(pilot, arriveDay, adminConfig).pilot;
    const bArrived = pilot.fleets!.ally.find((f) => f.id === cmdrB.id)!;
    expect(isFleetLeaderInTransit(bArrived, recViceA.id, arriveDay)).toBe(false);

    const planAfter = computeBattleAdmiralPlan({
      pilot: { ...pilot, worldClock: { ...pilot.worldClock!, worldDay: arriveDay } },
      sectorId: otherSectorId,
      battleKind: 'patrol',
      isPirateBattle: false,
      allyFleetIds: [cmdrB.id],
      enemyFleetIds: [],
      adminConfig,
    });
    const effectsAfter = [
      ...planAfter.allySideEffects,
      ...(planAfter.allyFleetEffects[cmdrB.id] ?? []),
    ];
    expect(effectsAfter.some((e) => e.sourceAdmiralId === recViceA.id)).toBe(true);
  });

  it('6) Standing loan fix: moving/recalling/joining-escort the only lending fleet reverts cmdrHelp auto -> ask; daily pass repairs old saves', () => {
    const { pilot: basePilot, adminConfig, sectorId, otherSectorId } =
      buildTestCampaign();
    const fl1 = makeFleet({
      id: 'fl_lend_1',
      name: 'CMDR-Lend1',
      locationId: sectorId,
      pool: { ready: 15, damagedUntil: [], restUntil: [] },
    });
    const fl2 = makeFleet({
      id: 'fl_lend_2',
      name: 'CMDR-Lend2',
      locationId: sectorId,
      pool: { ready: 15, damagedUntil: [], restUntil: [] },
    });

    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [fl1], enemy: [], reserve: { ally: 0, enemy: 0 } },
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...basePilot.baseStates[sectorId],
          cmdrHelp: 'auto',
        },
      },
    };
    pilot = createLoan(pilot, fl1.id, sectorId, 'all', 5, {
      untilDay: null,
      missionRef: null,
      currentDay: 10,
      adminConfig,
    }).pilot;

    // Case A: Moving the only lending fleet ends loan and sets base back to 'ask'
    const mvRes = orderMove(pilot, fl1.id, otherSectorId, 'defend', 10, adminConfig.fleets, {
      adminConfig,
    });
    expect(mvRes.ok).toBe(true);
    expect(mvRes.pilot.baseStates[sectorId].cmdrHelp).toBe('ask');
    expect(mvRes.pilot.cmdrLoans ?? []).toHaveLength(0);

    // Case B: Joining escort on the only lending fleet also reverts 'auto' -> 'ask'
    const escRes = joinEscort(pilot, [fl1.id], 10, adminConfig);
    expect(escRes.ok).toBe(true);
    expect(escRes.pilot.baseStates[sectorId].cmdrHelp).toBe('ask');

    // Case C: With 2 standing loans, recalling 1 keeps 'auto'; recalling the last reverts to 'ask'
    let twoLoansPilot: PilotAccount = {
      ...pilot,
      fleets: { ally: [fl1, fl2], enemy: [], reserve: { ally: 0, enemy: 0 } },
    };
    twoLoansPilot = createLoan(twoLoansPilot, fl2.id, sectorId, 'all', 5, {
      untilDay: null,
      missionRef: null,
      currentDay: 10,
      adminConfig,
    }).pilot;
    const rec1 = recallLoan(twoLoansPilot, fl1.id, sectorId, undefined, {
      currentDay: 10,
      adminConfig,
    });
    expect(rec1.ok).toBe(true);
    expect(rec1.pilot.baseStates[sectorId].cmdrHelp).toBe('auto');
    const rec2 = recallLoan(rec1.pilot, fl2.id, sectorId, undefined, {
      currentDay: 10,
      adminConfig,
    });
    expect(rec2.ok).toBe(true);
    expect(rec2.pilot.baseStates[sectorId].cmdrHelp).toBe('ask');

    // Case D: Old save with cmdrHelp: 'auto' and NO standing loan is repaired on daily pass
    const orphanPilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [], enemy: [], reserve: { ally: 0, enemy: 0 } },
      cmdrLoans: [],
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...basePilot.baseStates[sectorId],
          cmdrHelp: 'auto',
        },
      },
    };
    const repaired = checkCommanderHelpRequestsForDay(orphanPilot, 10, adminConfig);
    expect(repaired.pilot.baseStates[sectorId].cmdrHelp).toBe('ask');
  });

  it('7) "Ask for more": used-up gearMax creates 1 extra item; approve/partial/reject & gearMax null behave per ITEM 7', () => {
    const mission1: BaseMission = {
      id: 'ms_extra_1',
      kind: 'truy_quet',
      expiresDay: 18,
      rewardCredits: 500,
      rewardWp: 5,
    };
    const mission2: BaseMission = {
      id: 'ms_extra_2',
      kind: 'truy_quet',
      expiresDay: 20,
      rewardCredits: 500,
      rewardWp: 5,
    };

    const { pilot: basePilot, adminConfig, sectorId } = buildTestCampaign({
      baseReady: 0,
      missions: [mission1],
    });
    const fl = makeFleet({
      id: 'fl_extra',
      name: 'CMDR-Extra',
      locationId: sectorId,
      pool: { ready: 14, damagedUntil: [], restUntil: [] },
    });
    const fixedSizeAdmin: AdminConfig = {
      ...adminConfig,
      sectorSizeRanges: {
        ...(adminConfig.sectorSizeRanges ?? {}),
        [sectorId]: { fixed: 10 },
      },
    };

    // Part A: Standing loan with gearMax: null NEVER asks for more
    let unlimitedPilot: PilotAccount = {
      ...basePilot,
      fleets: {
        ally: [{ ...fl, pool: { ready: 4, damagedUntil: [], restUntil: [] } }],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: { ...basePilot.baseStates[sectorId], cmdrHelp: 'auto' },
      },
    };
    unlimitedPilot = createLoan(unlimitedPilot, fl.id, sectorId, 'all', null, {
      untilDay: null,
      missionRef: null,
      currentDay: 10,
      adminConfig: fixedSizeAdmin,
    }).pilot;
    const unlimitedCheck = checkCommanderHelpRequestsForDay(
      unlimitedPilot,
      10,
      fixedSizeAdmin
    );
    expect(unlimitedCheck.createdIds).toHaveLength(0);

    // Part B: Finite standing loan (gearMax = 4, fleet has 14 ready, mission needs 10 -> 4/4 used, missing 6)
    let pilot: PilotAccount = {
      ...basePilot,
      fleets: { ally: [fl], enemy: [], reserve: { ally: 0, enemy: 0 } },
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: { ...basePilot.baseStates[sectorId], cmdrHelp: 'auto' },
      },
    };
    pilot = createLoan(pilot, fl.id, sectorId, 'all', 4, {
      untilDay: null,
      missionRef: null,
      currentDay: 10,
      adminConfig: fixedSizeAdmin,
    }).pilot;

    const check1 = checkCommanderHelpRequestsForDay(pilot, 10, fixedSizeAdmin);
    expect(check1.createdIds).toHaveLength(1);
    const extraItem = check1.pilot.nationInbox!.items.find(
      (it) => it.id === check1.createdIds[0]
    )!;
    const payload = extraItem.payload as Record<string, unknown>;
    expect(payload.extra).toBe(true);
    expect(payload.used).toBe(4);
    expect(payload.max).toBe(4);
    expect(payload.missing).toBe(6);

    // At most one open item per base
    const checkDup = checkCommanderHelpRequestsForDay(
      check1.pilot,
      10,
      fixedSizeAdmin
    );
    expect(checkDup.createdIds).toHaveLength(0);

    // Choice 1: 'approve' with fewer than asked (editedAmount = 2) -> one-job loan, standing max unchanged (4)
    const appRes = resolveInboxItem(
      check1.pilot,
      extraItem.id,
      'approve',
      undefined,
      fixedSizeAdmin.nation,
      fixedSizeAdmin.baseLife,
      'commander',
      2
    );
    expect(appRes.ok).toBe(true);
    const appPilot = appRes.pilot!;
    const standingAfterApp = appPilot.cmdrLoans!.find(
      (l) => l.untilDay === null && !l.missionRef
    )!;
    const oneJobLoan = appPilot.cmdrLoans!.find(
      (l) => l.missionRef === mission1.id
    )!;
    expect(standingAfterApp.gearMax).toBe(4);
    expect(oneJobLoan.gearMax).toBe(2);

    // After granting fewer than asked, does NOT ask again for the SAME job
    const recheckSame = checkCommanderHelpRequestsForDay(
      appPilot,
      11,
      fixedSizeAdmin
    );
    expect(recheckSame.createdIds).toHaveLength(0);

    // Asks again for a NEW short job (mission2)
    const withNewJob: PilotAccount = {
      ...appPilot,
      baseStates: {
        ...appPilot.baseStates,
        [sectorId]: {
          ...appPilot.baseStates[sectorId],
          life: {
            ...appPilot.baseStates[sectorId].life!,
            missions: [mission1, mission2],
          },
        },
      },
    };
    const checkNewJob = checkCommanderHelpRequestsForDay(
      withNewJob,
      11,
      fixedSizeAdmin
    );
    expect(checkNewJob.createdIds).toHaveLength(1);
    const newJobItem = checkNewJob.pilot.nationInbox!.items.find(
      (it) => it.id === checkNewJob.createdIds[0]
    )!;
    expect((newJobItem.payload as Record<string, unknown>).missionRef).toBe(
      mission2.id
    );

    // Choice 2: 'partial' -> raises existing standing loan's gearMax in place (does NOT add a second loan)
    const partRes = resolveInboxItem(
      check1.pilot,
      extraItem.id,
      'partial',
      undefined,
      fixedSizeAdmin.nation,
      fixedSizeAdmin.baseLife,
      'commander',
      10
    );
    expect(partRes.ok).toBe(true);
    const partPilot = partRes.pilot!;
    expect(partPilot.cmdrLoans).toHaveLength(1);
    expect(partPilot.cmdrLoans![0].gearMax).toBe(10);
    expect(partPilot.cmdrLoans![0].untilDay).toBeNull();
    expect(partPilot.baseStates[sectorId].cmdrHelp).toBe('auto');

    // Choice 3: 'reject' -> no new extra item for helpRetryDays (30), existing loans keep working
    const rejRes = resolveInboxItem(
      check1.pilot,
      extraItem.id,
      'reject',
      undefined,
      fixedSizeAdmin.nation,
      fixedSizeAdmin.baseLife,
      'commander'
    );
    expect(rejRes.ok).toBe(true);
    const rejPilot = rejRes.pilot!;
    const existingOffer = getCommanderLendable(
      rejPilot,
      sectorId,
      'mission',
      10,
      fixedSizeAdmin,
      { currentDay: 11 }
    );
    expect(existingOffer.reduce((s, o) => s + o.count, 0)).toBe(4);

    // Blocked during cooldown (day 20 < 10 + 30)
    const blocked = checkCommanderHelpRequestsForDay(
      rejPilot,
      20,
      fixedSizeAdmin
    );
    expect(blocked.createdIds).toHaveLength(0);

    // Unblocked after cooldown (day 40 >= 10 + 30) with active mission
    const laterMission: BaseMission = {
      id: 'ms_extra_after_cd',
      kind: 'truy_quet',
      expiresDay: 50,
      rewardCredits: 500,
      rewardWp: 5,
    };
    const afterCdPilot: PilotAccount = {
      ...rejPilot,
      baseStates: {
        ...rejPilot.baseStates,
        [sectorId]: {
          ...rejPilot.baseStates[sectorId],
          life: {
            ...rejPilot.baseStates[sectorId].life!,
            missions: [laterMission],
          },
        },
      },
    };
    const unblocked = checkCommanderHelpRequestsForDay(
      afterCdPilot,
      40,
      fixedSizeAdmin
    );
    expect(unblocked.createdIds).toHaveLength(1);
  });
});
