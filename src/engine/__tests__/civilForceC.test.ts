import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getBaseGarrisonCap } from '../baseEconomy';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  allocateMissionForceWithCivil,
  evaluateCivilTransferConsent,
  getBaseFreelancers,
  getCivilHousingCap,
  moveCivilForce,
  postCivilOpening,
  tickCivilForceForDay,
  tickCivilForceForMonth,
} from '../civilForce';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import type { AdminConfig, PilotAccount } from '../../types/game';

function makePilotWithAlliedBases(
  alliedIds: string[] = ['aegis_relay', 'border_outpost', 'veridian_colony'],
  day = 30
): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const fresh = createFreshCampaignState('Commander');
  const adminConfig = createDefaultAdminConfig();
  const basePilot = initBaseLife(fresh.pilot);
  const alliedSet = new Set(alliedIds);
  const nextStates = { ...basePilot.baseStates };
  for (const node of getMapNodes()) {
    const bs = nextStates[node.id];
    if (!bs?.life) continue;
    nextStates[node.id] = {
      ...bs,
      faction: alliedSet.has(node.id) ? 'allied' : 'hostile',
      life: {
        ...bs.life,
        security: 30,
        fund: 50000,
        buildings: [
          ...bs.life.buildings.filter(
            (b) => b.id !== 'doanh_trai' && b.id !== 'hoc_vien'
          ),
          { id: 'doanh_trai', level: 5, doneDay: null },
        ],
        freelancers: {
          idle: 0,
          contracted: 0,
          onMission: 0,
          wageMode: 'auto',
          autoRecruit: false,
          monthlyMissionHires: 0,
          unpaidMonths: 0,
          migratedFromSupport: true,
        },
        support: { ...bs.life.support, ready: 0 },
      },
    };
  }
  return {
    pilot: {
      ...basePilot,
      baseStates: nextStates,
      worldClock: { ...basePilot.worldClock, worldDay: day },
    },
    adminConfig,
  };
}

describe('TASK FX-CV-FREE-ALL PART C — Civil Force (Freelancers)', () => {
  it('1) hoc_vien fills regular garrison gap first, then excess goes to idle freelancer pool', () => {
    const { pilot: basePilot, adminConfig } = makePilotWithAlliedBases();
    const sectorId = 'aegis_relay';
    const bs = basePilot.baseStates[sectorId];
    const node = getMapNodes().find((n) => n.id === sectorId)!;
    const lifeWithAcademy = {
      ...bs.life!,
      fund: 100000,
      buildings: [
        ...bs.life!.buildings.filter((b) => b.id !== 'hoc_vien'),
        { id: 'hoc_vien', level: 3, doneDay: null }, // 2 * 3 = 6 graduates
      ],
    };
    const cap = getBaseGarrisonCap(
      lifeWithAcademy,
      node.baseType,
      DEFAULT_BASE_LIFE_CONFIG
    );
    const startReady = Math.max(0, cap - 2); // gap of exactly 2
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...bs,
          life: {
            ...lifeWithAcademy,
            garrison: { ...lifeWithAcademy.garrison, ready: startReady },
          },
        },
      },
    };

    const res = tickCivilForceForMonth(pilot, 30, adminConfig, () => 0.99);
    const afterLife = res.pilot.baseStates[sectorId].life!;
    const fl = getBaseFreelancers(afterLife);
    expect(afterLife.garrison.ready).toBe(cap);
    expect(fl.idle).toBe(4); // 6 graduates - 2 regular gap = 4 idle freelancers
    expect(afterLife.fund).toBeLessThan(100000); // paid normal recruit cost for the 2 regulars
  });

  it('2) higher wage / safer base is matched first on the job board', () => {
    const { pilot: basePilot, adminConfig } = makePilotWithAlliedBases();
    // aegis_relay (source with 2 idle freelancers) is 1 hop from BOTH border_outpost and veridian_colony
    const nextStates = { ...basePilot.baseStates };
    nextStates['aegis_relay'] = {
      ...nextStates['aegis_relay'],
      life: {
        ...nextStates['aegis_relay'].life!,
        freelancers: {
          ...nextStates['aegis_relay'].life!.freelancers!,
          idle: 2,
        },
      },
    };
    // border_outpost: dangerous (sec 85 -> 0.5) & standard wage 120
    nextStates['border_outpost'] = {
      ...nextStates['border_outpost'],
      life: { ...nextStates['border_outpost'].life!, security: 85 },
    };
    // veridian_colony: very safe (sec 5 -> 1.2) & higher wage 240
    nextStates['veridian_colony'] = {
      ...nextStates['veridian_colony'],
      life: { ...nextStates['veridian_colony'].life!, security: 5 },
    };

    let pilot: PilotAccount = { ...basePilot, baseStates: nextStates };
    pilot = postCivilOpening(
      pilot,
      'border_outpost',
      2,
      120,
      30,
      { postedBy: 'commander' },
      adminConfig
    ).pilot;
    pilot = postCivilOpening(
      pilot,
      'veridian_colony',
      2,
      240,
      30,
      { postedBy: 'commander' },
      adminConfig
    ).pilot;

    const monthRes = tickCivilForceForMonth(pilot, 30, adminConfig, () => 0.99);
    const transit = monthRes.pilot.civilForce?.transit ?? [];
    expect(transit.length).toBe(1);
    expect(transit[0].toSectorId).toBe('veridian_colony');
    expect(transit[0].count).toBe(2);

    // Arrive after travel days
    const arriveRes = tickCivilForceForDay(
      monthRes.pilot,
      transit[0].arriveDay,
      adminConfig
    );
    expect(
      getBaseFreelancers(arriveRes.pilot.baseStates['veridian_colony'].life)
        .contracted
    ).toBe(2);
    expect(
      getBaseFreelancers(arriveRes.pilot.baseStates['border_outpost'].life)
        .contracted
    ).toBe(0);
  });

  it('3) patrol uses civil force first and regulars only fill the remaining gap', () => {
    const { pilot: basePilot, adminConfig } = makePilotWithAlliedBases();
    const sectorId = 'aegis_relay';
    const bs = basePilot.baseStates[sectorId];
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...bs,
          life: {
            ...bs.life!,
            garrison: { ...bs.life!.garrison, ready: 10 },
            freelancers: {
              ...bs.life!.freelancers!,
              contracted: 5, // 90% patrol cap -> floor(4.5) = 4 civil
              idle: 0,
            },
          },
        },
      },
    };

    const alloc = allocateMissionForceWithCivil(
      pilot,
      sectorId,
      'patrol',
      6,
      10,
      adminConfig
    );
    expect(alloc.civilContractedUsed).toBe(4);
    expect(alloc.regularUsed).toBe(2);
    expect(alloc.idleHiredUsed).toBe(0);
    expect(alloc.totalAllocated).toBe(6);
  });

  it('4) when still short, base hires local idle freelancers and pays missionFeePerGear from base fund', () => {
    const { pilot: basePilot, adminConfig } = makePilotWithAlliedBases();
    const sectorId = 'aegis_relay';
    const bs = basePilot.baseStates[sectorId];
    const feePerGear = 150;
    const cfg: AdminConfig = {
      ...adminConfig,
      civilForce: {
        ...adminConfig.civilForce!,
        missionFeePerGear: feePerGear,
      },
    };
    const startFund = 2000;
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [sectorId]: {
          ...bs,
          life: {
            ...bs.life!,
            fund: startFund,
            garrison: { ...bs.life!.garrison, ready: 1 },
            freelancers: {
              ...bs.life!.freelancers!,
              contracted: 1,
              idle: 4,
            },
          },
        },
      },
    };

    // Need 5: 1 civil + 1 regular = 2 -> still short 3 -> hires 3 local idle at 150 Cr each = 450 Cr
    const alloc = allocateMissionForceWithCivil(
      pilot,
      sectorId,
      'pirate',
      5,
      12,
      cfg
    );
    expect(alloc.civilContractedUsed).toBe(1);
    expect(alloc.regularUsed).toBe(1);
    expect(alloc.idleHiredUsed).toBe(3);
    expect(alloc.feePaid).toBe(3 * feePerGear);
    expect(alloc.pilot.baseStates[sectorId].life!.fund).toBe(
      startFund - 3 * feePerGear
    );
    expect(
      alloc.pilot.baseStates[sectorId].life!.freelancers!.monthlyMissionHires
    ).toBe(3);
  });

  it('5) moveCivilForce requires BOTH base governments to agree (refuses if either fails, succeeds when both agree)', () => {
    const { pilot: basePilot, adminConfig } = makePilotWithAlliedBases();
    const fromId = 'aegis_relay';
    const toId = 'border_outpost';
    const fromNode = getMapNodes().find((n) => n.id === fromId)!;
    const fromCap = getBaseGarrisonCap(
      basePilot.baseStates[fromId].life!,
      fromNode.baseType,
      DEFAULT_BASE_LIFE_CONFIG
    );
    const fromTarget = Math.ceil(
      (fromCap * adminConfig.civilForce!.civilTargetPct) / 100
    );

    // Case A: giver would drop below civil target -> refused
    const pilotLowGiver: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [fromId]: {
          ...basePilot.baseStates[fromId],
          life: {
            ...basePilot.baseStates[fromId].life!,
            freelancers: {
              ...basePilot.baseStates[fromId].life!.freelancers!,
              contracted: fromTarget, // transferring 1 drops below target!
            },
          },
        },
      },
    };
    const refuseGiver = moveCivilForce(
      pilotLowGiver,
      fromId,
      toId,
      1,
      10,
      adminConfig
    );
    expect(refuseGiver.ok).toBe(false);
    expect(refuseGiver.consent.fromAgreed).toBe(false);

    // Case B: giver has surplus, but receiver has no wage fund -> refused
    const pilotPoorReceiver: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [fromId]: {
          ...basePilot.baseStates[fromId],
          life: {
            ...basePilot.baseStates[fromId].life!,
            freelancers: {
              ...basePilot.baseStates[fromId].life!.freelancers!,
              contracted: fromTarget + 3,
            },
          },
        },
        [toId]: {
          ...basePilot.baseStates[toId],
          life: {
            ...basePilot.baseStates[toId].life!,
            fund: 0, // cannot pay wage!
          },
        },
      },
    };
    const refuseReceiver = moveCivilForce(
      pilotPoorReceiver,
      fromId,
      toId,
      2,
      10,
      adminConfig
    );
    expect(refuseReceiver.ok).toBe(false);
    expect(refuseReceiver.consent.fromAgreed).toBe(true);
    expect(refuseReceiver.consent.toAgreed).toBe(false);

    // Case C: both agree (giver keeps target, receiver has housing & wage fund) -> succeeds & arrives
    const toHousing = getCivilHousingCap(
      basePilot.baseStates[toId].life!,
      getMapNodes().find((n) => n.id === toId)!.baseType,
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(toHousing).toBeGreaterThanOrEqual(2);
    const pilotBothOk: PilotAccount = {
      ...pilotPoorReceiver,
      baseStates: {
        ...pilotPoorReceiver.baseStates,
        [toId]: {
          ...pilotPoorReceiver.baseStates[toId],
          life: {
            ...pilotPoorReceiver.baseStates[toId].life!,
            fund: 10000,
          },
        },
      },
    };
    const consent = evaluateCivilTransferConsent(
      pilotBothOk,
      fromId,
      toId,
      2,
      adminConfig
    );
    expect(consent.ok).toBe(true);
    const moved = moveCivilForce(pilotBothOk, fromId, toId, 2, 10, adminConfig);
    expect(moved.ok).toBe(true);
    expect(moved.lot).toBeDefined();
    expect(
      getBaseFreelancers(moved.pilot.baseStates[fromId].life).contracted
    ).toBe(fromTarget + 1);

    const arrived = tickCivilForceForDay(
      moved.pilot,
      moved.lot!.arriveDay,
      adminConfig
    );
    expect(
      getBaseFreelancers(arrived.pilot.baseStates[toId].life).contracted
    ).toBe(2);
  });
});
