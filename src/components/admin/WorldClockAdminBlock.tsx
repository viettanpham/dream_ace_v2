import { useEffect, useState } from 'react';
import {
  getWorldSpeedPreset,
  WORLD_SPEED_PRESETS,
} from '../../data/worldSpeedPresets';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { getDerivedSecondsPerDay } from '../../engine/worldClock';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { WorldTimeConfig } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface WorldClockAdminBlockProps {
  onFlash?: (msg: string) => void;
}

function getPresetDisplayName(
  monthSeconds: number,
  lang: 'vi' | 'en',
  customLabel: string
): string {
  const preset = getWorldSpeedPreset(monthSeconds);
  if (!preset) return customLabel;
  return lang === 'en' ? preset.nameEn : preset.nameVi;
}

function formatExampleNumber(val: number, lang: 'vi' | 'en'): string {
  const rounded =
    Math.abs(val) > 0 && Math.abs(val) < 0.1
      ? Number(val.toFixed(2))
      : Number(val.toFixed(1));
  const str = String(rounded);
  return lang === 'vi' ? str.replace('.', ',') : str;
}

export function WorldClockAdminBlock({ onFlash }: WorldClockAdminBlockProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const paused = useGameStore((s) => Boolean(s.pilot.worldClock?.paused));
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const setWorldMonthSeconds = useGameStore((s) => s.setWorldMonthSeconds);
  const setWorldPaused = useGameStore((s) => s.setWorldPaused);

  const cfg = sanitizeWorldTimeConfig(adminConfig.worldTime);
  const [monthSecondsDraft, setMonthSecondsDraft] = useState(
    String(cfg.monthSeconds)
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setMonthSecondsDraft(String(cfg.monthSeconds));
  }, [cfg.monthSeconds]);

  const parsedDraft = Number(monthSecondsDraft);
  const effectiveDraftSeconds =
    monthSecondsDraft.trim() !== '' && Number.isFinite(parsedDraft)
      ? Math.min(999_999_999, Math.max(1, parsedDraft))
      : cfg.monthSeconds;

  const customLabel = t('worldClock.customPreset');
  const currentPresetName = getPresetDisplayName(
    cfg.monthSeconds,
    lang,
    customLabel
  );
  const pendingPresetName = getPresetDisplayName(
    effectiveDraftSeconds,
    lang,
    customLabel
  );
  const draftMinutes = Number((effectiveDraftSeconds / 60).toFixed(2));
  const rawSecPerDay = getDerivedSecondsPerDay(cfg);
  const derivedSecPerDay = formatExampleNumber(rawSecPerDay, lang);
  const derivedSecPerHour = formatExampleNumber(rawSecPerDay / 24, lang);
  const catchUpMonths = formatExampleNumber(
    cfg.maxCatchUpDays / Math.max(0.1, cfg.daysPerMonth),
    lang
  );
  const startYear = cfg.startYear ?? 2150;

  const updateWorldTimeField = <K extends keyof WorldTimeConfig>(
    key: K,
    rawValue: string,
    opts: { min: number; integer?: boolean }
  ) => {
    if (rawValue.trim() === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(
      999_999_999,
      Math.max(opts.min, opts.integer ? Math.floor(parsed) : parsed)
    );
    adminUpdateConfig({
      worldTime: sanitizeWorldTimeConfig({
        ...cfg,
        [key]: clamped,
      }),
    });
  };

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-world-clock-block">
      <div
        data-testid="admin-world-clock-summary"
        className="p-2.5 rounded border border-sky-500/35 bg-sky-500/10 text-xs font-medium text-sky-200"
      >
        {t('admin.worldClock.currentSummary', {
          preset: currentPresetName,
          seconds: cfg.monthSeconds,
        })}
      </div>

      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2.5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-end gap-2 min-w-0">
          <label className="flex-1 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.worldClock.monthSecondsLabel')}{' '}
              <span className="text-sky-300 font-semibold">
                {t('admin.worldClock.currentPresetHint', {
                  preset: currentPresetName,
                })}
              </span>
            </span>
            <input
              type="number"
              min={1}
              data-testid="admin-world-clock-month-seconds"
              value={monthSecondsDraft}
              onChange={(e) => setMonthSecondsDraft(e.target.value)}
              onBlur={() => {
                if (
                  monthSecondsDraft.trim() === '' ||
                  !Number.isFinite(Number(monthSecondsDraft))
                ) {
                  setMonthSecondsDraft(String(cfg.monthSeconds));
                  return;
                }
                setMonthSecondsDraft(String(effectiveDraftSeconds));
              }}
              className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
            />
          </label>

          <button
            type="button"
            data-testid="admin-world-clock-apply-btn"
            onClick={() => setConfirmOpen(true)}
            className="h-9 px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('admin.worldClock.applyBtn')}
          </button>
        </div>

        <AdminFieldHint
          testId="admin-hint-campaign-world-clock-monthSeconds"
          text={t('admin.hint.campaign-world-clock.monthSeconds')}
        />

        <div
          data-testid="admin-world-clock-month-ex"
          className="text-[11px] text-sky-300 leading-snug"
        >
          {t('admin.worldClock.monthSecondsEx', {
            seconds: effectiveDraftSeconds,
            minutes: draftMinutes,
            days: cfg.daysPerMonth,
          })}
        </div>

        <div className="pt-1 border-t border-slate-800/80 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300">
            {t('admin.worldClock.presetsTitle')}
          </div>
          <div className="space-y-1.5">
            {WORLD_SPEED_PRESETS.map((preset) => (
              <div
                key={preset.id}
                data-testid={`admin-world-clock-preset-${preset.id}`}
                className="p-2 rounded border border-slate-800/90 bg-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100">
                    {lang === 'en' ? preset.nameEn : preset.nameVi}
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    {lang === 'en' ? preset.descEn : preset.descVi}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {preset.values.map((val) => {
                    const selected = effectiveDraftSeconds === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        data-testid={`admin-world-clock-preset-val-${val}`}
                        onClick={() => setMonthSecondsDraft(String(val))}
                        className={`h-8 px-2.5 rounded border text-[11px] font-mono-nums font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                          selected
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        {t('admin.worldClock.secondsUnit', { seconds: val })}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        role="note"
        data-testid="admin-world-clock-warning"
        className="p-2.5 rounded border border-amber-500/50 bg-amber-500/10 text-xs text-amber-200"
      >
        {t('admin.worldClock.liveWarning')}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-w-0 sm:col-span-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.worldClock.pausedLabel')}
            </div>
            <div className="text-[11px] text-sky-300 leading-snug">
              {paused
                ? t('admin.worldClock.pausedExOn')
                : t('admin.worldClock.pausedExOff')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-world-clock-paused"
            checked={paused}
            onChange={(e) => setWorldPaused(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.worldClock.daysPerMonthLabel')}
          </span>
          <input
            type="number"
            min={0.1}
            step={0.1}
            data-testid="admin-world-clock-days-per-month"
            value={cfg.daysPerMonth}
            onChange={(e) =>
              updateWorldTimeField('daysPerMonth', e.target.value, { min: 0.1 })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-campaign-world-clock-daysPerMonth"
            text={t('admin.hint.campaign-world-clock.daysPerMonth')}
          />
          <span className="text-[10px] text-sky-300 block leading-snug">
            {t('admin.worldClock.daysPerMonthEx', {
              days: cfg.daysPerMonth,
              seconds: cfg.monthSeconds,
              secPerDay: derivedSecPerDay,
              secPerHour: derivedSecPerHour,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.worldClock.maxCatchUpDaysLabel')}
          </span>
          <input
            type="number"
            min={0}
            data-testid="admin-world-clock-max-catchup"
            value={cfg.maxCatchUpDays}
            onChange={(e) =>
              updateWorldTimeField('maxCatchUpDays', e.target.value, { min: 0 })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-campaign-world-clock-maxCatchUpDays"
            text={t('admin.hint.campaign-world-clock.maxCatchUpDays')}
          />
          <span className="text-[10px] text-sky-300 block leading-snug">
            {t('admin.worldClock.maxCatchUpDaysEx', {
              days: cfg.maxCatchUpDays,
              months: catchUpMonths,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.worldClock.maxMonthsPerTickLabel')}
          </span>
          <input
            type="number"
            min={1}
            data-testid="admin-world-clock-max-months"
            value={cfg.maxMonthsPerTick}
            onChange={(e) =>
              updateWorldTimeField('maxMonthsPerTick', e.target.value, {
                min: 1,
                integer: true,
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-campaign-world-clock-maxMonthsPerTick"
            text={t('admin.hint.campaign-world-clock.maxMonthsPerTick')}
          />
          <span className="text-[10px] text-sky-300 block leading-snug">
            {t('admin.worldClock.maxMonthsPerTickEx', {
              months: cfg.maxMonthsPerTick,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.worldClock.tickSecondsLabel')}
          </span>
          <input
            type="number"
            min={1}
            data-testid="admin-world-clock-tick-seconds"
            value={cfg.tickSeconds}
            onChange={(e) =>
              updateWorldTimeField('tickSeconds', e.target.value, { min: 1 })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-campaign-world-clock-tickSeconds"
            text={t('admin.hint.campaign-world-clock.tickSeconds')}
          />
          <span className="text-[10px] text-sky-300 block leading-snug">
            {t('admin.worldClock.tickSecondsEx', {
              seconds: cfg.tickSeconds,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.worldClock.startYearLabel')}
          </span>
          <input
            type="number"
            min={1}
            step={1}
            data-testid="admin-world-clock-start-year"
            value={startYear}
            onChange={(e) =>
              updateWorldTimeField('startYear', e.target.value, {
                min: 1,
                integer: true,
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-campaign-world-clock-startYear"
            text={t('admin.hint.campaign-world-clock.startYear')}
          />
          <span
            data-testid="admin-world-clock-start-year-ex"
            className="text-[10px] text-sky-300 block leading-snug"
          >
            {t('admin.worldClock.startYearEx', {
              year1: startYear,
              year13: startYear + 1,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-w-0 sm:col-span-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.worldClock.pauseInBattleLabel')}
            </div>
            <div className="text-[11px] text-sky-300 leading-snug">
              {cfg.pauseInBattle
                ? t('admin.worldClock.pauseInBattleExOn')
                : t('admin.worldClock.pauseInBattleExOff')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-world-clock-pause-in-battle"
            checked={cfg.pauseInBattle}
            onChange={(e) =>
              adminUpdateConfig({
                worldTime: sanitizeWorldTimeConfig({
                  ...cfg,
                  pauseInBattle: e.target.checked,
                }),
              })
            }
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>
      </div>

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="admin-world-clock-confirm-dialog"
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-amber-500/50 bg-[#0D1420] p-4 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <div className="text-sm font-bold text-slate-100">
                {t('admin.worldClock.confirmTitle')}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('admin.worldClock.confirmQuestion', {
                  preset: pendingPresetName,
                  seconds: effectiveDraftSeconds,
                })}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="admin-world-clock-confirm-cancel"
                onClick={() => setConfirmOpen(false)}
                className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t('admin.worldClock.confirmCancel')}
              </button>
              <button
                type="button"
                data-testid="admin-world-clock-confirm-ok"
                onClick={() => {
                  setWorldMonthSeconds(effectiveDraftSeconds);
                  setConfirmOpen(false);
                  onFlash?.(
                    t('admin.worldClock.appliedFlash', {
                      preset: pendingPresetName,
                      seconds: effectiveDraftSeconds,
                    })
                  );
                }}
                className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {t('admin.worldClock.confirmOk')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
