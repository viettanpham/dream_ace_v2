import { ArrowDown, ArrowUp, BookOpen, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DOMAIN_COLOR, getRosterById } from '../../data/characterRoster';
import {
  getScaledEffectValue,
  type ResolvedAdmiral,
} from '../../engine/admirals';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdmiralEffectDef } from '../../types/game';
import {
  PilotThumbImage,
  useRosterThumbLookup,
} from '../library/PilotThumbImage';
import { formatAdmiralEffectText } from './fleetUiHelpers';

const INVERTED_BENEFIT_KEYS = new Set<string>([
  'enemySpeedPct',
  'enemyShieldRegenPct',
  'travelDaysPerHopDelta',
  'rallyDaysDelta',
  'supplyUsePct',
  'pilotRestPct',
]);

export function isBeneficialEffect(key: string, scaledVal: number): boolean {
  if (key === 'gearLevelGrowthMonths' || key === 'hideMoveBelowIntel') {
    return true;
  }
  return INVERTED_BENEFIT_KEYS.has(key) ? scaledVal <= 0 : scaledVal >= 0;
}

export function scaleEffectForRank(
  eff: AdmiralEffectDef,
  rankPct: number
): AdmiralEffectDef {
  if (
    rankPct === 100 ||
    eff.key === 'gearLevelGrowthMonths' ||
    eff.key === 'hideMoveBelowIntel'
  ) {
    return eff;
  }
  return {
    ...eff,
    value: Number(((eff.value * rankPct) / 100).toFixed(4)),
  };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface CommandCmdrOfficerDialogProps {
  resolved: ResolvedAdmiral;
  rankLabel: string;
  rankPct: number;
  isOfficerSeat: boolean;
  inactiveOfficerOnMain: boolean;
  inTransit: boolean;
  onClose: () => void;
}

export function CommandCmdrOfficerDialog({
  resolved,
  rankLabel,
  rankPct,
  isOfficerSeat,
  inactiveOfficerOnMain,
  inTransit,
  onClose,
}: CommandCmdrOfficerDialogProps) {
  const { lang, t } = useI18n();
  const openLibraryEntry = useGameStore((s) => s.openLibraryEntry);
  const lookupThumb = useRosterThumbLookup();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isLegendary = resolved.tier === 'legendary';
  const rosterKey = `adm-${resolved.id.toLowerCase()}`;
  const thumbUrls = isLegendary ? lookupThumb(rosterKey) : [];
  const rosterChar = isLegendary ? getRosterById(rosterKey) : undefined;
  const rosterAdmiral = rosterChar?.group === 'admiral' ? rosterChar : null;

  const className =
    lang === 'en' ? resolved.classDef.nameEn : resolved.classDef.nameVi;
  const tierLabel = isLegendary
    ? t('command.cmdr.officerDialog.tierLegendary')
    : t('command.cmdr.officerDialog.tierRecruit');

  const appliedPct = inTransit || inactiveOfficerOnMain ? 0 : rankPct;

  const handleOpenGallery = () => {
    openLibraryEntry('admiral', resolved.id);
    onClose();
  };

  const hasBio =
    Boolean(rosterAdmiral) &&
    ((rosterAdmiral!.age ?? 0) > 0 ||
      Boolean(rosterAdmiral!.personality) ||
      Boolean(rosterAdmiral!.quote) ||
      Boolean(rosterAdmiral!.origin));

  return createPortal(
    <div
      data-testid="cmdr-officer-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cmdr-officer-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        data-testid="cmdr-officer-dialog"
        className="w-full max-w-md max-h-[90dvh] rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl flex flex-col overflow-hidden min-w-0"
      >
        {/* Scrollable content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 min-w-0">
          {/* Identity header */}
          <div className="flex items-start gap-3 min-w-0">
            <PilotThumbImage
              urls={thumbUrls}
              alt={resolved.name}
              code={getInitials(resolved.name)}
              accentColor={DOMAIN_COLOR.military}
              fallbackMode="code"
              showCodeFallback={false}
              containerClassName="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-lg overflow-hidden border border-slate-700 bg-slate-950 flex items-center justify-center text-lg font-bold"
              imgClassName="w-full h-full object-cover object-top"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <h2
                  id="cmdr-officer-dialog-title"
                  data-testid="cmdr-officer-dialog-name"
                  className="text-base font-bold text-slate-100 break-words min-w-0"
                >
                  {resolved.name}
                </h2>
                <button
                  type="button"
                  aria-label={t('common.close')}
                  onClick={onClose}
                  className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 shrink-0 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <p
                data-testid="cmdr-officer-dialog-class"
                className="text-xs sm:text-sm text-sky-200 break-words"
              >
                {t('command.cmdr.officerDialog.classLabel')}: {className}
              </p>

              <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
                <span
                  data-testid="cmdr-officer-dialog-rank"
                  className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-100 font-semibold"
                >
                  {rankLabel}
                </span>
                <span
                  data-testid="cmdr-officer-dialog-tier"
                  className={`px-2 py-0.5 rounded border font-semibold ${
                    isLegendary
                      ? 'border-purple-400/50 bg-purple-500/15 text-purple-100'
                      : 'border-slate-600 bg-slate-800 text-slate-200'
                  }`}
                >
                  {tierLabel}
                </span>
                {inTransit && (
                  <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-slate-950 text-amber-200">
                    {t('command.fleet.inTransit')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Rank application & effects */}
          <section className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2 min-w-0">
            <h3 className="text-xs font-bold text-slate-200">
              {t('command.cmdr.officerDialog.effectsTitle')}
            </h3>

            <p
              data-testid="cmdr-officer-dialog-rank-pct"
              className="text-xs font-mono-nums text-amber-200 break-words"
            >
              {t('command.cmdr.officerDialog.rankAppliedPct', {
                pct: appliedPct,
              })}
            </p>

            {isOfficerSeat && (
              <p
                data-testid="cmdr-officer-dialog-detachment-note"
                className="text-xs text-slate-300 break-words"
              >
                {t('command.cmdr.officerDialog.officerDetachmentNote', {
                  pct: rankPct,
                })}
              </p>
            )}

            {resolved.classDef.effects.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('command.cmdr.detail.noEffects')}
              </p>
            ) : (
              <ul className="space-y-1.5 min-w-0">
                {resolved.classDef.effects.map((eff, i) => {
                  const scaledEff = scaleEffectForRank(eff, rankPct);
                  const scaledVal = getScaledEffectValue(scaledEff, resolved);
                  const good = isBeneficialEffect(eff.key, scaledVal);
                  const text = formatAdmiralEffectText(scaledEff, resolved, lang);
                  return (
                    <li
                      key={`dlg-eff-${i}`}
                      className={`text-xs flex items-start gap-1.5 min-w-0 break-words ${
                        good ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {good ? (
                        <ArrowUp
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400"
                          aria-label={t('command.cmdr.detail.buffUp')}
                        />
                      ) : (
                        <ArrowDown
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400"
                          aria-label={t('command.cmdr.detail.buffDown')}
                        />
                      )}
                      <span className="min-w-0 break-words">{text}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Legendary roster profile */}
          {hasBio && rosterAdmiral && (
            <section
              data-testid="cmdr-officer-dialog-bio"
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2 text-xs min-w-0"
            >
              <h3 className="text-xs font-bold text-slate-200">
                {t('command.cmdr.officerDialog.bioTitle')}
              </h3>

              {rosterAdmiral.age > 0 && (
                <p className="text-slate-200 break-words">
                  <span className="font-semibold text-slate-400">
                    {t('command.cmdr.officerDialog.ageLabel')}:{' '}
                  </span>
                  <span className="font-mono-nums">{rosterAdmiral.age}</span>
                </p>
              )}

              {rosterAdmiral.personality && (
                <p className="text-slate-200 break-words">
                  <span className="font-semibold text-slate-400">
                    {t('command.cmdr.officerDialog.personalityLabel')}:{' '}
                  </span>
                  <span>{rosterAdmiral.personality}</span>
                </p>
              )}

              {rosterAdmiral.origin && (
                <p className="text-slate-200 break-words">
                  <span className="font-semibold text-slate-400">
                    {t('command.cmdr.officerDialog.originLabel')}:{' '}
                  </span>
                  <span>{rosterAdmiral.origin}</span>
                </p>
              )}

              {rosterAdmiral.quote && (
                <div className="space-y-0.5 min-w-0">
                  <span className="font-semibold text-slate-400">
                    {t('command.cmdr.officerDialog.quoteLabel')}:
                  </span>
                  <blockquote className="pl-2.5 border-l-2 border-amber-500/60 italic text-slate-100 break-words">
                    “{rosterAdmiral.quote}”
                  </blockquote>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Always-reachable footer */}
        <div className="shrink-0 border-t border-slate-800 bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-end gap-2">
          {isLegendary && (
            <button
              type="button"
              data-testid="cmdr-officer-gallery-btn"
              onClick={handleOpenGallery}
              className="min-h-[44px] px-3.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.officerDialog.galleryBtn')}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="cmdr-officer-close-btn"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
