import { Lock, Unlock, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DOMAIN_COLOR,
  DOMAIN_LABEL,
  getRosterById,
  type RosterDomain,
  type RosterVssManager,
} from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import {
  formatEffectRow,
  getManagerEffectRows,
  isEffectActive,
} from '../../engine/baseEffects';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getSectorFaction } from '../../engine/frontline';
import {
  applyHireManager,
  getBaseManagerSeats,
  getManagerFit,
} from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  ManagerActionPayer,
  ManagerActionReason,
  ManagerStateEntry,
} from '../../types/game';
import { PilotThumbImage, useRosterThumbLookup } from '../library/PilotThumbImage';
import { safeGetSectorDisplayName } from './BaseLinkChip';

const STAT_DOMAINS: readonly {
  domain: RosterDomain;
  labelKey: TranslationKey;
}[] = [
  { domain: 'military', labelKey: 'command.staff.stat.military' },
  { domain: 'economy', labelKey: 'command.staff.stat.economy' },
  { domain: 'logistics', labelKey: 'command.staff.stat.logistics' },
  { domain: 'civil', labelKey: 'command.staff.stat.civil' },
  { domain: 'intel', labelKey: 'command.staff.stat.intel' },
];

export function formatManagerActionReason(
  reason: ManagerActionReason | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  if (!reason) return '';
  const key = `command.staff.reason.${reason}` as TranslationKey;
  return t(key);
}

interface StaffItem {
  char: RosterVssManager;
  entry: ManagerStateEntry;
  bestFit?: number;
}

export function CommandStaffTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const hireManager = useGameStore((s) => s.hireManager);
  const assignManager = useGameStore((s) => s.assignManager);
  const recallManager = useGameStore((s) => s.recallManager);
  const dismissManager = useGameStore((s) => s.dismissManager);
  const setManagerLock = useGameStore((s) => s.setManagerLock);
  const setManagersAuto = useGameStore((s) => s.setManagersAuto);

  const getThumbUrls = useRosterThumbLookup();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const showHr = nationCfg.switches.hr;
  const autoEnabled = pilot.managers?.auto ?? nationCfg.managers.autoAssign;
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);

  const [hirePayer, setHirePayer] = useState<ManagerActionPayer>('nation');
  const [showAllCandidates, setShowAllCandidates] = useState(false);
  const [pickerCharId, setPickerCharId] = useState<string | null>(null);
  const [actionReasons, setActionReasons] = useState<
    Record<string, ManagerActionReason | undefined>
  >({});
  const [autoReason, setAutoReason] = useState<ManagerActionReason | undefined>();
  const [pickerReason, setPickerReason] = useState<
    ManagerActionReason | undefined
  >();

  const nodes = getMapNodes();
  const alliedNodes = useMemo(
    () => nodes.filter((n) => getSectorFaction(pilot, n.id) === 'allied'),
    [nodes, pilot]
  );

  const byId = pilot.managers?.byId ?? {};

  const activeItems: StaffItem[] = [];
  const reserveItems: StaffItem[] = [];
  for (const [id, entry] of Object.entries(byId)) {
    if (!entry) continue;
    const ch = getRosterById(id);
    if (!ch || ch.group !== 'vss_manager') continue;
    if (entry.status === 'active' || entry.status === 'transfer') {
      activeItems.push({ char: ch, entry });
    } else if (entry.status === 'reserve') {
      reserveItems.push({ char: ch, entry });
    }
  }

  activeItems.sort((a, b) => {
    if (a.entry.status !== b.entry.status) {
      return a.entry.status === 'active' ? -1 : 1;
    }
    return a.char.name.localeCompare(b.char.name);
  });
  reserveItems.sort((a, b) => a.char.name.localeCompare(b.char.name));

  const candidateItems: StaffItem[] = [];
  if (showHr) {
    const seen = new Set<string>();
    for (const id of pilot.managers?.candidateIds ?? []) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const ch = getRosterById(id);
      if (!ch || ch.group !== 'vss_manager') continue;
      const existing = byId[id];
      if (existing && existing.status !== 'candidate') continue;
      const bestFit =
        alliedNodes.length > 0
          ? Math.max(
              ...alliedNodes.map((n) =>
                getManagerFit(pilot, id, n.id, nationCfg, lifeCfg)
              )
            )
          : 0;
      candidateItems.push({
        char: ch,
        entry: { status: 'candidate' },
        bestFit,
      });
    }
    candidateItems.sort((a, b) => {
      const diff = (b.bestFit ?? 0) - (a.bestFit ?? 0);
      return diff !== 0 ? diff : a.char.name.localeCompare(b.char.name);
    });
  }

  const displayedCandidates =
    candidateItems.length > 6 && !showAllCandidates
      ? candidateItems.slice(0, 6)
      : candidateItems;

  const pickerChar = pickerCharId ? getRosterById(pickerCharId) : undefined;
  const pickerRows = useMemo(() => {
    if (!pickerCharId) return [];
    return alliedNodes
      .map((node) => {
        const baseName = safeGetSectorDisplayName(lang, node.id);
        const fit = getManagerFit(pilot, pickerCharId, node.id, nationCfg, lifeCfg);
        const seats = getBaseManagerSeats(pilot, node.id, nationCfg, lifeCfg);
        const currentEntry = byId[pickerCharId];
        const isCurrentBase =
          currentEntry?.status === 'active' && currentEntry.sectorId === node.id;

        const occupants = Object.entries(byId)
          .filter(
            ([oid, oentry]) =>
              oid !== pickerCharId &&
              oentry &&
              (oentry.status === 'active' || oentry.status === 'transfer') &&
              oentry.sectorId === node.id &&
              getRosterById(oid)?.group === 'vss_manager'
          )
          .map(([oid, oentry]) => ({ id: oid, locked: Boolean(oentry.locked) }));

        let selectable = true;
        let seatText = t('command.staff.seatEmpty');
        let disabledReason: ManagerActionReason | undefined;

        if (!nationCfg.switches.managers) {
          selectable = false;
          disabledReason = 'switch_off';
        } else if (currentEntry?.status === 'transfer') {
          selectable = false;
          disabledReason = 'in_transfer';
        } else if (isCurrentBase) {
          selectable = false;
          seatText = t('command.staff.seatCurrent');
        } else if (seats <= 0) {
          selectable = false;
          disabledReason = 'seat_full_locked';
          seatText = t('command.staff.reason.seat_full_locked');
        } else if (occupants.length >= seats) {
          const hasUnlocked = occupants.some((o) => !o.locked);
          if (hasUnlocked) {
            seatText = t('command.staff.seatReplaceable');
          } else {
            selectable = false;
            disabledReason = 'seat_full_locked';
          }
        }

        return {
          sectorId: node.id,
          baseName,
          fit,
          seatText,
          selectable,
          disabledReason,
        };
      })
      .sort((a, b) => {
        if (b.fit !== a.fit) return b.fit - a.fit;
        if (a.selectable !== b.selectable) return a.selectable ? -1 : 1;
        return a.baseName.localeCompare(b.baseName);
      });
  }, [pickerCharId, alliedNodes, lang, pilot, nationCfg, lifeCfg, byId, t]);

  const setCardReason = (id: string, reason?: ManagerActionReason) => {
    setActionReasons((prev) => ({ ...prev, [id]: reason }));
  };

  const handleToggleAuto = () => {
    const res = setManagersAuto(!autoEnabled);
    setAutoReason(res.ok ? undefined : res.reason);
  };

  const renderCard = (item: StaffItem, group: 'active' | 'reserve' | 'candidate') => {
    const { char, entry } = item;
    const domainColor = DOMAIN_COLOR[char.domain];
    const domainLabel =
      lang === 'en' ? DOMAIN_LABEL[char.domain].en : DOMAIN_LABEL[char.domain].vi;
    const effectRows = getManagerEffectRows(char.id, nationCfg);
    const thumbUrls = getThumbUrls(char.id);
    const salaryStr = Math.round(char.salary).toLocaleString(locale);
    const hireCostStr = Math.round(char.hire).toLocaleString(locale);

    const isTransferring = entry.status === 'transfer';
    const isLocked = Boolean(entry.locked);

    let statusLine: string | null = null;
    if (group === 'active' && entry.sectorId) {
      const baseName = safeGetSectorDisplayName(lang, entry.sectorId);
      if (isTransferring) {
        const daysLeft = Math.max(
          0,
          Math.ceil((entry.arriveDay ?? rawWorldDay) - rawWorldDay)
        );
        statusLine = t('command.staff.inTransfer', {
          base: baseName,
          days: daysLeft,
        });
      } else {
        const fit = getManagerFit(
          pilot,
          char.id,
          entry.sectorId,
          nationCfg,
          lifeCfg
        );
        statusLine = t('command.staff.stationedAt', {
          base: baseName,
          fit,
        });
      }
    } else if (group === 'candidate' && item.bestFit !== undefined) {
      statusLine = t('command.staff.bestFit', { fit: item.bestFit });
    }

    const hirePrecheck =
      group === 'candidate'
        ? applyHireManager(pilot, char.id, hirePayer, nationCfg)
        : null;
    const precheckReason: ManagerActionReason | undefined =
      group === 'candidate' && hirePrecheck && !hirePrecheck.ok
        ? hirePrecheck.reason
        : group === 'active' && isTransferring
          ? 'in_transfer'
          : !nationCfg.switches.managers
            ? 'switch_off'
            : undefined;
    const displayReason = actionReasons[char.id] ?? precheckReason;

    return (
      <article
        key={char.id}
        data-testid={`staff-card-${char.id}`}
        className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 flex flex-col gap-3 min-w-0"
      >
        {/* Top identity row */}
        <div className="flex items-start gap-3 min-w-0">
          <PilotThumbImage
            urls={thumbUrls}
            alt={char.name}
            code={char.code}
            accentColor={domainColor}
            fallbackMode="silhouette"
            emptyBadge={t('library.noImagesBadge')}
            containerClassName="w-16 h-16 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
          />

          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <h3 className="text-sm font-bold text-slate-100 break-words">
                {char.name}
              </h3>
              {isLocked && (
                <span
                  data-testid={`staff-lock-icon-${char.id}`}
                  title={t('command.staff.lockedBadge')}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-300"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                </span>
              )}
            </div>

            <div className="text-xs text-slate-300 break-words">{char.title}</div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span
                style={{
                  borderColor: domainColor,
                  color: domainColor,
                  backgroundColor: `${domainColor}18`,
                }}
                className="inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium"
              >
                {domainLabel}
              </span>
              <span className="font-mono-nums text-xs text-amber-300">
                {t('command.staff.salaryMonth', { amount: salaryStr })}
              </span>
            </div>

            {statusLine && (
              <div
                data-testid={`staff-status-${char.id}`}
                className={`text-xs font-medium break-words ${
                  isTransferring ? 'text-cyan-300' : 'text-emerald-300'
                }`}
              >
                {statusLine}
              </div>
            )}
          </div>
        </div>

        {/* 5 Stat bars with full names */}
        <div
          data-testid={`staff-stats-${char.id}`}
          className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-slate-800/70 min-w-0"
        >
          {STAT_DOMAINS.map((st, idx) => {
            const val = Math.max(0, Math.min(10, Math.round(char.stats[idx] ?? 0)));
            const color = DOMAIN_COLOR[st.domain];
            return (
              <div key={st.domain} className="flex items-center gap-2 text-xs min-w-0">
                <span className="w-20 shrink-0 text-slate-300 truncate">
                  {t(st.labelKey)}
                </span>
                <div className="flex-1 h-2 rounded bg-slate-800 overflow-hidden min-w-[40px]">
                  <div
                    className="h-full rounded transition-all"
                    style={{
                      width: `${val * 10}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>
                <span className="w-6 text-right font-mono-nums text-slate-200 shrink-0">
                  {val}
                </span>
              </div>
            );
          })}
        </div>

        {/* Effect rows */}
        {effectRows.length > 0 && (
          <ul
            data-testid={`staff-effects-${char.id}`}
            className="flex flex-col gap-1 pt-2 border-t border-slate-800/70 text-xs min-w-0"
          >
            {effectRows.map((row, idx) => {
              const active = isEffectActive(row.key);
              const label = formatEffectRow(row, lang);
              return (
                <li
                  key={`${row.key}-${idx}`}
                  data-effect-active={active ? 'true' : 'false'}
                  className={`break-words ${
                    active ? 'text-slate-200' : 'text-slate-500'
                  }`}
                >
                  <span>{label}</span>
                  {!active && (
                    <span className="ml-1.5 text-[11px] text-slate-500">
                      · {t('command.staff.laterTag')}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 min-w-0">
          {group === 'candidate' && (
            <button
              type="button"
              data-testid={`staff-hire-btn-${char.id}`}
              disabled={Boolean(hirePrecheck && !hirePrecheck.ok)}
              onClick={() => {
                const res = hireManager(char.id, hirePayer);
                setCardReason(char.id, res.ok ? undefined : res.reason);
              }}
              className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs font-semibold transition-colors ${
                hirePrecheck && !hirePrecheck.ok
                  ? 'border-slate-700 bg-slate-800/50 text-slate-500 cursor-not-allowed'
                  : 'border-amber-400/80 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 cursor-pointer'
              }`}
            >
              {t('command.staff.btnHire', { cost: hireCostStr })}
            </button>
          )}

          {group === 'reserve' && (
            <>
              <button
                type="button"
                data-testid={`staff-assign-btn-${char.id}`}
                disabled={!nationCfg.switches.managers}
                onClick={() => {
                  setPickerReason(undefined);
                  setPickerCharId(char.id);
                }}
                className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs font-semibold transition-colors ${
                  !nationCfg.switches.managers
                    ? 'border-slate-700 bg-slate-800/50 text-slate-500 cursor-not-allowed'
                    : 'border-indigo-400/80 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 cursor-pointer'
                }`}
              >
                {t('command.staff.btnAssign')}
              </button>
              <button
                type="button"
                data-testid={`staff-lock-btn-${char.id}`}
                onClick={() => {
                  const res = setManagerLock(char.id, !isLocked);
                  setCardReason(char.id, res.ok ? undefined : res.reason);
                }}
                className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                {isLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{t('command.staff.btnUnlock')}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('command.staff.btnLock')}</span>
                  </>
                )}
              </button>
              {showHr && (
                <button
                  type="button"
                  data-testid={`staff-dismiss-btn-${char.id}`}
                  onClick={() => {
                    const res = dismissManager(char.id);
                    setCardReason(char.id, res.ok ? undefined : res.reason);
                  }}
                  className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                >
                  {t('command.staff.btnDismiss')}
                </button>
              )}
            </>
          )}

          {group === 'active' && (
            <>
              <button
                type="button"
                data-testid={`staff-transfer-btn-${char.id}`}
                disabled={!nationCfg.switches.managers || isTransferring}
                onClick={() => {
                  setPickerReason(undefined);
                  setPickerCharId(char.id);
                }}
                className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs font-semibold transition-colors ${
                  !nationCfg.switches.managers || isTransferring
                    ? 'border-slate-700 bg-slate-800/50 text-slate-500 cursor-not-allowed'
                    : 'border-indigo-400/80 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 cursor-pointer'
                }`}
              >
                {t('command.staff.btnTransfer')}
              </button>

              <button
                type="button"
                data-testid={`staff-recall-btn-${char.id}`}
                onClick={() => {
                  const res = recallManager(char.id);
                  setCardReason(char.id, res.ok ? undefined : res.reason);
                }}
                className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {t('command.staff.btnRecall')}
              </button>

              <button
                type="button"
                data-testid={`staff-lock-btn-${char.id}`}
                onClick={() => {
                  const res = setManagerLock(char.id, !isLocked);
                  setCardReason(char.id, res.ok ? undefined : res.reason);
                }}
                className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                {isLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{t('command.staff.btnUnlock')}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('command.staff.btnLock')}</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>

        {displayReason && (
          <p
            data-testid={`staff-reason-${char.id}`}
            data-reason={displayReason}
            className="text-xs text-rose-300 break-words"
          >
            {formatManagerActionReason(displayReason, t)}
          </p>
        )}
      </article>
    );
  };

  return (
    <div data-testid="command-staff-tab" className="flex flex-col gap-5 min-w-0">
      {/* Auto-assign toggle bar */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-sm font-medium text-slate-100">
            {t('command.staff.autoAssign')}
          </span>
          {autoReason && (
            <span
              data-testid="staff-auto-reason"
              data-reason={autoReason}
              className="text-xs text-rose-300"
            >
              {formatManagerActionReason(autoReason, t)}
            </span>
          )}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoEnabled}
          data-testid="staff-auto-toggle"
          onClick={handleToggleAuto}
          className={`min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border text-xs font-semibold cursor-pointer transition-colors ${
            autoEnabled
              ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700 bg-slate-800/80 text-slate-300'
          }`}
        >
          {autoEnabled ? t('command.staff.autoOn') : t('command.staff.autoOff')}
        </button>
      </div>

      {/* Group 1: Active / Transfer */}
      <section data-testid="staff-group-active" className="flex flex-col gap-3 min-w-0">
        <h2
          data-testid="staff-heading-active"
          className="text-sm font-semibold text-slate-100"
        >
          {t('command.staff.groupActive', { count: activeItems.length })}
        </h2>
        {activeItems.length === 0 ? (
          <p className="text-xs text-slate-400">{t('command.staff.emptyGroup')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
            {activeItems.map((it) => renderCard(it, 'active'))}
          </div>
        )}
      </section>

      {/* Group 2: Reserve */}
      <section data-testid="staff-group-reserve" className="flex flex-col gap-3 min-w-0">
        <h2
          data-testid="staff-heading-reserve"
          className="text-sm font-semibold text-slate-100"
        >
          {t('command.staff.groupReserve', { count: reserveItems.length })}
        </h2>
        {reserveItems.length === 0 ? (
          <p className="text-xs text-slate-400">{t('command.staff.emptyGroup')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
            {reserveItems.map((it) => renderCard(it, 'reserve'))}
          </div>
        )}
      </section>

      {/* Group 3: Candidates (only when switches.hr is ON) */}
      {showHr && (
        <section
          data-testid="staff-group-candidates"
          className="flex flex-col gap-3 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h2
              data-testid="staff-heading-candidates"
              className="text-sm font-semibold text-slate-100"
            >
              {t('command.staff.groupCandidates', {
                count: candidateItems.length,
              })}
            </h2>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400">{t('command.staff.payerLabel')}:</span>
              <button
                type="button"
                data-testid="staff-payer-nation"
                onClick={() => setHirePayer('nation')}
                className={`min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border cursor-pointer ${
                  hirePayer === 'nation'
                    ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 font-semibold'
                    : 'border-slate-700 bg-slate-900/80 text-slate-300'
                }`}
              >
                {t('command.staff.payerNation')} (
                {Math.round(pilot.nationFund ?? 0).toLocaleString(locale)})
              </button>
              <button
                type="button"
                data-testid="staff-payer-commander"
                onClick={() => setHirePayer('commander')}
                className={`min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded border cursor-pointer ${
                  hirePayer === 'commander'
                    ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 font-semibold'
                    : 'border-slate-700 bg-slate-900/80 text-slate-300'
                }`}
              >
                {t('command.staff.payerCommander')} (
                {Math.round(pilot.credits ?? 0).toLocaleString(locale)})
              </button>
            </div>
          </div>

          {candidateItems.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('command.staff.emptyGroup')}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                {displayedCandidates.map((it) => renderCard(it, 'candidate'))}
              </div>
              {candidateItems.length > 6 && (
                <div>
                  <button
                    type="button"
                    data-testid="staff-candidates-show-more"
                    onClick={() => setShowAllCandidates((v) => !v)}
                    className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-amber-300 cursor-pointer"
                  >
                    {showAllCandidates
                      ? t('command.staff.showLess')
                      : t('command.staff.showMore', {
                          count: candidateItems.length - 6,
                        })}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Allied base picker modal for Bổ nhiệm / Điều chuyển */}
      {pickerCharId && pickerChar && (
        <div
          data-testid="staff-base-picker"
          role="dialog"
          aria-modal="true"
          aria-label={t('command.staff.pickerTitle', { name: pickerChar.name })}
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#0D1320] p-4 flex flex-col gap-3 max-h-[85vh] overflow-y-auto min-w-0">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-slate-100 truncate">
                {t('command.staff.pickerTitle', { name: pickerChar.name })}
              </h3>
              <button
                type="button"
                data-testid="staff-base-picker-close"
                onClick={() => {
                  setPickerCharId(null);
                  setPickerReason(undefined);
                }}
                aria-label={t('command.staff.pickerClose')}
                className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pickerReason && (
              <p
                data-testid="staff-picker-error"
                data-reason={pickerReason}
                className="text-xs text-rose-300"
              >
                {formatManagerActionReason(pickerReason, t)}
              </p>
            )}

            {pickerRows.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('command.staff.pickerEmpty')}
              </p>
            ) : (
              <div className="flex flex-col gap-2 min-w-0">
                {pickerRows.map((row) => (
                  <button
                    key={row.sectorId}
                    type="button"
                    data-testid={`staff-picker-base-${row.sectorId}`}
                    disabled={!row.selectable}
                    onClick={() => {
                      if (!row.selectable) return;
                      const res = assignManager(pickerCharId, row.sectorId);
                      if (res.ok) {
                        setPickerCharId(null);
                        setPickerReason(undefined);
                      } else {
                        setPickerReason(res.reason);
                      }
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded border text-left text-xs flex flex-col gap-0.5 transition-colors ${
                      row.selectable
                        ? 'border-slate-700 bg-slate-900/90 hover:border-amber-400/70 hover:bg-slate-800 text-slate-100 cursor-pointer'
                        : 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span className="font-medium break-words">
                      {t('command.staff.pickerRow', {
                        base: row.baseName,
                        seat: row.seatText,
                        fit: row.fit,
                      })}
                    </span>
                    {row.disabledReason && (
                      <span
                        data-testid={`staff-picker-reason-${row.sectorId}`}
                        data-reason={row.disabledReason}
                        className="text-[11px] text-rose-400"
                      >
                        {formatManagerActionReason(row.disabledReason, t)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
