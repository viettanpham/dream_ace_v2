import React from 'react';
import { Award, RotateCcw } from 'lucide-react';
import type {
  AdminConfig,
  SecretariesConfig,
  SecretaryLevelDef,
  SecretaryLevelId,
} from '../../types/game';
import {
  cloneSecretariesConfig,
  computeSecretaryTravelHours,
  DEFAULT_SECRETARIES_CONFIG,
  sanitizeSecretariesConfig,
} from '../../engine/secretaries';
import { useI18n } from '../../i18n';

interface SecretariesAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (partial: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export const SecretariesAdminBlock: React.FC<SecretariesAdminBlockProps> = ({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}) => {
  const { lang, t } = useI18n();
  const cfg = sanitizeSecretariesConfig(adminConfig.secretaries);

  const patch = (next: Partial<SecretariesConfig>) => {
    adminUpdateConfig({
      secretaries: sanitizeSecretariesConfig({ ...cfg, ...next }),
    });
  };

  const patchLevel = (
    levelId: SecretaryLevelId,
    field: keyof SecretaryLevelDef,
    rawValue: string | number
  ) => {
    const nextLevels = cfg.levels.map((row) => {
      if (row.id !== levelId) return row;
      if (field === 'nameVi' || field === 'nameEn') {
        return { ...row, [field]: String(rawValue) };
      }
      const parsed = Number(rawValue);
      const safeNum = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
      return {
        ...row,
        [field]: field === 'max' ? Math.floor(safeNum) : safeNum,
      };
    });
    patch({ levels: nextLevels });
  };

  const handleReset = () => {
    adminUpdateConfig({
      secretaries: cloneSecretariesConfig(DEFAULT_SECRETARIES_CONFIG),
    });
    onFlash?.(t('sec.admin.resetDone'));
  };

  const l3 = cfg.levels.find((l) => l.id === 'L3') ?? cfg.levels[0];
  const exampleCalc = computeSecretaryTravelHours(48, l3);
  const exampleName = lang === 'en' ? l3.nameEn : l3.nameVi;

  return (
    <div
      data-testid="admin-secretaries-block"
      className="space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            data-testid="admin-secretaries-switch"
            checked={cfg.switchOn}
            onChange={(e) => patch({ switchOn: e.target.checked })}
            className="w-4 h-4 accent-cyan-400"
          />
          <span>{t('sec.admin.switchLabel')}</span>
        </label>

        <button
          type="button"
          data-testid="admin-secretaries-reset"
          onClick={handleReset}
          className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('sec.admin.resetBtn')}</span>
        </button>
      </div>

      {/* Live example */}
      <div
        data-testid="admin-secretaries-live-example"
        className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3 py-2 text-xs text-cyan-100 flex items-center gap-2 min-w-0"
      >
        <Award className="w-4 h-4 shrink-0 text-cyan-300" aria-hidden="true" />
        <span className="font-mono-nums break-words">
          {t('sec.admin.liveExample', {
            name: exampleName,
            hours: exampleCalc.finalHours,
          })}
        </span>
      </div>

      {/* 3 editable level rows */}
      <div className="space-y-3 min-w-0">
        {cfg.levels.map((row) => (
          <div
            key={row.id}
            data-testid={`admin-sec-row-${row.id}`}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2.5 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                {lang === 'en' ? row.nameEn : row.nameVi}
              </span>
              <span className="text-[11px] font-mono-nums text-slate-400">
                {row.id}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0 text-xs">
              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">{t('sec.admin.colNameVi')}</span>
                <input
                  type="text"
                  data-testid={`admin-sec-${row.id}-nameVi`}
                  value={row.nameVi}
                  onChange={(e) => patchLevel(row.id, 'nameVi', e.target.value)}
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">{t('sec.admin.colNameEn')}</span>
                <input
                  type="text"
                  data-testid={`admin-sec-${row.id}-nameEn`}
                  value={row.nameEn}
                  onChange={(e) => patchLevel(row.id, 'nameEn', e.target.value)}
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">{t('sec.admin.colSpeedPct')}</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  data-testid={`admin-sec-${row.id}-speedPct`}
                  value={row.speedPct}
                  onChange={(e) => patchLevel(row.id, 'speedPct', e.target.value)}
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">
                  {t('sec.admin.colMinSavedHours')}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  data-testid={`admin-sec-${row.id}-minSavedHours`}
                  value={row.minSavedHours}
                  onChange={(e) =>
                    patchLevel(row.id, 'minSavedHours', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">{t('sec.admin.colStatPct')}</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  data-testid={`admin-sec-${row.id}-statPct`}
                  value={row.statPct}
                  onChange={(e) => patchLevel(row.id, 'statPct', e.target.value)}
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">
                  {t('sec.admin.colBuffEffectPct')}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  data-testid={`admin-sec-${row.id}-buffEffectPct`}
                  value={row.buffEffectPct}
                  onChange={(e) =>
                    patchLevel(row.id, 'buffEffectPct', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
                />
              </label>

              <label className="space-y-1 min-w-0">
                <span className="text-slate-400 block">{t('sec.admin.colMax')}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  data-testid={`admin-sec-${row.id}-max`}
                  value={row.max}
                  onChange={(e) => patchLevel(row.id, 'max', e.target.value)}
                  className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
