import { BtnIcon } from '../BtnIcon';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  ChevronRight,
  CornerDownLeft,
  Navigation,
  ScrollText,
  Shield,
  ShoppingCart,
  Swords,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatAdmiralDisplayName,
  getScaledEffectValue,
  resolveAdmiralById,
  type ResolvedAdmiral,
} from '../../engine/admirals';
import {
  dispatchCommanderFleets,
  joinEscort,
  leaveEscort,
  type CommanderFleetViewRow,
} from '../../engine/commanderFleets';
import {
  getFleetCommandSeatInfo,
  getFleetGearCap,
  queryFleetBattleLog,
  recallFleet,
  sanitizeFleetRanksConfig,
  setCommanderFleetOpenRoadOff,
} from '../../engine/fleets';
import { getFleetSelfFightView } from '../../engine/fleetSelfFight';
import { getGearAllocationView } from '../../engine/fleetSupport';
import {
  getFleetTravelEtaInfo,
  getHighestActiveSecretaryForFleet,
  getSecretaryAssignment,
  getSecretaryLevelDef,
  getSecretaryLevelDisplayName,
  sanitizeSecretariesConfig,
} from '../../engine/secretaries';
import { getTaskForcesView, recallTaskForce } from '../../engine/taskForces';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  AutoMissionKind,
  Fleet,
  FleetRank,
  FleetRole,
  FleetSelfFightConfig,
  FleetSelfFightMode,
  PilotAccount,
} from '../../types/game';
import { FleetEmblem } from './FleetRoster';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { BattleLogCardList, BattleLogTable } from './CommandCmdrBattleLog';
import { FleetMaxGearEditor, formatCmdrError } from './CommandCmdrDialogs';
import type { TaskForceDispatchDraft } from './CommandCmdrDispatch';
import { EmptySeatPicker } from './EmptySeatPicker';
import type { DispatchBaseOption } from './CommandCmdrEscortSection';
import {
  CommandCmdrOfficerDialog,
  isBeneficialEffect,
  scaleEffectForRank,
} from './CommandCmdrOfficerDialog';
import {
  commitFleetPilotUpdate,
  FLEET_ROLES,
  formatAdmiralEffectText,
} from './fleetUiHelpers';

export interface CommandCmdrFleetDetailProps {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  row: CommanderFleetViewRow;
  fleet: Fleet;
  capitalId: string;
  commanderPos: string;
  worldDay: number;
  escortMinRequired: number;
  sortedDispatchBases: DispatchBaseOption[];
  renderDispatchOptionLabel: (b: DispatchBaseOption) => string;
  onBack: () => void;
  onOpenBuyGear: (fleetId: string) => void;
  onOpenDispatch?: (draft: TaskForceDispatchDraft) => void;
  onOpenBattleLog?: (fleetId: string) => void;
}


function purposeToRoleLabelKey(purpose: AutoMissionKind): TranslationKey {
  switch (purpose) {
    case 'patrol':
      return 'command.cmdr.detail.gearState.patrol';
    case 'pirate':
      return 'command.cmdr.detail.gearState.pirate';
    case 'mission':
      return 'command.cmdr.share.mission';
  }
}

function postedRoleLabelKey(role: FleetRole): TranslationKey {
  switch (role) {
    case 'patrol':
      return 'command.cmdr.detail.gearState.patrol';
    case 'defend':
      return 'command.cmdr.detail.gearState.defend';
    case 'assault':
      return 'command.cmdr.detail.gearState.assault';
    case 'pirate':
      return 'command.cmdr.detail.gearState.pirate';
    default:
      return 'command.cmdr.detail.gearState.free';
  }
}

interface OfficerSeatRow {
  key: string;
  rankLabel: string;
  admiralId: string | null;
  resolved: ResolvedAdmiral | null;
  inTransit: boolean;
  rankPct: number;
  isOfficer: boolean;
  inactiveOfficerOnMain: boolean;
}

const EMPTY_SEATS_SHOWN = 3;

/** 'captain', 'vice-0', 'officer-4' -> rank and seat number. */
function parseSeatKey(key: string): { rank: FleetRank; seat: number } {
  const [rank, seat] = key.split('-');
  return { rank: rank as FleetRank, seat: Number(seat) || 0 };
}

export function CommandCmdrFleetDetail({
  pilot,
  adminConfig,
  row,
  fleet,
  capitalId,
  commanderPos,
  worldDay,
  escortMinRequired,
  sortedDispatchBases,
  renderDispatchOptionLabel,
  onBack,
  onOpenBuyGear,
  onOpenDispatch,
  onOpenBattleLog,
}: CommandCmdrFleetDetailProps) {
  const { lang, t } = useI18n();
  const setFleetSelfFight = useGameStore((s) => s.setFleetSelfFight);
  const openTaskForceDispatch = useGameStore((s) => s.openTaskForceDispatch);
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<'none' | 'leave' | 'dispatch'>('none');
  const [targetBaseId, setTargetBaseId] = useState('');
  const [targetRole, setTargetRole] = useState<FleetRole>(
    row.role === 'reserve' ? 'defend' : row.role
  );
  const [selectedOfficerKey, setSelectedOfficerKey] = useState<string | null>(null);

  const selfFightView = useMemo(
    () => getFleetSelfFightView(pilot, fleet, adminConfig),
    [pilot, fleet, adminConfig]
  );
  const recentFleetBattles = useMemo(
    () => queryFleetBattleLog(pilot, { fleetId: fleet.id }).rows.slice(0, 5),
    [pilot, fleet.id]
  );

  const taskForceView = useMemo(() => {
    const views = getTaskForcesView(pilot, adminConfig);
    return views.find((v) => v.members.some((m) => m.fleetId === fleet.id)) ?? null;
  }, [pilot, adminConfig, fleet.id]);

  const taskForceMember = useMemo(
    () => taskForceView?.members.find((m) => m.fleetId === fleet.id) ?? null,
    [taskForceView, fleet.id]
  );

  const selfFightModes: FleetSelfFightMode[] = [
    'smart',
    'here',
    'base',
    'commander',
  ];
  const effectiveSelfBaseId = useMemo(() => {
    const saved = selfFightView.config.sectorId;
    if (saved && sortedDispatchBases.some((b) => b.id === saved)) return saved;
    if (sortedDispatchBases.some((b) => b.id === fleet.locationId)) {
      return fleet.locationId;
    }
    return sortedDispatchBases[0]?.id ?? capitalId ?? '';
  }, [selfFightView.config.sectorId, sortedDispatchBases, fleet.locationId, capitalId]);

  const updateSelfFight = (next: {
    off?: boolean;
    mode: FleetSelfFightMode;
    sectorId?: string;
  }) => {
    const payload: FleetSelfFightConfig = {
      ...(next.off ? { off: true } : {}),
      mode: next.mode,
      ...(next.mode === 'base' && next.sectorId
        ? { sectorId: next.sectorId }
        : {}),
    };
    setFleetSelfFight(fleet.id, payload);
  };

  const handleToggleSelfFight = () => {
    const nextOff = !selfFightView.config.off;
    updateSelfFight({
      off: nextOff,
      mode: selfFightView.config.mode,
      sectorId:
        selfFightView.config.mode === 'base'
          ? selfFightView.config.sectorId ?? effectiveSelfBaseId
          : undefined,
    });
  };

  const handleSelfFightModeChange = (mode: FleetSelfFightMode) => {
    updateSelfFight({
      off: selfFightView.config.off,
      mode,
      sectorId:
        mode === 'base'
          ? effectiveSelfBaseId || undefined
          : undefined,
    });
  };

  const handleSelfFightBaseChange = (sectorId: string) => {
    updateSelfFight({
      off: selfFightView.config.off,
      mode: 'base',
      sectorId: sectorId || undefined,
    });
  };

  const selfFightStatusText = (() => {
    if (selfFightView.currentRun) {
      const run = selfFightView.currentRun;
      const baseName = safeGetSectorDisplayName(lang, run.sectorId);
      const kindLabel = t(`command.cmdr.selfFight.kind.${run.kind}` as TranslationKey);
      return t('command.cmdr.selfFight.statusRunning', {
        base: baseName,
        kind: kindLabel,
        hours: run.hoursLeft.toLocaleString(locale),
      });
    }
    const reason = selfFightView.restReason ?? 'nothing_to_fight';
    if (reason === 'low_ready') {
      return t('command.cmdr.selfFight.reason.low_ready', {
        min: selfFightView.minReadyPct,
        ready: selfFightView.readyPct,
      });
    }
    if (
      selfFightView.mode === 'smart' &&
      !selfFightView.config.off &&
      (selfFightView.reason || selfFightView.reasonEn)
    ) {
      return lang === 'vi'
        ? (selfFightView.reason ?? selfFightView.reasonEn!)
        : (selfFightView.reasonEn ?? selfFightView.reason!);
    }
    return t(`command.cmdr.selfFight.reason.${reason}` as TranslationKey);
  })();

  const selfFightIsProfit = selfFightView.profit >= 0;
  const selfFightProfitAbs = Math.abs(Math.round(selfFightView.profit)).toLocaleString(locale);
  const selfFightUpkeepText = Math.round(selfFightView.upkeep).toLocaleString(locale);

  const ranksCfg = useMemo(
    () => sanitizeFleetRanksConfig(adminConfig?.fleets?.ranks),
    [adminConfig?.fleets?.ranks]
  );

  const seatInfo = useMemo(
    () => getFleetCommandSeatInfo(fleet, ranksCfg),
    [fleet, ranksCfg]
  );

  const maxGear = useMemo(
    () => getFleetGearCap(fleet, adminConfig?.fleets),
    [fleet, adminConfig?.fleets]
  );

  const allocRow = useMemo(() => {
    const alloc = getGearAllocationView(pilot, adminConfig);
    return alloc.fleets.find((f) => f.fleetId === fleet.id) ?? null;
  }, [pilot, adminConfig, fleet.id]);

  const transitSet = useMemo(() => {
    const set = new Set<string>();
    for (const tr of fleet.command?.transit ?? []) {
      if (tr.admiralId && tr.arriveDay > worldDay) {
        set.add(tr.admiralId);
      }
    }
    return set;
  }, [fleet.command?.transit, worldDay]);

  const captainResolved = useMemo(
    () =>
      fleet.admiralId
        ? resolveAdmiralById(pilot, fleet.admiralId, adminConfig?.admirals)
        : null,
    [pilot, fleet.admiralId, adminConfig?.admirals]
  );

  const parentFleetName = useMemo(() => {
    const parentId = fleet.detachedFrom?.fleetId;
    if (!parentId) return null;
    const found = (pilot.fleets?.ally ?? []).find((f) => f.id === parentId);
    return found?.name ?? null;
  }, [fleet.detachedFrom?.fleetId, pilot.fleets?.ally]);

  const officerRows = useMemo<OfficerSeatRow[]>(() => {
    const rows: OfficerSeatRow[] = [];
    const build = (
      key: string,
      rankLabel: string,
      admiralId: string | null | undefined,
      rankPct: number,
      isOfficer: boolean
    ): OfficerSeatRow => {
      const id = typeof admiralId === 'string' && admiralId.length > 0 ? admiralId : null;
      const inTransit = id ? transitSet.has(id) : false;
      const resolved = id
        ? resolveAdmiralById(pilot, id, adminConfig?.admirals)
        : null;
      return {
        key,
        rankLabel,
        admiralId: id,
        resolved,
        inTransit,
        rankPct,
        isOfficer,
        inactiveOfficerOnMain: isOfficer && !fleet.detachedFrom,
      };
    };

    rows.push(
      build(
        'captain',
        t('command.fleet.rank.captain'),
        fleet.admiralId,
        ranksCfg.captainPct,
        false
      )
    );

    const vices = fleet.command?.vices ?? [];
    for (let i = 0; i < seatInfo.viceSeats; i += 1) {
      rows.push(
        build(
          `vice-${i}`,
          t('command.fleet.rank.vice'),
          vices[i],
          ranksCfg.vicePct,
          false
        )
      );
    }

    const officers = fleet.command?.officers ?? [];
    for (let i = 0; i < seatInfo.officerSeats; i += 1) {
      rows.push(
        build(
          `officer-${i}`,
          t('command.fleet.rank.officer'),
          officers[i],
          ranksCfg.officerPct,
          true
        )
      );
    }

    return rows;
  }, [
    pilot,
    adminConfig?.admirals,
    fleet.admiralId,
    fleet.command?.vices,
    fleet.command?.officers,
    fleet.detachedFrom,
    seatInfo.viceSeats,
    seatInfo.officerSeats,
    ranksCfg.captainPct,
    ranksCfg.vicePct,
    ranksCfg.officerPct,
    transitSet,
    t,
  ]);

  // A big fleet has hundreds of empty seats: list the taken ones and the next few of each rank
  const emptyShown: Partial<Record<FleetRank, number>> = {};
  const shownSeats = officerRows.filter((seat) => {
    if (seat.admiralId) return true;
    const { rank } = parseSeatKey(seat.key);
    emptyShown[rank] = (emptyShown[rank] ?? 0) + 1;
    return emptyShown[rank] <= EMPTY_SEATS_SHOWN;
  });
  const hiddenSeats = officerRows.length - shownSeats.length;

  // GEAR breakdown rows (non-zero ONLY, NO "Lính" line)
  const damagedCount = Array.isArray(fleet.pool.damagedUntil)
    ? fleet.pool.damagedUntil.length
    : 0;
  const restCount = Array.isArray(fleet.pool.restUntil)
    ? fleet.pool.restUntil.length
    : 0;
  const lentEntries = useMemo(() => {
    const map = new Map<string, { sectorId: string; purpose: AutoMissionKind; count: number }>();
    for (const e of allocRow?.lentWhere ?? []) {
      if (e.count <= 0) continue;
      const k = `${e.sectorId}:${e.purpose}`;
      const existing = map.get(k);
      if (existing) {
        existing.count += e.count;
      } else {
        map.set(k, { sectorId: e.sectorId, purpose: e.purpose, count: e.count });
      }
    }
    return Array.from(map.values());
  }, [allocRow?.lentWhere]);

  const freeCount = allocRow ? allocRow.free : row.ready;
  const inBattleCount = allocRow
    ? allocRow.inBattle
    : row.status === 'in_battle'
      ? row.ready
      : 0;
  const lentNowCount = allocRow ? allocRow.lentNow : 0;

  const isEscort = row.group === 'escort';
  const isWaiting = row.group === 'waiting';
  const isPosted = row.group === 'posted';
  const isMovingGroup =
    row.group === 'moving' || row.group === 'joining' || row.group === 'blocked';

  const openActionPicker = (mode: 'leave' | 'dispatch') => {
    setActionError(null);
    if (actionMode === mode) {
      setActionMode('none');
      return;
    }
    const excludeId = mode === 'leave' ? commanderPos : row.locationId;
    const defaultTarget =
      sortedDispatchBases.find((b) => b.id !== excludeId)?.id ??
      sortedDispatchBases[0]?.id ??
      capitalId;
    setTargetBaseId(defaultTarget);
    setTargetRole(row.role === 'reserve' ? 'defend' : row.role);
    setActionMode(mode);
  };

  const handleJoin = () => {
    setActionError(null);
    const res = joinEscort(pilot, [fleet.id], worldDay, adminConfig);
    if (!res.ok) {
      const reason = res.reason ?? res.results.find((r) => !r.ok)?.reason;
      setActionError(formatCmdrError(reason, t));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  const handleConfirmLeave = () => {
    setActionError(null);
    const res = leaveEscort(
      pilot,
      fleet.id,
      targetBaseId,
      targetRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      setActionError(formatCmdrError(res.reason, t, { min: escortMinRequired }));
      return;
    }
    setActionMode('none');
    commitFleetPilotUpdate(res.pilot);
  };

  const handleConfirmDispatch = () => {
    setActionError(null);
    const res = dispatchCommanderFleets(
      pilot,
      [fleet.id],
      targetBaseId,
      targetRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      const reason = res.results.find((r) => !r.ok)?.reason;
      setActionError(formatCmdrError(reason, t, { min: escortMinRequired }));
      return;
    }
    setActionMode('none');
    commitFleetPilotUpdate(res.pilot);
  };

  const handleRecall = () => {
    setActionError(null);
    const res = recallFleet(pilot, fleet.id, worldDay, adminConfig.fleets, {
      source: 'commander',
      adminConfig,
    });
    if (!res.ok) {
      setActionError(formatCmdrError(res.reason, t, { min: escortMinRequired }));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  const managedLine =
    captainResolved && parentFleetName
      ? t('command.cmdr.detail.managedByWithParent', {
          name: captainResolved.name,
          parent: parentFleetName,
        })
      : captainResolved
        ? t('command.cmdr.detail.managedBy', { name: captainResolved.name })
        : parentFleetName
          ? t('command.cmdr.detail.attachedTo', { parent: parentFleetName })
          : null;

  const canBuyGear = isEscort || isWaiting || isPosted;

  return (
    <div data-testid="cmdr-fleet-detail" className="flex flex-col gap-3 min-w-0">
      {/* Header / Identity */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="cmdr-detail-back-btn"
            onClick={onBack}
            className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('command.cmdr.detail.backBtn')}</span>
          </button>
        </div>

        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <FleetEmblem name={row.name} owner="commander" />
          <h2
            data-testid="cmdr-detail-title"
            className="text-base sm:text-lg font-bold text-slate-100 break-words"
          >
            {t('command.cmdr.detail.title', { name: row.name })}
          </h2>
          </div>

          {managedLine && (
            <p
              data-testid="cmdr-detail-managed"
              className="text-xs sm:text-sm text-slate-200 break-words"
            >
              {managedLine}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-300 min-w-0">
            <span className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
              <span>{t('command.cmdr.detail.hqLabel')}</span>
              {capitalId && <BaseLinkChip sectorId={capitalId} />}
            </span>
            <span data-testid="cmdr-detail-role" className="text-sky-200">
              {t('command.cmdr.detail.roleLabel', {
                role: t(`command.fleet.role.${row.role}` as TranslationKey),
              })}
            </span>
            <span className="text-slate-300">
              {t('command.cmdr.detail.flagshipLabel', { name: row.flagshipName })}
            </span>
          </div>
        </div>
      </section>

      {/* ITEM 3 — GEAR status section (non-zero only, no "Lính" line) */}
      <section
        data-testid="cmdr-detail-gear-section"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 min-w-0">
            <Shield className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="break-words">{t('command.cmdr.detail.gearTitle')}</span>
          </h3>
          <span
            data-testid="cmdr-detail-gear-total"
            className="text-xs sm:text-sm font-mono-nums font-bold text-emerald-300 whitespace-nowrap"
          >
            {t('command.cmdr.detail.gearTotalLine', {
              ready: row.ready,
              total: row.total,
              max: maxGear,
            })}
          </span>
        </div>

        <FleetMaxGearEditor key={fleet.id} fleet={fleet} />

        <ul className="space-y-1.5 text-xs text-slate-200 min-w-0">
          {inBattleCount > 0 && (
            <li
              data-testid="cmdr-gear-line-in-battle"
              className="flex flex-wrap items-center gap-1.5 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-rose-200">
                {t('command.cmdr.detail.gearState.inBattle')}:
              </span>
              <span className="font-mono-nums font-bold">{inBattleCount}</span>
              {row.locationId && (
                <>
                  <span className="text-slate-400">·</span>
                  <BaseLinkChip sectorId={row.locationId} />
                </>
              )}
            </li>
          )}

          {freeCount > 0 && isEscort && (
            <li
              data-testid="cmdr-gear-line-escort"
              className="flex flex-wrap items-center gap-1.5 rounded border border-cyan-500/25 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-cyan-200">
                {t('command.cmdr.detail.gearState.escort')}:
              </span>
              <span className="font-mono-nums font-bold">{freeCount}</span>
              {(commanderPos || row.locationId) && (
                <>
                  <span className="text-slate-400">·</span>
                  <BaseLinkChip sectorId={commanderPos || row.locationId} />
                </>
              )}
            </li>
          )}

          {freeCount > 0 && isMovingGroup && (
            <li
              data-testid="cmdr-gear-line-moving"
              className="flex flex-wrap items-center gap-1.5 rounded border border-amber-500/25 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-amber-200">
                {t('command.cmdr.detail.gearState.moving')}:
              </span>
              <span className="font-mono-nums font-bold">{freeCount}</span>
              {row.locationId && <BaseLinkChip sectorId={row.locationId} />}
              {row.targetId && (
                <>
                  <span aria-hidden="true" className="text-slate-500">
                    →
                  </span>
                  <BaseLinkChip sectorId={row.targetId} />
                </>
              )}
              {(() => {
                const etaInfo = getFleetTravelEtaInfo(fleet, worldDay);
                if (etaInfo?.isSecretaryHours) {
                  return (
                    <span
                      data-testid="cmdr-gear-line-moving-sec-eta"
                      className="font-mono-nums text-cyan-200"
                    >
                      (
                      {t('sec.travel.arriveHoursSaved', {
                        hours: etaInfo.remainingHours,
                        saved: etaInfo.savedHours,
                      })}
                      )
                    </span>
                  );
                }
                if (row.daysLeft !== null) {
                  return (
                    <span className="font-mono-nums text-amber-200">
                      ({t('command.cmdr.moving.daysLeft', { days: row.daysLeft })})
                    </span>
                  );
                }
                return null;
              })()}
            </li>
          )}

          {freeCount > 0 && isPosted && (
            <li
              data-testid="cmdr-gear-line-posted"
              className="flex flex-wrap items-center gap-1.5 rounded border border-emerald-500/25 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-emerald-200">
                {t(postedRoleLabelKey(row.role))}:
              </span>
              <span className="font-mono-nums font-bold">{freeCount}</span>
              {row.locationId && (
                <>
                  <span className="text-slate-400">·</span>
                  <BaseLinkChip sectorId={row.locationId} />
                </>
              )}
            </li>
          )}

          {freeCount > 0 && isWaiting && (
            <li
              data-testid="cmdr-gear-line-free"
              className="flex flex-wrap items-center gap-1.5 rounded border border-sky-500/25 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-sky-200">
                {t('command.cmdr.detail.gearState.free')}:
              </span>
              <span className="font-mono-nums font-bold">{freeCount}</span>
              {row.locationId && (
                <>
                  <span className="text-slate-400">·</span>
                  <BaseLinkChip sectorId={row.locationId} />
                </>
              )}
            </li>
          )}

          {lentEntries.map((entry) => (
            <li
              key={`${entry.sectorId}:${entry.purpose}`}
              data-testid={`cmdr-gear-line-lent-${entry.sectorId}-${entry.purpose}`}
              className="flex flex-wrap items-center gap-1.5 rounded border border-indigo-500/30 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-indigo-200">
                {t('command.cmdr.detail.gearState.lent')} ({t(purposeToRoleLabelKey(entry.purpose))}):
              </span>
              <span className="font-mono-nums font-bold">{entry.count}</span>
              <span className="text-slate-400">·</span>
              <BaseLinkChip sectorId={entry.sectorId} />
            </li>
          ))}

          {lentEntries.length === 0 && lentNowCount > 0 && (
            <li
              data-testid="cmdr-gear-line-lent"
              className="flex flex-wrap items-center gap-1.5 rounded border border-indigo-500/30 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-indigo-200">
                {t('command.cmdr.detail.gearState.lent')}:
              </span>
              <span className="font-mono-nums font-bold">{lentNowCount}</span>
            </li>
          )}

          {damagedCount > 0 && (
            <li
              data-testid="cmdr-gear-line-damaged"
              className="flex flex-wrap items-center gap-1.5 rounded border border-amber-500/30 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-amber-200">
                {t('command.cmdr.detail.gearState.damaged')}:
              </span>
              <span className="font-mono-nums font-bold">{damagedCount}</span>
            </li>
          )}

          {restCount > 0 && (
            <li
              data-testid="cmdr-gear-line-rest"
              className="flex flex-wrap items-center gap-1.5 rounded border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 min-w-0"
            >
              <span className="font-semibold text-slate-300">
                {t('command.cmdr.detail.gearState.rest')}:
              </span>
              <span className="font-mono-nums font-bold">{restCount}</span>
            </li>
          )}
        </ul>
      </section>

      {/* UI-PACK-2 ITEM 2 — Blocked-road card & auto open-road switch */}
      <section
        data-testid={fleet.blockedBy ? 'cmdr-blocked-road-card' : 'cmdr-open-road-setting'}
        className={`rounded-lg border p-3.5 space-y-2 text-xs min-w-0 ${
          fleet.blockedBy
            ? 'border-rose-500/50 bg-rose-950/25'
            : 'border-slate-800 bg-slate-900/75'
        }`}
      >
        {fleet.blockedBy && (
          <div className="space-y-1 min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-rose-200 flex flex-wrap items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{t('command.cmdr.blocked.cardTitle')}</span>
              <BaseLinkChip sectorId={fleet.blockedBy} />
            </h3>
            <p className="text-xs text-slate-200" data-testid="cmdr-blocked-road-action-line">
              {!fleet.openRoadOff
                ? t('command.cmdr.blocked.willAttack')
                : t('command.cmdr.blocked.willWait')}
            </p>
          </div>
        )}

        <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
          <div className="min-w-0">
            <div className="font-semibold text-slate-100">
              {t('command.cmdr.blocked.autoOpenSwitch')}
            </div>
            <div className="text-[11px] text-slate-400">
              {t('command.cmdr.blocked.autoOpenHint')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="cmdr-open-road-switch"
            checked={!fleet.openRoadOff}
            onChange={(e) => {
              const res = setCommanderFleetOpenRoadOff(
                pilot,
                fleet.id,
                !e.target.checked,
                adminConfig.fleets
              );
              if (res.ok) commitFleetPilotUpdate(res.pilot);
            }}
            className="w-5 h-5 accent-amber-400 shrink-0 cursor-pointer"
          />
        </label>
      </section>

      {/* CMDR-AUTO-3 ITEM 3 — Current Task Force / mission details */}
      {taskForceView && (
        <section
          data-testid="cmdr-detail-task-force-section"
          className="rounded-lg border border-sky-500/40 bg-slate-900/75 p-3.5 space-y-2 text-xs min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-sky-200 break-words min-w-0">
              {t('command.cmdr.taskForce.detailTitle')}: {taskForceView.name}
            </h3>
            <span
              data-testid="cmdr-detail-tf-assigned-by"
              className="inline-flex items-center px-2 py-0.5 rounded border border-slate-700 bg-slate-950/70 text-[11px] font-semibold text-slate-200 shrink-0"
            >
              {t('command.cmdr.taskForce.assignedByLabel', {
                who: t(
                  `command.cmdr.taskForce.assignedBy.${taskForceView.assignedBy}` as TranslationKey
                ),
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-200 min-w-0">
            <span data-testid="cmdr-detail-tf-mission">
              <span className="text-slate-400">
                {t('command.cmdr.taskForce.missionLabel')}:{' '}
              </span>
              <span className="font-semibold text-sky-100">
                {taskForceView.mission
                  ? t(
                      `command.cmdr.taskForce.mission.${taskForceView.mission}` as TranslationKey
                    )
                  : t(`command.fleet.role.${taskForceView.role}` as TranslationKey)}
              </span>
            </span>
            <span data-testid="cmdr-detail-tf-days" className="font-mono-nums">
              <span className="text-slate-400">
                {t('command.cmdr.taskForce.durationLabel')}:{' '}
              </span>
              <span className="font-semibold">
                {taskForceView.days === null
                  ? t('command.cmdr.taskForce.daysUnlimited')
                  : t('command.cmdr.taskForce.daysLeft', {
                      days: taskForceView.daysLeft ?? taskForceView.days,
                    })}
              </span>
            </span>
          </div>

          {taskForceMember?.currentSectorId && (
            <div
              data-testid="cmdr-detail-tf-place"
              className="flex flex-wrap items-center gap-1.5 min-w-0"
            >
              <span className="text-slate-400">
                {t('command.cmdr.taskForce.currentPlaceLabel')}:
              </span>
              <BaseLinkChip sectorId={taskForceMember.currentSectorId} />
              {taskForceMember.targetSectorId && (
                <>
                  <span aria-hidden="true" className="text-slate-500">
                    →
                  </span>
                  <BaseLinkChip sectorId={taskForceMember.targetSectorId} />
                </>
              )}
            </div>
          )}

          <div
            data-testid="cmdr-detail-tf-list"
            className="flex flex-wrap items-center gap-1.5 min-w-0"
          >
            <span className="text-slate-400">
              {taskForceView.mission === 'trade'
                ? `${t('command.cmdr.taskForce.assignedRoutesLabel')}:`
                : `${t('command.cmdr.taskForce.assignedBasesLabel')}:`}
            </span>
            {taskForceView.mission === 'border' ? (
              taskForceView.assignedBases.length > 0 ? (
                taskForceView.assignedBases.map((bid) => (
                  <BaseLinkChip key={bid} sectorId={bid} />
                ))
              ) : (
                <span className="text-slate-200">
                  {t('command.cmdr.taskForce.leaveEmptyAuto')}
                </span>
              )
            ) : taskForceView.mission === 'trade' ? (
              taskForceView.assignedRoutes.length > 0 ? (
                taskForceView.assignedRoutes.map((r) => (
                  <span
                    key={`${r.a}|${r.b}`}
                    className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950/70 text-slate-200 text-[11px]"
                  >
                    {safeGetSectorDisplayName(lang, r.a)} –{' '}
                    {safeGetSectorDisplayName(lang, r.b)}
                  </span>
                ))
              ) : (
                <span className="text-slate-200">
                  {t('command.cmdr.taskForce.leaveEmptyAuto')}
                </span>
              )
            ) : taskForceView.targetSectorId ? (
              <BaseLinkChip sectorId={taskForceView.targetSectorId} />
            ) : (
              <span className="text-slate-300">—</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-tf-reassign-btn"
              onClick={() => {
                const draft: TaskForceDispatchDraft = {
                  mission: taskForceView.mission,
                  targetSectorId: taskForceView.targetSectorId || undefined,
                  assignedBases: taskForceView.assignedBases,
                  assignedRoutes: taskForceView.assignedRoutes,
                  members: taskForceView.members.map((m) => ({
                    fleetId: m.fleetId,
                    gear: m.readyGear > 0 ? m.readyGear : m.totalGear,
                  })),
                  leaderId: taskForceView.leaderId,
                  days: taskForceView.days,
                  name: taskForceView.name,
                  role: taskForceView.role,
                  replaceTaskForceId: taskForceView.id,
                };
                if (onOpenDispatch) {
                  onOpenDispatch(draft);
                } else {
                  openTaskForceDispatch(draft);
                }
              }}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-semibold text-sky-100 cursor-pointer"
            ><BtnIcon n="move" gap />
              {t('command.cmdr.taskForce.reassignBtn')}
            </button>
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-tf-recall-btn"
              onClick={() => {
                setActionError(null);
                const res = recallTaskForce(pilot, taskForceView.id, {
                  currentDay: worldDay,
                  adminConfig,
                });
                if (res.ok) {
                  commitFleetPilotUpdate(res.pilot);
                }
              }}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer"
            ><BtnIcon n="recall" gap />
              {t('command.cmdr.taskForce.recallBtn')}
            </button>
          </div>
        </section>
      )}

      {/* CMDR-SELF-2 ITEM 1 — Self-fight ("Tự đánh") block */}
      <section
        data-testid="cmdr-detail-self-fight-section"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 min-w-0">
            <Swords className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{t('command.cmdr.selfFight.title')}</span>
          </h3>
          <button
            type="button"
            data-testid="cmdr-self-fight-toggle"
            aria-pressed={!selfFightView.config.off}
            aria-label={t('command.cmdr.selfFight.switchAria')}
            onClick={handleToggleSelfFight}
            className={`min-h-[44px] md:min-h-[32px] px-3.5 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              !selfFightView.config.off
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {!selfFightView.config.off
              ? t('command.cmdr.selfFight.on')
              : t('command.cmdr.selfFight.off')}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-slate-300 shrink-0">
            {t('command.cmdr.selfFight.targetLabel')}
          </span>

          {/* Desktop: three choices side by side */}
          <div
            role="group"
            aria-label={t('command.cmdr.selfFight.targetLabel')}
            className="hidden sm:flex sm:flex-wrap items-center gap-1.5 min-w-0"
          >
            {selfFightModes.map((mode) => {
              const active = selfFightView.config.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  data-testid={`cmdr-self-fight-mode-${mode}`}
                  aria-pressed={active}
                  onClick={() => handleSelfFightModeChange(mode)}
                  className={`min-h-[32px] px-3 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:text-slate-100 hover:border-slate-600'
                  }`}
                >
                  {t(`command.cmdr.selfFight.mode.${mode}` as TranslationKey)}
                </button>
              );
            })}
          </div>

          {/* Phone (390px): dropdown target selector */}
          <select
            data-testid="cmdr-self-fight-mode-select"
            aria-label={t('command.cmdr.selfFight.targetLabel')}
            value={selfFightView.config.mode}
            onChange={(e) =>
              handleSelfFightModeChange(e.target.value as FleetSelfFightMode)
            }
            className="sm:hidden w-full min-h-[44px] rounded border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
          >
            {selfFightModes.map((mode) => (
              <option key={mode} value={mode}>
                {t(`command.cmdr.selfFight.mode.${mode}` as TranslationKey)}
              </option>
            ))}
          </select>

          {selfFightView.config.mode === 'base' && (
            <select
              data-testid="cmdr-self-fight-base-select"
              aria-label={t('command.cmdr.selfFight.baseSelectLabel')}
              value={
                selfFightView.config.sectorId &&
                sortedDispatchBases.some(
                  (b) => b.id === selfFightView.config.sectorId
                )
                  ? selfFightView.config.sectorId
                  : effectiveSelfBaseId
              }
              onChange={(e) => handleSelfFightBaseChange(e.target.value)}
              className="w-full sm:w-auto sm:min-w-[200px] min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
            >
              {sortedDispatchBases.length === 0 ? (
                <option value="">
                  {t('command.cmdr.selfFight.baseSelectPlaceholder')}
                </option>
              ) : (
                sortedDispatchBases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {renderDispatchOptionLabel(b)}
                  </option>
                ))
              )}
            </select>
          )}
        </div>

        <p
          data-testid="cmdr-self-fight-status"
          className="text-xs text-slate-200 break-words"
        >
          {selfFightStatusText}
        </p>

        <div className="space-y-1 pt-1.5 border-t border-slate-800/80 text-xs font-mono-nums min-w-0">
          <p
            data-testid="cmdr-self-fight-month-summary"
            className="text-slate-200 break-words"
          >
            {t('command.cmdr.selfFight.monthSummary', {
              battles: selfFightView.monthStats.battles.toLocaleString(locale),
              cr: selfFightView.monthStats.cr.toLocaleString(locale),
              wp: selfFightView.monthStats.wp.toLocaleString(locale),
              exp: selfFightView.monthStats.exp.toLocaleString(locale),
            })}
          </p>
          <p
            data-testid="cmdr-self-fight-profit-line"
            className={`break-words ${
              selfFightIsProfit ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {t(
              selfFightIsProfit
                ? 'command.cmdr.selfFight.upkeepProfit'
                : 'command.cmdr.selfFight.upkeepLoss',
              {
                upkeep: selfFightUpkeepText,
                amount: selfFightProfitAbs,
              }
            )}
          </p>
        </div>
      </section>

      {/* ITEM 4 — Officers section (filled rows open detail dialog; empty rows stay non-tappable) */}
      <section
        data-testid="cmdr-detail-officers-section"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5">
          <Users className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>{t('command.cmdr.detail.officersTitle')}</span>
        </h3>

        {/* SEC-ALL B2 — Fleet secretary summary line */}
        {(() => {
          const secCfg = sanitizeSecretariesConfig(adminConfig?.secretaries);
          if (!secCfg.switchOn) return null;
          const activeSec = getHighestActiveSecretaryForFleet(
            pilot,
            fleet,
            adminConfig,
            worldDay
          );
          if (activeSec) {
            const secAdm = resolveAdmiralById(
              pilot,
              activeSec.assignment.admiralId,
              adminConfig.admirals
            );
            return (
              <div
                data-testid="cmdr-detail-secretary-line"
                className="rounded border border-cyan-500/35 bg-cyan-950/25 px-2.5 py-2 text-xs text-cyan-100 flex items-start gap-2 min-w-0"
              >
                <Award className="w-4 h-4 shrink-0 text-cyan-300 mt-0.5" aria-hidden="true" />
                <span className="break-words">
                  {t('sec.fleetSummary.active', {
                    name: secAdm
                      ? formatAdmiralDisplayName(secAdm, lang)
                      : activeSec.assignment.admiralId,
                    level: getSecretaryLevelDisplayName(activeSec.levelDef, lang),
                    posting: t(
                      `sec.posting.${activeSec.assignment.posting}` as 'sec.posting.with_fleet'
                    ),
                    speedPct: activeSec.levelDef.speedPct,
                    minSavedHours: activeSec.levelDef.minSavedHours,
                    buffEffectPct: activeSec.levelDef.buffEffectPct,
                    statPct: activeSec.levelDef.statPct,
                  })}
                </span>
              </div>
            );
          }
          // Check if any officer on this fleet is a secretary at HQ or with commander
          const anyOnFleet = officerRows
            .map((r) => (r.admiralId ? getSecretaryAssignment(pilot, r.admiralId) : null))
            .find((a): a is NonNullable<typeof a> => Boolean(a));
          if (anyOnFleet) {
            const lvl = getSecretaryLevelDef(anyOnFleet.levelId, secCfg);
            const secAdm = resolveAdmiralById(
              pilot,
              anyOnFleet.admiralId,
              adminConfig.admirals
            );
            return (
              <div
                data-testid="cmdr-detail-secretary-line"
                className="rounded border border-slate-700 bg-slate-950/60 px-2.5 py-2 text-xs text-slate-300 flex items-start gap-2 min-w-0"
              >
                <Award className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" aria-hidden="true" />
                <span className="break-words">
                  {t('sec.fleetSummary.inactive', {
                    name: secAdm
                      ? formatAdmiralDisplayName(secAdm, lang)
                      : anyOnFleet.admiralId,
                    level: getSecretaryLevelDisplayName(lvl, lang),
                    posting: t(
                      `sec.posting.${anyOnFleet.posting}` as 'sec.posting.with_fleet'
                    ),
                  })}
                </span>
              </div>
            );
          }
          return (
            <div
              data-testid="cmdr-detail-secretary-line"
              className="rounded border border-slate-800 bg-slate-950/50 px-2.5 py-1.5 text-xs text-slate-400 flex items-center gap-1.5 min-w-0"
            >
              <Award className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>{t('sec.fleetSummary.none')}</span>
            </div>
          );
        })()}

        <div className="space-y-2 min-w-0">
          {shownSeats.map((seat) => {
            const isOpenable = Boolean(seat.admiralId && seat.resolved);
            const seatSec =
              seat.admiralId && sanitizeSecretariesConfig(adminConfig?.secretaries).switchOn
                ? getSecretaryAssignment(pilot, seat.admiralId)
                : null;
            const seatSecLevel = seatSec
              ? getSecretaryLevelDef(seatSec.levelId, adminConfig?.secretaries)
              : null;
            const seatHeader = (
              <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-xs font-bold text-amber-200 shrink-0">
                    {seat.rankLabel}
                  </span>
                  {seatSec && seatSecLevel && (
                    <span
                      data-testid={`cmdr-officer-sec-badge-${seat.key}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-cyan-500/50 bg-cyan-950/50 text-[11px] font-semibold text-cyan-100"
                    >
                      <Award className="w-3 h-3 shrink-0 text-cyan-300" aria-hidden="true" />
                      <span>
                        {getSecretaryLevelDisplayName(seatSecLevel, lang)} ·{' '}
                        {t(
                          `sec.posting.${seatSec.posting}` as 'sec.posting.with_fleet'
                        )}
                      </span>
                    </span>
                  )}
                </div>
                {seat.admiralId && !seat.inTransit && seat.resolved && (
                  <span className="text-[11px] font-mono-nums text-slate-400">
                    {t('command.cmdr.detail.rankScaleNote', { pct: seat.rankPct })}
                  </span>
                )}
              </div>
            );

            if (!isOpenable) {
              return (
                <div
                  key={seat.key}
                  data-testid={`cmdr-officer-row-${seat.key}`}
                  className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 min-w-0"
                >
                  {seatHeader}
                  {!seat.admiralId ? (
                    <>
                      <p className="text-xs text-slate-400">
                        {t('command.cmdr.detail.emptySeat')}
                      </p>
                      <EmptySeatPicker
                        fleet={fleet}
                        {...parseSeatKey(seat.key)}
                      />
                    </>
                  ) : (
                    <p className="text-xs text-slate-300 break-words">{seat.admiralId}</p>
                  )}
                </div>
              );
            }

            const resolved = seat.resolved!;
            return (
              <button
                key={seat.key}
                type="button"
                data-testid={`cmdr-officer-row-${seat.key}`}
                aria-label={t('command.cmdr.detail.openOfficerAria', {
                  rank: seat.rankLabel,
                  name: resolved.name,
                })}
                onClick={() => setSelectedOfficerKey(seat.key)}
                className="w-full min-h-[44px] text-left rounded border border-slate-800 bg-slate-950/60 hover:bg-slate-900/90 hover:border-slate-700 p-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer min-w-0"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  {seatHeader}
                  {seat.inTransit ? (
                    <p className="text-xs text-amber-200 break-words">
                      {formatAdmiralDisplayName(resolved, lang)} ·{' '}
                      {t('command.fleet.inTransit')}
                    </p>
                  ) : (
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-100 break-words">
                        {formatAdmiralDisplayName(resolved, lang)}
                      </p>
                      {seat.inactiveOfficerOnMain ? (
                        <p className="text-xs text-slate-400 break-words">
                          {t('command.cmdr.detail.officerDetachmentOnly', {
                            pct: seat.rankPct,
                          })}
                        </p>
                      ) : resolved.classDef.effects.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          {t('command.cmdr.detail.noEffects')}
                        </p>
                      ) : (
                        <ul className="space-y-1 min-w-0">
                          {resolved.classDef.effects.map((eff, i) => {
                            const scaledEff = scaleEffectForRank(eff, seat.rankPct);
                            const scaledVal = getScaledEffectValue(scaledEff, resolved);
                            const good = isBeneficialEffect(eff.key, scaledVal);
                            const text = formatAdmiralEffectText(
                              scaledEff,
                              resolved,
                              lang
                            );
                            return (
                              <li
                                key={`${seat.key}-eff-${i}`}
                                className={`text-xs flex items-start gap-1.5 min-w-0 break-words ${
                                  good ? 'text-emerald-300' : 'text-rose-300'
                                }`}
                              >
                                {good ? (
                                  <ArrowUp
                                    className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400"
                                    aria-label={t('command.cmdr.detail.buffUp')}
                                  />
                                ) : (
                                  <ArrowDown
                                    className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400"
                                    aria-label={t('command.cmdr.detail.buffDown')}
                                  />
                                )}
                                <span className="min-w-0 break-words">{text}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
                <ChevronRight
                  className="w-4 h-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
              </button>
            );
          })}
          {hiddenSeats > 0 && (
            <p data-testid="cmdr-hidden-seats" className="text-xs text-slate-400">
              {t('command.cmdr.seat.hidden', { count: hiddenSeats })}
            </p>
          )}
        </div>
      </section>

      {/* FLEET-LOG-2 ITEM 3 — Battles of this fleet (last 5 rows) */}
      <section
        data-testid="cmdr-detail-battle-log-section"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <h3 className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5 min-w-0">
            <ScrollText
              className="w-4 h-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <span className="break-words">
              {t('command.cmdr.battleLog.fleetTitle')}
            </span>
          </h3>
          {onOpenBattleLog && (
            <button data-tone="see"
              type="button"
              data-testid="cmdr-detail-battle-log-all-btn"
              onClick={() => onOpenBattleLog(fleet.id)}
              className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-semibold text-sky-100 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="see" gap />
              {t('command.cmdr.battleLog.viewAll')}
            </button>
          )}
        </div>

        {recentFleetBattles.length === 0 ? (
          <p
            data-testid="cmdr-detail-battle-log-empty"
            className="text-xs text-slate-400"
          >
            {t('command.cmdr.battleLog.emptyFleet')}
          </p>
        ) : (
          <>
            <div className="hidden md:block">
              <BattleLogTable
                rows={recentFleetBattles}
                testIdPrefix="cmdr-detail-battle-row"
              />
            </div>
            <div className="md:hidden">
              <BattleLogCardList
                rows={recentFleetBattles}
                testIdPrefix="cmdr-detail-battle-card"
              />
            </div>
          </>
        )}
      </section>

      {/* ITEM 5 — Status-appropriate actions */}
      <section
        data-testid="cmdr-detail-actions-section"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold text-slate-100">
          {t('command.cmdr.detail.actionsTitle')}
        </h3>

        {actionError && (
          <p
            data-testid="cmdr-detail-error"
            className="text-xs text-rose-300 flex items-center gap-1.5 break-words"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {canBuyGear && (
            <button data-tone="buy"
              type="button"
              data-testid="cmdr-detail-buy-btn"
              onClick={() => onOpenBuyGear(fleet.id)}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.buyGearBtn')}</span>
            </button>
          )}

          {isWaiting && (
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-join-btn"
              onClick={handleJoin}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="move" gap />
              {t('command.cmdr.waiting.joinBtn')}
            </button>
          )}

          {isEscort && (
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-leave-btn"
              onClick={() => openActionPicker('leave')}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="move" gap />
              {t('command.cmdr.escort.leaveBtn')}
            </button>
          )}

          {(isWaiting || isPosted) && (
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-dispatch-btn"
              onClick={() => openActionPicker('dispatch')}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.detail.dispatchBtn')}</span>
            </button>
          )}

          {isMovingGroup && (
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-recall-btn"
              onClick={handleRecall}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CornerDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.moving.recallBtn')}</span>
            </button>
          )}

          {isPosted && (
            <button
              type="button"
              data-testid="cmdr-detail-return-btn"
              onClick={handleRecall}
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CornerDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.posted.returnCapitalBtn')}</span>
            </button>
          )}
        </div>

        {(actionMode === 'leave' || actionMode === 'dispatch') && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 min-w-0">
            <select
              data-testid="cmdr-detail-target-select"
              value={targetBaseId}
              onChange={(e) => setTargetBaseId(e.target.value)}
              className="flex-1 min-w-[140px] min-h-[44px] md:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
            >
              {sortedDispatchBases.map((b) => (
                <option key={b.id} value={b.id}>
                  {renderDispatchOptionLabel(b)}
                </option>
              ))}
            </select>
            <select
              data-testid="cmdr-detail-role-select"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as FleetRole)}
              className="min-h-[44px] md:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
            >
              {FLEET_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`command.fleet.role.${r}` as TranslationKey)}
                </option>
              ))}
            </select>
            <button data-tone="move"
              type="button"
              data-testid="cmdr-detail-confirm-action-btn"
              onClick={
                actionMode === 'leave' ? handleConfirmLeave : handleConfirmDispatch
              }
              className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="move" gap />
              {actionMode === 'leave'
                ? t('command.cmdr.escort.leaveConfirm')
                : t('common.confirm')}
            </button>
          </div>
        )}
      </section>

      {selectedOfficerKey && (() => {
        const seat = officerRows.find((s) => s.key === selectedOfficerKey);
        if (!seat || !seat.resolved) return null;
        const { rank: seatRank, seat: seatIndex } = parseSeatKey(seat.key);
        return (
          <CommandCmdrOfficerDialog
            resolved={seat.resolved}
            rankLabel={seat.rankLabel}
            rankPct={seat.rankPct}
            isOfficerSeat={seat.isOfficer}
            inactiveOfficerOnMain={seat.inactiveOfficerOnMain}
            inTransit={seat.inTransit}
            pilot={pilot}
            adminConfig={adminConfig}
            fleet={fleet}
            seatRank={seatRank}
            seatIndex={seatIndex}
            onClose={() => setSelectedOfficerKey(null)}
          />
        );
      })()}
    </div>
  );
}
