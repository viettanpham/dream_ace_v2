import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseRuntimeState, PilotAccount } from '../../types/game';
import {
  computePopulationStep,
  getTierPopCap,
  initBaseLife,
  runLifeUpdate,
} from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import {
  applySupplyPassiveV2Migration,
  createFreshCampaignState,
} from '../migration';
import { withoutCapitalScaleConfig } from './testCapitalScaleHelper';

function makeSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setupIsolatedBase(
  startPop: number,
  score: number,
  supply: number,
  underAttack: boolean,
  migrationPctPerMonth: number
): {
  pilot: PilotAccount;
  cfg: ReturnType<typeof cloneBaseLifeConfig>;
  nodeId: string;
} {
  const rng = makeSeededRng(101);
  const fresh = createFreshCampaignState('Pop1b', 'striker', rng);
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches = {
    ...cfg.switches,
    life: true,
    security: false,
    clashes: false,
    garrison: false,
    buildings: false,
    traits: false,
  };
  cfg.population.migrationPctPerMonth = migrationPctPerMonth;

  const targetNode = getMapNodes().find((n) => n.baseType === 'relay')!;
  const prepared = initBaseLife(fresh.pilot, cfg, rng, 'p1b', 0);
  const baseStates: Record<string, BaseRuntimeState> = { ...prepared.baseStates };
  for (const n of getMapNodes()) {
    const st = baseStates[n.id];
    if (!st?.life) continue;
    if (n.id === targetNode.id) {
      baseStates[n.id] = {
        ...st,
        faction: 'allied',
        underAttack,
        life: {
          ...st.life,
          tier: 2,
          pop: startPop,
          popCarry: 0,
          score,
          supply,
          buildings: [
            { id: 'mo_rong', level: 1, doneDay: null },
            { id: 'doanh_trai', level: 9, doneDay: null },
          ],
          traits: [],
          lastUpdateDay: 0,
          popMonth: { born: 0, died: 0, arrived: 0, left: 0 },
        },
      };
    } else {
      baseStates[n.id] = {
        ...st,
        life: {
          ...st.life,
          buildings: [],
          traits: [],
          lastUpdateDay: 30,
          popMonth: { born: 0, died: 0, arrived: 0, left: 0 },
        },
      };
    }
  }
  return {
    pilot: { ...prepared, baseStates, worldNews: [], lastPopReportMonth: 0 },
    cfg,
    nodeId: targetNode.id,
  };
}

describe('POP-FIX-1b: monthly population rates, situation multipliers, monthly report & supply 40/+2', () => {
  it('(a) old config 0.3/0.1/0.4 per day sanitizes to 9/3/12 per month and 30d Normal gives ~+6% (births 9%, deaths 3%)', () => {
    const converted = sanitizeBaseLifeConfig({
      population: {
        birthPctPerDay: 0.3,
        deathPctPerDay: 0.1,
        migrationPctPerDay: 0.4,
      },
    });
    expect(converted.population.birthPctPerMonth).toBe(9);
    expect(converted.population.deathPctPerMonth).toBe(3);
    expect(converted.population.migrationPctPerMonth).toBe(12);

    const startPop = 100000;
    const { pilot: initPilot, cfg, nodeId } = setupIsolatedBase(
      startPop,
      50, // Trung bình (Normal) band
      50,
      false,
      0
    );
    let pilot = initPilot;
    for (let day = 1; day <= 30; day++) {
      pilot = runLifeUpdate(pilot, cfg, day, makeSeededRng(day)).pilot;
    }

    const life = pilot.baseStates[nodeId].life!;
    const netPct = ((life.pop - startPop) / startPop) * 100;
    const lastReport = life.lastPopMonth!;
    const birthPct = (lastReport.born / startPop) * 100;
    const deathPct = (lastReport.died / startPop) * 100;

    expect(netPct).toBeGreaterThanOrEqual(5.8);
    expect(netPct).toBeLessThanOrEqual(6.5);
    expect(birthPct).toBeGreaterThanOrEqual(8.8);
    expect(birthPct).toBeLessThanOrEqual(9.6);
    expect(deathPct).toBeGreaterThanOrEqual(2.8);
    expect(deathPct).toBeLessThanOrEqual(3.3);
  });

  it('(b) situation multipliers give ~+7.8%/mo Very Safe, -4.5%/mo under attack, and -9%/mo under attack + low supply', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.population.migrationPctPerMonth = 0;
    const startPop = 100000;
    const cap = getTierPopCap(cfg, cfg.tiers[1]);

    const verySafe = computePopulationStep({
      pop: startPop,
      popCarry: 0,
      maxPop: cap,
      basePopCap: cap,
      ownerScore: 0, // Rất an toàn
      supply: 50,
      underAttack: false,
      days: 30,
      cfg,
    });
    const verySafePct = ((verySafe.pop - startPop) / startPop) * 100;
    expect(verySafePct).toBeCloseTo(7.8, 1);

    const underAttack = computePopulationStep({
      pop: startPop,
      popCarry: 0,
      maxPop: cap,
      basePopCap: cap,
      ownerScore: 0, // replaced by underAttack
      supply: 50,
      underAttack: true,
      days: 30,
      cfg,
    });
    const underAttackPct = ((underAttack.pop - startPop) / startPop) * 100;
    expect(underAttackPct).toBeCloseTo(-4.5, 1);

    const underAttackLowSupply = computePopulationStep({
      pop: startPop,
      popCarry: 0,
      maxPop: cap,
      basePopCap: cap,
      ownerScore: 0,
      supply: 10, // < lowSupplyBelow (20)
      underAttack: true,
      days: 30,
      cfg,
    });
    const lowSupplyPct = ((underAttackLowSupply.pop - startPop) / startPop) * 100;
    expect(lowSupplyPct).toBeCloseTo(-9.0, 1);
  });

  it('(c) applySupplyPassiveV2Migration upgrades 50/1 -> 40/2 once and leaves 45/1 untouched', () => {
    const fresh = createFreshCampaignState('SupplyV2', 'striker', makeSeededRng(7));
    const oldCfg = {
      ...fresh.adminConfig,
      supplyPassiveV2Applied: false,
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        supply: {
          ...DEFAULT_BASE_LIFE_CONFIG.supply,
          passiveLevel: 50,
          passiveRefillPerDay: 1,
        },
      },
    };
    const migrated = applySupplyPassiveV2Migration(oldCfg);
    expect(migrated.supplyPassiveV2Applied).toBe(true);
    expect(migrated.baseLife!.supply.passiveLevel).toBe(40);
    expect(migrated.baseLife!.supply.passiveRefillPerDay).toBe(2);

    // Must not re-apply once supplyPassiveV2Applied is true
    const manuallyChanged = {
      ...migrated,
      baseLife: {
        ...migrated.baseLife!,
        supply: {
          ...migrated.baseLife!.supply,
          passiveLevel: 50,
          passiveRefillPerDay: 1,
        },
      },
    };
    const secondRun = applySupplyPassiveV2Migration(manuallyChanged);
    expect(secondRun.baseLife!.supply.passiveLevel).toBe(50);
    expect(secondRun.baseLife!.supply.passiveRefillPerDay).toBe(1);

    // Custom 45/1 stays 45/1
    const customCfg = {
      ...fresh.adminConfig,
      supplyPassiveV2Applied: false,
      baseLife: {
        ...DEFAULT_BASE_LIFE_CONFIG,
        supply: {
          ...DEFAULT_BASE_LIFE_CONFIG.supply,
          passiveLevel: 45,
          passiveRefillPerDay: 1,
        },
      },
    };
    const customMigrated = applySupplyPassiveV2Migration(customCfg);
    expect(customMigrated.supplyPassiveV2Applied).toBe(true);
    expect(customMigrated.baseLife!.supply.passiveLevel).toBe(45);
    expect(customMigrated.baseLife!.supply.passiveRefillPerDay).toBe(1);
  });

  it('(d) month rollover writes one nation report line with born/died/arrived/left matching pop delta and resets counters', () => {
    const rng = makeSeededRng(42);
    const fresh = createFreshCampaignState('Monthly', 'striker', rng);
    const cfg = withoutCapitalScaleConfig(
      cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG)
    );
    cfg.switches = {
      ...cfg.switches,
      life: true,
      security: false,
      clashes: false,
      garrison: false,
      chiVien: false,
      economy: false,
      buildings: false,
      missions: false,
      traits: false,
    };

    let pilot = initBaseLife(fresh.pilot, cfg, rng, 'monthly', 0);
    pilot = { ...pilot, worldNews: [], lastPopReportMonth: 0 };

    const alliedNodes = getMapNodes().filter(
      (n) => pilot.baseStates[n.id]?.faction === 'allied'
    );
    expect(alliedNodes.length).toBeGreaterThan(0);

    const startTotalPop = alliedNodes.reduce(
      (sum, n) => sum + (pilot.baseStates[n.id]?.life?.pop ?? 0),
      0
    );

    const noExtraAutoAdmin = {
      autoMissions: { switchOn: false },
      forceCommit: { switchOn: false },
      fleets: { switchOn: false },
    } as unknown as import('../../types/game').AdminConfig;

    for (let day = 1; day <= 29; day++) {
      pilot = runLifeUpdate(
        pilot,
        cfg,
        day,
        rng,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        noExtraAutoAdmin
      ).pilot;
    }
    const popReportOrDailyBeforeRollover = (pilot.worldNews ?? []).filter(
      (e) =>
        e.kind !== 'pop_milestone' &&
        e.kind !== 'supply_low' &&
        e.kind !== 'managers'
    );
    expect(popReportOrDailyBeforeRollover.length).toBe(0);

    pilot = runLifeUpdate(
      pilot,
      cfg,
      30,
      rng,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      noExtraAutoAdmin
    ).pilot;

    const reports = (pilot.worldNews ?? []).filter(
      (e) => e.params?.type === 'pop_monthly_report'
    );
    expect(reports.length).toBe(1);
    expect(reports[0].sectorId).toBe('nation');

    const endTotalPop = alliedNodes.reduce(
      (sum, n) => sum + (pilot.baseStates[n.id]?.life?.pop ?? 0),
      0
    );
    const p = reports[0].params!;
    const reportedNet =
      Number(p.born) - Number(p.died) + Number(p.arrived) - Number(p.left);
    expect(Number(p.total)).toBe(Math.round(endTotalPop));
    expect(Math.abs(reportedNet - (endTotalPop - startTotalPop))).toBeLessThanOrEqual(
      alliedNodes.length * 2
    );

    for (const node of alliedNodes) {
      const life = pilot.baseStates[node.id].life!;
      expect(life.popMonth).toEqual({ born: 0, died: 0, arrived: 0, left: 0 });
      expect(life.lastPopMonth?.monthIndex).toBe(1);
      expect(life.lastPopMonth?.endPop).toBe(Math.round(life.pop));
    }
  });
});
