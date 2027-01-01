import { BtnIcon } from '../BtnIcon';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getMapNodes } from '../../data/maps';
import { getBaseSiege, sanitizeBaseSiegeConfig } from '../../engine/baseSiege';
import {
  createFleet,
  getCapitalPoolView,
  getNationalFleets,
  orderMove,
  sanitizeFleetsConfig,
  setRole,
} from '../../engine/fleets';
import {
  FORCE_COMMIT_GROUPS,
  getBaseGroupPool,
} from '../../engine/forceCommit';
import { getGroupReadiness } from '../../engine/gearRecovery';
import { computeRoute, moveBaseGear } from '../../engine/travel';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  FleetRole,
  ForceCommitGroupId,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { BaseAidDialog } from '../command/BaseAidDialog';
import { safeGetSectorDisplayName } from '../command/BaseLinkChip';
import {
  commitFleetPilotUpdate,
  FLEET_ROLES,
  pickRandomSuggestedFleetName,
} from '../command/fleetUiHelpers';
import { TakeoverStatusLine } from './TakeoverStatusLine';

function ActionModal({
  title,
  testId,
  onClose,
  children,
}: {
  title: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[min(520px,92vw)] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700/80 bg-[#0E1521] shadow-2xl overflow-hidden min-w-0"
      >
        <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-slate-100 truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}

type ActiveActionModal =
  | null
  | 'move_gear'
  | 'repair'
  | 'call_fleet'
  | 'reserve_fleet'
  | 'aid';

export interface BaseActionsSectionProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onFocusOps?: () => void;
}

export function BaseActionsSection({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
  onFocusOps,
}: BaseActionsSectionProps) {
  const { lang, t } = useI18n();
  const recruitGarrison = useGameStore((s) => s.recruitGarrison);
  const repairBase = useGameStore((s) => s.repairBase);
  const repairBaseHp = useGameStore((s) => s.repairBaseHp);
  const repairBaseShield = useGameStore((s) => s.repairBaseShield);

  const [activeModal, setActiveModal] = useState<ActiveActionModal>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Move GEAR dialog state
  const alliedOtherBases = useMemo(
    () =>
      getMapNodes().filter(
        (n) =>
          n.id !== sector.id && pilot.baseStates[n.id]?.faction === 'allied'
      ),
    [pilot.baseStates, sector.id]
  );
  const [moveTargetId, setMoveTargetId] = useState<string>(
    () => alliedOtherBases[0]?.id ?? ''
  );
  const [moveGroup, setMoveGroup] = useState<ForceCommitGroupId>('garrison');
  const [moveCount, setMoveCount] = useState<string>('1');
  const [moveError, setMoveError] = useState<string | null>(null);

  // Call Fleet dialog state
  const callableFleets = useMemo(
    () =>
      getNationalFleets(pilot.fleets?.ally).filter(
        (f) => !(f.locationId === sector.id && f.status === 'at_base')
      ),
    [pilot.fleets?.ally, sector.id]
  );
  const [callFleetId, setCallFleetId] = useState<string>(
    () => callableFleets[0]?.id ?? ''
  );
  const [callRole, setCallRole] = useState<FleetRole>('defend');
  const [callError, setCallError] = useState<string | null>(null);

  // Reserve Fleet dialog state
  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const capitalPool = useMemo(
    () => getCapitalPoolView(pilot, 'ally', adminConfig),
    [pilot, adminConfig]
  );
  const [reserveName, setReserveName] = useState<string>(() =>
    pickRandomSuggestedFleetName(pilot, fleetsCfg)
  );
  const [reserveFlagship, setReserveFlagship] = useState<string>(
    () => fleetsCfg.flagships[0]?.id ?? 'cruiser'
  );
  const [reserveCount, setReserveCount] = useState<string>('10');
  const [reserveRole, setReserveRole] = useState<FleetRole>('defend');
  const [reserveError, setReserveError] = useState<string | null>(null);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const baseName = getSectorName(lang, sector.id);

  // Keep selections synced when opening modals
  const openMoveGearModal = () => {
    setMoveTargetId(alliedOtherBases[0]?.id ?? '');
    setMoveGroup('garrison');
    setMoveCount('1');
    setMoveError(null);
    setActiveModal('move_gear');
  };

  const openCallFleetModal = () => {
    setCallFleetId(callableFleets[0]?.id ?? '');
    setCallRole('defend');
    setCallError(null);
    setActiveModal('call_fleet');
  };

  const openReserveFleetModal = () => {
    const cap =
      fleetsCfg.flagships.find((f) => f.id === (fleetsCfg.flagships[0]?.id ?? 'cruiser'))
        ?.gearCap ?? 20;
    const avail = Math.max(0, capitalPool.reserve);
    setReserveName(pickRandomSuggestedFleetName(pilot, fleetsCfg));
    setReserveFlagship(fleetsCfg.flagships[0]?.id ?? 'cruiser');
    setReserveCount(String(Math.min(avail, cap, 20)));
    setReserveRole('defend');
    setReserveError(null);
    setActiveModal('reserve_fleet');
  };

  const handleSupportMissionClick = () => {
    onFocusOps?.();
    const count = (life.missions ?? []).length;
    setFeedback({
      ok: true,
      text:
        count > 0
          ? t('baseScreen.missions.headerCount', { count, max: 3 })
          : t('baseScreen.missions.empty'),
    });
  };

  const handleHireGarrisonClick = () => {
    const res = recruitGarrison(sector.id, 'base');
    if (res.ok) {
      setFeedback({ ok: true, text: t('baseScreen.forces.resultRecruitOk') });
    } else {
      const text =
        res.reason === 'cap_reached'
          ? t('baseScreen.forces.reasonCapReached')
          : res.reason === 'no_crew'
            ? t('baseScreen.forces.reasonNoCrew', { need: 1 })
            : res.reason === 'switch_off'
              ? t('baseScreen.forces.reasonSwitchOff')
              : t('baseScreen.forces.reasonNoMoneyBase');
      setFeedback({ ok: false, text });
    }
  };

  const selectedGroupReady = getGroupReadiness(getBaseGroupPool(life, moveGroup), {
    currentDay: worldDay,
  }).ready;
  const moveRoute = useMemo(() => {
    if (activeModal !== 'move_gear' || !moveTargetId) return null;
    return computeRoute(
      pilot,
      'ally',
      sector.id,
      moveTargetId,
      null,
      adminConfig
    );
  }, [activeModal, moveTargetId, pilot, sector.id, adminConfig]);

  const handleConfirmMoveGear = () => {
    const qty = Math.max(1, Math.floor(Number(moveCount) || 0));
    const res = moveBaseGear(
      pilot,
      sector.id,
      moveTargetId,
      moveGroup,
      qty,
      worldDay,
      adminConfig
    );
    if (!res.ok) {
      setMoveError(
        t('baseScreen.v2.actions.moveGearFail', {
          reason: res.reason ?? 'error',
        })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    const days = moveRoute?.totalDays ?? 0;
    setFeedback({
      ok: true,
      text: t('baseScreen.v2.actions.moveGearSuccess', {
        count: qty,
        target: safeGetSectorDisplayName(lang, moveTargetId),
        days,
      }),
    });
    setActiveModal(null);
  };

  const selectedCallFleet =
    callableFleets.find((f) => f.id === callFleetId) ?? callableFleets[0];
  const callRoute = useMemo(() => {
    if (activeModal !== 'call_fleet' || !selectedCallFleet) return null;
    return computeRoute(
      pilot,
      'ally',
      selectedCallFleet.locationId,
      sector.id,
      selectedCallFleet,
      adminConfig
    );
  }, [activeModal, selectedCallFleet, pilot, sector.id, adminConfig]);

  const handleConfirmCallFleet = () => {
    if (!selectedCallFleet) return;
    const res = orderMove(
      pilot,
      selectedCallFleet.id,
      sector.id,
      callRole,
      worldDay,
      adminConfig.fleets,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      setCallError(
        t('baseScreen.v2.actions.callFleetFail', {
          reason: res.reason ?? 'error',
        })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    setFeedback({
      ok: true,
      text: t('baseScreen.v2.actions.callFleetSuccess', {
        fleet: selectedCallFleet.name,
        base: baseName,
      }),
    });
    setActiveModal(null);
  };

  const chosenFlagship =
    fleetsCfg.flagships.find((f) => f.id === reserveFlagship) ??
    fleetsCfg.flagships[0];
  const reserveMax = Math.min(
    Math.max(0, capitalPool.reserve),
    chosenFlagship?.gearCap ?? 20
  );
  const reserveRoute = useMemo(() => {
    if (
      activeModal !== 'reserve_fleet' ||
      !capitalPool.capitalId ||
      capitalPool.capitalId === sector.id
    ) {
      return null;
    }
    return computeRoute(
      pilot,
      'ally',
      capitalPool.capitalId,
      sector.id,
      { flagship: reserveFlagship },
      adminConfig
    );
  }, [
    activeModal,
    capitalPool.capitalId,
    sector.id,
    pilot,
    reserveFlagship,
    adminConfig,
  ]);

  const handleConfirmReserveFleet = () => {
    const qty = Math.max(
      1,
      Math.min(reserveMax, Math.floor(Number(reserveCount) || 0))
    );
    const created = createFleet(
      pilot,
      'ally',
      {
        name: reserveName.trim() || undefined,
        flagship: reserveFlagship,
        gearFromReserve: qty,
        adminConfig,
        autoAssignAdmiral: true,
      },
      adminConfig.fleets
    );
    if (!created.ok || !created.fleet) {
      setReserveError(
        t('baseScreen.v2.actions.reserveFail', {
          reason: created.reason ?? 'error',
        })
      );
      return;
    }

    let nextPilot = created.pilot;
    if (created.fleet.locationId !== sector.id) {
      const moved = orderMove(
        nextPilot,
        created.fleet.id,
        sector.id,
        reserveRole,
        worldDay,
        adminConfig.fleets,
        { source: 'commander', adminConfig }
      );
      if (moved.ok) {
        nextPilot = moved.pilot;
      }
    } else if (reserveRole !== created.fleet.role) {
      const roleRes = setRole(
        nextPilot,
        created.fleet.id,
        reserveRole,
        worldDay,
        adminConfig.fleets
      );
      if (roleRes.ok) {
        nextPilot = roleRes.pilot;
      }
    }

    commitFleetPilotUpdate(nextPilot);
    setFeedback({
      ok: true,
      text: t('baseScreen.v2.actions.reserveSuccess', {
        fleet: created.fleet.name,
        count: qty,
        base: baseName,
      }),
    });
    setActiveModal(null);
  };

  const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);
  const siege = getBaseSiege(baseState, sector.baseType, siegeCfg);
  const needsHpRepair = siege.hp < siege.maxHp;
  const needsShieldRepair = siege.shield < siege.maxShield;
  const needsBaseRepair = baseState.status === 'damaged';

  const btnCls =
    'min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors';

  return (
    <div data-testid="base-actions-section" className="space-y-3.5 min-w-0">
      {feedback && (
        <div
          data-testid="base-actions-feedback"
          className={`rounded border px-3 py-2 text-xs font-medium break-words ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Hành động căn cứ */}
      <div
        data-testid="base-actions-local-group"
        className="space-y-2 min-w-0"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('baseScreen.v2.actions.baseHeading')}
        </h3>
        <div className="flex flex-wrap gap-2 min-w-0">
          <button data-tone="attack"
            type="button"
            data-testid="base-action-support-mission"
            onClick={handleSupportMissionClick}
            className={`${btnCls} border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-100`}
          ><BtnIcon n="attack" gap />
            {t('baseScreen.v2.actions.supportMission')}
          </button>
          <button data-tone="buy"
            type="button"
            data-testid="base-action-hire-garrison"
            onClick={handleHireGarrisonClick}
            className={`${btnCls} border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100`}
          ><BtnIcon n="buy" gap />
            {t('baseScreen.v2.actions.hireGarrison')}
          </button>
          <button data-tone="move"
            type="button"
            data-testid="base-action-move-gear"
            onClick={openMoveGearModal}
            className={`${btnCls} border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100`}
          ><BtnIcon n="move" gap />
            {t('baseScreen.v2.actions.moveGear')}
          </button>
          <button data-tone="grow"
            type="button"
            data-testid="base-action-repair"
            onClick={() => setActiveModal('repair')}
            className={`${btnCls} border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-100`}
          ><BtnIcon n="repair" gap />
            {t('baseScreen.v2.actions.repair')}
          </button>
        </div>
      </div>

      {/* Hành động quốc gia */}
      <div
        data-testid="base-actions-nation-group"
        className="space-y-2 pt-2 border-t border-slate-800/80 min-w-0"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('baseScreen.v2.actions.nationHeading')}
        </h3>
        <div className="flex flex-wrap gap-2 min-w-0">
          <button data-tone="move"
            type="button"
            data-testid="base-action-call-fleet"
            onClick={openCallFleetModal}
            className={`${btnCls} border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100`}
          ><BtnIcon n="move" gap />
            {t('baseScreen.v2.actions.callFleet')}
          </button>
          <button data-tone="move"
            type="button"
            data-testid="base-action-reserve-fleet"
            onClick={openReserveFleetModal}
            className={`${btnCls} border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-100`}
          ><BtnIcon n="move" gap />
            {t('baseScreen.v2.actions.reserveFleet')}
          </button>
          <button data-tone="buy"
            type="button"
            data-testid="base-action-mercenary"
            disabled
            aria-disabled="true"
            className={`${btnCls} border-slate-700 bg-slate-900/70 text-slate-400 opacity-60 cursor-not-allowed`}
          ><BtnIcon n="buy" gap />
            <span>{t('baseScreen.v2.actions.mercenary')}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 text-slate-400">
              {t('baseScreen.v2.actions.comingSoon')}
            </span>
          </button>
          <button data-tone="move"
            type="button"
            data-testid="base-action-emergency-aid"
            onClick={() => setActiveModal('aid')}
            className={`${btnCls} border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100`}
          ><BtnIcon n="move" gap />
            {t('baseScreen.v2.actions.emergencyAid')}
          </button>
        </div>
      </div>

      {/* Modal 1: Điều quân (moveBaseGear) */}
      {activeModal === 'move_gear' && (
        <ActionModal
          title={t('baseScreen.v2.actions.moveGearTitle', { base: baseName })}
          testId="base-move-gear-dialog"
          onClose={() => setActiveModal(null)}
        >
          {alliedOtherBases.length === 0 ? (
            <p className="text-xs text-slate-300">
              {t('baseScreen.v2.actions.moveGearNoRoute')}
            </p>
          ) : (
            <div className="space-y-3 text-xs sm:text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.moveGearTarget')}
                </span>
                <select
                  data-testid="move-gear-target-select"
                  value={moveTargetId}
                  onChange={(e) => {
                    setMoveTargetId(e.target.value);
                    setMoveError(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {alliedOtherBases.map((b) => (
                    <option key={b.id} value={b.id}>
                      {safeGetSectorDisplayName(lang, b.id)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.moveGearGroup')}
                </span>
                <select
                  data-testid="move-gear-group-select"
                  value={moveGroup}
                  onChange={(e) => {
                    setMoveGroup(e.target.value as ForceCommitGroupId);
                    setMoveError(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {FORCE_COMMIT_GROUPS.map((g) => {
                    const ready = getGroupReadiness(getBaseGroupPool(life, g), {
                      currentDay: worldDay,
                    }).ready;
                    return (
                      <option key={g} value={g}>
                        {t(`baseScreen.v2.forces.rowGroup.${g}` as TranslationKey, {
                          n: ready,
                        })}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.moveGearCount', {
                    ready: selectedGroupReady,
                  })}
                </span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedGroupReady)}
                  data-testid="move-gear-count-input"
                  value={moveCount}
                  onChange={(e) => {
                    setMoveCount(e.target.value);
                    setMoveError(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
                />
              </label>

              <div
                data-testid="move-gear-route-days"
                className="rounded border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs font-mono-nums text-amber-200"
              >
                {moveRoute
                  ? t('baseScreen.v2.actions.moveGearRouteDays', {
                      days: moveRoute.totalDays,
                    })
                  : t('baseScreen.v2.actions.moveGearNoRoute')}
              </div>

              {moveError && (
                <p className="text-xs text-rose-300 font-medium">{moveError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button data-tone="quiet"
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
                ><BtnIcon n="cancel" gap />
                  {t('command.fleet.dialog.cancel')}
                </button>
                <button data-tone="move"
                  type="button"
                  data-testid="move-gear-submit-btn"
                  onClick={handleConfirmMoveGear}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 text-xs font-semibold cursor-pointer"
                ><BtnIcon n="move" gap />
                  {t('baseScreen.v2.actions.moveGearSubmit')}
                </button>
              </div>
            </div>
          )}
        </ActionModal>
      )}

      {/* Modal 2: Gọi hạm đội tới (orderMove) */}
      {activeModal === 'call_fleet' && (
        <ActionModal
          title={t('baseScreen.v2.actions.callFleetTitle', { base: baseName })}
          testId="base-call-fleet-dialog"
          onClose={() => setActiveModal(null)}
        >
          {callableFleets.length === 0 ? (
            <p className="text-xs text-slate-300">
              {t('baseScreen.v2.actions.callFleetEmpty')}
            </p>
          ) : (
            <div className="space-y-3 text-xs sm:text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.callFleetSelect')}
                </span>
                <select
                  data-testid="call-fleet-select"
                  value={selectedCallFleet?.id ?? ''}
                  onChange={(e) => {
                    setCallFleetId(e.target.value);
                    setCallError(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {callableFleets.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({Math.max(0, Math.floor(f.pool.ready))}) ·{' '}
                      {safeGetSectorDisplayName(lang, f.locationId)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.callFleetRole')}
                </span>
                <select
                  data-testid="call-fleet-role-select"
                  value={callRole}
                  onChange={(e) => setCallRole(e.target.value as FleetRole)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {FLEET_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`command.fleet.role.${r}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </label>

              <div
                data-testid="call-fleet-route-days"
                className="rounded border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs font-mono-nums text-amber-200"
              >
                {callRoute
                  ? t('baseScreen.v2.actions.moveGearRouteDays', {
                      days: callRoute.totalDays,
                    })
                  : t('baseScreen.v2.actions.moveGearNoRoute')}
              </div>

              {callError && (
                <p className="text-xs text-rose-300 font-medium">{callError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button data-tone="quiet"
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
                ><BtnIcon n="cancel" gap />
                  {t('command.fleet.dialog.cancel')}
                </button>
                <button data-tone="move"
                  type="button"
                  data-testid="call-fleet-submit-btn"
                  onClick={handleConfirmCallFleet}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 text-xs font-semibold cursor-pointer"
                ><BtnIcon n="move" gap />
                  {t('baseScreen.v2.actions.callFleetSubmit')}
                </button>
              </div>
            </div>
          )}
        </ActionModal>
      )}

      {/* Modal 3: Quân dự bị (createFleet from capital reserve + orderMove here) */}
      {activeModal === 'reserve_fleet' && (
        <ActionModal
          title={t('baseScreen.v2.actions.reserveTitle', { base: baseName })}
          testId="base-reserve-fleet-dialog"
          onClose={() => setActiveModal(null)}
        >
          {capitalPool.reserve <= 0 ? (
            <p className="text-xs text-slate-300">
              {t('baseScreen.v2.actions.reserveEmpty')}
            </p>
          ) : (
            <div className="space-y-3 text-xs sm:text-sm">
              <p className="text-xs font-mono-nums text-slate-300">
                {t('baseScreen.v2.actions.reserveAvailable', {
                  n: capitalPool.reserve,
                })}
              </p>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.reserveFleetName')}
                </span>
                <input
                  type="text"
                  data-testid="reserve-fleet-name-input"
                  value={reserveName}
                  onChange={(e) => setReserveName(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.reserveFlagship')}
                </span>
                <select
                  data-testid="reserve-fleet-flagship-select"
                  value={reserveFlagship}
                  onChange={(e) => setReserveFlagship(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {fleetsCfg.flagships.map((fs) => (
                    <option key={fs.id} value={fs.id}>
                      {lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi} (cap{' '}
                      {fs.gearCap})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.reserveGearCount')} (1–{reserveMax})
                </span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, reserveMax)}
                  data-testid="reserve-fleet-count-input"
                  value={reserveCount}
                  onChange={(e) => setReserveCount(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  {t('baseScreen.v2.actions.reserveRole', { base: baseName })}
                </span>
                <select
                  data-testid="reserve-fleet-role-select"
                  value={reserveRole}
                  onChange={(e) => setReserveRole(e.target.value as FleetRole)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
                >
                  {FLEET_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`command.fleet.role.${r}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </label>

              {reserveRoute && (
                <div className="rounded border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs font-mono-nums text-amber-200">
                  {t('baseScreen.v2.actions.moveGearRouteDays', {
                    days: reserveRoute.totalDays,
                  })}
                </div>
              )}

              {reserveError && (
                <p className="text-xs text-rose-300 font-medium">
                  {reserveError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button data-tone="quiet"
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
                ><BtnIcon n="cancel" gap />
                  {t('command.fleet.dialog.cancel')}
                </button>
                <button data-tone="move"
                  type="button"
                  data-testid="reserve-fleet-submit-btn"
                  onClick={handleConfirmReserveFleet}
                  className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-indigo-400/70 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-100 text-xs font-semibold cursor-pointer"
                ><BtnIcon n="move" gap />
                  {t('baseScreen.v2.actions.reserveSubmit')}
                </button>
              </div>
            </div>
          )}
        </ActionModal>
      )}

      {/* Modal 4: Sửa chữa / Xây lại */}
      {activeModal === 'repair' && (
        <ActionModal
          title={t('baseScreen.v2.actions.repairPanelTitle', {
            base: baseName,
          })}
          testId="base-repair-dialog"
          onClose={() => setActiveModal(null)}
        >
          <div className="space-y-3 text-xs">
            <TakeoverStatusLine sectorId={sector.id} showButton={true} />

            <div className="flex flex-wrap gap-2">
              {needsHpRepair && (
                <button data-tone="grow"
                  type="button"
                  data-testid="base-repair-hp-btn"
                  onClick={() => {
                    const res = repairBaseHp(sector.id);
                    setFeedback(
                      res.ok
                        ? { ok: true, text: t('baseScreen.v2.actions.repairDone') }
                        : {
                            ok: false,
                            text: t('baseScreen.v2.actions.repairFail', {
                              reason: res.reason ?? 'error',
                            }),
                          }
                    );
                  }}
                  className={`${btnCls} border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100`}
                ><BtnIcon n="repair" gap />
                  {t('baseScreen.v2.actions.repairHpBtn')}
                </button>
              )}
              {needsShieldRepair && (
                <button data-tone="grow"
                  type="button"
                  data-testid="base-repair-shield-btn"
                  onClick={() => {
                    const res = repairBaseShield(sector.id);
                    setFeedback(
                      res.ok
                        ? { ok: true, text: t('baseScreen.v2.actions.repairDone') }
                        : {
                            ok: false,
                            text: t('baseScreen.v2.actions.repairFail', {
                              reason: res.reason ?? 'error',
                            }),
                          }
                    );
                  }}
                  className={`${btnCls} border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100`}
                ><BtnIcon n="repair" gap />
                  {t('baseScreen.v2.actions.repairShieldBtn')}
                </button>
              )}
              {needsBaseRepair && (
                <button data-tone="grow"
                  type="button"
                  data-testid="base-repair-status-btn"
                  onClick={() => {
                    const res = repairBase(sector.id);
                    setFeedback(
                      res.ok
                        ? { ok: true, text: t('baseScreen.v2.actions.repairDone') }
                        : {
                            ok: false,
                            text: t('baseScreen.v2.actions.repairFail', {
                              reason: res.reason ?? 'error',
                            }),
                          }
                    );
                  }}
                  className={`${btnCls} border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100`}
                ><BtnIcon n="repair" gap />
                  {t('baseScreen.v2.actions.repairBaseBtn')}
                </button>
              )}
            </div>

            {!needsHpRepair && !needsShieldRepair && !needsBaseRepair && (
              <p className="text-slate-400">
                {t('baseScreen.v2.actions.repairNoneNeeded')}
              </p>
            )}
          </div>
        </ActionModal>
      )}

      {/* Modal 5: Viện trợ khẩn */}
      {activeModal === 'aid' && (
        <BaseAidDialog
          sectorId={sector.id}
          zClassName="z-[60]"
          onClose={() => setActiveModal(null)}
          onSuccess={(msg) => setFeedback({ ok: true, text: msg })}
        />
      )}
    </div>
  );
}
