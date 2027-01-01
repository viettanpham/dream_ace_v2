import { BtnIcon } from '../BtnIcon';
import { useState } from 'react';
import { hasValidCmdrHelpFleet } from '../../engine/fleetSupport';
import { getTaskForceView, recallTaskForce } from '../../engine/taskForces';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  CommanderLoanPurpose,
  FleetRole,
  NationInboxItem,
  NationRiskLevel,
  PilotAccount,
  TaskForceMission,
} from '../../types/game';
import { BaseLinkChip } from './BaseLinkChip';
import type { TaskForceDispatchDraft } from './CommandCmdrDispatch';
import { commitFleetPilotUpdate } from './fleetUiHelpers';

const RISK_STYLE: Record<NationRiskLevel, string> = {
  safe: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300',
  medium: 'border-amber-500/60 bg-amber-500/15 text-amber-300',
  danger: 'border-rose-500/60 bg-rose-500/15 text-rose-300',
};

export interface CmdrHelpInboxCardProps {
  item: NationInboxItem;
  pilot: PilotAccount;
  remainingDays: number;
  isInteractive: boolean;
  cardReason?: string;
  onResolve: (
    itemId: string,
    choice: 'approve' | 'partial' | 'reject',
    editedAmount?: number
  ) => void;
  onEditAutoTeam?: (draft: TaskForceDispatchDraft) => void;
  onRecallAutoTeam?: (taskForceId: string) => void;
}

interface AutoHelpTaskForcePayload {
  taskForceId: string;
  name: string;
  mission: TaskForceMission;
  assignedBy: 'auto' | 'commander';
  list: string[];
  leaderId: string | null;
  leaderName: string | null;
  fleets: Array<{ fleetId: string; name: string; gear: number }>;
  totalGear: number;
}

interface CmdrHelpPayloadShape {
  sectorId?: string;
  purpose?: CommanderLoanPurpose;
  fleetId?: string;
  fleetName?: string;
  gear?: number;
  extra?: boolean;
  used?: number;
  max?: number;
  missing?: number;
  standingMax?: number;
  autoTaskForce?: AutoHelpTaskForcePayload | null;
  autoTaskForceStatus?: 'created' | 'no_free_fleet' | 'already_assigned';
  noFreeFleet?: boolean;
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function CmdrHelpInboxCard({
  item,
  pilot,
  remainingDays,
  isInteractive,
  cardReason,
  onResolve,
  onEditAutoTeam,
  onRecallAutoTeam,
}: CmdrHelpInboxCardProps) {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const openTaskForceDispatch = useGameStore((s) => s.openTaskForceDispatch);

  const payload = (
    item.payload && typeof item.payload === 'object' ? item.payload : {}
  ) as CmdrHelpPayloadShape;

  const sectorId =
    typeof payload.sectorId === 'string' && payload.sectorId
      ? payload.sectorId
      : item.sectorId ?? '';
  const fleetId = typeof payload.fleetId === 'string' ? payload.fleetId : '';
  const hasValidFleet = hasValidCmdrHelpFleet(pilot, item);
  const fleet = hasValidFleet
    ? pilot.fleets?.ally?.find((f) => f.id === fleetId)
    : undefined;
  const fleetName =
    fleet?.name ??
    (typeof payload.fleetName === 'string' && payload.fleetName
      ? payload.fleetName
      : fleetId || '—');

  const ready = fleet ? Math.max(0, Math.floor(fleet.pool.ready)) : 0;
  const maxStep = Math.max(1, ready > 0 ? ready : Math.max(1, Math.floor(payload.gear ?? item.amount ?? 1)));
  const initialCount = clampInt(
    Math.floor(payload.gear ?? item.amount ?? 1),
    1,
    maxStep
  );

  const [count, setCount] = useState<number>(initialCount);
  const clampedCount = clampInt(count, 1, maxStep);

  const isExtra = payload.extra === true;
  const used = Math.max(0, Math.floor(payload.used ?? 0));
  const standingMax = Math.max(
    0,
    Math.floor(payload.standingMax ?? payload.max ?? 0)
  );
  const missing = Math.max(0, Math.floor(payload.missing ?? clampedCount));
  const raiseTarget = standingMax + clampedCount;

  const isEscort =
    fleet?.status === 'escort' ||
    (fleet?.status === 'in_battle' && fleet.preBattleStatus === 'escort');
  const fleetSourceBaseId =
    !isEscort && fleet?.locationId ? fleet.locationId : null;
  const escortRemaining = Math.max(0, ready - clampedCount);

  const purpose: CommanderLoanPurpose =
    payload.purpose === 'defend' ||
    payload.purpose === 'mission' ||
    payload.purpose === 'pirate' ||
    payload.purpose === 'patrol' ||
    payload.purpose === 'all'
      ? payload.purpose
      : 'mission';
  const purposeLabel = t(
    `command.inbox.cmdrHelpPurpose.${purpose}` as TranslationKey
  );

  const daysLeft = Math.max(0, Math.ceil(remainingDays));
  const riskKey = `command.inbox.risk.${item.risk}` as TranslationKey;

  const autoTf =
    payload.autoTaskForce && typeof payload.autoTaskForce === 'object'
      ? payload.autoTaskForce
      : null;
  const liveAutoTfView = autoTf
    ? getTaskForceView(pilot, autoTf.taskForceId, adminConfig)
    : null;
  const autoTfRecalled = Boolean(autoTf && !liveAutoTfView);
  const noFreeFleet =
    !autoTf &&
    (payload.noFreeFleet === true ||
      payload.autoTaskForceStatus === 'no_free_fleet');

  const handleEditAutoTf = () => {
    if (!autoTf) return;
    const bases =
      liveAutoTfView?.assignedBases && liveAutoTfView.assignedBases.length > 0
        ? liveAutoTfView.assignedBases
        : autoTf.list;
    const members =
      liveAutoTfView && liveAutoTfView.members.length > 0
        ? liveAutoTfView.members.map((m) => ({
            fleetId: m.fleetId,
            gear: m.readyGear > 0 ? m.readyGear : m.totalGear,
          }))
        : autoTf.fleets.map((f) => ({ fleetId: f.fleetId, gear: f.gear }));
    const draft: TaskForceDispatchDraft = {
      mission: liveAutoTfView?.mission ?? autoTf.mission ?? 'border',
      assignedBases: bases,
      members,
      leaderId: liveAutoTfView?.leaderId ?? autoTf.leaderId ?? null,
      days: liveAutoTfView?.days ?? null,
      name: liveAutoTfView?.name ?? autoTf.name,
      role: liveAutoTfView?.role ?? 'defend',
      ...(liveAutoTfView ? { replaceTaskForceId: autoTf.taskForceId } : {}),
    };
    if (onEditAutoTeam) {
      onEditAutoTeam(draft);
    } else {
      openTaskForceDispatch(draft);
    }
  };

  const handleRecallAutoTf = () => {
    if (!autoTf) return;
    if (onRecallAutoTeam) {
      onRecallAutoTeam(autoTf.taskForceId);
      return;
    }
    const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
    const res = recallTaskForce(pilot, autoTf.taskForceId, {
      currentDay: worldDay,
      adminConfig,
    });
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
    }
  };

  const handlePickFleetToSend = () => {
    const mappedRole: FleetRole =
      purpose === 'pirate'
        ? 'pirate'
        : purpose === 'patrol'
          ? 'patrol'
          : 'defend';
    const isBorderFallback =
      payload.noFreeFleet === true ||
      payload.autoTaskForceStatus === 'no_free_fleet' ||
      Boolean(autoTf);
    const draft: TaskForceDispatchDraft = {
      mission: isBorderFallback ? 'border' : null,
      ...(sectorId
        ? {
            targetSectorId: sectorId,
            assignedBases: [sectorId],
          }
        : {}),
      role: mappedRole,
      sourceInboxItemId: item.id,
    };
    if (onEditAutoTeam) {
      onEditAutoTeam(draft);
    } else {
      openTaskForceDispatch(draft);
    }
  };

  const dec = () => setCount((prev) => clampInt(prev - 1, 1, maxStep));
  const inc = () => setCount((prev) => clampInt(prev + 1, 1, maxStep));

  return (
    <article
      data-testid={`inbox-card-${item.id}`}
      className="rounded-lg border border-sky-500/35 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
    >
      {/* Title + Risk */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <h3
          data-testid={`inbox-cmdr-help-title-${item.id}`}
          className="text-sm font-semibold text-sky-200 break-words min-w-0"
        >
          {t('command.inbox.kind.cmdr_help')}
        </h3>
        <span
          data-testid={`inbox-risk-${item.id}`}
          className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold shrink-0 ${RISK_STYLE[item.risk]}`}
        >
          {t(riskKey)}
        </span>
      </div>

      {/* Details */}
      <div className="rounded border border-slate-800 bg-slate-950/65 px-3 py-2 flex flex-col gap-1.5 text-xs text-slate-200 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <span className="text-slate-400">{t('command.inbox.cmdrHelpBaseLabel')}:</span>
          {sectorId ? (
            <BaseLinkChip sectorId={sectorId} />
          ) : (
            <span className="text-slate-300">—</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-nums min-w-0">
          <span>
            <span className="text-slate-400">{t('command.inbox.cmdrHelpJobLabel')}: </span>
            <span className="font-semibold text-slate-100">{purposeLabel}</span>
          </span>
          <span data-testid={`inbox-cmdr-help-days-${item.id}`} className="text-slate-300">
            {daysLeft > 0
              ? t('command.inbox.cmdrHelpDaysLeft', { days: daysLeft })
              : t('command.inbox.cmdrHelpDaysDue')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <span className="text-slate-400">{t('command.inbox.cmdrHelpFleetLabel')}:</span>
          {hasValidFleet ? (
            <span className="font-semibold text-slate-100 break-words">{fleetName}</span>
          ) : (
            <span
              data-testid={`inbox-cmdr-help-no-fleet-${item.id}`}
              className="font-semibold text-amber-200 break-words"
            >
              {t('command.inbox.cmdrHelpNoFleet')}
            </span>
          )}
        </div>

        {isEscort ? (
          <div
            data-testid={`inbox-cmdr-help-source-${item.id}`}
            className="flex flex-wrap items-center gap-2 pt-0.5 min-w-0"
          >
            <span className="text-amber-200 break-words">
              {t('command.inbox.cmdrHelpSourceEscort', {
                remaining: escortRemaining,
              })}
            </span>
            <span
              data-testid={`inbox-cmdr-help-tag-${item.id}`}
              className="inline-flex items-center px-2 py-0.5 rounded border border-sky-400/50 bg-sky-500/15 text-sky-200 text-[11px] font-semibold shrink-0"
            >
              {t('command.inbox.cmdrHelpTagCommanderHere')}
            </span>
          </div>
        ) : fleetSourceBaseId ? (
          <div
            data-testid={`inbox-cmdr-help-source-${item.id}`}
            className="flex flex-wrap items-center gap-2 pt-0.5 min-w-0"
          >
            <span className="text-slate-400">{t('command.inbox.cmdrHelpSourceBase')}</span>
            <BaseLinkChip sectorId={fleetSourceBaseId} />
          </div>
        ) : null}

        {isExtra && (
          <p
            data-testid={`inbox-cmdr-help-extra-${item.id}`}
            className="font-mono-nums text-amber-200 font-semibold pt-0.5 break-words"
          >
            {t('command.inbox.cmdrHelpExtraUsedLine', {
              used,
              max: standingMax,
              missing,
            })}
          </p>
        )}
      </div>

      {/* CMDR-AUTO-3 ITEM 2: Auto team details or no-free-fleet notice */}
      {autoTf && (
        <div
          data-testid={`inbox-cmdr-help-auto-tf-${item.id}`}
          className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 flex flex-col gap-1.5 text-xs text-slate-100 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span className="font-semibold text-emerald-200 break-words">
              {t('command.cmdr.helpCall.autoTeamTitle')}: {autoTf.name}
            </span>
            <span className="font-mono-nums font-semibold text-emerald-100 shrink-0">
              {autoTf.totalGear} GEAR
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span>
              <span className="text-slate-300">
                {t('command.cmdr.taskForce.missionLabel')}:{' '}
              </span>
              <span className="font-semibold">
                {t(`command.cmdr.taskForce.mission.${autoTf.mission}` as TranslationKey)}
              </span>
            </span>
            <span>
              <span className="text-slate-300">
                {t('command.cmdr.taskForce.durationLabel')}:{' '}
              </span>
              <span className="font-mono-nums font-semibold">
                {liveAutoTfView
                  ? liveAutoTfView.days === null
                    ? t('command.cmdr.taskForce.daysUnlimited')
                    : t('command.cmdr.taskForce.daysLeft', {
                        days: liveAutoTfView.daysLeft ?? liveAutoTfView.days,
                      })
                  : t('command.cmdr.taskForce.daysUnlimited')}
              </span>
            </span>
          </div>

          <p className="break-words text-slate-200">
            {t('command.cmdr.taskForce.leaderLine', {
              name: autoTf.leaderName || t('cmdr.tf.ui.leaderNone'),
            })}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-slate-300">
              {t('cmdr.tf.ui.activeMembers')}
            </span>
            {autoTf.fleets.map((fl) => (
              <span
                key={fl.fleetId}
                className="inline-flex items-center px-1.5 py-0.5 rounded border border-emerald-500/40 bg-slate-950/70 text-slate-100 text-[11px] font-mono-nums"
              >
                {fl.name} ({fl.gear} GEAR)
              </span>
            ))}
          </div>

          <div
            data-testid={`inbox-cmdr-help-auto-list-${item.id}`}
            className="flex flex-wrap items-center gap-1.5 min-w-0"
          >
            <span className="text-slate-300">
              {t('command.cmdr.taskForce.assignedBasesLabel')}:
            </span>
            {(liveAutoTfView?.assignedBases?.length
              ? liveAutoTfView.assignedBases
              : autoTf.list
            ).map((bid) => (
              <BaseLinkChip key={bid} sectorId={bid} />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <button data-tone="edit"
              type="button"
              data-testid={`inbox-cmdr-help-edit-${item.id}`}
              onClick={handleEditAutoTf}
              className="min-h-[44px] md:min-h-[32px] px-3 py-1.5 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="edit" gap />
              {t('command.cmdr.taskForce.editBtn')}
            </button>
            <button data-tone="move"
              type="button"
              data-testid={`inbox-cmdr-help-recall-${item.id}`}
              disabled={autoTfRecalled}
              onClick={handleRecallAutoTf}
              className="min-h-[44px] md:min-h-[32px] px-3 py-1.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-amber-100 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="recall" gap />
              {autoTfRecalled
                ? t('command.cmdr.taskForce.recalled')
                : t('command.cmdr.taskForce.recallBtn')}
            </button>
          </div>
        </div>
      )}

      {noFreeFleet && (
        <p
          data-testid={`inbox-cmdr-help-no-free-fleet-${item.id}`}
          className="rounded border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 font-medium break-words"
        >
          {t('command.cmdr.helpCall.noFreeFleet')}
        </p>
      )}

      {/* Count Stepper (only when a valid Commander fleet is attached) */}
      {isInteractive && hasValidFleet && (
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-xs text-slate-300 font-medium">
            {t('command.inbox.cmdrHelpCountLabel')}:
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              data-testid={`inbox-cmdr-help-dec-${item.id}`}
              aria-label={t('command.inbox.cmdrHelpDecLabel')}
              disabled={clampedCount <= 1}
              onClick={dec}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
            >
              −
            </button>
            <span
              data-testid={`inbox-cmdr-help-count-${item.id}`}
              className="min-w-[36px] text-center font-mono-nums text-sm font-bold text-slate-100"
            >
              {clampedCount}
            </span>
            <button
              type="button"
              data-testid={`inbox-cmdr-help-inc-${item.id}`}
              aria-label={t('command.inbox.cmdrHelpIncLabel')}
              disabled={clampedCount >= maxStep}
              onClick={inc}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
            >
              +
            </button>
          </div>
          <span className="text-[11px] font-mono-nums text-slate-400">
            {t('command.inbox.cmdrHelpCountRange', { max: maxStep })}
          </span>
        </div>
      )}

      {/* Action Buttons */}
      {isInteractive && (
        <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
          {!hasValidFleet ? (
            <button data-tone="move"
              type="button"
              data-testid={`inbox-cmdr-help-pick-fleet-${item.id}`}
              onClick={handlePickFleetToSend}
              className="min-h-[44px] px-3 py-1.5 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold cursor-pointer break-words"
            ><BtnIcon n="move" gap />
              {t('command.inbox.cmdrHelpPickFleetBtn')}
            </button>
          ) : isExtra ? (
            <>
              <button data-tone="move"
                type="button"
                data-testid={`inbox-btn-approve-${item.id}`}
                onClick={() => onResolve(item.id, 'approve', clampedCount)}
                className="min-h-[44px] px-3 py-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer break-words"
              ><BtnIcon n="move" gap />
                {t('command.inbox.cmdrHelpBtnExtraOnce')}
              </button>
              <button data-tone="grow"
                type="button"
                data-testid={`inbox-btn-partial-${item.id}`}
                onClick={() => onResolve(item.id, 'partial', raiseTarget)}
                className="min-h-[44px] px-3 py-1.5 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer break-words"
              ><BtnIcon n="upgrade" gap />
                {t('command.inbox.cmdrHelpBtnRaiseMax', { max: raiseTarget })}
              </button>
            </>
          ) : (
            <>
              <button data-tone="ok"
                type="button"
                data-testid={`inbox-btn-approve-${item.id}`}
                onClick={() => onResolve(item.id, 'approve', clampedCount)}
                className="min-h-[44px] px-3 py-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer break-words"
              ><BtnIcon n="ok" gap />
                {t('command.inbox.cmdrHelpBtnApproveOnce')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid={`inbox-btn-partial-${item.id}`}
                onClick={() => onResolve(item.id, 'partial', clampedCount)}
                className="min-h-[44px] px-3 py-1.5 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer break-words"
              ><BtnIcon n="ok" gap />
                {t('command.inbox.cmdrHelpBtnAlwaysMax', { max: clampedCount })}
              </button>
            </>
          )}
          <button data-tone="stop"
            type="button"
            data-testid={`inbox-btn-reject-${item.id}`}
            onClick={() => onResolve(item.id, 'reject')}
            className="min-h-[44px] px-3 py-1.5 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer break-words"
          ><BtnIcon n="no" gap />
            {t('command.inbox.cmdrHelpReject')}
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
