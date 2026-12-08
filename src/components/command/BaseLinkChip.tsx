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
import { useCommandReadOnly } from './CommandReadOnlyContext';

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
  const { readOnly, inBattle } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);

  const visible = isVisible(pilot, sectorId);
  const isInteractive = visible && !readOnly && !inBattle;
  const displayName = label ?? safeGetSectorDisplayName(lang, sectorId);

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const baseState = pilot.baseStates?.[sectorId];
  const borderColor = !visible
    ? '#475569'
    : baseState?.life && baseState.faction !== 'neutral'
      ? getSecurityBand(baseState.life.score, lifeCfg).band.colorHex
      : '#94a3b8';

  const handleClick = () => {
    if (!isInteractive) return;
    setActiveTab('map');
    selectSector(sectorId);
  };

  return (
    <button
      type="button"
      data-testid={`base-link-chip-${sectorId}`}
      disabled={!isInteractive}
      title={!visible ? t('command.chip.notVisible') : undefined}
      onClick={handleClick}
      style={{ borderColor }}
      className={`inline-flex items-center justify-center min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded border text-xs font-medium bg-slate-900/90 max-w-full break-words text-left transition-colors ${
        isInteractive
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
