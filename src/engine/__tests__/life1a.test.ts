import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import {
  CURRENT_SAVE_VERSION,
  createDefaultAdminConfig,
  createFreshCampaignState,
  migrateSaveData,
} from '../migration';

describe('TASK LIFE-1a — Base life config defaults & sanitizer', () => {
  it('1) defaults: all 9 switches false, 8 security bands, 5 tiers, and wired into AdminConfig & old-save migration without save bump', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(Object.values(DEFAULT_BASE_LIFE_CONFIG.switches)).toHaveLength(9);
    expect(
      Object.values(DEFAULT_BASE_LIFE_CONFIG.switches).every((v) => v === false)
    ).toBe(true);
    expect(DEFAULT_BASE_LIFE_CONFIG.security.bands).toHaveLength(8);
    expect(DEFAULT_BASE_LIFE_CONFIG.tiers).toHaveLength(5);

    const defAdmin = createDefaultAdminConfig();
    expect(defAdmin.baseLife).toEqual(DEFAULT_BASE_LIFE_CONFIG);
    expect(sanitizeBaseLifeConfig(undefined)).toEqual(DEFAULT_BASE_LIFE_CONFIG);

    const fresh = createFreshCampaignState('LifePilot', 'striker');
    const legacyAdmin = { ...fresh.adminConfig };
    delete legacyAdmin.baseLife;
    const migrated = migrateSaveData(
      {
        version: CURRENT_SAVE_VERSION,
        pilot: fresh.pilot,
        adminConfig: legacyAdmin,
        inventoryFilterState: fresh.inventoryFilterState,
        quickSellConfig: fresh.quickSellConfig,
        battlesUntilRestock: fresh.battlesUntilRestock,
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.adminConfig.baseLife).toEqual(DEFAULT_BASE_LIFE_CONFIG);
  });

  it('2) split repair: 80/30/x scales base & nation down to sum 100 with commander 0, and non-100 <=100 adjusts commander', () => {
    const scaled = sanitizeBaseLifeConfig({
      economy: {
        splitBasePct: 80,
        splitNationPct: 30,
        splitCommanderPct: 15,
        subsidyCapPerMonth: 2000,
      },
    });
    expect(
      scaled.economy.splitBasePct +
        scaled.economy.splitNationPct +
        scaled.economy.splitCommanderPct
    ).toBe(100);
    expect(scaled.economy.splitBasePct).toBe(73);
    expect(scaled.economy.splitNationPct).toBe(27);
    expect(scaled.economy.splitCommanderPct).toBe(0);

    const adjusted = sanitizeBaseLifeConfig({
      economy: {
        splitBasePct: 60,
        splitNationPct: 25,
        splitCommanderPct: 5,
        subsidyCapPerMonth: 2000,
      },
    });
    expect(adjusted.economy.splitBasePct).toBe(60);
    expect(adjusted.economy.splitNationPct).toBe(25);
    expect(adjusted.economy.splitCommanderPct).toBe(15);
  });

  it('3) updateEveryDays 2 -> 1 (only 1 or 3 allowed), bands sorted/8, tiers 5, negative/out-of-range fields clamped', () => {
    const fixed2 = sanitizeBaseLifeConfig({
      updateEveryDays: 2,
      maxCatchUpDays: -5,
      newsSize: -10,
      clashes: {
        ...DEFAULT_BASE_LIFE_CONFIG.clashes,
        clashChanceAtMaxPct: 150,
      },
      security: {
        ...DEFAULT_BASE_LIFE_CONFIG.security,
        bands: [
          {
            ...DEFAULT_BASE_LIFE_CONFIG.security.bands[7],
            min: 95,
            allyShips: -120,
            enemyShipPct: 140,
            enemyGear: -150,
          },
          {
            ...DEFAULT_BASE_LIFE_CONFIG.security.bands[0],
            min: 5,
          },
        ],
      },
    });

    expect(fixed2.updateEveryDays).toBe(1);
    expect(fixed2.maxCatchUpDays).toBe(0);
    expect(fixed2.newsSize).toBe(0);
    expect(fixed2.clashes.clashChanceAtMaxPct).toBe(100);
    expect(fixed2.tiers).toHaveLength(5);
    expect(fixed2.security.bands).toHaveLength(8);
    expect(
      fixed2.security.bands.every(
        (b, idx, arr) => idx === 0 || arr[idx - 1].min <= b.min
      )
    ).toBe(true);
    const dangerBand = fixed2.security.bands.find(
      (b) => b.key === 'nguy_hiem_cao'
    )!;
    expect(dangerBand.allyShips).toBe(-100);
    expect(dangerBand.enemyShipPct).toBe(100);
    expect(dangerBand.enemyGear).toBe(-99);

    const fixed3 = sanitizeBaseLifeConfig({ updateEveryDays: 3 });
    expect(fixed3.updateEveryDays).toBe(3);
  });
});
