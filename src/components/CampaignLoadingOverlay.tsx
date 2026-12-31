import { useMemo } from 'react';
import { getClassCode, getClassName, useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import { getEnvPrefersReducedMotion, usePerfMode } from '../utils/perfPrefs';
import { FighterSvg } from './FighterSvg';

interface StarDot {
  id: number;
  xPct: number;
  yPct: number;
  sizePx: number;
  opacity: number;
}

function buildStarLayer(count: number, seed: number): StarDot[] {
  const dots: StarDot[] = [];
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = 0; i < count; i++) {
    dots.push({
      id: i,
      xPct: Math.round(next() * 990) / 10,
      yPct: Math.round(next() * 980) / 10,
      sizePx: next() > 0.78 ? 2.5 : next() > 0.35 ? 1.8 : 1.2,
      opacity: Math.round((0.28 + next() * 0.65) * 100) / 100,
    });
  }
  return dots;
}

const FAR_STARS = buildStarLayer(36, 1337);
const NEAR_STARS = buildStarLayer(22, 4242);

export function CampaignLoadingOverlay() {
  const { lang, t } = useI18n();
  const worldCatchUp = useGameStore((s) => s.worldCatchUp);
  const activeGearId = useGameStore((s) => s.pilot.activeGearId);
  const [, , resolvedPerf] = usePerfMode();

  const isStill = useMemo(
    () => resolvedPerf === 'low' || getEnvPrefersReducedMotion(),
    [resolvedPerf]
  );

  if (!worldCatchUp || !worldCatchUp.active) {
    return null;
  }

  const hasCatchUpDays = worldCatchUp.totalDays > 0;
  const progressRatio = hasCatchUpDays
    ? Math.max(0, Math.min(1, worldCatchUp.doneDays / worldCatchUp.totalDays))
    : worldCatchUp.phase === 'exiting'
      ? 1
      : 0.65;
  const progressPct = Math.round(progressRatio * 100);

  // Subtle non-blocking top line when returning to an already-open tab after a long absence
  if (worldCatchUp.mode === 'banner') {
    const daysLeft = Math.max(1, worldCatchUp.remainingDays);
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="world-catchup-banner"
        className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-[70] w-[min(92vw,24rem)] px-3.5 py-2 rounded-lg border border-sky-500/45 bg-[#080E18]/92 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 text-xs text-sky-100 font-medium">
          <span className="truncate">
            {t('loading.updatingWorld', { days: daysLeft })}
          </span>
          {hasCatchUpDays && (
            <span className="font-mono-nums text-[11px] text-sky-300 shrink-0">
              {worldCatchUp.doneDays}/{worldCatchUp.totalDays}
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={t('loading.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          className="mt-1.5 h-1 w-full rounded-full bg-slate-800 overflow-hidden"
        >
          <div
            className="h-full w-full bg-sky-400 origin-left transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>
    );
  }

  const shipClassId = worldCatchUp.classId ?? activeGearId ?? 'striker';
  const isExiting = worldCatchUp.phase === 'exiting';
  const statusText = hasCatchUpDays
    ? t('loading.updatingWorld', {
        days: Math.max(0, worldCatchUp.remainingDays),
      })
    : t('loading.enteringCampaign');

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="campaign-loading-overlay"
      data-phase={worldCatchUp.phase}
      data-still={isStill ? 'true' : 'false'}
      data-reduced-motion={isStill ? 'true' : undefined}
      className={`fixed inset-0 z-[90] overflow-hidden bg-[#050911] flex flex-col items-center justify-center px-6 select-none ${
        isExiting ? 'anim-loading-overlay-exit' : ''
      }`}
    >
      {/* Moving starfield — 2 parallax strips, transform-only CSS */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className={`absolute inset-y-0 left-0 w-[200%] flex ${
            isStill ? '' : 'anim-loading-stars-slow'
          }`}
        >
          {[0, 1].map((copy) => (
            <div key={copy} className="relative w-1/2 h-full">
              {FAR_STARS.map((dot) => (
                <span
                  key={dot.id}
                  className="absolute rounded-full bg-slate-200"
                  style={{
                    left: `${dot.xPct}%`,
                    top: `${dot.yPct}%`,
                    width: `${dot.sizePx}px`,
                    height: `${dot.sizePx}px`,
                    opacity: dot.opacity,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div
          className={`absolute inset-y-0 left-0 w-[200%] flex ${
            isStill ? '' : 'anim-loading-stars-fast'
          }`}
        >
          {[0, 1].map((copy) => (
            <div key={copy} className="relative w-1/2 h-full">
              {NEAR_STARS.map((dot) => (
                <span
                  key={dot.id}
                  className="absolute rounded-full bg-sky-200"
                  style={{
                    left: `${dot.xPct}%`,
                    top: `${dot.yPct}%`,
                    width: `${dot.sizePx * 3.5}px`,
                    height: `${Math.max(1, dot.sizePx * 0.7)}px`,
                    opacity: dot.opacity * 0.75,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Flying ship + engine trail */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-md">
        <div
          data-testid="campaign-loading-ship"
          className={`relative flex items-center justify-center ${
            isExiting
              ? isStill
                ? ''
                : 'anim-loading-ship-exit'
              : isStill
                ? ''
                : 'anim-loading-ship-drift'
          }`}
        >
          {/* Engine exhaust trail behind ship (left of right-facing fighter) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-[62%] top-1/2 -translate-y-1/2 flex flex-col items-end gap-1.5 origin-right ${
              isStill ? '' : 'anim-loading-trail'
            }`}
          >
            <span
              className="block h-[3px] w-24 sm:w-32 rounded-full"
              style={{
                background:
                  'linear-gradient(to left, rgba(56, 189, 248, 0.9), rgba(56, 189, 248, 0.25) 55%, transparent)',
              }}
            />
            <span
              className="block h-[5px] w-32 sm:w-44 rounded-full"
              style={{
                background:
                  'linear-gradient(to left, rgba(224, 242, 254, 0.95), rgba(56, 189, 248, 0.5) 45%, transparent)',
              }}
            />
            <span
              className="block h-[3px] w-20 sm:w-28 rounded-full"
              style={{
                background:
                  'linear-gradient(to left, rgba(245, 158, 11, 0.75), rgba(56, 189, 248, 0.2) 55%, transparent)',
              }}
            />
          </div>

          <FighterSvg
            classId={shipClassId}
            side="ally"
            facing="right"
            size="lg"
            className="w-40 h-40 sm:w-52 sm:h-52"
          />
        </div>

        {/* Ship class caption */}
        <div className="mt-2 text-center">
          <div className="font-display text-sm tracking-[0.2em] uppercase text-sky-300/90">
            {getClassCode(lang, shipClassId)} · {getClassName(lang, shipClassId)}
          </div>
        </div>

        {/* Status line + real progress bar */}
        <div className="mt-5 w-full max-w-xs space-y-2.5 text-center">
          <p
            data-testid="campaign-loading-status"
            className="text-sm font-semibold text-slate-100 tracking-wide"
          >
            {statusText}
          </p>

          <div
            role="progressbar"
            data-testid="campaign-loading-progress"
            aria-label={t('loading.progressLabel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="h-2 w-full rounded-full bg-slate-800/90 border border-slate-700/80 overflow-hidden"
          >
            <div
              className="h-full w-full bg-gradient-to-r from-sky-500 via-sky-300 to-amber-300 origin-left transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>

          {hasCatchUpDays && (
            <div className="flex items-center justify-between text-[11px] font-mono-nums text-slate-400">
              <span>
                {worldCatchUp.doneDays} / {worldCatchUp.totalDays}
              </span>
              <span>{progressPct}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
