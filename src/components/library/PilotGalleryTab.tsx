import { BtnIcon } from '../BtnIcon';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChannelReleaseEntry, PilotGalleryImage } from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';
import { PilotThumbImage, getImageThumbFallbackUrls } from './PilotThumbImage';

export interface VerifiedGalleryItem {
  image: PilotGalleryImage;
  fullUrl: string;
  cardUrl: string;
}

interface PilotGalleryTabProps {
  release: ChannelReleaseEntry | null;
  images: VerifiedGalleryItem[];
  activeAssetId: string | null;
  isMobile?: boolean;
  emptyText?: string;
  accentColor?: string;
  onSelectImage: (assetId: string) => void;
}

export function PilotGalleryTab({
  release,
  images,
  activeAssetId,
  isMobile = false,
  emptyText,
  accentColor,
  onSelectImage,
}: PilotGalleryTabProps) {
  const { t } = useI18n();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const testPrefix = isMobile ? 'gallery-mobile' : 'gallery';

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of images) {
      const cat = item.image.category || 'other';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return counts;
  }, [images]);

  const activeFilter =
    categoryFilter === 'all' || categoryCounts.has(categoryFilter)
      ? categoryFilter
      : 'all';

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return images;
    return images.filter((item) => (item.image.category || 'other') === activeFilter);
  }, [images, activeFilter]);

  const thumbRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!activeAssetId) return;
    const btn = thumbRefs.current[activeAssetId];
    btn?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [activeAssetId, filtered.length]);

  if (images.length === 0) {
    return (
      <div
        data-testid={`${testPrefix}-empty-state`}
        className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 text-xs text-slate-400"
      >
        {emptyText ?? t('library.noImages')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className={
          isMobile
            ? 'flex flex-nowrap items-center gap-1.5 overflow-x-auto max-w-full pb-0.5'
            : 'flex flex-wrap items-center gap-1.5'
        }
      >
        <button data-tone="see"
          type="button"
          data-testid={`${testPrefix}-chip-all`}
          onClick={() => setCategoryFilter('all')}
          style={
            activeFilter === 'all' && accentColor
              ? {
                  color: accentColor,
                  borderColor: accentColor,
                  backgroundColor: `${accentColor}1F`,
                }
              : undefined
          }
          className={`rounded text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
            isMobile ? 'min-h-[44px] px-3' : 'px-2.5 py-1'
          } ${
            activeFilter === 'all'
              ? accentColor
                ? ''
                : 'bg-amber-500/20 text-amber-200 border-amber-400/60'
              : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
          }`}
        ><BtnIcon n="list" gap />
          <span>{t('library.filterAll')}</span>{' '}
          <span className="font-mono-nums opacity-80">{images.length}</span>
        </button>

        {Array.from(categoryCounts.entries()).map(([cat, count]) => (
          <button
            key={cat}
            type="button"
            data-testid={`${testPrefix}-chip-${cat}`}
            onClick={() => setCategoryFilter(cat)}
            style={
              activeFilter === cat && accentColor
                ? {
                    color: accentColor,
                    borderColor: accentColor,
                    backgroundColor: `${accentColor}1F`,
                  }
                : undefined
            }
            className={`rounded text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
              isMobile ? 'min-h-[44px] px-3' : 'px-2.5 py-1'
            } ${
              activeFilter === cat
                ? accentColor
                  ? ''
                  : 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            <span>{cat}</span>{' '}
            <span className="font-mono-nums opacity-80">{count}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400">
          {t('library.gallery.empty')}
        </div>
      ) : (
        <div
          data-testid={`${testPrefix}-grid`}
          className="grid grid-cols-3 gap-2"
        >
          {filtered.map((item) => {
            const isSelected = activeAssetId === item.image.assetId;
            const urls = getImageThumbFallbackUrls(release, item.image);

            return (
              <button
                key={item.image.assetId}
                ref={(el) => {
                  thumbRefs.current[item.image.assetId] = el;
                }}
                type="button"
                data-testid={`${testPrefix}-thumb-${item.image.assetId}`}
                onClick={() => onSelectImage(item.image.assetId)}
                style={
                  isSelected && accentColor
                    ? {
                        borderColor: accentColor,
                        boxShadow: `0 0 0 2px ${accentColor}`,
                      }
                    : undefined
                }
                className={`aspect-[4/5] w-full rounded-md overflow-hidden border transition-all cursor-pointer ${
                  isSelected
                    ? accentColor
                      ? ''
                      : 'ring-2 ring-amber-400 border-amber-400'
                    : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <PilotThumbImage
                  urls={urls}
                  alt={item.image.assetId}
                  code={item.image.assetId}
                  containerClassName="w-full h-full bg-slate-900 flex items-center justify-center"
                  imgClassName="w-full h-full object-cover"
                  showCodeFallback={false}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
