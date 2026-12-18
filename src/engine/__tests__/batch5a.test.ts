import { describe, expect, it } from 'vitest';
import { transferNationToBase } from '../baseEconomy';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { createFreshCampaignState } from '../migration';
import { DEFAULT_NATION_CONFIG, sanitizeNationConfig } from '../nationConfig';

describe('BATCH-5A BASE-AID-1 engine & sanitizer', () => {
  it('1) transferNationToBase transfers CR+WP, writes ledger+news, caps sequential sends, and checks switch_off/not_allied', () => {
    const fresh = createFreshCampaignState('Pilot', 'striker', () => 0.5);
    const baseLifeSample = {
      tier: 2,
      pop: 2000,
      supply: 70,
      score: 15,
      traits: [],
      fund: 5_000,
      fundWp: 50,
      garrison: { ready: 2, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
      lastUpdateDay: 0,
    };

    const pilot = {
      ...fresh.pilot,
      nationFund: 200_000,
      nationWp: 1_000,
      nationLedger: [],
      worldNews: [],
      baseStates: {
        ...fresh.pilot.baseStates,
        start: {
          faction: 'allied' as const,
          status: 'operational' as const,
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
          life: baseLifeSample,
        },
        enemy_test: {
          faction: 'hostile' as const,
          status: 'operational' as const,
          repairMonthsRemaining: 0,
          underAttack: false,
          attackCountdownMonths: 0,
          attackFromSectorId: null,
          life: baseLifeSample,
        },
      },
    };
    const lifeCfgOn = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, economy: true },
    };
    const lifeCfgOff = {
      ...DEFAULT_BASE_LIFE_CONFIG,
      switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches, economy: false },
    };
    const nationCfg = {
      ...DEFAULT_NATION_CONFIG,
      baseAid: { maxPctOfFund: 30 },
    };

    const overRes = transferNationToBase(
      pilot,
      'start',
      60_001,
      0,
      lifeCfgOn,
      nationCfg
    );
    expect(overRes.ok).toBe(false);
    expect(overRes.reason).toBe('over_cap');
    expect(overRes.maxCr).toBe(60_000);

    const firstRes = transferNationToBase(
      pilot,
      'start',
      60_000,
      300,
      lifeCfgOn,
      nationCfg
    );
    expect(firstRes.ok).toBe(true);
    expect(firstRes.sentCr).toBe(60_000);
    expect(firstRes.sentWp).toBe(300);
    expect(firstRes.pilot?.nationFund).toBe(140_000);
    expect(firstRes.pilot?.nationWp).toBe(700);
    expect(firstRes.pilot?.baseStates?.start?.life?.fund).toBe(65_000);
    expect(firstRes.pilot?.baseStates?.start?.life?.fundWp).toBe(350);
    expect(firstRes.pilot?.nationLedger).toHaveLength(2);
    expect(firstRes.pilot?.nationLedger?.[0]).toMatchObject({
      kind: 'aid_base',
      amount: -60_000,
      sectorId: 'start',
    });
    expect(firstRes.pilot?.nationLedger?.[1]).toMatchObject({
      kind: 'aid_base',
      amount: -300,
      currency: 'wp',
      sectorId: 'start',
    });
    expect(firstRes.pilot?.worldNews?.slice(-1)[0]).toMatchObject({
      kind: 'economy',
      sectorId: 'start',
      params: { type: 'aid_base', cr: 60_000, wp: 300 },
    });

    // Second consecutive send is capped at 30% of remaining 140,000 CR = 42,000 CR
    const secondOver = transferNationToBase(
      firstRes.pilot!,
      'start',
      42_001,
      0,
      lifeCfgOn,
      nationCfg
    );
    expect(secondOver.ok).toBe(false);
    expect(secondOver.reason).toBe('over_cap');
    expect(secondOver.maxCr).toBe(42_000);
    expect(secondOver.maxWp).toBe(210);

    const offRes = transferNationToBase(
      pilot,
      'start',
      1_000,
      0,
      lifeCfgOff,
      nationCfg
    );
    expect(offRes.ok).toBe(false);
    expect(offRes.reason).toBe('switch_off');

    const hostileRes = transferNationToBase(
      pilot,
      'enemy_test',
      1_000,
      0,
      lifeCfgOn,
      nationCfg
    );
    expect(hostileRes.ok).toBe(false);
    expect(hostileRes.reason).toBe('not_allied');
  });

  it('2) sanitizeNationConfig defaults baseAid.maxPctOfFund to 30, preserves old configs, and clamps 150 to 100', () => {
    expect(DEFAULT_NATION_CONFIG.baseAid?.maxPctOfFund).toBe(30);

    const oldWithoutBaseAid = { ...DEFAULT_NATION_CONFIG } as Record<
      string,
      unknown
    >;
    delete oldWithoutBaseAid.baseAid;
    const migrated = sanitizeNationConfig(oldWithoutBaseAid);
    expect(migrated.baseAid?.maxPctOfFund).toBe(30);

    const clamped = sanitizeNationConfig({
      baseAid: { maxPctOfFund: 150 },
    });
    expect(clamped.baseAid?.maxPctOfFund).toBe(100);
  });
});
