import {
  DEFAULT_BASE_BUILDINGS,
  getPrebuiltBuildingsForTier,
} from '../data/baseBuildings';
import type { TranslationKey } from '../i18n/en';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseRuntimeState,
  BaseType,
  Language,
  PilotAccount,
} from '../types/game';
import { getBaseBuffView, type BaseBuffViewRow } from './baseBuffs';
import { getSecurityBand } from './baseLife';
import { getEffectiveBaseTier } from './baseBuildingsEngine';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege } from './baseSiege';
import { canSeeIntel } from './enemyFaction';

export interface HostileBaseIntelLines {
  siegeLine: string | null;
  buildingsLine: string | null;
  garrisonLine: string | null;
  securityLine: string | null;
  baseBuffRows: BaseBuffViewRow[];
  baseBuffShowReason: boolean;
}

export function buildHostileBaseIntelLines(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  intelLevel: number,
  adminCfg:
    | Pick<AdminConfig, 'nation' | 'baseSiege' | 'baseLife' | 'baseBuffs'>
    | null
    | undefined,
  lang: Language,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  rawBaseBuffRows?: BaseBuffViewRow[]
): HostileBaseIntelLines {
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg: BaseLifeConfig = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const life = baseState?.life;
  const tier = life
    ? getEffectiveBaseTier(life, lifeCfg, baseType)
    : Math.max(
        1,
        Math.min(
          lifeCfg.tiers.length,
          Math.round(lifeCfg.startTierByType[baseType] ?? 1)
        )
      );
  const tierRow = lifeCfg.tiers[tier - 1] ?? lifeCfg.tiers[0];

  const siegeLine = canSeeIntel('baseSiege', intelLevel, adminCfg)
    ? (() => {
        const siege = getBaseSiege(
          baseState,
          baseType,
          adminCfg?.baseSiege,
          lifeCfg
        );
        return t('command.intel.baseSiegeLine', {
          hp: siege.hp.toLocaleString(locale),
          maxHp: siege.maxHp.toLocaleString(locale),
          shield: siege.shield.toLocaleString(locale),
          maxShield: siege.maxShield.toLocaleString(locale),
        });
      })()
    : null;

  const buildingsLine = canSeeIntel('baseBuildings', intelLevel, adminCfg)
    ? (() => {
        const catalog =
          lifeCfg.buildings.catalog.length > 0
            ? lifeCfg.buildings.catalog
            : DEFAULT_BASE_BUILDINGS;
        const buildingIds: string[] =
          life && Array.isArray(life.buildings)
            ? life.buildings
                .filter(
                  (b) =>
                    b.level >= 1 &&
                    (b.doneDay === null || b.doneDay === undefined)
                )
                .map((b) => b.id)
            : getPrebuiltBuildingsForTier(tier, lifeCfg);
        const names = buildingIds.map((id) => {
          const def = catalog.find((c) => c.id === id);
          if (!def) return id;
          return lang === 'en'
            ? def.nameEn || def.nameVi || id
            : def.nameVi || def.nameEn || id;
        });
        const shown = names.slice(0, 4).join(', ');
        const listText =
          names.length > 4
            ? `${shown}…`
            : names.length > 0
              ? shown
              : t('command.intel.baseBuildingsNone');
        return t('command.intel.baseBuildingsLine', { list: listText });
      })()
    : null;

  const garrisonLine = canSeeIntel('baseGarrison', intelLevel, adminCfg)
    ? (() => {
        const ships = Math.max(
          0,
          Math.round(life?.garrison?.ready ?? tierRow?.garrisonStart ?? 0)
        );
        return ships === 1
          ? t('command.intel.baseGarrisonLineOne')
          : t('command.intel.baseGarrisonLine', {
              count: ships.toLocaleString(locale),
            });
      })()
    : null;

  const securityLine = canSeeIntel('baseSecurity', intelLevel, adminCfg)
    ? (() => {
        const score =
          life && typeof life.score === 'number' && Number.isFinite(life.score)
            ? Math.max(0, Math.min(100, Math.round(life.score)))
            : baseType === 'capital'
              ? 100
              : 75;
        const { band, index } = getSecurityBand(score, lifeCfg);
        const emoji =
          index <= 1 ? '🟢' : index <= 3 ? '🟡' : index <= 5 ? '🟠' : '🔴';
        const label =
          lang === 'en'
            ? band.labelEn || band.labelVi
            : band.labelVi || band.labelEn;
        return t('command.intel.baseSecurityLine', { emoji, label, score });
      })()
    : null;

  const canSeeBaseBuffRank =
    intelLevel >= 1 && canSeeIntel('baseBuffRank', intelLevel, adminCfg);
  const baseBuffShowReason =
    canSeeBaseBuffRank &&
    intelLevel >= 1 &&
    canSeeIntel('baseBuffReason', intelLevel, adminCfg);
  const baseBuffRows = canSeeBaseBuffRank
    ? rawBaseBuffRows ??
      (baseState
        ? getBaseBuffView(
            { baseStates: { __sector: baseState } } as unknown as PilotAccount,
            '__sector',
            lang,
            adminCfg?.baseBuffs
          )
        : [])
    : [];

  return {
    siegeLine,
    buildingsLine,
    garrisonLine,
    securityLine,
    baseBuffRows,
    baseBuffShowReason,
  };
}
