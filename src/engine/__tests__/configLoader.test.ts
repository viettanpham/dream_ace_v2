import { describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import {
  buildConfigFiles,
  CONFIG_CLOUD_ENABLED,
  CONFIG_FILE_VERSION,
  CONFIG_SECTION_IDS,
  CONFIG_SECTIONS,
  diffAdminConfig,
  loadAdminConfig,
  type ConfigSectionId,
} from '../configLoader';
import { createDefaultAdminConfig, sanitizeAdminConfig } from '../migration';

describe('CONFIG-1a configLoader', () => {
  it('1) every default AdminConfig key belongs to exactly one section and cloud flag is ON', () => {
    expect(CONFIG_CLOUD_ENABLED).toBe(true);

    const defaults = createDefaultAdminConfig();
    const counts = new Map<string, number>();
    for (const section of CONFIG_SECTION_IDS) {
      for (const key of CONFIG_SECTIONS[section]) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }

    for (const [key, count] of counts.entries()) {
      expect(count, `key ${key} should not be duplicated`).toBe(1);
    }
    for (const defKey of Object.keys(defaults)) {
      expect(counts.get(defKey), `default key ${defKey} must be in one section`).toBe(1);
    }
  });

  it('2) unchanged default config produces empty diffs per section', () => {
    const defaults = createDefaultAdminConfig();
    const diffs = diffAdminConfig(defaults);
    for (const section of CONFIG_SECTION_IDS) {
      expect(diffs[section]).toEqual({});
    }
    const built = buildConfigFiles(defaults);
    for (const section of CONFIG_SECTION_IDS) {
      expect(built[section]).toEqual({ version: CONFIG_FILE_VERSION, values: {} });
    }
  });

  it('3) build then load returns the same config (deep object diff + whole array diff)', () => {
    const cfg = createDefaultAdminConfig();
    cfg.godMode = true;
    cfg.rewardMultiplier = 2.5;
    cfg.shopPriceMultiplier = 1.4;
    cfg.showMonthReport = false;
    cfg.enrage = {
      ...cfg.enrage!,
      rage: {
        ...cfg.enrage!.rage,
        startRound: cfg.enrage!.rage.startRound + 4,
      },
    };
    cfg.fleets = {
      ...cfg.fleets!,
      autoCommandOn: !cfg.fleets!.autoCommandOn,
    };
    cfg.iconCatalogMods = [
      { id: 'TEST01', nameVi: 'Thử', color: '#38bdf8' },
    ];

    const built = buildConfigFiles(cfg);
    // Only changed nested keys emitted for objects
    expect(built.battle.values.enrage).toEqual({
      rage: { startRound: cfg.enrage!.rage.startRound },
    });
    expect(built.battle.values.godMode).toBe(true);
    expect(built.rewards.values.rewardMultiplier).toBe(2.5);
    expect(built.ui.values.iconCatalogMods).toEqual(cfg.iconCatalogMods);

    const rawFiles = Object.fromEntries(
      CONFIG_SECTION_IDS.map((sec) => [sec, JSON.stringify(built[sec])])
    ) as Record<ConfigSectionId, string>;

    const loaded = loadAdminConfig(rawFiles);
    expect(loaded.warnings).toEqual([]);
    expect(loaded.report.every((r) => r.ok)).toBe(true);
    // Loading also fills in optional fields, exactly like loading a save does
    expect(loaded.config).toEqual(sanitizeAdminConfig(cfg));
  });

  it('4) broken JSON falls back for that section only and names the parse step', () => {
    const defaults = createDefaultAdminConfig();
    const loaded = loadAdminConfig({
      battle: '{ broken json',
      rewards: JSON.stringify({
        version: CONFIG_FILE_VERSION,
        values: { rewardMultiplier: 3 },
      }),
      economy: JSON.stringify({
        version: 99,
        values: { shopPriceMultiplier: 2 },
      }),
    });

    const battleEntry = loaded.report.find((r) => r.section === 'battle')!;
    const rewardsEntry = loaded.report.find((r) => r.section === 'rewards')!;
    const economyEntry = loaded.report.find((r) => r.section === 'economy')!;
    const fleetsEntry = loaded.report.find((r) => r.section === 'fleets')!;

    expect(battleEntry.ok).toBe(false);
    expect(battleEntry.step).toBe('parse');
    expect(EN_TRANSLATIONS[battleEntry.messageKey]).toBeTruthy();
    expect(VI_TRANSLATIONS[battleEntry.fixKey]).toBeTruthy();

    expect(economyEntry.ok).toBe(false);
    expect(economyEntry.step).toBe('version');

    expect(fleetsEntry.ok).toBe(false);
    expect(fleetsEntry.step).toBe('found');

    expect(rewardsEntry.ok).toBe(true);
    expect(loaded.config.rewardMultiplier).toBe(3);
    expect(loaded.config.godMode).toBe(defaults.godMode);
    expect(loaded.config.shopPriceMultiplier).toBe(defaults.shopPriceMultiplier);
  });

  it('5) wrong type falls back the entire section and names the types step', () => {
    const defaults = createDefaultAdminConfig();
    const loaded = loadAdminConfig({
      battle: JSON.stringify({
        version: CONFIG_FILE_VERSION,
        values: {
          godMode: true,
          enrage: { rage: { startRound: 'not-a-number' } },
        },
      }),
      rewards: JSON.stringify({
        version: CONFIG_FILE_VERSION,
        values: { rewardMultiplier: 4 },
      }),
    });

    const battleEntry = loaded.report.find((r) => r.section === 'battle')!;
    expect(battleEntry.ok).toBe(false);
    expect(battleEntry.step).toBe('types');
    expect(loaded.config.godMode).toBe(defaults.godMode);
    expect(loaded.config.enrage).toEqual(defaults.enrage);
    expect(loaded.config.rewardMultiplier).toBe(4);
  });

  it('6) unknown key is skipped with a warning while valid keys load and sanitizers clamp values', () => {
    const loaded = loadAdminConfig({
      economy: JSON.stringify({
        version: CONFIG_FILE_VERSION,
        values: {
          shopPriceMultiplier: 1.75,
          shopMinStock: 999,
          totallyUnknownKey: 123,
        },
      }),
    });

    const econEntry = loaded.report.find((r) => r.section === 'economy')!;
    expect(econEntry.ok).toBe(true);
    expect(loaded.config.shopPriceMultiplier).toBe(1.75);
    // Existing sanitizer clamps shopMinStock to max 10
    expect(loaded.config.shopMinStock).toBe(10);
    expect(loaded.warnings).toHaveLength(1);
    expect(loaded.warnings[0]).toMatchObject({
      section: 'economy',
      key: 'totallyUnknownKey',
      messageKey: 'configLoader.warn.unknownKey',
    });
    expect(VI_TRANSLATIONS[loaded.warnings[0].messageKey]).toBeTruthy();
    expect(EN_TRANSLATIONS[loaded.warnings[0].fixKey]).toBeTruthy();
  });
});
