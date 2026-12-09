import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { PilotAccount } from '../../types/game';
import { applyMonthlyBaseEconomy } from '../baseEconomy';
import { initBaseLife } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  DEFAULT_NATION_INIT_CONFIG,
  sanitizeNationConfig,
  sanitizeNationInitConfig,
} from '../nationConfig';

describe('TASK NATION-INIT-1 — Starting funds, monthly central budget & admin grant', () => {
  it('1) fresh state has nationFund 10.000.000 + nationWp 100.000 and an old-save fixture is unchanged', () => {
    const fresh = createFreshCampaignState('InitPilot', 'striker', () => 0.5);
    expect(fresh.pilot.nationFund).toBe(10_000_000);
    expect(fresh.pilot.nationWp).toBe(100_000);
    expect(fresh.pilot.nationInitApplied).toBe(true);
    expect(fresh.pilot.enemyFaction?.fundCr).toBe(10_000_000);
    expect(fresh.pilot.enemyFaction?.fundWp).toBe(100_000);

    // Old save fixture (no nationInitApplied, custom balances) must stay unchanged on load
    const oldSave = {
      ...fresh,
      saveVersion: CURRENT_SAVE_VERSION,
      pilot: {
        ...fresh.pilot,
        nationFund: 12_345,
        nationWp: 678,
        nationInitApplied: undefined,
        enemyFaction: undefined,
      },
    };
    const migrated = migrateSaveData(oldSave, CURRENT_SAVE_VERSION);
    expect(migrated.pilot.nationFund).toBe(12_345);
    expect(migrated.pilot.nationWp).toBe(678);
    expect(migrated.pilot.nationInitApplied).toBeUndefined();
    expect(migrated.pilot.enemyFaction?.fundCr).toBeUndefined();
    expect(migrated.pilot.enemyFaction?.fundWp).toBeUndefined();

    // When init.enabled is false, fresh state keeps legacy defaults
    const disabledNation = cloneNationConfig(DEFAULT_NATION_CONFIG);
    disabledNation.init = { ...DEFAULT_NATION_INIT_CONFIG, enabled: false };
    const freshOff = createFreshCampaignState(
      'OffPilot',
      'striker',
      () => 0.5,
      undefined,
      undefined,
      undefined,
      undefined,
      disabledNation
    );
    expect(freshOff.pilot.nationFund ?? 0).toBe(0);
    expect(freshOff.pilot.nationWp ?? 0).toBe(0);
    expect(freshOff.pilot.nationInitApplied).toBeUndefined();
  });

  it('2) new base life fund = tier seed only with nationInitApplied', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const fresh = createFreshCampaignState('SeedPilot', 'striker', () => 0.5);
    const nodes = getMapNodes();

    const withSeed = initBaseLife(
      fresh.pilot,
      lifeCfg,
      undefined,
      'seed-test',
      0,
      DEFAULT_NATION_CONFIG
    );
    for (const node of nodes) {
      const life = withSeed.baseStates[node.id]?.life;
      expect(life).toBeDefined();
      const expected =
        DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[(life?.tier ?? 1) - 1];
      expect(life?.fund).toBe(expected);
    }

    // Old save without nationInitApplied -> fund stays 0 for every initialized base
    const legacyPilot: PilotAccount = {
      ...fresh.pilot,
      nationInitApplied: undefined,
    };
    const withoutSeed = initBaseLife(
      legacyPilot,
      lifeCfg,
      undefined,
      'seed-test',
      0,
      DEFAULT_NATION_CONFIG
    );
    for (const node of nodes) {
      expect(withoutSeed.baseStates[node.id]?.life?.fund).toBe(0);
    }
  });

  it('3) month step adds 500.000 CR + 2.000 WP with ledger central_budget and does nothing when switch is off', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.economy = true;

    const capitalNode = {
      ...getMapNodes()[0],
      id: 'allied_capital',
      baseType: 'capital' as const,
      initialFaction: 'allied' as const,
      monthlyCredits: 0,
      monthlyWarPoints: 0,
    };
    const baseStates: PilotAccount['baseStates'] = {
      allied_capital: {
        faction: 'allied',
        status: 'damaged', // isolates central budget from base monthly income
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: {
          tier: 5,
          pop: 1000,
          supply: 80,
          score: 20,
          traits: [],
          fund: 0,
          fundWp: 0,
          garrison: { ready: 0, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay: 0,
        },
      },
    };

    const nationOn = cloneNationConfig(DEFAULT_NATION_CONFIG);
    const resOn = applyMonthlyBaseEconomy(
      baseStates,
      baseStates,
      1000,
      30,
      lifeCfg,
      [capitalNode],
      nationOn
    );
    expect(resOn.nationFund).toBe(501_000);
    expect(resOn.nationWpEarned).toBe(2_000);
    expect(
      resOn.ledgerEntries?.some(
        (e) =>
          e.kind === 'central_budget' &&
          e.amount === 500_000 &&
          e.currency === undefined
      )
    ).toBe(true);
    expect(
      resOn.ledgerEntries?.some(
        (e) =>
          e.kind === 'central_budget' &&
          e.amount === 2_000 &&
          e.currency === 'wp'
      )
    ).toBe(true);

    const nationOff = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationOff.init = {
      ...DEFAULT_NATION_INIT_CONFIG,
      centralBudget: { ...DEFAULT_NATION_INIT_CONFIG.centralBudget, enabled: false },
    };
    const resOff = applyMonthlyBaseEconomy(
      baseStates,
      baseStates,
      1000,
      30,
      lifeCfg,
      [capitalNode],
      nationOff
    );
    expect(resOff.nationFund).toBe(1000);
    expect(resOff.nationWpEarned).toBe(0);
    expect(
      resOff.ledgerEntries?.some((e) => e.kind === 'central_budget')
    ).toBe(false);
  });

  it('4) adminGrantFactionFunds VSS adds + ledger admin_grant (and handles enemy faction)', () => {
    const fresh = createFreshCampaignState('GrantPilot', 'striker', () => 0.5);
    useGameStore.setState({
      pilot: {
        ...fresh.pilot,
        nationFund: 50_000,
        nationWp: 100,
        nationLedger: [],
        enemyFaction: undefined,
      },
    });

    const vssRes = useGameStore
      .getState()
      .adminGrantFactionFunds('vss', 1_000_000, 5_000);
    expect(vssRes).toEqual({ ok: true });
    const afterVss = useGameStore.getState().pilot;
    expect(afterVss.nationFund).toBe(1_050_000);
    expect(afterVss.nationWp).toBe(5_100);
    expect(
      afterVss.nationLedger?.some(
        (e) =>
          e.kind === 'admin_grant' &&
          e.amount === 1_000_000 &&
          e.currency === undefined
      )
    ).toBe(true);
    expect(
      afterVss.nationLedger?.some(
        (e) =>
          e.kind === 'admin_grant' && e.amount === 5_000 && e.currency === 'wp'
      )
    ).toBe(true);

    // Missing enemy state returns no_enemy_state
    const missingEnemy = useGameStore
      .getState()
      .adminGrantFactionFunds('enemy', 500, 10);
    expect(missingEnemy).toEqual({ ok: false, reason: 'no_enemy_state' });
  });

  it('5) sanitizer repairs bad values and keeps valid uncapped amounts', () => {
    const repaired = sanitizeNationInitConfig({
      enabled: 'yes' as unknown as boolean,
      nationCr: -500,
      nationWp: Number.NaN,
      baseSeedCrByTier: [-10, Number.POSITIVE_INFINITY, 123.7] as unknown as [
        number,
        number,
        number,
        number,
        number,
      ],
      centralBudget: {
        enabled: null as unknown as boolean,
        cr: -1,
        wp: 999_999_999,
      },
    });
    expect(repaired.enabled).toBe(true);
    expect(repaired.nationCr).toBe(0);
    expect(repaired.nationWp).toBe(DEFAULT_NATION_INIT_CONFIG.nationWp);
    expect(repaired.baseSeedCrByTier).toEqual([
      0,
      DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[1],
      124,
      DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[3],
      DEFAULT_NATION_INIT_CONFIG.baseSeedCrByTier[4],
    ]);
    expect(repaired.centralBudget).toEqual({
      enabled: true,
      cr: 0,
      wp: 999_999_999,
    });

    const fullSanitized = sanitizeNationConfig({ init: undefined });
    expect(fullSanitized.init).toEqual(DEFAULT_NATION_INIT_CONFIG);
  });
});
