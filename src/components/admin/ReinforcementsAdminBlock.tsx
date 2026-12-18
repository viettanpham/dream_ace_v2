import {
  cloneReinforcementsConfig,
  DEFAULT_REINFORCEMENTS_CONFIG,
  REINFORCEMENT_BASE_TYPES,
  sanitizeMaxUnitsPerSide,
  sanitizeReinforcementsConfig,
} from '../../engine/battleSize';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig, BaseType } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface ReinforcementsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const SAMPLE_BASE_SIZE_BY_TYPE: Record<BaseType, number> = {
  capital: 8,
  fortress: 6,
  shipyard: 6,
  outpost: 4,
  colony: 4,
  relay: 4,
  logistics_hub: 6,
  transit_station: 4,
  mining_station: 4,
  research_station: 4,
  habitat_station: 4,
  hightech_station: 6,
  trade_station: 4,
  gate_station: 6,
  fire_platform: 6,
  medical_station: 4,
};

export function ReinforcementsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
}: ReinforcementsAdminBlockProps) {
  const cfg = sanitizeReinforcementsConfig(adminConfig.reinforcements);
  const ceiling = sanitizeMaxUnitsPerSide(adminConfig.maxUnitsPerSide);

  const updateRangeField = (
    baseType: BaseType,
    field: 'min' | 'max',
    rawValue: string
  ) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const nextInt = Math.max(0, Math.floor(parsed));
    const current = cfg.byBaseType[baseType];
    const nextRange = {
      ...current,
      [field]: nextInt,
    };
    adminUpdateConfig({
      reinforcements: sanitizeReinforcementsConfig({
        ...cfg,
        byBaseType: {
          ...cfg.byBaseType,
          [baseType]: nextRange,
        },
      }),
    });
  };

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-reinforcements-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.reinforcements.enabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.reinforcements.enabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-reinforcements-enabled"
            checked={cfg.enabled}
            onChange={(e) =>
              adminUpdateConfig({
                reinforcements: {
                  ...cfg,
                  enabled: e.target.checked,
                },
              })
            }
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <button
          type="button"
          data-testid="admin-reinforcements-reset"
          onClick={() =>
            adminUpdateConfig({
              reinforcements: cloneReinforcementsConfig(
                DEFAULT_REINFORCEMENTS_CONFIG
              ),
            })
          }
          className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          {t('admin.reinforcements.resetBtn')}
        </button>
      </div>

      <AdminFieldHint
        testId="admin-hint-reinforcements-rangeByBaseType"
        text={t('admin.hint.reinforcements.rangeByBaseType')}
      />

      <div className="space-y-2">
        {REINFORCEMENT_BASE_TYPES.map((baseType) => {
          const range = cfg.byBaseType[baseType];
          const baseSize = SAMPLE_BASE_SIZE_BY_TYPE[baseType];
          const sideMin = Math.min(ceiling, baseSize + range.min);
          const sideMax = Math.min(ceiling, baseSize + range.max);
          const typeName = t(
            `admin.reinforcements.baseType.${baseType}` as TranslationKey
          );

          return (
            <div
              key={baseType}
              data-testid={`admin-reinforcements-row-${baseType}`}
              className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                <div className="sm:col-span-4 min-w-0">
                  <div className="text-xs font-bold text-slate-100">
                    {typeName} ({baseSize}v{baseSize})
                  </div>
                  <div
                    data-testid={`admin-reinforcements-row-ex-${baseType}`}
                    className="text-[11px] text-amber-300 leading-snug mt-0.5"
                  >
                    {t('admin.reinforcements.rowEx', {
                      name: typeName,
                      min: range.min,
                      max: range.max,
                      base: baseSize,
                      sideMin,
                      sideMax,
                    })}
                  </div>
                </div>

                <label className="sm:col-span-4 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.reinforcements.colMin')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-reinforcements-${baseType}-min`}
                    value={range.min}
                    onChange={(e) =>
                      updateRangeField(baseType, 'min', e.target.value)
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span
                    data-testid={`admin-reinforcements-${baseType}-min-ex`}
                    className="text-[10px] text-sky-300 block leading-snug"
                  >
                    {t('admin.reinforcements.minEx', {
                      min: range.min,
                      base: baseSize,
                      sideMin,
                    })}
                  </span>
                </label>

                <label className="sm:col-span-4 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.reinforcements.colMax')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    data-testid={`admin-reinforcements-${baseType}-max`}
                    value={range.max}
                    onChange={(e) =>
                      updateRangeField(baseType, 'max', e.target.value)
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span
                    data-testid={`admin-reinforcements-${baseType}-max-ex`}
                    className="text-[10px] text-sky-300 block leading-snug"
                  >
                    {t('admin.reinforcements.maxEx', {
                      max: range.max,
                      base: baseSize,
                      sideMax,
                    })}
                  </span>
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
