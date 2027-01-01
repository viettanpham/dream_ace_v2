import type { TranslationKey } from '../i18n/en';
import type { AdminConfig } from '../types/game';
import { createDefaultAdminConfig, sanitizeAdminConfig } from './migration';

export const CONFIG_CLOUD_ENABLED = true;
export const CONFIG_FILE_VERSION = 1;

export type ConfigSectionId =
  | 'battle'
  | 'rewards'
  | 'world'
  | 'economy'
  | 'fleets'
  | 'events'
  | 'ui';

export type AdminConfigKey = keyof AdminConfig;

export const CONFIG_SECTIONS: Record<ConfigSectionId, readonly AdminConfigKey[]> = {
  battle: [
    'godMode',
    'oneHitKills',
    'alwaysWin',
    'maxUnitsPerSide',
    'battleSizeOverride',
    'sectorSizeRanges',
    'softEnrageEnabled',
    'enrage',
    'forceBoss',
    'battleLevelOffsetOverride',
    'maxLevel',
    'enemyLevel',
    'formation',
    'shieldRegen',
    'spEconomy',
    'fluxTransfer',
    'shieldCrackedMult',
    'shieldCrackedTurns',
    'shieldDamageOverrides',
    'ignoreFrontline',
    'supplyLoadoutSlots',
    'supplyUsesPerTurn',
    'supplyBuffMultPct',
    'supplyScanCount',
    'supplyMaxPerTypePerBattle',
    'npcSupply',
    'turnPhase',
    'prestage',
    'stealth',
    'reinforcements',
    'stun',
    'skillMaxLevel',
    'passiveScaleAfter5',
    'restorePctCap',
    'passiveSlots',
    'activeSlots',
    'skillTiers',
    'skillMods',
    'buffCards',
    'npcBuffCards',
    'extenderLevelsPerSocket',
    'maxSkillModulesPerGear',
    'skillMaxV30',
    'supplyPassiveV2Applied',
  ],
  rewards: [
    'rewardMultiplier',
    'rewardSoftCapUnits',
    'battleRewards',
    'battlePenalty',
    'moduleDrop',
    'supplyRewards',
    'vouchers',
    'starterSet',
    'starterEvent',
    'starterSupport',
    'rookieBoost',
    'mysteryBoxes',
    'medals',
    'autoEquip',
    'intelBagMigrated',
  ],
  world: [
    'mapPack',
    'worldLevel',
    'worldTime',
    'threat',
    'pirates',
    'baseSiege',
    'baseTypes',
    'baseBuffs',
    'baseCapture',
    'baseLife',
    'nation',
    'nationBuffs',
    'capitalDefense',
    'capitalGuardian',
    'baseCombatSkills',
    'cruiseMissile',
    'baseReinforce',
    'civilForce',
    'worldFx',
    'storyteller',
    'switchesOnV1',
    'policiesV2Applied',
  ],
  economy: [
    'shopMinStock',
    'shopMaxStock',
    'shopRarityWeights',
    'shopPriceMultiplier',
    'wpRefresh',
    'valueCardShop',
    'cardShop',
    'crateShop',
    'cardTiers',
    'priceOverrides',
    'skillWpCostFactor',
    'skillCardPriceMult',
    'itemLevels',
    'supplyEconomy',
    'supplyStack',
    'supplyShopMinTypes',
    'supplyShopMaxTypes',
    'supplyShopMinQty',
    'supplyShopMaxQty',
    'supplyShopMaxRefreshes',
    'supplyShopRefreshBaseCost',
    'supplyWpPriceDivisor',
    'supplyWpMinTier',
    'supplyWpDupWeight',
    'supplyWpMaxCopies',
    'boxCapacity',
    'warehouseCapacity',
    'monthlyEconomy',
    'gearMarket',
  ],
  fleets: [
    'fleets',
    'forceCommit',
    'gearRecovery',
    'autoMissions',
    'travel',
    'admirals',
    'secretaries',
    'supplyConvoys',
  ],
  events: [
    'events',
    'eventCaps',
    'eventTimezone',
    'eventScales',
    'eventSystem',
    'events3V1',
    'eventsMonthV1',
    'merchantEventsV1',
    'galacticFederationEventV1',
    'wpWeekMonthsV1',
    'fleetEvents',
    'raids',
    'raidRewards',
  ],
  ui: [
    'iconCatalogMods',
    'statusDisplayDefaults',
    'cardPopupStaggerMs',
    'cardPopupFlightMs',
    'cardPopupMaxConcurrent',
    'cardPopupZoneWidthPct',
    'cardPopupZoneHeightPct',
    'cardPopupStartScalePct',
    'cardPopupEndScalePct',
    'cardPopupLanesEnabled',
    'cardPopupFlightDir',
    'cardPopupLaneMap',
    'cardPopupFontMinPx',
    'cardPopupFontNormalPx',
    'cardPopupFontMaxPx',
    'radarPopupStartScalePct',
    'radarPopupSmallScalePct',
    'radarPopupLargeScalePct',
    'radarPopupBigMaxUnits',
    'noticeDurationSec',
    'ui',
    'bannerDefaultsV1',
    'logExpandedRecentRounds',
    'cardFramesPerRowDesktop',
    'cardFramesPerRowPhone',
    'frameFx',
    'battleStatusStrip',
    'voice',
    'voiceV2Applied',
    'showMonthReport',
    'showRawI18nKeys',
  ],
} as const;

export const CONFIG_SECTION_IDS: readonly ConfigSectionId[] = [
  'battle',
  'rewards',
  'world',
  'economy',
  'fleets',
  'events',
  'ui',
];

export type ConfigSectionDiffs = Record<ConfigSectionId, Record<string, unknown>>;

export interface ConfigSectionFile {
  version: number;
  values: Record<string, unknown>;
}

export type ConfigFilesBySection = Record<ConfigSectionId, ConfigSectionFile>;

export type ConfigRawFilesInput = Partial<
  Record<ConfigSectionId, string | null | undefined>
>;

export type ConfigLoadStep = 'found' | 'parse' | 'version' | 'types';

export interface ConfigSectionCheckReport {
  section: ConfigSectionId;
  step: ConfigLoadStep;
  ok: boolean;
  messageKey: TranslationKey;
  fixKey: TranslationKey;
}

export interface ConfigLoadWarning {
  section: ConfigSectionId;
  key: string;
  messageKey: TranslationKey;
  fixKey: TranslationKey;
}

export interface LoadAdminConfigResult {
  config: AdminConfig;
  report: ConfigSectionCheckReport[];
  warnings: ConfigLoadWarning[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneJsonValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonValue(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = cloneJsonValue(v);
      }
    }
    return out as T;
  }
  return value;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

function diffValue(
  current: unknown,
  baseline: unknown
): { changed: boolean; diff?: unknown } {
  if (deepEqual(current, baseline)) {
    return { changed: false };
  }
  if (isPlainObject(current) && isPlainObject(baseline)) {
    const out: Record<string, unknown> = {};
    let hasDiff = false;
    for (const [k, v] of Object.entries(current)) {
      if (v === undefined) continue;
      const res = diffValue(v, baseline[k]);
      if (res.changed) {
        out[k] = res.diff;
        hasDiff = true;
      }
    }
    return hasDiff ? { changed: true, diff: out } : { changed: false };
  }
  return { changed: true, diff: cloneJsonValue(current) };
}

function deepMergeObjects(
  base: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = cloneJsonValue(base);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    const baseVal = out[k];
    if (isPlainObject(baseVal) && isPlainObject(v)) {
      out[k] = deepMergeObjects(baseVal, v);
    } else {
      out[k] = cloneJsonValue(v);
    }
  }
  return out;
}

const NULLABLE_PATH_TYPES: Record<string, 'string' | 'number' | 'object'> = {
  battleSizeOverride: 'string',
  battleLevelOffsetOverride: 'number',
  mapPack: 'object',
  'fleets.support.helpMaxGear': 'number',
};

const NUMERIC_RECORD_KEYS = new Set<string>([
  'priceOverrides',
  'shieldDamageOverrides',
]);

function isValidValueForPath(
  value: unknown,
  baseline: unknown,
  path: string
): boolean {
  const nullableExpected = NULLABLE_PATH_TYPES[path];
  if (nullableExpected) {
    if (value === null) return true;
    if (nullableExpected === 'string') return typeof value === 'string';
    if (nullableExpected === 'number') {
      return typeof value === 'number' && Number.isFinite(value);
    }
    return isPlainObject(value);
  }

  if (path === 'statusDisplayDefaults') {
    return value === undefined || isPlainObject(value);
  }

  if (baseline === null || baseline === undefined) {
    return value !== undefined;
  }

  if (typeof baseline === 'boolean') {
    return typeof value === 'boolean';
  }
  if (typeof baseline === 'number') {
    return typeof value === 'number' && Number.isFinite(value);
  }
  if (typeof baseline === 'string') {
    return typeof value === 'string';
  }
  if (Array.isArray(baseline)) {
    return Array.isArray(value);
  }
  if (isPlainObject(baseline)) {
    if (!isPlainObject(value)) return false;
    if (NUMERIC_RECORD_KEYS.has(path)) {
      for (const v of Object.values(value)) {
        if (typeof v !== 'number' || !Number.isFinite(v)) return false;
      }
      return true;
    }
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      if (Object.prototype.hasOwnProperty.call(baseline, k)) {
        if (!isValidValueForPath(v, baseline[k], `${path}.${k}`)) {
          return false;
        }
      }
    }
    return true;
  }
  return false;
}

/**
 * Code defaults in the shape a loaded game holds them. The sanitizers fill in optional
 * fields (events, buildings, policies), so comparing a loaded config with the raw
 * defaults reports whole tables as changed even when nobody touched them.
 */
export function createSanitizedDefaultConfig(): AdminConfig {
  return sanitizeAdminConfig(createDefaultAdminConfig());
}

/**
 * Returns, per section, only values that differ from the code defaults.
 * Plain objects are compared deeply; arrays are compared and emitted as a whole.
 */
export function diffAdminConfig(cfg: Partial<AdminConfig>): ConfigSectionDiffs {
  const defaults = createSanitizedDefaultConfig();
  const sanitized = sanitizeAdminConfig(cfg);
  const result = {} as ConfigSectionDiffs;

  for (const section of CONFIG_SECTION_IDS) {
    const sectionDiff: Record<string, unknown> = {};
    for (const key of CONFIG_SECTIONS[section]) {
      if (cfg[key] === undefined) continue;
      const res = diffValue(sanitized[key], defaults[key]);
      if (res.changed) {
        sectionDiff[key] = res.diff;
      }
    }
    result[section] = sectionDiff;
  }

  return result;
}

/**
 * Builds versioned per-section config payloads containing only values changed from defaults.
 */
export function buildConfigFiles(
  cfg: Partial<AdminConfig>
): ConfigFilesBySection {
  const diffs = diffAdminConfig(cfg);
  const files = {} as ConfigFilesBySection;

  for (const section of CONFIG_SECTION_IDS) {
    files[section] = {
      version: CONFIG_FILE_VERSION,
      values: diffs[section],
    };
  }

  return files;
}

/**
 * Loads per-section raw JSON config texts onto source defaults.
 * Per section, runs steps: `found` -> `parse` -> `version` -> `types`.
 * Any failed step falls back that entire section to defaults without blocking other sections.
 * Unknown keys within a section are skipped with a warning.
 * Existing `AdminConfig` sanitizers run on the merged result.
 */
export function loadAdminConfig(
  files: ConfigRawFilesInput = {}
): LoadAdminConfigResult {
  const defaults = createSanitizedDefaultConfig();
  const mergedConfig: AdminConfig = { ...defaults };
  const report: ConfigSectionCheckReport[] = [];
  const warnings: ConfigLoadWarning[] = [];

  for (const section of CONFIG_SECTION_IDS) {
    const rawText = files[section];
    if (typeof rawText !== 'string' || rawText.trim().length === 0) {
      report.push({
        section,
        step: 'found',
        ok: false,
        messageKey: 'configLoader.err.notFound',
        fixKey: 'configLoader.fix.notFound',
      });
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      report.push({
        section,
        step: 'parse',
        ok: false,
        messageKey: 'configLoader.err.parse',
        fixKey: 'configLoader.fix.parse',
      });
      continue;
    }

    if (!isPlainObject(parsed)) {
      report.push({
        section,
        step: 'parse',
        ok: false,
        messageKey: 'configLoader.err.parse',
        fixKey: 'configLoader.fix.parse',
      });
      continue;
    }

    if (
      typeof parsed.version !== 'number' ||
      parsed.version !== CONFIG_FILE_VERSION
    ) {
      report.push({
        section,
        step: 'version',
        ok: false,
        messageKey: 'configLoader.err.version',
        fixKey: 'configLoader.fix.version',
      });
      continue;
    }

    if (!isPlainObject(parsed.values)) {
      report.push({
        section,
        step: 'types',
        ok: false,
        messageKey: 'configLoader.err.types',
        fixKey: 'configLoader.fix.types',
      });
      continue;
    }

    const allowedKeys = new Set<string>(CONFIG_SECTIONS[section]);
    const sectionWarnings: ConfigLoadWarning[] = [];
    const stagedValues: Record<string, unknown> = {};
    let typesOk = true;

    for (const [key, rawVal] of Object.entries(parsed.values)) {
      if (!allowedKeys.has(key)) {
        sectionWarnings.push({
          section,
          key,
          messageKey: 'configLoader.warn.unknownKey',
          fixKey: 'configLoader.fix.unknownKey',
        });
        continue;
      }

      const typedKey = key as AdminConfigKey;
      const baseVal = defaults[typedKey];
      if (!isValidValueForPath(rawVal, baseVal, key)) {
        typesOk = false;
        break;
      }

      if (isPlainObject(baseVal) && isPlainObject(rawVal)) {
        stagedValues[key] = deepMergeObjects(baseVal, rawVal);
      } else {
        stagedValues[key] = cloneJsonValue(rawVal);
      }
    }

    if (!typesOk) {
      report.push({
        section,
        step: 'types',
        ok: false,
        messageKey: 'configLoader.err.types',
        fixKey: 'configLoader.fix.types',
      });
      continue;
    }

    warnings.push(...sectionWarnings);
    for (const [key, val] of Object.entries(stagedValues)) {
      (mergedConfig as unknown as Record<string, unknown>)[key] = val;
    }

    report.push({
      section,
      step: 'types',
      ok: true,
      messageKey: 'configLoader.ok',
      fixKey: 'configLoader.fix.none',
    });
  }

  const config = sanitizeAdminConfig(mergedConfig, {
    applyLegacyMigrations: false,
  });

  return {
    config,
    report,
    warnings,
  };
}
