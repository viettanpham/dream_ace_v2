import { useMemo, useState } from 'react';
import {
  assignFleetLeader,
  getEffectiveAdmiralRecruitCost,
  recruitAdmiral,
} from '../../engine/admirals';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { Fleet, FleetRank } from '../../types/game';
import { BtnIcon } from '../BtnIcon';
import {
  commitFleetPilotUpdate,
  getAdmiralClassesList,
  getAlliedAdmiralList,
} from './fleetUiHelpers';

const NEW = 'new:';

/** Fills an empty command seat with a free admiral, or recruits one straight into it. */
export function EmptySeatPicker({
  fleet,
  rank,
  seat,
}: {
  fleet: Fleet;
  rank: FleetRank;
  seat: number;
}) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState('');
  const [error, setError] = useState<string | null>(null);

  const free = useMemo(() => {
    if (!open) return [];
    const seated = new Set<string | null>();
    for (const f of pilot.fleets?.ally ?? []) {
      seated.add(f.admiralId);
      for (const id of f.command?.vices ?? []) seated.add(id);
      for (const id of f.command?.officers ?? []) seated.add(id);
    }
    // Legendary admirals never take an officer seat
    return getAlliedAdmiralList(pilot, adminConfig, lang).filter(
      ({ resolved }) =>
        !seated.has(resolved.id) && (rank !== 'officer' || resolved.tier !== 'legendary')
    );
  }, [open, pilot, adminConfig, lang, rank]);

  const btn =
    'min-h-[44px] md:min-h-[32px] px-3 rounded border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const key = `${rank}-${seat}`;

  if (!open) {
    return (
      <button
        type="button"
        data-tone="ok"
        data-testid={`cmdr-seat-fill-${key}`}
        onClick={() => setOpen(true)}
        className={`${btn} border-emerald-500/60 bg-emerald-500/15 text-emerald-100`}
      >
        <BtnIcon n="ok" gap />
        {t('command.cmdr.seat.fillBtn')}
      </button>
    );
  }

  const cost = getEffectiveAdmiralRecruitCost(pilot, adminConfig);
  const choice = picked || free[0]?.resolved.id || `${NEW}${getAdmiralClassesList()[0]?.classId}`;
  const isNew = choice.startsWith(NEW);

  const confirm = () => {
    let next = pilot;
    let admiralId = choice;
    if (isNew) {
      const hired = recruitAdmiral(pilot, choice.slice(NEW.length), adminConfig, {
        faction: 'ally',
      });
      if (!hired.ok || !hired.admiralId) {
        setError(
          hired.reason === 'insufficient_fund'
            ? t('admirals.err.insufficientFund')
            : t('command.fleet.error.generic', { reason: hired.reason ?? 'error' })
        );
        return;
      }
      next = hired.pilot;
      admiralId = hired.admiralId;
    }
    const res = assignFleetLeader(next, fleet.id, rank, seat, admiralId, adminConfig);
    if (!res.ok) {
      setError(t('command.fleet.error.generic', { reason: res.reason ?? 'error' }));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  return (
    <div className="space-y-2 min-w-0">
      <select
        data-testid={`cmdr-seat-select-${key}`}
        aria-label={t('command.cmdr.seat.pickLabel')}
        value={choice}
        onChange={(e) => {
          setPicked(e.target.value);
          setError(null);
        }}
        className="w-full min-h-[44px] md:min-h-[34px] px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
      >
        {free.length > 0 && (
          <optgroup label={t('command.cmdr.seat.freeGroup')}>
            {free.map((a) => (
              <option key={a.resolved.id} value={a.resolved.id}>
                {a.displayName}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label={t('command.cmdr.seat.newGroup')}>
          {getAdmiralClassesList().map((c) => (
            <option key={c.classId} value={`${NEW}${c.classId}`}>
              {lang === 'en' ? c.nameEn : c.nameVi}
            </option>
          ))}
        </optgroup>
      </select>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-tone={isNew ? 'buy' : 'ok'}
          data-testid={`cmdr-seat-confirm-${key}`}
          onClick={confirm}
          className={`${btn} border-emerald-500/60 bg-emerald-500/15 text-emerald-100`}
        >
          {isNew
            ? t('command.cmdr.seat.recruitBtn', {
                cost: cost.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
              })
            : t('command.cmdr.seat.fillBtn')}
        </button>
        <button
          type="button"
          data-tone="quiet"
          onClick={() => setOpen(false)}
          className={`${btn} border-slate-700 bg-slate-900 text-slate-200`}
        >
          {t('common.cancel')}
        </button>
      </div>
      {isNew && <p className="text-xs text-slate-400">{t('command.cmdr.seat.payNote')}</p>}
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}
