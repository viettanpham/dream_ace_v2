import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { sanitizeThreatConfig } from '../../engine/migration';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { ThreatConfig } from '../../types/game';

export interface ThreatAdminBlockProps {
  onFlash?: (msg: string) => void;
}

export function ThreatAdminBlock({ onFlash }: ThreatAdminBlockProps) {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const threat = useMemo(
    () => sanitizeThreatConfig(adminConfig.threat),
    [adminConfig.threat]
  );

  const commitThreat = (next: ThreatConfig) => {
    adminUpdateConfig({ threat: next });
  };

  const handleReset = () => {
    adminUpdateConfig({ threat: sanitizeThreatConfig(undefined) });
    onFlash?.(t('admin.threat.resetFlash'));
  };

  return (
    <div data-testid="admin-threat-block" className="space-y-3 min-w-0">
      {/* (a) Two global modifier switches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 min-w-0">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-slate-200">
              {t('admin.threat.enemyCountEnabled')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-threat-enemy-count-switch"
              checked={threat.enemyCountEnabled}
              onChange={(e) =>
                commitThreat({
                  ...threat,
                  enemyCountEnabled: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
            />
          </label>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('admin.threat.offSkipsEvents')}
          </p>
        </div>

        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 min-w-0">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-slate-200">
              {t('admin.threat.enemyGearEnabled')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-threat-enemy-gear-switch"
              checked={threat.enemyGearEnabled}
              onChange={(e) =>
                commitThreat({
                  ...threat,
                  enemyGearEnabled: e.target.checked,
                })
              }
              className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
            />
          </label>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('admin.threat.offSkipsEvents')}
          </p>
        </div>
      </div>

      {/* (b) Global alert deprecation note */}
      <p
        data-testid="admin-threat-global-removed-note"
        className="text-xs text-slate-400 rounded border border-slate-800/80 bg-slate-950/40 px-2.5 py-2 leading-snug"
      >
        {t('admin.threat.globalRemovedNote')}
      </p>

      {/* (c) Reset defaults */}
      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-threat-reset"
          onClick={handleReset}
          className="min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.threat.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}
