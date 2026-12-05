import { Fragment } from 'react';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { isVisible } from '../../engine/frontline';
import { getSectorName, useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeSecurityBand,
  Language,
  WorldNewsEntry,
} from '../../types/game';
import {
  formatWorldNewsEntry,
  type WorldNewsTranslateFn,
} from '../../utils/worldNewsFormat';

export function safeGetSectorDisplayName(
  lang: Language,
  sectorId: string
): string {
  try {
    return getSectorName(lang, sectorId);
  } catch {
    return sectorId;
  }
}

export interface BaseLinkChipProps {
  sectorId: string;
  label?: string;
  className?: string;
}

export function BaseLinkChip({
  sectorId,
  label,
  className = '',
}: BaseLinkChipProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);

  const visible = isVisible(pilot, sectorId);
  const displayName = label ?? safeGetSectorDisplayName(lang, sectorId);

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const baseState = pilot.baseStates?.[sectorId];
  const borderColor = !visible
    ? '#475569'
    : baseState?.life && baseState.faction !== 'neutral'
      ? getSecurityBand(baseState.life.score, lifeCfg).band.colorHex
      : '#94a3b8';

  const handleClick = () => {
    if (!visible) return;
    setActiveTab('map');
    selectSector(sectorId);
  };

  return (
    <button
      type="button"
      data-testid={`base-link-chip-${sectorId}`}
      disabled={!visible}
      title={!visible ? t('command.chip.notVisible') : undefined}
      onClick={handleClick}
      style={{ borderColor }}
      className={`inline-flex items-center justify-center min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded border text-xs font-medium bg-slate-900/90 max-w-full break-words text-left transition-colors ${
        visible
          ? 'cursor-pointer text-slate-100 hover:bg-slate-800 hover:brightness-110'
          : 'cursor-not-allowed opacity-50 text-slate-400'
      } ${className}`}
    >
      <span className="truncate max-w-full">{displayName}</span>
    </button>
  );
}

interface NameCandidate {
  id: string;
  name: string;
}

export interface NewsLineWithBaseChipsProps {
  entry: WorldNewsEntry;
  bands: readonly BaseLifeSecurityBand[];
  lang: Language;
  t: WorldNewsTranslateFn;
}

export function NewsLineWithBaseChips({
  entry,
  bands,
  lang,
  t,
}: NewsLineWithBaseChipsProps) {
  const formatted = formatWorldNewsEntry(entry, { lang, t, bands });

  const rawCandidates: NameCandidate[] = [];
  const seenIds = new Set<string>();
  for (const id of [entry.sectorId, entry.otherId]) {
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const name = safeGetSectorDisplayName(lang, id);
    if (name && formatted.includes(name)) {
      rawCandidates.push({ id, name });
    }
  }

  if (rawCandidates.length === 0) {
    return <span>{formatted}</span>;
  }

  // Prefer longer base display names first so overlapping prefixes match accurately.
  rawCandidates.sort((a, b) => b.name.length - a.name.length);

  const parts: Array<{ type: 'text'; value: string } | { type: 'chip'; id: string; name: string }> = [];
  let cursor = 0;

  while (cursor < formatted.length) {
    let bestIdx = -1;
    let bestCandidate: NameCandidate | null = null;

    for (const candidate of rawCandidates) {
      const idx = formatted.indexOf(candidate.name, cursor);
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
      parts.push({ type: 'text', value: formatted.slice(cursor) });
      break;
    }

    if (bestIdx > cursor) {
      parts.push({ type: 'text', value: formatted.slice(cursor, bestIdx) });
    }
    parts.push({
      type: 'chip',
      id: bestCandidate.id,
      name: bestCandidate.name,
    });
    cursor = bestIdx + bestCandidate.name.length;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1 leading-relaxed">
      {parts.map((part, idx) =>
        part.type === 'text' ? (
          <Fragment key={`t-${idx}`}>{part.value}</Fragment>
        ) : (
          <BaseLinkChip
            key={`c-${idx}-${part.id}`}
            sectorId={part.id}
            label={part.name}
          />
        )
      )}
    </span>
  );
}
