import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import type { BaseJobsView } from '../../engine/baseJobs';
import {
  ALL_JOB_GROUPS,
  sanitizeBaseLifeJobsConfig,
} from '../../engine/baseLifeConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeConfig,
  BuildingJobGroup,
} from '../../types/game';

export interface BaseResidentsJobsBlockProps {
  sectorId: string;
  baseLifeCfg: BaseLifeConfig;
  jobsView: BaseJobsView;
}

export function BaseResidentsJobsBlock({
  sectorId,
  baseLifeCfg,
  jobsView,
}: BaseResidentsJobsBlockProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const setBaseTax = useGameStore((s) => s.setBaseTax);
  const setBaseTaxAuto = useGameStore((s) => s.setBaseTaxAuto);

  if (!jobsView.enabled) {
    return (
      <p className="text-slate-400">{t('baseScreen.residents.jobs.disabled')}</p>
    );
  }

  const jobsCfg = sanitizeBaseLifeJobsConfig(baseLifeCfg.jobs);
  const catalog =
    baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const catalogMap = new Map(catalog.map((b) => [b.id, b]));

  const renderGroupTaxControls = (g: BuildingJobGroup) => {
    const gv = jobsView.groups[g];
    const groupLabel = t(`baseScreen.residents.jobs.group.${g}` as TranslationKey);
    const modeLabel = t(
      gv.mode === 'manual'
        ? 'baseScreen.residents.mode.manual'
        : 'baseScreen.residents.mode.auto'
    );
    return (
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono-nums">
            {gv.rate}% ({modeLabel})
          </span>
          {gv.heavyWarn && (
            <span
              data-testid={`residents-tax-warn-${g}`}
              className="font-semibold text-amber-300"
            >
              {t('baseScreen.residents.jobs.heavyWarn')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="range"
            min={jobsCfg.localTaxMin}
            max={jobsCfg.localTaxMax}
            step={1}
            value={gv.rate}
            aria-label={t('baseScreen.residents.jobs.taxSliderLabel', {
              group: groupLabel,
            })}
            data-testid={`residents-tax-slider-${g}`}
            onChange={(e) => setBaseTax(sectorId, g, Number(e.target.value))}
            className="flex-1 min-w-0 min-h-[44px] accent-teal-400 cursor-pointer"
          />
          <button
            type="button"
            data-testid={`residents-tax-auto-${g}`}
            disabled={gv.mode === 'auto'}
            onClick={() => setBaseTaxAuto(sectorId, g)}
            className="min-h-[44px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-200 shrink-0 cursor-pointer"
          >
            {t('baseScreen.residents.jobs.setAutoBtn')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <p className="font-mono-nums text-slate-300 break-words">
        {t('baseScreen.residents.jobs.summary', {
          workforce: jobsView.workforce.toLocaleString(locale),
          filled: jobsView.totalFilled.toLocaleString(locale),
          total: jobsView.totalJobs.toLocaleString(locale),
          unemployed: jobsView.unemployed.toLocaleString(locale),
          pct: Math.round(jobsView.unemploymentPct).toLocaleString(locale),
          taxIncome: Math.round(jobsView.taxIncome).toLocaleString(locale),
        })}
      </p>

      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto min-w-0">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-1.5 pr-2 font-medium">
                {t('baseScreen.residents.jobs.col.group')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('baseScreen.residents.jobs.col.workers')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('baseScreen.residents.jobs.col.output')}
              </th>
              <th className="py-1.5 px-2 font-medium min-w-[200px]">
                {t('baseScreen.residents.jobs.col.tax')}
              </th>
              <th className="py-1.5 pl-2 text-right font-medium">
                {t('baseScreen.residents.jobs.col.income')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {ALL_JOB_GROUPS.map((g) => {
              const gv = jobsView.groups[g];
              return (
                <tr key={g} data-testid={`residents-job-row-${g}`}>
                  <td className="py-2 pr-2 font-medium text-slate-100 whitespace-nowrap">
                    {t(`baseScreen.residents.jobs.group.${g}` as TranslationKey)}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {gv.filled.toLocaleString(locale)}/{gv.jobs.toLocaleString(locale)}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {Math.round(gv.output * 100)}%
                  </td>
                  <td className="py-2 px-2">{renderGroupTaxControls(g)}</td>
                  <td className="py-2 pl-2 text-right font-mono-nums whitespace-nowrap">
                    {Math.round(gv.tax).toLocaleString(locale)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards (<= 360px safe) */}
      <div className="sm:hidden space-y-2 min-w-0">
        {ALL_JOB_GROUPS.map((g) => {
          const gv = jobsView.groups[g];
          return (
            <div
              key={g}
              data-testid={`residents-job-card-${g}`}
              className="rounded border border-slate-800 bg-[#0C121D] p-2.5 space-y-1.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-slate-100">
                  {t(`baseScreen.residents.jobs.group.${g}` as TranslationKey)}
                </span>
                <span className="font-mono-nums text-slate-300">
                  {Math.round(gv.tax).toLocaleString(locale)} CR
                </span>
              </div>
              <p className="font-mono-nums text-slate-300">
                {gv.filled.toLocaleString(locale)}/{gv.jobs.toLocaleString(locale)} ·{' '}
                {Math.round(gv.output * 100)}%
              </p>
              {renderGroupTaxControls(g)}
            </div>
          );
        })}
      </div>

      {jobsView.stoppedBuildings.length > 0 && (
        <div
          data-testid="residents-stopped-buildings"
          className="pt-2 border-t border-slate-800/70 space-y-1"
        >
          <p className="font-semibold text-amber-300">
            {t('baseScreen.residents.jobs.stoppedTitle')}
          </p>
          <ul className="space-y-1">
            {jobsView.stoppedBuildings.map((id) => {
              const def = catalogMap.get(id);
              const name = def
                ? lang === 'en'
                  ? def.nameEn
                  : def.nameVi
                : id;
              return (
                <li key={id} className="text-slate-200 break-words">
                  {name} — {t('baseScreen.residents.jobs.stoppedTag')}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
