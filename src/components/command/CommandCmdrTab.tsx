import {
  AlertTriangle,
  Gauge,
  List,
  Navigation,
  Plus,
  Shield,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatAdmiralDisplayName, resolveAdmiralById } from '../../engine/admirals';
import {
  dispatchCommanderFleets,
  getCommanderFleetsView,
  getCommanderPosition,
  getCommanderUpkeepView,
  getDispatchPreview,
  type CommanderFleetViewRow,
} from '../../engine/commanderFleets';
import {
  getCapitalSectorIdForFaction,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { getGearAllocationView } from '../../engine/fleetSupport';
import { computeRoute } from '../../engine/travel';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { FleetRole } from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import {
  BuyCmdrGearDialog,
  CreateCmdrFleetDialog,
  formatCmdrError,
} from './CommandCmdrDialogs';
import {
  CommandCmdrEscortSection,
  type DispatchBaseOption,
} from './CommandCmdrEscortSection';
import { CommandCmdrByBase } from './CommandCmdrByBase';
import { CommandCmdrByFleet } from './CommandCmdrByFleet';
import { buildCmdrBaseGroups } from './cmdrPlaces';
import { CommandCmdrFleetDetail } from './CommandCmdrFleetDetail';
import { CommandCmdrFundingBox } from './CommandCmdrFundingBox';
import { commitFleetPilotUpdate, FLEET_ROLES } from './fleetUiHelpers';

export function CommandCmdrTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setCmdrNationSharePct = useGameStore((s) => s.setCmdrNationSharePct);
  const recallCmdrLoan = useGameStore((s) => s.recallCmdrLoan);

  const [createOpen, setCreateOpen] = useState(false);
  const [buyGearFleetId, setBuyGearFleetId] = useState<string | null>(null);
  const [buyGearOpen, setBuyGearOpen] = useState(false);
  const [selectedFleetId, setSelectedFleetId] = useState<string | null>(null);

  const [listViewMode, setListViewMode] = useState<'byFleet' | 'byBase'>('byFleet');
  const [recallFeedback, setRecallFeedback] = useState<string | null>(null);
  const [fundingError, setFundingError] = useState<string | null>(null);
  const [multiDispatchOpen, setMultiDispatchOpen] = useState(false);
  const [waitingError, setWaitingError] = useState<string | null>(null);
  const [selectedWaitingIds, setSelectedWaitingIds] = useState<string[]>([]);
  const [dispatchTargetId, setDispatchTargetId] = useState('');
  const [dispatchRole, setDispatchRole] = useState<FleetRole>('defend');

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
  const waitingRows = useMemo(
    () => view.rows.filter((r) => r.group === 'waiting'),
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

  const validSelectedWaitingIds = useMemo(() => {
    const set = new Set(waitingRows.map((r) => r.id));
    return selectedWaitingIds.filter((id) => set.has(id));
  }, [selectedWaitingIds, waitingRows]);

  const dispatchPreview = useMemo(() => {
    if (validSelectedWaitingIds.length === 0 || !effectiveDispatchTarget) {
      return [];
    }
    return getDispatchPreview(
      pilot,
      validSelectedWaitingIds,
      effectiveDispatchTarget,
      adminConfig
    );
  }, [pilot, validSelectedWaitingIds, effectiveDispatchTarget, adminConfig]);

  const fleetById = useMemo(() => {
    const m = new Map<string, NonNullable<typeof pilot.fleets>['ally'][number]>();
    for (const f of pilot.fleets?.ally ?? []) m.set(f.id, f);
    return m;
  }, [pilot.fleets?.ally]);

  const allocationView = useMemo(
    () => getGearAllocationView(pilot, adminConfig),
    [pilot, adminConfig]
  );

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

  const toggleWaitingSelect = (fleetId: string) => {
    setWaitingError(null);
    setSelectedWaitingIds((prev) =>
      prev.includes(fleetId)
        ? prev.filter((id) => id !== fleetId)
        : [...prev, fleetId]
    );
  };

  const allWaitingSelected =
    waitingRows.length > 0 &&
    validSelectedWaitingIds.length === waitingRows.length;

  const handleToggleSelectAllWaiting = () => {
    setWaitingError(null);
    if (allWaitingSelected) {
      setSelectedWaitingIds([]);
    } else {
      setSelectedWaitingIds(waitingRows.map((r) => r.id));
    }
  };

  const previewOk =
    dispatchPreview.length > 0 && dispatchPreview.every((r) => r.ok);
  const previewSlowestDays = previewOk
    ? Math.max(...dispatchPreview.map((r) => r.days ?? 0))
    : null;
  const previewFirstError = dispatchPreview.find((r) => !r.ok)?.reason;

  const handleDispatchSelected = () => {
    if (validSelectedWaitingIds.length === 0 || !effectiveDispatchTarget) return;
    setWaitingError(null);
    const res = dispatchCommanderFleets(
      pilot,
      validSelectedWaitingIds,
      effectiveDispatchTarget,
      dispatchRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      const failedIds = res.results.filter((r) => !r.ok).map((r) => r.fleetId);
      const firstErr = res.results.find((r) => !r.ok)?.reason;
      setWaitingError(formatCmdrError(firstErr, t, { min: escortMinRequired }));
      if (res.results.some((r) => r.ok)) {
        setSelectedWaitingIds(failedIds);
        commitFleetPilotUpdate(res.pilot);
      }
      return;
    }
    setSelectedWaitingIds([]);
    commitFleetPilotUpdate(res.pilot);
  };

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
      return (
        <span className="text-sky-200">
          {t('command.cmdr.status.waiting')}
          {inBattleSuffix}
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
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-amber-200 min-w-0">
          <span className="font-mono-nums">
            {t('command.cmdr.status.movingDays', { days: row.daysLeft ?? 0 })}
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
    if (row.group === 'blocked') {
      const baseId = row.blockedBy || row.locationId;
      const parts = t('command.cmdr.status.blockedAt', { base: '__BASE__' }).split(
        '__BASE__'
      );
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-rose-200 min-w-0">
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

                <p
                  data-testid="cmdr-counts-line"
                  className="text-xs sm:text-sm font-mono-nums text-slate-200 break-words"
                >
                  {t('command.cmdr.countsLine', {
                    total: view.total,
                    max: view.maxFleets,
                    escort: view.escortCount,
                    waiting: view.waitingCount,
                    moving: view.movingCount,
                    posted: view.postedCount,
                  })}
                  {view.joiningCount > 0
                    ? ` ${t('command.cmdr.joiningCountNote', {
                        count: view.joiningCount,
                      })}`
                    : ''}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
                  <span
                    data-testid="cmdr-pool-line"
                    className="font-mono-nums text-sky-200"
                  >
                    {t('command.cmdr.poolLine', {
                      used: view.pool.used,
                      cap: view.pool.cap,
                      free: view.pool.free,
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-mono-nums">
                    <Gauge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('command.cmdr.speedLine', { mult: view.speedMult })}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('command.cmdr.manualOnlyLine')}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <button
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

            {waitingError && (
              <p
                data-testid="cmdr-waiting-error"
                className="text-xs text-rose-300 flex items-center gap-1.5 break-words"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{waitingError}</span>
              </p>
            )}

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
                <CommandCmdrByFleet
                  rows={view.rows}
                  allocByFleetId={allocByFleetId}
                  capitalId={capitalId}
                  commanderPos={commanderPos}
                  multiDispatchOpen={multiDispatchOpen}
                  selectedWaitingIds={validSelectedWaitingIds}
                  onToggleWaitingSelect={toggleWaitingSelect}
                  onOpenFleetDetail={setSelectedFleetId}
                  renderStatusText={renderStatusText}
                />

                <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
                  <button
                    type="button"
                    data-testid="cmdr-multi-dispatch-btn"
                    aria-pressed={multiDispatchOpen}
                    onClick={() => {
                      setWaitingError(null);
                      setMultiDispatchOpen((v) => !v);
                    }}
                    className={`min-h-[44px] md:min-h-[36px] px-3.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      multiDispatchOpen
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100'
                    }`}
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {multiDispatchOpen
                        ? t('command.cmdr.dispatch.closeBtn')
                        : t('command.cmdr.dispatch.openBtn')}
                    </span>
                  </button>

                  {multiDispatchOpen && waitingRows.length > 0 && (
                    <button
                      type="button"
                      data-testid="cmdr-waiting-select-all"
                      onClick={handleToggleSelectAllWaiting}
                      className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {allWaitingSelected
                        ? t('command.cmdr.waiting.unselectAll')
                        : t('command.cmdr.waiting.selectAll')}
                    </button>
                  )}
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
                  setWaitingError(null);
                  setRecallFeedback(null);
                  setDispatchTargetId(sectorId);
                  setListViewMode('byFleet');
                  setMultiDispatchOpen(true);
                }}
              />
            )}

            {multiDispatchOpen && (
              <div
                data-testid="cmdr-dispatch-bar"
                className="rounded border border-slate-700/80 bg-slate-950/75 p-3 space-y-2.5 min-w-0"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  <label className="block space-y-1 min-w-0">
                    <span className="text-xs font-medium text-slate-300">
                      {t('command.cmdr.dispatch.targetLabel')}
                    </span>
                    <select
                      data-testid="cmdr-dispatch-base-select"
                      value={effectiveDispatchTarget}
                      onChange={(e) => {
                        setDispatchTargetId(e.target.value);
                        setWaitingError(null);
                      }}
                      className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    >
                      {sortedDispatchBases.map((b) => (
                        <option key={b.id} value={b.id}>
                          {renderDispatchOptionLabel(b)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 min-w-0">
                    <span className="text-xs font-medium text-slate-300">
                      {t('command.cmdr.dispatch.roleLabel')}
                    </span>
                    <select
                      data-testid="cmdr-dispatch-role-select"
                      value={dispatchRole}
                      onChange={(e) =>
                        setDispatchRole(e.target.value as FleetRole)
                      }
                      className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    >
                      {FLEET_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`command.fleet.role.${r}` as TranslationKey)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <p
                    data-testid="cmdr-dispatch-preview"
                    className="text-xs font-mono-nums text-slate-200 break-words"
                  >
                    {validSelectedWaitingIds.length === 0
                      ? t('command.cmdr.dispatch.previewNone')
                      : previewOk && previewSlowestDays !== null
                        ? t('command.cmdr.dispatch.previewOk', {
                            days: previewSlowestDays,
                            base: safeGetSectorDisplayName(
                              lang,
                              effectiveDispatchTarget
                            ),
                          })
                        : t('command.cmdr.dispatch.previewBlocked', {
                            reason: formatCmdrError(previewFirstError, t, {
                              min: escortMinRequired,
                            }),
                          })}
                  </p>

                  <button
                    type="button"
                    data-testid="cmdr-dispatch-btn"
                    disabled={
                      validSelectedWaitingIds.length === 0 || !previewOk
                    }
                    onClick={handleDispatchSelected}
                    className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {t('command.cmdr.dispatch.btn', {
                        count: validSelectedWaitingIds.length,
                      })}
                    </span>
                  </button>
                </div>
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
    </div>
  );
}
