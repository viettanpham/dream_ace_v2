import { useEffect, useState } from 'react';
import {
  imageUrl,
  type ChannelReleaseEntry,
  type PilotGalleryImage,
  type PilotLibraryEntry,
} from '../../engine/pilotLibrary';

export function getImageThumbFallbackUrls(
  release: ChannelReleaseEntry | null,
  img: PilotGalleryImage | null | undefined,
): string[] {
  if (!release || !img) return [];
  const fullUrl = imageUrl(release, img, 'full');
  if (!fullUrl) return [];
  const sqUrl = imageUrl(release, img, 'square');
  const cardUrl = imageUrl(release, img, 'card');
  const chain = [sqUrl, cardUrl, fullUrl].filter((u): u is string => Boolean(u));
  const deduped: string[] = [];
  for (const u of chain) {
    if (!deduped.includes(u)) deduped.push(u);
  }
  return deduped;
}

export function getPilotThumbFallbackUrls(
  release: ChannelReleaseEntry | null,
  pilot: PilotLibraryEntry,
): string[] {
  if (!release) return [];
  for (const img of pilot.images) {
    const urls = getImageThumbFallbackUrls(release, img);
    if (urls.length > 0) return urls;
  }
  return [];
}

export interface PilotThumbImageProps {
  urls: string[];
  alt: string;
  code?: string;
  accentColor?: string;
  containerClassName?: string;
  imgClassName?: string;
  showCodeFallback?: boolean;
}

export function PilotThumbImage({
  urls,
  alt,
  code = '',
  accentColor = '#94A3B8',
  containerClassName = 'w-14 h-14 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center',
  imgClassName = 'w-full h-full object-cover',
  showCodeFallback = true,
}: PilotThumbImageProps) {
  const urlsKey = urls.join('|');
  const [attemptIdx, setAttemptIdx] = useState(0);

  useEffect(() => {
    setAttemptIdx(0);
  }, [urlsKey]);

  const activeSrc = attemptIdx < urls.length ? urls[attemptIdx] : null;
  const showImage = Boolean(activeSrc);

  return (
    <div
      className={containerClassName}
      style={{ backgroundColor: showImage ? undefined : `${accentColor}1A` }}
    >
      {showImage ? (
        <img
          src={activeSrc!}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setAttemptIdx((i) => i + 1)}
          className={imgClassName}
        />
      ) : (
        <span
          data-testid={showCodeFallback ? 'pilot-thumb-code-tile' : undefined}
          className="font-mono-nums text-xs font-bold px-1 text-center truncate"
          style={{ color: accentColor }}
        >
          {code || alt.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
}
