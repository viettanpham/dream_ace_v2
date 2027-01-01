import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  getPilotStoryProgress,
  loadChapter,
  savePilotStoryProgress,
  type ChannelReleaseEntry,
  type PilotLibraryEntry,
  type PilotStoryChapter,
} from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';

const FONT_SIZE_CLASSES = [
  'text-sm',
  'text-base',
  'text-lg',
  'text-xl',
  'text-2xl',
] as const;

interface StoryReaderProps {
  open: boolean;
  pilot: PilotLibraryEntry | null;
  release: ChannelReleaseEntry | null;
  chapterNumber: number | null;
  onSelectChapter: (chapterNumber: number) => void;
  onChapterLoaded?: (
    pilotId: string,
    chapterNumber: number,
    chapter: PilotStoryChapter,
  ) => void;
  onProgressSaved?: () => void;
  onClose: () => void;
}

export function StoryReader({
  open,
  pilot,
  release,
  chapterNumber,
  onSelectChapter,
  onChapterLoaded,
  onProgressSaved,
  onClose,
}: StoryReaderProps) {
  const { t } = useI18n();
  const [fontIdx, setFontIdx] = useState(1);
  const [chapter, setChapter] = useState<PilotStoryChapter | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, PilotStoryChapter>>(new Map());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const restoredForKeyRef = useRef<string | null>(null);
  const onChapterLoadedRef = useRef(onChapterLoaded);
  onChapterLoadedRef.current = onChapterLoaded;
  const onProgressSavedRef = useRef(onProgressSaved);
  onProgressSavedRef.current = onProgressSaved;

  const chapters = useMemo(() => pilot?.story?.chapters ?? [], [pilot]);
  const activeIdx = useMemo(() => {
    if (chapterNumber === null) return -1;
    return chapters.findIndex((c) => c.chapterNumber === chapterNumber);
  }, [chapters, chapterNumber]);
  const activeRef = activeIdx >= 0 ? chapters[activeIdx] : null;
  const prevRef = activeIdx > 0 ? chapters[activeIdx - 1] : null;
  const nextRef =
    activeIdx >= 0 && activeIdx < chapters.length - 1 ? chapters[activeIdx + 1] : null;

  const computeScrollPct = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return 0;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
  }, []);

  const persistProgress = useCallback(
    (pct: number) => {
      if (!pilot || !activeRef) return;
      savePilotStoryProgress(pilot.pilotId, activeRef.chapterNumber, pct);
      onProgressSavedRef.current?.();
    },
    [pilot, activeRef],
  );

  useEffect(() => {
    if (!open || !pilot || !release || !activeRef) {
      setChapter(null);
      setLoading(false);
      setError(null);
      return;
    }

    const saved = getPilotStoryProgress(pilot.pilotId);
    const initialPct =
      saved && saved.chapterNumber === activeRef.chapterNumber ? saved.scrollPct : 0;
    savePilotStoryProgress(pilot.pilotId, activeRef.chapterNumber, initialPct);
    onProgressSavedRef.current?.();

    const cacheKey = `${release.releaseTag}::${pilot.pilotId}::${activeRef.chapterNumber}::${activeRef.path}`;
    restoredForKeyRef.current = null;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setChapter(cached);
      setLoading(false);
      setError(null);
      onChapterLoadedRef.current?.(pilot.pilotId, activeRef.chapterNumber, cached);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setChapter(null);

    loadChapter(release, pilot.pilotId, activeRef.path)
      .then((loaded) => {
        if (cancelled) return;
        cacheRef.current.set(cacheKey, loaded);
        setChapter(loaded);
        setLoading(false);
        onChapterLoadedRef.current?.(pilot.pilotId, activeRef.chapterNumber, loaded);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setError(err instanceof Error ? err.message : t('library.story.loadError'));
      });

    return () => {
      cancelled = true;
    };
  }, [open, pilot, release, activeRef, t]);

  // Restore saved scroll position once loaded for that chapter
  useEffect(() => {
    if (!open || !pilot || !activeRef || !chapter || loading) return;
    const key = `${pilot.pilotId}:${activeRef.chapterNumber}`;
    if (restoredForKeyRef.current === key) return;
    restoredForKeyRef.current = key;

    const el = scrollRef.current;
    if (!el) return;
    const saved = getPilotStoryProgress(pilot.pilotId);
    if (saved && saved.chapterNumber === activeRef.chapterNumber && saved.scrollPct > 0) {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.round((saved.scrollPct / 100) * maxScroll);
    } else {
      el.scrollTop = 0;
    }
  }, [open, pilot, activeRef, chapter, loading]);

  // Esc key closes overlay
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        persistProgress(computeScrollPct());
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, persistProgress, computeScrollPct]);

  if (!open || !pilot || !activeRef) return null;

  const fontSizeClass = FONT_SIZE_CLASSES[fontIdx] ?? 'text-base';
  const chapterTitle =
    chapter?.title ||
    activeRef.title ||
    t('library.story.chapterNum', { chapter: activeRef.chapterNumber });

  const handleClose = () => {
    persistProgress(computeScrollPct());
    onClose();
  };

  return (
    <div
      data-testid="story-reader-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${pilot.displayName} — ${chapterTitle}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#060910] text-slate-100"
    >
      {/* Top bar */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#090D15]/95 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-amber-300 truncate">
              {pilot.displayName}
            </div>
            <h1
              data-testid="story-reader-title"
              className="text-sm sm:text-base font-semibold text-slate-100 truncate"
            >
              {chapterTitle}
            </h1>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          <button
            type="button"
            data-testid="story-reader-font-dec"
            aria-label={t('library.story.fontSmallerAria')}
            disabled={fontIdx <= 0}
            onClick={() => setFontIdx((i) => Math.max(0, i - 1))}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {t('library.story.fontSmaller')}
          </button>
          <button
            type="button"
            data-testid="story-reader-font-inc"
            aria-label={t('library.story.fontLargerAria')}
            disabled={fontIdx >= FONT_SIZE_CLASSES.length - 1}
            onClick={() =>
              setFontIdx((i) => Math.min(FONT_SIZE_CLASSES.length - 1, i + 1))
            }
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-2.5 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {t('library.story.fontLarger')}
          </button>

          <button data-tone="quiet"
            type="button"
            data-testid="story-reader-close"
            onClick={handleClose}
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 px-3 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t('library.close')}</span>
          </button>
        </div>
      </header>

      {/* Body */}
      <div
        ref={scrollRef}
        data-testid="story-reader-scroll"
        onScroll={() => persistProgress(computeScrollPct())}
        className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-8"
      >
        <article
          data-testid="story-reader-body"
          className={`max-w-[720px] mx-auto w-full leading-[1.8] space-y-5 ${fontSizeClass}`}
        >
          {loading && (
            <div
              data-testid="story-reader-loading"
              className="py-12 text-center text-sm text-slate-400"
            >
              {t('library.story.loadingChapter')}
            </div>
          )}

          {error && !loading && (
            <div
              data-testid="story-reader-error"
              className="rounded-lg border border-rose-500/40 bg-slate-900/80 p-5 text-center space-y-2"
            >
              <p className="text-sm text-rose-300">{t('library.story.loadError')}</p>
              <p className="text-xs font-mono-nums text-slate-400">{error}</p>
            </div>
          )}

          {chapter && !loading && !error && (
            <>
              {chapter.blocks.map((block, index) => {
                if (block.type === 'heading') {
                  return (
                    <h2
                      key={`blk-${index}`}
                      className="font-display text-2xl font-bold tracking-tight text-amber-200 pt-2"
                    >
                      {block.text}
                    </h2>
                  );
                }

                if (block.type === 'scene') {
                  const titleText = block.sceneTitle || '';
                  const captionText = block.caption || (!titleText ? block.text : '');
                  return (
                    <figure
                      key={`blk-${index}`}
                      data-testid="story-scene-card"
                      className="my-6 rounded-lg border border-slate-700/80 bg-slate-900/75 px-4 py-3.5 space-y-1"
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400/85">
                        {t('library.story.sceneLabel')}
                      </div>
                      {titleText && (
                        <figcaption className="text-sm font-semibold text-slate-100">
                          {titleText}
                        </figcaption>
                      )}
                      {captionText && captionText !== titleText && (
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {captionText}
                        </p>
                      )}
                    </figure>
                  );
                }

                return (
                  <p key={`blk-${index}`} className="text-slate-200">
                    {block.text}
                  </p>
                );
              })}
            </>
          )}
        </article>
      </div>

      {/* Bottom navigation bar */}
      <footer className="shrink-0 border-t border-slate-800/90 bg-[#090D15]/95 px-4 py-2.5">
        <div className="max-w-[720px] mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="story-reader-prev"
            disabled={!prevRef}
            onClick={() => {
              if (prevRef) onSelectChapter(prevRef.chapterNumber);
            }}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t('library.story.prevChapter')}</span>
          </button>

          {chapter && (
            <div className="text-xs font-mono-nums text-slate-400 hidden sm:block">
              {t('library.story.chapterMeta', {
                words: chapter.wordCount,
                minutes: chapter.readingTimeMinutes,
              })}
            </div>
          )}

          <button
            type="button"
            data-testid="story-reader-next"
            disabled={!nextRef}
            onClick={() => {
              if (nextRef) onSelectChapter(nextRef.chapterNumber);
            }}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t('library.story.nextChapter')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
