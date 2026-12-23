import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerDownLeft,
  Gauge,
  Mail,
  Minus,
  Navigation,
  Plus,
  Shield,
  ShoppingCart,
  Sliders,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatAdmiralDisplayName, resolveAdmiralById } from '../../engine/admirals';
import {
  dispatchCommanderFleets,
  getCommanderFleetsView,
  getCommanderPosition,
  getCommanderUpkeepView,
  getDispatchPreview,
  joinEscort,
  leaveEscort,
  payCommanderDebt,
  setEscortCount,
  setEscortOrder,
  type CommanderFleetViewRow,
} from '../../engine/commanderFleets';
import {
  getCapitalSectorIdForFaction,
  recallFleet,
  resolveCommanderEscortSharePct,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { computeRoute } from '../../engine/travel';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  CommanderEscortShareConfig,
  CommanderEscortShareKey,
  FleetRole,
} from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import {
  BuyCmdrGearDialog,
  CreateCmdrFleetDialog,
  formatCmdrError,
} from './CommandCmdrDialogs';
import {
  commitFleetPilotUpdate,
  FLEET_ROLES,
  getAlliedBaseNodes,
} from './fleetUiHelpers';

const SHARE_KEYS: readonly CommanderEscortShareKey[] = [
  'defend',
  'assault',
  'patrol',
  'pirate',
  'mission',
];

const SHARE_LABEL_KEY: Record<CommanderEscortShareKey, TranslationKey> = {
  defend: 'command.cmdr.share.defend',
  assault: 'command.cmdr.share.assault',
  patrol: 'command.cmdr.share.patrol',
  pirate: 'command.cmdr.share.pirate',
  mission: 'command.cmdr.share.mission',
};

export function CommandCmdrTab() {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setCmdrNationSharePct = useGameStore((s) => s.setCmdrNationSharePct);

  const [createOpen, setCreateOpen] = useState(false);
  const [buyGearFleetId, setBuyGearFleetId] = useState<string | null>(null);
  const [buyGearOpen, setBuyGearOpen] = useState(false);

  const [fundingError, setFundingError] = useState<string | null>(null);
  const [escortError, setEscortError] = useState<string | null>(null);
  const [leavingFleetId, setLeavingFleetId] = useState<string | null>(null);
  const [leaveTargetId, setLeaveTargetId] = useState('');
  const [leaveRole, setLeaveRole] = useState<FleetRole>('defend');

  const [waitingError, setWaitingError] = useState<string | null>(null);
  const [selectedWaitingIds, setSelectedWaitingIds] = useState<string[]>([]);
  const [dispatchTargetId, setDispatchTargetId] = useState('');
  const [dispatchRole, setDispatchRole] = useState<FleetRole>('defend');

  const [movingError, setMovingError] = useState<string | null>(null);
  const [postedMoveFleetId, setPostedMoveFleetId] = useState<string | null>(null);
  const [postedTargetId, setPostedTargetId] = useState('');
  const [postedRole, setPostedRole] = useState<FleetRole>('defend');
  const [postedError, setPostedError] = useState<string | null>(null);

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
  const movingRows = useMemo(
    () => view.rows.filter((r) => r.group === 'moving'),
    [view.rows]
  );
  const postedRows = useMemo(
    () => view.rows.filter((r) => r.group === 'posted'),
    [view.rows]
  );

  const alliedBases = useMemo(() => getAlliedBaseNodes(pilot), [pilot]);
  const activePirateNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const inc of pilot.pirateIncidents ?? []) {
      if (inc.nodeId) ids.add(inc.nodeId);
    }
    return ids;
  }, [pilot.pirateIncidents]);

  const sortedDispatchBases = useMemo(() => {
    return alliedBases
      .map((node) => {
        const bs = pilot.baseStates?.[node.id];
        const underAttack = Boolean(bs?.underAttack);
        const hasPirate = activePirateNodeIds.has(node.id);
        const travelDays =
          !capitalId || node.id === capitalId
            ? 0
            : (computeRoute(
                pilot,
                'ally',
                capitalId,
                node.id,
                { kind: 'commander' },
                adminConfig
              )?.totalDays ?? 999);
        return { id: node.id, underAttack, hasPirate, travelDays };
      })
      .sort((a, b) => {
        if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
        if (a.hasPirate !== b.hasPirate) return a.hasPirate ? -1 : 1;
        if (a.travelDays !== b.travelDays) return a.travelDays - b.travelDays;
        return a.id.localeCompare(b.id);
      });
  }, [alliedBases, pilot, activePirateNodeIds, capitalId, adminConfig]);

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

  // Header calculations
  const atMaxFleets = view.total >= view.maxFleets;
  const isWalletAllMode = upkeep.sharePct === 0;
  const sliderDisplayPct = isWalletAllMode
    ? 0
    : Math.max(10, Math.min(90, upkeep.sharePct));
  const exampleTotal = 100000;
  const exampleNation = Math.round((exampleTotal * upkeep.sharePct) / 100);
  const exampleWallet = Math.max(0, exampleTotal - exampleNation);
  const monthlyCap = Math.max(0, cmdrCfg.nationMonthlyCapCr);
  const escortMinRequired = Math.min(cmdrCfg.escortMin, view.total);
  const currentEscortCount = escortRows.length + joiningRows.length;

  // Position line variant
  const lastBattleId = pilot.lastBattleSectorId;
  const renderPositionLine = () => {
    const baseChip = <BaseLinkChip sectorId={commanderPos} />;
    if (!lastBattleId) {
      const parts = t('command.cmdr.escort.posCapital', { base: '__BASE__' }).split('__BASE__');
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-200 min-w-0">
          <span>{parts[0]}</span>
          {baseChip}
          <span>{parts[1]}</span>
        </span>
      );
    }
    if (commanderPos === lastBattleId) {
      const parts = t('command.cmdr.escort.posExact', { base: '__BASE__' }).split('__BASE__');
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-200 min-w-0">
          <span>{parts[0]}</span>
          {baseChip}
          <span>{parts[1]}</span>
        </span>
      );
    }
    const parts = t('command.cmdr.escort.posNear', { base: '__BASE__' }).split('__BASE__');
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-200 min-w-0">
        <span>{parts[0]}</span>
        {baseChip}
        <span>{parts[1]}</span>
      </span>
    );
  };

  // Funding handlers
  const handlePayDebt = () => {
    setFundingError(null);
    const amount = Math.min(view.debt, wallet);
    const res = payCommanderDebt(pilot, amount, adminConfig, {
      currentDay: worldDay,
    });
    if (!res.ok) {
      setFundingError(formatCmdrError(res.reason, t));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  // Escort handlers
  const handleEscortCountChange = (delta: number) => {
    setEscortError(null);
    const nextCount = currentEscortCount + delta;
    const res = setEscortCount(pilot, nextCount, worldDay, adminConfig);
    if (!res.ok) {
      setEscortError(formatCmdrError(res.reason, t, { min: escortMinRequired }));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  const handleMoveEscortOrder = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= escortRows.length) return;
    setEscortError(null);
    const ids = escortRows.map((r) => r.id);
    [ids[idx], ids[targetIdx]] = [ids[targetIdx], ids[idx]];
    const res = setEscortOrder(pilot, ids, adminConfig.fleets);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
    }
  };

  const handleOpenLeaveEscort = (fleetId: string) => {
    setEscortError(null);
    if (leavingFleetId === fleetId) {
      setLeavingFleetId(null);
      return;
    }
    const defaultTarget =
      sortedDispatchBases.find((b) => b.id !== commanderPos)?.id ??
      sortedDispatchBases[0]?.id ??
      capitalId;
    setLeaveTargetId(defaultTarget);
    setLeaveRole('defend');
    setLeavingFleetId(fleetId);
  };

  const handleConfirmLeaveEscort = (fleetId: string) => {
    setEscortError(null);
    const res = leaveEscort(
      pilot,
      fleetId,
      leaveTargetId,
      leaveRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      setEscortError(
        formatCmdrError(res.reason, t, { min: escortMinRequired })
      );
      return;
    }
    setLeavingFleetId(null);
    commitFleetPilotUpdate(res.pilot);
  };

  const handleEscortShareDelta = (key: CommanderEscortShareKey, delta: number) => {
    const cur = resolveCommanderEscortSharePct(pilot, key, adminConfig.fleets);
    const next = Math.max(0, Math.min(100, cur + delta));
    const nextShare: Partial<CommanderEscortShareConfig> = {
      ...(pilot.cmdrEscortShare ?? {}),
      [key]: next,
    };
    commitFleetPilotUpdate({
      ...pilot,
      cmdrEscortShare: nextShare,
    });
  };

  // Waiting handlers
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

  const handleJoinEscort = (fleetId: string) => {
    setWaitingError(null);
    const res = joinEscort(pilot, [fleetId], worldDay, adminConfig);
    if (!res.ok) {
      const reason = res.reason ?? res.results.find((r) => !r.ok)?.reason;
      setWaitingError(formatCmdrError(reason, t));
      return;
    }
    setSelectedWaitingIds((prev) => prev.filter((id) => id !== fleetId));
    commitFleetPilotUpdate(res.pilot);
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

  // Moving / Posted handlers
  const handleRecall = (fleetId: string, scope: 'moving' | 'posted') => {
    if (scope === 'moving') setMovingError(null);
    else setPostedError(null);
    const res = recallFleet(pilot, fleetId, worldDay, adminConfig.fleets, {
      source: 'commander',
      adminConfig,
    });
    if (!res.ok) {
      const msg = formatCmdrError(res.reason, t, { min: escortMinRequired });
      if (scope === 'moving') setMovingError(msg);
      else setPostedError(msg);
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  const handleOpenPostedMove = (row: CommanderFleetViewRow) => {
    setPostedError(null);
    if (postedMoveFleetId === row.id) {
      setPostedMoveFleetId(null);
      return;
    }
    const defaultTarget =
      sortedDispatchBases.find((b) => b.id !== row.locationId)?.id ??
      sortedDispatchBases[0]?.id ??
      capitalId;
    setPostedTargetId(defaultTarget);
    setPostedRole(row.role === 'reserve' ? 'defend' : row.role);
    setPostedMoveFleetId(row.id);
  };

  const handleConfirmPostedMove = (fleetId: string) => {
    setPostedError(null);
    const res = dispatchCommanderFleets(
      pilot,
      [fleetId],
      postedTargetId,
      postedRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      const err = res.results.find((r) => !r.ok)?.reason;
      setPostedError(formatCmdrError(err, t, { min: escortMinRequired }));
      return;
    }
    setPostedMoveFleetId(null);
    commitFleetPilotUpdate(res.pilot);
  };

  const renderDispatchOptionLabel = (b: {
    id: string;
    underAttack: boolean;
    hasPirate: boolean;
    travelDays: number;
  }) => {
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

  const proposalDaysLeft = upkeep.openProposal
    ? Math.max(0, upkeep.openProposal.deadlineDay - worldDay)
    : 0;

  return (
    <div data-testid="command-cmdr-tab" className="flex flex-col gap-3 min-w-0">
      {/* ITEM 1 — Header Summary */}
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

      {/* ITEM 1 — Funding Box */}
      <section
        data-testid="cmdr-funding-box"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Wallet className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          <h3 className="text-xs sm:text-sm font-bold text-slate-100">
            {t('command.cmdr.funding.title')}
          </h3>
        </div>

        <p
          data-testid="cmdr-funding-summary"
          className="text-xs sm:text-sm font-mono-nums text-slate-200 break-words"
        >
          {t('command.cmdr.funding.summary', {
            total: upkeep.perMonthCost.toLocaleString(locale),
            nation: upkeep.nationPart.toLocaleString(locale),
            wallet: upkeep.walletPart.toLocaleString(locale),
          })}
        </p>

        <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <label
              htmlFor="cmdr-nation-share-slider"
              className="text-xs font-medium text-slate-200 font-mono-nums"
            >
              {t('command.cmdr.funding.sliderLabel', { pct: upkeep.sharePct })}
            </label>
            <button
              type="button"
              data-testid="cmdr-wallet-all-btn"
              aria-pressed={isWalletAllMode}
              onClick={() => setCmdrNationSharePct(0)}
              className={`min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isWalletAllMode
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              {t('command.cmdr.funding.walletAllBtn')}
            </button>
          </div>

          <input
            id="cmdr-nation-share-slider"
            data-testid="cmdr-nation-share-slider"
            type="range"
            min={10}
            max={90}
            step={1}
            value={sliderDisplayPct}
            onChange={(e) => {
              const nextVal = Math.max(
                10,
                Math.min(90, Math.round(Number(e.target.value)))
              );
              setCmdrNationSharePct(nextVal);
            }}
            className="w-full accent-amber-400 min-h-[28px] cursor-pointer"
          />

          <p
            data-testid="cmdr-nation-share-ex"
            className="text-[11px] font-mono-nums text-slate-300 break-words"
          >
            {isWalletAllMode
              ? t('command.cmdr.funding.walletAllActive')
              : t('command.cmdr.funding.sliderEx', {
                  nation: exampleNation.toLocaleString(locale),
                  wallet: exampleWallet.toLocaleString(locale),
                })}
          </p>
        </div>

        <p
          data-testid="cmdr-funding-cap"
          className="text-xs font-mono-nums text-sky-200 break-words"
        >
          {t('command.cmdr.funding.capLeft', {
            left: upkeep.capRemaining.toLocaleString(locale),
            cap: monthlyCap.toLocaleString(locale),
          })}
        </p>

        <p
          data-testid="cmdr-funding-status"
          className={`text-xs flex flex-wrap items-center gap-1.5 min-w-0 break-words ${
            upkeep.walletEnough ? 'text-emerald-200' : 'text-rose-200'
          }`}
        >
          {upkeep.walletEnough ? (
            <CheckCircle2
              className="w-3.5 h-3.5 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="w-3.5 h-3.5 shrink-0 text-rose-300"
              aria-hidden="true"
            />
          )}
          <span>
            {upkeep.walletEnough
              ? t('command.cmdr.funding.walletEnough', {
                  wallet: wallet.toLocaleString(locale),
                  need: upkeep.walletPart.toLocaleString(locale),
                })
              : t('command.cmdr.funding.walletShort', {
                  wallet: wallet.toLocaleString(locale),
                  need: upkeep.walletPart.toLocaleString(locale),
                  cap: monthlyCap.toLocaleString(locale),
                })}
          </span>
        </p>

        {view.debt > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 min-w-0">
            <span
              data-testid="cmdr-debt-line"
              className="text-xs font-mono-nums text-rose-100 flex items-center gap-1.5 break-words"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {t('command.cmdr.funding.debtLine', {
                debt: view.debt.toLocaleString(locale),
              })}
            </span>
            <button
              type="button"
              data-testid="cmdr-pay-debt-btn"
              onClick={handlePayDebt}
              className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
            >
              {t('command.cmdr.funding.payDebtBtn')}
            </button>
          </div>
        )}

        {fundingError && (
          <p className="text-xs text-rose-300 flex items-center gap-1.5 break-words">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{fundingError}</span>
          </p>
        )}

        {upkeep.openProposal && (
          <div
            data-testid="cmdr-open-proposal"
            className="rounded border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 flex items-start gap-2 min-w-0"
          >
            <Mail
              className="w-4 h-4 shrink-0 mt-0.5 text-amber-300"
              aria-hidden="true"
            />
            <span className="break-words">
              {t('command.cmdr.funding.openProposal', {
                pct: upkeep.openProposal.newPct,
                days: proposalDaysLeft,
              })}
            </span>
          </div>
        )}
      </section>

      {/* ITEM 2 — Block "Đi cùng chỉ huy" */}
      <section
        data-testid="cmdr-section-escort"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-xs sm:text-sm font-bold text-cyan-200 flex items-center gap-1.5">
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t('command.cmdr.escort.title', { count: escortRows.length })}
              </span>
            </h3>
            {commanderPos && (
              <div data-testid="cmdr-position-line" className="min-w-0">
                {renderPositionLine()}
              </div>
            )}
            <p className="text-[11px] text-slate-400 break-words">
              {t('command.cmdr.escort.moveHint')}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-300 mr-1">
                {t('command.cmdr.escort.countLabel')}
              </span>
              <button
                type="button"
                data-testid="cmdr-escort-dec-btn"
                aria-label="-"
                onClick={() => handleEscortCountChange(-1)}
                className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid="cmdr-escort-count-val"
                className="min-w-[28px] text-center font-mono-nums text-xs sm:text-sm font-bold text-slate-100"
              >
                {currentEscortCount}
              </span>
              <button
                type="button"
                data-testid="cmdr-escort-inc-btn"
                aria-label="+"
                onClick={() => handleEscortCountChange(1)}
                className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <span className="text-[11px] font-mono-nums text-slate-400">
              {t('command.cmdr.escort.minLabel', { min: escortMinRequired })}
            </span>
          </div>
        </div>

        {escortError && (
          <p
            data-testid="cmdr-escort-error"
            className="text-xs text-rose-300 flex items-center gap-1.5 break-words"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{escortError}</span>
          </p>
        )}

        {escortRows.length === 0 ? (
          <p className="text-xs text-slate-400">{t('command.cmdr.escort.empty')}</p>
        ) : (
          <div className="space-y-2 min-w-0">
            {escortRows.map((row, idx) => (
              <div
                key={row.id}
                data-testid={`cmdr-escort-row-${row.id}`}
                className="rounded border border-cyan-500/25 bg-slate-950/60 p-2.5 space-y-2 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-mono-nums text-xs font-bold text-cyan-300">
                        #{idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-100 break-words">
                        {row.name}
                      </span>
                      <span className="text-xs text-sky-300">{row.flagshipName}</span>
                    </div>
                    <p className="text-xs text-slate-300 break-words">
                      {formatAdmiral(row.admiral)} ·{' '}
                      <span className="font-mono-nums text-emerald-300">
                        {t('command.cmdr.gearRow', {
                          ready: row.ready,
                          total: row.total,
                          max: row.maxGear,
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`cmdr-escort-up-${row.id}`}
                      aria-label={t('command.cmdr.escort.up')}
                      disabled={idx === 0}
                      onClick={() => handleMoveEscortOrder(idx, -1)}
                      className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-testid={`cmdr-escort-down-${row.id}`}
                      aria-label={t('command.cmdr.escort.down')}
                      disabled={idx === escortRows.length - 1}
                      onClick={() => handleMoveEscortOrder(idx, 1)}
                      className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      data-testid={`cmdr-buy-btn-${row.id}`}
                      onClick={() => openBuyGear(row.id)}
                      className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('command.cmdr.buyGearBtn')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`cmdr-escort-leave-${row.id}`}
                      onClick={() => handleOpenLeaveEscort(row.id)}
                      className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {t('command.cmdr.escort.leaveBtn')}
                    </button>
                  </div>
                </div>

                {leavingFleetId === row.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 min-w-0">
                    <select
                      value={leaveTargetId}
                      onChange={(e) => setLeaveTargetId(e.target.value)}
                      className="flex-1 min-w-[140px] min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      {sortedDispatchBases.map((b) => (
                        <option key={b.id} value={b.id}>
                          {renderDispatchOptionLabel(b)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={leaveRole}
                      onChange={(e) => setLeaveRole(e.target.value as FleetRole)}
                      className="min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      {FLEET_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`command.fleet.role.${r}` as TranslationKey)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid={`cmdr-escort-leave-confirm-${row.id}`}
                      onClick={() => handleConfirmLeaveEscort(row.id)}
                      className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
                    >
                      {t('command.cmdr.escort.leaveConfirm')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {joiningRows.length > 0 && (
          <div className="space-y-1.5 pt-1 min-w-0">
            {joiningRows.map((row) => (
              <div
                key={row.id}
                data-testid={`cmdr-joining-row-${row.id}`}
                className="rounded border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-indigo-300" aria-hidden="true" />
                  <span className="font-bold text-slate-100">{row.name}</span>
                  <span className="font-mono-nums text-emerald-300">
                    {t('command.cmdr.gearRow', {
                      ready: row.ready,
                      total: row.total,
                      max: row.maxGear,
                    })}
                  </span>
                </div>
                <span className="font-mono-nums text-indigo-200">
                  {t('command.cmdr.escort.joiningRow', {
                    days: row.daysLeft ?? 0,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Sub-block: Chia quân với căn cứ */}
        <div
          data-testid="cmdr-share-block"
          className="rounded border border-slate-800 bg-slate-950/50 p-3 space-y-2 min-w-0"
        >
          <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{t('command.cmdr.share.title')}</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
            {SHARE_KEYS.map((key) => {
              const pct = resolveCommanderEscortSharePct(
                pilot,
                key,
                adminConfig.fleets
              );
              const exCmdr = Math.round((20 * pct) / 100);
              const exBase = 20 - exCmdr;
              return (
                <div
                  key={key}
                  data-testid={`cmdr-share-${key}`}
                  className="rounded border border-slate-800/90 bg-slate-900/70 p-2 space-y-1 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-medium text-slate-200 truncate">
                      {t(SHARE_LABEL_KEY[key])}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="-5%"
                        onClick={() => handleEscortShareDelta(key, -5)}
                        className="min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span className="min-w-[38px] text-center font-mono-nums text-xs font-bold text-amber-200">
                        {pct}%
                      </span>
                      <button
                        type="button"
                        aria-label="+5%"
                        onClick={() => handleEscortShareDelta(key, 5)}
                        className="min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] font-mono-nums text-slate-400 break-words">
                    {t('command.cmdr.share.example', {
                      cmdr: exCmdr,
                      base: exBase,
                    })}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ITEM 3 — Block "Chờ ở thủ đô" + Dispatch Bar */}
      <section
        data-testid="cmdr-section-waiting"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-sky-200 flex items-center gap-1.5">
            <Anchor className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {t('command.cmdr.waiting.title', { count: waitingRows.length })}
            </span>
          </h3>
          {waitingRows.length > 0 && (
            <button
              type="button"
              data-testid="cmdr-waiting-select-all"
              onClick={handleToggleSelectAllWaiting}
              className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {allWaitingSelected
                ? t('command.cmdr.waiting.unselectAll')
                : t('command.cmdr.waiting.selectAll')}
            </button>
          )}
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

        {waitingRows.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.cmdr.waiting.empty')}
          </p>
        ) : (
          <>
            <div className="space-y-2 min-w-0">
              {waitingRows.map((row) => {
                const checked = validSelectedWaitingIds.includes(row.id);
                return (
                  <div
                    key={row.id}
                    data-testid={`cmdr-waiting-row-${row.id}`}
                    className="rounded border border-sky-500/25 bg-slate-950/60 p-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0"
                  >
                    <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer min-h-[44px] md:min-h-0">
                      <input
                        type="checkbox"
                        data-testid={`cmdr-waiting-check-${row.id}`}
                        checked={checked}
                        onChange={() => toggleWaitingSelect(row.id)}
                        className="mt-1 w-4 h-4 accent-amber-400 shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-xs sm:text-sm font-bold text-slate-100 break-words">
                            {row.name}
                          </span>
                          <span className="text-xs text-sky-300">
                            {row.flagshipName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 break-words">
                          {formatAdmiral(row.admiral)} ·{' '}
                          <span className="font-mono-nums text-emerald-300">
                            {t('command.cmdr.gearRow', {
                              ready: row.ready,
                              total: row.total,
                              max: row.maxGear,
                            })}
                          </span>
                        </p>
                      </div>
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`cmdr-waiting-join-${row.id}`}
                        onClick={() => handleJoinEscort(row.id)}
                        className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-100 cursor-pointer whitespace-nowrap"
                      >
                        {t('command.cmdr.waiting.joinBtn')}
                      </button>
                      <button
                        type="button"
                        data-testid={`cmdr-buy-btn-${row.id}`}
                        onClick={() => openBuyGear(row.id)}
                        className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('command.cmdr.buyGearBtn')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dispatch bar */}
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
          </>
        )}
      </section>

      {/* ITEM 3 — Block "Đang đi" */}
      <section
        data-testid="cmdr-section-moving"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold text-amber-200 flex items-center gap-1.5">
          <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {t('command.cmdr.moving.title', { count: movingRows.length })}
          </span>
        </h3>

        {movingError && (
          <p className="text-xs text-rose-300 flex items-center gap-1.5 break-words">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{movingError}</span>
          </p>
        )}

        {movingRows.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.cmdr.moving.empty')}
          </p>
        ) : (
          <div className="space-y-2 min-w-0">
            {movingRows.map((row) => {
              const rawFleet = fleetById.get(row.id);
              const fromId = rawFleet?.locationId ?? row.locationId;
              return (
                <div
                  key={row.id}
                  data-testid={`cmdr-moving-row-${row.id}`}
                  className="rounded border border-amber-500/25 bg-slate-950/60 p-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs sm:text-sm font-bold text-slate-100">
                        {row.name}
                      </span>
                      <span className="text-xs font-mono-nums text-emerald-300">
                        {t('command.cmdr.gearRow', {
                          ready: row.ready,
                          total: row.total,
                          max: row.maxGear,
                        })}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-200 min-w-0">
                      <BaseLinkChip sectorId={fromId} />
                      <span aria-hidden="true" className="text-slate-500">
                        →
                      </span>
                      {row.targetId && <BaseLinkChip sectorId={row.targetId} />}
                      <span className="font-mono-nums text-amber-200">
                        ·{' '}
                        {t('command.cmdr.moving.daysLeft', {
                          days: row.daysLeft ?? 0,
                        })}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`cmdr-moving-recall-${row.id}`}
                    onClick={() => handleRecall(row.id, 'moving')}
                    className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <CornerDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('command.cmdr.moving.recallBtn')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ITEM 3 — Block "Đóng ở căn cứ" */}
      <section
        data-testid="cmdr-section-posted"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold text-emerald-200 flex items-center gap-1.5">
          <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {t('command.cmdr.posted.title', { count: postedRows.length })}
          </span>
        </h3>

        {postedError && (
          <p className="text-xs text-rose-300 flex items-center gap-1.5 break-words">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{postedError}</span>
          </p>
        )}

        {postedRows.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.cmdr.posted.empty')}
          </p>
        ) : (
          <div className="space-y-2 min-w-0">
            {postedRows.map((row) => (
              <div
                key={row.id}
                data-testid={`cmdr-posted-row-${row.id}`}
                className="rounded border border-emerald-500/25 bg-slate-950/60 p-2.5 space-y-2 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs sm:text-sm font-bold text-slate-100">
                        {row.name}
                      </span>
                      <span className="text-xs font-mono-nums text-emerald-300">
                        {t('command.cmdr.gearRow', {
                          ready: row.ready,
                          total: row.total,
                          max: row.maxGear,
                        })}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
                      <BaseLinkChip sectorId={row.locationId} />
                      <span className="text-slate-300">
                        · {t(`command.fleet.role.${row.role}` as TranslationKey)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`cmdr-buy-btn-${row.id}`}
                      onClick={() => openBuyGear(row.id)}
                      className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('command.cmdr.buyGearBtn')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`cmdr-posted-return-${row.id}`}
                      onClick={() => handleRecall(row.id, 'posted')}
                      className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {t('command.cmdr.posted.returnCapitalBtn')}
                    </button>
                    <button
                      type="button"
                      data-testid={`cmdr-posted-move-${row.id}`}
                      onClick={() => handleOpenPostedMove(row)}
                      className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-medium text-sky-100 cursor-pointer whitespace-nowrap"
                    >
                      {t('command.cmdr.posted.moveOtherBtn')}
                    </button>
                  </div>
                </div>

                {postedMoveFleetId === row.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 min-w-0">
                    <select
                      value={postedTargetId}
                      onChange={(e) => setPostedTargetId(e.target.value)}
                      className="flex-1 min-w-[140px] min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      {sortedDispatchBases.map((b) => (
                        <option key={b.id} value={b.id}>
                          {renderDispatchOptionLabel(b)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={postedRole}
                      onChange={(e) => setPostedRole(e.target.value as FleetRole)}
                      className="min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      {FLEET_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`command.fleet.role.${r}` as TranslationKey)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleConfirmPostedMove(row.id)}
                      className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
                    >
                      {t('common.confirm')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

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
