import { useMemo } from 'react';
import { getFleetView } from '../../engine/fleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { safeGetSectorDisplayName } from './BaseLinkChip';
import { FleetEmblem } from './FleetRoster';
import { NationalGearLine } from './NationalGearLine';

/** The nation's own fleets with the GEAR they really have. The national command moves them. */
export function NationalFleetsBlock() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);

  const rows = useMemo(() => {
    const byId = new Map((pilot.fleets?.ally ?? []).map((f) => [f.id, f]));
    return getFleetView(pilot, 'ally', adminConfig, lang)
      .flatMap((view) => {
        const fleet = byId.get(view.id);
        return fleet ? [{ view, fleet }] : [];
      })
      .sort((a, b) => b.view.total - a.view.total);
  }, [pilot, adminConfig, lang]);
  if (rows.length === 0) return null;

  const fmt = (n: number) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  const national = rows.filter((r) => r.fleet.kind !== 'commander');
  // The fleet view only covers national fleets
  const mine = (pilot.fleets?.ally ?? [])
    .filter((f) => f.kind === 'commander')
    .map(({ pool }) => ({
      view: { ready: pool.ready, total: pool.ready + pool.damagedUntil.length },
    }));
  const totals = (list: Array<{ view: { ready: number; total: number } }>) => ({
    count: list.length,
    ready: fmt(list.reduce((sum, r) => sum + r.view.ready, 0)),
    total: fmt(list.reduce((sum, r) => sum + r.view.total, 0)),
  });
  const worldDay = Math.floor(pilot.worldClock?.worldDay ?? 0);

  const placeOf = ({ view, fleet }: (typeof rows)[number]) => {
    const base = (id?: string) => (id ? safeGetSectorDisplayName(lang, id) : '');
    if (view.status === 'moving' || view.status === 'joining') {
      return t('fleetRoster.movingTo', {
        base: base(fleet.targetId),
        days: Math.max(0, Math.ceil((fleet.etaDay ?? worldDay) - worldDay)),
      });
    }
    const place =
      view.status === 'in_battle' ? 'battle' : view.status === 'capital' ? 'capital' : 'base';
    const label = t(`fleetRoster.place.${place}`);
    return place === 'capital' ? label : `${label}: ${base(fleet.locationId)}`;
  };

  return (
    <section
      data-testid="overview-national-fleets"
      className="rounded-lg border border-sky-700/50 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-sky-100">{t('command.natFleets.title')}</h2>
        <button
          type="button"
          data-tone="see"
          data-testid="overview-national-fleets-open"
          onClick={() => openCommandSubTab('fleet')}
          className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-slate-700 bg-slate-800/80 text-xs font-medium text-sky-200 cursor-pointer whitespace-nowrap"
        >
          {t('command.natFleets.openBtn')}
        </button>
      </div>
      <div
        data-testid="overview-national-fleets-total"
        className="text-base font-bold text-slate-100 font-mono-nums"
      >
        {t('command.natFleets.total', totals(national))}
      </div>
      <NationalGearLine />
      <p className="text-xs text-slate-400">{t('command.natFleets.note')}</p>
      <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2 min-w-0">
        {national.map((row) => (
          <li
            key={row.fleet.id}
            data-testid="overview-national-fleet-row"
            className="flex items-center gap-3 rounded border border-slate-800 bg-slate-950/50 p-2 min-w-0"
          >
            <FleetEmblem name={row.fleet.name} owner="national" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-100 break-words">
                {row.fleet.name}
                <span className="ml-2 text-xs font-normal text-sky-300">
                  {t(`command.fleet.role.${row.fleet.role}` as TranslationKey)}
                </span>
              </div>
              <div className="text-xs text-slate-400 break-words">{placeOf(row)}</div>
            </div>
            <div className="text-right text-xs text-slate-300 font-mono-nums shrink-0">
              <div className="text-sm font-bold text-slate-100">{fmt(row.view.total)} GEAR</div>
              {t('command.natFleets.ready', { ready: fmt(row.view.ready) })}
            </div>
          </li>
        ))}
      </ul>
      {mine.length > 0 && (
        <div
          data-testid="overview-commander-fleets-total"
          className="pt-2 border-t border-slate-800 text-xs text-amber-200 font-mono-nums"
        >
          {t('command.natFleets.mine', totals(mine))}
        </div>
      )}
    </section>
  );
}
