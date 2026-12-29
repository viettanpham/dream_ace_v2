import type { AdminConfig, BaseReinforceConfig } from '../../types/game';
import {
  cloneBaseReinforceConfig,
  DEFAULT_BASE_REINFORCE_CONFIG,
  sanitizeBaseReinforceConfig,
} from '../../engine/baseReinforce';
import { useI18n } from '../../i18n';

export interface BaseReinforceAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export function BaseReinforceAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: BaseReinforceAdminBlockProps) {
  const { t } = useI18n();
  const cfg = sanitizeBaseReinforceConfig(adminConfig.baseReinforce);

  const commit = (next: BaseReinforceConfig, msg?: string) => {
    adminUpdateConfig({ baseReinforce: sanitizeBaseReinforceConfig(next) });
    if (msg && onFlash) onFlash(msg);
  };

  const sampleCap = 20;
  const sampleTriggerCount = Math.floor((sampleCap * cfg.triggerReadyBelowPct) / 100);
  const sampleTargetCount = Math.ceil((sampleCap * cfg.targetComfortPct) / 100);
  const sampleNeed = Math.max(0, sampleTargetCount - Math.max(0, sampleTriggerCount - 1));
  const sampleTravel = Math.max(1, cfg.maxHops * cfg.daysPerHop);

  return (
    <div data-testid="admin-base-reinforce-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <label className="inline-flex items-center gap-2 text-sm text-slate-100 font-medium cursor-pointer min-h-[44px] sm:min-h-[32px]">
          <input
            type="checkbox"
            data-testid="admin-base-reinforce-enabled"
            checked={cfg.enabled}
            onChange={(e) => commit({ ...cfg, enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-400"
          />
          <span>{t('baseReinforce.admin.enabled')}</span>
        </label>
        <button
          type="button"
          data-testid="admin-base-reinforce-reset"
          onClick={() =>
            commit(
              cloneBaseReinforceConfig(DEFAULT_BASE_REINFORCE_CONFIG),
              t('baseReinforce.admin.resetDone')
            )
          }
          className="min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
        >
          {t('baseReinforce.admin.resetBtn')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0">
        <div className="space-y-1 min-w-0">
          <label className="block text-xs text-slate-300 font-medium">
            {t('baseReinforce.admin.triggerReadyBelowPct')}
          </label>
          <input
            type="number"
            min="0"
            max="100"
            value={cfg.triggerReadyBelowPct}
            onChange={(e) =>
              commit({
                ...cfg,
                triggerReadyBelowPct: Math.max(
                  0,
                  Math.min(100, Math.round(Number(e.target.value) || 0))
                ),
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
          />
          <p className="text-[11px] text-slate-400 break-words">
            {t('baseReinforce.admin.triggerExample', {
              cap: sampleCap,
              n: sampleTriggerCount,
            })}
          </p>
        </div>

        <div className="space-y-1 min-w-0">
          <label className="block text-xs text-slate-300 font-medium">
            {t('baseReinforce.admin.targetComfortPct')}
          </label>
          <input
            type="number"
            min="0"
            max="100"
            value={cfg.targetComfortPct}
            onChange={(e) =>
              commit({
                ...cfg,
                targetComfortPct: Math.max(
                  0,
                  Math.min(100, Math.round(Number(e.target.value) || 0))
                ),
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
          />
          <p className="text-[11px] text-slate-400 break-words">
            {t('baseReinforce.admin.comfortExample', {
              cap: sampleCap,
              target: sampleTargetCount,
              need: sampleNeed,
            })}
          </p>
        </div>

        <div className="space-y-1 min-w-0">
          <label className="block text-xs text-slate-300 font-medium">
            {t('baseReinforce.admin.maxHops')}
          </label>
          <input
            type="number"
            min="0"
            value={cfg.maxHops}
            onChange={(e) =>
              commit({
                ...cfg,
                maxHops: Math.max(0, Math.floor(Number(e.target.value) || 0)),
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
          />
          <p className="text-[11px] text-slate-400 break-words">
            {t('baseReinforce.admin.hopsExample', {
              hops: cfg.maxHops,
              days: sampleTravel,
            })}
          </p>
        </div>

        <div className="space-y-1 min-w-0">
          <label className="block text-xs text-slate-300 font-medium">
            {t('baseReinforce.admin.stayDays')}
          </label>
          <input
            type="number"
            min="1"
            value={cfg.stayDays}
            onChange={(e) =>
              commit({
                ...cfg,
                stayDays: Math.max(1, Math.floor(Number(e.target.value) || 1)),
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
          />
          <p className="text-[11px] text-slate-400 break-words">
            {t('baseReinforce.admin.stayExample', { days: cfg.stayDays })}
          </p>
        </div>

        <div className="space-y-1 min-w-0">
          <label className="block text-xs text-slate-300 font-medium">
            {t('baseReinforce.admin.daysPerHop')}
          </label>
          <input
            type="number"
            min="1"
            value={cfg.daysPerHop}
            onChange={(e) =>
              commit({
                ...cfg,
                daysPerHop: Math.max(1, Math.floor(Number(e.target.value) || 1)),
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-nums text-slate-100"
          />
          <p className="text-[11px] text-slate-400 break-words">
            {t('baseReinforce.admin.daysPerHopExample', {
              d: cfg.daysPerHop,
              d2: cfg.daysPerHop * 2,
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
