import { Fragment, type ReactNode } from 'react';
import type {
  BaseLifeSecurityBand,
  Language,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';
import {
  getNewsEntryStyle,
  getNewsTrend,
  NEWS_TONE_CLASSES,
  NEWS_TREND_CLASSES,
  NEWS_TREND_ICON,
  type NewsTrend,
} from '../utils/newsKindStyle';
import {
  formatWorldNewsParts,
  type WorldNewsTranslateFn,
} from '../utils/worldNewsFormat';
import { BaseLinkChip, safeGetSectorDisplayName } from './command/BaseLinkChip';

interface NameCandidate {
  id: string;
  name: string;
}

type BodySegment =
  | { type: 'text'; value: string }
  | { type: 'sector'; id: string; name: string };

function splitBodyBySectors(
  bodyText: string,
  entry: WorldNewsEntry,
  lang: Language
): BodySegment[] {
  const candidates: NameCandidate[] = [];
  const seenIds = new Set<string>();
  for (const id of [entry.sectorId, entry.otherId]) {
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const name = safeGetSectorDisplayName(lang, id);
    if (name && bodyText.includes(name)) {
      candidates.push({ id, name });
    }
  }

  if (candidates.length === 0) {
    return [{ type: 'text', value: bodyText }];
  }

  // Prefer longer base display names first so overlapping prefixes match accurately.
  candidates.sort((a, b) => b.name.length - a.name.length);

  const segments: BodySegment[] = [];
  let cursor = 0;

  while (cursor < bodyText.length) {
    let bestIdx = -1;
    let bestCandidate: NameCandidate | null = null;

    for (const candidate of candidates) {
      const idx = bodyText.indexOf(candidate.name, cursor);
      if (idx === -1) continue;
      if (
        bestIdx === -1 ||
        idx < bestIdx ||
        (idx === bestIdx &&
          bestCandidate &&
          candidate.name.length > bestCandidate.name.length)
      ) {
        bestIdx = idx;
        bestCandidate = candidate;
      }
    }

    if (bestIdx === -1 || !bestCandidate) {
      segments.push({ type: 'text', value: bodyText.slice(cursor) });
      break;
    }

    if (bestIdx > cursor) {
      segments.push({ type: 'text', value: bodyText.slice(cursor, bestIdx) });
    }
    segments.push({
      type: 'sector',
      id: bestCandidate.id,
      name: bestCandidate.name,
    });
    cursor = bestIdx + bestCandidate.name.length;
  }

  return segments;
}

function findTrendInsertOffset(
  text: string,
  kind: WorldNewsEntry['kind']
): number | null {
  // 1. Prefer percentage numbers (e.g. pop_milestone "50%")
  const pctMatch = /\d+(?:[.,]\d+)?%/.exec(text);
  if (pctMatch) {
    return pctMatch.index;
  }

  // 2. For economy lines, prefer signed or unsigned CR/WP amount over month/count
  if (kind === 'economy') {
    const moneyMatch = /[\u2212+-]?\d[\d.,]*\s*(?:CR|WP)\b/.exec(text);
    if (moneyMatch) {
      return moneyMatch.index;
    }
  }

  // 3. For security_band lines, target the score inside trailing "(score)"
  if (kind === 'security_band') {
    const parenMatch = /\((\d+(?:[.,]\d+)?)\)/.exec(text);
    if (parenMatch) {
      return parenMatch.index + 1;
    }
  }

  // 4. Fallback: first number token
  const numMatch = /[\u2212+-]?\d[\d.,]*/.exec(text);
  return numMatch ? numMatch.index : null;
}

function renderTrendArrow(trend: Exclude<NewsTrend, null>): ReactNode {
  return (
    <span
      aria-hidden="true"
      data-testid="news-line-trend-arrow"
      className={`material-symbols-outlined text-[14px] leading-none select-none align-text-bottom mr-0.5 ${NEWS_TREND_CLASSES[trend]}`}
    >
      {NEWS_TREND_ICON[trend]}
    </span>
  );
}

export interface NewsLineContentProps {
  entry: WorldNewsEntry;
  bands: readonly BaseLifeSecurityBand[];
  lang: Language;
  t: WorldNewsTranslateFn;
  worldTime?: Partial<WorldTimeConfig> | null;
  showBaseChips?: boolean;
  className?: string;
}

export function NewsLineContent({
  entry,
  bands,
  lang,
  t,
  worldTime,
  showBaseChips = false,
  className = '',
}: NewsLineContentProps) {
  const { dateText, bodyText } = formatWorldNewsParts(entry, {
    lang,
    t,
    bands,
    worldTime,
  });
  const style = getNewsEntryStyle(entry, bands);
  const trend = getNewsTrend(entry, bands);
  const segments = splitBodyBySectors(bodyText, entry, lang);

  let arrowInserted = trend === null;

  return (
    <span
      data-testid="news-line-root"
      className={`flex items-start gap-1.5 min-w-0 leading-relaxed ${className}`}
    >
      <span
        aria-hidden="true"
        data-testid="news-line-kind-icon"
        className={`material-symbols-outlined text-[16px] leading-none select-none shrink-0 mt-0.5 ${NEWS_TONE_CLASSES[style.tone]}`}
      >
        {style.icon}
      </span>
      <span className="min-w-0 flex-1 break-words">
        <span
          data-testid="news-line-date"
          className="font-mono-nums text-[11px] text-slate-400 mr-1.5 whitespace-nowrap"
        >
          {dateText}
        </span>
        <span data-testid="news-line-body" className="text-slate-200">
          {segments.map((seg, idx) => {
            if (seg.type === 'sector') {
              return showBaseChips ? (
                <BaseLinkChip
                  key={`c-${idx}-${seg.id}`}
                  sectorId={seg.id}
                  label={seg.name}
                  className="mx-0.5 align-middle"
                />
              ) : (
                <Fragment key={`s-${idx}-${seg.id}`}>{seg.name}</Fragment>
              );
            }

            if (!arrowInserted && trend !== null) {
              const offset = findTrendInsertOffset(seg.value, entry.kind);
              if (offset !== null) {
                arrowInserted = true;
                const before = seg.value.slice(0, offset);
                const after = seg.value.slice(offset);
                return (
                  <Fragment key={`t-${idx}`}>
                    {before}
                    {renderTrendArrow(trend)}
                    {after}
                  </Fragment>
                );
              }
            }

            return <Fragment key={`t-${idx}`}>{seg.value}</Fragment>;
          })}
        </span>
      </span>
    </span>
  );
}
