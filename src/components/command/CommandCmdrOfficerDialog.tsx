import { BtnIcon } from '../BtnIcon';
import { ArrowDown, ArrowUp, Award, BookOpen, RefreshCw, Repeat, UserMinus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { DOMAIN_COLOR, getRosterById } from '../../data/characterRoster';
import {
  assignFleetLeader,
  formatAdmiralDisplayName,
  getScaledEffectValue,
  LEGENDARY_ADMIRALS,
  resolveAdmiralById,
  type ResolvedAdmiral,
} from '../../engine/admirals';
import {
  getFleetCommandSeatInfo,
  sanitizeFleetRanksConfig,
} from '../../engine/fleets';
import {
  appointSecretary,
  dismissSecretary,
  getSecretaryAssignment,
  getSecretaryLevelDef,
  getSecretaryLevelDisplayName,
  getSecretaryUsageByLevel,
  isEligibleForSecretary,
  sanitizeSecretariesConfig,
  SECRETARY_POSTINGS,
  setSecretaryPosting,
} from '../../engine/secretaries';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  AdmiralEffectDef,
  Fleet,
  FleetRank,
  PilotAccount,
  SecretaryLevelId,
  SecretaryPosting,
} from '../../types/game';
import {
  PilotThumbImage,
  useRosterThumbLookup,
} from '../library/PilotThumbImage';
import { commitFleetPilotUpdate, formatAdmiralEffectText } from './fleetUiHelpers';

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

function findCurrentServing(
  pilot: PilotAccount | undefined,
  admiralId: string,
  t: (key: any, params?: Record<string, string | number>) => string
): string | null {
  if (!pilot?.fleets?.ally) return null;
  for (const f of pilot.fleets.ally) {
    if (f.admiralId === admiralId) {
      return t('command.cmdr.officerAct.servingAt', {
        fleet: f.name,
        rank: t('command.fleet.rank.captain'),
      });
    }
    const vIdx = (f.command?.vices ?? []).indexOf(admiralId);
    if (vIdx >= 0) {
      return t('command.cmdr.officerAct.servingAt', {
        fleet: f.name,
        rank: t('command.fleet.rank.vice'),
      });
    }
    const oIdx = (f.command?.officers ?? []).indexOf(admiralId);
    if (oIdx >= 0) {
      return t('command.cmdr.officerAct.servingAt', {
        fleet: f.name,
        rank: t('command.fleet.rank.officer'),
      });
    }
  }
  return null;
}

export interface CommandCmdrOfficerDialogProps {
  resolved: ResolvedAdmiral;
  rankLabel: string;
  rankPct: number;
  isOfficerSeat: boolean;
  inactiveOfficerOnMain: boolean;
  inTransit: boolean;
  onClose: () => void;
  // Optional management props (ITEM 1)
  pilot?: PilotAccount;
  adminConfig?: AdminConfig;
  fleet?: Fleet;
  seatRank?: FleetRank;
  seatIndex?: number;
}

type OfficerActionMode = 'none' | 'replace' | 'move' | 'remove';
type SecretaryActionMode = 'none' | 'appoint' | 'posting';

export function CommandCmdrOfficerDialog({
  resolved,
  rankLabel,
  rankPct,
  isOfficerSeat,
  inactiveOfficerOnMain,
  inTransit,
  onClose,
  pilot,
  adminConfig,
  fleet,
  seatRank,
  seatIndex = 0,
}: CommandCmdrOfficerDialogProps) {
  const { lang, t } = useI18n();
  const openLibraryEntry = useGameStore((s) => s.openLibraryEntry);
  const lookupThumb = useRosterThumbLookup();
  const [actionMode, setActionMode] = useState<OfficerActionMode>('none');
  const [secMode, setSecMode] = useState<SecretaryActionMode>('none');
  const [secErr, setSecErr] = useState<string | null>(null);
  const [targetFleetId, setTargetFleetId] = useState<string>('');
  const [targetSeatKey, setTargetSeatKey] = useState<string>('vice:0');
  const [actionErr, setActionErr] = useState<string | null>(null);

  const secCfg = useMemo(
    () => sanitizeSecretariesConfig(adminConfig?.secretaries),
    [adminConfig?.secretaries]
  );
  const currentSec = useMemo(
    () => (pilot ? getSecretaryAssignment(pilot, resolved.id) : null),
    [pilot, resolved.id]
  );
  const currentSecLevel = useMemo(
    () => (currentSec ? getSecretaryLevelDef(currentSec.levelId, secCfg) : null),
    [currentSec, secCfg]
  );
  const secUsage = useMemo(
    () => (pilot ? getSecretaryUsageByLevel(pilot, secCfg) : null),
    [pilot, secCfg]
  );
  const canBeSecretary = useMemo(
    () => Boolean(pilot && isEligibleForSecretary(pilot, resolved.id)),
    [pilot, resolved.id]
  );

  const handleAppointSecretary = (levelId: SecretaryLevelId) => {
    if (!pilot) return;
    setSecErr(null);
    const res = appointSecretary(pilot, resolved.id, levelId, adminConfig);
    if (!res.ok) {
      if (res.reason === 'max_reached') {
        const lvl = getSecretaryLevelDef(levelId, secCfg);
        const u = getSecretaryUsageByLevel(pilot, secCfg)[levelId];
        setSecErr(
          t('sec.err.max_reached', {
            used: u.used,
            max: u.max,
            level: getSecretaryLevelDisplayName(lvl, lang),
          })
        );
      } else if (res.reason === 'disabled') {
        setSecErr(t('sec.err.disabled'));
      } else if (res.reason === 'not_eligible') {
        setSecErr(t('sec.err.not_eligible'));
      } else {
        setSecErr(t('sec.err.invalid_level'));
      }
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    setSecMode('none');
  };

  const handleSetPosting = (posting: SecretaryPosting) => {
    if (!pilot) return;
    setSecErr(null);
    const res = setSecretaryPosting(pilot, resolved.id, posting, adminConfig);
    if (!res.ok) {
      setSecErr(
        res.reason === 'disabled'
          ? t('sec.err.disabled')
          : res.reason === 'not_secretary'
          ? t('sec.err.not_secretary')
          : t('sec.err.invalid_posting')
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    setSecMode('none');
  };

  const handleDismissSecretary = () => {
    if (!pilot) return;
    setSecErr(null);
    const res = dismissSecretary(pilot, resolved.id);
    if (!res.ok) {
      setSecErr(t('sec.err.not_secretary'));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    setSecMode('none');
  };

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
  const canManage = Boolean(pilot && fleet && seatRank && adminConfig);
  const isCaptainSeat = seatRank === 'captain';

  const replaceCandidates = useMemo(() => {
    if (!canManage || !pilot || !adminConfig) return [];
    const seen = new Set<string>();
    const list: ResolvedAdmiral[] = [];
    const pushIfOk = (id: string) => {
      if (seen.has(id) || id === resolved.id) return;
      const r = resolveAdmiralById(pilot, id, adminConfig.admirals);
      if (!r || r.faction !== 'ally') return;
      if (isOfficerSeat && r.tier === 'legendary') return;
      seen.add(id);
      list.push(r);
    };
    for (const leg of LEGENDARY_ADMIRALS) {
      pushIfOk(leg.id);
    }
    for (const rec of pilot.admirals?.recruits ?? []) {
      if (rec.faction === 'ally') pushIfOk(rec.id);
    }
    return list;
  }, [canManage, pilot, adminConfig, resolved.id, isOfficerSeat]);

  const moveFleets = useMemo(() => {
    if (!canManage || !pilot || !fleet) return [];
    return (pilot.fleets?.ally ?? []).filter((f) => f.id !== fleet.id);
  }, [canManage, pilot, fleet]);

  const selectedTargetFleet = useMemo(() => {
    if (!moveFleets.length) return null;
    return moveFleets.find((f) => f.id === targetFleetId) ?? moveFleets[0];
  }, [moveFleets, targetFleetId]);

  const ranksCfg = useMemo(
    () => sanitizeFleetRanksConfig(adminConfig?.fleets?.ranks),
    [adminConfig?.fleets?.ranks]
  );

  const targetSeatOptions = useMemo(() => {
    if (!selectedTargetFleet) return [];
    const info = getFleetCommandSeatInfo(selectedTargetFleet, ranksCfg);
    const opts: Array<{
      key: string;
      rank: FleetRank;
      seat: number;
      label: string;
      occupantId: string | null;
    }> = [];
    opts.push({
      key: 'captain:0',
      rank: 'captain',
      seat: 0,
      label: t('command.fleet.rank.captain'),
      occupantId: selectedTargetFleet.admiralId ?? null,
    });
    for (let i = 0; i < info.viceSeats; i += 1) {
      opts.push({
        key: `vice:${i}`,
        rank: 'vice',
        seat: i,
        label: t('command.cmdr.officerAct.seatLabel', {
          rank: t('command.fleet.rank.vice'),
          n: i + 1,
        }),
        occupantId: selectedTargetFleet.command?.vices?.[i] ?? null,
      });
    }
    if (!isLegendary) {
      for (let i = 0; i < info.officerSeats; i += 1) {
        opts.push({
          key: `officer:${i}`,
          rank: 'officer',
          seat: i,
          label: t('command.cmdr.officerAct.seatLabel', {
            rank: t('command.fleet.rank.officer'),
            n: i + 1,
          }),
          occupantId: selectedTargetFleet.command?.officers?.[i] ?? null,
        });
      }
    }
    return opts;
  }, [selectedTargetFleet, ranksCfg, t, isLegendary]);

  const selectedTargetSeat = useMemo(() => {
    if (targetSeatOptions.length === 0) return null;
    return (
      targetSeatOptions.find((o) => o.key === targetSeatKey) ??
      targetSeatOptions[0]
    );
  }, [targetSeatOptions, targetSeatKey]);

  const pushedOutName = useMemo(() => {
    if (!selectedTargetSeat?.occupantId || !pilot || !adminConfig) return null;
    const occ = resolveAdmiralById(
      pilot,
      selectedTargetSeat.occupantId,
      adminConfig.admirals
    );
    return occ ? formatAdmiralDisplayName(occ, lang) : selectedTargetSeat.occupantId;
  }, [selectedTargetSeat, pilot, adminConfig, lang]);

  const handleOpenGallery = () => {
    openLibraryEntry('admiral', resolved.id);
    onClose();
  };

  const handleReplace = (newAdmiralId: string) => {
    if (!pilot || !fleet || !seatRank || !adminConfig) return;
    const res = assignFleetLeader(
      pilot,
      fleet.id,
      seatRank,
      seatIndex,
      newAdmiralId,
      adminConfig
    );
    if (!res.ok) {
      setActionErr(res.reason ?? 'error');
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  const handleConfirmMove = () => {
    if (!pilot || !selectedTargetFleet || !selectedTargetSeat || !adminConfig) {
      return;
    }
    const res = assignFleetLeader(
      pilot,
      selectedTargetFleet.id,
      selectedTargetSeat.rank,
      selectedTargetSeat.seat,
      resolved.id,
      adminConfig
    );
    if (!res.ok) {
      setActionErr(res.reason ?? 'error');
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  const handleConfirmRemove = () => {
    if (!pilot || !fleet || !seatRank || !adminConfig) return;
    const res = assignFleetLeader(
      pilot,
      fleet.id,
      seatRank,
      seatIndex,
      null,
      adminConfig
    );
    if (!res.ok) {
      setActionErr(res.reason ?? 'error');
      return;
    }
    commitFleetPilotUpdate(res.pilot);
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

          {/* SEC-ALL B1 — Extra role ("Chức kiêm" / Secretary) */}
          {pilot && (
            <section
              data-testid="cmdr-officer-secretary-section"
              className="rounded-lg border border-cyan-500/30 bg-slate-950/70 p-3 space-y-2.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <h3 className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                  <Award className="w-4 h-4 shrink-0 text-cyan-300" aria-hidden="true" />
                  <span>{t('sec.extraRoleLabel')}</span>
                </h3>
                <span
                  data-testid="sec-officer-current-role"
                  className="text-xs font-semibold text-slate-100 break-words"
                >
                  {currentSec && currentSecLevel
                    ? `${getSecretaryLevelDisplayName(currentSecLevel, lang)} · ${t(
                        `sec.posting.${currentSec.posting}` as 'sec.posting.with_fleet'
                      )}`
                    : t('sec.none')}
                </span>
              </div>

              {currentSec && currentSecLevel && (
                <p className="text-xs text-slate-300 break-words">
                  {t('sec.levelEffects', {
                    speedPct: currentSecLevel.speedPct,
                    minSavedHours: currentSecLevel.minSavedHours,
                    statPct: currentSecLevel.statPct,
                    buffEffectPct: currentSecLevel.buffEffectPct,
                  })}
                </p>
              )}

              {!secCfg.switchOn && (
                <p data-testid="sec-officer-disabled-reason" className="text-xs text-amber-300">
                  {t('sec.err.disabled')}
                </p>
              )}

              {secCfg.switchOn && !canBeSecretary && (
                <p data-testid="sec-officer-ineligible-reason" className="text-xs text-amber-300">
                  {t('sec.err.not_eligible')}
                </p>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                <button data-tone="edit"
                  type="button"
                  data-testid="sec-officer-appoint-btn"
                  disabled={!secCfg.switchOn || !canBeSecretary}
                  onClick={() => {
                    setSecErr(null);
                    setSecMode(secMode === 'appoint' ? 'none' : 'appoint');
                  }}
                  className="min-h-[44px] flex-1 px-3 rounded border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-cyan-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {currentSec ? t('sec.changeLevelBtn') : t('sec.appointBtn')}
                  </span>
                </button>

                {currentSec && (
                  <>
                    <button data-tone="edit"
                      type="button"
                      data-testid="sec-officer-posting-btn"
                      disabled={!secCfg.switchOn}
                      onClick={() => {
                        setSecErr(null);
                        setSecMode(secMode === 'posting' ? 'none' : 'posting');
                      }}
                      className="min-h-[44px] flex-1 px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    ><BtnIcon n="edit" />
                      <span>{t('sec.changePostingBtn')}</span>
                    </button>

                    <button data-tone="stop"
                      type="button"
                      data-testid="sec-officer-dismiss-btn"
                      onClick={handleDismissSecretary}
                      className="min-h-[44px] flex-1 px-3 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    ><BtnIcon n="remove" />
                      <span>{t('sec.dismissBtn')}</span>
                    </button>
                  </>
                )}
              </div>

              {secErr && (
                <p
                  role="alert"
                  data-testid="sec-officer-err"
                  className="text-xs text-rose-300 break-words"
                >
                  {secErr}
                </p>
              )}

              {secMode === 'appoint' && secUsage && (
                <div
                  data-testid="sec-officer-level-picker"
                  className="pt-2 border-t border-slate-800 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-slate-200">
                    {t('sec.pickLevelTitle')}
                  </div>
                  {secCfg.levels.map((lvl) => {
                    const usage = secUsage[lvl.id];
                    const isCurrent = currentSec?.levelId === lvl.id;
                    const lvlName = getSecretaryLevelDisplayName(lvl, lang);
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        data-testid={`sec-pick-level-${lvl.id}`}
                        onClick={() => handleAppointSecretary(lvl.id)}
                        className={`w-full min-h-[44px] text-left rounded border px-2.5 py-2 flex flex-col gap-0.5 cursor-pointer transition-colors ${
                          isCurrent
                            ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-50'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
                            <span>{lvlName}</span>
                          </span>
                          <span
                            data-testid={`sec-level-usage-${lvl.id}`}
                            className="font-mono-nums text-cyan-200"
                          >
                            {t('sec.usageCount', {
                              used: usage.used,
                              max: usage.max,
                            })}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-300 break-words">
                          {t('sec.levelEffects', {
                            speedPct: lvl.speedPct,
                            minSavedHours: lvl.minSavedHours,
                            statPct: lvl.statPct,
                            buffEffectPct: lvl.buffEffectPct,
                          })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {secMode === 'posting' && currentSec && currentSecLevel && (
                <div
                  data-testid="sec-officer-posting-picker"
                  className="pt-2 border-t border-slate-800 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-slate-200">
                    {t('sec.pickPostingTitle')}
                  </div>
                  {SECRETARY_POSTINGS.map((posting) => {
                    const isCurrent = currentSec.posting === posting;
                    return (
                      <button data-tone="move"
                        key={posting}
                        type="button"
                        data-testid={`sec-pick-posting-${posting}`}
                        onClick={() => handleSetPosting(posting)}
                        className={`w-full min-h-[44px] text-left rounded border px-2.5 py-2 flex flex-col gap-0.5 cursor-pointer transition-colors ${
                          isCurrent
                            ? 'border-amber-400/70 bg-amber-500/20 text-amber-50'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100'
                        }`}
                      ><BtnIcon n="move" />
                        <span className="text-xs font-semibold">
                          {t(`sec.posting.${posting}` as 'sec.posting.with_fleet')}
                        </span>
                        <span className="text-[11px] text-slate-300 break-words">
                          {t(
                            `sec.postingDesc.${posting}` as 'sec.postingDesc.with_fleet',
                            { statPct: currentSecLevel.statPct }
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ITEM 1 — Management actions: Replace / Move / Remove */}
          {canManage && (
            <section
              data-testid="cmdr-officer-actions-section"
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2.5 min-w-0"
            >
              <h3 className="text-xs font-bold text-slate-200">
                {t('command.cmdr.officerAct.title')}
              </h3>

              {inTransit && (
                <p
                  data-testid="cmdr-officer-intransit-reason"
                  className="text-xs text-amber-300"
                >
                  {t('command.cmdr.officerAct.inTransitLocked')}
                </p>
              )}

              {!inTransit && isCaptainSeat && (
                <p
                  data-testid="cmdr-officer-captain-reason"
                  className="text-xs text-amber-300"
                >
                  {t('command.cmdr.officerAct.captainLocked')}
                </p>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                <button data-tone="use"
                  type="button"
                  data-testid="cmdr-officer-replace-btn"
                  disabled={inTransit}
                  onClick={() => {
                    setActionErr(null);
                    setActionMode(actionMode === 'replace' ? 'none' : 'replace');
                  }}
                  className="min-h-[44px] flex-1 px-3 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-sky-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.cmdr.officerAct.replace')}</span>
                </button>

                <button
                  type="button"
                  data-testid="cmdr-officer-move-btn"
                  disabled={inTransit || isCaptainSeat || moveFleets.length === 0}
                  title={
                    inTransit
                      ? t('command.cmdr.officerAct.inTransitLocked')
                      : isCaptainSeat
                      ? t('command.cmdr.officerAct.captainLocked')
                      : undefined
                  }
                  onClick={() => {
                    setActionErr(null);
                    if (moveFleets[0] && !targetFleetId) {
                      setTargetFleetId(moveFleets[0].id);
                    }
                    setActionMode(actionMode === 'move' ? 'none' : 'move');
                  }}
                  className="min-h-[44px] flex-1 px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Repeat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.cmdr.officerAct.move')}</span>
                </button>

                <button
                  type="button"
                  data-testid="cmdr-officer-remove-btn"
                  disabled={inTransit || isCaptainSeat}
                  title={
                    inTransit
                      ? t('command.cmdr.officerAct.inTransitLocked')
                      : isCaptainSeat
                      ? t('command.cmdr.officerAct.captainLocked')
                      : undefined
                  }
                  onClick={() => {
                    setActionErr(null);
                    setActionMode(actionMode === 'remove' ? 'none' : 'remove');
                  }}
                  className="min-h-[44px] flex-1 px-3 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserMinus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.cmdr.officerAct.remove')}</span>
                </button>
              </div>

              {actionErr && (
                <p className="text-xs text-rose-300" data-testid="cmdr-officer-action-err">
                  {actionErr}
                </p>
              )}

              {actionMode === 'replace' && (
                <div
                  data-testid="cmdr-officer-replace-list"
                  className="pt-2 border-t border-slate-800 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-slate-300">
                    {t('command.cmdr.officerAct.pickReplacement')}
                  </div>
                  {replaceCandidates.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {t('command.cmdr.officerAct.noEligible')}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {replaceCandidates.map((cand) => {
                        const serving = findCurrentServing(pilot, cand.id, t);
                        const candClass =
                          lang === 'en' ? cand.classDef.nameEn : cand.classDef.nameVi;
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            data-testid={`cmdr-officer-replace-opt-${cand.id}`}
                            onClick={() => handleReplace(cand.id)}
                            className="w-full min-h-[44px] text-left rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-2 flex flex-col gap-0.5 cursor-pointer"
                          >
                            <span className="text-xs font-semibold text-slate-100">
                              {formatAdmiralDisplayName(cand, lang)} ·{' '}
                              <span className="text-sky-300 font-normal">{candClass}</span>
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {serving ?? t('command.cmdr.officerAct.free')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {actionMode === 'move' && selectedTargetFleet && (
                <div
                  data-testid="cmdr-officer-move-panel"
                  className="pt-2 border-t border-slate-800 space-y-2 text-xs"
                >
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">
                      {t('command.cmdr.officerAct.pickTargetFleet')}
                    </span>
                    <select
                      data-testid="cmdr-officer-move-fleet"
                      value={selectedTargetFleet.id}
                      onChange={(e) => setTargetFleetId(e.target.value)}
                      className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100"
                    >
                      {moveFleets.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">
                      {t('command.cmdr.officerAct.pickTargetSeat')}
                    </span>
                    <select
                      data-testid="cmdr-officer-move-seat"
                      value={selectedTargetSeat?.key ?? ''}
                      onChange={(e) => setTargetSeatKey(e.target.value)}
                      className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100"
                    >
                      {targetSeatOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <p
                    data-testid="cmdr-officer-move-pushout"
                    className={pushedOutName ? 'text-amber-300' : 'text-slate-400'}
                  >
                    {pushedOutName
                      ? t('command.cmdr.officerAct.willPushOut', { name: pushedOutName })
                      : t('command.cmdr.officerAct.emptySeatNote')}
                  </p>

                  <button data-tone="ok"
                    type="button"
                    data-testid="cmdr-officer-move-confirm"
                    onClick={handleConfirmMove}
                    className="w-full min-h-[44px] rounded border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold cursor-pointer"
                  ><BtnIcon n="ok" gap />
                    {t('common.confirm')}
                  </button>
                </div>
              )}

              {actionMode === 'remove' && fleet && (
                <div
                  data-testid="cmdr-officer-remove-confirm-box"
                  className="pt-2 border-t border-slate-800 space-y-2 text-xs"
                >
                  <p className="text-rose-200">
                    {t('command.cmdr.officerAct.confirmRemove', {
                      name: formatAdmiralDisplayName(resolved, lang),
                      fleet: fleet.name,
                    })}
                  </p>
                  <button data-tone="ok"
                    type="button"
                    data-testid="cmdr-officer-remove-confirm"
                    onClick={handleConfirmRemove}
                    className="w-full min-h-[44px] rounded border border-rose-400/60 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-semibold cursor-pointer"
                  ><BtnIcon n="ok" gap />
                    {t('common.confirm')}
                  </button>
                </div>
              )}
            </section>
          )}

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
            <button data-tone="see"
              type="button"
              data-testid="cmdr-officer-gallery-btn"
              onClick={handleOpenGallery}
              className="min-h-[44px] px-3.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.officerDialog.galleryBtn')}</span>
            </button>
          )}

          <button data-tone="quiet"
            type="button"
            data-testid="cmdr-officer-close-btn"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
          ><BtnIcon n="cancel" gap />
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
