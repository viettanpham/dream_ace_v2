import {
  cloneFleetHireConfig,
  DEFAULT_FLEET_HIRE_CONFIG,
  getRegularGearPrice,
  sanitizeFleetHireConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig, RegularForceKind } from '../../types/game';

export interface FleetHireAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const MAX_ADMIN_NUMBER = 999_999_999;

export function FleetHireAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
}: FleetHireAdminBlockProps) {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig.fleets);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);
  const basePrice = sanitizeBaseLifeConfig(adminConfig.baseLife).garrison.recruitCost;

  const updateHire = (patch: Partial<typeof hireCfg>) => {
    adminUpdateConfig({
      fleets: sanitizeFleetsConfig({
        ...fleetsCfg,
        hire: sanitizeFleetHireConfig({
          ...hireCfg,
          ...patch,
        }),
      }),
    });
  };

  const updateMult = (force: RegularForceKind, rawValue: string) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(MAX_ADMIN_NUMBER, parsed));
    updateHire({
      forceMult: {
        ...hireCfg.forceMult,
        [force]: clamped,
      },
    });
  };

  const updateKeepPct = (rawValue: string) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    updateHire({ aiKeepFundPct: clamped });
  };

  const sampleFund = 10_000_000;
  const sampleKeep = Math.round((sampleFund * hireCfg.aiKeepFundPct) / 100);
  const sampleSpendable = Math.max(0, sampleFund - sampleKeep);
  const sampleHalf = Math.floor(sampleSpendable / 2);
  const nationalPrice = getRegularGearPrice('national', adminConfig);
  const sampleHired =
    nationalPrice > 0 ? Math.floor(sampleHalf / nationalPrice) : 0;

  const forces: Array<{
    key: RegularForceKind;
    labelKey: TranslationKey;
    exKey: TranslationKey;
  }> = [
    {
      key: 'base',
      labelKey: 'admin.fleetHire.multBase',
      exKey: 'admin.fleetHire.multBaseEx',
    },
    {
      key: 'national',
      labelKey: 'admin.fleetHire.multNational',
      exKey: 'admin.fleetHire.multNationalEx',
    },
    {
      key: 'commander',
      labelKey: 'admin.fleetHire.multCommander',
      exKey: 'admin.fleetHire.multCommanderEx',
    },
  ];

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-fleet-hire-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.fleetHire.enabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.fleetHire.enabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-fleet-hire-enabled"
            checked={hireCfg.enabled}
            onChange={(e) => updateHire({ enabled: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.fleetHire.aiEnabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.fleetHire.aiEnabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-fleet-hire-ai-enabled"
            checked={hireCfg.aiHireEnabled}
            onChange={(e) => updateHire({ aiHireEnabled: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <button
          type="button"
          data-testid="admin-fleet-hire-reset"
          onClick={() =>
            updateHire(cloneFleetHireConfig(DEFAULT_FLEET_HIRE_CONFIG))
          }
          className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          {t('admin.fleetHire.resetBtn')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {forces.map(({ key, labelKey, exKey }) => {
          const mult = hireCfg.forceMult[key];
          const unitPrice = getRegularGearPrice(key, adminConfig);
          return (
            <label
              key={key}
              className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0"
            >
              <span className="text-[11px] font-medium text-slate-300 block">
                {t(labelKey)}
              </span>
              <input
                type="number"
                min={0}
                max={MAX_ADMIN_NUMBER}
                step="0.1"
                data-testid={`admin-fleet-hire-mult-${key}`}
                value={mult}
                onChange={(e) => updateMult(key, e.target.value)}
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span
                data-testid={`admin-fleet-hire-mult-${key}-ex`}
                className="text-[10px] text-sky-300 block leading-snug font-mono-nums"
              >
                {t(exKey, {
                  mult,
                  basePrice: basePrice.toLocaleString('vi-VN'),
                  price: unitPrice.toLocaleString('vi-VN'),
                })}
              </span>
            </label>
          );
        })}
      </div>

      <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
        <span className="text-[11px] font-medium text-slate-300 block">
          {t('admin.fleetHire.aiKeepFundPctLabel')}
        </span>
        <input
          type="number"
          min={0}
          max={100}
          data-testid="admin-fleet-hire-ai-keep-pct"
          value={hireCfg.aiKeepFundPct}
          onChange={(e) => updateKeepPct(e.target.value)}
          className="w-full sm:w-40 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
        />
        <span
          data-testid="admin-fleet-hire-ai-keep-pct-ex"
          className="text-[10px] text-sky-300 block leading-snug font-mono-nums"
        >
          {t('admin.fleetHire.aiKeepFundPctEx', {
            fund: sampleFund.toLocaleString('vi-VN'),
            pct: hireCfg.aiKeepFundPct,
            keep: sampleKeep.toLocaleString('vi-VN'),
            half: sampleHalf.toLocaleString('vi-VN'),
            hired: sampleHired.toLocaleString('vi-VN'),
          })}
        </span>
      </label>
    </div>
  );
}
