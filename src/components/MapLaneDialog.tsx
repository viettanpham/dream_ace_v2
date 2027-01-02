import { getSectorById } from '../data/maps';
import { isCommanderFleet, fleetTotalGear } from '../engine/fleets';
import { getActiveSupplyConvoys } from '../engine/supplyConvoys';
import { getSectorName, useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type { PilotAccount, TravelLeg } from '../types/game';
import { BottomSheet } from './BottomSheet';
import { getAlliedTradeRoutes } from './command/TradeRoutesBlock';

interface Lane {
  from: string;
  to: string;
}
export interface LaneMove {
  kind: 'fleet' | 'gear' | 'convoy';
  name?: string;
  commander?: boolean;
  gear: number;
  to: string;
  days: number;
}

/** Everything of ours that is on this lane right now. */
export function getLaneTraffic(pilot: PilotAccount, { from, to }: Lane) {
  const on = (a?: string, b?: string) => (a === from && b === to) || (a === to && b === from);
  const day = pilot.worldClock?.worldDay ?? 0;
  const left = (eta?: number) => Math.max(0, Math.ceil((eta ?? day) - day));
  const legOf = (route?: TravelLeg[], i?: number) => route?.[i ?? 0];
  const moves: LaneMove[] = [];
  for (const f of pilot.fleets?.ally ?? []) {
    const leg = legOf(f.route, f.currentLegIndex);
    if (f.status !== 'moving' || !on(leg?.from, leg?.to)) continue;
    moves.push({
      kind: 'fleet',
      name: f.name,
      commander: isCommanderFleet(f),
      gear: fleetTotalGear(f),
      to: f.targetId ?? leg!.to,
      days: left(f.etaDay),
    });
  }
  for (const m of pilot.gearTransfers ?? []) {
    const leg = legOf(m.route, m.currentLegIndex);
    if (m.faction !== 'ally' || !on(leg?.from, leg?.to)) continue;
    moves.push({
      kind: 'gear',
      gear: Math.floor(m.count ?? 0),
      to: m.route![m.route!.length - 1].to,
      days: left(m.etaDay),
    });
  }
  for (const c of getActiveSupplyConvoys(pilot)) {
    if (c.faction !== 'allied') continue;
    const step = Math.max(0, Math.min(c.path.length - 2, Math.floor(c.currentStepIndex)));
    if (!on(c.path[step], c.path[step + 1])) continue;
    moves.push({ kind: 'convoy', gear: 0, to: c.toSectorId, days: left(c.arrivalDay) });
  }
  const trade = getAlliedTradeRoutes(pilot).filter((r) =>
    r.path.some((id, i) => on(id, r.path[i + 1]))
  );
  const attacked = [from, to].find((id) => {
    const st = pilot.baseStates?.[id];
    return st?.underAttack && on(st.attackFromSectorId ?? undefined, id);
  });
  return { moves, trade, attacked };
}

/** What runs along one lane of the star map. */
export function MapLaneDialog({
  lane,
  onClose,
  onOpenBase,
}: {
  lane: Lane | null;
  onClose: () => void;
  onOpenBase: (id: string) => void;
}) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const name = (id: string) => getSectorName(lang, getSectorById(id).id);
  const fmt = (n: number) => Math.round(n).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  const { moves, trade, attacked } = lane
    ? getLaneTraffic(pilot, lane)
    : { moves: [], trade: [], attacked: undefined };
  const box = 'rounded-lg border border-slate-700 bg-slate-900/60 p-3 text-[13px] text-slate-200';

  return (
    <BottomSheet
      open={lane !== null}
      onClose={onClose}
      testId="map-lane-dialog"
      title={lane ? `${name(lane.from)} ↔ ${name(lane.to)}` : ''}
    >
      {lane && (
        <div className="space-y-2">
          {attacked && (
            <p className="rounded-lg border border-rose-500/60 bg-rose-500/10 p-3 text-[13px] font-semibold text-rose-100">
              {t('map.lane.attack', {
                from: name(attacked === lane.from ? lane.to : lane.from),
                to: name(attacked),
              })}
            </p>
          )}
          <section className={box}>
            <h3 className="font-bold text-emerald-200">{t('map.lane.trade')}</h3>
            {trade.length === 0 && <p className="text-slate-400">{t('map.lane.tradeNone')}</p>}
            <ul>
              {trade.map((r) => (
                <li key={`${r.a}-${r.b}`} className="flex flex-wrap justify-between gap-x-3 py-0.5">
                  <span>
                    {name(r.a)} → {name(r.b)}
                  </span>
                  <span className="font-mono-nums">
                    {r.status === 'blocked'
                      ? t('map.tradeRoutes.blocked')
                      : t('map.lane.perMonth', { cr: fmt(r.value) })}
                    {r.status === 'reduced' && ` (${t('map.tradeRoutes.reduced')})`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className={box}>
            <h3 className="font-bold text-sky-200">{t('map.lane.moves')}</h3>
            {moves.length === 0 && <p className="text-slate-400">{t('map.lane.movesNone')}</p>}
            <ul>
              {moves.map((m, i) => (
                <li key={i} className="py-0.5">
                  {m.kind === 'fleet' ? m.name : t(`map.lane.kind.${m.kind}`)}
                  {m.gear > 0 && ` · ${fmt(m.gear)} GEAR`}
                  {` · ${t('map.lane.eta', { base: name(m.to), days: m.days })}`}
                </li>
              ))}
            </ul>
          </section>
          <div className="grid grid-cols-2 gap-2">
            {[lane.from, lane.to].map((id) => (
              <button
                key={id}
                type="button"
                data-tone="see"
                data-testid={`map-lane-open-${id}`}
                onClick={() => onOpenBase(id)}
                className="min-h-[44px] px-2 rounded-lg border border-blue-400/60 bg-blue-500/15 text-xs font-bold text-blue-100 truncate cursor-pointer"
              >
                {name(id)}
              </button>
            ))}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
