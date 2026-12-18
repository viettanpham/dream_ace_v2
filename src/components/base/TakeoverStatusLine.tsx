import { useEffect, useState } from 'react';
import { getTakeoverView } from '../../engine/baseCapture';
import { getSectorFaction } from '../../engine/frontline';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { Language } from '../../types/game';

export interface TakeoverStatusLineProps {
  sectorId: string;
  showButton?: boolean;
  className?: string;
  testId?: string;
}

function formatOneDec(val: number, lang: Language): string {
  const fixed = val.toFixed(1);
  return lang === 'vi' ? fixed.replace('.', ',') : fixed;
}

function formatChargePct(val: number, lang: Language): string {
  const rounded = Math.round(val * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return lang === 'vi' ? text.replace('.', ',') : text;
}

export function TakeoverStatusLine({
  sectorId,
  showButton = false,
  className = '',
  testId = `takeover-status-${sectorId}`,
}: TakeoverStatusLineProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const takeoverRepair = useGameStore((s) => s.takeoverRepair);

  const [flash, setFlash] = useState<{ available: number; max: number } | null>(
    null
  );

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 2600);
    return () => window.clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    setFlash(null);
  }, [sectorId]);

  const view = getTakeoverView(
    pilot,
    sectorId,
    adminConfig?.baseCapture,
    undefined,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes
  );

  if (!view.active) {
    return null;
  }

  const isOurBase = getSectorFaction(pilot, sectorId) === 'allied';
  const showControls = showButton && isOurBase;

  const pctStr = formatChargePct(view.chargePct, lang);
  const autoUseStr = formatChargePct(view.autoUsePct, lang);

  let buttonLabel: string | null = null;
  let buttonDisabled = true;

  if (showControls) {
    if (view.chargesAvailable > 0 && view.canPressNow) {
      buttonLabel = t('takeover.repairBtnReady', {
        available: view.chargesAvailable,
        max: view.chargesMax,
        pct: pctStr,
      });
      buttonDisabled = false;
    } else if (view.chargesAvailable > 0 && !view.canPressNow) {
      buttonLabel = t('takeover.repairBtnFull');
      buttonDisabled = true;
    } else if (view.chargesAvailable === 0 && view.nextChargeDay !== null) {
      buttonLabel = t('takeover.repairBtnNext', {
        nextDay: view.nextChargeDay,
        leftDays: Math.max(0, view.nextChargeDay - view.dayIndex),
      });
      buttonDisabled = true;
    }
  }

  const handlePress = () => {
    if (buttonDisabled) return;
    const res = takeoverRepair(sectorId);
    if (res.ok) {
      const nextPilot = res.pilot ?? useGameStore.getState().pilot;
      const nextView = getTakeoverView(
        nextPilot,
        sectorId,
        adminConfig?.baseCapture,
        undefined,
        adminConfig?.baseSiege,
        adminConfig?.baseLife,
        adminConfig?.baseTypes
      );
      setFlash({
        available: nextView.chargesAvailable,
        max: nextView.chargesMax,
      });
    }
  };

  return (
    <div
      data-testid={testId}
      className={`space-y-1.5 min-w-0 max-w-full ${className}`}
    >
      <div
        data-testid={`${testId}-line`}
        className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-200 leading-snug break-words min-w-0"
      >
        <span>{t('takeover.statusPrefix', { days: view.daysLeft })}</span>
        <span className="text-slate-500" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-200 font-medium whitespace-nowrap shrink-0">
          <span
            className="material-symbols-outlined text-[13px] leading-none select-none shrink-0"
            aria-hidden="true"
          >
            shield_lock
          </span>
          <span>{t('takeover.badgeLabel')}</span>
        </span>
        <span className="font-mono-nums text-sky-300 break-words">
          DEF +{formatOneDec(view.defPct, lang)}% · EVA +
          {formatOneDec(view.evaPct, lang)}%
        </span>
      </div>

      {showControls && buttonLabel !== null && (
        <div className="space-y-1 min-w-0">
          <button
            type="button"
            data-testid={`${testId}-repair-btn`}
            disabled={buttonDisabled}
            onClick={handlePress}
            className={`min-h-[44px] w-full sm:w-auto max-w-full px-3 py-2 rounded-lg border text-xs font-semibold leading-snug whitespace-normal break-words text-left sm:text-center transition-colors ${
              buttonDisabled
                ? 'border-slate-700/80 bg-slate-900/70 text-slate-400 cursor-not-allowed'
                : 'border-emerald-500/60 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 cursor-pointer'
            }`}
          >
            {buttonLabel}
          </button>

          {view.autoUsePct > 0 && (
            <div
              data-testid={`${testId}-autouse-hint`}
              className="text-[11px] text-slate-400 leading-snug break-words"
            >
              {t('takeover.autoUseHint', { pct: autoUseStr })}
            </div>
          )}
        </div>
      )}

      {flash && (
        <div
          role="status"
          data-testid={`${testId}-flash`}
          className="text-[11px] font-medium text-emerald-300 leading-snug break-words"
        >
          {t('takeover.repairFlash', {
            available: flash.available,
            max: flash.max,
          })}
        </div>
      )}
    </div>
  );
}
