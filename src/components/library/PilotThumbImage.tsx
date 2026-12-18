import { useCallback, useEffect, useState } from 'react';
import {
  getContentSourceChoice,
  imageUrl,
  loadPilotLibrary,
  readPilotLibrarySnapshot,
  type ChannelReleaseEntry,
  type PilotGalleryImage,
  type PilotLibraryEntry,
  type PilotLibrarySnapshot,
  type RosterLibraryEntry,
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

export function getRosterThumbFallbackUrls(
  release: ChannelReleaseEntry | null,
  entry: Pick<RosterLibraryEntry, 'images'>,
): string[] {
  if (!release) return [];
  for (const img of entry.images) {
    const urls = getImageThumbFallbackUrls(release, img);
    if (urls.length > 0) return urls;
  }
  return [];
}

export function NeutralSilhouetteIcon({ className = 'w-8 h-8 text-slate-500' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="22" r="11" fill="currentColor" opacity="0.7" />
      <path
        d="M14 54c0-9.941 8.059-18 18-18s18 8.059 18 18"
        fill="currentColor"
        opacity="0.55"
      />
    </svg>
  );
}

export interface PilotThumbImageProps {
  urls: string[];
  alt: string;
  code?: string;
  accentColor?: string;
  containerClassName?: string;
  imgClassName?: string;
  showCodeFallback?: boolean;
  fallbackMode?: 'code' | 'silhouette';
  emptyBadge?: string;
}

export function PilotThumbImage({
  urls,
  alt,
  code = '',
  accentColor = '#94A3B8',
  containerClassName = 'w-14 h-14 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center',
  imgClassName = 'w-full h-full object-cover',
  showCodeFallback = true,
  fallbackMode = 'code',
  emptyBadge,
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
      className={`relative ${containerClassName}`}
      style={{
        backgroundColor: showImage || fallbackMode === 'silhouette' ? undefined : `${accentColor}1A`,
      }}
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
      ) : fallbackMode === 'silhouette' ? (
        <div
          data-testid="roster-thumb-silhouette"
          className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-800/70 to-slate-950/90 text-slate-500"
        >
          <NeutralSilhouetteIcon className="w-7 h-7 text-slate-500/80" />
          {emptyBadge && (
            <span className="mt-0.5 px-1 py-0.5 rounded bg-slate-950/85 border border-slate-700/70 text-[9px] leading-none font-medium text-slate-300 whitespace-nowrap">
              {emptyBadge}
            </span>
          )}
        </div>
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

export function useRosterThumbLookup(): (charId: string) => string[] {
  const [snap, setSnap] = useState<PilotLibrarySnapshot | null>(() =>
    readPilotLibrarySnapshot()
  );

  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    let cancelled = false;
    void loadPilotLibrary(getContentSourceChoice()).then((res) => {
      if (cancelled) return;
      if (res.library && res.release) {
        setSnap({
          release: res.release,
          library: res.library,
          savedAt: Date.now(),
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return useCallback(
    (charId: string) => {
      if (!snap?.library?.roster || !snap.release) return [];
      const found = snap.library.roster.find((r) => r.id === charId);
      return found ? getRosterThumbFallbackUrls(snap.release, found) : [];
    },
    [snap]
  );
}
