import { describe, expect, it } from 'vitest';
import {
  BALANCE_CONFIG,
  computeLidarDetectCount,
  getClampedFluxSkillLevel,
  getFluxTransferRule,
  getSkillUpgradeBaseCostForTargetLevel,
  MAX_SKILL_MAX_LEVEL,
  sanitizeSkillMaxLevel,
} from '../../data/balance';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

describe('TASK SKILL-CAP-1 — Remove hard cap of 20 on skillMaxLevel', () => {
  it('1) sanitizeSkillMaxLevel(100) = 100, (0) = 1, (2000000000) = 999999999, default stays 30', () => {
    expect(BALANCE_CONFIG.skillMaxLevel).toBe(30);
    expect(MAX_SKILL_MAX_LEVEL).toBe(999999999);
    expect(sanitizeSkillMaxLevel(100)).toBe(100);
    expect(sanitizeSkillMaxLevel(0)).toBe(1);
    expect(sanitizeSkillMaxLevel(2000000000)).toBe(999999999);
    expect(sanitizeSkillMaxLevel(50.6)).toBe(51);
    expect(sanitizeSkillMaxLevel(undefined)).toBe(30);
  });

  it('2) stored learned skill Lv 60 survives migration with cap 100 and is NOT lowered when cap drops', () => {
    const fresh = createFreshCampaignState('CapTester', 'striker', () => 0.5);
    fresh.pilot.gears.striker.skillLevels['str_hotload_shells'] = 60;

    const migratedCap100 = migrateSaveData(
      {
        ...fresh,
        adminConfig: { ...createDefaultAdminConfig(), skillMaxLevel: 100 },
      },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migratedCap100.adminConfig.skillMaxLevel).toBe(100);
    expect(migratedCap100.pilot.gears.striker.skillLevels['str_hotload_shells']).toBe(60);

    const migratedCap5 = migrateSaveData(
      {
        ...migratedCap100,
        adminConfig: { ...migratedCap100.adminConfig, skillMaxLevel: 5 },
      },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migratedCap5.adminConfig.skillMaxLevel).toBe(5);
    expect(migratedCap5.pilot.gears.striker.skillLevels['str_hotload_shells']).toBe(60);
  });

  it('3) computeLidarDetectCount and getClampedFluxSkillLevel with cap 100 (and huge cap) return finite numbers in O(1)', () => {
    const lidar100 = computeLidarDetectCount(60, undefined, 100);
    const lidarHuge = computeLidarDetectCount(500000000, undefined, MAX_SKILL_MAX_LEVEL);
    expect(Number.isFinite(lidar100)).toBe(true);
    expect(lidar100).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(lidarHuge)).toBe(true);

    const fluxLv100 = getClampedFluxSkillLevel(60, 100);
    const fluxLvClamped = getClampedFluxSkillLevel(150, 100);
    const fluxLvHuge = getClampedFluxSkillLevel(999999999, MAX_SKILL_MAX_LEVEL);
    expect(fluxLv100).toBe(60);
    expect(fluxLvClamped).toBe(100);
    expect(fluxLvHuge).toBe(MAX_SKILL_MAX_LEVEL);

    const fluxRule = getFluxTransferRule(60, undefined, 100);
    expect(Number.isFinite(fluxRule.targets)).toBe(true);
    expect(Number.isFinite(fluxRule.pct)).toBe(true);
    expect(Number.isFinite(fluxRule.fee)).toBe(true);

    const hugeCost = getSkillUpgradeBaseCostForTargetLevel(MAX_SKILL_MAX_LEVEL);
    expect(Number.isFinite(hugeCost)).toBe(true);
  });
});
