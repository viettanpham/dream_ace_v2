import { describe, expect, it } from 'vitest';
import {
  BALANCE_CONFIG,
  DEFAULT_SKILL_MAX_LEVEL,
  sanitizeSkillMaxLevel,
} from '../../data/balance';
import {
  applyDefaultSkillMaxV30,
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

describe('TASK SKILL-DEFAULT-30 — Default skillMaxLevel 30 + one-time upgrade', () => {
  it('1) default config skillMaxLevel is 30 and skillMaxV30 starts true', () => {
    expect(BALANCE_CONFIG.skillMaxLevel).toBe(30);
    expect(DEFAULT_SKILL_MAX_LEVEL).toBe(30);
    expect(sanitizeSkillMaxLevel(undefined)).toBe(30);
    const def = createDefaultAdminConfig();
    expect(def.skillMaxLevel).toBe(30);
    expect(def.skillMaxV30).toBe(true);
    const fresh = createFreshCampaignState('Def30', 'striker', () => 0.5);
    expect(fresh.adminConfig.skillMaxLevel).toBe(30);
    expect(fresh.adminConfig.skillMaxV30).toBe(true);
  });

  it('2) saved 5 without skillMaxV30 becomes 30 once, and a later edit to 5 persists', () => {
    const fresh = createFreshCampaignState('Up30', 'striker', () => 0.5);
    fresh.pilot.gears.striker.skillLevels['str_hotload_shells'] = 5;
    const oldAdmin: Record<string, unknown> = {
      ...createDefaultAdminConfig(),
      skillMaxLevel: 5,
    };
    delete oldAdmin.skillMaxV30;

    const upgraded = migrateSaveData(
      { ...fresh, adminConfig: oldAdmin },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(upgraded.adminConfig.skillMaxLevel).toBe(30);
    expect(upgraded.adminConfig.skillMaxV30).toBe(true);
    expect(upgraded.pilot.gears.striker.skillLevels['str_hotload_shells']).toBe(5);

    const editedTo5 = applyDefaultSkillMaxV30({
      ...upgraded.adminConfig,
      skillMaxLevel: 5,
    });
    expect(editedTo5.skillMaxLevel).toBe(5);
    expect(editedTo5.skillMaxV30).toBe(true);

    const migratedAgain = migrateSaveData(
      { ...upgraded, adminConfig: editedTo5 },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migratedAgain.adminConfig.skillMaxLevel).toBe(5);
    expect(migratedAgain.adminConfig.skillMaxV30).toBe(true);
  });

  it('3) saved 12 without skillMaxV30 keeps 12 and sets skillMaxV30 true', () => {
    const fresh = createFreshCampaignState('Keep12', 'striker', () => 0.5);
    const customAdmin: Record<string, unknown> = {
      ...createDefaultAdminConfig(),
      skillMaxLevel: 12,
    };
    delete customAdmin.skillMaxV30;

    const migrated = migrateSaveData(
      { ...fresh, adminConfig: customAdmin },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migrated.adminConfig.skillMaxLevel).toBe(12);
    expect(migrated.adminConfig.skillMaxV30).toBe(true);
  });
});
