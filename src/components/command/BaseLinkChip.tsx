import { useState } from 'react';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { isVisible } from '../../engine/frontline';
import { getSectorName, useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeSecurityBand,
  Language,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../../types/game';
import type { WorldNewsTranslateFn } from '../../utils/worldNewsFormat';
import { NewsLineContent } from '../NewsLineContent';
import { BaseInfoDialog } from './BaseInfoDialog';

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
  const { lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [infoOpen, setInfoOpen] = useState(false);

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
    setInfoOpen(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid={`base-link-chip-${sectorId}`}
        onClick={handleClick}
        style={{ borderColor }}
        className={`inline-flex items-center justify-center min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded border text-xs font-medium bg-slate-900/90 max-w-full break-words text-left transition-colors cursor-pointer text-slate-100 hover:bg-slate-800 hover:brightness-110 ${
          !visible ? 'opacity-80' : ''
        } ${className}`}
      >
        <span className="truncate max-w-full">{displayName}</span>
      </button>
      {infoOpen && (
        <BaseInfoDialog
          sectorId={sectorId}
          onClose={() => setInfoOpen(false)}
        />
      )}
    </>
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
  worldTime?: Partial<WorldTimeConfig> | null;
}

export function NewsLineWithBaseChips({
  entry,
  bands,
  lang,
  t,
  worldTime,
}: NewsLineWithBaseChipsProps) {
  return (
    <NewsLineContent
      entry={entry}
      bands={bands}
      lang={lang}
      t={t}
      worldTime={worldTime}
      showBaseChips
    />
  );
}
