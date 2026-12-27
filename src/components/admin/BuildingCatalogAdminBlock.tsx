import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  BUILDING_MAX_AMOUNT,
  CORE_BUILDING_IDS,
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_BUILDING_COST_GROWTH_PCT,
  DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
  DEFAULT_BUILDING_MAX_LEVEL,
  DEFAULT_BUILDING_NM_PER_BAC,
  DEFAULT_BUILDING_WP_PER_BAC,
  cloneBuildingDef,
  getBuildingBac,
  getBuildingEffectFormulaValue,
  getBuildingRawCostAtLevel,
  sanitizeBaseBuildingCatalog,
} from '../../data/baseBuildings';
import { EFFECT_KEYS, getEffectKeyMeta } from '../../engine/baseEffects';
import {
  ALL_JOB_GROUPS,
  DEFAULT_BASE_LIFE_BUILDING_RULES,
  sanitizeBaseLifeConfig,
  sanitizeBuildingsRulesConfig,
} from '../../engine/baseLifeConfig';
import { ALL_BASE_TYPES } from '../../engine/baseTypes';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingsRulesConfig,
  BaseType,
  BuildingCategory,
  BuildingEffectFormula,
  BuildingJobGroup,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

const CATEGORIES: readonly BuildingCategory[] = [
  'core',
  'economy',
  'welfare',
  'military',
  'logistics',
  'capital',
  'sub',
];

const ROMAN_BAC = ['I', 'II', 'III', 'IV', 'V'] as const;

const BUILT_IN_MAP = new Map<string, BaseLifeBuildingDef>(
  DEFAULT_BASE_BUILDINGS.map((b) => [b.id, b])
);

export interface BuildingAdminProps {
  onFlash?: (msg: string) => void;
}

function fmt(n: number, lang: 'vi' | 'en', maxDec = 2): string {
  const safe = Number.isFinite(n) ? Number(n.toFixed(maxDec)) : 0;
  if (Number.isInteger(safe)) {
    return safe.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  }
  const s = String(safe);
  return lang === 'vi' ? s.replace('.', ',') : s;
}

function formatSigned(n: number, lang: 'vi' | 'en'): string {
  if (n > 0) return `+${fmt(n, lang)}`;
  if (n < 0) return `-${fmt(Math.abs(n), lang)}`;
  return '0';
}

function effectLabelWithUnit(key: string, lang: 'vi' | 'en'): {
  label: string;
  unit: string;
} {
  const meta = getEffectKeyMeta(key);
  if (!meta) return { label: key, unit: '' };
  return {
    label: lang === 'en' ? meta.labelEn : meta.labelVi,
    unit: meta.unit,
  };
}

function makeCustomBuilding(existing: readonly BaseLifeBuildingDef[]): BaseLifeBuildingDef {
  const ids = new Set(existing.map((b) => b.id));
  let idx = existing.length + 1;
  while (ids.has(`custom_building_${idx}`)) idx += 1;
  const id = `custom_building_${idx}`;
  return {
    id,
    nameVi: `Công trình mới ${idx}`,
    nameEn: `New Building ${idx}`,
    category: 'economy',
    jobGroup: 'industry',
    namesByBac: ['', '', '', '', ''],
    maxLevel: DEFAULT_BUILDING_MAX_LEVEL,
    minTier: 1,
    capitalOnly: false,
    costL1: 1000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [],
    effectsByLevel: [],
    effects: [{ key: 'incomePct', atL1: 5, perLevel: 1, perBac: 2 }],
  };
}

function computeLv7Summary(def: BaseLifeBuildingDef) {
  const lv = 7;
  const bac = getBuildingBac(lv); // 3 -> bậc III
  const cr = getBuildingRawCostAtLevel(def, lv);
  const nm = Math.max(0, Math.round((def.nmPerBac ?? DEFAULT_BUILDING_NM_PER_BAC) * (bac - 1)));
  const wp = Math.max(0, Math.round((def.wpPerBac ?? DEFAULT_BUILDING_WP_PER_BAC) * (bac - 1)));
  return { lv, bac, cr, nm, wp };
}

function getEffectiveFormulas(def: BaseLifeBuildingDef): BuildingEffectFormula[] {
  if (Array.isArray(def.effects) && def.effects.length > 0) {
    return def.effects;
  }
  const first = Array.isArray(def.effectsByLevel) ? def.effectsByLevel[0] : undefined;
  if (!first || typeof first !== 'object') return [];
  const last = def.effectsByLevel[def.effectsByLevel.length - 1] ?? first;
  const denom = Math.max(1, def.effectsByLevel.length - 1);
  return Object.entries(first)
    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
    .map(([key, v]) => {
      const endVal =
        typeof last[key as keyof typeof last] === 'number'
          ? (last[key as keyof typeof last] as number)
          : (v as number);
      return {
        key,
        atL1: v as number,
        perLevel: Number((((endVal as number) - (v as number)) / denom).toFixed(2)),
        perBac: 0,
      };
    });
}

// ---------------------------------------------------------------------------
// ITEM 1 + 2: Building Catalog Admin Block
// ---------------------------------------------------------------------------
export function BuildingCatalogAdminBlock({ onFlash }: BuildingAdminProps) {
  const { lang, t } = useI18n();
  const rawBaseLife = useGameStore((s) => s.adminConfig.baseLife);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeBaseLifeConfig(rawBaseLife);
  const catalog = cfg.buildings.catalog;

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const commitCatalog = (nextCatalog: BaseLifeBuildingDef[], flash?: string) => {
    const sanitized = sanitizeBaseBuildingCatalog(nextCatalog, {
      buildingsV2Applied: true,
      buildingsCatalogV2Applied: true,
    });
    adminUpdateConfig({
      baseLife: sanitizeBaseLifeConfig({
        ...cfg,
        buildings: {
          ...cfg.buildings,
          buildingsV2Applied: true,
          buildingsCatalogV2Applied: true,
          catalog: sanitized,
        },
      }),
    });
    if (flash) {
      setStatusNote(flash);
      onFlash?.(flash);
    }
  };

  const updateRow = (id: string, nextDef: BaseLifeBuildingDef) => {
    commitCatalog(catalog.map((row) => (row.id === id ? nextDef : row)));
  };

  const handleAdd = () => {
    const created = makeCustomBuilding(catalog);
    commitCatalog([...catalog, created], t('admin.p211a.addedFlash'));
    setExpandedId(created.id);
  };

  const handleDelete = (id: string) => {
    const next = catalog.filter((row) => row.id !== id);
    commitCatalog(next, t('admin.p211a.deletedFlash'));
    if (expandedId === id) setExpandedId(null);
  };

  const handleRestore = (id: string) => {
    const def = BUILT_IN_MAP.get(id);
    if (!def) return;
    commitCatalog(
      catalog.map((row) => (row.id === id ? cloneBuildingDef(def) : row)),
      t('admin.p211a.restoredFlash')
    );
  };

  const renderEditPanel = (def: BaseLifeBuildingDef) => {
    const names = Array.from({ length: 5 }, (_, i) => def.namesByBac?.[i] ?? '');
    const formulas = Array.isArray(def.effects)
      ? def.effects
      : getEffectiveFormulas(def);
    const lv7 = computeLv7Summary(def);
    const isBuiltIn = BUILT_IN_MAP.has(def.id);
    const costL1Val = def.costL1 ?? getBuildingRawCostAtLevel(def, 1);
    const growthVal = def.costGrowthPct ?? DEFAULT_BUILDING_COST_GROWTH_PCT;
    const nmVal = def.nmPerBac ?? DEFAULT_BUILDING_NM_PER_BAC;
    const wpVal = def.wpPerBac ?? DEFAULT_BUILDING_WP_PER_BAC;
    const jobsPctVal = def.jobsPctPerLevel ?? DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL;

    const commitFormulas = (nextFormulas: BuildingEffectFormula[]) => {
      updateRow(def.id, {
        ...def,
        // Clear legacy array only when user explicitly edits formula rows so formula takes effect directly
        effectsByLevel: [],
        effects: nextFormulas,
      });
    };

    const setFormula = (idx: number, patch: Partial<BuildingEffectFormula>) => {
      const next = formulas.map((row, i) =>
        i === idx ? { ...row, ...patch } : row
      );
      commitFormulas(next);
    };

    const addFormula = () => {
      commitFormulas([
        ...formulas,
        { key: EFFECT_KEYS[0].key, atL1: 1, perLevel: 1, perBac: 0 },
      ]);
    };

    const removeFormula = (idx: number) => {
      commitFormulas(formulas.filter((_, i) => i !== idx));
    };

    const setNameByBac = (idx: number, value: string) => {
      const nextNames = [...names];
      nextNames[idx] = value;
      updateRow(def.id, { ...def, namesByBac: nextNames });
    };

    const costExample = t('admin.p211a.lv7CostEx', {
      cr: fmt(lv7.cr, lang),
      nm: fmt(lv7.nm, lang),
      wp: fmt(lv7.wp, lang),
    });

    return (
      <div
        data-testid={`admin-bld-edit-${def.id}`}
        className="p-3 rounded border border-violet-500/40 bg-slate-950/90 space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-violet-200 break-all">
              {def.id}
            </p>
            <p
              data-testid={`admin-bld-lv7-cost-${def.id}`}
              className="text-[11px] text-emerald-300 font-medium"
            >
              {costExample}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isBuiltIn && (
              <button
                type="button"
                data-testid={`admin-bld-restore-${def.id}`}
                onClick={() => handleRestore(def.id)}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded border border-sky-700/70 bg-sky-950/50 hover:bg-sky-900/60 text-xs text-sky-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('admin.p211a.restoreDefault')}</span>
              </button>
            )}
            <button
              type="button"
              data-testid={`admin-bld-delete-${def.id}`}
              onClick={() => handleDelete(def.id)}
              className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded border border-rose-700/70 bg-rose-950/50 hover:bg-rose-900/60 text-xs text-rose-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('admin.p211a.delete')}</span>
            </button>
            <button
              type="button"
              onClick={() => setExpandedId(null)}
              className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
            >
              {t('admin.p211a.close')}
            </button>
          </div>
        </div>

        {/* Base names + meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          <label className="space-y-1 min-w-0">
            <span className="text-[11px] text-slate-300 block">
              {t('admin.p211a.nameVi')}
            </span>
            <input
              type="text"
              data-testid={`admin-bld-nameVi-${def.id}`}
              value={def.nameVi}
              onChange={(e) => updateRow(def.id, { ...def, nameVi: e.target.value })}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-[11px] text-slate-300 block">
              {t('admin.p211a.nameEn')}
            </span>
            <input
              type="text"
              data-testid={`admin-bld-nameEn-${def.id}`}
              value={def.nameEn}
              onChange={(e) => updateRow(def.id, { ...def, nameEn: e.target.value })}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-[11px] text-slate-300 block">
              {t('admin.p211a.colCategory')}
            </span>
            <select
              data-testid={`admin-bld-category-${def.id}`}
              value={def.category ?? 'economy'}
              onChange={(e) =>
                updateRow(def.id, {
                  ...def,
                  category: e.target.value as BuildingCategory,
                })
              }
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`admin.p211a.cat.${c}` as TranslationKey)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-[11px] text-slate-300 block">
              {t('admin.p211a.colJobGroup')}
            </span>
            <select
              data-testid={`admin-bld-jobGroup-${def.id}`}
              value={def.jobGroup ?? ''}
              onChange={(e) =>
                updateRow(def.id, {
                  ...def,
                  jobGroup: (e.target.value || undefined) as
                    | BuildingJobGroup
                    | undefined,
                })
              }
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            >
              <option value="">{t('admin.p211a.none')}</option>
              {ALL_JOB_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {t(`admin.p211b.job.${g}` as TranslationKey)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 5 names by bậc */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-300">
            {t('admin.p211a.namesByBacTitle')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {ROMAN_BAC.map((roman, idx) => (
              <label key={roman} className="space-y-0.5 min-w-0">
                <span className="text-[10px] text-slate-400 block">
                  {t('admin.p211a.bacLabel', { bac: roman })}
                </span>
                <input
                  type="text"
                  data-testid={`admin-bld-bacName-${def.id}-${idx}`}
                  value={names[idx]}
                  placeholder={def.nameVi}
                  onChange={(e) => setNameByBac(idx, e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Costs & limits */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.costL1')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-costL1-${def.id}`}
              min={0}
              max={BUILDING_MAX_AMOUNT}
              value={costL1Val}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, { ...def, costL1: Math.max(0, Math.round(n)) });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'Chi phí xây cấp 1 (CR).'
                  : 'Level 1 build cost (CR).'
              }
            />
            <p className="text-[10px] text-emerald-300">Lv 1: {fmt(costL1Val, lang)} CR</p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.costGrowthPct')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-costGrowthPct-${def.id}`}
              min={0}
              max={100}
              value={growthVal}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, {
                    ...def,
                    costGrowthPct: Math.max(0, Math.min(100, n)),
                  });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'Hệ số tăng giá CR theo mỗi cấp tiếp theo.'
                  : 'CR cost growth percent per level.'
              }
            />
            <p className="text-[10px] text-emerald-300">Lv 7: {fmt(lv7.cr, lang)} CR</p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.nmPerBac')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-nmPerBac-${def.id}`}
              min={0}
              max={BUILDING_MAX_AMOUNT}
              value={nmVal}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, { ...def, nmPerBac: Math.max(0, Math.round(n)) });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'Vật liệu nano cần khi nâng bậc.'
                  : 'Nano Material needed per tier upgrade.'
              }
            />
            <p className="text-[10px] text-emerald-300">
              Lv 7 (III): {fmt(lv7.nm, lang)} NM
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.wpPerBac')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-wpPerBac-${def.id}`}
              min={0}
              max={BUILDING_MAX_AMOUNT}
              value={wpVal}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, { ...def, wpPerBac: Math.max(0, Math.round(n)) });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'WP cần khi nâng bậc.'
                  : 'WP needed per tier upgrade.'
              }
            />
            <p className="text-[10px] text-emerald-300">
              Lv 7 (III): {fmt(lv7.wp, lang)} WP
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.maxLevel')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-maxLevel-${def.id}`}
              min={1}
              max={BUILDING_MAX_AMOUNT}
              value={def.maxLevel}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, {
                    ...def,
                    maxLevel: Math.max(1, Math.round(n)),
                  });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'Cấp độ tối đa của công trình.'
                  : 'Maximum building level.'
              }
            />
            <p className="text-[10px] text-emerald-300">
              Max: Lv {fmt(def.maxLevel, lang)}
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.minTier')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-minTier-${def.id}`}
              min={1}
              max={BUILDING_MAX_AMOUNT}
              value={def.minTier}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, {
                    ...def,
                    minTier: Math.max(1, Math.round(n)),
                  });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'MK tối thiểu để mở xây công trình.'
                  : 'Minimum base MK required to build.'
              }
            />
            <p className="text-[10px] text-emerald-300">MK {fmt(def.minTier, lang)}</p>
          </div>

          <div className="space-y-1 min-w-0">
            <label className="text-[11px] text-slate-300 block">
              {t('admin.p211a.jobsPctPerLevel')}
            </label>
            <input
              type="number"
              data-testid={`admin-bld-jobsPct-${def.id}`}
              min={0}
              max={100}
              step={0.5}
              value={jobsPctVal}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  updateRow(def.id, {
                    ...def,
                    jobsPctPerLevel: Math.max(0, Math.min(100, n)),
                  });
                }
              }}
              className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              text={
                lang === 'vi'
                  ? 'Phần trăm dân số lao động cần mỗi cấp.'
                  : 'Workforce % required per level.'
              }
            />
            <p className="text-[10px] text-emerald-300">
              Lv 7: {fmt(jobsPctVal * 7, lang)}%
            </p>
          </div>

          <label className="min-h-[44px] px-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-center justify-between gap-2 cursor-pointer self-end">
            <span className="text-[11px] text-slate-200">
              {t('admin.p211a.colCapitalOnly')}
            </span>
            <input
              type="checkbox"
              data-testid={`admin-bld-capitalOnly-${def.id}`}
              checked={def.capitalOnly}
              onChange={(e) =>
                updateRow(def.id, { ...def, capitalOnly: e.target.checked })
              }
              className="w-4 h-4 accent-violet-400"
            />
          </label>
        </div>

        {/* Effects table */}
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-slate-200">
              {t('admin.p211a.effectsTitle')}
            </p>
            <button
              type="button"
              data-testid={`admin-bld-add-effect-${def.id}`}
              onClick={addFormula}
              className="min-h-[44px] sm:min-h-[32px] px-2.5 rounded border border-emerald-700/70 bg-emerald-950/60 hover:bg-emerald-900/60 text-xs text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('admin.p211a.addEffect')}</span>
            </button>
          </div>

          {formulas.length === 0 ? (
            <p className="text-[11px] text-slate-400">{t('admin.p211a.noEffects')}</p>
          ) : (
            <div className="space-y-2 min-w-0">
              {formulas.map((f, fIdx) => {
                const { label, unit } = effectLabelWithUnit(f.key, lang);
                const lv7Val = getBuildingEffectFormulaValue(f, 7);
                const effEx = t('admin.p211a.lv7EffEx', {
                  label,
                  value: formatSigned(lv7Val, lang),
                  unit,
                });
                return (
                  <div
                    key={`${def.id}-eff-${fIdx}`}
                    data-testid={`admin-bld-eff-row-${def.id}-${fIdx}`}
                    className="p-2 rounded border border-slate-800 bg-slate-900/60 space-y-2 min-w-0"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0 items-end">
                      <label className="space-y-0.5 lg:col-span-2 min-w-0">
                        <span className="text-[10px] text-slate-400 block">
                          {t('admin.p211a.effKey')}
                        </span>
                        <select
                          data-testid={`admin-bld-eff-key-${def.id}-${fIdx}`}
                          value={f.key}
                          onChange={(e) => setFormula(fIdx, { key: e.target.value })}
                          className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                        >
                          {EFFECT_KEYS.map((meta) => (
                            <option key={meta.key} value={meta.key}>
                              {lang === 'en' ? meta.labelEn : meta.labelVi}
                              {meta.unit ? ` (${meta.unit})` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-0.5 min-w-0">
                        <span className="text-[10px] text-slate-400 block">
                          {t('admin.p211a.effAtL1')}
                        </span>
                        <input
                          type="number"
                          data-testid={`admin-bld-eff-atL1-${def.id}-${fIdx}`}
                          step={0.5}
                          value={f.atL1}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) setFormula(fIdx, { atL1: n });
                          }}
                          className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                        />
                      </label>
                      <label className="space-y-0.5 min-w-0">
                        <span className="text-[10px] text-slate-400 block">
                          {t('admin.p211a.effPerLevel')}
                        </span>
                        <input
                          type="number"
                          data-testid={`admin-bld-eff-perLevel-${def.id}-${fIdx}`}
                          step={0.5}
                          value={f.perLevel}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) setFormula(fIdx, { perLevel: n });
                          }}
                          className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                        />
                      </label>
                      <div className="flex gap-1.5 items-end min-w-0">
                        <label className="space-y-0.5 flex-1 min-w-0">
                          <span className="text-[10px] text-slate-400 block">
                            {t('admin.p211a.effPerBac')}
                          </span>
                          <input
                            type="number"
                            data-testid={`admin-bld-eff-perBac-${def.id}-${fIdx}`}
                            step={0.5}
                            value={f.perBac}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) setFormula(fIdx, { perBac: n });
                            }}
                            className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                          />
                        </label>
                        <button
                          type="button"
                          data-testid={`admin-bld-eff-remove-${def.id}-${fIdx}`}
                          aria-label={t('admin.p211a.removeEffect')}
                          onClick={() => removeFormula(fIdx)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded border border-rose-800/70 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 inline-flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p
                      data-testid={`admin-bld-eff-ex-${def.id}-${fIdx}`}
                      className="text-[11px] text-emerald-300 font-medium"
                    >
                      {effEx}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="admin-baselife-building-catalog-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-400 leading-snug flex-1 min-w-[200px]">
          {t('admin.p211a.inactiveNote')}
        </p>
        <button
          type="button"
          data-testid="admin-bld-add"
          onClick={handleAdd}
          className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-emerald-700/70 bg-emerald-950/60 hover:bg-emerald-900/60 text-xs text-emerald-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.p211a.addBuilding')}</span>
        </button>
      </div>

      {statusNote && (
        <p
          data-testid="admin-bld-status-note"
          className="text-[11px] text-amber-200 bg-amber-950/40 border border-amber-700/50 rounded px-2.5 py-1.5"
        >
          {statusNote}
        </p>
      )}

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto rounded border border-slate-800 bg-slate-950/50">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="p-2 font-medium">{t('admin.p211a.colName')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colCategory')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colJobGroup')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colMinTier')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colCore')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colCapitalOnly')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colCostL1')}</th>
              <th className="p-2 font-medium">{t('admin.p211a.colJobsPct')}</th>
              <th className="p-2 font-medium text-right">{t('admin.p211a.edit')}</th>
            </tr>
          </thead>
          <tbody>
            {catalog.map((def) => {
              const isOpen = expandedId === def.id;
              const isCore = CORE_BUILDING_IDS.includes(def.id);
              const costL1 = def.costL1 ?? getBuildingRawCostAtLevel(def, 1);
              return (
                <Fragment key={def.id}>
                  <tr
                    data-testid={`admin-bld-row-${def.id}`}
                    className="border-b border-slate-800/60 hover:bg-slate-900/50"
                  >
                    <td className="p-2 font-medium text-slate-100">
                      {lang === 'en' ? def.nameEn : def.nameVi}
                    </td>
                    <td className="p-2 text-slate-300">
                      {def.category
                        ? t(`admin.p211a.cat.${def.category}` as TranslationKey)
                        : t('admin.p211a.none')}
                    </td>
                    <td className="p-2 text-slate-300">
                      {def.jobGroup
                        ? t(`admin.p211b.job.${def.jobGroup}` as TranslationKey)
                        : t('admin.p211a.none')}
                    </td>
                    <td className="p-2 font-mono-nums text-slate-200">
                      MK {def.minTier}
                    </td>
                    <td className="p-2 text-slate-200">
                      {isCore ? t('admin.p211a.yes') : t('admin.p211a.no')}
                    </td>
                    <td className="p-2 text-slate-200">
                      {def.capitalOnly ? t('admin.p211a.yes') : t('admin.p211a.no')}
                    </td>
                    <td className="p-2 font-mono-nums text-slate-200">
                      {fmt(costL1, lang)}
                    </td>
                    <td className="p-2 font-mono-nums text-slate-200">
                      {fmt(
                        def.jobsPctPerLevel ?? DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
                        lang
                      )}
                      %
                    </td>
                    <td className="p-2 text-right">
                      <button
                        type="button"
                        data-testid={`admin-bld-toggle-${def.id}`}
                        onClick={() => setExpandedId(isOpen ? null : def.id)}
                        className="min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {isOpen ? t('admin.p211a.close') : t('admin.p211a.edit')}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr key={`${def.id}-edit`} className="border-b border-slate-800">
                      <td colSpan={9} className="p-2">
                        {renderEditPanel(def)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phone cards */}
      <div className="md:hidden flex flex-col gap-2 min-w-0">
        {catalog.map((def) => {
          const isOpen = expandedId === def.id;
          const isCore = CORE_BUILDING_IDS.includes(def.id);
          const costL1 = def.costL1 ?? getBuildingRawCostAtLevel(def, 1);
          return (
            <div
              key={`card-${def.id}`}
              data-testid={`admin-bld-card-${def.id}`}
              className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-2 min-w-0"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : def.id)}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {lang === 'en' ? def.nameEn : def.nameVi}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {def.category
                      ? t(`admin.p211a.cat.${def.category}` as TranslationKey)
                      : t('admin.p211a.none')}{' '}
                    · MK {def.minTier} · {fmt(costL1, lang)} CR
                    {isCore ? ` · ${t('admin.p211a.colCore')}` : ''}
                    {def.capitalOnly ? ` · ${t('admin.p211a.colCapitalOnly')}` : ''}
                  </p>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                )}
              </button>
              {isOpen && renderEditPanel(def)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ITEM 3: Build Rules Admin Block (ONLY rules without existing Admin controls)
// ---------------------------------------------------------------------------
export function BuildingRulesAdminBlock({ onFlash }: BuildingAdminProps) {
  const { lang, t } = useI18n();
  const rawBaseLife = useGameStore((s) => s.adminConfig.baseLife);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeBaseLifeConfig(rawBaseLife);
  const b = cfg.buildings;
  const rules: BaseLifeBuildingsRulesConfig = sanitizeBuildingsRulesConfig(
    b.buildingRules
  );
  const skipInactive = b.autoBuildSkipInactive ?? true;

  const commitRules = (
    nextRules: BaseLifeBuildingsRulesConfig,
    nextSkip = skipInactive,
    flash?: string
  ) => {
    adminUpdateConfig({
      baseLife: sanitizeBaseLifeConfig({
        ...cfg,
        buildings: {
          ...b,
          buildingRules: sanitizeBuildingsRulesConfig(nextRules),
          autoBuildSkipInactive: nextSkip,
        },
      }),
    });
    if (flash) onFlash?.(flash);
  };

  const setBacMult = (idx: number, val: number) => {
    const next = [...rules.bacTimeMult];
    while (next.length < 5) {
      next.push(DEFAULT_BASE_LIFE_BUILDING_RULES.bacTimeMult[next.length] ?? 1);
    }
    next[idx] = Math.max(0.01, val);
    commitRules({ ...rules, bacTimeMult: next });
  };

  const setByTypePct = (bt: BaseType, val: number) => {
    commitRules({
      ...rules,
      byType: {
        ...rules.byType,
        [bt]: { buildTimePct: Math.max(-100, Math.min(999, val)) },
      },
    });
  };

  return (
    <div
      data-testid="admin-baselife-building-rules-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="min-h-[44px] px-2.5 py-2 rounded border border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2 cursor-pointer flex-1 min-w-[200px]">
          <span className="text-[11px] font-medium text-slate-200 leading-snug">
            {t('admin.p211a.autoBuildSkipInactive')}
          </span>
          <input
            type="checkbox"
            data-testid="admin-bld-rules-skipInactive"
            checked={skipInactive}
            onChange={(e) => commitRules(rules, e.target.checked)}
            className="w-4 h-4 accent-violet-400 shrink-0"
          />
        </label>
        <button
          type="button"
          data-testid="admin-bld-rules-reset"
          onClick={() =>
            commitRules(
              {
                bacTimeMult: [...DEFAULT_BASE_LIFE_BUILDING_RULES.bacTimeMult],
                byType: { ...DEFAULT_BASE_LIFE_BUILDING_RULES.byType },
              },
              true,
              t('admin.p211b.saved')
            )
          }
          className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>{t('admin.p211a.rulesReset')}</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-400 leading-snug">
        {t('admin.p211a.rulesExistingNote')}
      </p>

      {/* bacTimeMult */}
      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-200">
          {t('admin.p211a.bacTimeMultTitle')}
        </p>
        <AdminFieldHint text={t('admin.p211a.bacTimeMultHint')} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
          {ROMAN_BAC.map((roman, idx) => {
            const mult =
              rules.bacTimeMult[idx] ??
              DEFAULT_BASE_LIFE_BUILDING_RULES.bacTimeMult[idx] ??
              1;
            const resDays = b.baseBuildDays * mult;
            return (
              <div
                key={`bac-${roman}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0"
              >
                <label className="text-[11px] font-medium text-slate-200 block">
                  {t('admin.p211a.bacLabel', { bac: roman })}
                </label>
                <input
                  type="number"
                  data-testid={`admin-bld-rules-bac-${idx}`}
                  min={0.01}
                  max={999999999}
                  step={0.05}
                  value={mult}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setBacMult(idx, n);
                  }}
                  className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                />
                <p
                  data-testid={`admin-bld-rules-bac-${idx}-ex`}
                  className="text-[10px] text-emerald-300"
                >
                  {t('admin.p211a.rulesEx', {
                    base: fmt(b.baseBuildDays, lang),
                    result: fmt(resDays, lang),
                  })}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* byType buildTimePct */}
      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-200">
          {t('admin.p211a.byTypeTitle')}
        </p>
        <AdminFieldHint text={t('admin.p211a.byTypeHint')} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          {ALL_BASE_TYPES.map((bt) => {
            const pct = rules.byType[bt]?.buildTimePct ?? 0;
            const resDays = Math.max(0, b.baseBuildDays * (1 + pct / 100));
            return (
              <div
                key={`bt-${bt}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0"
              >
                <label className="text-[11px] font-medium text-slate-200 block truncate">
                  {bt}
                </label>
                <input
                  type="number"
                  data-testid={`admin-bld-rules-type-${bt}`}
                  min={-100}
                  max={999}
                  step={5}
                  value={pct}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setByTypePct(bt, n);
                  }}
                  className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                />
                <p
                  data-testid={`admin-bld-rules-type-${bt}-ex`}
                  className="text-[10px] text-emerald-300"
                >
                  {t('admin.p211a.rulesEx', {
                    base: fmt(b.baseBuildDays, lang),
                    result: fmt(resDays, lang),
                  })}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
