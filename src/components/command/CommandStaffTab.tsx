import { BtnIcon } from '../BtnIcon';
import { ChevronDown, ChevronRight, Lock, Unlock, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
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
import {
  getSectorFaction,
  isVisible,
  neighbours,
} from '../../engine/frontline';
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
import { groupBasesByHops } from '../../utils/baseListGroups';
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

interface AlliedBaseStaffGroupItem {
  sectorId: string;
  name: string;
  hop: number;
  seats: number;
  activeManagers: StaffItem[];
  transferManagers: StaffItem[];
}

interface AlliedHopStaffGroup {
  hop: number;
  key: string;
  bases: AlliedBaseStaffGroupItem[];
}

const BASE_LINK_SENTINEL = '__STAFF_BASE_LINK__';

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
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);

  const getThumbUrls = useRosterThumbLookup();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );
  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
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
  const [collapsedHops, setCollapsedHops] = useState<Record<string, boolean>>({});
  const [collapsedBases, setCollapsedBases] = useState<Record<string, boolean>>({});

  const byId = pilot.managers?.byId ?? {};

  const staffGrouping = useMemo(() => {
    const mapNodes = getMapNodes();
    const allied = mapNodes.filter(
      (n) => getSectorFaction(pilot, n.id) === 'allied'
    );
    const alliedIds = new Set(allied.map((n) => n.id));
    const capitalHomeIds = allied
      .filter((n) => n.baseType === 'capital')
      .map((n) => n.id);
    const homeIds =
      capitalHomeIds.length > 0 ? capitalHomeIds : allied.map((n) => n.id);

    const groupedHops = groupBasesByHops(
      mapNodes.map((n) => ({
        id: n.id,
        name: safeGetSectorDisplayName(lang, n.id),
      })),
      neighbours,
      homeIds,
      (id) => alliedIds.has(id)
    );

    const mgrById = pilot.managers?.byId ?? {};
    const activeBySector = new Map<string, StaffItem[]>();
    const transferBySector = new Map<string, StaffItem[]>();
    const orphanActive: StaffItem[] = [];
    const reserve: StaffItem[] = [];

    for (const [id, entry] of Object.entries(mgrById)) {
      if (!entry) continue;
      const ch = getRosterById(id);
      if (!ch || ch.group !== 'vss_manager') continue;
      if (entry.status === 'active') {
        if (entry.sectorId && alliedIds.has(entry.sectorId)) {
          const list = activeBySector.get(entry.sectorId) ?? [];
          list.push({ char: ch, entry });
          activeBySector.set(entry.sectorId, list);
        } else {
          orphanActive.push({ char: ch, entry });
        }
      } else if (entry.status === 'transfer') {
        if (entry.sectorId && alliedIds.has(entry.sectorId)) {
          const list = transferBySector.get(entry.sectorId) ?? [];
          list.push({ char: ch, entry });
          transferBySector.set(entry.sectorId, list);
        } else {
          orphanActive.push({ char: ch, entry });
        }
      } else if (entry.status === 'reserve') {
        reserve.push({ char: ch, entry });
      }
    }

    for (const list of activeBySector.values()) {
      list.sort((a, b) => a.char.name.localeCompare(b.char.name));
    }
    for (const list of transferBySector.values()) {
      list.sort((a, b) => a.char.name.localeCompare(b.char.name));
    }
    orphanActive.sort((a, b) => a.char.name.localeCompare(b.char.name));
    reserve.sort((a, b) => a.char.name.localeCompare(b.char.name));

    let totalActive = 0;
    let totalSeats = 0;
    const hopGroups: AlliedHopStaffGroup[] = [];

    for (const grp of groupedHops) {
      if (grp.ids.length === 0) continue;
      const bases: AlliedBaseStaffGroupItem[] = grp.ids.map((sectorId) => {
        const name = safeGetSectorDisplayName(lang, sectorId);
        const seats = getBaseManagerSeats(pilot, sectorId, nationCfg, lifeCfg);
        const activeManagers = activeBySector.get(sectorId) ?? [];
        const transferManagers = transferBySector.get(sectorId) ?? [];
        totalActive += activeManagers.length;
        totalSeats += seats;
        return {
          sectorId,
          name,
          hop: grp.hop,
          seats,
          activeManagers,
          transferManagers,
        };
      });
      hopGroups.push({
        hop: grp.hop,
        key: grp.hop < 0 ? 'other' : String(grp.hop),
        bases,
      });
    }

    return {
      alliedNodes: allied,
      hopGroups,
      totalActive,
      totalSeats,
      reserveItems: reserve,
      orphanActiveItems: orphanActive,
    };
  }, [pilot, lang, nationCfg, lifeCfg]);

  const alliedNodes = staffGrouping.alliedNodes;
  const reserveItems = staffGrouping.reserveItems;

  const allCollapsed =
    staffGrouping.hopGroups.length > 0 &&
    staffGrouping.hopGroups.every(
      (grp) =>
        Boolean(collapsedHops[grp.key]) &&
        grp.bases.every((b) => Boolean(collapsedBases[b.sectorId]))
    );

  const handleToggleAll = () => {
    if (allCollapsed) {
      setCollapsedHops({});
      setCollapsedBases({});
      return;
    }
    const nextHops: Record<string, boolean> = {};
    const nextBases: Record<string, boolean> = {};
    for (const grp of staffGrouping.hopGroups) {
      nextHops[grp.key] = true;
      for (const base of grp.bases) {
        nextBases[base.sectorId] = true;
      }
    }
    setCollapsedHops(nextHops);
    setCollapsedBases(nextBases);
  };

  const handleOpenBaseOnMap = (sectorId: string) => {
    if (!isVisible(pilot, sectorId)) return;
    setActiveTab('map');
    selectSector(sectorId);
    requestMapFocus(sectorId);
  };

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

    let statusContent: ReactNode = null;
    if (group === 'active' && entry.sectorId) {
      const targetSectorId = entry.sectorId;
      const baseName = safeGetSectorDisplayName(lang, targetSectorId);
      const baseVisible = isVisible(pilot, targetSectorId);
      const templateStr = isTransferring
        ? t('command.staff.inTransfer', {
            base: BASE_LINK_SENTINEL,
            days: Math.max(
              0,
              Math.ceil((entry.arriveDay ?? rawWorldDay) - rawWorldDay)
            ),
          })
        : t('command.staff.stationedAt', {
            base: BASE_LINK_SENTINEL,
            fit: getManagerFit(
              pilot,
              char.id,
              targetSectorId,
              nationCfg,
              lifeCfg
            ),
          });
      const [prefixText, suffixText = ''] = templateStr.split(BASE_LINK_SENTINEL);
      const baseNode = baseVisible ? (
        <button
          type="button"
          data-testid={`staff-base-link-${char.id}`}
          onClick={() => handleOpenBaseOnMap(targetSectorId)}
          className="inline underline decoration-dotted underline-offset-2 text-amber-200 hover:text-amber-100 cursor-pointer text-left break-words font-semibold"
        >
          {baseName}
        </button>
      ) : (
        <span>{baseName}</span>
      );
      statusContent = (
        <>
          {prefixText}
          {baseNode}
          {suffixText}
        </>
      );
    } else if (group === 'candidate' && item.bestFit !== undefined) {
      statusContent = t('command.staff.bestFit', { fit: item.bestFit });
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

            {statusContent && (
              <div
                data-testid={`staff-status-${char.id}`}
                className={`text-xs font-medium break-words ${
                  isTransferring ? 'text-cyan-300' : 'text-emerald-300'
                }`}
              >
                {statusContent}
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
        {group === 'candidate' && hirePayer === 'commander' && (
          <WalletPayBox
            balance={pilot.credits ?? 0}
            cost={char.hire}
            testId={`staff-wallet-pay-${char.id}`}
          />
        )}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 min-w-0">
          {group === 'candidate' && (
            <button data-tone="buy"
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
            ><BtnIcon n="buy" gap />
              {t('command.staff.btnHire', { cost: hireCostStr })}
            </button>
          )}

          {group === 'reserve' && (
            <>
              <button data-tone="move"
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
              ><BtnIcon n="move" gap />
                {t('command.staff.btnAssign')}
              </button>
              <button data-tone="see"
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
                <button data-tone="stop"
                  type="button"
                  data-testid={`staff-dismiss-btn-${char.id}`}
                  onClick={() => {
                    const res = dismissManager(char.id);
                    setCardReason(char.id, res.ok ? undefined : res.reason);
                  }}
                  className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 cursor-pointer"
                ><BtnIcon n="remove" gap />
                  {t('command.staff.btnDismiss')}
                </button>
              )}
            </>
          )}

          {group === 'active' && (
            <>
              <button data-tone="move"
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
              ><BtnIcon n="move" gap />
                {t('command.staff.btnTransfer')}
              </button>

              <button data-tone="move"
                type="button"
                data-testid={`staff-recall-btn-${char.id}`}
                onClick={() => {
                  const res = recallManager(char.id);
                  setCardReason(char.id, res.ok ? undefined : res.reason);
                }}
                className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
              ><BtnIcon n="recall" gap />
                {t('command.staff.btnRecall')}
              </button>

              <button data-tone="see"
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

      {/* Group 1: Active / Transfer grouped by hop distance and allied base */}
      <section data-testid="staff-group-active" className="flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h2
            data-testid="staff-heading-active"
            className="text-sm font-semibold text-slate-100"
          >
            {t('command.staff.activeHeader', {
              count: staffGrouping.totalActive,
              seats: staffGrouping.totalSeats,
            })}
          </h2>
          {staffGrouping.hopGroups.length > 0 && (
            <button data-tone="quiet"
              type="button"
              data-testid="staff-toggle-all"
              onClick={handleToggleAll}
              className="min-h-[44px] md:min-h-[32px] px-3 py-1 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer shrink-0"
            ><BtnIcon n="fold" gap />
              {allCollapsed
                ? t('command.staff.expandAll')
                : t('command.staff.collapseAll')}
            </button>
          )}
        </div>

        {staffGrouping.hopGroups.length === 0 ? (
          <p className="text-xs text-slate-400">{t('command.staff.emptyGroup')}</p>
        ) : (
          <div className="flex flex-col gap-3 min-w-0">
            {staffGrouping.hopGroups.map((hopGrp) => {
              const hopExpanded = !collapsedHops[hopGrp.key];
              const nationName =
                t('command.overview.vssLeaderSubtitle') || 'Liên Minh VSS';
              const hopLabel =
                hopGrp.hop === 0
                  ? t('command.staff.hopGroup0', { nation: nationName })
                  : hopGrp.hop > 0
                    ? t('command.staff.hopGroupN', {
                        n: hopGrp.bases.length,
                        k: hopGrp.hop,
                      })
                    : t('map.baseList.groupOther', {
                        n: hopGrp.bases.length,
                      });

              return (
                <div
                  key={hopGrp.key}
                  data-testid={`staff-hop-group-${hopGrp.key}`}
                  className="rounded-lg border border-slate-800/90 bg-slate-950/40 overflow-hidden min-w-0"
                >
                  <button
                    type="button"
                    data-testid={`staff-hop-toggle-${hopGrp.key}`}
                    aria-expanded={hopExpanded}
                    onClick={() =>
                      setCollapsedHops((prev) => ({
                        ...prev,
                        [hopGrp.key]: hopExpanded,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left bg-slate-900/70 hover:bg-slate-900 text-xs font-semibold text-slate-100 cursor-pointer min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0 break-words">
                      {hopExpanded ? (
                        <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                      )}
                      <span className="break-words">{hopLabel}</span>
                    </span>
                  </button>

                  <div
                    className={
                      hopExpanded
                        ? 'p-2.5 flex flex-col gap-2.5 min-w-0'
                        : 'hidden'
                    }
                  >
                    {hopGrp.bases.map((base) => {
                      const baseExpanded = !collapsedBases[base.sectorId];
                      const assigned = base.activeManagers.length;
                      const missing = Math.max(0, base.seats - assigned);
                      const pct =
                        base.seats > 0
                          ? Math.min(
                              100,
                              Math.round((assigned / base.seats) * 100)
                            )
                          : 0;
                      const baseCards = [
                        ...base.activeManagers,
                        ...base.transferManagers,
                      ];
                      return (
                        <div
                          key={base.sectorId}
                          data-testid={`staff-base-group-${base.sectorId}`}
                          className="rounded-md border border-slate-800/80 bg-slate-900/40 min-w-0"
                        >
                          <button
                            type="button"
                            data-testid={`staff-base-toggle-${base.sectorId}`}
                            aria-expanded={baseExpanded}
                            onClick={() =>
                              setCollapsedBases((prev) => ({
                                ...prev,
                                [base.sectorId]: baseExpanded,
                              }))
                            }
                            className="w-full min-h-[44px] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-900/80 text-xs cursor-pointer min-w-0"
                          >
                            <span className="flex items-center gap-1.5 min-w-0 flex-1 break-words">
                              {baseExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              )}
                              <span
                                data-testid={`staff-base-summary-${base.sectorId}`}
                                className="text-slate-200 font-medium break-words"
                              >
                                {t('command.staff.baseSeats', {
                                  base: base.name,
                                  assigned,
                                  seats: base.seats,
                                })}
                                {missing > 0 && (
                                  <span className="text-amber-300">
                                    {' - '}
                                    {t('command.staff.baseMissing', {
                                      missing,
                                    })}
                                  </span>
                                )}
                              </span>
                            </span>
                            <span className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden shrink-0">
                              <span
                                className={`block h-full rounded-full ${
                                  missing === 0 && base.seats > 0
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </span>
                          </button>

                          <div
                            className={
                              baseExpanded ? 'p-2.5 pt-1 min-w-0' : 'hidden'
                            }
                          >
                            {baseCards.length === 0 ? (
                              <p className="text-xs text-slate-400">
                                {t('command.staff.emptyGroup')}
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                                {baseCards.map((it) =>
                                  renderCard(it, 'active')
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {staffGrouping.orphanActiveItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
            {staffGrouping.orphanActiveItems.map((it) =>
              renderCard(it, 'active')
            )}
          </div>
        )}
      </section>

      {/* Group 2: Reserve */}
      <section data-testid="staff-group-reserve" className="flex flex-col gap-3 min-w-0">
        <h2
          data-testid="staff-heading-reserve"
          className="text-sm font-semibold text-slate-100"
        >
          {t('command.staff.reserveGroup', { count: reserveItems.length })}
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
                  <button data-tone="quiet"
                    type="button"
                    data-testid="staff-candidates-show-more"
                    onClick={() => setShowAllCandidates((v) => !v)}
                    className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-amber-300 cursor-pointer"
                  ><BtnIcon n="fold" gap />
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
