import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PilotGalleryImage } from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';

export interface FullscreenImageItem {
  image: PilotGalleryImage;
  fullUrl: string;
  cardUrl: string;
}

export interface FullscreenViewerProps {
  open: boolean;
  pilotName: string;
  images: readonly FullscreenImageItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

function padTwo(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export function FullscreenViewer({
  open,
  pilotName,
  images,
  activeIndex,
  onSelectIndex,
  onClose,
}: FullscreenViewerProps) {
  const { t } = useI18n();
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeIndex =
    images.length > 0
      ? Math.max(0, Math.min(images.length - 1, activeIndex))
      : -1;
  const current = safeIndex >= 0 ? images[safeIndex] : null;

  useEffect(() => {
    setBrokenUrl(null);
  }, [current?.fullUrl]);

  useEffect(() => {
    if (!open || safeIndex < 0) return;
    const btn = thumbRefs.current[safeIndex];
    btn?.scrollIntoView?.({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [open, safeIndex]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        if (images.length <= 1) return;
        e.preventDefault();
        e.stopPropagation();
        const prev = (safeIndex - 1 + images.length) % images.length;
        onSelectIndex(prev);
      } else if (e.key === 'ArrowRight') {
        if (images.length <= 1) return;
        e.preventDefault();
        e.stopPropagation();
        const next = (safeIndex + 1) % images.length;
        onSelectIndex(next);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, safeIndex, images.length, onClose, onSelectIndex]);

  if (!open || !current) return null;

  const counterText = `${padTwo(safeIndex + 1)} / ${padTwo(images.length)}`;
  const isBroken = brokenUrl === current.fullUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pilotName}
      data-testid="library-fullscreen-viewer"
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 select-none overflow-hidden"
    >
      {/* Top bar */}
      <div className="relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-b from-black/85 via-black/50 to-transparent">
        <div
          data-testid="fullscreen-counter"
          className="min-w-0 flex items-center gap-2.5 text-sm text-slate-100"
        >
          <span className="font-mono-nums font-bold px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700/80 text-xs shrink-0">
            {counterText}
          </span>
          <span className="font-display text-xl font-bold uppercase tracking-wide truncate">
            {pilotName}
          </span>
          {current.image.category && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="text-xs text-slate-300 shrink-0">
                {current.image.category}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          data-testid="fullscreen-close-btn"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg border border-slate-700/85 bg-slate-900/90 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <X className="w-4 h-4" />
          <span>{t('library.close')}</span>
        </button>
      </div>

      {/* Main full-image stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {!isBroken ? (
          <>
            <img
              src={current.fullUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />
            <img
              src={current.fullUrl}
              alt={`${pilotName} ${current.image.assetId}`}
              referrerPolicy="no-referrer"
              onError={() => setBrokenUrl(current.fullUrl)}
              data-testid="fullscreen-stage-image"
              className="relative z-10 max-w-full max-h-full object-contain"
            />
          </>
        ) : (
          <div className="relative z-10 text-center p-6">
            <p className="font-display text-3xl font-bold uppercase text-slate-200">
              {pilotName}
            </p>
            <p className="text-xs text-slate-400 mt-1">{t('library.noImages')}</p>
          </div>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label={t('library.prevImage')}
              data-testid="fullscreen-prev-btn"
              onClick={() =>
                onSelectIndex((safeIndex - 1 + images.length) % images.length)
              }
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label={t('library.nextImage')}
              data-testid="fullscreen-next-btn"
              onClick={() => onSelectIndex((safeIndex + 1) % images.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom thumbnail strip */}
      <div className="relative z-20 shrink-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 py-2.5 border-t border-slate-800/70">
        <div className="flex items-center gap-2 overflow-x-auto py-0.5 px-1">
          {images.map((item, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={item.image.assetId}
                ref={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`fullscreen-thumb-${idx}`}
                onClick={() => onSelectIndex(idx)}
                className={`w-[44px] h-[56px] min-w-[44px] min-h-[44px] shrink-0 rounded overflow-hidden border transition-all cursor-pointer ${
                  active
                    ? 'ring-2 ring-amber-400 border-amber-400'
                    : 'border-slate-800 hover:border-slate-500 opacity-80 hover:opacity-100'
                }`}
              >
                <img
                  src={item.cardUrl}
                  alt={item.image.assetId}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
