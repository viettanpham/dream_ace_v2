import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, AutoMissionRun, PilotAccount } from '../../types/game';
import { finalizeAutoMissionRun } from '../autoMissions';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG, cloneBaseLifeConfig } from '../baseLifeConfig';
import { createDefaultAdminConfig } from '../migration';
import { DEFAULT_NATION_CONFIG, cloneNationConfig } from '../nationConfig';
import { createDefaultPilotAccount } from '../stats';

function makeTestSetup() {
  const nodes = getMapNodes();
  const sector =
    nodes.find((n) => n.initialFaction === 'allied' && n.baseType !== 'capital') ??
    nodes.find((n) => n.initialFaction === 'allied')!;

  const basePilot = createDefaultPilotAccount('P2-11b Pay Test', 'striker');
  const initialized = initBaseLife(basePilot, DEFAULT_BASE_LIFE_CONFIG);
  const existingBs = initialized.baseStates[sector.id];
  const existingLife = existingBs.life!;

  const pilot: PilotAccount = {
    ...initialized,
    credits: 500,
    warPoints: 20,
    nationFund: 2000,
    nationWp: 50,
    gears: {
      ...initialized.gears,
      [initialized.activeGearId]: {
        ...initialized.gears[initialized.activeGearId],
        exp: 0,
      },
    },
    worldClock: {
      ...(initialized.worldClock ?? {
        worldDay: 10,
        dayFloat: 10,
        lastRealMs: 0,
        paused: false,
      }),
      worldDay: 10,
    },
    baseStates: {
      ...initialized.baseStates,
      [sector.id]: {
        ...existingBs,
        faction: 'allied',
        life: {
          ...existingLife,
          fund: 1000,
          fundWp: 100,
        },
      },
    },
  };

  const makeAdmin = (battleFundOn: boolean, economyOn: boolean): AdminConfig => {
    const nation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nation.switches.battleFund = battleFundOn;
    nation.battleFund.shareByKind.mission = {
      crMin: 50,
      crMax: 50,
      wpMin: 50,
      wpMax: 50,
    };
    nation.battleFund.taxCrPct = 30;
    nation.battleFund.taxWpPct = 30;

    const baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    baseLife.switches.economy = economyOn;

    return {
      ...createDefaultAdminConfig(),
      nation,
      baseLife,
    };
  };

  const run: AutoMissionRun = {
    id: 'run_p2_11b_test',
    kind: 'mission',
    sectorId: sector.id,
    faction: 'allied',
    forceRef: 'force_p2_11b_test',
    committedGroups: [
      { group: 'garrison', regularCount: 2, spareCount: 0, total: 2 },
    ],
    cmdrGearSent: 2,
    totalGearSent: 4,
    ourStart: 4,
    enemyStart: 4,
    enemyLevel: 5,
    rewardMult: 1,
    won: true,
    ourTotalLosses: 0,
    enemyTotalLosses: 4,
    round: 5,
    rounds: 5,
    hoursPerRound: 2,
    startedAtWorldDay: 10,
    nextRoundWorldDay: 10.4,
    ourLeft: 4,
    enemyLeft: 0,
    startedDay: 10,
  };

  return { sector, pilot, makeAdmin, run };
}

describe('P2-11b ITEM 0b — autoMissions commander wallet payout regardless of fund switches', () => {
  it('pays commander wallet CR / WP / EXP even when battleFund or economy switch is off, without touching base/nation funds', () => {
    const { sector, pilot, makeAdmin, run } = makeTestSetup();
    const startExp = pilot.gears[pilot.activeGearId].exp;

    // Case 1: nation.switches.battleFund = false
    const resBfOff = finalizeAutoMissionRun(
      pilot,
      { ...run },
      10,
      makeAdmin(false, true),
      () => 0.5
    );
    expect(resBfOff.pilot.credits).toBeGreaterThan(pilot.credits);
    expect(resBfOff.pilot.warPoints).toBeGreaterThan(pilot.warPoints);
    expect(resBfOff.pilot.gears[pilot.activeGearId].exp).toBeGreaterThan(startExp);
    expect(resBfOff.pilot.baseStates[sector.id].life!.fund).toBe(1000);
    expect(resBfOff.pilot.nationFund).toBe(2000);
    expect(resBfOff.pilot.baseStates[sector.id].life!.fundWp).toBe(100);
    expect(resBfOff.pilot.nationWp).toBe(50);

    // Case 2: baseLife.switches.economy = false
    const resEconOff = finalizeAutoMissionRun(
      pilot,
      { ...run },
      10,
      makeAdmin(true, false),
      () => 0.5
    );
    expect(resEconOff.pilot.credits).toBe(resBfOff.pilot.credits);
    expect(resEconOff.pilot.warPoints).toBe(resBfOff.pilot.warPoints);
    expect(resEconOff.pilot.gears[pilot.activeGearId].exp).toBe(
      resBfOff.pilot.gears[pilot.activeGearId].exp
    );
    expect(resEconOff.pilot.baseStates[sector.id].life!.fund).toBe(1000);
    expect(resEconOff.pilot.nationFund).toBe(2000);
  });

  it('keeps amounts unchanged and avoids double pay when switches are on', () => {
    const { sector, pilot, makeAdmin, run } = makeTestSetup();
    const startExp = pilot.gears[pilot.activeGearId].exp;

    const resOff = finalizeAutoMissionRun(
      pilot,
      { ...run },
      10,
      makeAdmin(false, false),
      () => 0.5
    );
    const resOn = finalizeAutoMissionRun(
      pilot,
      { ...run },
      10,
      makeAdmin(true, true),
      () => 0.5
    );

    const cmdrGainCr = resOn.pilot.credits - pilot.credits;
    const cmdrGainWp = resOn.pilot.warPoints - pilot.warPoints;
    const cmdrGainExp = resOn.pilot.gears[pilot.activeGearId].exp - startExp;

    // Commander receives the exact same wallet share whether switches are on or off
    expect(cmdrGainCr).toBe(resOff.pilot.credits - pilot.credits);
    expect(cmdrGainWp).toBe(resOff.pilot.warPoints - pilot.warPoints);
    expect(cmdrGainExp).toBe(resOff.pilot.gears[pilot.activeGearId].exp - startExp);

    // When ON, base + nation receive the non-commander share only (total paid === 2x commander 50% share)
    const baseGainCr = resOn.pilot.baseStates[sector.id].life!.fund - 1000;
    const nationGainCr = (resOn.pilot.nationFund ?? 0) - 2000;
    expect(baseGainCr + nationGainCr).toBeGreaterThan(0);
    expect(Math.abs(baseGainCr + nationGainCr - cmdrGainCr)).toBeLessThanOrEqual(1);

    const baseGainWp = (resOn.pilot.baseStates[sector.id].life!.fundWp ?? 0) - 100;
    const nationGainWp = (resOn.pilot.nationWp ?? 0) - 50;
    expect(baseGainWp + nationGainWp).toBeGreaterThan(0);
    expect(Math.abs(baseGainWp + nationGainWp - cmdrGainWp)).toBeLessThanOrEqual(1);
  });
});
