import { BookOpen } from 'lucide-react';
import {
  getPilotStoryProgress,
  getStoryEditorialBadge,
  type PilotLibraryEntry,
  type StoryEditorialBadgeTone,
} from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';

export interface ChapterStatsMap {
  [chapterNumber: number]: {
    wordCount: number;
    readingTimeMinutes: number;
  };
}

interface PilotStoryTabProps {
  pilot: PilotLibraryEntry;
  emptyStateText?: string;
  chapterStats?: ChapterStatsMap;
  progressVersion?: number;
  isMobile?: boolean;
  onOpenChapter: (chapterNumber: number) => void;
}

const BADGE_TONE_CLASSES: Record<StoryEditorialBadgeTone, string> = {
  amber: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
  green: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
  blue: 'border-sky-400/50 bg-sky-500/15 text-sky-300',
};

export function PilotStoryTab({
  pilot,
  emptyStateText,
  chapterStats,
  progressVersion: _progressVersion,
  isMobile = false,
  onOpenChapter,
}: PilotStoryTabProps) {
  const { t } = useI18n();
  const chapters = pilot.story?.chapters ?? [];
  const testPrefix = isMobile ? 'story-mobile' : 'story';

  if (chapters.length === 0) {
    return (
      <div
        data-testid={`${testPrefix}-empty-state`}
        className="rounded-lg border border-slate-800 bg-slate-900/50 p-5 text-sm text-slate-300 leading-relaxed"
      >
        {emptyStateText?.trim() || t('library.story.empty')}
      </div>
    );
  }

  const saved = getPilotStoryProgress(pilot.pilotId);
  const matchingSaved =
    saved && chapters.some((ch) => ch.chapterNumber === saved.chapterNumber)
      ? saved
      : null;

  const ctaChapterNumber = matchingSaved
    ? matchingSaved.chapterNumber
    : chapters[0].chapterNumber;

  const ctaLabel = matchingSaved
    ? t('library.story.continueReading', { chapter: matchingSaved.chapterNumber })
    : t('library.story.startReading');

  return (
    <div className="space-y-4">
      <button
        type="button"
        data-testid={`${testPrefix}-read-cta`}
        onClick={() => onOpenChapter(ctaChapterNumber)}
        className={`w-full px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
          isMobile ? 'min-h-[44px]' : 'h-10'
        }`}
      >
        <BookOpen className="w-4 h-4 shrink-0" />
        <span>{ctaLabel}</span>
      </button>

      <div className="space-y-2.5">
        {chapters.map((ch) => {
          const badge = getStoryEditorialBadge(ch.editorialStatus);
          const loaded = chapterStats?.[ch.chapterNumber];
          const wordCount = ch.wordCount ?? loaded?.wordCount;
          const readingTimeMinutes =
            ch.readingTimeMinutes ?? loaded?.readingTimeMinutes;
          const hasCounts =
            typeof wordCount === 'number' &&
            typeof readingTimeMinutes === 'number';
          const isSavedChapter = matchingSaved?.chapterNumber === ch.chapterNumber;

          return (
            <button
              key={`${ch.chapterNumber}-${ch.path}`}
              type="button"
              data-testid={`${testPrefix}-chapter-${ch.chapterNumber}`}
              onClick={() => onOpenChapter(ch.chapterNumber)}
              className={`w-full p-3.5 rounded-lg border text-left flex items-start gap-3.5 transition-colors cursor-pointer ${
                isSavedChapter
                  ? 'border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/15'
                  : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
              }`}
            >
              <span className="font-display text-2xl font-bold font-mono-nums text-amber-300/90 leading-none pt-0.5 w-9 shrink-0">
                {String(ch.chapterNumber).padStart(2, '0')}
              </span>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100 leading-snug">
                    {ch.title || t('library.story.chapterNum', { chapter: ch.chapterNumber })}
                  </span>

                  <span
                    data-testid={`${testPrefix}-status-badge-${ch.chapterNumber}`}
                    className={`shrink-0 px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${BADGE_TONE_CLASSES[badge.tone]}`}
                  >
                    {t(badge.labelKey)}
                  </span>
                </div>

                {hasCounts && (
                  <div className="text-xs text-slate-400 font-mono-nums">
                    {t('library.story.chapterMeta', {
                      words: wordCount,
                      minutes: readingTimeMinutes,
                    })}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
