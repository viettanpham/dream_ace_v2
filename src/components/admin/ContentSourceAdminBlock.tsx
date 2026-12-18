import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  extractUrlFolderBase,
  getContentSourceChoice,
  isValidHttpUrl,
  loadChannel,
  loadPilotLibrary,
  readPilotLibrarySnapshot,
  setContentSourceChoice,
  triggerPilotLibraryReload,
  type ChannelReleaseEntry,
  type ContentChannelData,
  type ContentSourceChoice,
  type FetchLike,
  type PilotLibrarySnapshot,
} from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';
import { AdminFieldHint } from './AdminFieldHint';

export interface ContentSourceAdminBlockProps {
  onFlash?: (msg: string) => void;
  fetchFn?: FetchLike;
}

export interface MergedChannelRelease extends ChannelReleaseEntry {
  sourceChannel?: 'stable' | 'preview';
}

function getReleaseCounts(
  entry: ChannelReleaseEntry | null | undefined,
  snapshot: PilotLibrarySnapshot | null,
): { pilots: number; images: number; chapters: number } | null {
  const matchesSnapshot =
    snapshot &&
    entry &&
    snapshot.release.releaseTag === entry.releaseTag &&
    (entry.releaseTag !== 'url' ||
      !entry.releaseManifestUrl ||
      snapshot.release.releaseManifestUrl === entry.releaseManifestUrl);
  const counts = entry?.counts;
  const snapCounts = matchesSnapshot ? snapshot.library.counts : undefined;

  const pilots =
    typeof counts?.pilots === 'number'
      ? counts.pilots
      : typeof snapCounts?.pilots === 'number'
        ? snapCounts.pilots
        : undefined;
  const images =
    typeof counts?.images === 'number'
      ? counts.images
      : typeof counts?.verifiedImages === 'number'
        ? counts.verifiedImages
        : typeof snapCounts?.images === 'number'
          ? snapCounts.images
          : undefined;
  const chaptersFromSnap = matchesSnapshot
    ? snapshot.library.pilots.reduce(
        (acc, p) => acc + (p.story?.chapters.length ?? 0),
        0,
      )
    : undefined;
  const chapters =
    typeof counts?.chapters === 'number'
      ? counts.chapters
      : typeof counts?.stories === 'number'
        ? counts.stories
        : typeof snapCounts?.chapters === 'number'
          ? snapCounts.chapters
          : typeof chaptersFromSnap === 'number' && chaptersFromSnap > 0
            ? chaptersFromSnap
            : typeof snapCounts?.stories === 'number'
              ? snapCounts.stories
              : undefined;

  if (pilots === undefined && images === undefined && chapters === undefined) {
    return null;
  }
  return {
    pilots: pilots ?? 0,
    images: images ?? 0,
    chapters: chapters ?? 0,
  };
}

export function mergeChannelReleases(
  stable: ContentChannelData | null,
  preview: ContentChannelData | null,
): MergedChannelRelease[] {
  const rawList: MergedChannelRelease[] = [];
  if (stable) {
    rawList.push({ ...stable, sourceChannel: 'stable' });
    for (const h of stable.history) {
      rawList.push({ ...h, sourceChannel: 'stable' });
    }
  }
  if (preview) {
    rawList.push({ ...preview, sourceChannel: 'preview' });
    for (const h of preview.history) {
      rawList.push({ ...h, sourceChannel: 'preview' });
    }
  }

  const deduped = new Map<string, { item: MergedChannelRelease; order: number }>();
  let idx = 0;
  for (const item of rawList) {
    const existing = deduped.get(item.releaseTag);
    if (!existing) {
      deduped.set(item.releaseTag, { item, order: idx++ });
    } else {
      existing.item = {
        ...item,
        ...existing.item,
        date: existing.item.date || item.date,
        note: existing.item.note || item.note,
        counts: existing.item.counts ?? item.counts,
      };
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => {
      const da = a.item.date ?? '';
      const db = b.item.date ?? '';
      if (da !== db) return db.localeCompare(da);
      return a.order - b.order;
    })
    .map((x) => x.item);
}

function resolveReleaseFromChannels(
  choice: ContentSourceChoice,
  stable: ContentChannelData | null,
  preview: ContentChannelData | null,
  merged: readonly MergedChannelRelease[],
): ChannelReleaseEntry | null {
  if (choice.mode === 'auto') return stable ?? preview ?? null;
  if (choice.mode === 'preview') return preview ?? null;
  if (choice.mode === 'url') {
    if (!isValidHttpUrl(choice.url)) return null;
    const folderBase = extractUrlFolderBase(choice.url);
    return {
      releaseTag: 'url',
      releaseCommitSha: '',
      releaseManifestUrl: choice.url.trim(),
      releaseBaseUrl: folderBase,
      rawReleaseBaseUrl: folderBase,
    };
  }
  return merged.find((r) => r.releaseTag === choice.tag) ?? null;
}

export function ContentSourceAdminBlock({
  onFlash,
  fetchFn,
}: ContentSourceAdminBlockProps) {
  const { t } = useI18n();
  const initialChoice = useMemo(() => getContentSourceChoice(), []);
  const initialSnapshot = useMemo(() => readPilotLibrarySnapshot(), []);

  const [savedChoice, setSavedChoice] = useState<ContentSourceChoice>(initialChoice);
  const [draftMode, setDraftMode] = useState<'auto' | 'preview' | 'tag' | 'url'>(
    initialChoice.mode,
  );
  const [selectedTag, setSelectedTag] = useState<string>(
    initialChoice.mode === 'tag' ? initialChoice.tag : '',
  );
  const [manifestUrl, setManifestUrl] = useState<string>(
    initialChoice.mode === 'url' ? initialChoice.url : '',
  );

  const [stableChannel, setStableChannel] = useState<ContentChannelData | null>(null);
  const [previewChannel, setPreviewChannel] = useState<ContentChannelData | null>(null);
  const [snapshot, setSnapshot] = useState<PilotLibrarySnapshot | null>(initialSnapshot);
  const [channelsFailed, setChannelsFailed] = useState(false);
  const [urlCheckOk, setUrlCheckOk] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [checkTone, setCheckTone] = useState<'ok' | 'new' | 'err'>('ok');

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchBothChannels = useCallback(async () => {
    const [stableRes, previewRes] = await Promise.allSettled([
      loadChannel('stable', fetchFn),
      loadChannel('preview', fetchFn),
    ]);
    const nextStable = stableRes.status === 'fulfilled' ? stableRes.value : null;
    const nextPreview = previewRes.status === 'fulfilled' ? previewRes.value : null;
    return { nextStable, nextPreview };
  }, [fetchFn]);

  useEffect(() => {
    let cancelled = false;
    fetchBothChannels().then(({ nextStable, nextPreview }) => {
      if (cancelled || !mountedRef.current) return;
      setStableChannel(nextStable);
      setPreviewChannel(nextPreview);
      setChannelsFailed(!nextStable && !nextPreview);
      setSnapshot(readPilotLibrarySnapshot());
    });
    return () => {
      cancelled = true;
    };
  }, [fetchBothChannels]);

  const mergedReleases = useMemo(
    () => mergeChannelReleases(stableChannel, previewChannel),
    [stableChannel, previewChannel],
  );

  useEffect(() => {
    if (!selectedTag && mergedReleases.length > 0) {
      setSelectedTag(mergedReleases[0].releaseTag);
    }
  }, [selectedTag, mergedReleases]);

  const currentRelease = useMemo(() => {
    const fromChannels = resolveReleaseFromChannels(
      savedChoice,
      stableChannel,
      previewChannel,
      mergedReleases,
    );
    return fromChannels ?? snapshot?.release ?? null;
  }, [savedChoice, stableChannel, previewChannel, mergedReleases, snapshot]);

  const isStale = Boolean(
    (savedChoice.mode !== 'url' && channelsFailed && snapshot) ||
      (savedChoice.mode === 'url' && urlCheckOk === false && snapshot) ||
      snapshot?.library.stale,
  );

  const currentCounts = useMemo(
    () => getReleaseCounts(currentRelease, snapshot),
    [currentRelease, snapshot],
  );

  const currentSourceLabel =
    savedChoice.mode === 'preview'
      ? t('admin.systemSection.contentSource.modePreview')
      : savedChoice.mode === 'tag'
        ? t('admin.systemSection.contentSource.modeTag')
        : savedChoice.mode === 'url'
          ? t('admin.systemSection.contentSource.modeUrl')
          : t('admin.systemSection.contentSource.modeAuto');

  const draftChoice: ContentSourceChoice = useMemo(() => {
    if (draftMode === 'preview') return { mode: 'preview' };
    if (draftMode === 'url') {
      return { mode: 'url', url: manifestUrl.trim() };
    }
    if (draftMode === 'tag') {
      const tag = selectedTag.trim() || mergedReleases[0]?.releaseTag || '';
      return { mode: 'tag', tag };
    }
    return { mode: 'auto' };
  }, [draftMode, selectedTag, manifestUrl, mergedReleases]);

  const draftRelease = useMemo(
    () =>
      resolveReleaseFromChannels(
        draftChoice,
        stableChannel,
        previewChannel,
        mergedReleases,
      ),
    [draftChoice, stableChannel, previewChannel, mergedReleases],
  );

  const draftCounts = useMemo(
    () => getReleaseCounts(draftRelease, snapshot),
    [draftRelease, snapshot],
  );

  const liveDetail = useMemo(() => {
    const tag =
      (draftChoice.mode === 'url'
        ? draftRelease?.releaseBaseUrl ||
          draftChoice.url ||
          t('admin.systemSection.contentSource.modeUrl')
        : '') ||
      draftRelease?.releaseTag ||
      (draftChoice.mode === 'tag' ? draftChoice.tag : '') ||
      (draftMode === 'preview'
        ? t('admin.systemSection.contentSource.modePreview')
        : t('admin.systemSection.contentSource.modeAuto'));
    if (draftCounts) {
      return t('admin.systemSection.contentSource.liveDetailWithCounts', {
        tag,
        pilots: draftCounts.pilots,
        images: draftCounts.images,
      });
    }
    return tag;
  }, [draftRelease, draftChoice, draftMode, draftCounts, t]);

  const formatReleaseOption = (entry: MergedChannelRelease): string => {
    const parts: string[] = [entry.releaseTag];
    if (entry.date) parts.push(entry.date);
    if (entry.note) parts.push(entry.note);
    const c = getReleaseCounts(entry, snapshot);
    if (c) {
      parts.push(
        t('admin.systemSection.contentSource.countsValue', {
          pilots: c.pilots,
          images: c.images,
          chapters: c.chapters,
        }),
      );
    }
    return parts.join(' · ');
  };

  const loadManifestUrlAndReport = async (rawUrl: string) => {
    const cleanUrl = rawUrl.trim();
    if (!isValidHttpUrl(cleanUrl)) {
      setUrlCheckOk(false);
      setCheckTone('err');
      setCheckMessage(t('admin.systemSection.contentSource.urlInvalidError'));
      return;
    }
    setChecking(true);
    setCheckMessage(null);
    const result = await loadPilotLibrary(
      { mode: 'url', url: cleanUrl },
      { fetchFn, bypassMemoryCache: true },
    );
    if (!mountedRef.current) return;
    setChecking(false);
    setSnapshot(readPilotLibrarySnapshot());
    if (result.status === 'ready' && !result.stale && result.library) {
      setUrlCheckOk(true);
      setCheckTone('ok');
      setCheckMessage(
        t('admin.systemSection.contentSource.urlLoadedCounts', {
          pilots: result.library.counts.pilots,
          images: result.library.counts.images,
        }),
      );
    } else {
      setUrlCheckOk(false);
      setCheckTone('err');
      setCheckMessage(
        t('admin.systemSection.contentSource.urlLoadError', {
          error: result.error || 'Unknown error',
        }),
      );
    }
  };

  const handleCheckUpdates = async () => {
    if (draftMode === 'url') {
      await loadManifestUrlAndReport(manifestUrl);
      return;
    }
    const baselineTag = currentRelease?.releaseTag ?? null;
    setChecking(true);
    setCheckMessage(null);
    const { nextStable, nextPreview } = await fetchBothChannels();
    if (!mountedRef.current) return;
    setChecking(false);

    if (!nextStable && !nextPreview) {
      setChannelsFailed(true);
      setCheckTone('err');
      setCheckMessage(t('admin.systemSection.contentSource.checkError'));
      return;
    }

    setChannelsFailed(false);
    setStableChannel(nextStable);
    setPreviewChannel(nextPreview);

    const candidateHead =
      draftMode === 'preview'
        ? nextPreview?.releaseTag ?? nextStable?.releaseTag
        : nextStable?.releaseTag ?? nextPreview?.releaseTag;

    if (candidateHead && baselineTag && candidateHead !== baselineTag) {
      setCheckTone('new');
      setCheckMessage(
        t('admin.systemSection.contentSource.newVersion', { tag: candidateHead }),
      );
    } else {
      setCheckTone('ok');
      setCheckMessage(t('admin.systemSection.contentSource.upToDate'));
    }
  };

  const handleApply = () => {
    if (draftMode === 'url') {
      const cleanUrl = manifestUrl.trim();
      if (!isValidHttpUrl(cleanUrl)) {
        setUrlCheckOk(false);
        setCheckTone('err');
        setCheckMessage(t('admin.systemSection.contentSource.urlInvalidError'));
        return;
      }
      const urlChoice: ContentSourceChoice = { mode: 'url', url: cleanUrl };
      setContentSourceChoice(urlChoice);
      setSavedChoice(urlChoice);
      triggerPilotLibraryReload();
      onFlash?.(
        t('admin.systemSection.contentSource.appliedFlash', {
          label: cleanUrl,
        }),
      );
      void loadManifestUrlAndReport(cleanUrl);
      return;
    }

    const choiceToSave: ContentSourceChoice =
      draftMode === 'tag'
        ? {
            mode: 'tag',
            tag: selectedTag.trim() || mergedReleases[0]?.releaseTag || '',
          }
        : draftMode === 'preview'
          ? { mode: 'preview' }
          : { mode: 'auto' };

    if (choiceToSave.mode === 'tag' && !choiceToSave.tag) return;

    setContentSourceChoice(choiceToSave);
    setSavedChoice(choiceToSave);
    triggerPilotLibraryReload();
    setCheckMessage(null);

    const flashLabel =
      choiceToSave.mode === 'tag'
        ? choiceToSave.tag
        : choiceToSave.mode === 'preview'
          ? t('admin.systemSection.contentSource.modePreview')
          : t('admin.systemSection.contentSource.modeAuto');
    onFlash?.(
      t('admin.systemSection.contentSource.appliedFlash', { label: flashLabel }),
    );
  };

  const shortCommit = currentRelease?.releaseCommitSha
    ? currentRelease.releaseCommitSha.slice(0, 7)
    : '—';

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-content-source-block">
      {/* Active source summary */}
      <div
        data-testid="admin-content-source-current"
        className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-300">
            {t('admin.systemSection.contentSource.currentHeading')}
          </span>
          {isStale && (
            <span
              data-testid="admin-content-source-stale-badge"
              className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-200"
            >
              {t('admin.systemSection.contentSource.staleBadge')}
            </span>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs min-w-0">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <dt className="text-slate-400 shrink-0">
              {t('admin.systemSection.contentSource.sourceLabel')}
            </dt>
            <dd className="text-slate-100 font-medium text-right truncate min-w-0">
              {currentSourceLabel}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <dt className="text-slate-400 shrink-0">
              {t('admin.systemSection.contentSource.tagLabel')}
            </dt>
            <dd
              data-testid="admin-content-source-current-tag"
              className="font-mono-nums text-amber-200 font-semibold text-right truncate min-w-0"
            >
              {currentRelease?.releaseTag || '—'}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <dt className="text-slate-400 shrink-0">
              {t('admin.systemSection.contentSource.commitLabel')}
            </dt>
            <dd
              data-testid="admin-content-source-current-commit"
              className="font-mono-nums text-slate-200 text-right truncate min-w-0"
            >
              {shortCommit}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <dt className="text-slate-400 shrink-0">
              {t('admin.systemSection.contentSource.dateLabel')}
            </dt>
            <dd
              data-testid="admin-content-source-current-date"
              className="font-mono-nums text-slate-200 text-right truncate min-w-0"
            >
              {currentRelease?.date || '—'}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 min-w-0 sm:col-span-2">
            <dt className="text-slate-400 shrink-0">
              {t('admin.systemSection.contentSource.countsLabel')}
            </dt>
            <dd
              data-testid="admin-content-source-current-counts"
              className="font-mono-nums text-slate-200 text-right break-words min-w-0"
            >
              {currentCounts
                ? t('admin.systemSection.contentSource.countsValue', {
                    pilots: currentCounts.pilots,
                    images: currentCounts.images,
                    chapters: currentCounts.chapters,
                  })
                : '—'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Radio mode selector */}
      <div className="space-y-1.5 min-w-0">
        <label className="min-h-[44px] px-2.5 py-2 rounded border border-slate-800 bg-slate-900/60 flex items-center gap-2.5 cursor-pointer min-w-0">
          <input
            type="radio"
            name="admin-content-source-mode"
            value="auto"
            data-testid="admin-content-source-radio-auto"
            checked={draftMode === 'auto'}
            onChange={() => setDraftMode('auto')}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
          <span className="text-xs font-medium text-slate-100 break-words min-w-0">
            {t('admin.systemSection.contentSource.modeAuto')}
          </span>
        </label>

        <label className="min-h-[44px] px-2.5 py-2 rounded border border-slate-800 bg-slate-900/60 flex items-center gap-2.5 cursor-pointer min-w-0">
          <input
            type="radio"
            name="admin-content-source-mode"
            value="preview"
            data-testid="admin-content-source-radio-preview"
            checked={draftMode === 'preview'}
            onChange={() => setDraftMode('preview')}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
          <span className="text-xs font-medium text-slate-100 break-words min-w-0">
            {t('admin.systemSection.contentSource.modePreview')}
          </span>
        </label>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-900/60 space-y-2 min-w-0">
          <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer min-w-0">
            <input
              type="radio"
              name="admin-content-source-mode"
              value="tag"
              data-testid="admin-content-source-radio-tag"
              checked={draftMode === 'tag'}
              onChange={() => setDraftMode('tag')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
            <span className="text-xs font-medium text-slate-100 break-words min-w-0">
              {t('admin.systemSection.contentSource.modeTag')}
            </span>
          </label>

          <select
            aria-label={t('admin.systemSection.contentSource.selectLabel')}
            data-testid="admin-content-source-select"
            value={selectedTag}
            disabled={mergedReleases.length === 0}
            onChange={(e) => {
              setSelectedTag(e.target.value);
              setDraftMode('tag');
            }}
            className="w-full min-w-0 max-w-full h-10 px-2.5 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100 disabled:opacity-50"
          >
            {mergedReleases.length === 0 ? (
              <option value="">
                {t('admin.systemSection.contentSource.selectPlaceholder')}
              </option>
            ) : (
              mergedReleases.map((entry) => (
                <option key={entry.releaseTag} value={entry.releaseTag}>
                  {formatReleaseOption(entry)}
                </option>
              ))
            )}
          </select>
          <AdminFieldHint
            testId="admin-hint-contentSource-tag"
            text={t('admin.hint.contentSource.tag')}
          />
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-900/60 space-y-2 min-w-0">
          <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer min-w-0">
            <input
              type="radio"
              name="admin-content-source-mode"
              value="url"
              data-testid="admin-content-source-radio-url"
              checked={draftMode === 'url'}
              onChange={() => setDraftMode('url')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
            <span className="text-xs font-medium text-slate-100 break-words min-w-0">
              {t('admin.systemSection.contentSource.modeUrl')}
            </span>
          </label>

          <input
            type="url"
            aria-label={t('admin.systemSection.contentSource.urlInputLabel')}
            data-testid="admin-content-source-url-input"
            value={manifestUrl}
            placeholder={t('admin.systemSection.contentSource.urlInputPlaceholder')}
            onChange={(e) => {
              setManifestUrl(e.target.value);
              setDraftMode('url');
            }}
            className="w-full min-w-0 max-w-full h-10 px-2.5 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100 placeholder:text-slate-500"
          />

          <p
            data-testid="admin-content-source-url-example"
            className="text-[11px] font-mono-nums text-sky-300 leading-snug break-all"
          >
            {t('admin.systemSection.contentSource.urlLiveExample')}
          </p>
        </div>

        <AdminFieldHint
          testId="admin-hint-contentSource-mode"
          text={t('admin.hint.contentSource.mode')}
        />
      </div>

      {/* Live example line */}
      <div
        data-testid="admin-content-source-live"
        className="text-[11px] font-mono-nums text-sky-300 leading-snug break-words"
      >
        {t('admin.systemSection.contentSource.liveExample', { detail: liveDetail })}
      </div>

      {/* Action buttons + update status message */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="admin-content-source-check-btn"
          disabled={checking}
          onClick={() => {
            void handleCheckUpdates();
          }}
          className="min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${checking ? 'animate-spin' : ''}`}
          />
          <span>
            {checking
              ? t('admin.systemSection.contentSource.checkingBtn')
              : t('admin.systemSection.contentSource.checkBtn')}
          </span>
        </button>

        <button
          type="button"
          data-testid="admin-content-source-apply-btn"
          disabled={
            draftMode === 'tag' &&
            !selectedTag.trim() &&
            mergedReleases.length === 0
          }
          onClick={handleApply}
          className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
        >
          {t('admin.systemSection.contentSource.applyBtn')}
        </button>

        {checkMessage && (
          <span
            data-testid="admin-content-source-check-msg"
            className={`text-xs font-medium break-words ${
              checkTone === 'new'
                ? 'text-amber-300'
                : checkTone === 'err'
                  ? 'text-rose-300'
                  : 'text-emerald-300'
            }`}
          >
            {checkMessage}
          </span>
        )}
      </div>
    </div>
  );
}
