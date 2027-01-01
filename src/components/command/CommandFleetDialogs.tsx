import { BtnIcon } from '../BtnIcon';
import { Shuffle, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  assignAdmiral,
  formatAdmiralDisplayName,
  unassignAdmiral,
} from '../../engine/admirals';
import {
  changeFlagship,
  createFleet,
  fleetTotalGear,
  getNationalFleets,
  moveGear,
  orderMove,
  renameFleet,
  sanitizeFleetsConfig,
  setMissionPct,
  setRole,
} from '../../engine/fleets';
import { computeRoute, formatRouteLegsText } from '../../engine/travel';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type {
  AdminConfig,
  Fleet,
  FleetRole,
  ForceCommitRow,
  PilotAccount,
} from '../../types/game';
import { safeGetSectorDisplayName } from './BaseLinkChip';
import {
  commitFleetPilotUpdate,
  FLEET_ROLES,
  getAlliedAdmiralList,
  getAlliedBaseNodes,
  pickRandomSuggestedFleetName,
} from './fleetUiHelpers';

function ModalFrame({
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
      className="fixed inset-0 z-[70] bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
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

export function MoveFleetDialog({
  fleet,
  pilot,
  adminConfig,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const alliedBases = useMemo(() => getAlliedBaseNodes(pilot), [pilot]);
  const initialTarget =
    alliedBases.find((b) => b.id !== fleet.locationId)?.id ??
    alliedBases[0]?.id ??
    fleet.locationId;
  const [targetId, setTargetId] = useState(initialTarget);
  const [role, setSelectedRole] = useState<FleetRole>(
    fleet.role === 'reserve' && initialTarget !== fleet.locationId
      ? 'defend'
      : fleet.role
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const route = useMemo(() => {
    if (!targetId) return null;
    return computeRoute(
      pilot,
      'ally',
      fleet.locationId,
      targetId,
      fleet,
      adminConfig
    );
  }, [pilot, fleet, targetId, adminConfig]);

  const handleConfirm = () => {
    const res = orderMove(
      pilot,
      fleet.id,
      targetId,
      role,
      worldDay,
      adminConfig.fleets,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      setErrorMsg(
        t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.moveTitle', { name: fleet.name })}
      testId="fleet-move-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm min-w-0">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.targetBase')}
          </span>
          <select
            data-testid="fleet-move-base-select"
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            {alliedBases.map((b) => (
              <option key={b.id} value={b.id}>
                {safeGetSectorDisplayName(lang, b.id)}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.assignRole')}
          </span>
          <select
            data-testid="fleet-move-role-select"
            value={role}
            onChange={(e) => setSelectedRole(e.target.value as FleetRole)}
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
          data-testid="fleet-move-route-preview"
          className="rounded border border-slate-800 bg-slate-950/75 p-3 space-y-1 text-xs"
        >
          {targetId === fleet.locationId ? (
            <p className="text-slate-300">
              {t('command.fleet.dialog.routeAlreadyThere')}
            </p>
          ) : route ? (
            <>
              <p
                data-testid="fleet-move-route-days"
                className="font-mono-nums font-semibold text-amber-200"
              >
                {t('command.fleet.dialog.routePreview', {
                  days: route.totalDays,
                })}
              </p>
              {route.legs.length > 0 && (
                <p className="text-slate-300 break-words">
                  {formatRouteLegsText(route.legs, lang)}
                </p>
              )}
            </>
          ) : (
            <p className="text-rose-300">
              {t('command.fleet.dialog.routeUnreachable')}
            </p>
          )}
        </div>

        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-move-confirm"
            disabled={!route}
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function ChangeRoleDialog({
  fleet,
  pilot,
  adminConfig,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [role, setSelectedRole] = useState<FleetRole>(fleet.role);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const handleConfirm = () => {
    const res = setRole(
      pilot,
      fleet.id,
      role,
      worldDay,
      adminConfig.fleets,
      { source: 'commander', adminConfig }
    );
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      onClose();
    }
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.roleTitle', { name: fleet.name })}
      testId="fleet-role-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <select
          data-testid="fleet-role-select"
          value={role}
          onChange={(e) => setSelectedRole(e.target.value as FleetRole)}
          className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
        >
          {FLEET_ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`command.fleet.role.${r}` as TranslationKey)}
            </option>
          ))}
        </select>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-role-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function TransferGearDialog({
  initialFrom,
  initialTo,
  titleName,
  pilot,
  adminConfig,
  onClose,
}: {
  initialFrom: string;
  initialTo: string;
  titleName: string;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [amount, setAmount] = useState('1');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reserve = pilot.fleets?.reserve?.ally ?? 0;
  const stationaryFleets = useMemo(
    () =>
      getNationalFleets(pilot.fleets?.ally).filter(
        (f) => f.status !== 'moving' && f.status !== 'in_battle'
      ),
    [pilot.fleets?.ally]
  );

  const handleConfirm = () => {
    const qty = Math.max(1, Math.floor(Number(amount) || 0));
    const res = moveGear(pilot, 'ally', from, to, qty, adminConfig.fleets);
    if (!res.ok) {
      setErrorMsg(
        t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.gearTitle', { name: titleName })}
      testId="fleet-gear-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.fromSource')}
          </span>
          <select
            data-testid="fleet-gear-from-select"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            <option value="reserve">
              {t('command.fleet.dialog.reserveOption', { count: reserve })}
            </option>
            {stationaryFleets.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.pool.ready} / {fleetTotalGear(f)} GEAR)
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.toTarget')}
          </span>
          <select
            data-testid="fleet-gear-to-select"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            <option value="reserve">
              {t('command.fleet.dialog.reserveOption', { count: reserve })}
            </option>
            {stationaryFleets.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.pool.ready} / {fleetTotalGear(f)} GEAR)
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.gearAmount')}
          </span>
          <input
            type="number"
            min={1}
            max={999999999}
            data-testid="fleet-gear-amount-input"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
          />
        </label>

        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-gear-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function ChangeAdmiralDialog({
  fleet,
  pilot,
  adminConfig,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const list = useMemo(
    () => getAlliedAdmiralList(pilot, adminConfig, lang),
    [pilot, adminConfig, lang]
  );
  const [selectedId, setSelectedId] = useState<string>(
    fleet.admiralId ?? '__NONE__'
  );

  const handleConfirm = () => {
    if (selectedId === '__NONE__') {
      const res = unassignAdmiral(pilot, fleet.id);
      if (res.ok) {
        commitFleetPilotUpdate(res.pilot);
        onClose();
      }
      return;
    }
    const res = assignAdmiral(pilot, fleet.id, selectedId, adminConfig.admirals);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      onClose();
    }
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.admiralTitle', { name: fleet.name })}
      testId="fleet-admiral-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <select
          data-testid="fleet-admiral-select"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
        >
          <option value="__NONE__">
            {t('command.fleet.dialog.unassignAdmiral')}
          </option>
          {list.map((item) => (
            <option key={item.resolved.id} value={item.resolved.id}>
              {item.displayName} (
              {item.assignedFleetName
                ? t('command.fleet.admirals.assignedTo', {
                    fleet: item.assignedFleetName,
                  })
                : t('command.fleet.admirals.freeStatus')}
              )
            </option>
          ))}
        </select>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-admiral-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function ChangeFlagshipDialog({
  fleet,
  pilot,
  adminConfig,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const cfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const [selectedFs, setSelectedFs] = useState<string>(
    cfg.flagships.find((f) => f.id !== fleet.flagship)?.id ?? fleet.flagship
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const handleConfirm = () => {
    const res = changeFlagship(
      pilot,
      fleet.id,
      selectedFs,
      worldDay,
      adminConfig.fleets
    );
    if (!res.ok) {
      setErrorMsg(
        t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.flagshipTitle', { name: fleet.name })}
      testId="fleet-flagship-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <p className="text-xs text-amber-200/90">
          {t('command.fleet.dialog.flagshipDaysHint', {
            days: cfg.flagshipChangeDays,
          })}
        </p>
        <div className="space-y-1.5">
          {cfg.flagships.map((fs) => {
            const name = lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi;
            const active = selectedFs === fs.id;
            return (
              <label
                key={fs.id}
                className={`flex items-start gap-2.5 p-2.5 rounded border cursor-pointer ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950/70'
                }`}
              >
                <input
                  type="radio"
                  name="flagshipChoice"
                  value={fs.id}
                  checked={active}
                  onChange={() => {
                    setSelectedFs(fs.id);
                    setErrorMsg(null);
                  }}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-semibold text-slate-100">
                    {name} · {fs.gearCap} GEAR
                  </div>
                  <div className="text-slate-400 font-mono-nums">
                    HP {fs.hpPct >= 0 ? '+' : ''}
                    {fs.hpPct}% · DEF {fs.defPct >= 0 ? '+' : ''}
                    {fs.defPct}% · {lang === 'en' ? 'Repair' : 'Sửa'} +
                    {fs.repairSpeedPct}% · +{fs.extraDaysPerHop}d/hop
                  </div>
                </div>
              </label>
            );
          })}
        </div>
        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-flagship-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function RenameFleetDialog({
  fleet,
  pilot,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(fleet.name);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = () => {
    const res = renameFleet(pilot, fleet.id, name);
    if (!res.ok) {
      setErrorMsg(
        t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.renameTitle')}
      testId="fleet-rename-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <input
          type="text"
          data-testid="fleet-rename-input"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrorMsg(null);
          }}
          className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
        />
        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-rename-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function MissionPctDialog({
  fleet,
  pilot,
  adminConfig,
  onClose,
}: {
  fleet: Fleet;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [pct, setPct] = useState<ForceCommitRow>({ ...fleet.missionPct });
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const cols: Array<'defend' | 'assault' | 'patrol' | 'pirate'> = [
    'defend',
    'assault',
    'patrol',
    'pirate',
  ];

  const handleConfirm = () => {
    const res = setMissionPct(pilot, fleet.id, pct, worldDay, adminConfig.fleets);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      onClose();
    }
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.missionPctTitle', { name: fleet.name })}
      testId="fleet-mission-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <div className="grid grid-cols-2 gap-2.5">
          {cols.map((col) => (
            <label key={col} className="space-y-1">
              <span className="text-xs font-medium text-slate-300">
                {t(`command.fleet.role.${col}` as TranslationKey)} (%)
              </span>
              <input
                type="number"
                min={0}
                max={100}
                value={pct[col]}
                onChange={(e) =>
                  setPct((prev) => ({
                    ...prev,
                    [col]: Math.max(
                      0,
                      Math.min(100, Math.round(Number(e.target.value) || 0))
                    ),
                  }))
                }
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function CreateFleetDialog({
  pilot,
  adminConfig,
  onClose,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const cfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const reserve = pilot.fleets?.reserve?.ally ?? 0;
  const [name, setName] = useState(() =>
    pickRandomSuggestedFleetName(pilot, cfg)
  );
  const [flagshipId, setFlagshipId] = useState(
    cfg.flagships[0]?.id ?? 'cruiser'
  );
  const [admiralChoice, setAdmiralChoice] = useState<string>('__AUTO__');
  const chosenFlagship =
    cfg.flagships.find((f) => f.id === flagshipId) ?? cfg.flagships[0];
  const maxGear = Math.min(reserve, chosenFlagship?.gearCap ?? 20);
  const [gearCount, setGearCount] = useState(String(Math.min(maxGear, 20)));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const freeAdmirals = useMemo(
    () =>
      getAlliedAdmiralList(pilot, adminConfig, lang).filter(
        (a) => !a.assignedFleetId
      ),
    [pilot, adminConfig, lang]
  );

  const handleConfirm = () => {
    const qty = Math.max(0, Math.min(maxGear, Math.floor(Number(gearCount) || 0)));
    const isAutoAdm = admiralChoice === '__AUTO__';
    const res = createFleet(
      pilot,
      'ally',
      {
        name: name.trim() || undefined,
        flagship: flagshipId,
        gearFromReserve: qty,
        adminConfig,
        autoAssignAdmiral: isAutoAdm,
      },
      adminConfig.fleets
    );
    if (!res.ok || !res.fleet) {
      setErrorMsg(
        t('command.fleet.error.generic', { reason: res.reason ?? 'error' })
      );
      return;
    }
    let nextPilot = res.pilot;
    if (admiralChoice !== '__AUTO__' && admiralChoice !== '__NONE__') {
      const assignRes = assignAdmiral(
        nextPilot,
        res.fleet.id,
        admiralChoice,
        adminConfig.admirals
      );
      if (assignRes.ok) {
        nextPilot = assignRes.pilot;
      }
    }
    commitFleetPilotUpdate(nextPilot);
    onClose();
  };

  return (
    <ModalFrame
      title={t('command.fleet.dialog.createTitle')}
      testId="fleet-create-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <div className="space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.fleetName')}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              data-testid="fleet-create-name-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              className="flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
            />
            <button
              type="button"
              data-testid="fleet-create-suggest-btn"
              onClick={() => setName(pickRandomSuggestedFleetName(pilot, cfg))}
              className="min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('command.fleet.dialog.suggestName')}</span>
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.flagship')}
          </span>
          <select
            data-testid="fleet-create-flagship-select"
            value={flagshipId}
            onChange={(e) => setFlagshipId(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            {cfg.flagships.map((fs) => (
              <option key={fs.id} value={fs.id}>
                {(lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi) +
                  ` (${fs.gearCap} GEAR)`}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.admiral')}
          </span>
          <select
            data-testid="fleet-create-admiral-select"
            value={admiralChoice}
            onChange={(e) => setAdmiralChoice(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            <option value="__AUTO__">
              {t('command.fleet.dialog.autoAdmiral')}
            </option>
            <option value="__NONE__">
              {t('command.fleet.dialog.noAdmiralOption')}
            </option>
            {freeAdmirals.map((a) => (
              <option key={a.resolved.id} value={a.resolved.id}>
                {a.displayName}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.dialog.gearFromReserve', { max: maxGear })}
          </span>
          <input
            type="number"
            min={0}
            max={maxGear}
            data-testid="fleet-create-gear-input"
            value={gearCount}
            onChange={(e) => setGearCount(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
          />
        </label>

        {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="fleet-create-confirm"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function AssignAdmiralToFleetDialog({
  admiralId,
  admiralDisplayName,
  pilot,
  adminConfig,
  onClose,
}: {
  admiralId: string;
  admiralDisplayName: string;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const fleets = getNationalFleets(pilot.fleets?.ally);
  const [fleetId, setFleetId] = useState(fleets[0]?.id ?? '');

  const handleConfirm = () => {
    if (!fleetId) return;
    const res = assignAdmiral(pilot, fleetId, admiralId, adminConfig.admirals);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
      onClose();
    }
  };

  return (
    <ModalFrame
      title={t('command.fleet.admirals.assignDialogTitle', {
        name: admiralDisplayName,
      })}
      testId="admiral-assign-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.fleet.admirals.pickFleet')}
          </span>
          <select
            data-testid="admiral-assign-fleet-select"
            value={fleetId}
            onChange={(e) => setFleetId(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            {fleets.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.fleet.dialog.cancel')}
          </button>
          <button data-tone="ok"
            type="button"
            data-testid="admiral-assign-confirm"
            disabled={!fleetId}
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="ok" gap />
            {t('command.fleet.dialog.confirm')}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export { formatAdmiralDisplayName };
