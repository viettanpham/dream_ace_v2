import { BtnIcon } from '../BtnIcon';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
import { getRosterById } from '../../data/characterRoster';
import { getReinforceAvailability } from '../../engine/baseReinforce';
import { formatEffectRow } from '../../engine/baseEffects';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import {
  findConflictingActivePolicy,
  formatPolicyDisplayName,
  getAlliedNationName,
  getPolicyGroup,
  getPolicyMap,
  sanitizePilotNationPolicies,
} from '../../engine/nationPolicies';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  CouncilPolicyPayload,
  ManagerActionPayer,
  NationInboxItem,
  NationPolicyDef,
  NationPolicyEffect,
  NationRiskLevel,
  PilotNationPoliciesState,
  PolicyGroup,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { formatWorldDateFull } from '../../utils/worldDateFormat';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import {
  BaseSituationDialog,
  dispatchInboxDecision,
  type InboxDecisionButtonKind,
} from './BaseSituationDialog';
import { CmdrHelpInboxCard } from './CmdrHelpInboxCard';
import { EventInboxCard } from './EventInboxCard';
import { ReinforceBulkBar } from './ReinforceBulkBar';
import { CouncilOpProposalCard } from './WorldOpsOverviewBlock';
import { useCommandReadOnly } from './CommandReadOnlyContext';
import { getEventsCatalog } from '../../engine/event3';

const RISK_STYLE: Record<NationRiskLevel, string> = {
  safe: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300',
  medium: 'border-amber-500/60 bg-amber-500/15 text-amber-300',
  danger: 'border-rose-500/60 bg-rose-500/15 text-rose-300',
};

const LOWER_IS_BETTER_EFFECT_KEYS: ReadonlySet<string> = new Set([
  'supplyDecayPct',
  'garrisonUpkeepPct',
  'tensionRatePct',
  'raidChancePct',
  'siegeTakenPct',
  'siegeDamageTakenPct',
  'pirateUnansweredPenaltyPct',
  'pirateUnansweredPct',
  'repairFeePct',
  'recruitCostPct',
  'supplyCostPct',
  'buildTimePct',
  'buildCostPct',
  'deathPct',
  'pairTensionPct',
  'marketTaxPct',
  'mineCostPct',
  'pirateMult',
]);

function isDownsideEffectRow(row: NationPolicyEffect): boolean {
  if (!Number.isFinite(row.value)) return false;
  if (row.key.startsWith('rankMult_')) {
    return row.value < 100;
  }
  if (row.key === 'pirateMult') {
    return row.value > 1;
  }
  if (LOWER_IS_BETTER_EFFECT_KEYS.has(row.key)) {
    return row.value > 0;
  }
  return row.value < 0;
}

interface ParsedPolicyItemInfo {
  group: PolicyGroup;
  slot: number | null;
  fromId: string | null;
  toId: string | null;
  hasExplicitTo: boolean;
  defA: NationPolicyDef | undefined;
  defB: NationPolicyDef | undefined;
  fromName: string;
  toName: string;
  gainText: string;
  lossText: string;
  hasVoteCounts: boolean;
  votesFor: number;
  votesAgainst: number;
  voters: Array<{ id: string; name: string; yes: boolean }>;
  conflictName: string | null;
}

function parseCouncilPolicyItem(
  item: NationInboxItem,
  policyMap: Map<string, NationPolicyDef>,
  sanitizedPolicies: PilotNationPoliciesState | undefined,
  nationName: string,
  lang: 'vi' | 'en',
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
): ParsedPolicyItemInfo {
  const rawPayload =
    item.payload && typeof item.payload === 'object'
      ? (item.payload as Partial<CouncilPolicyPayload>)
      : undefined;

  const fromId =
    typeof rawPayload?.from === 'string' && rawPayload.from.trim().length > 0
      ? rawPayload.from.trim()
      : null;
  const hasExplicitTo = Boolean(rawPayload && 'to' in rawPayload);
  const toId =
    typeof rawPayload?.to === 'string' && rawPayload.to.trim().length > 0
      ? rawPayload.to.trim()
      : null;

  const defA = fromId ? policyMap.get(fromId) : undefined;
  const defB = toId ? policyMap.get(toId) : undefined;

  const group: PolicyGroup =
    rawPayload?.group === 'posture' || rawPayload?.group === 'domestic'
      ? rawPayload.group
      : defB
        ? getPolicyGroup(defB)
        : defA
          ? getPolicyGroup(defA)
          : 'domestic';

  const slot =
    typeof rawPayload?.slot === 'number' &&
    Number.isInteger(rawPayload.slot) &&
    rawPayload.slot >= 0
      ? rawPayload.slot
      : null;

  const emptySlotLabel = t('command.inbox.policyEmptySlot');
  const clearSlotLabel = t('command.inbox.policyClearSlot');

  const formatPolicyId = (
    id: string | null,
    def: NationPolicyDef | undefined
  ): string => {
    if (!id) return emptySlotLabel;
    if (!def) return `[${nationName}] ${id}`;
    return formatPolicyDisplayName(def, nationName, lang);
  };

  const fromName = formatPolicyId(fromId, defA);
  const toName = toId
    ? formatPolicyId(toId, defB)
    : hasExplicitTo
      ? clearSlotLabel
      : '—';

  const positiveRows = defB
    ? defB.effects.filter((row) => !isDownsideEffectRow(row))
    : [];
  const gainText =
    positiveRows.length > 0
      ? positiveRows.map((row) => formatEffectRow(row, lang)).join(' · ')
      : '—';

  const rawDownside = defB
    ? (lang === 'en' ? defB.downsideEn : defB.downsideVi)?.trim() ?? ''
    : '';
  const lossText = rawDownside.length > 0 ? rawDownside : '—';

  const hasVoteCounts =
    typeof rawPayload?.votesFor === 'number' ||
    typeof rawPayload?.votesAgainst === 'number';
  const votesFor =
    typeof rawPayload?.votesFor === 'number' && Number.isFinite(rawPayload.votesFor)
      ? Math.max(0, Math.floor(rawPayload.votesFor))
      : 0;
  const votesAgainst =
    typeof rawPayload?.votesAgainst === 'number' &&
    Number.isFinite(rawPayload.votesAgainst)
      ? Math.max(0, Math.floor(rawPayload.votesAgainst))
      : 0;

  const voters: Array<{ id: string; name: string; yes: boolean }> = [];
  if (Array.isArray(rawPayload?.votes)) {
    for (const entry of rawPayload.votes) {
      if (!entry || typeof entry !== 'object') continue;
      for (const [managerId, yesVal] of Object.entries(entry)) {
        const char = getRosterById(managerId);
        voters.push({
          id: managerId,
          name: char?.name ?? managerId,
          yes: Boolean(yesVal),
        });
      }
    }
  }

  let conflictName: string | null = null;
  if (toId && sanitizedPolicies) {
    const otherActive: string[] = [];
    sanitizedPolicies.slots.posture.forEach((id, idx) => {
      if (!id) return;
      if (group === 'posture' && slot === idx) return;
      otherActive.push(id);
    });
    sanitizedPolicies.slots.domestic.forEach((id, idx) => {
      if (!id) return;
      if (group === 'domestic' && slot === idx) return;
      otherActive.push(id);
    });
    const conflictId = findConflictingActivePolicy(toId, otherActive, policyMap);
    if (conflictId) {
      conflictName = formatPolicyId(conflictId, policyMap.get(conflictId));
    }
  }

  return {
    group,
    slot,
    fromId,
    toId,
    hasExplicitTo,
    defA,
    defB,
    fromName,
    toName,
    gainText,
    lossText,
    hasVoteCounts,
    votesFor,
    votesAgainst,
    voters,
    conflictName,
  };
}

export type CommandInboxTabMode = 'full' | 'decisions' | 'history';

export interface CommandInboxTabProps {
  mode?: CommandInboxTabMode;
  isCommander?: boolean;
}

export function CommandInboxTab({
  mode = 'full',
  isCommander: isCommanderProp,
}: CommandInboxTabProps) {
  const { lang, t } = useI18n();
  const { readOnly, isCommander: ctxIsCommander } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );
  const worldTimeCfg = adminConfig?.worldTime;
  const nationName = useMemo(() => getAlliedNationName(lang), [lang]);
  const policyMap = useMemo(() => getPolicyMap(nationCfg), [nationCfg]);
  const sanitizedPolicies = useMemo(
    () => sanitizePilotNationPolicies(pilot.nationPolicies, nationCfg),
    [pilot.nationPolicies, nationCfg]
  );

  const [showClosed, setShowClosed] = useState(false);
  const [expandedClosedId, setExpandedClosedId] = useState<string | null>(null);
  const [payerById, setPayerById] = useState<Record<string, ManagerActionPayer>>(
    {}
  );
  const [reasonsById, setReasonsById] = useState<Record<string, string>>({});
  const [situationTarget, setSituationTarget] = useState<{
    itemId: string;
    sectorId: string;
  } | null>(null);

  const viewerIsCommander = isCommanderProp ?? ctxIsCommander ?? !readOnly;

  const allItems = pilot.nationInbox?.items ?? [];

  const { openItems, closedItems } = useMemo(() => {
    const open: NationInboxItem[] = [];
    const closed: NationInboxItem[] = [];
    for (const it of allItems) {
      if (it.status === 'open') open.push(it);
      else closed.push(it);
    }
    open.sort(
      (a, b) => a.deadlineDay - b.deadlineDay || b.createdDay - a.createdDay
    );
    closed.reverse();
    return { openItems: open, closedItems: closed };
  }, [allItems]);

  const activeDialogItem = useMemo(() => {
    if (!situationTarget) return null;
    return allItems.find((i) => i.id === situationTarget.itemId) ?? null;
  }, [allItems, situationTarget]);

  const formatCouncilPick = (item: NationInboxItem): string => {
    if (item.councilPick === 'partial') {
      return t('command.inbox.pick.partial', {
        amount: Math.max(0, Math.round(item.councilAmount ?? 0)).toLocaleString(
          locale
        ),
      });
    }
    const key = `command.inbox.pick.${item.councilPick}` as TranslationKey;
    return t(key);
  };

  const handleDecision = (
    item: NationInboxItem,
    btn: InboxDecisionButtonKind
  ) => {
    let res;
    if (
      item.kind === 'council_policy' ||
      item.kind === 'council_cmdr_share'
    ) {
      res = resolveInboxItem(item.id, btn === 'reject' ? 'reject' : 'approve');
    } else if (btn === 'approve') {
      const chosenPayer: ManagerActionPayer = viewerIsCommander
        ? payerById[item.id] ?? 'nation'
        : 'nation';
      res = resolveInboxItem(item.id, 'approve', chosenPayer);
    } else {
      res = dispatchInboxDecision(resolveInboxItem, item, btn);
    }
    if (res.ok) {
      setReasonsById((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    } else if (res.reason) {
      const key = `command.inbox.reason.${res.reason}` as TranslationKey;
      setReasonsById((prev) => ({
        ...prev,
        [item.id]: t(key),
      }));
    }
  };

  const isHistoryMode = mode === 'history';
  const isInteractiveDecisions = !isHistoryMode && !readOnly;
  const showOpenSection = !isHistoryMode || openItems.length > 0;
  const showClosedSection = mode !== 'decisions' && closedItems.length > 0;
  const closedExpanded = isHistoryMode || showClosed;

  return (
    <div data-testid="command-inbox-tab" className="flex flex-col gap-4 min-w-0">
      {isHistoryMode && openItems.length === 0 && closedItems.length === 0 && (
        <div
          data-testid="command-inbox-history-empty"
          className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs sm:text-sm text-slate-400"
        >
          {t('battle.radioEmptyHistory')}
        </div>
      )}

      {isInteractiveDecisions && <ReinforceBulkBar items={openItems} />}

      {/* Open items */}
      {showOpenSection &&
        (openItems.length === 0 ? (
          <div
            data-testid="command-inbox-empty"
            className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs sm:text-sm text-slate-400"
          >
            {t('command.inbox.emptyOpen')}
          </div>
        ) : (
        <div
          data-testid="command-inbox-open-list"
          className="flex flex-col gap-3 min-w-0"
        >
          {openItems.map((item) => {
            const kindKey = `command.inbox.kind.${item.kind}` as TranslationKey;
            const riskKey = `command.inbox.risk.${item.risk}` as TranslationKey;
            const remainingDays = item.deadlineDay - rawWorldDay;
            const deadlineText =
              remainingDays > 0
                ? t('command.inbox.deadlineRemaining', {
                    duration: formatWorldDuration(remainingDays, lang),
                  })
                : t('command.inbox.deadlineDue');
            const expiryText =
              item.risk === 'danger'
                ? t('command.inbox.expiryRule.danger')
                : t('command.inbox.expiryRule.auto');
            const cardReason = reasonsById[item.id];

            if (item.kind === 'council_op') {
              return (
                <CouncilOpProposalCard
                  key={item.id}
                  item={item}
                  worldDay={rawWorldDay}
                  readOnly={!isInteractiveDecisions}
                  onDecide={(id, choice) => {
                    const res = resolveInboxItem(id, choice);
                    if (res.ok) {
                      setReasonsById((prev) => {
                        if (!prev[id]) return prev;
                        const next = { ...prev };
                        delete next[id];
                        return next;
                      });
                    } else if (res.reason) {
                      setReasonsById((prev) => ({
                        ...prev,
                        [id]: res.reason!,
                      }));
                    }
                  }}
                />
              );
            }

            if (item.kind === 'base_event' || item.kind === 'nation_event') {
              return (
                <EventInboxCard
                  key={item.id}
                  item={item}
                  remainingDays={remainingDays}
                  isInteractive={isInteractiveDecisions}
                  cardReason={cardReason}
                  onResolve={(id, choice, payer) => {
                    const res = resolveInboxItem(id, choice, payer);
                    if (res.ok) {
                      setReasonsById((prev) => {
                        if (!prev[id]) return prev;
                        const next = { ...prev };
                        delete next[id];
                        return next;
                      });
                    } else if (res.reason) {
                      const key =
                        `command.inbox.reason.${res.reason}` as TranslationKey;
                      setReasonsById((prev) => ({
                        ...prev,
                        [id]: t(key),
                      }));
                    }
                  }}
                />
              );
            }

            if (item.kind === 'reinforce_request') {
              const payload = (item.payload ?? {}) as Record<string, unknown>;
              const avail = getReinforceAvailability(
                pilot,
                item.sectorId ?? '',
                adminConfig?.baseLife
              );
              // Letters from older saves may ask for more GEAR than exists
              const need = Math.min(
                avail.total,
                Math.max(1, Math.floor(Number(payload.need ?? item.amount ?? 1)))
              );
              return (
                <div
                  key={item.id}
                  data-testid={`inbox-reinforce-${item.id}`}
                  className="rounded-lg border border-cyan-500/40 bg-slate-900/90 p-3.5 space-y-2.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-cyan-200 min-w-0">
                      {item.sectorId && <BaseLinkChip sectorId={item.sectorId} />}
                      <span>{
                        need > 0
                          ? t('baseReinforce.inbox.title', { need: need.toLocaleString(locale) })
                          : t('baseReinforce.inbox.titleNone')
                      }</span>
                    </div>
                    <span className="text-xs font-mono-nums text-slate-400">
                      {remainingDays > 0
                        ? t('command.inbox.deadlineRemaining', {
                            duration: formatWorldDuration(remainingDays, lang),
                          })
                        : t('command.inbox.deadlineDue')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 break-words">
                    {t('baseReinforce.inbox.availLine', {
                      cap: avail.capital.toLocaleString(locale),
                      fleet: avail.fleet.toLocaleString(locale),
                    })}
                  </p>
                  <p className="text-[11px] text-slate-400 break-words">
                    {t('baseReinforce.inbox.autoRule')}
                  </p>
                  {cardReason && (
                    <p className="text-xs text-rose-300 break-words">
                      {cardReason}
                    </p>
                  )}
                  {isInteractiveDecisions && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button data-tone="move"
                        type="button"
                        data-testid={`inbox-reinforce-approve-${item.id}`}
                        onClick={() => {
                          const res = resolveInboxItem(item.id, 'approve');
                          if (!res.ok && res.reason) {
                            setReasonsById((prev) => ({
                              ...prev,
                              [item.id]: t(
                                `command.inbox.reason.${res.reason}` as TranslationKey
                              ),
                            }));
                          }
                        }}
                        disabled={avail.total < 1}
                        className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      ><BtnIcon n="move" gap />
                        {t('baseReinforce.inbox.approveBtn')}
                      </button>
                      <button data-tone="stop"
                        type="button"
                        data-testid={`inbox-reinforce-reject-${item.id}`}
                        onClick={() => {
                          resolveInboxItem(item.id, 'reject');
                        }}
                        className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                      ><BtnIcon n="no" gap />
                        {t('baseReinforce.inbox.rejectBtn')}
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            if (item.kind === 'cmdr_help') {
              return (
                <CmdrHelpInboxCard
                  key={item.id}
                  item={item}
                  pilot={pilot}
                  remainingDays={remainingDays}
                  isInteractive={isInteractiveDecisions}
                  cardReason={cardReason}
                  onResolve={(id, choice, editedAmount) => {
                    const res = resolveInboxItem(
                      id,
                      choice,
                      undefined,
                      editedAmount
                    );
                    if (res.ok) {
                      setReasonsById((prev) => {
                        if (!prev[id]) return prev;
                        const next = { ...prev };
                        delete next[id];
                        return next;
                      });
                    } else if (res.reason) {
                      const key = `command.inbox.reason.${res.reason}` as TranslationKey;
                      setReasonsById((prev) => ({
                        ...prev,
                        [id]: t(key),
                      }));
                    }
                  }}
                />
              );
            }

            if (item.kind === 'council_cmdr_share') {
              const rawPayload =
                item.payload && typeof item.payload === 'object'
                  ? (item.payload as {
                      newPct?: number;
                      oldPct?: number;
                    })
                  : {};
              const newPct =
                typeof rawPayload.newPct === 'number' &&
                Number.isFinite(rawPayload.newPct)
                  ? Math.max(0, Math.min(100, Math.round(rawPayload.newPct)))
                  : 0;
              const oldPct =
                typeof rawPayload.oldPct === 'number' &&
                Number.isFinite(rawPayload.oldPct)
                  ? Math.max(0, Math.min(100, Math.round(rawPayload.oldPct)))
                  : typeof pilot.cmdrNationSharePct === 'number'
                    ? Math.max(0, Math.min(100, Math.round(pilot.cmdrNationSharePct)))
                    : 0;
              const daysLeft = Math.max(0, Math.ceil(remainingDays));

              return (
                <article
                  key={item.id}
                  data-testid={`inbox-card-${item.id}`}
                  className="rounded-lg border border-amber-500/35 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <h3
                      data-testid={`inbox-cmdr-share-title-${item.id}`}
                      className="text-sm font-semibold text-amber-200 break-words min-w-0"
                    >
                      {t('command.inbox.cmdrShareTitle', { pct: newPct })}
                    </h3>
                    <span
                      data-testid={`inbox-risk-${item.id}`}
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold shrink-0 ${RISK_STYLE[item.risk]}`}
                    >
                      {t(riskKey)}
                    </span>
                  </div>

                  <div className="rounded border border-slate-800 bg-slate-950/65 px-3 py-2 flex flex-col gap-1 text-xs text-slate-200 font-mono-nums min-w-0">
                    <p
                      data-testid={`inbox-cmdr-share-current-${item.id}`}
                      className="break-words"
                    >
                      {t('command.inbox.cmdrShareCurrent', {
                        cur: oldPct,
                        next: newPct,
                      })}
                    </p>
                    <p
                      data-testid={`inbox-cmdr-share-days-${item.id}`}
                      className="text-slate-300 break-words"
                    >
                      {remainingDays > 0
                        ? t('command.inbox.cmdrShareDaysLeft', {
                            days: daysLeft,
                          })
                        : t('command.inbox.cmdrShareAutoDue')}
                    </p>
                  </div>

                  <p
                    data-testid={`inbox-cmdr-share-auto-rule-${item.id}`}
                    className="text-xs text-slate-400 break-words"
                  >
                    {remainingDays > 0
                      ? t('command.inbox.cmdrShareAutoRule', {
                          days: daysLeft,
                        })
                      : t('command.inbox.cmdrShareAutoDue')}
                  </p>

                  {isInteractiveDecisions && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
                      <button data-tone="ok"
                        type="button"
                        data-testid={`inbox-btn-approve-${item.id}`}
                        onClick={() => handleDecision(item, 'approve')}
                        className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="ok" gap />
                        {t('command.inbox.btnCmdrShareApprove')}
                      </button>
                      <button data-tone="stop"
                        type="button"
                        data-testid={`inbox-btn-reject-${item.id}`}
                        onClick={() => handleDecision(item, 'reject')}
                        className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="no" gap />
                        {t('command.inbox.btnCmdrShareReject')}
                      </button>
                    </div>
                  )}

                  {cardReason && (
                    <p
                      data-testid={`inbox-reason-${item.id}`}
                      className="text-xs text-rose-300 font-medium break-words"
                    >
                      {cardReason}
                    </p>
                  )}
                </article>
              );
            }

            if (item.kind === 'council_policy') {
              const info = parseCouncilPolicyItem(
                item,
                policyMap,
                sanitizedPolicies,
                nationName,
                lang,
                t
              );
              const groupLabel = t(
                `command.policy.groupTag.${info.group}` as TranslationKey
              );
              const titleText =
                info.slot !== null
                  ? t('command.inbox.policyTitleWithSlot', {
                      group: groupLabel,
                      slot: info.slot + 1,
                    })
                  : t('command.inbox.policyTitleNoSlot', {
                      group: groupLabel,
                    });
              const policyDeadlineText =
                remainingDays > 0
                  ? t('command.inbox.policyDeadlineRemaining', {
                      duration: formatWorldDuration(remainingDays, lang),
                    })
                  : t('command.inbox.policyDeadlineDue');

              return (
                <article
                  key={item.id}
                  data-testid={`inbox-card-${item.id}`}
                  className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
                >
                  {/* Title + risk pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 break-words min-w-0">
                      {titleText}
                    </h3>
                    <span
                      data-testid={`inbox-risk-${item.id}`}
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold shrink-0 ${RISK_STYLE[item.risk]}`}
                    >
                      {t(riskKey)}
                    </span>
                  </div>

                  {/* Change box */}
                  <div
                    data-testid={`inbox-policy-change-${item.id}`}
                    className="rounded border border-slate-800 bg-slate-950/65 px-3 py-2 flex flex-col gap-1 text-xs text-slate-200 min-w-0"
                  >
                    <p className="break-words">
                      {t('command.inbox.policyRunning', {
                        name: info.fromName,
                      })}
                    </p>
                    <p className="font-semibold text-slate-100 break-words">
                      {t('command.inbox.policyPropose', {
                        name: info.toName,
                      })}
                    </p>
                  </div>

                  {/* Pros & Cons */}
                  <div className="flex flex-col gap-1 text-xs min-w-0">
                    <p
                      data-testid={`inbox-policy-gain-${item.id}`}
                      className="text-emerald-200/95 break-words"
                    >
                      {t('command.inbox.policyGain', { text: info.gainText })}
                    </p>
                    <p
                      data-testid={`inbox-policy-loss-${item.id}`}
                      className="text-amber-200/95 break-words"
                    >
                      {t('command.inbox.policyLoss', { text: info.lossText })}
                    </p>
                  </div>

                  {/* Council vote tally + deadline */}
                  <div className="flex flex-col gap-1 text-xs text-slate-300 min-w-0">
                    <p
                      data-testid={`inbox-policy-votes-${item.id}`}
                      className="font-mono-nums text-slate-200 break-words"
                    >
                      {t('command.inbox.policyVotes', {
                        forCount: info.votesFor,
                        againstCount: info.votesAgainst,
                      })}
                    </p>
                    <p className="font-mono-nums text-slate-400 break-words">
                      <span>{policyDeadlineText}</span>
                      <span aria-hidden="true"> · </span>
                      <span data-testid={`inbox-expiry-rule-${item.id}`}>
                        {expiryText}
                      </span>
                    </p>
                  </div>

                  {/* Conflict reason if any */}
                  {info.conflictName && (
                    <p
                      data-testid={`inbox-policy-conflict-${item.id}`}
                      className="text-xs text-amber-300 font-medium break-words"
                    >
                      {t('command.inbox.policyConflictReason', {
                        name: info.conflictName,
                      })}
                    </p>
                  )}

                  {/* Buttons: ONLY [Chấp thuận] [Từ chối] */}
                  {isInteractiveDecisions && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 min-w-0">
                      <button data-tone="ok"
                        type="button"
                        data-testid={`inbox-btn-approve-${item.id}`}
                        onClick={() => handleDecision(item, 'approve')}
                        className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="ok" gap />
                        {t('command.inbox.btnPolicyApprove')}
                      </button>
                      <button data-tone="stop"
                        type="button"
                        data-testid={`inbox-btn-reject-${item.id}`}
                        onClick={() => handleDecision(item, 'reject')}
                        className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="no" gap />
                        {t('command.inbox.btnPolicyReject')}
                      </button>
                    </div>
                  )}

                  {cardReason && (
                    <p
                      data-testid={`inbox-reason-${item.id}`}
                      className="text-xs text-rose-300 font-medium break-words"
                    >
                      {cardReason}
                    </p>
                  )}
                </article>
              );
            }

            const baseName = item.sectorId
              ? safeGetSectorDisplayName(lang, item.sectorId)
              : null;
            const baseState = item.sectorId
              ? pilot.baseStates?.[item.sectorId]
              : undefined;
            const chipBorder =
              baseState?.life && baseState.faction !== 'neutral'
                ? getSecurityBand(baseState.life.score, lifeCfg).band.colorHex
                : '#94a3b8';

            return (
              <article
                key={item.id}
                data-testid={`inbox-card-${item.id}`}
                className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
              >
                {/* Title row: "Xin trợ cấp · [base chip] · 12.000 CR" */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm font-semibold text-slate-100 min-w-0">
                  <span>
                    {t(item.payload?.campRelief ? 'command.inbox.kind.campRelief' : kindKey)}
                  </span>
                  {item.sectorId && baseName && (
                    <Fragment>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      {isInteractiveDecisions ? (
                        <button
                          type="button"
                          data-testid={`inbox-base-chip-${item.id}`}
                          onClick={() =>
                            setSituationTarget({
                              itemId: item.id,
                              sectorId: item.sectorId!,
                            })
                          }
                          style={{ borderColor: chipBorder }}
                          className="inline-flex items-center justify-center min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded border text-xs font-medium bg-slate-950/90 text-slate-100 hover:bg-slate-800 cursor-pointer max-w-full"
                        >
                          <span className="truncate max-w-full">{baseName}</span>
                        </button>
                      ) : (
                        <span
                          style={{ borderColor: chipBorder }}
                          className="inline-flex items-center justify-center px-2.5 py-1 rounded border text-xs font-medium bg-slate-950/90 text-slate-200 max-w-full"
                        >
                          <span className="truncate max-w-full">{baseName}</span>
                        </span>
                      )}
                    </Fragment>
                  )}
                  {item.amount !== undefined && (
                    <Fragment>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-nums text-amber-300">
                        {Math.round(item.amount).toLocaleString(locale)} CR
                      </span>
                    </Fragment>
                  )}
                </div>

                {/* Proposal + deadline + risk */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-200 min-w-0">
                  <span className="font-mono-nums">
                    {t('command.inbox.councilPickPrefix')}{' '}
                    <strong className="font-semibold text-slate-100">
                      {formatCouncilPick(item)}
                    </strong>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-nums text-slate-300">
                    {deadlineText}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    data-testid={`inbox-risk-${item.id}`}
                    className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${RISK_STYLE[item.risk]}`}
                  >
                    {t(riskKey)}
                  </span>
                </div>

                {/* Expiry rule */}
                <p
                  data-testid={`inbox-expiry-rule-${item.id}`}
                  className="text-xs text-slate-400"
                >
                  {expiryText}
                </p>

                {/* Paying source selector + 3 decision buttons */}
                {isInteractiveDecisions && (() => {
                  const selectedPayer: ManagerActionPayer = viewerIsCommander
                    ? payerById[item.id] ?? 'nation'
                    : 'nation';
                  const commanderShort =
                    selectedPayer === 'commander' &&
                    typeof item.amount === 'number' &&
                    Number.isFinite(item.amount) &&
                    item.amount > 0 &&
                    Math.round(pilot.credits ?? 0) < Math.round(item.amount);
                  const chosenSourceLabel = t(
                    `command.inbox.payer.${selectedPayer}` as TranslationKey
                  );
                  return (
                    <div className="flex flex-col gap-2 pt-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <label
                          htmlFor={`inbox-payer-select-${item.id}`}
                          className="text-xs font-medium text-slate-300 shrink-0"
                        >
                          {t('command.inbox.payer.label')}
                        </label>
                        <select
                          id={`inbox-payer-select-${item.id}`}
                          data-testid={`inbox-payer-select-${item.id}`}
                          value={selectedPayer}
                          onChange={(e) => {
                            const nextVal: ManagerActionPayer =
                              e.target.value === 'commander' && viewerIsCommander
                                ? 'commander'
                                : 'nation';
                            setPayerById((prev) => ({
                              ...prev,
                              [item.id]: nextVal,
                            }));
                          }}
                          className="min-h-[44px] md:min-h-[34px] px-2.5 py-1 rounded border border-slate-700 bg-slate-950 text-slate-100 text-xs font-medium cursor-pointer max-w-full"
                        >
                          <option value="nation">
                            {t('command.inbox.payer.nation')}
                          </option>
                          {viewerIsCommander && (
                            <option value="commander">
                              {t('command.inbox.payer.commander')}
                            </option>
                          )}
                        </select>
                      </div>
                      {selectedPayer === 'commander' && (
                        <WalletPayBox
                          balance={pilot.credits ?? 0}
                          cost={item.amount}
                          testId={`inbox-wallet-pay-${item.id}`}
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <button data-tone="auto"
                          type="button"
                          data-testid={`inbox-btn-council-${item.id}`}
                          onClick={() => handleDecision(item, 'council')}
                          className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        ><BtnIcon n="auto" gap />
                          {t('command.inbox.btnCouncil')}
                        </button>
                        <button data-tone="ok"
                          type="button"
                          data-testid={`inbox-btn-approve-${item.id}`}
                          disabled={commanderShort}
                          onClick={() => handleDecision(item, 'approve')}
                          className={`min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border text-xs font-semibold whitespace-nowrap ${
                            commanderShort
                              ? 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed'
                              : 'border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 cursor-pointer'
                          }`}
                        ><BtnIcon n="ok" gap />
                          {t('command.inbox.btnApprove')}
                        </button>
                        <button data-tone="stop"
                          type="button"
                          data-testid={`inbox-btn-reject-${item.id}`}
                          onClick={() => handleDecision(item, 'reject')}
                          className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        ><BtnIcon n="no" gap />
                          {t('command.inbox.btnReject')}
                        </button>
                        <span
                          data-testid={`inbox-payer-chosen-${item.id}`}
                          className="text-xs text-slate-300 break-words"
                        >
                          {t('command.inbox.payer.chosen', {
                            source: chosenSourceLabel,
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {cardReason && (
                  <p
                    data-testid={`inbox-reason-${item.id}`}
                    className="text-xs text-rose-300 font-medium"
                  >
                    {cardReason}
                  </p>
                )}
              </article>
            );
          })}
        </div>
        ))}

      {/* Closed items collapsed section (expanded directly in history mode) */}
      {showClosedSection && (
        <section className="rounded-lg border border-slate-800 bg-slate-900/60 min-w-0">
          {!isHistoryMode && (
            <button
              type="button"
              data-testid="inbox-closed-toggle"
              aria-expanded={showClosed}
              onClick={() => setShowClosed((prev) => !prev)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-800/40 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                {showClosed ? (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {t('command.inbox.closedToggle', { count: closedItems.length })}
                </span>
              </span>
            </button>
          )}

          {closedExpanded && (
            <ul
              data-testid="command-inbox-closed-list"
              className={`divide-y divide-slate-800/70 px-3.5 pb-3 min-w-0 ${isHistoryMode ? 'pt-2' : ''}`}
            >
              {closedItems.map((item) => {
                const isExpanded = expandedClosedId === item.id;
                const statusKey =
                  `command.inbox.status.${item.status}` as TranslationKey;
                const statusText = t(statusKey);
                const resolvedKey = item.resolvedBy
                  ? (`command.inbox.resolvedBy.${item.resolvedBy}` as TranslationKey)
                  : null;
                const resolvedByText = resolvedKey ? t(resolvedKey) : '—';
                const resolvedWhenText =
                  typeof item.resolvedDay === 'number' &&
                  Number.isFinite(item.resolvedDay)
                    ? formatWorldDateFull(item.resolvedDay, worldTimeCfg, lang)
                    : '—';

                if (item.kind === 'base_event' || item.kind === 'nation_event') {
                  const rowId = String(item.payload?.rowId ?? '');
                  const row = getEventsCatalog(adminConfig).find(
                    (e) => e.id === rowId
                  );
                  const evName = row
                    ? lang === 'en'
                      ? row.nameEn
                      : row.nameVi
                    : rowId || t(`command.inbox.kind.${item.kind}` as TranslationKey);
                  const sId = String(item.payload?.sectorId ?? item.sectorId ?? '');
                  const place = sId
                    ? ` · ${safeGetSectorDisplayName(lang, sId)}`
                    : '';
                  return (
                    <li
                      key={item.id}
                      data-testid={`inbox-closed-row-${item.id}`}
                      className="py-1.5 text-xs text-slate-300 min-w-0"
                    >
                      <div className="px-2 py-1.5 rounded flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="font-semibold text-slate-200 break-words">
                          {evName}
                          {place}
                        </span>
                        <span className="text-slate-400 font-mono-nums shrink-0">
                          {statusText} · {resolvedByText} · {resolvedWhenText}
                        </span>
                      </div>
                    </li>
                  );
                }

                if (item.kind === 'council_cmdr_share') {
                  const rawPayload =
                    item.payload && typeof item.payload === 'object'
                      ? (item.payload as {
                          newPct?: number;
                          oldPct?: number;
                        })
                      : {};
                  const newPct =
                    typeof rawPayload.newPct === 'number' &&
                    Number.isFinite(rawPayload.newPct)
                      ? Math.max(0, Math.min(100, Math.round(rawPayload.newPct)))
                      : 0;
                  const oldPct =
                    typeof rawPayload.oldPct === 'number' &&
                    Number.isFinite(rawPayload.oldPct)
                      ? Math.max(0, Math.min(100, Math.round(rawPayload.oldPct)))
                      : 0;
                  return (
                    <li
                      key={item.id}
                      data-testid={`inbox-closed-row-${item.id}`}
                      className="py-1.5 text-xs text-slate-300 min-w-0"
                    >
                      <div className="px-2 py-1.5 rounded flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="font-semibold text-slate-200 break-words">
                          {t('command.inbox.history.cmdrShareSummary', {
                            cur: oldPct,
                            next: newPct,
                          })}
                        </span>
                        <span className="text-slate-400 font-mono-nums shrink-0">
                          {statusText} · {resolvedByText} · {resolvedWhenText}
                        </span>
                      </div>
                    </li>
                  );
                }

                if (item.kind === 'council_policy') {
                  const info = parseCouncilPolicyItem(
                    item,
                    policyMap,
                    sanitizedPolicies,
                    nationName,
                    lang,
                    t
                  );
                  const rawPayload =
                    item.payload && typeof item.payload === 'object'
                      ? (item.payload as Partial<CouncilPolicyPayload>)
                      : undefined;
                  const groupLabel = t(
                    `command.policy.groupTag.${info.group}` as TranslationKey
                  );
                  const slotLabel =
                    info.slot !== null
                      ? t('command.inbox.history.slotLabel', {
                          group: groupLabel,
                          slot: info.slot + 1,
                        })
                      : null;
                  const summaryTitle = slotLabel
                    ? t('command.inbox.history.policySummaryTitle', {
                        slotLabel,
                        from: info.fromName,
                        to: info.toName,
                      })
                    : t('command.inbox.history.policySummaryNoSlot', {
                        from: info.fromName,
                        to: info.toName,
                      });
                  const proposedAtText = t('command.inbox.history.proposedAt', {
                    created: Number.isFinite(item.createdDay)
                      ? formatWorldDateFull(item.createdDay, worldTimeCfg, lang)
                      : '—',
                    deadline: Number.isFinite(item.deadlineDay)
                      ? formatWorldDateFull(item.deadlineDay, worldTimeCfg, lang)
                      : '—',
                  });
                  const contentText = slotLabel
                    ? t('command.inbox.history.policyContent', {
                        slotLabel,
                        from: info.fromName,
                        to: info.toName,
                      })
                    : t('command.inbox.history.policyContentNoSlot', {
                        from: info.fromName,
                        to: info.toName,
                      });
                  const forVal =
                    typeof rawPayload?.votesFor === 'number' &&
                    Number.isFinite(rawPayload.votesFor)
                      ? info.votesFor
                      : '—';
                  const againstVal =
                    typeof rawPayload?.votesAgainst === 'number' &&
                    Number.isFinite(rawPayload.votesAgainst)
                      ? info.votesAgainst
                      : '—';
                  const outcomeText =
                    item.status === 'approved'
                      ? t('command.inbox.history.outcomeChanged', {
                          target: info.toName,
                        })
                      : t('command.inbox.history.outcomeKept');

                  return (
                    <li
                      key={item.id}
                      data-testid={`inbox-closed-row-${item.id}`}
                      className="py-1.5 text-xs text-slate-300 min-w-0"
                    >
                      <button
                        type="button"
                        data-testid={`inbox-closed-toggle-${item.id}`}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedClosedId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        className="w-full min-h-[44px] md:min-h-[36px] px-2 py-1.5 rounded flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-800/40 cursor-pointer min-w-0"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
                          {isExpanded ? (
                            <ChevronDown
                              className="w-3.5 h-3.5 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="w-3.5 h-3.5 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-slate-200 font-medium break-words min-w-0">
                            {summaryTitle}
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-1.5 text-slate-400">
                          <span>{statusText}</span>
                          <span aria-hidden="true">·</span>
                          <span>{resolvedByText}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-nums">{resolvedWhenText}</span>
                        </span>
                      </button>

                      {isExpanded && (
                        <div
                          data-testid={`inbox-closed-detail-${item.id}`}
                          className="mt-1 mb-1 rounded border border-slate-800 bg-slate-950/70 p-2.5 flex flex-col gap-1 text-xs text-slate-300 min-w-0"
                        >
                          <p className="text-slate-400 break-words">
                            {proposedAtText}
                          </p>
                          <p className="text-slate-200 break-words">
                            {contentText}
                          </p>
                          <p className="text-emerald-200/95 break-words">
                            {t('command.inbox.policyGain', {
                              text: info.gainText,
                            })}
                          </p>
                          <p className="text-amber-200/95 break-words">
                            {t('command.inbox.policyLoss', {
                              text: info.lossText,
                            })}
                          </p>
                          <p className="font-mono-nums text-slate-200 break-words">
                            {t('command.inbox.history.councilVotes', {
                              forCount: forVal,
                              againstCount: againstVal,
                            })}
                          </p>
                          {info.voters.length > 0 && (
                            <p
                              data-testid={`inbox-closed-voters-${item.id}`}
                              className="text-slate-400 break-words"
                            >
                              {info.voters
                                .map(
                                  (v) =>
                                    `${v.name} (${
                                      v.yes
                                        ? t('command.inbox.history.voteYes')
                                        : t('command.inbox.history.voteNo')
                                    })`
                                )
                                .join(' · ')}
                            </p>
                          )}
                          <p
                            data-testid={`inbox-closed-result-${item.id}`}
                            className="font-medium text-slate-100 break-words"
                          >
                            {t('command.inbox.history.resultLine', {
                              who: resolvedByText,
                              when: resolvedWhenText,
                              outcome: outcomeText,
                            })}
                          </p>
                        </div>
                      )}
                    </li>
                  );
                }

                const kindKey =
                  `command.inbox.kind.${item.kind}` as TranslationKey;
                const baseName = item.sectorId
                  ? safeGetSectorDisplayName(lang, item.sectorId)
                  : null;
                const amountDisplay =
                  item.amount !== undefined
                    ? `${Math.round(item.amount).toLocaleString(locale)} CR`
                    : '—';
                const paidDisplay =
                  item.paidAmount !== undefined
                    ? `${Math.round(item.paidAmount).toLocaleString(locale)} CR`
                    : null;
                const subsidyPayerText =
                  item.resolvedPayer === 'commander' ||
                  item.resolvedChoice === 'commander_wallet'
                    ? t('command.inbox.payer.commander')
                    : item.resolvedPayer === 'nation' ||
                        item.status === 'approved'
                      ? t('command.inbox.payer.nation')
                      : '—';

                return (
                  <li
                    key={item.id}
                    data-testid={`inbox-closed-row-${item.id}`}
                    className="py-1.5 text-xs text-slate-300 min-w-0"
                  >
                    <button
                      type="button"
                      data-testid={`inbox-closed-toggle-${item.id}`}
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedClosedId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      className="w-full min-h-[44px] md:min-h-[36px] px-2 py-1.5 rounded flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-800/40 cursor-pointer min-w-0"
                    >
                      <span className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {isExpanded ? (
                          <ChevronDown
                            className="w-3.5 h-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="w-3.5 h-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {t(item.payload?.campRelief ? 'command.inbox.kind.campRelief' : kindKey)}
                        </span>
                        {baseName && (
                          <>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-200 font-medium">
                              {baseName}
                            </span>
                          </>
                        )}
                        {item.amount !== undefined && (
                          <>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono-nums">
                              {paidDisplay !== null
                                ? t('command.inbox.history.askedPaid', {
                                    asked: amountDisplay,
                                    paid: paidDisplay,
                                  })
                                : amountDisplay}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-slate-400">
                        <span>{statusText}</span>
                        {resolvedKey && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{t(resolvedKey)}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{subsidyPayerText}</span>
                      </span>
                    </button>

                    {isExpanded && (
                      <div
                        data-testid={`inbox-closed-detail-${item.id}`}
                        className="mt-1 mb-1 rounded border border-slate-800 bg-slate-950/70 p-2.5 flex flex-col gap-1 text-xs text-slate-300 min-w-0"
                      >
                        <p className="font-mono-nums text-slate-200 break-words">
                          {t('command.inbox.history.subsidyAmount', {
                            amount: amountDisplay,
                          })}
                        </p>
                        {paidDisplay !== null && (
                          <p className="font-mono-nums text-slate-200 break-words">
                            {t('command.inbox.history.subsidyPaid', {
                              amount: paidDisplay,
                            })}
                          </p>
                        )}
                        <p className="text-slate-200 break-words">
                          {t('command.inbox.history.subsidyBase', {
                            base: baseName ?? '—',
                          })}
                        </p>
                        <p className="text-slate-200 break-words">
                          {t('command.inbox.history.subsidyDecision', {
                            who: resolvedByText,
                            when: resolvedWhenText,
                          })}
                        </p>
                        <p className="text-slate-200 break-words">
                          {t('command.inbox.history.subsidyPayer', {
                            payer: subsidyPayerText,
                          })}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {activeDialogItem && situationTarget && (
        <BaseSituationDialog
          item={activeDialogItem}
          sectorId={situationTarget.sectorId}
          onClose={() => setSituationTarget(null)}
        />
      )}
    </div>
  );
}
