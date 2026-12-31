import { useEffect, useMemo, useRef, useState } from 'react';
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

// Quadratic Bézier path from lower-left (40,180) via (180,30) to base at upper-right (340,50)
const PATH_VIEW_W = 380;
const PATH_VIEW_H = 220;
const P0 = { x: 40, y: 180 };
const P1 = { x: 180, y: 30 };
const P2 = { x: 340, y: 50 };
const FLIGHT_PATH_D = `M ${P0.x} ${P0.y} Q ${P1.x} ${P1.y} ${P2.x} ${P2.y}`;

export function getLoadingStageIndex(progressPct: number): 0 | 1 | 2 | 3 {
  if (progressPct < 25) return 0;
  if (progressPct < 60) return 1;
  if (progressPct < 85) return 2;
  return 3;
}

function getBezierPointAndAngle(t: number): { x: number; y: number; angleDeg: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const inv = 1 - clamped;
  const x = inv * inv * P0.x + 2 * inv * clamped * P1.x + clamped * clamped * P2.x;
  const y = inv * inv * P0.y + 2 * inv * clamped * P1.y + clamped * clamped * P2.y;
  const dx = 2 * inv * (P1.x - P0.x) + 2 * clamped * (P2.x - P1.x);
  const dy = 2 * inv * (P1.y - P0.y) + 2 * clamped * (P2.y - P1.y);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

const STAGE_KEYS = [
  'loading.stage1',
  'loading.stage2',
  'loading.stage3',
  'loading.stage4',
] as const;

export function CampaignLoadingOverlay() {
  const { lang, t } = useI18n();
  const worldCatchUp = useGameStore((s) => s.worldCatchUp);
  const activeGearId = useGameStore((s) => s.pilot.activeGearId);
  const [, , resolvedPerf] = usePerfMode();

  const isStill = useMemo(
    () => resolvedPerf === 'low' || getEnvPrefersReducedMotion(),
    [resolvedPerf]
  );

  const isActive = Boolean(worldCatchUp && worldCatchUp.active);
  const hasCatchUpDays = Boolean(worldCatchUp && worldCatchUp.totalDays > 0);
  const progressRatio = !worldCatchUp
    ? 0
    : hasCatchUpDays
      ? Math.max(0, Math.min(1, worldCatchUp.doneDays / worldCatchUp.totalDays))
      : worldCatchUp.phase === 'exiting'
        ? 1
        : 0.65;
  const progressPct = Math.round(progressRatio * 100);
  const rawStage = getLoadingStageIndex(progressPct);

  // Monotonic stage text that changes at most once per second while loading
  const maxStageRef = useRef<0 | 1 | 2 | 3>(0);
  const lastStageChangeMsRef = useRef<number>(0);
  const [displayedStage, setDisplayedStage] = useState<0 | 1 | 2 | 3>(rawStage);

  useEffect(() => {
    if (!isActive) {
      maxStageRef.current = 0;
      lastStageChangeMsRef.current = 0;
      setDisplayedStage(0);
      return;
    }
    if (rawStage <= maxStageRef.current) return;
    const now = Date.now();
    if (lastStageChangeMsRef.current === 0 || now - lastStageChangeMsRef.current >= 1000) {
      maxStageRef.current = rawStage;
      lastStageChangeMsRef.current = now;
      setDisplayedStage(rawStage);
      return;
    }
    const waitMs = Math.max(0, 1000 - (now - lastStageChangeMsRef.current));
    const timer = window.setTimeout(() => {
      if (rawStage > maxStageRef.current) {
        maxStageRef.current = rawStage;
        lastStageChangeMsRef.current = Date.now();
        setDisplayedStage(rawStage);
      }
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [isActive, rawStage]);

  // If the first render already starts at a higher progress stage, show it immediately without going back
  const effectiveStage: 0 | 1 | 2 | 3 =
    !hasCatchUpDays
      ? 0
      : rawStage > maxStageRef.current && lastStageChangeMsRef.current === 0
        ? rawStage
        : displayedStage;

  useEffect(() => {
    if (isActive && hasCatchUpDays && lastStageChangeMsRef.current === 0) {
      maxStageRef.current = rawStage;
      lastStageChangeMsRef.current = Date.now();
      setDisplayedStage(rawStage);
    }
  }, [isActive, hasCatchUpDays, rawStage]);

  if (!worldCatchUp || !worldCatchUp.active) {
    return null;
  }

  // Subtle non-blocking top line when returning to an already-open tab after a long absence
  if (worldCatchUp.mode === 'banner') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="world-catchup-banner"
        className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-[70] w-[min(92vw,24rem)] px-3.5 py-2 rounded-lg border border-sky-500/45 bg-[#080E18]/92 shadow-lg"
      >
        <div className="text-xs text-sky-100 font-medium truncate">
          {t('loading.banner')}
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
    ? t(STAGE_KEYS[effectiveStage])
    : t('loading.enteringCampaign');

  const shipPos = getBezierPointAndAngle(progressRatio);
  const shipLeftPct = (shipPos.x / PATH_VIEW_W) * 100;
  const shipTopPct = (shipPos.y / PATH_VIEW_H) * 100;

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

      {/* Curved flight trajectory from lower-left toward base planet at upper-right */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-md">
        <div className="relative w-full aspect-[380/220] max-w-[380px]">
          <svg
            viewBox={`0 0 ${PATH_VIEW_W} ${PATH_VIEW_H}`}
            className="absolute inset-0 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            {/* Unflown route */}
            <path
              d={FLIGHT_PATH_D}
              fill="none"
              stroke="rgba(148, 163, 184, 0.28)"
              strokeWidth="2.5"
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
            {/* Flown bright route */}
            <path
              d={FLIGHT_PATH_D}
              fill="none"
              pathLength={1}
              stroke="rgba(56, 189, 248, 0.95)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0.01, progressRatio)} 1`}
              style={
                isStill
                  ? undefined
                  : { transition: 'stroke-dasharray 280ms ease-out' }
              }
            />
            {/* Origin beacon */}
            <circle cx={P0.x} cy={P0.y} r="4" fill="#38bdf8" opacity="0.85" />
            {/* Destination base planet at upper right */}
            <g transform={`translate(${P2.x}, ${P2.y})`}>
              <circle r="22" fill="rgba(56, 189, 248, 0.14)" />
              <circle
                r="14"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <ellipse
                rx="22"
                ry="5"
                transform="rotate(-18)"
                fill="none"
                stroke="rgba(251, 191, 36, 0.7)"
                strokeWidth="1.5"
              />
              <circle cx="-4" cy="-3" r="3" fill="rgba(56, 189, 248, 0.55)" />
            </g>
          </svg>

          {/* Moving ship anchored via CSS transform only */}
          <div
            data-testid="campaign-loading-ship"
            className="absolute left-0 top-0 pointer-events-none"
            style={{
              width: '100%',
              height: '100%',
              transform: `translate(${shipLeftPct}%, ${shipTopPct}%)`,
              transition: isStill ? 'none' : 'transform 280ms ease-out',
            }}
          >
            <div
              className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
              style={{
                transform: `translate(-50%, -50%) rotate(${shipPos.angleDeg.toFixed(1)}deg)`,
              }}
            >
              <FighterSvg
                classId={shipClassId}
                side="ally"
                facing="right"
                size="md"
                className="w-16 h-16 sm:w-20 sm:h-20"
              />
            </div>
          </div>
        </div>

        {/* Ship class caption */}
        <div className="mt-1 text-center">
          <div className="font-display text-sm tracking-[0.2em] uppercase text-sky-300/90">
            {getClassCode(lang, shipClassId)} · {getClassName(lang, shipClassId)}
          </div>
        </div>

        {/* Milestone status line + thin progress bar (no digits) */}
        <div className="mt-4 w-full max-w-xs space-y-2.5 text-center">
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
            className="h-1.5 w-full rounded-full bg-slate-800/90 border border-slate-700/80 overflow-hidden"
          >
            <div
              className="h-full w-full bg-gradient-to-r from-sky-500 via-sky-300 to-amber-300 origin-left transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
