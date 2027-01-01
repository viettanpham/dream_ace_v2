import { BtnIcon } from '../BtnIcon';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Info,
  Navigation,
  Pencil,
  Shield,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatAdmiralDisplayName, resolveAdmiralById } from '../../engine/admirals';
import { isCommanderFleet } from '../../engine/fleets';
import { closeCmdrHelpInboxAsApproved } from '../../engine/fleetSupport';
import {
  createTaskForce,
  getBaseDispatchStatus,
  previewTaskForce,
  recallTaskForce,
  renameTaskForce,
  type BaseDispatchStatusKind,
  type TaskForceRefusalReason,
  type TaskForceWhenBusy,
} from '../../engine/taskForces';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type {
  AdminConfig,
  Fleet,
  FleetRole,
  PilotAccount,
  TaskForce,
  TaskForceMission,
  TaskForceRouteRef,
} from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import type { DispatchBaseOption } from './CommandCmdrEscortSection';
import { commitFleetPilotUpdate, FLEET_ROLES } from './fleetUiHelpers';

export function formatTaskForceReason(
  reason: TaskForceRefusalReason | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  if (!reason) return t('cmdr.taskForce.reason.dispatch_failed');
  return t(`cmdr.taskForce.reason.${reason}` as TranslationKey);
}

function getFleetBusySnapshot(
  pilot: PilotAccount,
  fleet: Fleet,
  targetSectorId: string,
  worldDay: number
): { busy: boolean; waitDays: number | null } {
  if (fleet.status === 'in_battle') {
    return { busy: true, waitDays: null };
  }
  if (
    fleet.flagshipChangeUntil !== undefined &&
    fleet.flagshipChangeUntil > worldDay
  ) {
    return {
      busy: true,
      waitDays: Math.max(0, Math.floor(fleet.flagshipChangeUntil) - worldDay),
    };
  }
  if (fleet.status === 'moving' || fleet.status === 'joining') {
    const waitDays =
      typeof fleet.etaDay === 'number' && Number.isFinite(fleet.etaDay)
        ? Math.max(0, Math.floor(fleet.etaDay) - worldDay)
        : null;
    return { busy: true, waitDays };
  }
  if (fleet.blockedBy) {
    return { busy: true, waitDays: null };
  }
  if (
    fleet.status === 'at_base' &&
    fleet.locationId !== targetSectorId &&
    pilot.baseStates?.[fleet.locationId]?.underAttack === true
  ) {
    const raidDeadline = pilot.baseStates?.[fleet.locationId]?.raidDeadlineDay;
    const waitDays =
      typeof raidDeadline === 'number' && Number.isFinite(raidDeadline)
        ? Math.max(0, Math.floor(raidDeadline) - worldDay)
        : null;
    return { busy: true, waitDays };
  }
  return { busy: false, waitDays: 0 };
}

function getStatusFrameMeta(kind: BaseDispatchStatusKind): {
  classes: string;
  titleKey: TranslationKey;
  Icon: typeof Shield;
} {
  switch (kind) {
    case 'attack':
      return {
        classes: 'border-rose-500/75 bg-rose-500/15 text-rose-100',
        titleKey: 'cmdr.tf.ui.kind.attack',
        Icon: AlertTriangle,
      };
    case 'pirate':
      return {
        classes: 'border-amber-500/75 bg-amber-500/15 text-amber-100',
        titleKey: 'cmdr.tf.ui.kind.pirate',
        Icon: ShieldAlert,
      };
    case 'request':
      return {
        classes: 'border-sky-500/75 bg-sky-500/15 text-sky-100',
        titleKey: 'cmdr.tf.ui.kind.request',
        Icon: Info,
      };
    default:
      return {
        classes: 'border-slate-600/80 bg-slate-900/80 text-slate-200',
        titleKey: 'cmdr.tf.ui.kind.normal',
        Icon: Shield,
      };
  }
}

function parseDaysInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Math.floor(Number(trimmed));
  if (!Number.isFinite(n) || n < 1) return null;
  return n;
}

// ---------------------------------------------------------------------------
// ITEM 4 — Active Task Forces section ("Đội đang hoạt động")
// ---------------------------------------------------------------------------

export interface CommandCmdrActiveTaskForcesProps {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  worldDay: number;
  onFeedback?: (msg: string | null) => void;
}

export function CommandCmdrActiveTaskForces({
  pilot,
  adminConfig,
  worldDay,
  onFeedback,
}: CommandCmdrActiveTaskForcesProps) {
  const { lang, t } = useI18n();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [confirmRecallId, setConfirmRecallId] = useState<string | null>(null);

  const taskForces: readonly TaskForce[] = pilot.taskForces ?? [];
  if (taskForces.length === 0) return null;

  const fleetById = new Map<string, Fleet>();
  for (const f of pilot.fleets?.ally ?? []) {
    fleetById.set(f.id, f);
  }

  const formatLeader = (admId: string | null) => {
    if (!admId) return t('cmdr.tf.ui.leaderNone');
    const resolved = resolveAdmiralById(pilot, admId, adminConfig?.admirals);
    return resolved ? formatAdmiralDisplayName(resolved, lang) : admId;
  };

  const handleSaveRename = (tfId: string) => {
    const res = renameTaskForce(pilot, tfId, renameValue);
    if (!res.ok) {
      setRenameError(t('cmdr.tf.ui.renameInvalid'));
      return;
    }
    setRenamingId(null);
    setRenameError(null);
    commitFleetPilotUpdate(res.pilot);
  };

  const handleConfirmRecall = (tf: TaskForce) => {
    const res = recallTaskForce(pilot, tf.id, {
      currentDay: worldDay,
      adminConfig,
    });
    setConfirmRecallId(null);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      onFeedback?.(t('cmdr.tf.ui.recallDone', { name: tf.name }));
    }
  };

  return (
    <section
      data-testid="cmdr-active-task-forces"
      className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
    >
      <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 min-w-0">
        <Users className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>{t('cmdr.tf.ui.activeTitle', { count: taskForces.length })}</span>
      </h3>

      <div className="space-y-2 min-w-0">
        {taskForces.map((tf) => {
          const isGathering = tf.status === 'gathering';
          const isRenaming = renamingId === tf.id;
          const isConfirmingRecall = confirmRecallId === tf.id;

          return (
            <article
              key={tf.id}
              data-testid={`cmdr-tf-active-card-${tf.id}`}
              className="rounded border border-slate-700/80 bg-slate-950/65 p-3 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    data-testid={`cmdr-tf-active-name-${tf.id}`}
                    className="text-xs sm:text-sm font-bold text-slate-100 break-words"
                  >
                    {tf.name}
                  </span>
                  {tf.mission === 'border' || tf.mission === 'trade' ? (
                    <span
                      data-testid={`cmdr-tf-active-mission-${tf.id}`}
                      className="inline-flex items-center px-2 py-0.5 rounded border border-sky-500/60 bg-sky-500/15 text-sky-100 text-[11px] font-semibold shrink-0"
                    >
                      {t(`command.cmdr.taskForce.mission.${tf.mission}` as TranslationKey)}
                    </span>
                  ) : (
                    tf.targetSectorId && <BaseLinkChip sectorId={tf.targetSectorId} />
                  )}
                  <span
                    data-testid={`cmdr-tf-active-status-${tf.id}`}
                    className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold shrink-0 ${
                      isGathering
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-100'
                        : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100'
                    }`}
                  >
                    {isGathering
                      ? t('cmdr.tf.ui.statusGathering')
                      : t('cmdr.tf.ui.statusActive')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button data-tone="edit"
                    type="button"
                    data-testid={`cmdr-tf-rename-open-${tf.id}`}
                    onClick={() => {
                      setConfirmRecallId(null);
                      setRenameError(null);
                      setRenameValue(tf.name);
                      setRenamingId(tf.id);
                    }}
                    className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-slate-600 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('cmdr.tf.ui.renameBtn')}</span>
                  </button>
                  <button data-tone="move"
                    type="button"
                    data-testid={`cmdr-tf-recall-btn-${tf.id}`}
                    onClick={() => {
                      setRenamingId(null);
                      setConfirmRecallId(tf.id);
                    }}
                    className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer"
                  ><BtnIcon n="recall" gap />
                    {t('cmdr.tf.ui.recallBtn')}
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-300 space-y-1 min-w-0 break-words">
                <p data-testid={`cmdr-tf-active-leader-${tf.id}`}>
                  {t('cmdr.tf.ui.activeLeader', {
                    name: formatLeader(tf.leaderId),
                  })}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 min-w-0">
                  <span data-testid={`cmdr-tf-active-assigned-by-${tf.id}`}>
                    {t('command.cmdr.taskForce.assignedByLabel', {
                      who: t(
                        `command.cmdr.taskForce.assignedBy.${tf.assignedBy ?? 'commander'}` as TranslationKey
                      ),
                    })}
                  </span>
                  <span
                    data-testid={`cmdr-tf-active-days-${tf.id}`}
                    className="font-mono-nums"
                  >
                    {tf.days === null
                      ? t('command.cmdr.taskForce.daysUnlimited')
                      : t('command.cmdr.taskForce.daysLeft', {
                          days: Math.max(
                            0,
                            (tf.activeDay ?? tf.createdDay) + tf.days - worldDay
                          ),
                        })}
                  </span>
                </div>
                {tf.mission === 'border' && (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="text-slate-400">
                      {t('command.cmdr.taskForce.assignedBasesLabel')}:
                    </span>
                    {tf.assignedBases && tf.assignedBases.length > 0 ? (
                      tf.assignedBases.map((bid) => (
                        <BaseLinkChip key={bid} sectorId={bid} />
                      ))
                    ) : (
                      <span className="text-slate-200">
                        {t('command.cmdr.taskForce.leaveEmptyAuto')}
                      </span>
                    )}
                  </div>
                )}
                {tf.mission === 'trade' && (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="text-slate-400">
                      {t('command.cmdr.taskForce.assignedRoutesLabel')}:
                    </span>
                    {tf.assignedRoutes && tf.assignedRoutes.length > 0 ? (
                      tf.assignedRoutes.map((r) => (
                        <span
                          key={`${r.a}|${r.b}`}
                          className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-200 text-[11px]"
                        >
                          {safeGetSectorDisplayName(lang, r.a)} –{' '}
                          {safeGetSectorDisplayName(lang, r.b)}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-200">
                        {t('command.cmdr.taskForce.leaveEmptyAuto')}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-slate-400">
                    {t('cmdr.tf.ui.activeMembers')}
                  </span>
                  {tf.memberFleetIds.map((fid) => {
                    const mf = fleetById.get(fid);
                    const ready = mf ? Math.max(0, Math.floor(mf.pool.ready)) : 0;
                    const place = mf?.locationId
                      ? safeGetSectorDisplayName(lang, mf.locationId)
                      : null;
                    const label = mf
                      ? place
                        ? `${mf.name} (${ready}) · ${place}`
                        : `${mf.name} (${ready})`
                      : fid;
                    return (
                      <span
                        key={fid}
                        className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-200 text-[11px] font-mono-nums"
                      >
                        {label}
                      </span>
                    );
                  })}
                  {(tf.pendingMembers?.length ?? 0) > 0 && (
                    <span className="text-amber-200 text-[11px]">
                      {t('cmdr.tf.ui.activePending', {
                        count: tf.pendingMembers!.length,
                      })}
                    </span>
                  )}
                </div>
              </div>

              {isRenaming && (
                <div
                  data-testid={`cmdr-tf-rename-form-${tf.id}`}
                  className="pt-2 border-t border-slate-800 space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <input
                      type="text"
                      data-testid={`cmdr-tf-rename-input-${tf.id}`}
                      value={renameValue}
                      maxLength={48}
                      onChange={(e) => {
                        setRenameValue(e.target.value);
                        setRenameError(null);
                      }}
                      className="flex-1 min-w-[140px] min-h-[44px] md:min-h-[34px] px-2.5 rounded border border-slate-600 bg-slate-900 text-xs text-slate-100"
                    />
                    <button data-tone="ok"
                      type="button"
                      data-testid={`cmdr-tf-rename-save-${tf.id}`}
                      onClick={() => handleSaveRename(tf.id)}
                      className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-emerald-500/70 bg-emerald-500/20 text-xs font-semibold text-emerald-100 cursor-pointer"
                    ><BtnIcon n="ok" gap />
                      {t('cmdr.tf.ui.saveNameBtn')}
                    </button>
                    <button data-tone="quiet"
                      type="button"
                      onClick={() => {
                        setRenamingId(null);
                        setRenameError(null);
                      }}
                      className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 text-xs font-medium text-slate-300 cursor-pointer"
                    ><BtnIcon n="cancel" gap />
                      {t('cmdr.tf.ui.cancelBtn')}
                    </button>
                  </div>
                  {renameError && (
                    <p className="text-xs text-rose-300">{renameError}</p>
                  )}
                </div>
              )}

              {isConfirmingRecall && (
                <div
                  data-testid={`cmdr-tf-recall-confirm-${tf.id}`}
                  className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 min-w-0"
                >
                  <span className="text-xs text-amber-200 break-words">
                    {t('cmdr.tf.ui.recallConfirm', { name: tf.name })}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button data-tone="move"
                      type="button"
                      data-testid={`cmdr-tf-recall-confirm-btn-${tf.id}`}
                      onClick={() => handleConfirmRecall(tf)}
                      className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-rose-500/70 bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-100 cursor-pointer"
                    ><BtnIcon n="recall" gap />
                      {t('cmdr.tf.ui.recallConfirmBtn')}
                    </button>
                    <button data-tone="quiet"
                      type="button"
                      data-testid={`cmdr-tf-recall-cancel-btn-${tf.id}`}
                      onClick={() => setConfirmRecallId(null)}
                      className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 text-xs font-medium text-slate-300 cursor-pointer"
                    ><BtnIcon n="cancel" gap />
                      {t('cmdr.tf.ui.cancelBtn')}
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// ITEM 1, 2, 3 — Two-step Task Force Dispatch Builder
// ---------------------------------------------------------------------------

export interface TaskForceDispatchDraft {
  mission?: TaskForceMission | null;
  targetSectorId?: string;
  assignedBases?: string[];
  assignedRoutes?: TaskForceRouteRef[];
  members?: Array<{ fleetId: string; gear: number; whenBusy?: TaskForceWhenBusy }>;
  leaderId?: string | null;
  days?: number | null;
  name?: string;
  role?: FleetRole;
  replaceTaskForceId?: string;
  sourceInboxItemId?: string;
}

export interface CommandCmdrDispatchProps {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  worldDay: number;
  sortedDispatchBases: DispatchBaseOption[];
  initialTargetId: string;
  initialDraft?: TaskForceDispatchDraft | null;
  onClose: () => void;
  onDispatched: (taskForceName: string) => void;
}

function routeRefKey(r: { a: string; b: string }): string {
  return r.a < r.b ? `${r.a}|${r.b}` : `${r.b}|${r.a}`;
}

export function CommandCmdrDispatch({
  pilot,
  adminConfig,
  worldDay,
  sortedDispatchBases,
  initialTargetId,
  initialDraft,
  onClose,
  onDispatched,
}: CommandCmdrDispatchProps) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState<1 | 2>(1);
  const [mission, setMission] = useState<TaskForceMission | null>(
    initialDraft?.mission === 'border' || initialDraft?.mission === 'trade'
      ? initialDraft.mission
      : null
  );
  const [targetId, setTargetId] = useState(
    initialDraft?.targetSectorId || initialTargetId
  );
  const [selectedBases, setSelectedBases] = useState<string[]>(() =>
    initialDraft?.assignedBases ? [...initialDraft.assignedBases] : []
  );
  const [selectedRoutes, setSelectedRoutes] = useState<TaskForceRouteRef[]>(() =>
    initialDraft?.assignedRoutes
      ? initialDraft.assignedRoutes.map((r) => ({ a: r.a, b: r.b }))
      : []
  );
  const [selectedByFleetId, setSelectedByFleetId] = useState<
    Record<string, boolean>
  >(() => {
    const map: Record<string, boolean> = {};
    for (const m of initialDraft?.members ?? []) {
      map[m.fleetId] = true;
    }
    return map;
  });
  const [gearByFleetId, setGearByFleetId] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const m of initialDraft?.members ?? []) {
      map[m.fleetId] = m.gear;
    }
    return map;
  });
  const [whenBusyByFleetId, setWhenBusyByFleetId] = useState<
    Record<string, TaskForceWhenBusy>
  >(() => {
    const map: Record<string, TaskForceWhenBusy> = {};
    for (const m of initialDraft?.members ?? []) {
      if (m.whenBusy === 'now' || m.whenBusy === 'after') {
        map[m.fleetId] = m.whenBusy;
      }
    }
    return map;
  });
  const [groupName, setGroupName] = useState(initialDraft?.name ?? '');
  const [groupNameDirty, setGroupNameDirty] = useState(
    Boolean(initialDraft?.name?.trim())
  );
  const [leaderId, setLeaderId] = useState(initialDraft?.leaderId ?? '');
  const [role, setRole] = useState<FleetRole>(initialDraft?.role ?? 'defend');
  const [daysInput, setDaysInput] = useState(() =>
    typeof initialDraft?.days === 'number' && initialDraft.days > 0
      ? String(Math.floor(initialDraft.days))
      : ''
  );
  const [engageEarly, setEngageEarly] = useState(false);
  const [submitError, setSubmitError] = useState<{
    fleetId?: string;
    reason: TaskForceRefusalReason;
  } | null>(null);

  const isMissionMode = mission === 'border' || mission === 'trade';

  const availableTradeRoutes = useMemo<TaskForceRouteRef[]>(() => {
    const seen = new Set<string>();
    const out: TaskForceRouteRef[] = [];
    for (const r of pilot.tradeRoutes?.routes ?? []) {
      const a = typeof r.a === 'string' ? r.a.trim() : '';
      const b = typeof r.b === 'string' ? r.b.trim() : '';
      if (!a || !b || a === b) continue;
      const key = routeRefKey({ a, b });
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a, b });
    }
    for (const r of selectedRoutes) {
      const key = routeRefKey(r);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a: r.a, b: r.b });
    }
    return out;
  }, [pilot.tradeRoutes?.routes, selectedRoutes]);

  const effectiveTarget = useMemo(() => {
    if (isMissionMode) return '';
    if (targetId && sortedDispatchBases.some((b) => b.id === targetId)) {
      return targetId;
    }
    return sortedDispatchBases[0]?.id ?? targetId ?? '';
  }, [isMissionMode, targetId, sortedDispatchBases]);

  const parsedDays = useMemo(() => parseDaysInput(daysInput), [daysInput]);

  const baseStatus = useMemo(
    () =>
      effectiveTarget
        ? getBaseDispatchStatus(pilot, effectiveTarget, adminConfig)
        : null,
    [pilot, effectiveTarget, adminConfig]
  );

  const previewPilot = useMemo<PilotAccount>(() => {
    const replaceId = initialDraft?.replaceTaskForceId;
    if (!replaceId) return pilot;
    const exists = (pilot.taskForces ?? []).some((tf) => tf.id === replaceId);
    if (!exists) return pilot;
    const recalled = recallTaskForce(pilot, replaceId, {
      currentDay: worldDay,
      adminConfig,
    });
    return recalled.ok ? recalled.pilot : pilot;
  }, [pilot, initialDraft?.replaceTaskForceId, worldDay, adminConfig]);

  const candidateFleets = useMemo<Fleet[]>(() => {
    return (previewPilot.fleets?.ally ?? []).filter(
      (f) => isCommanderFleet(f) && !f.detachedFrom
    );
  }, [previewPilot.fleets?.ally]);

  const fleetById = useMemo(() => {
    const m = new Map<string, Fleet>();
    for (const f of candidateFleets) m.set(f.id, f);
    return m;
  }, [candidateFleets]);

  const getSendGear = (fleet: Fleet): number => {
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    const stored = gearByFleetId[fleet.id];
    if (typeof stored === 'number' && Number.isFinite(stored)) {
      return Math.max(0, Math.floor(stored));
    }
    return ready;
  };

  const getWhenBusy = (fleetId: string): TaskForceWhenBusy =>
    whenBusyByFleetId[fleetId] === 'now' ? 'now' : 'after';

  const rowSnapshots = useMemo(() => {
    return candidateFleets
      .map((fleet) => {
        const ready = Math.max(0, Math.floor(fleet.pool.ready));
        const cap = Math.max(0, Math.floor(fleet.maxGear ?? ready));
        const sendGear = getSendGear(fleet);
        const whenBusy = getWhenBusy(fleet.id);
        const busySnap = getFleetBusySnapshot(
          pilot,
          fleet,
          effectiveTarget,
          worldDay
        );
        const singlePreview =
          isMissionMode || effectiveTarget
            ? previewTaskForce(
                previewPilot,
                {
                  members: [{ fleetId: fleet.id, gear: sendGear, whenBusy }],
                  ...(isMissionMode
                    ? {
                        mission: mission!,
                        ...(mission === 'border' && selectedBases.length > 0
                          ? { assignedBases: selectedBases }
                          : {}),
                        ...(mission === 'trade' && selectedRoutes.length > 0
                          ? { assignedRoutes: selectedRoutes }
                          : {}),
                      }
                    : { targetSectorId: effectiveTarget }),
                  role,
                  days: parsedDays,
                },
                { currentDay: worldDay, adminConfig }
              )
            : null;
        const memberPreview = singlePreview?.members[0] ?? null;
        return {
          fleet,
          ready,
          cap,
          sendGear,
          whenBusy,
          busy: busySnap.busy,
          waitDays: busySnap.busy
            ? (memberPreview?.waitDays ?? busySnap.waitDays)
            : 0,
          singleMemberPreview: memberPreview,
        };
      })
      .sort((a, b) => {
        if (a.busy !== b.busy) return a.busy ? 1 : -1;
        const aDays = a.singleMemberPreview?.arriveDays ?? Number.POSITIVE_INFINITY;
        const bDays = b.singleMemberPreview?.arriveDays ?? Number.POSITIVE_INFINITY;
        if (aDays !== bDays) return aDays - bDays;
        return a.fleet.name.localeCompare(b.fleet.name);
      });
  }, [
    candidateFleets,
    gearByFleetId,
    whenBusyByFleetId,
    pilot,
    previewPilot,
    isMissionMode,
    mission,
    selectedBases,
    selectedRoutes,
    effectiveTarget,
    role,
    parsedDays,
    worldDay,
    adminConfig,
  ]);

  const selectedMembers = useMemo(() => {
    return rowSnapshots
      .filter((r) => Boolean(selectedByFleetId[r.fleet.id]))
      .map((r) => ({
        fleetId: r.fleet.id,
        gear: r.sendGear,
        whenBusy: r.whenBusy,
      }));
  }, [rowSnapshots, selectedByFleetId]);

  const selectedPreview = useMemo(() => {
    if ((!isMissionMode && !effectiveTarget) || selectedMembers.length === 0) {
      return null;
    }
    return previewTaskForce(
      previewPilot,
      {
        members: selectedMembers,
        ...(isMissionMode
          ? {
              mission: mission!,
              ...(mission === 'border' && selectedBases.length > 0
                ? { assignedBases: selectedBases }
                : {}),
              ...(mission === 'trade' && selectedRoutes.length > 0
                ? { assignedRoutes: selectedRoutes }
                : {}),
            }
          : { targetSectorId: effectiveTarget }),
        role,
        days: parsedDays,
      },
      { currentDay: worldDay, adminConfig }
    );
  }, [
    previewPilot,
    selectedMembers,
    isMissionMode,
    mission,
    selectedBases,
    selectedRoutes,
    effectiveTarget,
    role,
    parsedDays,
    worldDay,
    adminConfig,
  ]);

  const selectedPreviewByFleetId = useMemo(() => {
    const m = new Map<string, NonNullable<typeof selectedPreview>['members'][number]>();
    for (const mp of selectedPreview?.members ?? []) {
      m.set(mp.fleetId, mp);
    }
    return m;
  }, [selectedPreview]);

  const totalSelectedGear = useMemo(
    () => selectedMembers.reduce((sum, m) => sum + Math.max(0, m.gear), 0),
    [selectedMembers]
  );

  const effectiveGroupName = groupNameDirty
    ? groupName
    : (selectedPreview?.defaultName ?? groupName);

  const leaderCandidates = selectedPreview?.leaderCandidates ?? [];
  const effectiveLeaderId = useMemo(() => {
    if (leaderId && leaderCandidates.some((c) => c.admiralId === leaderId)) {
      return leaderId;
    }
    return leaderCandidates[0]?.admiralId ?? '';
  }, [leaderId, leaderCandidates]);

  const statusMeta = getStatusFrameMeta(baseStatus?.kind ?? 'normal');
  const StatusIcon = statusMeta.Icon;

  const canProceed =
    selectedMembers.length > 0 && Boolean(selectedPreview?.ok);

  const handleToggleFleet = (fleetId: string) => {
    setSubmitError(null);
    setGroupNameDirty(false);
    setSelectedByFleetId((prev) => ({
      ...prev,
      [fleetId]: !prev[fleetId],
    }));
  };

  const handleChangeGear = (fleetId: string, rawVal: string) => {
    setSubmitError(null);
    setGroupNameDirty(false);
    const parsed = rawVal.trim() === '' ? 0 : Math.floor(Number(rawVal));
    const safeVal = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    setGearByFleetId((prev) => ({ ...prev, [fleetId]: safeVal }));
  };

  const handleChangeWhenBusy = (fleetId: string, value: TaskForceWhenBusy) => {
    setSubmitError(null);
    setWhenBusyByFleetId((prev) => ({ ...prev, [fleetId]: value }));
  };

  const handleToggleBase = (baseId: string) => {
    setSubmitError(null);
    setGroupNameDirty(false);
    setSelectedBases((prev) =>
      prev.includes(baseId) ? prev.filter((id) => id !== baseId) : [...prev, baseId]
    );
  };

  const handleToggleRoute = (route: TaskForceRouteRef) => {
    setSubmitError(null);
    setGroupNameDirty(false);
    const key = routeRefKey(route);
    setSelectedRoutes((prev) =>
      prev.some((r) => routeRefKey(r) === key)
        ? prev.filter((r) => routeRefKey(r) !== key)
        : [...prev, { a: route.a, b: route.b }]
    );
  };

  const handleSubmit = () => {
    if ((!isMissionMode && !effectiveTarget) || selectedMembers.length === 0) {
      return;
    }
    setSubmitError(null);
    const trimmedName = effectiveGroupName.trim();
    const res = createTaskForce(
      previewPilot,
      {
        members: selectedMembers,
        ...(isMissionMode
          ? {
              mission: mission!,
              ...(mission === 'border' && selectedBases.length > 0
                ? { assignedBases: selectedBases }
                : {}),
              ...(mission === 'trade' && selectedRoutes.length > 0
                ? { assignedRoutes: selectedRoutes }
                : {}),
              assignedBy: 'commander',
            }
          : { targetSectorId: effectiveTarget }),
        role,
        days: parsedDays,
        ...(trimmedName ? { name: trimmedName } : {}),
        leaderId: effectiveLeaderId || null,
        engageEarly,
      },
      { currentDay: worldDay, adminConfig }
    );
    if (!res.ok) {
      setSubmitError({
        ...(res.fleetId ? { fleetId: res.fleetId } : {}),
        reason: res.reason ?? 'dispatch_failed',
      });
      return;
    }
    const nextPilot = initialDraft?.sourceInboxItemId
      ? closeCmdrHelpInboxAsApproved(
          res.pilot,
          initialDraft.sourceInboxItemId,
          worldDay
        )
      : res.pilot;
    commitFleetPilotUpdate(nextPilot);
    onDispatched(res.taskForce?.name ?? trimmedName);
  };

  const renderBaseOptionLabel = (b: DispatchBaseOption) => {
    const tags: string[] = [];
    if (b.underAttack) tags.push(t('command.cmdr.dispatch.tagUnderAttack'));
    if (b.hasPirate) tags.push(t('command.cmdr.dispatch.tagPirate'));
    tags.push(
      t('command.cmdr.dispatch.tagDays', {
        days: b.travelDays === 999 ? '?' : b.travelDays,
      })
    );
    return `${safeGetSectorDisplayName(lang, b.id)} — ${tags.join(' · ')}`;
  };

  return (
    <section
      data-testid="cmdr-tf-dispatch"
      className="rounded-lg border border-slate-700 bg-slate-950/85 p-3.5 space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <h4 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5">
            <Navigation
              className="w-4 h-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <span>{t('cmdr.tf.ui.title')}</span>
          </h4>
          <p className="text-[11px] text-slate-400">
            {step === 1 ? t('cmdr.tf.ui.step1') : t('cmdr.tf.ui.step2')}
          </p>
        </div>
        <button
          type="button"
          data-testid="cmdr-tf-close-btn"
          onClick={onClose}
          aria-label={t('cmdr.tf.ui.closeBtn')}
          className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {step === 1 ? (
        <div data-testid="cmdr-tf-step1" className="space-y-3 min-w-0">
          {/* Mission picker */}
          <div className="space-y-1.5 min-w-0">
            <span className="block text-xs font-medium text-slate-300">
              {t('command.cmdr.taskForce.missionLabel')}
            </span>
            <div
              role="group"
              aria-label={t('command.cmdr.taskForce.missionLabel')}
              className="flex flex-wrap gap-1.5 min-w-0"
            >
              {(
                [
                  { id: 'classic', value: null, labelKey: 'command.cmdr.taskForce.mission.classic' },
                  { id: 'border', value: 'border', labelKey: 'command.cmdr.taskForce.mission.border' },
                  { id: 'trade', value: 'trade', labelKey: 'command.cmdr.taskForce.mission.trade' },
                ] as const
              ).map((opt) => {
                const active = mission === opt.value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`cmdr-tf-mission-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      setMission(opt.value);
                      setGroupNameDirty(false);
                      setSubmitError(null);
                    }}
                    className={`min-h-[44px] md:min-h-[34px] px-3 rounded border text-xs font-semibold cursor-pointer break-words transition-colors ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                    }`}
                  >
                    {t(opt.labelKey as TranslationKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {!isMissionMode ? (
            /* Target base picker (classic) */
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <label
                  htmlFor="cmdr-tf-target-select"
                  className="text-xs font-medium text-slate-300"
                >
                  {t('cmdr.tf.ui.targetLabel')}
                </label>
                {effectiveTarget && <BaseLinkChip sectorId={effectiveTarget} />}
              </div>
              <select
                id="cmdr-tf-target-select"
                data-testid="cmdr-dispatch-base-select"
                value={effectiveTarget}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setGroupNameDirty(false);
                  setSubmitError(null);
                }}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              >
                {sortedDispatchBases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {renderBaseOptionLabel(b)}
                  </option>
                ))}
              </select>
            </div>
          ) : mission === 'border' ? (
            /* Optional multi-select bases for Border mission */
            <div
              data-testid="cmdr-tf-border-list"
              className="rounded-lg border border-slate-700/80 bg-slate-900/60 p-2.5 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-medium text-slate-200">
                  {t('command.cmdr.taskForce.assignedBasesLabel')}
                </span>
                <span className="text-[11px] text-sky-200">
                  {t('command.cmdr.taskForce.leaveEmptyAuto')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto min-w-0">
                {sortedDispatchBases.map((b) => {
                  const checked = selectedBases.includes(b.id);
                  return (
                    <label
                      key={b.id}
                      className={`flex items-center gap-2 min-h-[44px] md:min-h-[34px] px-2.5 rounded border text-xs cursor-pointer min-w-0 ${
                        checked
                          ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                          : 'border-slate-700/80 bg-slate-950/60 text-slate-200 hover:bg-slate-800/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        data-testid={`cmdr-tf-base-check-${b.id}`}
                        checked={checked}
                        onChange={() => handleToggleBase(b.id)}
                        className="w-4 h-4 accent-sky-400 shrink-0 cursor-pointer"
                      />
                      <span className="min-w-0 break-words">
                        {safeGetSectorDisplayName(lang, b.id)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Optional multi-select routes for Trade mission */
            <div
              data-testid="cmdr-tf-trade-list"
              className="rounded-lg border border-slate-700/80 bg-slate-900/60 p-2.5 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-medium text-slate-200">
                  {t('command.cmdr.taskForce.assignedRoutesLabel')}
                </span>
                <span className="text-[11px] text-sky-200">
                  {t('command.cmdr.taskForce.leaveEmptyAuto')}
                </span>
              </div>
              {availableTradeRoutes.length === 0 ? (
                <p className="text-xs text-slate-400 break-words">
                  {t('command.cmdr.taskForce.noTradeRoutes')}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto min-w-0">
                  {availableTradeRoutes.map((r) => {
                    const key = routeRefKey(r);
                    const checked = selectedRoutes.some(
                      (sr) => routeRefKey(sr) === key
                    );
                    return (
                      <label
                        key={key}
                        className={`flex items-center gap-2 min-h-[44px] md:min-h-[34px] px-2.5 rounded border text-xs cursor-pointer min-w-0 ${
                          checked
                            ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                            : 'border-slate-700/80 bg-slate-950/60 text-slate-200 hover:bg-slate-800/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`cmdr-tf-route-check-${r.a}-${r.b}`}
                          checked={checked}
                          onChange={() => handleToggleRoute(r)}
                          className="w-4 h-4 accent-sky-400 shrink-0 cursor-pointer"
                        />
                        <span className="min-w-0 break-words">
                          {safeGetSectorDisplayName(lang, r.a)} –{' '}
                          {safeGetSectorDisplayName(lang, r.b)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Status frame from getBaseDispatchStatus */}
          {!isMissionMode && baseStatus && (
            <div
              data-testid="cmdr-tf-status-frame"
              data-kind={baseStatus.kind}
              className={`rounded-lg border p-3 space-y-1.5 text-xs min-w-0 ${statusMeta.classes}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 font-bold min-w-0">
                  <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span data-testid="cmdr-tf-status-title">
                    {t(statusMeta.titleKey)}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono-nums shrink-0">
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {baseStatus.deadlineDays !== null
                      ? t('cmdr.tf.ui.deadlineDays', {
                          days: baseStatus.deadlineDays,
                        })
                      : t('cmdr.tf.ui.asap')}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-nums min-w-0">
                {baseStatus.requestedGear !== null ? (
                  <span>
                    {t('cmdr.tf.ui.requestedGear', {
                      n: baseStatus.requestedGear,
                    })}
                  </span>
                ) : (
                  baseStatus.suggestedGear !== null && (
                    <span>
                      {t('cmdr.tf.ui.suggestedGear', {
                        n: baseStatus.suggestedGear,
                      })}
                    </span>
                  )
                )}
                <span>{t('cmdr.tf.ui.ownGear', { n: baseStatus.ownGear })}</span>
                {baseStatus.enemyGear !== null && (
                  <span>
                    {t('cmdr.tf.ui.enemyGear', { n: baseStatus.enemyGear })}
                  </span>
                )}
                <span>
                  {t('cmdr.tf.ui.siegePct', {
                    shield: baseStatus.shieldPct,
                    hp: baseStatus.hpPct,
                  })}
                </span>
              </div>
            </div>
          )}

          {/* Fleet list */}
          {rowSnapshots.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('cmdr.tf.ui.emptyFleets')}
            </p>
          ) : (
            <ul
              data-testid="cmdr-tf-fleet-list"
              className="space-y-2 min-w-0"
            >
              {rowSnapshots.map((item) => {
                const { fleet, ready, cap, sendGear, whenBusy, busy, waitDays } =
                  item;
                const checked = Boolean(selectedByFleetId[fleet.id]);
                const mp = checked
                  ? (selectedPreviewByFleetId.get(fleet.id) ??
                    item.singleMemberPreview)
                  : item.singleMemberPreview;
                const arriveDays = mp?.arriveDays ?? null;
                const refusedReason =
                  mp && !mp.ok ? mp.reason : undefined;
                const deadline = baseStatus?.deadlineDays ?? null;
                const hasDeadlineEval =
                  deadline !== null && arriveDays !== null;
                const isOnTime = hasDeadlineEval && arriveDays <= deadline;

                return (
                  <li
                    key={fleet.id}
                    data-testid={`cmdr-tf-fleet-row-${fleet.id}`}
                    className={`rounded border p-2.5 space-y-2 min-w-0 ${
                      checked
                        ? 'border-amber-500/70 bg-slate-900/90'
                        : 'border-slate-700/80 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <label className="min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] flex items-center justify-center shrink-0 cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid={`cmdr-tf-check-${fleet.id}`}
                            checked={checked}
                            onChange={() => handleToggleFleet(fleet.id)}
                            className="w-4 h-4 accent-amber-400 cursor-pointer"
                          />
                        </label>
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                            <span className="font-bold text-slate-100 break-words">
                              {fleet.name}
                            </span>
                            <span className="font-mono-nums text-emerald-300">
                              {t('cmdr.tf.ui.fleetGearCap', { ready, cap })}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300 min-w-0">
                            <span>
                              {mp?.leaderName ?? t('cmdr.tf.ui.noFreeLeader')}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span
                              data-testid={`cmdr-tf-eta-${fleet.id}`}
                              className="font-mono-nums"
                            >
                              {typeof mp?.travelHours === 'number' &&
                              (mp?.savedHours ?? 0) > 0
                                ? t('sec.travel.arriveHoursSaved', {
                                    hours: mp.travelHours,
                                    saved: mp.savedHours ?? 0,
                                  })
                                : arriveDays !== null
                                  ? t('cmdr.tf.ui.arriveInDays', {
                                      days: arriveDays,
                                    })
                                  : t('cmdr.tf.ui.arriveUnknown')}
                            </span>
                            {hasDeadlineEval && (
                              <span
                                data-testid={`cmdr-tf-deadline-${fleet.id}`}
                                className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold ${
                                  isOnTime
                                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                                    : 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                                }`}
                              >
                                {isOnTime
                                  ? t('cmdr.tf.ui.onTime')
                                  : t('cmdr.tf.ui.late')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <label className="flex items-center gap-1.5 text-xs text-slate-300 shrink-0">
                        <span>{t('cmdr.tf.ui.sendGearLabel')}</span>
                        <input
                          type="number"
                          data-testid={`cmdr-tf-gear-${fleet.id}`}
                          min={0}
                          max={Math.max(ready, sendGear)}
                          value={sendGear}
                          onChange={(e) =>
                            handleChangeGear(fleet.id, e.target.value)
                          }
                          className="w-16 min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-600 bg-slate-950 text-xs font-mono-nums text-slate-100 text-right"
                        />
                      </label>
                    </div>

                    {busy && (
                      <div
                        data-testid={`cmdr-tf-busy-${fleet.id}`}
                        className="pl-0 md:pl-9 space-y-1.5 text-xs min-w-0"
                      >
                        <p className="text-amber-200 font-medium">
                          {waitDays !== null && waitDays > 0
                            ? t('cmdr.tf.ui.busyDays', { days: waitDays })
                            : t('cmdr.tf.ui.busyUnknown')}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <button
                            type="button"
                            data-testid={`cmdr-tf-when-after-${fleet.id}`}
                            aria-pressed={whenBusy === 'after'}
                            onClick={() =>
                              handleChangeWhenBusy(fleet.id, 'after')
                            }
                            className={`min-h-[44px] md:min-h-[32px] px-3 rounded border text-xs font-semibold cursor-pointer ${
                              whenBusy === 'after'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                                : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                            }`}
                          ><BtnIcon n="move" gap />
                            {t('cmdr.tf.ui.whenAfter')}
                          </button>
                          <button
                            type="button"
                            data-testid={`cmdr-tf-when-now-${fleet.id}`}
                            aria-pressed={whenBusy === 'now'}
                            onClick={() => handleChangeWhenBusy(fleet.id, 'now')}
                            className={`min-h-[44px] md:min-h-[32px] px-3 rounded border text-xs font-semibold cursor-pointer ${
                              whenBusy === 'now'
                                ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                                : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                            }`}
                          ><BtnIcon n="remove" gap />
                            {t('cmdr.tf.ui.whenNow')}
                          </button>
                        </div>
                      </div>
                    )}

                    {refusedReason && (
                      <p
                        data-testid={`cmdr-tf-refused-${fleet.id}`}
                        className="pl-0 md:pl-9 text-xs text-rose-300 flex items-center gap-1.5 break-words"
                      >
                        <AlertTriangle
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{formatTaskForceReason(refusedReason, t)}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Step 1 Footer */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 min-w-0">
            <span
              data-testid="cmdr-tf-total-gear"
              className="text-xs sm:text-sm font-mono-nums font-bold text-emerald-200"
            >
              {t('cmdr.tf.ui.totalGear', { total: totalSelectedGear })}
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button data-tone="quiet"
                type="button"
                onClick={onClose}
                className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('cmdr.tf.ui.closeBtn')}
              </button>
              <button
                type="button"
                data-testid="cmdr-tf-next-btn"
                disabled={!canProceed}
                onClick={() => {
                  setSubmitError(null);
                  setStep(2);
                }}
                className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{t('cmdr.tf.ui.nextBtn')}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div data-testid="cmdr-tf-step2" className="space-y-3 min-w-0">
          {/* Group name + target */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-medium text-slate-300">
                {t('cmdr.tf.ui.groupNameLabel')}
              </span>
              <input
                type="text"
                data-testid="cmdr-tf-name-input"
                maxLength={48}
                value={effectiveGroupName}
                onChange={(e) => {
                  setGroupName(e.target.value);
                  setGroupNameDirty(true);
                  setSubmitError(null);
                }}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-600 bg-slate-900 text-xs text-slate-100"
              />
            </label>

            <div className="space-y-1 min-w-0">
              <span className="block text-xs font-medium text-slate-300">
                {isMissionMode
                  ? t('command.cmdr.taskForce.missionLabel')
                  : t('cmdr.tf.ui.targetLabel')}
              </span>
              <div className="min-h-[44px] md:min-h-[36px] flex flex-wrap items-center gap-1.5 text-xs text-slate-100">
                {!isMissionMode ? (
                  effectiveTarget && <BaseLinkChip sectorId={effectiveTarget} />
                ) : mission === 'border' ? (
                  <>
                    <span className="font-semibold text-sky-200">
                      {t('command.cmdr.taskForce.mission.border')}
                    </span>
                    <span className="text-slate-500">·</span>
                    {selectedBases.length > 0 ? (
                      selectedBases.map((bid) => (
                        <BaseLinkChip key={bid} sectorId={bid} />
                      ))
                    ) : (
                      <span className="text-slate-300">
                        {t('command.cmdr.taskForce.leaveEmptyAuto')}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-sky-200">
                      {t('command.cmdr.taskForce.mission.trade')}
                    </span>
                    <span className="text-slate-500">·</span>
                    {selectedRoutes.length > 0 ? (
                      selectedRoutes.map((r) => (
                        <span
                          key={routeRefKey(r)}
                          className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-200 text-[11px]"
                        >
                          {safeGetSectorDisplayName(lang, r.a)} –{' '}
                          {safeGetSectorDisplayName(lang, r.b)}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-300">
                        {t('command.cmdr.taskForce.leaveEmptyAuto')}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Members summary & arrival */}
          <div className="rounded border border-slate-700/80 bg-slate-900/60 p-2.5 space-y-2 text-xs min-w-0">
            <p
              data-testid="cmdr-tf-group-arrive"
              className="font-mono-nums font-semibold text-sky-200"
            >
              {typeof selectedPreview?.groupArriveHours === 'number' &&
              (selectedPreview?.groupSavedHours ?? 0) > 0
                ? t('sec.travel.groupArriveHoursSaved', {
                    hours: selectedPreview.groupArriveHours,
                    saved: selectedPreview.groupSavedHours ?? 0,
                  })
                : selectedPreview?.groupArriveDays !== null &&
                    selectedPreview?.groupArriveDays !== undefined
                  ? t('cmdr.tf.ui.groupArrive', {
                      days: selectedPreview.groupArriveDays,
                    })
                  : t('cmdr.tf.ui.groupArriveUnknown')}
            </p>
            <ul className="space-y-1.5 min-w-0">
              {selectedMembers.map((m) => {
                const fl = fleetById.get(m.fleetId);
                const mp = selectedPreviewByFleetId.get(m.fleetId);
                const slowest = selectedPreview?.groupArriveDays ?? null;
                const earlyWait =
                  slowest !== null &&
                  mp?.arriveDays !== null &&
                  mp?.arriveDays !== undefined &&
                  slowest > mp.arriveDays
                    ? slowest - mp.arriveDays
                    : 0;
                return (
                  <li
                    key={m.fleetId}
                    className="flex flex-wrap items-center justify-between gap-2 text-slate-200 min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                      <span className="font-bold">{fl?.name ?? m.fleetId}</span>
                      <span className="font-mono-nums text-emerald-300">
                        {m.gear} GEAR
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="text-slate-300">
                        {mp?.leaderName ?? t('cmdr.tf.ui.noFreeLeader')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-nums text-slate-300 shrink-0">
                      <span data-testid={`cmdr-tf-member-eta-${m.fleetId}`}>
                        {typeof mp?.travelHours === 'number' &&
                        (mp?.savedHours ?? 0) > 0
                          ? t('sec.travel.arriveHoursSaved', {
                              hours: mp.travelHours,
                              saved: mp.savedHours ?? 0,
                            })
                          : mp?.arriveDays !== null &&
                              mp?.arriveDays !== undefined
                            ? t('cmdr.tf.ui.arriveInDays', {
                                days: mp.arriveDays,
                              })
                            : t('cmdr.tf.ui.arriveUnknown')}
                      </span>
                      {earlyWait > 0 && (
                        <span className="text-amber-200">
                          · {t('cmdr.tf.ui.earlyWait', { days: earlyWait })}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Leader, role, days */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-medium text-slate-300">
                {t('cmdr.tf.ui.leaderLabel')}
              </span>
              <select
                data-testid="cmdr-tf-leader-select"
                value={effectiveLeaderId}
                onChange={(e) => {
                  setLeaderId(e.target.value);
                  setSubmitError(null);
                }}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-600 bg-slate-900 text-xs text-slate-100"
              >
                {leaderCandidates.length === 0 ? (
                  <option value="">{t('cmdr.tf.ui.leaderNone')}</option>
                ) : (
                  leaderCandidates.map((c) => (
                    <option key={c.admiralId} value={c.admiralId}>
                      {c.name} ({c.fleetName})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-medium text-slate-300">
                {t('cmdr.tf.ui.roleLabel')}
              </span>
              <select
                data-testid="cmdr-tf-role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as FleetRole)}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-600 bg-slate-900 text-xs text-slate-100"
              >
                {FLEET_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`command.fleet.role.${r}` as TranslationKey)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-medium text-slate-300">
                {t('cmdr.tf.ui.daysLabel')}
              </span>
              <input
                type="number"
                data-testid="cmdr-tf-days-input"
                min={1}
                placeholder={t('cmdr.tf.ui.daysPlaceholder')}
                value={daysInput}
                onChange={(e) => setDaysInput(e.target.value)}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-600 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
            </label>
          </div>

          {/* Quick-pick days */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {(
              [
                { id: '30', val: '30', labelKey: 'command.cmdr.taskForce.quickDays.1m' },
                { id: '90', val: '90', labelKey: 'command.cmdr.taskForce.quickDays.3m' },
                { id: '180', val: '180', labelKey: 'command.cmdr.taskForce.quickDays.6m' },
                { id: 'unlimited', val: '', labelKey: 'command.cmdr.taskForce.quickDays.unlimited' },
              ] as const
            ).map((opt) => {
              const active = daysInput.trim() === opt.val;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`cmdr-tf-days-quick-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => setDaysInput(opt.val)}
                  className={`min-h-[44px] md:min-h-[32px] px-2.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'border-sky-400/75 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  {t(opt.labelKey as TranslationKey)}
                </button>
              );
            })}
          </div>

          {/* Engage early toggle (default OFF) */}
          <label className="flex items-center gap-2.5 min-h-[44px] md:min-h-[34px] text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              data-testid="cmdr-tf-engage-early"
              checked={engageEarly}
              onChange={(e) => setEngageEarly(e.target.checked)}
              className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
            />
            <span>{t('cmdr.tf.ui.engageEarly')}</span>
          </label>

          {/* Warning about ending loans */}
          <div
            data-testid="cmdr-tf-loan-warning"
            className="rounded border border-amber-500/60 bg-amber-500/10 p-2.5 text-xs text-amber-100 flex items-start gap-2 min-w-0"
          >
            <AlertTriangle
              className="w-4 h-4 shrink-0 mt-0.5 text-amber-300"
              aria-hidden="true"
            />
            <span className="break-words">{t('cmdr.tf.ui.loanWarning')}</span>
          </div>

          {submitError && (
            <p
              data-testid="cmdr-tf-submit-error"
              className="rounded border border-rose-500/70 bg-rose-500/15 p-2.5 text-xs text-rose-100 flex items-start gap-2 break-words"
            >
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5 text-rose-300"
                aria-hidden="true"
              />
              <span>
                {submitError.fleetId
                  ? t('cmdr.tf.ui.submitFail', {
                      fleet:
                        fleetById.get(submitError.fleetId)?.name ??
                        submitError.fleetId,
                      reason: formatTaskForceReason(submitError.reason, t),
                    })
                  : formatTaskForceReason(submitError.reason, t)}
              </span>
            </p>
          )}

          {/* Step 2 Footer */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              data-testid="cmdr-tf-back-btn"
              onClick={() => {
                setSubmitError(null);
                setStep(1);
              }}
              className="min-h-[44px] md:min-h-[36px] px-3.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('cmdr.tf.ui.backBtn')}</span>
            </button>

            <button data-tone="move"
              type="button"
              data-testid="cmdr-tf-submit-btn"
              onClick={handleSubmit}
              className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('cmdr.tf.ui.dispatchBtn')}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
