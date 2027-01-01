import { BtnIcon } from './BtnIcon';
import { Crosshair, Flame, ShieldAlert, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getMapNodeById } from '../data/maps';
import { sanitizeAutoMissionsConfig } from '../engine/autoMissions';
import {
  computeAllInAttackPlan,
  DEFAULT_MOTHERSHIP_ROW,
  DEFAULT_PIRATE_SEASON_ROW,
  formatRomanMk,
  getActiveFleetEventById,
  sanitizeFleetEventsConfig,
} from '../engine/fleetEvents';
import { getSectorFaction, neighbours } from '../engine/frontline';
import { getActiveSupplyConvoys } from '../engine/supplyConvoys';
import {
  getActiveGearShipments,
  getGearShipmentCurrentSectorId,
} from '../engine/gearMarket';
import { getVisibleWorldOps } from '../engine/worldOps';
import { getSectorName, useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type {
  ActiveFleetEvent,
  BaseMission,
  GearShipment,
  PilotAccount,
  SupplyConvoy,
  WorldOp,
} from '../types/game';

export type EventMissionTarget =
  | { kind: 'fleetEvent'; eventId: string; baseSectorId?: string }
  | { kind: 'convoy'; convoyId: string; baseSectorId?: string; missionId?: string }
  | { kind: 'gearShipment'; shipmentId: string; baseSectorId?: string; missionId?: string }
  | { kind: 'counterAttack'; opId?: string; baseSectorId: string; missionId?: string };

type Listener = (target: EventMissionTarget | null) => void;
let currentTarget: EventMissionTarget | null = null;
const listeners = new Set<Listener>();

export function openEventMissionDialog(target: EventMissionTarget): void {
  currentTarget = target;
  for (const fn of listeners) fn(currentTarget);
}

export function closeEventMissionDialog(): void {
  currentTarget = null;
  for (const fn of listeners) fn(currentTarget);
}

export function getEventMissionDialogTarget(): EventMissionTarget | null {
  return currentTarget;
}

export function useEventMissionDialogTarget(): EventMissionTarget | null {
  const [target, setTarget] = useState<EventMissionTarget | null>(() => currentTarget);
  useEffect(() => {
    const fn: Listener = (next) => setTarget(next);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return target;
}

function findLaunchAlliedBaseForSector(
  pilot: PilotAccount,
  sectorId: string
): string | null {
  if (
    getSectorFaction(pilot, sectorId) === 'allied' &&
    pilot.baseStates?.[sectorId]?.status === 'operational'
  ) {
    return sectorId;
  }
  for (const nid of neighbours(sectorId)) {
    if (
      getSectorFaction(pilot, nid) === 'allied' &&
      pilot.baseStates?.[nid]?.status === 'operational'
    ) {
      return nid;
    }
  }
  for (const [sid, bs] of Object.entries(pilot.baseStates ?? {})) {
    if (bs?.faction === 'allied' && bs.status === 'operational') {
      return sid;
    }
  }
  return null;
}

function findBoardMission(
  pilot: PilotAccount,
  predicate: (m: BaseMission, baseId: string) => boolean
): { baseId: string; mission: BaseMission } | null {
  for (const [baseId, bs] of Object.entries(pilot.baseStates ?? {})) {
    const missions = bs?.life?.missions ?? [];
    for (const m of missions) {
      if (predicate(m, baseId)) {
        return { baseId, mission: m };
      }
    }
  }
  return null;
}

export interface EventMissionCardProps {
  target: EventMissionTarget;
  /** Optional explicit mission when rendered directly on a base mission board */
  boardBaseId?: string;
  boardMission?: BaseMission;
  onAfterAction?: () => void;
  compact?: boolean;
}

export function EventMissionCard({
  target,
  boardBaseId,
  boardMission,
  onAfterAction,
  compact = false,
}: EventMissionCardProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const startBattle = useGameStore((s) => s.startBattle);
  const startAutoRun = useGameStore((s) => s.startAutoRun);
  const allInAttack = useGameStore((s) => s.allInAttack);
  const runCounterAttackAuto = useGameStore((s) => s.runCounterAttackAuto);
  const runConvoyAmbushAuto = useGameStore((s) => s.runConvoyAmbushAuto);
  const runConvoyInterceptAuto = useGameStore((s) => s.runConvoyInterceptAuto);
  const runGearShipmentAmbushAuto = useGameStore((s) => s.runGearShipmentAmbushAuto);
  const allInGearShipmentRescue = useGameStore((s) => s.allInGearShipmentRescue);
  const selectSector = useGameStore((s) => s.selectSector);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);
  const setScreen = useGameStore((s) => s.setScreen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const isBattleActive =
    screen === 'BATTLE' && Boolean(battle && !battle.summary);
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);
  const feCfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);

  const formatSectorName = (sectorId: string) => {
    try {
      return getSectorName(lang, sectorId);
    } catch {
      return getMapNodeById(sectorId)?.name ?? sectorId;
    }
  };

  const handleGoToBase = (sectorId: string) => {
    if (isBattleActive) return;
    openBaseScreen(null);
    selectSector(sectorId);
    requestMapFocus(sectorId);
    setScreen('HANGAR');
    setActiveTab('map');
    onAfterAction?.();
  };

  // Resolve target entities
  let fleetEvent: ActiveFleetEvent | null = null;
  let convoy: SupplyConvoy | null = null;
  let gearShipment: GearShipment | null = null;
  let counterOp: WorldOp | null = null;

  if (target.kind === 'fleetEvent') {
    fleetEvent = getActiveFleetEventById(pilot, target.eventId);
  } else if (target.kind === 'convoy') {
    convoy =
      getActiveSupplyConvoys(pilot).find((c) => c.id === target.convoyId) ??
      null;
  } else if (target.kind === 'gearShipment') {
    gearShipment =
      getActiveGearShipments(pilot).find((s) => s.id === target.shipmentId) ??
      (pilot.gearShipments ?? []).find((s) => s.id === target.shipmentId) ??
      null;
  } else if (target.kind === 'counterAttack') {
    counterOp =
      getVisibleWorldOps(pilot).find(
        (op) =>
          (target.opId && op.id === target.opId) ||
          (op.kind === 'phan_cong' &&
            (op.missionId === target.missionId ||
              op.targetId === target.baseSectorId))
      ) ?? null;
  }

  // Locate linked board mission
  const linkedBoard =
    boardMission && boardBaseId
      ? { baseId: boardBaseId, mission: boardMission }
      : target.kind === 'fleetEvent' && fleetEvent
      ? findBoardMission(
          pilot,
          (m) =>
            m.id === fleetEvent!.finalMissionId ||
            m.fleetEventId === fleetEvent!.id
        )
      : target.kind === 'convoy' && convoy
      ? findBoardMission(
          pilot,
          (m) =>
            (target.missionId && m.id === target.missionId) ||
            m.convoyId === convoy!.id
        )
      : target.kind === 'gearShipment' && gearShipment
      ? findBoardMission(
          pilot,
          (m) =>
            (target.missionId && m.id === target.missionId) ||
            m.gearShipmentId === gearShipment!.id
        )
      : target.kind === 'counterAttack'
      ? findBoardMission(
          pilot,
          (m) =>
            (target.missionId && m.id === target.missionId) ||
            (counterOp?.missionId && m.id === counterOp.missionId) ||
            (m.kind === 'phan_cong' && m.targetId === target.baseSectorId)
        )
      : null;

  // Derive display metadata
  let title = t('eventMission.dialog.title');
  let targetSectorId =
    boardBaseId ??
    (target.kind === 'counterAttack' ? target.baseSectorId : target.baseSectorId) ??
    '';
  let summaryLine = '';
  let allInLabel = t('eventMission.btn.allInDefault');
  let showAllIn = false;

  if (target.kind === 'fleetEvent' && fleetEvent) {
    const row =
      feCfg.rows.find((r) => r.id === fleetEvent!.rowId) ??
      (fleetEvent.leaderKind === 'mothership'
        ? DEFAULT_MOTHERSHIP_ROW
        : DEFAULT_PIRATE_SEASON_ROW);
    const isMs = fleetEvent.leaderKind === 'mothership';
    title = isMs
      ? `${fleetEvent.name} · MK ${formatRomanMk(fleetEvent.mk ?? 1)} · ${fleetEvent.leaderName}`
      : `${fleetEvent.name} · ${fleetEvent.leaderName}`;
    targetSectorId = fleetEvent.centreSectorId;
    const daysLeft = Math.max(0, Math.ceil(fleetEvent.endDay - worldDay));
    summaryLine =
      isMs || fleetEvent.pool <= row.finalAt
        ? t('eventMission.card.poolHpDeadline', {
            pool: fleetEvent.pool,
            hpPct: Math.round(fleetEvent.leaderHpPct),
            days: daysLeft,
          })
        : t('eventMission.card.poolDeadline', {
            pool: fleetEvent.pool,
            days: daysLeft,
          });
    showAllIn = true;
    allInLabel = row.allInLabel || t('eventMission.btn.allInDefault');
  } else if (target.kind === 'convoy' && convoy) {
    const isHostile = convoy.faction === 'hostile';
    title = t(
      isHostile
        ? 'baseScreen.missions.kind.chan_doan_dich'
        : 'baseScreen.missions.kind.ho_tong'
    );
    targetSectorId =
      convoy.path[convoy.currentStepIndex] ?? convoy.toSectorId;
    const daysLeft = Math.max(0, Math.ceil(convoy.arrivalDay - worldDay));
    summaryLine = t('eventMission.card.convoySummary', {
      cargo: convoy.cargo,
      days: daysLeft,
    });
  } else if (target.kind === 'gearShipment' && gearShipment) {
    title = t('baseScreen.missions.kind.ho_tong_gear');
    targetSectorId =
      gearShipment.ambushBaseId ?? getGearShipmentCurrentSectorId(gearShipment);
    summaryLine = t('eventMission.card.gearShipmentSummary', {
      count: gearShipment.cargo,
      from: formatSectorName(gearShipment.fromSectorId),
      to: formatSectorName(gearShipment.toSectorId),
      escort: gearShipment.escortRemaining,
      enemy: gearShipment.ambushStrength ?? 0,
    });
    showAllIn = true;
    allInLabel = t('eventMission.btn.allInDefault');
  } else if (target.kind === 'counterAttack') {
    title = t('baseScreen.missions.kind.phan_cong');
    targetSectorId =
      counterOp?.targetId ?? linkedBoard?.mission.targetId ?? target.baseSectorId;
    const daysLeft = Math.max(
      0,
      Math.ceil(
        (linkedBoard?.mission.expiresDay ?? counterOp?.endDay ?? worldDay + 3) -
          worldDay
      )
    );
    const force =
      counterOp?.forceCount ?? linkedBoard?.mission.forceCount ?? 0;
    summaryLine = t('eventMission.card.counterSummary', {
      force,
      days: daysLeft,
    });
  } else if (linkedBoard) {
    title = t(
      `baseScreen.missions.kind.${linkedBoard.mission.kind}` as TranslationKey
    );
    targetSectorId = linkedBoard.mission.targetId ?? linkedBoard.baseId;
    const daysLeft = Math.max(
      0,
      Math.ceil(linkedBoard.mission.expiresDay - worldDay)
    );
    summaryLine = t('eventMission.card.poolDeadline', {
      pool: linkedBoard.mission.forceCount ?? 0,
      days: daysLeft,
    });
  }

  const launchBaseId =
    linkedBoard?.baseId ??
    (targetSectorId ? findLaunchAlliedBaseForSector(pilot, targetSectorId) : null);

  // Compute button states + plain-text disabled reasons (never colour alone)
  let deployDisabledReason: string | null = null;
  let autoDisabledReason: string | null = null;
  let allInDisabledReason: string | null = null;

  const isAlliedMs =
    target.kind === 'fleetEvent' &&
    fleetEvent?.leaderKind === 'mothership' &&
    fleetEvent.faction === 'allied';

  if (isBattleActive) {
    deployDisabledReason = t('eventMission.reason.battleActive');
    autoDisabledReason = t('eventMission.reason.battleActive');
    allInDisabledReason = t('eventMission.reason.battleActive');
  } else if (isAlliedMs) {
    deployDisabledReason = t('eventMission.reason.alliedMothership');
    autoDisabledReason = t('eventMission.reason.alliedMothership');
    allInDisabledReason = t('eventMission.reason.alliedMothership');
  } else {
    if (!launchBaseId) {
      deployDisabledReason = t('eventMission.reason.noBase');
      autoDisabledReason = t('eventMission.reason.noBase');
    } else if (target.kind === 'fleetEvent' && fleetEvent) {
      const row =
        feCfg.rows.find((r) => r.id === fleetEvent!.rowId) ??
        (fleetEvent.leaderKind === 'mothership'
          ? DEFAULT_MOTHERSHIP_ROW
          : DEFAULT_PIRATE_SEASON_ROW);
      if (!linkedBoard && fleetEvent.leaderKind !== 'mothership' && fleetEvent.pool > row.finalAt) {
        deployDisabledReason = t('eventMission.reason.poolNotReady', {
          finalAt: row.finalAt,
        });
      } else if (!linkedBoard) {
        deployDisabledReason = t('eventMission.reason.noMission');
      }
      if (!autoCfg.switchOn) {
        autoDisabledReason = t('eventMission.reason.autoOff');
      } else if (!linkedBoard) {
        autoDisabledReason =
          fleetEvent.leaderKind !== 'mothership' && fleetEvent.pool > row.finalAt
            ? t('eventMission.reason.poolNotReady', { finalAt: row.finalAt })
            : t('eventMission.reason.noMission');
      }
    } else if (!linkedBoard) {
      deployDisabledReason = t('eventMission.reason.noMission');
      if (
        (target.kind !== 'convoy' || convoy?.status !== 'ambushed') &&
        (target.kind !== 'gearShipment' || gearShipment?.status !== 'ambushed')
      ) {
        autoDisabledReason = t('eventMission.reason.noMission');
      }
    }

    if (!autoDisabledReason && !autoCfg.switchOn && target.kind === 'fleetEvent') {
      autoDisabledReason = t('eventMission.reason.autoOff');
    }

    if (showAllIn && fleetEvent) {
      const row =
        feCfg.rows.find((r) => r.id === fleetEvent.rowId) ??
        (fleetEvent.leaderKind === 'mothership'
          ? DEFAULT_MOTHERSHIP_ROW
          : DEFAULT_PIRATE_SEASON_ROW);
      if (!row.allowAllIn) {
        allInDisabledReason = t('eventMission.reason.allInDisabled');
      } else if (!launchBaseId) {
        allInDisabledReason = t('eventMission.reason.noBase');
      } else {
        const plan = computeAllInAttackPlan(
          pilot,
          fleetEvent.id,
          launchBaseId,
          adminConfig
        );
        if (!plan.ok) {
          allInDisabledReason =
            plan.reason === 'no_ready_gear'
              ? t('eventMission.reason.noReadyGear')
              : t('eventMission.reason.noBase');
        }
      }
    } else if (showAllIn && target.kind === 'gearShipment') {
      if (!launchBaseId) {
        allInDisabledReason = t('eventMission.reason.noBase');
      } else if (!gearShipment || gearShipment.status !== 'ambushed') {
        allInDisabledReason = t('eventMission.reason.noMission');
      }
    }
  }

  const handleDeploy = () => {
    if (deployDisabledReason || !launchBaseId || !linkedBoard) return;
    startBattle(launchBaseId, {
      kind: 'mission',
      sourceId: linkedBoard.mission.id,
    });
    openBaseScreen(null);
    onAfterAction?.();
  };

  const handleAuto = () => {
    if (autoDisabledReason || !launchBaseId) return;
    if (target.kind === 'counterAttack' && linkedBoard) {
      const res = runCounterAttackAuto(
        counterOp?.id ?? linkedBoard.mission.opId ?? linkedBoard.mission.id
      );
      setFeedback({
        ok: res.won,
        text: t(
          res.won
            ? 'eventMission.feedback.autoWin'
            : 'eventMission.feedback.autoLoss'
        ),
      });
      return;
    }
    if (target.kind === 'convoy' && convoy) {
      if (convoy.faction === 'hostile' && linkedBoard) {
        const res = runConvoyInterceptAuto(
          convoy.id,
          linkedBoard.baseId,
          linkedBoard.mission.id
        );
        setFeedback({
          ok: res.won,
          text: t(
            res.won
              ? 'eventMission.feedback.autoWin'
              : 'eventMission.feedback.autoLoss'
          ),
        });
        return;
      }
      const res = runConvoyAmbushAuto(convoy.id);
      setFeedback({
        ok: res.won,
        text: t(
          res.won
            ? 'eventMission.feedback.autoWin'
            : 'eventMission.feedback.autoLoss'
        ),
      });
      return;
    }
    if (target.kind === 'gearShipment' && gearShipment) {
      const res = runGearShipmentAmbushAuto(gearShipment.id);
      setFeedback({
        ok: res.won,
        text: t(
          res.won
            ? 'eventMission.feedback.autoWin'
            : 'eventMission.feedback.autoLoss'
        ),
      });
      return;
    }
    if (linkedBoard) {
      const res = startAutoRun({
        kind: 'mission',
        sectorId: linkedBoard.baseId,
        sourceId: linkedBoard.mission.id,
      });
      setFeedback({
        ok: res.ok,
        text: res.ok
          ? t('eventMission.feedback.dispatched')
          : t('eventMission.reason.noReadyGear'),
      });
    }
  };

  const handleAllIn = () => {
    if (allInDisabledReason || !launchBaseId) return;
    if (target.kind === 'gearShipment' && gearShipment) {
      const res = allInGearShipmentRescue(gearShipment.id, launchBaseId);
      if (res.ok) {
        openBaseScreen(null);
        onAfterAction?.();
      } else {
        setFeedback({
          ok: false,
          text: t('eventMission.reason.noReadyGear'),
        });
      }
      return;
    }
    if (!fleetEvent) return;
    const res = allInAttack(fleetEvent.id, launchBaseId);
    if (res.ok) {
      openBaseScreen(null);
      onAfterAction?.();
    } else {
      setFeedback({
        ok: false,
        text: t('eventMission.reason.noReadyGear'),
      });
    }
  };

  const Icon =
    target.kind === 'convoy' || target.kind === 'gearShipment'
      ? Truck
      : target.kind === 'counterAttack'
      ? Crosshair
      : fleetEvent?.leaderKind === 'mothership'
      ? Flame
      : ShieldAlert;

  const uniqueReasons = Array.from(
    new Set(
      [
        deployDisabledReason
          ? `${t('eventMission.btn.deploy')}: ${deployDisabledReason}`
          : null,
        autoDisabledReason && autoDisabledReason !== deployDisabledReason
          ? `${t('eventMission.btn.auto')}: ${autoDisabledReason}`
          : null,
        showAllIn &&
        allInDisabledReason &&
        allInDisabledReason !== deployDisabledReason
          ? `${allInLabel}: ${allInDisabledReason}`
          : null,
      ].filter((x): x is string => Boolean(x))
    )
  );

  return (
    <div
      data-testid="event-mission-card"
      data-event-mission-kind={target.kind}
      className={`rounded-lg border border-amber-500/50 bg-[#0D1320] ${
        compact ? 'p-3' : 'p-3.5 sm:p-4'
      } flex flex-col gap-2.5 min-w-0 w-full`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <Icon className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3
            data-testid="event-mission-title"
            className="text-sm font-bold text-slate-100 break-words"
          >
            {title}
          </h3>
          {summaryLine && (
            <p
              data-testid="event-mission-summary"
              className="mt-0.5 text-xs font-mono-nums text-amber-200 break-words"
            >
              {summaryLine}
            </p>
          )}
        </div>
      </div>

      {targetSectorId && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300 min-w-0">
          <span className="text-slate-400">{t('eventMission.card.baseLabel')}:</span>
          <button
            type="button"
            data-testid="event-mission-base-link"
            disabled={isBattleActive}
            onClick={() => handleGoToBase(targetSectorId)}
            className="min-h-[44px] sm:min-h-[32px] px-2.5 rounded border border-sky-500/50 bg-sky-950/40 hover:bg-sky-900/50 disabled:opacity-60 disabled:cursor-not-allowed text-sky-200 font-semibold underline decoration-sky-400/60 cursor-pointer break-words text-left"
          >
            {formatSectorName(targetSectorId)}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5 min-w-0">
        <button data-tone="attack"
          type="button"
          data-testid="event-mission-btn-deploy"
          disabled={Boolean(deployDisabledReason)}
          onClick={handleDeploy}
          className="min-h-[44px] px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-slate-700 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer"
        ><BtnIcon n="attack" gap />
          {t('eventMission.btn.deploy')}
        </button>

        <button data-tone="auto"
          type="button"
          data-testid="event-mission-btn-auto"
          disabled={Boolean(autoDisabledReason)}
          onClick={handleAuto}
          className="min-h-[44px] px-3.5 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-100 font-bold text-xs cursor-pointer"
        ><BtnIcon n="auto" gap />
          {t('eventMission.btn.auto')}
        </button>

        {showAllIn && (
          <button
            type="button"
            data-testid="event-mission-btn-allin"
            disabled={Boolean(allInDisabledReason)}
            onClick={handleAllIn}
            className="min-h-[44px] px-3.5 rounded-lg border border-rose-500/70 bg-rose-950/60 hover:bg-rose-900/60 disabled:opacity-50 disabled:cursor-not-allowed text-rose-100 font-bold text-xs cursor-pointer"
          >
            {allInLabel}
          </button>
        )}
      </div>

      {uniqueReasons.length > 0 && (
        <div
          data-testid="event-mission-disabled-reasons"
          className="space-y-1 text-xs text-amber-200/90 break-words"
        >
          {uniqueReasons.map((reason, idx) => (
            <p key={idx}>{reason}</p>
          ))}
        </div>
      )}

      {feedback && (
        <p
          data-testid="event-mission-feedback"
          className={`text-xs font-semibold break-words ${
            feedback.ok ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}

export function EventMissionDialog() {
  const { t } = useI18n();
  const target = useEventMissionDialogTarget();

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('eventMission.dialog.title')}
      data-testid="event-mission-dialog"
      className="fixed inset-0 z-[95] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto"
      onClick={() => closeEventMissionDialog()}
    >
      <div
        className="w-full max-w-md rounded-xl border border-amber-500/60 bg-slate-950 shadow-2xl p-3.5 sm:p-4 flex flex-col gap-3 min-w-0 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-200 truncate">
            {t('eventMission.dialog.title')}
          </h2>
          <button
            type="button"
            data-testid="event-mission-dialog-close"
            onClick={() => closeEventMissionDialog()}
            aria-label={t('eventMission.dialog.close')}
            className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <EventMissionCard
          target={target}
          onAfterAction={() => closeEventMissionDialog()}
        />
      </div>
    </div>
  );
}
