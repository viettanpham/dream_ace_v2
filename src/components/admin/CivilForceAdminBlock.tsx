import React from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  AdminConfig,
  CivilForceConfig,
  CivilSecurityFactors,
} from '../../types/game';
import {
  cloneCivilForceConfig,
  DEFAULT_CIVIL_FORCE_CONFIG,
  sanitizeCivilForceConfig,
} from '../../engine/civilForce';
import {
  DEFAULT_CIVIL_FORCE_COMMIT_BUDGET,
  DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL,
  DEFAULT_CIVIL_FORCE_COMMIT_ROW,
  sanitizeCivilForceCommitRow,
  sanitizeForceCommitConfig,
  sumForceCommitRow,
} from '../../engine/forceCommit';
import { useI18n } from '../../i18n';

interface CivilForceAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (partial: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

const SECURITY_KEYS: ReadonlyArray<{
  key: keyof CivilSecurityFactors;
  labelKey:
    | 'civilForce.sec.rat_an_toan'
    | 'civilForce.sec.an_toan'
    | 'civilForce.sec.trung_binh'
    | 'civilForce.sec.nguy_hiem'
    | 'civilForce.sec.nguy_hiem_cao';
}> = [
  { key: 'rat_an_toan', labelKey: 'civilForce.sec.rat_an_toan' },
  { key: 'an_toan', labelKey: 'civilForce.sec.an_toan' },
  { key: 'trung_binh', labelKey: 'civilForce.sec.trung_binh' },
  { key: 'nguy_hiem', labelKey: 'civilForce.sec.nguy_hiem' },
  { key: 'nguy_hiem_cao', labelKey: 'civilForce.sec.nguy_hiem_cao' },
];

export const CivilForceAdminBlock: React.FC<CivilForceAdminBlockProps> = ({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}) => {
  const { t } = useI18n();
  const cfg = sanitizeCivilForceConfig(adminConfig.civilForce);
  const fcCfg = sanitizeForceCommitConfig(adminConfig.forceCommit);
  const civilRow = sanitizeCivilForceCommitRow(
    fcCfg.civilRow,
    DEFAULT_CIVIL_FORCE_COMMIT_ROW
  );
  const civilBudget = fcCfg.civilRowBudget ?? DEFAULT_CIVIL_FORCE_COMMIT_BUDGET;
  const civilRowSum = sumForceCommitRow(civilRow);

  const patch = (next: Partial<CivilForceConfig>) => {
    adminUpdateConfig({
      civilForce: sanitizeCivilForceConfig({ ...cfg, ...next }),
    });
  };

  const patchSec = (key: keyof CivilSecurityFactors, value: number) => {
    patch({
      securityFactors: {
        ...cfg.securityFactors,
        [key]: Math.max(0, value),
      },
    });
  };

  const patchCivilRow = (
    col: 'defend' | 'assault' | 'patrol' | 'pirate',
    value: number
  ) => {
    const clamped = Math.max(
      0,
      Math.min(DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL, Math.round(value || 0))
    );
    adminUpdateConfig({
      forceCommit: {
        ...fcCfg,
        civilRow: { ...civilRow, [col]: clamped },
      },
    });
  };

  const handleReset = () => {
    adminUpdateConfig({
      civilForce: cloneCivilForceConfig(DEFAULT_CIVIL_FORCE_CONFIG),
      forceCommit: {
        ...fcCfg,
        civilRowBudget: DEFAULT_CIVIL_FORCE_COMMIT_BUDGET,
        civilRow: { ...DEFAULT_CIVIL_FORCE_COMMIT_ROW },
      },
    });
    onFlash?.(t('civilForce.admin.resetDone'));
  };

  const sampleCap = 20;
  const sampleTarget = Math.ceil((sampleCap * cfg.civilTargetPct) / 100);
  const sampleBaseWage = Math.max(
    1,
    Math.round(adminConfig.baseLife?.garrison?.supportUpkeepMonth ?? 120)
  );
  const sampleScore = (
    (sampleBaseWage / sampleBaseWage) * cfg.securityFactors.an_toan -
    2 * cfg.hopPenalty
  ).toFixed(2);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 p-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200 sm:min-h-[32px]">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => patch({ enabled: e.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            <span>{t('civilForce.admin.enabled')}</span>
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200 sm:min-h-[32px]">
            <input
              type="checkbox"
              checked={cfg.civilFirst}
              onChange={(e) => patch({ civilFirst: e.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            <span>{t('civilForce.admin.civilFirst')}</span>
          </label>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 sm:min-h-[32px]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('civilForce.admin.resetBtn')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.graduatesPerLevelMonth')}
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={cfg.graduatesPerLevelMonth}
            onChange={(e) =>
              patch({ graduatesPerLevelMonth: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.academyExample', {
              lv: 3,
              n: Math.floor(cfg.graduatesPerLevelMonth * 3),
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.civilGraduatesPerLevelMonth')}
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={cfg.civilGraduatesPerLevelMonth}
            onChange={(e) =>
              patch({
                civilGraduatesPerLevelMonth: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.civilSchoolExample', {
              lv: 4,
              n: Math.floor(cfg.civilGraduatesPerLevelMonth * 4),
              pct: cfg.civilPromoteChancePct,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.civilPromoteChancePct')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={cfg.civilPromoteChancePct}
            onChange={(e) =>
              patch({
                civilPromoteChancePct: Math.max(
                  0,
                  Math.min(100, Number(e.target.value) || 0)
                ),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.promoteExample', {
              pct: cfg.civilPromoteChancePct,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.civilTargetPct')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            step={5}
            value={cfg.civilTargetPct}
            onChange={(e) =>
              patch({
                civilTargetPct: Math.max(
                  0,
                  Math.min(100, Number(e.target.value) || 0)
                ),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.targetExample', {
              cap: sampleCap,
              target: sampleTarget,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.civilLevelOffset')}
          </span>
          <input
            type="number"
            min={-50}
            max={50}
            step={1}
            value={cfg.civilLevelOffset}
            onChange={(e) =>
              patch({ civilLevelOffset: Math.round(Number(e.target.value) || 0) })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.levelOffsetExample', {
              reg: 12,
              civ: Math.max(1, 12 + cfg.civilLevelOffset),
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.missionFeePerGear')}
          </span>
          <input
            type="number"
            min={0}
            step={10}
            value={cfg.missionFeePerGear}
            onChange={(e) =>
              patch({
                missionFeePerGear: Math.max(0, Math.round(Number(e.target.value) || 0)),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.missionFeeExample', {
              fee: cfg.missionFeePerGear,
              total: cfg.missionFeePerGear * 3,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.hopPenalty')}
          </span>
          <input
            type="number"
            min={0}
            step={0.01}
            value={cfg.hopPenalty}
            onChange={(e) =>
              patch({ hopPenalty: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.scoreExample', {
              score: sampleScore,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.daysPerHop')}
          </span>
          <input
            type="number"
            min={1}
            step={1}
            value={cfg.daysPerHop}
            onChange={(e) =>
              patch({
                daysPerHop: Math.max(1, Math.floor(Number(e.target.value) || 1)),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.daysPerHopExample', {
              d: cfg.daysPerHop,
              d2: cfg.daysPerHop * 2,
            })}
          </p>
        </label>

        <label className="space-y-1 rounded border border-slate-700/60 bg-slate-950/60 p-3">
          <span className="block text-xs font-semibold text-slate-200">
            {t('civilForce.admin.nationBonusPct')}
          </span>
          <input
            type="number"
            min={0}
            step={5}
            value={cfg.nationBonusPct}
            onChange={(e) =>
              patch({
                nationBonusPct: Math.max(0, Math.round(Number(e.target.value) || 0)),
              })
            }
            className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <p className="text-[11px] text-slate-400">
            {t('civilForce.admin.nationBonusExample', {
              bonus: Math.round((sampleBaseWage * cfg.nationBonusPct) / 100),
            })}
          </p>
        </label>
      </div>

      {/* Security factors */}
      <div className="rounded border border-slate-700/60 bg-slate-950/60 p-3">
        <div className="mb-2 text-xs font-semibold text-slate-200">
          {t('civilForce.admin.securityFactorsTitle')}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {SECURITY_KEYS.map((item) => (
            <label key={item.key} className="space-y-1">
              <span className="block text-[11px] text-slate-300">
                {t(item.labelKey)}
              </span>
              <input
                type="number"
                min={0}
                step={0.05}
                value={cfg.securityFactors[item.key]}
                onChange={(e) =>
                  patchSec(item.key, Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Civil force commit row defaults */}
      <div className="rounded border border-slate-700/60 bg-slate-950/60 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-200">
          <span>{t('civilForce.admin.forceCommitRowTitle')}</span>
          <span className="text-[11px] text-slate-400">
            {t('civilForce.commitTotal', { sum: civilRowSum, budget: civilBudget })}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <label className="space-y-1">
            <span className="block text-[11px] text-slate-300">
              {t('civilForce.admin.civilBudget')}
            </span>
            <input
              type="number"
              min={0}
              max={360}
              step={10}
              value={civilBudget}
              onChange={(e) =>
                adminUpdateConfig({
                  forceCommit: {
                    ...fcCfg,
                    civilRowBudget: Math.max(
                      0,
                      Math.min(360, Math.round(Number(e.target.value) || 0))
                    ),
                  },
                })
              }
              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
            />
          </label>
          {(['patrol', 'pirate', 'defend', 'assault'] as const).map((col) => (
            <label key={col} className="space-y-1">
              <span className="block text-[11px] text-slate-300">
                {t(`civilForce.commitCol.${col}` as const)}
              </span>
              <input
                type="number"
                min={0}
                max={DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL}
                step={5}
                value={civilRow[col]}
                onChange={(e) => patchCivilRow(col, Number(e.target.value) || 0)}
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
