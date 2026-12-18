import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SP_ECONOMY_CONFIG,
  sanitizeSpEconomyConfig,
} from '../../data/balance';
import { getSkillById } from '../../data/skills';
import {
  DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS,
  OLD_CAPITAL_GUARDIAN_MODE_TEXTS,
  sanitizeCapitalGuardianConfig,
} from '../capitalGuardian';
import { migrateSaveData } from '../migration';
import { getEffectiveSpCost } from '../skills';
import type { SkillDefinition } from '../../types/game';
import { getGuardianOverlordModeText } from '../../utils/guardianDisplay';

describe('TASK BATCH-13 — spCostMult & Thủ hộ OVERLOAD flavour texts', () => {
  it('1) getEffectiveSpCost scales by spCostMult (default 3 = 142, spCostMult 1 = 47 at Lv10)', () => {
    const baseSkill = getSkillById('str_solar_capacitor')!;
    const skill40: SkillDefinition = { ...baseSkill, spCost: 40 };

    expect(DEFAULT_SP_ECONOMY_CONFIG.spCostMult).toBe(3);
    expect(getEffectiveSpCost(skill40, { level: 10 })).toBe(142);
    expect(
      getEffectiveSpCost(
        skill40,
        { level: 10 },
        {
          spEconomy: {
            ...DEFAULT_SP_ECONOMY_CONFIG,
            spCostMult: 1,
          },
        }
      )
    ).toBe(47);
  });

  it('2) active toggle and spCost 0 stay 0 under any spCostMult', () => {
    const baseSkill = getSkillById('str_solar_capacitor')!;
    const skill0: SkillDefinition = { ...baseSkill, spCost: 0 };
    const toggleSkill = getSkillById('sge_anchor_protocol')!;

    expect(getEffectiveSpCost(skill0, { level: 10 })).toBe(0);
    expect(
      getEffectiveSpCost(toggleSkill, {
        level: 10,
        statuses: [{ type: 'siege_mode', turnsRemaining: 99, isDebuff: false }],
      })
    ).toBe(0);
  });

  it('3) old save without spCostMult loads with default 3', () => {
    const sanitized = sanitizeSpEconomyConfig({
      regenPerSpirit: 0.3,
      classFactor: { striker: 1, interceptor: 1, siege: 1, support: 1.3 },
      costLevelPct: 0.02,
    });
    expect(sanitized.spCostMult).toBe(3);

    const migrated = migrateSaveData(
      {
        adminConfig: {
          spEconomy: {
            regenPerSpirit: 0.3,
            classFactor: { striker: 1, interceptor: 1, siege: 1, support: 1.3 },
            costLevelPct: 0.02,
          },
        },
      },
      16
    );
    expect(migrated.adminConfig?.spEconomy?.spCostMult).toBe(3);
  });

  it('4) new Thủ hộ mode texts include new wording, upgrade OLD defaults, and preserve admin edits', () => {
    expect(DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.silver.vi).toContain(
      'Chế độ SILVER: tàu Thủ hộ được bọc một lớp năng lượng sáng và sắc như bạc'
    );
    expect(DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden.vi).toContain(
      'Chế độ GOLDEN: tàu Thủ hộ đã bị thiệt hại rất nặng nề'
    );
    expect(DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.god.vi).toContain(
      'GOD MODE — chế độ tử thủ cuối cùng'
    );
    expect(DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.god.en).toContain(
      'GOD MODE — the final last stand'
    );

    const upgraded = sanitizeCapitalGuardianConfig({
      modeTexts: {
        silver: {
          vi: OLD_CAPITAL_GUARDIAN_MODE_TEXTS.silver.vi,
          en: OLD_CAPITAL_GUARDIAN_MODE_TEXTS.silver.en,
        },
        golden: {
          vi: 'Custom golden text edited by admin',
          en: OLD_CAPITAL_GUARDIAN_MODE_TEXTS.golden.en,
        },
        god: {
          vi: OLD_CAPITAL_GUARDIAN_MODE_TEXTS.god.vi,
          en: 'Custom god EN text edited by admin',
        },
      },
    });

    expect(upgraded.modeTexts.silver.vi).toBe(
      DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.silver.vi
    );
    expect(upgraded.modeTexts.silver.en).toBe(
      DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.silver.en
    );
    expect(upgraded.modeTexts.golden.vi).toBe(
      'Custom golden text edited by admin'
    );
    expect(upgraded.modeTexts.golden.en).toBe(
      DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden.en
    );
    expect(upgraded.modeTexts.god.vi).toBe(
      DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.god.vi
    );
    expect(upgraded.modeTexts.god.en).toBe(
      'Custom god EN text edited by admin'
    );

    expect(
      getGuardianOverlordModeText('god', 'vi', upgraded, 'Đế chế Zark')
    ).toContain('Thủ hộ Đế chế Zark');
    expect(getGuardianOverlordModeText('golden', 'en', upgraded)).toContain(
      'Guardian of the nation!'
    );
  });
});
