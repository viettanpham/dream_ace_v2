import { BtnIcon } from '../BtnIcon';
import {
  Award,
  List,
  Navigation,
  Plus,
  Shield,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatAdmiralDisplayName, resolveAdmiralById } from '../../engine/admirals';
import {
  getCommanderFleetsView,
  getCommanderPosition,
  getCommanderUpkeepView,
  type CommanderFleetViewRow,
} from '../../engine/commanderFleets';
import {
  getCapitalSectorIdForFaction,
  getFleetView,
  isFleetLeaderInTransit,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetRanksConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import {
  getFleetSelfFightView,
  type FleetSelfFightView,
} from '../../engine/fleetSelfFight';
import { getGearAllocationView } from '../../engine/fleetSupport';
import {
  getFleetTravelEtaInfo,
  getSecretariesOverview,
  getSecretaryLevelDisplayName,
} from '../../engine/secretaries';
import { computeRoute } from '../../engine/travel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import {
  BuyCmdrGearDialog,
  CreateCmdrFleetDialog,
} from './CommandCmdrDialogs';
import {
  CommandCmdrActiveTaskForces,
  CommandCmdrDispatch,
  type TaskForceDispatchDraft,
} from './CommandCmdrDispatch';
import {
  CommandCmdrEscortSection,
  type DispatchBaseOption,
} from './CommandCmdrEscortSection';
import { CommandCmdrByBase } from './CommandCmdrByBase';
import { FleetRoster, type FleetRosterItem, type RosterPlace } from './FleetRoster';
import { buildCmdrBaseGroups } from './cmdrPlaces';
import { CommandCmdrBattleLog } from './CommandCmdrBattleLog';
import { CommandCmdrFleetDetail } from './CommandCmdrFleetDetail';
import { CommandCmdrFundingBox } from './CommandCmdrFundingBox';
import { CommandCmdrOfficerDialog } from './CommandCmdrOfficerDialog';

export function CommandCmdrTab() {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setCmdrNationSharePct = useGameStore((s) => s.setCmdrNationSharePct);
  const recallCmdrLoan = useGameStore((s) => s.recallCmdrLoan);
  const pendingTaskForceDraft = useGameStore((s) => s.pendingTaskForceDraft);
  const clearPendingTaskForceDraft = useGameStore(
    (s) => s.clearPendingTaskForceDraft
  );

  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const [openPanels, setOpenPanels] = useState<Record<string, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [buyGearFleetId, setBuyGearFleetId] = useState<string | null>(null);
  const [buyGearOpen, setBuyGearOpen] = useState(false);
  const [selectedFleetId, setSelectedFleetId] = useState<string | null>(null);

  const [listViewMode, setListViewMode] = useState<'byFleet' | 'byBase'>('byFleet');
  const [recallFeedback, setRecallFeedback] = useState<string | null>(null);
  const [fundingError, setFundingError] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [dispatchOpenSeq, setDispatchOpenSeq] = useState(0);
  const [dispatchTargetId, setDispatchTargetId] = useState('');
  const [dispatchDraft, setDispatchDraft] = useState<TaskForceDispatchDraft | null>(
    null
  );
  const [battleLogOpenRequest, setBattleLogOpenRequest] = useState<{
    seq: number;
    fleetId: string;
  } | null>(null);
  const [viewingSecretaryId, setViewingSecretaryId] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingTaskForceDraft) return;
    setRecallFeedback(null);
    setDispatchDraft(pendingTaskForceDraft);
    if (pendingTaskForceDraft.targetSectorId) {
      setDispatchTargetId(pendingTaskForceDraft.targetSectorId);
    } else if (pendingTaskForceDraft.assignedBases?.[0]) {
      setDispatchTargetId(pendingTaskForceDraft.assignedBases[0]);
    }
    setDispatchOpenSeq((s) => s + 1);
    setSelectedFleetId(null);
    setListViewMode('byFleet');
    setDispatchOpen(true);
    clearPendingTaskForceDraft();
  }, [pendingTaskForceDraft, clearPendingTaskForceDraft]);

  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig?.fleets),
    [adminConfig?.fleets]
  );
  const cmdrCfg = useMemo(
    () => sanitizeCommanderFleetsConfig(fleetsCfg.commander),
    [fleetsCfg.commander]
  );

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';
  const wallet = Math.max(0, Math.floor(pilot.credits ?? 0));

  const view = useMemo(
    () => getCommanderFleetsView(pilot, adminConfig, lang),
    [pilot, adminConfig, lang]
  );
  const upkeep = useMemo(
    () => getCommanderUpkeepView(pilot, adminConfig),
    [pilot, adminConfig]
  );
  const commanderPos = useMemo(
    () => getCommanderPosition(pilot, adminConfig),
    [pilot, adminConfig]
  );

  const escortRows = useMemo(
    () => view.rows.filter((r) => r.group === 'escort'),
    [view.rows]
  );
  const joiningRows = useMemo(
    () => view.rows.filter((r) => r.group === 'joining'),
    [view.rows]
  );

  const activePirateNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const inc of pilot.pirateIncidents ?? []) {
      if (inc.nodeId) ids.add(inc.nodeId);
    }
    return ids;
  }, [pilot.pirateIncidents]);

  const sortedDispatchBases = useMemo<DispatchBaseOption[]>(() => {
    return (pilot.unlockedSectorIds ?? [])
      .map((id) => ({ id, bs: pilot.baseStates?.[id] }))
      .filter((x) => x.bs?.faction === 'allied')
      .map(({ id, bs }) => {
        const underAttack = Boolean(bs?.underAttack);
        const hasPirate = activePirateNodeIds.has(id);
        const travelDays =
          !capitalId || id === capitalId
            ? 0
            : (computeRoute(
                pilot,
                'ally',
                capitalId,
                id,
                { kind: 'commander' },
                adminConfig
              )?.totalDays ?? 999);
        return { id, underAttack, hasPirate, travelDays };
      })
      .sort((a, b) => {
        if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
        if (a.hasPirate !== b.hasPirate) return a.hasPirate ? -1 : 1;
        if (a.travelDays !== b.travelDays) return a.travelDays - b.travelDays;
        return a.id.localeCompare(b.id);
      });
  }, [pilot, activePirateNodeIds, capitalId, adminConfig]);

  const effectiveDispatchTarget = useMemo(() => {
    if (
      dispatchTargetId &&
      sortedDispatchBases.some((b) => b.id === dispatchTargetId)
    ) {
      return dispatchTargetId;
    }
    return (
      sortedDispatchBases.find((b) => b.id !== capitalId)?.id ??
      sortedDispatchBases[0]?.id ??
      ''
    );
  }, [dispatchTargetId, sortedDispatchBases, capitalId]);

  const fleetById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof pilot.fleets>['ally'][number]>();
    for (const f of pilot.fleets?.ally ?? []) m.set(f.id, f);
    return m;
  }, [pilot.fleets?.ally]);

  const allocationView = useMemo(
    () => getGearAllocationView(pilot, adminConfig),
    [pilot, adminConfig]
  );

  const selfFightByFleetId = useMemo(() => {
    const m = new Map<string, FleetSelfFightView>();
    for (const f of pilot.fleets?.ally ?? []) {
      m.set(f.id, getFleetSelfFightView(pilot, f, adminConfig));
    }
    return m;
  }, [pilot, adminConfig]);

  const allocByFleetId = useMemo(() => {
    const m = new Map<string, (typeof allocationView.fleets)[number]>();
    for (const f of allocationView.fleets) m.set(f.fleetId, f);
    return m;
  }, [allocationView.fleets]);

  const baseGroups = useMemo(
    () =>
      buildCmdrBaseGroups({
        rows: view.rows,
        allocByFleetId,
        loans: pilot.cmdrLoans ?? [],
        capitalId,
        commanderPos,
        isUnderAttack: (secId) => Boolean(pilot.baseStates?.[secId]?.underAttack),
        hasPirate: (secId) => activePirateNodeIds.has(secId),
      }),
    [
      view.rows,
      allocByFleetId,
      pilot.cmdrLoans,
      pilot.baseStates,
      capitalId,
      commanderPos,
      activePirateNodeIds,
    ]
  );

  const rosterItems = useMemo<FleetRosterItem[]>(() => {
    const admName = (id: string | null | undefined) => {
      const res = id ? resolveAdmiralById(pilot, id, adminConfig?.admirals) : null;
      return res ? formatAdmiralDisplayName(res, lang).split(' · ')[0] : t('command.fleet.noAdmiral');
    };
    const baseName = (id: string | null | undefined) =>
      id ? safeGetSectorDisplayName(lang, id) : '';
    const mine = view.rows.map((row) => {
      const place: RosterPlace =
        row.status === 'in_battle'
          ? 'battle'
          : row.group === 'blocked' || row.blockedBy
          ? 'blocked'
          : row.group === 'escort'
          ? 'escort'
          : row.group === 'moving' || row.group === 'joining'
          ? 'moving'
          : row.group === 'waiting'
          ? 'capital'
          : 'base';
      const placeText =
        place === 'moving'
          ? t('fleetRoster.movingTo', {
              base: baseName(row.targetId) || t('fleetRoster.place.escort'),
              days: row.daysLeft ?? 0,
            })
          : baseName(row.blockedBy || (place === 'escort' ? commanderPos : row.locationId));
      return {
        id: row.id,
        name: row.name,
        owner: 'commander' as const,
        role: row.role,
        status: row.status,
        place,
        placeText,
        admiral: admName(row.admiral),
        ready: row.ready,
        total: row.total,
        max: row.maxGear,
      };
    });
    const mineIds = new Set(mine.map((m) => m.id));
    const national = getFleetView(pilot, 'ally', adminConfig, lang)
      .filter((v) => !mineIds.has(v.id))
      .map((v) => {
        const f = fleetById.get(v.id);
        const place: RosterPlace =
          v.status === 'in_battle'
            ? 'battle'
            : v.status === 'moving' || v.status === 'joining'
            ? 'moving'
            : v.status === 'capital'
            ? 'capital'
            : 'base';
        return {
          id: v.id,
          name: f?.name ?? v.id,
          owner: 'national' as const,
          role: f?.role ?? ('reserve' as const),
          status: v.status,
          place,
          placeText:
            place === 'moving'
              ? t('fleetRoster.movingTo', {
                  base: baseName(f?.targetId),
                  days: Math.max(0, (f?.etaDay ?? worldDay) - worldDay),
                })
              : baseName(f?.locationId),
          admiral: admName(v.admiral),
          ready: v.ready,
          total: v.total,
          max: Math.max(v.total, 100),
        };
      });
    return [...mine, ...national];
  }, [view.rows, pilot, adminConfig, lang, t, fleetById, worldDay, commanderPos]);

  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) {
    return (
      <div
        data-testid="command-cmdr-disabled"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-400"
      >
        {t('command.cmdr.disabled')}
      </div>
    );
  }

  const formatAdmiral = (admId: string | null) => {
    if (!admId) return t('command.fleet.noAdmiral');
    const resolved = resolveAdmiralById(pilot, admId, adminConfig?.admirals);
    return resolved ? formatAdmiralDisplayName(resolved, lang) : admId;
  };

  const openBuyGear = (fleetId?: string) => {
    setBuyGearFleetId(fleetId ?? null);
    setBuyGearOpen(true);
  };

  const renderDispatchOptionLabel = (b: DispatchBaseOption) => {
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

  const atMaxFleets = view.total >= view.maxFleets;
  const monthlyCap = Math.max(0, cmdrCfg.nationMonthlyCapCr);
  const escortMinRequired = Math.min(cmdrCfg.escortMin, view.total);

  const renderStatusText = (row: CommanderFleetViewRow) => {
    const inBattleSuffix =
      row.status === 'in_battle' ? ` · ${t('command.cmdr.status.inBattle')}` : '';

    if (row.group === 'escort') {
      return (
        <span className="text-cyan-200">
          {t('command.cmdr.status.escort')}
          {inBattleSuffix}
        </span>
      );
    }
    if (row.group === 'waiting') {
      const capSector = capitalId || row.locationId;
      const parts = t('command.cmdr.status.waitingAt', {
        base: '__CAPITAL_CHIP__',
      }).split('__CAPITAL_CHIP__');
      return (
        <span className="inline-flex flex-wrap items-center gap-1 text-sky-200 min-w-0">
          {parts[0] ? <span>{parts[0]}</span> : null}
          {capSector ? (
            <BaseLinkChip
              sectorId={capSector}
              label={t('command.cmdr.status.capitalWord')}
            />
          ) : (
            <span>{t('command.cmdr.status.capitalWord')}</span>
          )}
          {parts[1] ? <span>{parts[1]}</span> : null}
          {inBattleSuffix && <span>{inBattleSuffix}</span>}
        </span>
      );
    }
    if (row.group === 'joining') {
      return (
        <span className="text-indigo-200 font-mono-nums">
          {t('command.cmdr.status.joiningDays', { days: row.daysLeft ?? 0 })}
        </span>
      );
    }
    if (row.group === 'moving') {
      const fleetObj = pilot.fleets?.ally.find((f) => f.id === row.id);
      const etaInfo = fleetObj ? getFleetTravelEtaInfo(fleetObj, worldDay) : null;
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-amber-200 min-w-0">
          <span className="font-mono-nums">
            {etaInfo?.isSecretaryHours
              ? t('sec.travel.arriveHoursSaved', {
                  hours: etaInfo.remainingHours,
                  saved: etaInfo.savedHours,
                })
              : t('command.cmdr.status.movingDays', { days: row.daysLeft ?? 0 })}
          </span>
          {row.targetId && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                →
              </span>
              <BaseLinkChip sectorId={row.targetId} />
            </>
          )}
        </span>
      );
    }
    if (row.group === 'blocked' || row.blockedBy) {
      const baseId = row.blockedBy || row.locationId;
      const parts = t('command.cmdr.status.blockedAt', { base: '__BASE__' }).split(
        '__BASE__'
      );
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-rose-200 min-w-0">
          <span
            data-testid={`cmdr-row-blocked-tag-${row.id}`}
            className="px-1.5 py-0.5 rounded border border-rose-500/50 bg-rose-950/60 text-[10px] font-bold text-rose-100 shrink-0"
          >
            {t('command.cmdr.blocked.tag')}
          </span>
          <span>{parts[0]}</span>
          {baseId && <BaseLinkChip sectorId={baseId} />}
          <span>{parts[1]}</span>
        </span>
      );
    }
    const parts = t('command.cmdr.status.postedAt', { base: '__BASE__' }).split(
      '__BASE__'
    );
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-emerald-200 min-w-0">
        <span>{parts[0]}</span>
        {row.locationId && <BaseLinkChip sectorId={row.locationId} />}
        <span>{parts[1]}</span>
        {inBattleSuffix && <span className="text-rose-200">{inBattleSuffix}</span>}
      </span>
    );
  };

  const selectedRow = selectedFleetId
    ? view.rows.find((r) => r.id === selectedFleetId) ?? null
    : null;
  const selectedFleet = selectedRow ? fleetById.get(selectedRow.id) ?? null : null;

  return (
    <div data-testid="command-cmdr-tab" className="flex flex-col gap-3 min-w-0">
      {selectedRow && selectedFleet ? (
        <CommandCmdrFleetDetail
          pilot={pilot}
          adminConfig={adminConfig}
          row={selectedRow}
          fleet={selectedFleet}
          capitalId={capitalId}
          commanderPos={commanderPos}
          worldDay={worldDay}
          escortMinRequired={escortMinRequired}
          sortedDispatchBases={sortedDispatchBases}
          renderDispatchOptionLabel={renderDispatchOptionLabel}
          onBack={() => setSelectedFleetId(null)}
          onOpenBuyGear={openBuyGear}
          onOpenDispatch={(draft) => {
            setRecallFeedback(null);
            setDispatchDraft(draft);
            if (draft.targetSectorId) {
              setDispatchTargetId(draft.targetSectorId);
            } else if (draft.assignedBases?.[0]) {
              setDispatchTargetId(draft.assignedBases[0]);
            }
            setDispatchOpenSeq((s) => s + 1);
            setSelectedFleetId(null);
            setListViewMode('byFleet');
            setDispatchOpen(true);
          }}
          onOpenBattleLog={(fleetId) => {
            setSelectedFleetId(null);
            setBattleLogOpenRequest((prev) => ({
              seq: (prev?.seq ?? 0) + 1,
              fleetId,
            }));
          }}
        />
      ) : (
        <>
          {/* Header Summary */}
          <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 min-w-0">
                  <Shield
                    className="w-4 h-4 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                    {t('command.cmdr.title')}
                  </h2>
                </div>


                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
                  <span
                    data-testid="cmdr-pool-line"
                    className="font-mono-nums text-sky-200"
                  >
                    {t('command.cmdr.poolLine', {
                      used: view.pool.used.toLocaleString(locale),
                      cap: view.pool.cap.toLocaleString(locale),
                      free: view.pool.free.toLocaleString(locale),
                    })}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <button data-tone="grow"
                  type="button"
                  data-testid="cmdr-create-btn"
                  disabled={atMaxFleets}
                  onClick={() => setCreateOpen(true)}
                  className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('command.cmdr.createBtn')}</span>
                </button>
                {atMaxFleets && (
                  <span
                    data-testid="cmdr-create-max-reason"
                    className="text-[11px] text-amber-200 font-mono-nums"
                  >
                    {t('command.cmdr.maxReached', {
                      total: view.total,
                      max: view.maxFleets,
                    })}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Single Unified Fleet List: [Theo hạm đội | Theo căn cứ] */}
          <section
            data-testid="cmdr-fleet-list"
            className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-3 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 min-w-0">
                <List className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{t('command.cmdr.fleetList.title', { count: view.rows.length })}</span>
              </h3>

              <div
                role="tablist"
                aria-label={t('command.cmdr.fleetList.title', {
                  count: view.rows.length,
                })}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950/80 p-0.5 shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={listViewMode === 'byFleet'}
                  data-testid="cmdr-view-toggle-fleet"
                  onClick={() => {
                    setRecallFeedback(null);
                    setListViewMode('byFleet');
                  }}
                  className={`min-h-[44px] md:min-h-[32px] px-3 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    listViewMode === 'byFleet'
                      ? 'bg-amber-500/20 border border-amber-400/70 text-amber-100'
                      : 'border border-transparent text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {t('command.cmdr.view.byFleet')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={listViewMode === 'byBase'}
                  data-testid="cmdr-view-toggle-base"
                  onClick={() => {
                    setRecallFeedback(null);
                    setListViewMode('byBase');
                  }}
                  className={`min-h-[44px] md:min-h-[32px] px-3 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    listViewMode === 'byBase'
                      ? 'bg-amber-500/20 border border-amber-400/70 text-amber-100'
                      : 'border border-transparent text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {t('command.cmdr.view.byBase')}
                </button>
              </div>
            </div>

            {recallFeedback && (
              <p
                data-testid="cmdr-recall-feedback"
                className="text-xs text-emerald-200 break-words"
              >
                {recallFeedback}
              </p>
            )}

            {listViewMode === 'byFleet' ? (
              <>
                <FleetRoster
                  items={rosterItems}
                  onOpen={(item) =>
                    item.owner === 'commander'
                      ? setSelectedFleetId(item.id)
                      : openCommandSubTab('fleet', item.id)
                  }
                  onBuyGear={(item) => openBuyGear(item.id)}
                />

                <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
                  <button
                    type="button"
                    data-testid="cmdr-multi-dispatch-btn"
                    aria-pressed={dispatchOpen}
                    onClick={() => {
                      setRecallFeedback(null);
                      setDispatchOpen((v) => {
                        const next = !v;
                        if (next) setDispatchOpenSeq((s) => s + 1);
                        return next;
                      });
                    }}
                    className={`min-h-[44px] md:min-h-[36px] px-3.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      dispatchOpen
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100'
                    }`}
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {dispatchOpen
                        ? t('command.cmdr.dispatch.closeBtn')
                        : t('command.cmdr.dispatch.openBtn')}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <CommandCmdrByBase
                groups={baseGroups}
                onOpenFleetDetail={setSelectedFleetId}
                onRecallLoan={(fleetId, sectorId, fleetName) => {
                  const res = recallCmdrLoan(fleetId, sectorId);
                  setRecallFeedback(
                    res.ok
                      ? t('command.cmdr.byBase.recallDone', { fleet: fleetName })
                      : t('command.cmdr.byBase.recallFail')
                  );
                }}
                onDispatchHere={(sectorId) => {
                  setRecallFeedback(null);
                  setDispatchTargetId(sectorId);
                  setDispatchOpenSeq((s) => s + 1);
                  setListViewMode('byFleet');
                  setDispatchOpen(true);
                }}
              />
            )}

            {dispatchOpen && (
              <CommandCmdrDispatch
                key={`${dispatchOpenSeq}-${effectiveDispatchTarget}`}
                pilot={pilot}
                adminConfig={adminConfig}
                worldDay={worldDay}
                sortedDispatchBases={sortedDispatchBases}
                initialTargetId={effectiveDispatchTarget}
                initialDraft={dispatchDraft}
                onClose={() => {
                  setDispatchOpen(false);
                  setDispatchDraft(null);
                }}
                onDispatched={(name) => {
                  setDispatchOpen(false);
                  setDispatchDraft(null);
                  setRecallFeedback(t('cmdr.tf.ui.dispatchedMsg', { name }));
                }}
              />
            )}
          </section>

          {/* ITEM 4: Active Task Forces (hidden when none) */}
          <CommandCmdrActiveTaskForces
            pilot={pilot}
            adminConfig={adminConfig}
            worldDay={worldDay}
            onFeedback={setRecallFeedback}
          />

          <section className="rounded-lg border border-slate-800 bg-slate-900/60 min-w-0">
            <button
              type="button"
              data-testid="cmdr-panel-funding"
              aria-expanded={Boolean(openPanels.funding)}
              onClick={() => setOpenPanels((p) => ({ ...p, funding: !p.funding }))}
              className="w-full min-h-[48px] px-3 flex items-center justify-between gap-2 text-left text-sm font-bold text-slate-100 cursor-pointer"
            ><BtnIcon n="cancel" />
              <span className="min-w-0 truncate">{t('fleetRoster.fundingTitle', { cost: upkeep.perMonthCost.toLocaleString('vi-VN') })}</span>
              <span className="text-xs text-slate-400 shrink-0">
                {openPanels.funding ? t('fleetRoster.close') : t('fleetRoster.open')}
              </span>
            </button>
            {openPanels.funding && (
              <div className="p-2 pt-0">
          {/* Funding Box + Council Proposal */}
          <CommandCmdrFundingBox
            pilot={pilot}
            adminConfig={adminConfig}
            upkeep={upkeep}
            debt={view.debt}
            monthlyCap={monthlyCap}
            wallet={wallet}
            worldDay={worldDay}
            fundingError={fundingError}
            onFundingError={setFundingError}
            onSetNationSharePct={setCmdrNationSharePct}
          />


              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900/60 min-w-0">
            <button
              type="button"
              data-testid="cmdr-panel-secretaries"
              aria-expanded={Boolean(openPanels.secretaries)}
              onClick={() => setOpenPanels((p) => ({ ...p, secretaries: !p.secretaries }))}
              className="w-full min-h-[48px] px-3 flex items-center justify-between gap-2 text-left text-sm font-bold text-slate-100 cursor-pointer"
            ><BtnIcon n="cancel" />
              <span className="min-w-0 truncate">{t('sec.title')}</span>
              <span className="text-xs text-slate-400 shrink-0">
                {openPanels.secretaries ? t('fleetRoster.close') : t('fleetRoster.open')}
              </span>
            </button>
            {openPanels.secretaries && (
              <div className="p-2 pt-0">
          {/* SEC-ALL B3: Secretaries ("Thư ký") overview block */}
          {(() => {
            const secOverview = getSecretariesOverview(pilot, adminConfig);
            if (!secOverview.switchOn) return null;
            return (
              <section
                data-testid="cmdr-secretaries-block"
                className="rounded-lg border border-cyan-500/30 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5">
                    <Award
                      className="w-4 h-4 shrink-0 text-cyan-300"
                      aria-hidden="true"
                    />
                    <span>{t('sec.title')}</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {secOverview.levels.map(({ level, used, max }) => (
                      <span
                        key={level.id}
                        data-testid={`cmdr-sec-usage-${level.id}`}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950/70 px-2 py-0.5 text-[11px] text-slate-200 font-mono-nums"
                      >
                        <span>{getSecretaryLevelDisplayName(level, lang)}:</span>
                        <span className="font-bold text-cyan-200">
                          {t('sec.usageCount', { used, max })}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                {secOverview.rows.length === 0 ? (
                  <p
                    data-testid="cmdr-sec-empty"
                    className="text-xs text-slate-400 break-words"
                  >
                    {t('sec.block.empty')}
                  </p>
                ) : (
                  <ul className="space-y-2 min-w-0">
                    {secOverview.rows.map((secRow) => {
                      const adm = resolveAdmiralById(
                        pilot,
                        secRow.assignment.admiralId,
                        adminConfig.admirals
                      );
                      const admName = adm
                        ? formatAdmiralDisplayName(adm, lang)
                        : secRow.assignment.admiralId;
                      return (
                        <li
                          key={secRow.assignment.admiralId}
                          data-testid={`cmdr-sec-row-${secRow.assignment.admiralId}`}
                          className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="font-bold text-slate-100 break-words">
                                {admName}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/40 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-100">
                                <Award
                                  className="w-3 h-3 shrink-0 text-cyan-300"
                                  aria-hidden="true"
                                />
                                <span>
                                  {getSecretaryLevelDisplayName(secRow.level, lang)}
                                </span>
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-300 min-w-0">
                              <span>
                                {t('sec.block.fleetLabel', {
                                  fleet: secRow.seat.fleet.name,
                                })}
                              </span>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span className="text-amber-200">
                                {t(
                                  `sec.posting.${secRow.assignment.posting}` as 'sec.posting.with_fleet'
                                )}
                              </span>
                            </div>
                          </div>

                          <button data-tone="see"
                            type="button"
                            data-testid={`cmdr-sec-view-${secRow.assignment.admiralId}`}
                            onClick={() =>
                              setViewingSecretaryId(secRow.assignment.admiralId)
                            }
                            className="min-h-[44px] px-3 rounded border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 cursor-pointer shrink-0"
                          ><BtnIcon n="see" gap />
                            {t('sec.block.viewBtn')}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })()}


              </div>
            )}
          </section>

          {/* Collapsed Escort Settings ("Đi cùng chỉ huy") */}
          <CommandCmdrEscortSection
            pilot={pilot}
            adminConfig={adminConfig}
            commanderPos={commanderPos}
            capitalId={capitalId}
            worldDay={worldDay}
            escortRows={escortRows}
            joiningRows={joiningRows}
            escortMinRequired={escortMinRequired}
            sortedDispatchBases={sortedDispatchBases}
            renderDispatchOptionLabel={renderDispatchOptionLabel}
            formatAdmiral={formatAdmiral}
            onOpenBuyGear={openBuyGear}
            onOpenFleetDetail={setSelectedFleetId}
          />

          {/* FLEET-LOG-2: Collapsible battle log block */}
          <CommandCmdrBattleLog
            pilot={pilot}
            openRequest={battleLogOpenRequest}
          />
        </>
      )}

      {createOpen && (
        <CreateCmdrFleetDialog
          pilot={pilot}
          adminConfig={adminConfig}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {buyGearOpen && (
        <BuyCmdrGearDialog
          pilot={pilot}
          adminConfig={adminConfig}
          poolUsed={view.pool.used}
          poolCap={view.pool.cap}
          poolFree={view.pool.free}
          initialFleetId={buyGearFleetId}
          onClose={() => setBuyGearOpen(false)}
        />
      )}

      {viewingSecretaryId && (() => {
        const overview = getSecretariesOverview(pilot, adminConfig);
        const match = overview.rows.find(
          (r) => r.assignment.admiralId === viewingSecretaryId
        );
        if (!match) return null;
        const resolvedAdm = resolveAdmiralById(
          pilot,
          match.assignment.admiralId,
          adminConfig.admirals
        );
        if (!resolvedAdm) return null;
        const ranksCfg = sanitizeFleetRanksConfig(adminConfig?.fleets?.ranks);
        const rankLabel =
          match.seat.rank === 'captain'
            ? t('command.fleet.rank.captain')
            : match.seat.rank === 'vice'
            ? t('command.fleet.rank.vice')
            : t('command.fleet.rank.officer');
        const rankPct =
          match.seat.rank === 'captain'
            ? ranksCfg.captainPct
            : match.seat.rank === 'vice'
            ? ranksCfg.vicePct
            : ranksCfg.officerPct;
        return (
          <CommandCmdrOfficerDialog
            resolved={resolvedAdm}
            rankLabel={rankLabel}
            rankPct={rankPct}
            isOfficerSeat={match.seat.rank === 'officer'}
            inactiveOfficerOnMain={
              match.seat.rank === 'officer' && !match.seat.fleet.detachedFrom
            }
            inTransit={isFleetLeaderInTransit(
              match.seat.fleet,
              match.assignment.admiralId,
              worldDay
            )}
            pilot={pilot}
            adminConfig={adminConfig}
            fleet={match.seat.fleet}
            seatRank={match.seat.rank}
            seatIndex={match.seat.seatIndex}
            onClose={() => setViewingSecretaryId(null)}
          />
        );
      })()}
    </div>
  );
}
