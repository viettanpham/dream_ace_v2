import { describe, expect, it } from 'vitest';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { runMonthlyAiFleetHirePass } from '../fleetCommand';
import {
  DEFAULT_FLEETS_CONFIG,
  DEFAULT_FLEET_HIRE_CONFIG,
  getNationalFleets,
  getRegularGearPrice,
  hireNationalGear,
  syncCapitalFleetPoolForCapGrowth,
} from '../fleets';
import { createFreshCampaignState } from '../migration';
import type { AdminConfig, PilotAccount } from '../../types/game';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK FLEET-HIRE-1 — Regular GEAR hiring & 10x20 start', () => {
  it('1) new world = 10 fleets x 20, reserve 0, no free GEAR from capital MK', () => {
    const fresh = createFreshCampaignState('HireTest', 'striker', makeSeededRng(101));
    const pilot = fresh.pilot;

    const allyNational = getNationalFleets(pilot.fleets?.ally);
    expect(allyNational).toHaveLength(10);
    expect(pilot.fleets?.enemy).toHaveLength(10);
    const allyInFleets = allyNational.reduce((s, f) => s + f.pool.ready, 0);
    const enemyInFleets = pilot.fleets!.enemy.reduce((s, f) => s + f.pool.ready, 0);
    expect(allyInFleets).toBe(200);
    expect(enemyInFleets).toBe(200);
    expect(pilot.fleets!.reserve.ally).toBe(0);
    expect(pilot.fleets!.reserve.enemy).toBe(0);

    // Capital initialized to scaled MK-XIV must NOT grant free reserve GEAR
    const withScaledCapital = initBaseLife(pilot, DEFAULT_BASE_LIFE_CONFIG);
    const synced = syncCapitalFleetPoolForCapGrowth(
      withScaledCapital,
      DEFAULT_FLEETS_CONFIG
    );
    expect(synced.fleets!.reserve.ally).toBe(0);
    expect(synced.fleets!.reserve.enemy).toBe(0);

    // Shared price rule across all regular forces
    expect(getRegularGearPrice('base', fresh.adminConfig)).toBe(1500);
    expect(getRegularGearPrice('national', fresh.adminConfig)).toBe(3000);
    expect(getRegularGearPrice('commander', fresh.adminConfig)).toBe(4500);
  });

  it('2) hireNationalGear ok (price 3.000) + over_ceiling + no_funds', () => {
    const fresh = createFreshCampaignState('HireTest', 'striker', makeSeededRng(202));
    const basePilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 100_000,
    };

    const okRes = hireNationalGear(basePilot, 'ally', 10, fresh.adminConfig, {
      currentDay: 5,
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.unitPrice).toBe(3000);
    expect(okRes.cost).toBe(30_000);
    expect(okRes.pilot.nationFund).toBe(70_000);
    expect(okRes.pilot.fleets?.reserve.ally).toBe(10);
    expect(okRes.pilot.fleetLog?.at(-1)?.textVi).toBe(
      'Tuyển 10 GEAR chính quy · −30.000 CR'
    );

    // over_ceiling: 200 inFleets + 10 reserve + 10 requested = 220 > 215
    const tightCeilingCfg: Partial<AdminConfig> = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        capitalAllocBase: 215,
        capitalAllocPerMk: 0,
      },
    };
    const overRes = hireNationalGear(okRes.pilot, 'ally', 10, tightCeilingCfg);
    expect(overRes.ok).toBe(false);
    expect(overRes.reason).toBe('over_ceiling');
    expect(overRes.pilot.nationFund).toBe(70_000);
    expect(overRes.pilot.fleets?.reserve.ally).toBe(10);

    // no_funds: need 6.000 CR, only 5.000 CR available
    const poorPilot: PilotAccount = {
      ...okRes.pilot,
      nationFund: 5_000,
    };
    const poorRes = hireNationalGear(poorPilot, 'ally', 2, fresh.adminConfig);
    expect(poorRes.ok).toBe(false);
    expect(poorRes.reason).toBe('no_funds');
    expect(poorRes.pilot.nationFund).toBe(5_000);
    expect(poorRes.pilot.fleets?.reserve.ally).toBe(10);

    // invalid_amount
    const invalidRes = hireNationalGear(okRes.pilot, 'ally', 0, fresh.adminConfig);
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.reason).toBe('invalid_amount');
  });

  it('3) AI hires half of spendable and keeps 30%', () => {
    const fresh = createFreshCampaignState('AiHireTest', 'striker', makeSeededRng(303));
    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 1_000_000,
      enemyFaction: fresh.pilot.enemyFaction
        ? { ...fresh.pilot.enemyFaction, fundCr: 1_000_000 }
        : fresh.pilot.enemyFaction,
    };

    // Keep 30% = 300,000; spendable = 700,000; half = 350,000; floor(350,000 / 3,000) = 116 GEAR (348,000 CR)
    const afterMonth1 = runMonthlyAiFleetHirePass(pilot, 30, fresh.adminConfig);
    expect(afterMonth1.fleets?.reserve.ally).toBe(116);
    expect(afterMonth1.fleets?.reserve.enemy).toBe(116);
    expect(afterMonth1.nationFund).toBe(652_000);
    expect(afterMonth1.enemyFaction?.fundCr).toBe(652_000);
    expect(afterMonth1.nationFund!).toBeGreaterThanOrEqual(300_000);
    expect(afterMonth1.fleetLog?.some((e) => e.faction === 'ally' && e.textVi?.includes('Tuyển 116 GEAR chính quy'))).toBe(true);
    expect(afterMonth1.fleetLog?.some((e) => e.faction === 'enemy' && e.textVi?.includes('Tuyển 116 GEAR chính quy'))).toBe(true);

    // Same month (day 45) -> does not hire a second time
    const sameMonth = runMonthlyAiFleetHirePass(afterMonth1, 45, fresh.adminConfig);
    expect(sameMonth.fleets?.reserve.ally).toBe(116);
    expect(sameMonth.fleets?.reserve.enemy).toBe(116);

    // Month 2 (day 60) with autoCommandOn = false -> ally skips, enemy still hires
    const manualAllyCfg: Partial<AdminConfig> = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        autoCommandOn: false,
      },
    };
    const afterMonth2 = runMonthlyAiFleetHirePass(sameMonth, 60, manualAllyCfg);
    expect(afterMonth2.fleets?.reserve.ally).toBe(116);
    expect(afterMonth2.nationFund).toBe(652_000);
    expect(afterMonth2.fleets!.reserve.enemy).toBeGreaterThan(116);
    expect(afterMonth2.enemyFaction!.fundCr!).toBeLessThan(652_000);
  });

  it('4) disabled = no change', () => {
    const fresh = createFreshCampaignState('DisabledHire', 'striker', makeSeededRng(404));
    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 1_000_000,
      enemyFaction: fresh.pilot.enemyFaction
        ? { ...fresh.pilot.enemyFaction, fundCr: 1_000_000 }
        : fresh.pilot.enemyFaction,
    };

    const hireDisabledCfg: Partial<AdminConfig> = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        hire: {
          ...DEFAULT_FLEET_HIRE_CONFIG,
          enabled: false,
        },
      },
    };
    const manualRes = hireNationalGear(pilot, 'ally', 10, hireDisabledCfg);
    expect(manualRes.ok).toBe(false);
    expect(manualRes.reason).toBe('disabled');
    expect(manualRes.pilot).toBe(pilot);

    const aiAfterDisabled = runMonthlyAiFleetHirePass(pilot, 30, hireDisabledCfg);
    expect(aiAfterDisabled).toBe(pilot);

    const aiOnlyDisabledCfg: Partial<AdminConfig> = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        hire: {
          ...DEFAULT_FLEET_HIRE_CONFIG,
          enabled: true,
          aiHireEnabled: false,
        },
      },
    };
    const aiOffRes = runMonthlyAiFleetHirePass(pilot, 30, aiOnlyDisabledCfg);
    expect(aiOffRes).toBe(pilot);
  });
});
