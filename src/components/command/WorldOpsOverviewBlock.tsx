import { BtnIcon } from '../BtnIcon';
import { ChevronDown, ChevronRight, ShieldAlert, Swords } from 'lucide-react';
import { useState } from 'react';
import {
  computeDailyStorytellerPointGain,
  getPilotStorytellerState,
  getStorytellerFactionMultPct,
  getVisibleWorldOps,
  sanitizeStorytellerConfig,
} from '../../engine/worldOps';
import { formatRomanMk } from '../../engine/fleetEvents';
import { getActiveSupplyConvoys } from '../../engine/supplyConvoys';
import { orderMove } from '../../engine/fleets';
import { getSectorFaction, neighbours } from '../../engine/frontline';
import { computeRoute } from '../../engine/travel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem, WorldOp } from '../../types/game';
import {
  getValidAlliedOpTargets,
  getWorldOpEffectLine,
  getWorldOpKindLabel,
  getWorldOpSubLabel,
  getWorldOpTimeText,
} from '../../utils/worldOpDisplay';
import { openEventMissionDialog } from '../EventMissionDialog';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { useCommandReadOnly } from './CommandReadOnlyContext';
import { commitFleetPilotUpdate } from './fleetUiHelpers';

export interface CouncilOpProposalCardProps {
  item: NationInboxItem;
  worldDay: number;
  readOnly?: boolean;
  onDecide: (id: string, choice: 'approve' | 'reject') => void;
}

export function CouncilOpProposalCard({
  item,
  worldDay,
  readOnly = false,
  onDecide,
}: CouncilOpProposalCardProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const storytellerCfg = sanitizeStorytellerConfig(adminConfig?.storyteller);
  const payload =
    item.payload && typeof item.payload === 'object'
      ? (item.payload as Record<string, unknown>)
      : {};
  const opKind = typeof payload.opKind === 'string' ? payload.opKind : 'pha_hoai';
  const subKind = typeof payload.subKind === 'string' ? payload.subKind : undefined;
  const targetId =
    typeof payload.targetId === 'string' ? payload.targetId : item.sectorId;
  const votesFor =
    typeof payload.votesFor === 'number' && Number.isFinite(payload.votesFor)
      ? Math.max(0, Math.floor(payload.votesFor))
      : 0;
  const votesAgainst =
    typeof payload.votesAgainst === 'number' && Number.isFinite(payload.votesAgainst)
      ? Math.max(0, Math.floor(payload.votesAgainst))
      : 0;
  const daysLeft = Math.max(0, Math.ceil(item.deadlineDay - Math.max(0, worldDay)));
  const opName = `${getWorldOpKindLabel(opKind, t, storytellerCfg, lang)}${
    subKind ? ` · ${getWorldOpSubLabel(subKind, t)}` : ''
  }`;
  const effectLine = getWorldOpEffectLine(opKind, subKind, t);

  return (
    <div
      data-testid={`council-op-card-${item.id}`}
      className="rounded-lg border border-sky-700/60 bg-sky-950/25 p-3 flex flex-col gap-2 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="text-sm font-semibold text-sky-100 break-words min-w-0">
          {t('worldOp.council.title', { name: opName })}
        </div>
        <span className="text-xs font-mono-nums text-amber-200 shrink-0">
          {t('worldOp.council.daysLeft', { days: daysLeft })}
        </span>
      </div>
      <div className="text-xs text-slate-300 break-words flex flex-wrap items-center gap-1.5">
        <span>{effectLine}</span>
        {targetId && <BaseLinkChip sectorId={targetId} />}
      </div>
      <div className="text-xs font-mono-nums text-slate-300">
        {t('worldOp.council.votes', { for: votesFor, against: votesAgainst })}
      </div>
      {item.status === 'open' && !readOnly && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button data-tone="stop"
            type="button"
            data-testid={`council-op-veto-${item.id}`}
            onClick={() => onDecide(item.id, 'reject')}
            className="min-h-[44px] md:min-h-[36px] px-3.5 rounded-lg border border-rose-500/60 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="no" gap />
            {t('worldOp.council.veto')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid={`council-op-approve-${item.id}`}
            onClick={() => onDecide(item.id, 'approve')}
            className="min-h-[44px] md:min-h-[36px] px-3.5 rounded-lg border border-emerald-500/60 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('worldOp.council.approve')}
          </button>
        </div>
      )}
    </div>
  );
}

function renderOpLinks(op: WorldOp) {
  const uniqueIds = Array.from(
    new Set([op.targetId, ...(op.areaIds ?? [])].filter(Boolean))
  ).slice(0, 3);
  return uniqueIds.map((sid) => <BaseLinkChip key={sid} sectorId={sid} />);
}

export function WorldOpsOverviewBlock() {
  const { lang, t } = useI18n();
  const { readOnly } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const launchWorldOp = useGameStore((s) => s.launchWorldOp);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);

  const [enemyHistoryOpen, setEnemyHistoryOpen] = useState(false);
  const [alliedOpen, setAlliedOpen] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<Record<string, string>>(
    {}
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fleetPickerTarget, setFleetPickerTarget] = useState<{
    key: string;
    destSectorId: string;
  } | null>(null);

  const storytellerCfg = sanitizeStorytellerConfig(adminConfig?.storyteller);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const st = getPilotStorytellerState(pilot);

  const activeFleetEvents = (pilot.fleetEvents?.active ?? []).filter(
    (e) => e.status === 'active'
  );
  const activeConvoys = getActiveSupplyConvoys(pilot);
  const vssFleets = pilot.fleets?.ally ?? [];

  const resolveAlliedDestForSector = (sectorId: string): string => {
    if (getSectorFaction(pilot, sectorId) === 'allied') return sectorId;
    const adjAllied = neighbours(sectorId).find(
      (nid) => getSectorFaction(pilot, nid) === 'allied'
    );
    return adjAllied ?? sectorId;
  };

  const handleSendVssFleet = (fleetId: string, destSectorId: string) => {
    const fleet = vssFleets.find((f) => f.id === fleetId);
    if (!fleet) return;
    const res = orderMove(
      pilot,
      fleetId,
      destSectorId,
      'assault',
      worldDay,
      adminConfig?.fleets,
      { adminConfig }
    );
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      const route = computeRoute(
        pilot,
        'ally',
        fleet.locationId,
        destSectorId,
        fleet,
        adminConfig
      );
      setFeedback(
        t('worldOp.overview.fleetSent', {
          fleet: fleet.name,
          sector: safeGetSectorDisplayName(lang, destSectorId),
          days: route?.totalDays ?? 0,
        })
      );
      setFleetPickerTarget(null);
    } else {
      setFeedback(res.reason ?? 'error');
    }
  };

  const visibleOps = getVisibleWorldOps(pilot);
  const activeEnemyOps = visibleOps.filter(
    (op) =>
      op.faction === 'hostile' &&
      (op.status === 'countdown' || op.status === 'active')
  );
  const enemyHistory = (st.byFaction?.hostile?.history ?? []).slice(-10).reverse();

  const alliedState = st.byFaction?.allied ?? {
    points: 0,
    quietUntilDay: 0,
    ops: [],
    history: [],
  };
  const alliedPoints = Math.floor(alliedState.points ?? 0);
  const alliedGain = computeDailyStorytellerPointGain(
    pilot,
    'allied',
    worldDay,
    storytellerCfg,
    adminConfig?.nation,
    adminConfig?.worldTime
  );
  const posturePct = Math.round(
    getStorytellerFactionMultPct(
      pilot,
      'allied',
      storytellerCfg,
      adminConfig?.nation
    )
  );
  const quietDaysLeft = Math.max(
    0,
    Math.ceil((alliedState.quietUntilDay ?? 0) - worldDay)
  );
  const activeAlliedOps = (alliedState.ops ?? []).filter(
    (op) => op.status === 'countdown' || op.status === 'active'
  );
  const openCouncilOps = (pilot.nationInbox?.items ?? []).filter(
    (it) => it.kind === 'council_op' && it.status === 'open'
  );
  const maxActiveReached =
    storytellerCfg.maxActiveOps > 0 &&
    activeAlliedOps.length >= storytellerCfg.maxActiveOps;

  const enabledOpRows = storytellerCfg.ops.filter((o) => o.enabled);

  const handleCouncilDecide = (id: string, choice: 'approve' | 'reject') => {
    const res = resolveInboxItem(id, choice);
    if (!res.ok) {
      setFeedback(res.reason ?? 'error');
    }
  };

  const totalEventsAndConvoys = activeFleetEvents.length + activeConvoys.length;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {/* Combined Operations & Events block (EVENT2-D: renamed "Chiến dịch & sự kiện", keeps existing lines) */}
      <section
        data-testid="overview-enemy-ops-block"
        className="rounded-lg border border-rose-900/60 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-rose-200 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span
              data-testid="overview-combined-title"
              className="break-words font-bold text-slate-100"
            >
              {t('worldOp.overview.combinedTitle')}
            </span>
          </div>
          <span
            data-testid="overview-enemy-ops-title"
            className="text-xs font-mono-nums text-rose-200/90 break-words"
          >
            {t('worldOp.enemy.title', { count: activeEnemyOps.length })}
          </span>
        </div>

        {activeEnemyOps.length === 0 ? (
          <p className="text-xs text-slate-400">{t('worldOp.enemy.empty')}</p>
        ) : (
          <ul
            data-testid="overview-enemy-ops-list"
            className="flex flex-col gap-2 min-w-0"
          >
            {activeEnemyOps.map((op) => {
              const kindText = getWorldOpKindLabel(
                op.kind,
                t,
                storytellerCfg,
                lang
              );
              const subText = op.subKind
                ? getWorldOpSubLabel(op.subKind, t)
                : '';
              const timeText = getWorldOpTimeText(op, worldDay, t);
              return (
                <li
                  key={op.id}
                  data-testid={`overview-enemy-op-${op.id}`}
                  className="text-xs sm:text-sm text-slate-200 flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-slate-800/70 pb-2 last:border-b-0 last:pb-0 min-w-0"
                >
                  <span className="font-semibold text-rose-200">
                    {subText ? `${kindText} (${subText})` : kindText}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    {renderOpLinks(op)}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-nums text-amber-200">
                    {timeText}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {/* EVENT2-D: Active Fleet Events & Supply Convoys lines */}
        {totalEventsAndConvoys > 0 && (
          <div
            data-testid="overview-events-convoys-section"
            className="pt-2 border-t border-slate-800/80 flex flex-col gap-2 min-w-0"
          >
            <div className="text-xs font-semibold text-amber-200">
              {t('worldOp.overview.eventsHeading', {
                count: totalEventsAndConvoys,
              })}
            </div>
            <ul className="flex flex-col gap-2 min-w-0">
              {activeFleetEvents.map((ev) => {
                const isMs = ev.leaderKind === 'mothership';
                const daysLeft = Math.max(0, Math.ceil(ev.endDay - worldDay));
                const pickerKey = `ev:${ev.id}`;
                const destSectorId = resolveAlliedDestForSector(ev.centreSectorId);
                return (
                  <li
                    key={ev.id}
                    data-testid={`overview-fleet-event-${ev.id}`}
                    className="rounded-md border border-amber-500/40 bg-slate-950/60 p-2.5 flex flex-col gap-2 min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <div className="text-xs text-slate-100 flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
                        <span className="font-bold text-amber-200 break-words">
                          {isMs
                            ? `${ev.name} MK ${formatRomanMk(ev.mk ?? 1)} · ${ev.leaderName}`
                            : `${ev.name} · ${ev.leaderName}`}
                        </span>
                        <BaseLinkChip sectorId={ev.centreSectorId} />
                        <span className="font-mono-nums text-slate-300">
                          R{ev.pool} · {Math.round(ev.leaderHpPct)}% · {daysLeft}d
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button data-tone="attack"
                          type="button"
                          data-testid={`overview-event-join-${ev.id}`}
                          onClick={() =>
                            openEventMissionDialog({
                              kind: 'fleetEvent',
                              eventId: ev.id,
                              baseSectorId: ev.centreSectorId,
                            })
                          }
                          className="min-h-[44px] sm:min-h-[34px] px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                        ><BtnIcon n="attack" gap />
                          {t('worldOp.overview.joinBtn')}
                        </button>
                        {!readOnly && (
                          <button data-tone="move"
                            type="button"
                            data-testid={`overview-event-dispatch-${ev.id}`}
                            onClick={() =>
                              setFleetPickerTarget((prev) =>
                                prev?.key === pickerKey
                                  ? null
                                  : { key: pickerKey, destSectorId }
                              )
                            }
                            className="min-h-[44px] sm:min-h-[34px] px-3 rounded-md border border-sky-500/60 bg-sky-950/50 hover:bg-sky-900/50 text-sky-100 font-semibold text-xs cursor-pointer"
                          ><BtnIcon n="move" gap />
                            {t('worldOp.overview.dispatchFleetBtn')}
                          </button>
                        )}
                      </div>
                    </div>

                    {fleetPickerTarget?.key === pickerKey && (
                      <div
                        data-testid={`overview-fleet-picker-${ev.id}`}
                        className="rounded border border-sky-700/50 bg-slate-900/90 p-2.5 flex flex-col gap-1.5 min-w-0"
                      >
                        <div className="text-xs font-semibold text-sky-200 break-words">
                          {t('worldOp.overview.fleetPickerTitle', {
                            sector: safeGetSectorDisplayName(lang, destSectorId),
                          })}
                        </div>
                        {vssFleets.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            {t('worldOp.overview.fleetPickerEmpty')}
                          </p>
                        ) : (
                          vssFleets.map((fleet) => {
                            const route = computeRoute(
                              pilot,
                              'ally',
                              fleet.locationId,
                              destSectorId,
                              fleet,
                              adminConfig
                            );
                            const atDest = fleet.locationId === destSectorId;
                            const isFree =
                              (fleet.status === 'at_base' ||
                                fleet.status === 'capital') &&
                              fleet.flagshipChangeUntil === undefined;
                            const canSend = isFree && !atDest && route !== null;
                            const statusLabel = atDest
                              ? t('worldOp.overview.fleetHere')
                              : !isFree
                              ? t('worldOp.overview.fleetBusy', {
                                  status: fleet.status,
                                })
                              : route === null
                              ? t('worldOp.overview.fleetNoRoute')
                              : t('worldOp.overview.fleetEta', {
                                  days: route.totalDays,
                                });
                            return (
                              <div
                                key={fleet.id}
                                data-testid={`overview-fleet-option-${fleet.id}`}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-800/70 pb-1.5 last:border-b-0 last:pb-0 min-w-0"
                              >
                                <div className="min-w-0 flex-1 break-words">
                                  <span className="font-semibold text-slate-100">
                                    {fleet.name}
                                  </span>{' '}
                                  <span className="font-mono-nums text-sky-200">
                                    · {statusLabel}
                                  </span>
                                </div>
                                <button data-tone="move"
                                  type="button"
                                  data-testid={`overview-fleet-send-${fleet.id}`}
                                  disabled={!canSend}
                                  onClick={() =>
                                    handleSendVssFleet(fleet.id, destSectorId)
                                  }
                                  className="min-h-[44px] sm:min-h-[32px] px-3 rounded border border-emerald-500/60 bg-emerald-950/50 hover:bg-emerald-900/50 disabled:opacity-45 disabled:cursor-not-allowed text-emerald-100 font-semibold text-xs cursor-pointer shrink-0"
                                ><BtnIcon n="move" gap />
                                  {t('worldOp.overview.fleetSendBtn')}
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </li>
                );
              })}

              {activeConvoys.map((convoy) => {
                const curSectorId =
                  convoy.path[convoy.currentStepIndex] ?? convoy.toSectorId;
                const daysLeft = Math.max(
                  0,
                  Math.ceil(convoy.arrivalDay - worldDay)
                );
                const pickerKey = `convoy:${convoy.id}`;
                const destSectorId = resolveAlliedDestForSector(curSectorId);
                return (
                  <li
                    key={convoy.id}
                    data-testid={`overview-convoy-${convoy.id}`}
                    className="rounded-md border border-sky-500/40 bg-slate-950/60 p-2.5 flex flex-col gap-2 min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <div className="text-xs text-slate-100 flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
                        <span className="font-semibold text-sky-200 break-words">
                          {t('worldOp.overview.convoyLine', {
                            faction: t(
                              convoy.faction === 'allied'
                                ? 'worldOp.overview.factionAllied'
                                : 'worldOp.overview.factionHostile'
                            ),
                            cargo: convoy.cargo,
                            days: daysLeft,
                          })}
                        </span>
                        <BaseLinkChip sectorId={curSectorId} />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button data-tone="attack"
                          type="button"
                          data-testid={`overview-convoy-join-${convoy.id}`}
                          onClick={() =>
                            openEventMissionDialog({
                              kind: 'convoy',
                              convoyId: convoy.id,
                              baseSectorId: curSectorId,
                            })
                          }
                          className="min-h-[44px] sm:min-h-[34px] px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                        ><BtnIcon n="attack" gap />
                          {t('worldOp.overview.joinBtn')}
                        </button>
                        {!readOnly && (
                          <button data-tone="move"
                            type="button"
                            data-testid={`overview-convoy-dispatch-${convoy.id}`}
                            onClick={() =>
                              setFleetPickerTarget((prev) =>
                                prev?.key === pickerKey
                                  ? null
                                  : { key: pickerKey, destSectorId }
                              )
                            }
                            className="min-h-[44px] sm:min-h-[34px] px-3 rounded-md border border-sky-500/60 bg-sky-950/50 hover:bg-sky-900/50 text-sky-100 font-semibold text-xs cursor-pointer"
                          ><BtnIcon n="move" gap />
                            {t('worldOp.overview.dispatchFleetBtn')}
                          </button>
                        )}
                      </div>
                    </div>

                    {fleetPickerTarget?.key === pickerKey && (
                      <div
                        data-testid={`overview-fleet-picker-${convoy.id}`}
                        className="rounded border border-sky-700/50 bg-slate-900/90 p-2.5 flex flex-col gap-1.5 min-w-0"
                      >
                        <div className="text-xs font-semibold text-sky-200 break-words">
                          {t('worldOp.overview.fleetPickerTitle', {
                            sector: safeGetSectorDisplayName(lang, destSectorId),
                          })}
                        </div>
                        {vssFleets.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            {t('worldOp.overview.fleetPickerEmpty')}
                          </p>
                        ) : (
                          vssFleets.map((fleet) => {
                            const route = computeRoute(
                              pilot,
                              'ally',
                              fleet.locationId,
                              destSectorId,
                              fleet,
                              adminConfig
                            );
                            const atDest = fleet.locationId === destSectorId;
                            const isFree =
                              (fleet.status === 'at_base' ||
                                fleet.status === 'capital') &&
                              fleet.flagshipChangeUntil === undefined;
                            const canSend = isFree && !atDest && route !== null;
                            const statusLabel = atDest
                              ? t('worldOp.overview.fleetHere')
                              : !isFree
                              ? t('worldOp.overview.fleetBusy', {
                                  status: fleet.status,
                                })
                              : route === null
                              ? t('worldOp.overview.fleetNoRoute')
                              : t('worldOp.overview.fleetEta', {
                                  days: route.totalDays,
                                });
                            return (
                              <div
                                key={fleet.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-800/70 pb-1.5 last:border-b-0 last:pb-0 min-w-0"
                              >
                                <div className="min-w-0 flex-1 break-words">
                                  <span className="font-semibold text-slate-100">
                                    {fleet.name}
                                  </span>{' '}
                                  <span className="font-mono-nums text-sky-200">
                                    · {statusLabel}
                                  </span>
                                </div>
                                <button data-tone="move"
                                  type="button"
                                  disabled={!canSend}
                                  onClick={() =>
                                    handleSendVssFleet(fleet.id, destSectorId)
                                  }
                                  className="min-h-[44px] sm:min-h-[32px] px-3 rounded border border-emerald-500/60 bg-emerald-950/50 hover:bg-emerald-900/50 disabled:opacity-45 disabled:cursor-not-allowed text-emerald-100 font-semibold text-xs cursor-pointer shrink-0"
                                ><BtnIcon n="move" gap />
                                  {t('worldOp.overview.fleetSendBtn')}
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {enemyHistory.length > 0 && (
          <div className="pt-1 border-t border-slate-800/70">
            <button
              type="button"
              data-testid="overview-enemy-ops-history-toggle"
              aria-expanded={enemyHistoryOpen}
              onClick={() => setEnemyHistoryOpen((v) => !v)}
              className="min-h-[44px] md:min-h-[32px] inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              {enemyHistoryOpen ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {t('worldOp.history.toggle', { count: enemyHistory.length })}
              </span>
            </button>
            {enemyHistoryOpen && (
              <ul
                data-testid="overview-enemy-ops-history-list"
                className="mt-1.5 flex flex-col gap-1 text-xs text-slate-400"
              >
                {enemyHistory.map((op) => (
                  <li
                    key={`h-${op.id}`}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span>
                      {getWorldOpKindLabel(op.kind, t, storytellerCfg, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {safeGetSectorDisplayName(lang, op.targetId)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getWorldOpTimeText(op, worldDay, t)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Our operations collapsible block (ITEM 2) */}
      <section
        data-testid="overview-allied-ops-block"
        className="rounded-lg border border-sky-900/60 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
      >
        <button
          type="button"
          data-testid="overview-allied-ops-toggle"
          aria-expanded={alliedOpen}
          onClick={() => setAlliedOpen((v) => !v)}
          className="min-h-[44px] md:min-h-[32px] w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-sky-200 min-w-0">
            <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('worldOp.allied.title')}</span>
            {openCouncilOps.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-mono-nums">
                {openCouncilOps.length}
              </span>
            )}
          </span>
          {alliedOpen ? (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          )}
        </button>

        {alliedOpen && (
          <div
            data-testid="overview-allied-ops-body"
            className="flex flex-col gap-3 pt-2 border-t border-slate-800/80 min-w-0"
          >
            <div className="flex flex-col gap-1 min-w-0">
              <div
                data-testid="allied-ops-points-line"
                className="text-xs sm:text-sm font-mono-nums text-sky-100 break-words"
              >
                {t('worldOp.allied.pointsLine', {
                  points: alliedPoints,
                  gain: alliedGain,
                  pct: posturePct,
                })}
              </div>
              {quietDaysLeft > 0 && (
                <div
                  data-testid="allied-ops-quiet-line"
                  className="text-xs text-amber-200"
                >
                  {t('worldOp.allied.quietLine', { days: quietDaysLeft })}
                </div>
              )}
            </div>

            {feedback && (
              <div className="text-xs text-amber-200 bg-amber-950/30 border border-amber-700/50 rounded px-2.5 py-1.5">
                {feedback}
              </div>
            )}

            {openCouncilOps.length > 0 && (
              <div className="flex flex-col gap-2">
                {openCouncilOps.map((item) => (
                  <CouncilOpProposalCard
                    key={item.id}
                    item={item}
                    worldDay={worldDay}
                    readOnly={readOnly}
                    onDecide={handleCouncilDecide}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 min-w-0">
              {enabledOpRows.map((row) => {
                const validTargets = getValidAlliedOpTargets(pilot, row.id);
                const selectedTarget =
                  selectedTargets[row.id] && validTargets.includes(selectedTargets[row.id])
                    ? selectedTargets[row.id]
                    : validTargets[0] ?? '';
                const shortPoints = Math.max(0, Math.ceil(row.cost - alliedPoints));
                let disabledReason: string | null = null;
                if (readOnly) {
                  disabledReason = '';
                } else if (shortPoints > 0) {
                  disabledReason = t('worldOp.allied.missingPoints', {
                    n: shortPoints,
                  });
                } else if (quietDaysLeft > 0) {
                  disabledReason = t('worldOp.allied.quietBlocked', {
                    days: quietDaysLeft,
                  });
                } else if (maxActiveReached) {
                  disabledReason = t('worldOp.allied.maxActive');
                } else if (!selectedTarget) {
                  disabledReason = t('worldOp.allied.noTarget');
                }
                const isDisabled = disabledReason !== null;
                const rowName =
                  (lang === 'en' ? row.nameEn : row.nameVi)?.trim() ||
                  getWorldOpKindLabel(row.id, t, storytellerCfg, lang);
                const effectLine = getWorldOpEffectLine(
                  row.id,
                  row.id === 'pha_hoai' ? 'phong_toa_tiep_te' : undefined,
                  t
                );
                return (
                  <div
                    key={row.id}
                    data-testid={`allied-op-row-${row.id}`}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col gap-2 min-w-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
                      <span className="text-sm font-semibold text-slate-100 break-words">
                        {rowName}
                      </span>
                      <span className="text-xs font-mono-nums text-sky-300 shrink-0">
                        {t('worldOp.allied.cost', { cost: row.cost })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 break-words">
                      {effectLine}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {validTargets.length > 0 && (
                        <select
                          aria-label={t('worldOp.allied.targetLabel')}
                          data-testid={`allied-op-target-${row.id}`}
                          value={selectedTarget}
                          onChange={(e) =>
                            setSelectedTargets((prev) => ({
                              ...prev,
                              [row.id]: e.target.value,
                            }))
                          }
                          className="min-h-[44px] md:min-h-[34px] max-w-full rounded border border-slate-700 bg-slate-900 px-2 text-xs text-slate-100"
                        >
                          {validTargets.map((tid) => (
                            <option key={tid} value={tid}>
                              {safeGetSectorDisplayName(lang, tid)}
                            </option>
                          ))}
                        </select>
                      )}
                      <button data-tone="attack"
                        type="button"
                        data-testid={`allied-op-launch-${row.id}`}
                        disabled={isDisabled}
                        onClick={() => {
                          if (isDisabled || !selectedTarget) return;
                          const res = launchWorldOp(row.id, selectedTarget);
                          if (res.ok) {
                            setFeedback(
                              t('worldOp.allied.launched', { name: rowName })
                            );
                          } else {
                            setFeedback(res.reason ?? 'error');
                          }
                        }}
                        className="min-h-[44px] md:min-h-[34px] px-3.5 rounded-lg border border-sky-500/60 bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-50 disabled:cursor-not-allowed text-sky-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="attack" gap />
                        {t('worldOp.allied.launchBtn')}
                      </button>
                      {disabledReason && (
                        <span
                          data-testid={`allied-op-reason-${row.id}`}
                          className="text-xs text-amber-300"
                        >
                          {disabledReason}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {activeAlliedOps.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 flex flex-col gap-1.5">
                <div className="text-xs font-semibold text-slate-300">
                  {t('worldOp.allied.activeListTitle', {
                    count: activeAlliedOps.length,
                  })}
                </div>
                {activeAlliedOps.map((op) => (
                  <div
                    key={op.id}
                    className="text-xs text-slate-200 flex flex-wrap items-center gap-1.5"
                  >
                    <span className="font-semibold text-sky-200">
                      {getWorldOpKindLabel(op.kind, t, storytellerCfg, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex flex-wrap items-center gap-1">
                      {renderOpLinks(op)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums text-amber-200">
                      {getWorldOpTimeText(op, worldDay, t)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
