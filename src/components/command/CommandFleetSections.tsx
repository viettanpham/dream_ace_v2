import { BtnIcon } from '../BtnIcon';
import { BookOpen, CornerDownLeft, Plus, UserCheck, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getEffectiveAdmiralRecruitCost,
  recruitAdmiral,
} from '../../engine/admirals';
import {
  getEnemyFleetMovesView,
  getFleetLogView,
} from '../../engine/fleetCommand';
import {
  getFactionNationFund,
  getNationalFleets,
  getRegularGearPrice,
  recallFleet,
  sanitizeFleetHireConfig,
  sanitizeFleetsConfig,
  type CapitalPoolView,
} from '../../engine/fleets';
import { getMovesView } from '../../engine/travel';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  FleetLogEntry,
  FleetLogKind,
  PilotAccount,
} from '../../types/game';
import { formatWorldDateFull } from '../../utils/worldDateFormat';
import { BaseLinkChip } from './BaseLinkChip';
import {
  buildAdmiralEffectsLines,
  commitFleetPilotUpdate,
  getAdmiralClassesList,
  getAlliedAdmiralList,
  type AlliedAdmiralListItem,
} from './fleetUiHelpers';

const LOG_FILTER_KINDS: readonly FleetLogKind[] = [
  'order_cmd',
  'order_auto',
  'arrive',
  'battle',
];

function findAutoOrderReason(
  fleetLog: readonly FleetLogEntry[] | undefined,
  fleetId: string,
  lang: 'vi' | 'en'
): string | null {
  if (!fleetLog || fleetLog.length === 0) return null;
  for (let i = fleetLog.length - 1; i >= 0; i--) {
    const e = fleetLog[i];
    if (e.fleetId === fleetId && e.kind === 'order_auto') {
      const r =
        lang === 'en'
          ? e.params?.reasonEn ?? e.params?.reasonVi
          : e.params?.reasonVi ?? e.params?.reasonEn;
      if (typeof r === 'string' && r.trim().length > 0) return r;
    }
  }
  return null;
}

export function MarchingSection({
  pilot,
  adminConfig,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}) {
  const { lang, t } = useI18n();
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const moves = useMemo(
    () => getMovesView(pilot, lang, adminConfig),
    [pilot, lang, adminConfig]
  );
  const enemyMoves = useMemo(
    () => getEnemyFleetMovesView(pilot, lang, adminConfig),
    [pilot, lang, adminConfig]
  );

  const handleRecall = (fleetId: string) => {
    const res = recallFleet(pilot, fleetId, worldDay, adminConfig.fleets, {
      source: 'commander',
      adminConfig,
    });
    if (res.ok) commitFleetPilotUpdate(res.pilot);
  };

  return (
    <div className="space-y-3 min-w-0">
      {moves.length === 0 ? (
        <p data-testid="marching-empty" className="text-xs text-slate-400">
          {t('command.fleet.marching.empty')}
        </p>
      ) : (
        <div className="space-y-2.5 min-w-0">
          {moves.map((row) => {
            const autoReason =
              row.orderedBy === 'auto' && row.kind === 'fleet'
                ? findAutoOrderReason(pilot.fleetLog, row.id, lang)
                : null;
            const orderedText =
              row.orderedBy === 'auto'
                ? autoReason
                  ? `${t('command.fleet.marching.orderedAuto')} (${autoReason})`
                  : t('command.fleet.marching.orderedAuto')
                : row.orderedByLabel;

            return (
              <div
                key={`${row.kind}-${row.id}`}
                data-testid={`marching-row-${row.id}`}
                className="rounded-lg border border-slate-800 bg-slate-950/65 p-3 space-y-2 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm min-w-0">
                    <span className="font-bold text-slate-100 break-words">
                      {row.unitLabel}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-xs text-sky-300 font-medium">
                      {row.kind === 'fleet'
                        ? t('command.fleet.marching.kindFleet')
                        : t('command.fleet.marching.kindTransfer')}
                    </span>
                  </div>

                  {row.kind === 'fleet' && (
                    <button
                      type="button"
                      data-testid={`marching-recall-${row.id}`}
                      onClick={() => handleRecall(row.id)}
                      className="min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <CornerDownLeft
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{t('command.fleet.marching.recall')}</span>
                    </button>
                  )}
                </div>

                {/* Route from -> to with BaseLinkChip + legs */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
                  <BaseLinkChip sectorId={row.from} label={row.fromName} />
                  <span className="text-slate-400">→</span>
                  <BaseLinkChip sectorId={row.to} label={row.toName} />
                  {row.legsText && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300 break-words">
                        {row.legsText}
                      </span>
                    </>
                  )}
                </div>

                {/* Progress bar + explicit % text */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    role="progressbar"
                    aria-valuenow={row.progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={row.unitLabel}
                    className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden min-w-0"
                  >
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${row.progressPct}%` }}
                    />
                  </div>
                  <span
                    data-testid={`marching-progress-${row.id}`}
                    className="text-xs font-mono-nums font-semibold text-amber-200 shrink-0"
                  >
                    {row.progressPct}%
                  </span>
                </div>

                {/* ETA + Arrival date + Ordered by */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300 min-w-0">
                  <span className="font-mono-nums text-slate-100 font-medium">
                    {t('command.fleet.marching.etaRemain', {
                      days: row.daysLeft,
                      hours: row.hoursLeft,
                    })}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-mono-nums">
                    {t('command.fleet.marching.etaArrival', {
                      date: row.etaDate,
                    })}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="break-words">
                    {t('command.fleet.marching.orderedBy', {
                      by: orderedText,
                    })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Enemy moves by intel — rendered ONLY when at least one known move */}
      {enemyMoves.length > 0 && (
        <div
          data-testid="marching-enemy-intel"
          className="pt-2.5 border-t border-slate-800/80 space-y-2 min-w-0"
        >
          <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
            {t('command.fleet.marching.enemyTitle')}
          </h4>
          <ul className="space-y-1.5 min-w-0">
            {enemyMoves.map((em) => (
              <li
                key={em.fleetId}
                data-testid={`enemy-move-${em.fleetId}`}
                className="rounded border border-rose-900/50 bg-rose-950/20 px-3 py-2 text-xs text-slate-200 flex flex-wrap items-center gap-1.5 min-w-0"
              >
                {!em.known ? (
                  <>
                    <span>
                      {lang === 'en' ? 'unknown fleet' : 'hạm đội không rõ'} →
                    </span>
                    <BaseLinkChip sectorId={em.targetId} label={em.targetName} />
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-rose-200">
                      {em.fleetName}
                    </span>
                    <span>→</span>
                    <BaseLinkChip sectorId={em.targetId} label={em.targetName} />
                    {em.daysLeft !== null && (
                      <span className="font-mono-nums text-slate-300">
                        {t('command.fleet.statusSuffix.moving', {
                          days: em.daysLeft,
                        })}
                      </span>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ReserveSection({
  pilot,
  adminConfig,
  poolView,
  hasEligibleFleet,
  onCreateFleet,
  onReinforceFleet,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  poolView: CapitalPoolView;
  hasEligibleFleet: boolean;
  onCreateFleet: () => void;
  onReinforceFleet: () => void;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const hireNationalGearAction = useGameStore((s) => s.hireNationalGear);
  const [hireAmountInput, setHireAmountInput] = useState('10');

  const fleetsCfg = sanitizeFleetsConfig(adminConfig.fleets);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);
  const parsedAmount = Number(hireAmountInput);
  const amountValid =
    hireAmountInput.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    Number.isInteger(parsedAmount) &&
    parsedAmount >= 1;
  const previewAmount = amountValid ? parsedAmount : 0;
  const unitPrice = getRegularGearPrice('national', adminConfig);
  const totalCost = previewAmount * unitPrice;
  const nationFund = getFactionNationFund(pilot, 'ally');
  const currentTotal = poolView.inFleets + poolView.reserve;
  const reserveAfter = poolView.reserve + previewAmount;
  const totalAfter = currentTotal + previewAmount;
  const ceiling = poolView.allocCeiling;

  let disabledReason: string | null = null;
  if (!fleetsCfg.switchOn || !hireCfg.enabled) {
    disabledReason = t('command.fleet.reserve.hireDisabled');
  } else if (!amountValid) {
    disabledReason = t('command.fleet.reserve.hireInvalid');
  } else if (totalAfter > ceiling) {
    disabledReason = t('command.fleet.reserve.hireOverCeiling');
  } else if (nationFund < totalCost) {
    disabledReason = t('command.fleet.reserve.hireNoFunds');
  }

  const handleHire = () => {
    if (disabledReason !== null || !amountValid) return;
    hireNationalGearAction(parsedAmount);
  };

  return (
    <div className="space-y-3 text-xs sm:text-sm min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-slate-200 min-w-0">
        {poolView.capitalId && <BaseLinkChip sectorId={poolView.capitalId} />}
        <span className="font-mono-nums text-slate-300">
          MK {poolView.capitalMk}
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span className="font-mono-nums font-semibold text-emerald-300">
          {t('fleets.pool.reserve')}: {poolView.reserve} GEAR
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span className="font-mono-nums text-slate-300">
          {t('fleets.pool.inFleets')}: {poolView.inFleets}/{poolView.cap}
        </span>
      </div>

      {/* FLEET-HIRE-1: Tuyển GEAR chính quy (tại Thủ đô) */}
      <div
        data-testid="reserve-hire-row"
        className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0"
      >
        <div className="text-xs font-semibold text-slate-100">
          {t('command.fleet.reserve.hireTitle')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            max={999_999_999}
            step={1}
            data-testid="reserve-hire-amount-input"
            value={hireAmountInput}
            onChange={(e) => setHireAmountInput(e.target.value)}
            className="w-28 min-h-[44px] md:min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
          />
          <button data-tone="buy"
            type="button"
            data-testid="reserve-hire-btn"
            disabled={disabledReason !== null}
            onClick={handleHire}
            className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="buy" gap />
            {t('command.fleet.reserve.hireBtn')}
          </button>
          {disabledReason && (
            <span
              data-testid="reserve-hire-disabled-reason"
              className="text-xs text-rose-300 font-medium"
            >
              {disabledReason}
            </span>
          )}
        </div>
        <div
          data-testid="reserve-hire-live-line"
          className="text-[11px] font-mono-nums text-sky-300 leading-snug break-words"
        >
          {t('command.fleet.reserve.hireLiveLine', {
            amount: previewAmount.toLocaleString(locale),
            price: unitPrice.toLocaleString(locale),
            cost: totalCost.toLocaleString(locale),
            reserveAfter: reserveAfter.toLocaleString(locale),
            totalAfter: totalAfter.toLocaleString(locale),
            ceiling: ceiling.toLocaleString(locale),
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button data-tone="grow"
          type="button"
          data-testid="reserve-create-fleet-btn"
          onClick={onCreateFleet}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('command.fleet.reserve.newFleet')}</span>
        </button>

        <button data-tone="move"
          type="button"
          data-testid="reserve-reinforce-btn"
          disabled={!hasEligibleFleet || poolView.reserve <= 0}
          onClick={onReinforceFleet}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-xs font-medium cursor-pointer"
        ><BtnIcon n="move" gap />
          {t('command.fleet.reserve.reinforceFleet')}
        </button>
      </div>
    </div>
  );
}

export function AdmiralsSection({
  pilot,
  adminConfig,
  onOpenAssignAdmiral,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onOpenAssignAdmiral: (item: AlliedAdmiralListItem) => void;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const classes = useMemo(() => getAdmiralClassesList(), []);
  const [selectedClassId, setSelectedClassId] = useState(
    classes[0]?.classId ?? 'dot_kich'
  );
  const [recruitError, setRecruitError] = useState<string | null>(null);
  const openLibraryEntry = useGameStore((s) => s.openLibraryEntry);

  const recruitCost = useMemo(
    () => getEffectiveAdmiralRecruitCost(pilot, adminConfig),
    [pilot, adminConfig]
  );
  const admirals = useMemo(
    () => getAlliedAdmiralList(pilot, adminConfig, lang),
    [pilot, adminConfig, lang]
  );

  const handleRecruit = () => {
    const res = recruitAdmiral(pilot, selectedClassId, adminConfig, {
      faction: 'ally',
    });
    if (!res.ok) {
      setRecruitError(
        res.reason === 'insufficient_fund'
          ? t('admirals.err.insufficientFund')
          : t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    setRecruitError(null);
    commitFleetPilotUpdate(res.pilot);
  };

  return (
    <div className="space-y-3 min-w-0">
      {/* Recruit row */}
      <div className="flex flex-wrap items-end gap-2 p-2.5 rounded border border-slate-800 bg-slate-950/60 min-w-0">
        <label className="flex-1 min-w-[180px] space-y-1">
          <span className="block text-[11px] font-medium text-slate-400">
            {t('command.fleet.admirals.classLabel')}
          </span>
          <select
            data-testid="admiral-recruit-class-select"
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setRecruitError(null);
            }}
            className="w-full min-h-[44px] md:min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {classes.map((c) => (
              <option key={c.classId} value={c.classId}>
                {lang === 'en' ? c.nameEn : c.nameVi}
              </option>
            ))}
          </select>
        </label>

        <button data-tone="buy"
          type="button"
          data-testid="admiral-recruit-btn"
          onClick={handleRecruit}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono-nums">
            {t('command.fleet.admirals.recruitBtn', {
              cost: recruitCost.toLocaleString(locale),
            })}
          </span>
        </button>
      </div>
      {recruitError && (
        <p data-testid="admiral-recruit-error" className="text-xs text-rose-300">
          {recruitError}
        </p>
      )}

      {/* Admiral rows */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
        {admirals.map((item) => {
          const tierText =
            item.resolved.tier === 'legendary'
              ? t('admirals.tier.legendary')
              : t('admirals.tier.recruit');
          const statusText = item.assignedFleetName
            ? t('command.fleet.admirals.assignedTo', {
                fleet: item.assignedFleetName,
              })
            : t('command.fleet.admirals.freeStatus');
          const buffs = buildAdmiralEffectsLines(item.resolved, lang);

          return (
            <div
              key={item.resolved.id}
              data-testid={`admiral-row-${item.resolved.id}`}
              className="rounded border border-slate-800 bg-slate-950/65 p-3 space-y-2 min-w-0"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs sm:text-sm font-bold text-slate-100 break-words">
                  {item.displayName}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
                  <span>{tierText}</span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span
                    className={
                      item.assignedFleetName
                        ? 'text-sky-300 font-medium'
                        : 'text-emerald-300 font-medium'
                    }
                  >
                    {statusText}
                  </span>
                </div>
              </div>

              {buffs.length > 0 && (
                <p className="text-[11px] text-slate-400 break-words">
                  {buffs.join(' · ')}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button data-tone="move"
                  type="button"
                  data-testid={`admiral-assign-btn-${item.resolved.id}`}
                  disabled={getNationalFleets(pilot.fleets?.ally).length === 0}
                  onClick={() => onOpenAssignAdmiral(item)}
                  className="min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.fleet.admirals.assignBtn')}</span>
                </button>

                <button data-tone="see"
                  type="button"
                  data-testid={`admiral-profile-btn-${item.resolved.id}`}
                  onClick={() => openLibraryEntry('admiral', item.resolved.id)}
                  title={t('command.fleet.admirals.profileHint')}
                  className="min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.fleet.admirals.profileBtn')}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FleetLogSection({
  pilot,
  adminConfig,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}) {
  const { lang, t } = useI18n();
  const [selectedKinds, setSelectedKinds] = useState<FleetLogKind[]>([]);

  const toggleKind = (kind: FleetLogKind) => {
    setSelectedKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const entries = useMemo(
    () =>
      getFleetLogView(pilot, {
        faction: 'ally',
        kinds: selectedKinds.length > 0 ? selectedKinds : undefined,
        newestFirst: true,
      }),
    [pilot, selectedKinds]
  );

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        {LOG_FILTER_KINDS.map((kind) => {
          const active = selectedKinds.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={active}
              data-testid={`fleet-log-filter-${kind}`}
              onClick={() => toggleKind(kind)}
              className={`min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-amber-400/80 bg-amber-500/20 text-amber-100 font-semibold'
                  : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t(`command.fleet.log.filter.${kind}` as TranslationKey)}
            </button>
          );
        })}
      </div>

      {entries.length === 0 ? (
        <p data-testid="fleet-log-empty" className="text-xs text-slate-400">
          {t('command.fleet.log.empty')}
        </p>
      ) : (
        <ul data-testid="fleet-log-list" className="space-y-1.5 min-w-0">
          {entries.map((entry, idx) => {
            const text =
              lang === 'en'
                ? entry.textEn ?? entry.textVi ?? ''
                : entry.textVi ?? entry.textEn ?? '';
            const sectorId =
              typeof entry.params?.sectorId === 'string'
                ? entry.params.sectorId
                : null;
            const kindLabel = t(
              `command.fleet.log.filter.${entry.kind}` as TranslationKey
            );

            return (
              <li
                key={`${entry.day}-${entry.fleetId}-${entry.kind}-${idx}`}
                data-testid={`fleet-log-entry-${idx}`}
                data-log-kind={entry.kind}
                className="rounded border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 flex flex-wrap items-center gap-2 min-w-0"
              >
                <span className="font-mono-nums text-slate-400 shrink-0">
                  {formatWorldDateFull(entry.day, adminConfig.worldTime, lang)}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-semibold text-sky-300 shrink-0">
                  [{kindLabel}]
                </span>
                <span className="break-words min-w-0">{text}</span>
                {sectorId && <BaseLinkChip sectorId={sectorId} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
