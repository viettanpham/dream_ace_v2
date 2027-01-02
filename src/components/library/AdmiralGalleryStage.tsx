import { ChevronLeft, ChevronRight, Maximize2, Pause, Play } from 'lucide-react';
import { useRef } from 'react';
import { useI18n } from '../../i18n';
import { VIEWER_INTERVAL_OPTIONS, type ViewerIntervalSec } from './FullscreenViewer';
import type { VerifiedGalleryItem } from './PilotGalleryTab';

export interface AdmiralGalleryStageProps {
  name: string;
  item: VerifiedGalleryItem;
  index: number;
  total: number;
  broken: boolean;
  autoSlide: boolean;
  intervalSec: ViewerIntervalSec;
  onStep: (delta: number) => void;
  onBroken: (url: string) => void;
  onOpenFullscreen: () => void;
  onToggleAutoSlide: () => void;
  onChangeInterval: (sec: ViewerIntervalSec) => void;
}

/** Large picture of the selected admiral: arrows, swipe, auto-slide and fullscreen. */
export function AdmiralGalleryStage({
  name,
  item,
  index,
  total,
  broken,
  autoSlide,
  intervalSec,
  onStep,
  onBroken,
  onOpenFullscreen,
  onToggleAutoSlide,
  onChangeInterval,
}: AdmiralGalleryStageProps) {
  const { t } = useI18n();
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastSwipeAtRef = useRef(0);
  const autoSlideLabel = autoSlide
    ? t('library.autoSlide.pause')
    : t('library.autoSlide.play');
  const arrowClass =
    'absolute top-1/2 -translate-y-1/2 z-20 h-11 w-11 lg:h-9 lg:w-9 rounded-full border border-slate-700/80 bg-slate-950/80 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer';

  return (
    <div
      data-testid="admiral-stage"
      onTouchStart={(e) => {
        swipeStartRef.current =
          e.touches.length === 1
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
            : null;
      }}
      onTouchEnd={(e) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        if (!start || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          lastSwipeAtRef.current = Date.now();
          onStep(dx < 0 ? 1 : -1);
        }
      }}
      className="relative w-full h-[45vh] min-h-[240px] max-h-[420px] lg:h-[50vh] lg:max-h-[620px] overflow-hidden bg-slate-950 select-none"
    >
      {broken ? (
        <div
          data-testid="admiral-stage-broken"
          className="w-full h-full flex flex-col items-center justify-center gap-2 text-center p-6"
        >
          <span className="font-display text-2xl font-bold uppercase tracking-wider text-slate-200">
            {name}
          </span>
          <span className="text-xs text-slate-400">{t('library.noImages')}</span>
        </div>
      ) : (
        <>
          <img
            src={item.fullUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none"
          />
          <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />
          <button
            type="button"
            data-testid="admiral-stage-open"
            aria-label={t('library.fullscreen')}
            onClick={() => {
              if (Date.now() - lastSwipeAtRef.current < 300) return;
              onOpenFullscreen();
            }}
            className="absolute inset-0 z-10 flex items-center justify-center cursor-zoom-in"
          >
            <img
              src={item.fullUrl}
              alt={`${name} ${item.image.assetId}`}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => onBroken(item.fullUrl)}
              data-testid="admiral-stage-image"
              className="max-w-full max-h-full object-contain"
            />
          </button>
        </>
      )}

      <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5">
        <span
          data-testid="admiral-stage-counter"
          className="px-2 py-1 rounded bg-slate-950/80 border border-slate-700/80 font-mono-nums text-xs text-slate-200 whitespace-nowrap"
        >
          {index + 1} / {total}
        </span>
        {total > 1 && (
          <>
            <button
              type="button"
              data-testid="admiral-stage-autoslide"
              aria-pressed={autoSlide}
              aria-label={autoSlideLabel}
              title={autoSlideLabel}
              onClick={onToggleAutoSlide}
              className={`h-11 lg:h-7 px-2 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                autoSlide
                  ? 'border-amber-400/60 bg-slate-950/85 text-amber-200'
                  : 'border-slate-700/80 bg-slate-950/80 text-slate-300 hover:bg-slate-900'
              }`}
            >
              {autoSlide ? (
                <Pause className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {autoSlide ? t('library.autoSlide.on') : t('library.autoSlide.off')}
              </span>
            </button>
            <select
              data-testid="admiral-stage-interval"
              aria-label={t('library.viewer.intervalAria')}
              value={intervalSec}
              onChange={(e) => {
                const sec = Number(e.target.value) as ViewerIntervalSec;
                if (VIEWER_INTERVAL_OPTIONS.includes(sec)) onChangeInterval(sec);
              }}
              className="hidden lg:block h-7 px-1.5 rounded border border-slate-700/80 bg-slate-950/85 text-slate-200 font-mono-nums text-[11px] cursor-pointer"
            >
              {VIEWER_INTERVAL_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {t('library.viewer.intervalSec', { sec })}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      <button
        type="button"
        data-testid="admiral-stage-fullscreen"
        onClick={onOpenFullscreen}
        className="absolute top-2 right-2 z-20 h-11 lg:h-8 px-2.5 rounded border border-slate-700/80 bg-slate-950/85 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t('library.fullscreen')}</span>
      </button>

      {total > 1 && (
        <>
          <button
            type="button"
            data-testid="admiral-stage-prev"
            aria-label={t('library.prevImage')}
            onClick={() => onStep(-1)}
            className={`${arrowClass} left-2`}
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="admiral-stage-next"
            aria-label={t('library.nextImage')}
            onClick={() => onStep(1)}
            className={`${arrowClass} right-2`}
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
