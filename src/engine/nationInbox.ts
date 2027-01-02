import type {
  BaseLifeConfig,
  ManagerActionPayer,
  NationConfig,
  NationInboxActionKey,
  NationInboxActionReason,
  NationInboxChoice,
  NationInboxCouncilPick,
  NationInboxItem,
  NationInboxKind,
  NationInboxResolvedBy,
  NationInboxStatus,
  NationLedgerEntry,
  NationLedgerKind,
  NationLedgerSalaryDetail,
  NationRiskLevel,
  NationWithdrawReason,
  PilotAccount,
  PilotNationInboxState,
  PilotNationWithdrawState,
  WorldNewsEntry,
} from '../types/game';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getSectorFaction, isFrontlineForFaction } from './frontline';
import { dropDamagedEntryPair } from './gearRecovery';
import { getSupportFrontFundPct } from './nationBuffs';
import { DEFAULT_NATION_CONFIG, sanitizeNationConfig } from './nationConfig';

const VALID_INBOX_KINDS: ReadonlySet<NationInboxKind> = new Set([
  'subsidy',
  'council_policy',
  'council_op',
  'council_cmdr_share',
  'cmdr_help',
  'gear_aid',
  'base_event',
  'nation_event',
  'reinforce_request',
]);

const VALID_INBOX_ACTIONS: ReadonlySet<NationInboxActionKey> = new Set(
  Object.keys(DEFAULT_NATION_CONFIG.inbox.riskByAction) as NationInboxActionKey[]
);

const VALID_RISKS: ReadonlySet<NationRiskLevel> = new Set([
  'safe',
  'medium',
  'danger',
]);

const VALID_COUNCIL_PICKS: ReadonlySet<NationInboxCouncilPick> = new Set([
  'approve',
  'partial',
  'reject',
]);

const VALID_STATUSES: ReadonlySet<NationInboxStatus> = new Set([
  'open',
  'approved',
  'rejected',
  'expired',
  'auto',
]);

const VALID_RESOLVED_BY: ReadonlySet<NationInboxResolvedBy> = new Set([
  'commander',
  'council',
  'system',
]);

const VALID_INBOX_CHOICES: ReadonlySet<NationInboxChoice> = new Set([
  'approve',
  'partial',
  'commander_wallet',
  'reject',
]);

const VALID_INBOX_PAYERS: ReadonlySet<ManagerActionPayer> = new Set([
  'nation',
  'commander',
]);

const VALID_LEDGER_KINDS: ReadonlySet<NationLedgerKind> = new Set([
  'income',
  'subsidy_auto',
  'subsidy_inbox',
  'salary',
  'hire',
  'deposit',
  'withdraw',
  'battle_tax',
  'wp_exchange',
  'merchant',
  'aid_base',
  'central_budget',
  'admin_grant',
  'evacuation',
  'build_aid',
  'emergency_aid',
  'trade',
  'market_fee',
  'purchase_tax',
  'interest',
  'welfare',
  'gear_subsidy',
  'gear_market_vat',
  'gear_aid',
  'khuyen_mai',
  'nation_event',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function appendNationLedger(
  existing: readonly NationLedgerEntry[] | undefined,
  entries: NationLedgerEntry | readonly NationLedgerEntry[],
  ledgerSize: number = DEFAULT_NATION_CONFIG.ledgerSize
): NationLedgerEntry[] {
  const cap = Math.max(0, Math.floor(ledgerSize));
  const incoming = Array.isArray(entries) ? entries : [entries];
  const merged: NationLedgerEntry[] = [...(existing ?? [])];
  for (const e of incoming) {
    if (
      !e ||
      !VALID_LEDGER_KINDS.has(e.kind) ||
      typeof e.amount !== 'number' ||
      !Number.isFinite(e.amount)
    ) {
      continue;
    }
    const baseCr =
      typeof e.baseCr === 'number' && Number.isFinite(e.baseCr)
        ? Math.max(0, Math.round(e.baseCr))
        : undefined;
    const baseWp =
      typeof e.baseWp === 'number' && Number.isFinite(e.baseWp)
        ? Math.max(0, Math.round(e.baseWp))
        : undefined;
    const roundedAmount = Math.round(e.amount);
    if (
      roundedAmount === 0 &&
      !(
        (e.kind === 'battle_tax' || e.kind === 'purchase_tax') &&
        ((baseCr ?? 0) > 0 || (baseWp ?? 0) > 0)
      )
    ) {
      continue;
    }
    const count =
      typeof e.count === 'number' && Number.isFinite(e.count)
        ? Math.max(0, Math.floor(e.count))
        : undefined;
    const monthIndex =
      typeof e.monthIndex === 'number' && Number.isFinite(e.monthIndex)
        ? Math.max(1, Math.floor(e.monthIndex))
        : undefined;
    const personName =
      typeof e.personName === 'string' && e.personName.trim().length > 0
        ? e.personName.trim()
        : undefined;
    const detail = Array.isArray(e.detail)
      ? (e.detail as unknown[])
          .filter(
            (item): item is NationLedgerSalaryDetail =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as NationLedgerSalaryDetail).name === 'string' &&
              (item as NationLedgerSalaryDetail).name.trim().length > 0 &&
              typeof (item as NationLedgerSalaryDetail).amount === 'number' &&
              Number.isFinite((item as NationLedgerSalaryDetail).amount)
          )
          .map((item) => ({
            name: item.name.trim(),
            ...(typeof item.base === 'string' && item.base.trim().length > 0
              ? { base: item.base.trim() }
              : {}),
            ...(typeof item.sectorId === 'string' &&
            item.sectorId.trim().length > 0
              ? { sectorId: item.sectorId.trim() }
              : {}),
            amount: Math.max(0, Math.round(item.amount)),
          }))
      : undefined;

    const cleanEntry: NationLedgerEntry = {
      day: Math.max(0, Math.floor(e.day || 0)),
      kind: e.kind,
      amount: roundedAmount,
      ...(e.currency === 'wp' ? { currency: 'wp' as const } : {}),
      ...(typeof e.sectorId === 'string' && e.sectorId.trim().length > 0
        ? { sectorId: e.sectorId.trim() }
        : {}),
      ...(baseCr !== undefined ? { baseCr } : {}),
      ...(baseWp !== undefined ? { baseWp } : {}),
      ...(count !== undefined ? { count } : {}),
      ...(monthIndex !== undefined ? { monthIndex } : {}),
      ...(detail && detail.length > 0 ? { detail } : {}),
      ...(personName !== undefined ? { personName } : {}),
    };
    if (
      cleanEntry.kind === 'battle_tax' ||
      cleanEntry.kind === 'purchase_tax'
    ) {
      let mergedIdx = -1;
      for (let i = merged.length - 1; i >= 0; i -= 1) {
        const tail = merged[i];
        if (tail.day !== cleanEntry.day) {
          break;
        }
        if (
          tail.kind === cleanEntry.kind &&
          tail.currency === cleanEntry.currency
        ) {
          mergedIdx = i;
          break;
        }
      }
      if (mergedIdx >= 0) {
        const prev = merged[mergedIdx];
        const nextAmount = prev.amount + cleanEntry.amount;
        const mergedBaseCr =
          prev.baseCr !== undefined || cleanEntry.baseCr !== undefined
            ? (prev.baseCr ?? 0) + (cleanEntry.baseCr ?? 0)
            : undefined;
        const mergedBaseWp =
          prev.baseWp !== undefined || cleanEntry.baseWp !== undefined
            ? (prev.baseWp ?? 0) + (cleanEntry.baseWp ?? 0)
            : undefined;
        if (
          nextAmount === 0 &&
          (mergedBaseCr ?? 0) === 0 &&
          (mergedBaseWp ?? 0) === 0
        ) {
          merged.splice(mergedIdx, 1);
        } else {
          merged[mergedIdx] = {
            ...prev,
            amount: nextAmount,
            ...(mergedBaseCr !== undefined ? { baseCr: mergedBaseCr } : {}),
            ...(mergedBaseWp !== undefined ? { baseWp: mergedBaseWp } : {}),
          };
        }
        continue;
      }
    }
    merged.push(cleanEntry);
  }
  if (cap === 0) return [];
  return merged.length > cap ? merged.slice(merged.length - cap) : merged;
}

export function capInboxItems(
  items: readonly NationInboxItem[],
  historySize: number = DEFAULT_NATION_CONFIG.inbox.historySize
): NationInboxItem[] {
  const cap = Math.max(0, Math.floor(historySize));
  const closedIndices: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].status !== 'open') {
      closedIndices.push(i);
    }
  }
  if (closedIndices.length <= cap) {
    return [...items];
  }
  const dropCount = closedIndices.length - cap;
  const dropSet = new Set<number>(closedIndices.slice(0, dropCount));
  return items.filter((_, idx) => !dropSet.has(idx));
}

export function sanitizePilotNationInbox(
  raw: unknown,
  historySize: number = DEFAULT_NATION_CONFIG.inbox.historySize
): PilotNationInboxState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotNationInboxState>;
  if (!Array.isArray(src.items)) return undefined;

  const cleaned: NationInboxItem[] = [];
  const seen = new Set<string>();
  for (const item of src.items) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Partial<NationInboxItem>;
    const id = typeof it.id === 'string' ? it.id.trim() : '';
    if (!id || seen.has(id)) continue;
    if (!it.kind || !VALID_INBOX_KINDS.has(it.kind)) continue;
    if (!it.action || !VALID_INBOX_ACTIONS.has(it.action)) continue;
    const risk: NationRiskLevel =
      it.risk && VALID_RISKS.has(it.risk)
        ? it.risk
        : DEFAULT_NATION_CONFIG.inbox.riskByAction[it.action] ?? 'safe';
    const createdDay =
      typeof it.createdDay === 'number' && Number.isFinite(it.createdDay)
        ? Math.max(0, Math.floor(it.createdDay))
        : 0;
    const deadlineDay =
      typeof it.deadlineDay === 'number' && Number.isFinite(it.deadlineDay)
        ? Math.max(createdDay, Math.floor(it.deadlineDay))
        : createdDay;
    const councilPick: NationInboxCouncilPick =
      it.councilPick && VALID_COUNCIL_PICKS.has(it.councilPick)
        ? it.councilPick
        : 'reject';
    const status: NationInboxStatus =
      it.status && VALID_STATUSES.has(it.status) ? it.status : 'open';
    const resolvedBy =
      it.resolvedBy && VALID_RESOLVED_BY.has(it.resolvedBy)
        ? it.resolvedBy
        : undefined;
    const sectorId =
      typeof it.sectorId === 'string' && it.sectorId.trim().length > 0
        ? it.sectorId.trim()
        : undefined;
    const amount =
      typeof it.amount === 'number' && Number.isFinite(it.amount)
        ? Math.max(0, Math.round(it.amount))
        : undefined;
    const councilAmount =
      typeof it.councilAmount === 'number' && Number.isFinite(it.councilAmount)
        ? Math.max(0, Math.round(it.councilAmount))
        : undefined;
    const payload =
      it.payload && typeof it.payload === 'object' && !Array.isArray(it.payload)
        ? { ...(it.payload as Record<string, unknown>) }
        : undefined;
    const resolvedDay =
      typeof it.resolvedDay === 'number' && Number.isFinite(it.resolvedDay)
        ? Math.max(0, Math.floor(it.resolvedDay))
        : undefined;
    const resolvedChoice =
      it.resolvedChoice && VALID_INBOX_CHOICES.has(it.resolvedChoice)
        ? it.resolvedChoice
        : undefined;
    const resolvedPayer =
      it.resolvedPayer && VALID_INBOX_PAYERS.has(it.resolvedPayer)
        ? it.resolvedPayer
        : undefined;

    const paidAmount =
      typeof it.paidAmount === 'number' && Number.isFinite(it.paidAmount)
        ? Math.max(0, Math.round(it.paidAmount))
        : undefined;

    seen.add(id);
    cleaned.push({
      id,
      kind: it.kind,
      action: it.action,
      ...(sectorId !== undefined ? { sectorId } : {}),
      ...(amount !== undefined ? { amount } : {}),
      ...(payload !== undefined ? { payload } : {}),
      risk,
      createdDay,
      deadlineDay,
      councilPick,
      ...(councilAmount !== undefined ? { councilAmount } : {}),
      status,
      ...(resolvedBy !== undefined ? { resolvedBy } : {}),
      ...(resolvedDay !== undefined ? { resolvedDay } : {}),
      ...(resolvedChoice !== undefined ? { resolvedChoice } : {}),
      ...(resolvedPayer !== undefined ? { resolvedPayer } : {}),
      ...(paidAmount !== undefined ? { paidAmount } : {}),
    });
  }

  return { items: capInboxItems(cleaned, historySize) };
}

export function sanitizePilotNationWithdraw(
  raw: unknown
): PilotNationWithdrawState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<PilotNationWithdrawState>;
  if (typeof src.month !== 'number' || !Number.isFinite(src.month)) {
    return undefined;
  }
  const month = Math.max(0, Math.floor(src.month));
  const amount =
    typeof src.amount === 'number' && Number.isFinite(src.amount)
      ? Math.max(0, Math.round(src.amount))
      : 0;
  const fundMonthStart =
    typeof src.fundMonthStart === 'number' && Number.isFinite(src.fundMonthStart)
      ? Math.max(0, Math.round(src.fundMonthStart))
      : undefined;
  return {
    month,
    amount,
    ...(fundMonthStart !== undefined ? { fundMonthStart } : {}),
  };
}

export function sanitizePilotNationLedger(
  raw: unknown,
  ledgerSize: number = DEFAULT_NATION_CONFIG.ledgerSize
): NationLedgerEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = appendNationLedger([], raw as NationLedgerEntry[], ledgerSize);
  return cleaned;
}

export interface InboxKindApplyContext {
  pilot: PilotAccount;
  item: NationInboxItem;
  choice: NationInboxChoice;
  resolvedBy: NationInboxResolvedBy;
  payer?: ManagerActionPayer;
  nationCfg: NationConfig;
  baseLifeCfg: BaseLifeConfig;
  day: number;
  /** CMDR-1d2: Optional edited amount (e.g. confirmed GEAR count) supplied by the chỉ huy. */
  editedAmount?: number;
}

export interface InboxKindApplyResult {
  ok: boolean;
  reason?: NationInboxActionReason;
  pilot?: PilotAccount;
  status?: NationInboxStatus;
  /** Set when the handler decided differently from the requested choice. */
  choice?: NationInboxChoice;
  /** CR really paid out. */
  paidAmount?: number;
}

export type InboxKindHandler = (
  ctx: InboxKindApplyContext
) => InboxKindApplyResult;

const inboxKindHandlers = new Map<NationInboxKind, InboxKindHandler>();

export function registerInboxKindHandler(
  kind: NationInboxKind,
  apply: InboxKindHandler
): void {
  inboxKindHandlers.set(kind, apply);
}

export function getInboxKindHandler(
  kind: NationInboxKind
): InboxKindHandler | undefined {
  return inboxKindHandlers.get(kind);
}

export interface CreateInboxItemInput {
  kind: NationInboxKind;
  action: NationInboxActionKey;
  sectorId?: string;
  amount?: number;
  payload?: Record<string, unknown>;
  createdDay: number;
  councilPick: NationInboxCouncilPick;
  councilAmount?: number;
  risk?: NationRiskLevel;
  deadlineDay?: number;
}

function generateNextInboxId(
  existing: readonly NationInboxItem[],
  createdDay: number
): string {
  const existingIds = new Set(existing.map((i) => i.id));
  let seq = existing.length + 1;
  let candidate = `ni_${createdDay}_${seq}`;
  while (existingIds.has(candidate)) {
    seq += 1;
    candidate = `ni_${createdDay}_${seq}`;
  }
  return candidate;
}

export function createInboxItem(
  pilot: PilotAccount,
  input: CreateInboxItemInput,
  rawNationCfg?: Partial<NationConfig> | null
): { pilot: PilotAccount; item: NationInboxItem } {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const prevItems = pilot.nationInbox?.items ?? [];
  const createdDay = Math.max(0, Math.floor(input.createdDay || 0));
  const defaultDeadlineSpan = Math.max(
    0,
    Math.floor(nationCfg.inbox.deadlineDaysByKind[input.kind] ?? 3)
  );
  const deadlineDay =
    input.deadlineDay !== undefined
      ? Math.max(createdDay, Math.floor(input.deadlineDay))
      : createdDay + defaultDeadlineSpan;
  const risk: NationRiskLevel =
    input.risk ?? nationCfg.inbox.riskByAction[input.action] ?? 'safe';

  const item: NationInboxItem = {
    id: generateNextInboxId(prevItems, createdDay),
    kind: input.kind,
    action: input.action,
    ...(input.sectorId ? { sectorId: input.sectorId } : {}),
    ...(input.amount !== undefined
      ? { amount: Math.max(0, Math.round(input.amount)) }
      : {}),
    ...(input.payload ? { payload: { ...input.payload } } : {}),
    risk,
    createdDay,
    deadlineDay,
    councilPick: input.councilPick,
    ...(input.councilAmount !== undefined
      ? { councilAmount: Math.max(0, Math.round(input.councilAmount)) }
      : {}),
    status: 'open',
  };

  const nextItems = capInboxItems(
    [...prevItems, item],
    nationCfg.inbox.historySize
  );

  return {
    pilot: {
      ...pilot,
      nationInbox: { items: nextItems },
    },
    item,
  };
}

export interface ResolveInboxEngineResult {
  ok: boolean;
  reason?: NationInboxActionReason;
  pilot?: PilotAccount;
  item?: NationInboxItem;
}

export function resolveInboxItem(
  pilot: PilotAccount,
  id: string,
  choice: NationInboxChoice,
  payer?: ManagerActionPayer,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null,
  resolvedBy: NationInboxResolvedBy = 'commander',
  editedAmount?: number
): ResolveInboxEngineResult {
  const items = pilot.nationInbox?.items ?? [];
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) {
    return { ok: false, reason: 'not_found' };
  }
  const item = items[idx];
  if (item.status !== 'open') {
    return { ok: false, reason: 'already_closed' };
  }

  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const baseLifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? item.createdDay));
  let effectiveChoice: NationInboxChoice =
    choice === 'approve' && payer === 'commander' ? 'commander_wallet' : choice;

  const handler = getInboxKindHandler(item.kind);
  let nextPilot = pilot;
  let paidAmount: number | undefined;
  let nextStatus: NationInboxStatus =
    effectiveChoice === 'reject' ? 'rejected' : 'approved';

  if (handler) {
    const res = handler({
      pilot,
      item,
      choice: effectiveChoice,
      resolvedBy,
      payer,
      nationCfg,
      baseLifeCfg,
      day,
      ...(editedAmount !== undefined ? { editedAmount } : {}),
    });
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }
    if (res.pilot) {
      nextPilot = res.pilot;
    }
    paidAmount = res.paidAmount;
    if (res.status) {
      nextStatus = res.status;
    }
    if (res.choice) {
      effectiveChoice = res.choice;
    }
  }

  const resolvedPayer: ManagerActionPayer | undefined =
    effectiveChoice === 'reject'
      ? undefined
      : effectiveChoice === 'commander_wallet' || payer === 'commander'
        ? 'commander'
        : payer === 'nation' || item.kind === 'subsidy'
          ? 'nation'
          : undefined;

  const updatedItem: NationInboxItem = {
    ...item,
    status: nextStatus,
    resolvedBy,
    resolvedDay: day,
    resolvedChoice: effectiveChoice,
    ...(resolvedPayer !== undefined ? { resolvedPayer } : {}),
    ...(paidAmount !== undefined ? { paidAmount } : {}),
  };
  const nextRawItems = [...(nextPilot.nationInbox?.items ?? items)];
  const targetIdx = nextRawItems.findIndex((i) => i.id === id);
  if (targetIdx !== -1) {
    nextRawItems[targetIdx] = updatedItem;
  }
  const cappedItems = capInboxItems(nextRawItems, nationCfg.inbox.historySize);

  return {
    ok: true,
    item: updatedItem,
    pilot: {
      ...nextPilot,
      nationInbox: { items: cappedItems },
    },
  };
}

export function expireInbox(
  pilot: PilotAccount,
  day: number,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseLifeCfg?: Partial<BaseLifeConfig> | null
): {
  pilot: PilotAccount;
  expiredIds: string[];
  resolvedIds: string[];
} {
  const initialItems = pilot.nationInbox?.items;
  if (!initialItems || initialItems.length === 0) {
    return { pilot, expiredIds: [], resolvedIds: [] };
  }

  const safeDay = Math.max(0, Math.floor(day || 0));
  const dueIds = initialItems
    .filter((i) => i.status === 'open' && i.deadlineDay <= safeDay)
    .map((i) => i.id);

  if (dueIds.length === 0) {
    return { pilot, expiredIds: [], resolvedIds: [] };
  }

  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const baseLifeCfg = sanitizeBaseLifeConfig(rawBaseLifeCfg);
  let currentPilot = pilot;
  const expiredIds: string[] = [];
  const resolvedIds: string[] = [];

  for (const id of dueIds) {
    const curItems = currentPilot.nationInbox?.items ?? [];
    const item = curItems.find((i) => i.id === id);
    if (!item || item.status !== 'open') continue;

    if (item.risk === 'danger') {
      // Risk 'danger': expires with nothing applied
      const nextItems = capInboxItems(
        curItems.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'expired' as const,
                resolvedBy: 'system' as const,
                resolvedDay: safeDay,
              }
            : i
        ),
        nationCfg.inbox.historySize
      );
      let nextBaseStates = currentPilot.baseStates;
      if (
        item.kind === 'cmdr_help' &&
        item.sectorId &&
        currentPilot.baseStates?.[item.sectorId]
      ) {
        const rawRetry = Number(item.payload?.retryDays);
        const retryDays =
          Number.isFinite(rawRetry) && rawRetry >= 0 ? Math.floor(rawRetry) : 30;
        nextBaseStates = {
          ...currentPilot.baseStates,
          [item.sectorId]: {
            ...currentPilot.baseStates[item.sectorId],
            cmdrHelpRetryAfterDay: safeDay + retryDays,
          },
        };
      }
      currentPilot = {
        ...currentPilot,
        ...(nextBaseStates !== currentPilot.baseStates
          ? { baseStates: nextBaseStates }
          : {}),
        nationInbox: { items: nextItems },
      };
      expiredIds.push(id);
      continue;
    }

    // CMDR-1c2: Council upkeep-share proposal auto-approves at deadline as resolvedBy 'system'.
    if (item.kind === 'council_cmdr_share') {
      const res = resolveInboxItem(
        currentPilot,
        id,
        'approve',
        undefined,
        nationCfg,
        baseLifeCfg,
        'system'
      );
      if (res.ok && res.pilot) {
        currentPilot = res.pilot;
        resolvedIds.push(id);
      } else {
        const nextItems = capInboxItems(
          (currentPilot.nationInbox?.items ?? []).map((i) =>
            i.id === id
              ? {
                  ...i,
                  status: 'expired' as const,
                  resolvedBy: 'system' as const,
                  resolvedDay: safeDay,
                }
              : i
          ),
          nationCfg.inbox.historySize
        );
        currentPilot = {
          ...currentPilot,
          nationInbox: { items: nextItems },
        };
        expiredIds.push(id);
      }
      continue;
    }

    // Risk 'safe' | 'medium': apply councilPick as resolvedBy 'council'
    const res = resolveInboxItem(
      currentPilot,
      id,
      item.councilPick,
      'nation',
      nationCfg,
      baseLifeCfg,
      'council'
    );
    if (res.ok && res.pilot) {
      currentPilot = res.pilot;
      resolvedIds.push(id);
    } else {
      const nextItems = capInboxItems(
        (currentPilot.nationInbox?.items ?? []).map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'expired' as const,
                resolvedBy: 'system' as const,
                resolvedDay: safeDay,
              }
            : i
        ),
        nationCfg.inbox.historySize
      );
      currentPilot = {
        ...currentPilot,
        nationInbox: { items: nextItems },
      };
      expiredIds.push(id);
    }
  }

  return {
    pilot: currentPilot,
    expiredIds,
    resolvedIds,
  };
}

/**
 * Default `'subsidy'` inbox kind handler (ITEM 2):
 * Pays approved/partial/commander_wallet subsidy toward the base's deferred deficit
 * and applies the garrison desertion rule once if still short.
 */
function applySubsidyInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, resolvedBy, nationCfg, baseLifeCfg, day } = ctx;
  const sectorId = item.sectorId;
  const deficit = Math.max(0, Math.round(item.amount ?? 0));
  const baseState = sectorId ? pilot.baseStates?.[sectorId] : undefined;

  if (choice !== 'reject') {
    if (!sectorId || getSectorFaction(pilot, sectorId) !== 'allied' || !baseState?.life) {
      return { ok: false, reason: 'not_allied' };
    }
  }

  let nextNationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  let nextCredits = Math.max(0, Math.round(pilot.credits ?? 0));
  let paid = 0;
  let paidFromNation = 0;

  if (choice === 'approve') {
    if (resolvedBy === 'commander') {
      if (nextNationFund < deficit) return { ok: false, reason: 'no_money' };
      paid = deficit;
    } else {
      // The council never empties the fund for one letter
      const spendable = Math.floor(
        (nextNationFund * (100 - nationCfg.inbox.reservePct)) / 100
      );
      paid = Math.min(deficit, spendable);
    }
    nextNationFund -= paid;
    paidFromNation = paid;
  } else if (choice === 'partial') {
    const requestedPartial = Math.min(
      deficit,
      Math.max(0, Math.round(item.councilAmount ?? 0))
    );
    paid = Math.min(requestedPartial, nextNationFund);
    nextNationFund -= paid;
    paidFromNation = paid;
  } else if (choice === 'commander_wallet') {
    if (nextCredits < deficit) {
      return { ok: false, reason: 'no_money' };
    }
    paid = deficit;
    nextCredits -= paid;
  } else if (choice === 'reject') {
    paid = 0;
  } else {
    return { ok: false, reason: 'invalid_choice' };
  }

  let nextBaseStates = pilot.baseStates;
  let nextWorldNews = pilot.worldNews;
  let nextLedger = pilot.nationLedger;

  if (paidFromNation > 0) {
    nextLedger = appendNationLedger(
      pilot.nationLedger,
      {
        day,
        kind: 'subsidy_inbox',
        amount: -paidFromNation,
        ...(sectorId ? { sectorId } : {}),
      },
      nationCfg.ledgerSize
    );
  }

  if (sectorId && baseState?.life && getSectorFaction(pilot, sectorId) === 'allied') {
    const life = baseState.life;
    const frontBonus =
      paidFromNation > 0 && isFrontlineForFaction(pilot, sectorId, 'allied')
        ? Math.round(
            paidFromNation * (getSupportFrontFundPct(pilot, 'allied') / 100)
          )
        : 0;
    const isCampRelief = item.payload?.campRelief === true;
    const totalAvailable =
      Math.max(0, Math.round(life.fund)) + paid + frontBonus;
    const stillShort = isCampRelief ? false : totalAvailable < deficit;
    const nextFund = isCampRelief
      ? totalAvailable
      : Math.max(0, totalAvailable - deficit);

    let nextGarrison = life.garrison;
    const emittedNews: WorldNewsEntry[] = [];

    if (stillShort) {
      if (life.garrison.ready > 0) {
        nextGarrison = {
          ...life.garrison,
          ready: life.garrison.ready - 1,
        };
        emittedNews.push({
          day,
          kind: 'economy',
          sectorId,
          params: { type: 'desertion', count: 1 },
        });
      } else if (life.garrison.damagedUntil.length > 0) {
        nextGarrison = dropDamagedEntryPair(life.garrison, 1);
        emittedNews.push({
          day,
          kind: 'economy',
          sectorId,
          params: { type: 'desertion', count: 1 },
        });
      }
    }

    nextBaseStates = {
      ...pilot.baseStates,
      [sectorId]: {
        ...baseState,
        life: {
          ...life,
          fund: nextFund,
          garrison: nextGarrison,
        },
      },
    };

    if (emittedNews.length > 0) {
      const newsCap = Math.max(0, Math.floor(baseLifeCfg.newsSize));
      const merged = [...(pilot.worldNews ?? []), ...emittedNews];
      nextWorldNews =
        newsCap === 0
          ? []
          : merged.length > newsCap
            ? merged.slice(merged.length - newsCap)
            : merged;
    }
  }

  return {
    ok: true,
    status: choice === 'reject' ? 'rejected' : 'approved',
    ...(choice === 'reject' ? {} : { paidAmount: paid }),
    pilot: {
      ...pilot,
      credits: nextCredits,
      nationFund: nextNationFund,
      baseStates: nextBaseStates,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
      ...(nextLedger !== undefined ? { nationLedger: nextLedger } : {}),
    },
  };
}

registerInboxKindHandler('subsidy', applySubsidyInboxHandler);

export interface WithdrawNationEngineResult {
  ok: boolean;
  reason?: NationWithdrawReason;
  amount?: number;
  remainingLimit?: number;
  pilot?: PilotAccount;
}

export function getNationWithdrawRemainingLimit(
  pilot: Pick<PilotAccount, 'campaignMonth' | 'nationFund' | 'nationWithdraw'>,
  rawNationCfg?: Partial<NationConfig> | null
): {
  monthlyLimit: number;
  alreadyTaken: number;
  remainingLimit: number;
  fundMonthStart: number;
} {
  const cfg = sanitizeNationConfig(rawNationCfg);
  const currentMonth = Math.max(0, Math.floor(pilot.campaignMonth || 0));
  const curFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const sameMonth =
    pilot.nationWithdraw && pilot.nationWithdraw.month === currentMonth;
  const alreadyTaken = sameMonth
    ? Math.max(0, Math.round(pilot.nationWithdraw!.amount))
    : 0;
  const fundMonthStart =
    sameMonth &&
    typeof pilot.nationWithdraw!.fundMonthStart === 'number' &&
    Number.isFinite(pilot.nationWithdraw!.fundMonthStart)
      ? Math.max(0, Math.round(pilot.nationWithdraw!.fundMonthStart))
      : curFund;

  const pctLimit = Math.floor(
    (fundMonthStart * clamp(cfg.withdraw.pctPerMonth, 0, 100)) / 100
  );
  const capLimit = Math.max(0, Math.floor(cfg.withdraw.capPerMonth));
  const monthlyLimit = Math.min(pctLimit, capLimit);
  const remainingLimit = Math.max(0, monthlyLimit - alreadyTaken);

  return {
    monthlyLimit,
    alreadyTaken,
    remainingLimit,
    fundMonthStart,
  };
}

/**
 * ITEM 3: Withdraw Credits from nationFund to pilot.credits (Credit only, WP never withdrawn).
 */
export function applyWithdrawNationToCommander(
  pilot: PilotAccount,
  amount: number,
  rawNationCfg?: Partial<NationConfig> | null
): WithdrawNationEngineResult {
  const cfg = sanitizeNationConfig(rawNationCfg);
  if (!cfg.switches.withdraw) {
    return { ok: false, reason: 'switch_off' };
  }
  const amt = Math.floor(amount);
  if (!Number.isFinite(amount) || amt <= 0) {
    return { ok: false, reason: 'invalid_amount' };
  }

  const currentMonth = Math.max(0, Math.floor(pilot.campaignMonth || 0));
  const curFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const { alreadyTaken, remainingLimit, fundMonthStart } =
    getNationWithdrawRemainingLimit(pilot, cfg);

  if (amt > remainingLimit) {
    return { ok: false, reason: 'limit_exceeded', remainingLimit };
  }
  if (curFund < amt) {
    return { ok: false, reason: 'no_money', remainingLimit };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextLedger = appendNationLedger(
    pilot.nationLedger,
    { day, kind: 'withdraw', amount: -amt },
    cfg.ledgerSize
  );

  return {
    ok: true,
    amount: amt,
    remainingLimit: Math.max(0, remainingLimit - amt),
    pilot: {
      ...pilot,
      credits: pilot.credits + amt,
      nationFund: curFund - amt,
      nationWithdraw: {
        month: currentMonth,
        amount: alreadyTaken + amt,
        fundMonthStart,
      },
      nationLedger: nextLedger,
    },
  };
}
