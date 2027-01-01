import { BtnIcon } from '../BtnIcon';
import { AlertTriangle, CheckCircle2, Route, X } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { PilotAccount, TradeRouteSnapshotEntry } from '../../types/game';
import { safeGetSectorDisplayName } from './BaseLinkChip';

export const MAP_TRADE_ROUTES_PREF_KEY = 'starfront_map_trade_routes_v1';

export function readMapTradeRoutesPref(): boolean {
  try {
    return window.localStorage.getItem(MAP_TRADE_ROUTES_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeMapTradeRoutesPref(value: boolean): void {
  try {
    window.localStorage.setItem(MAP_TRADE_ROUTES_PREF_KEY, value ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function getAlliedTradeRoutes(
  pilot: Pick<PilotAccount, 'tradeRoutes'>
): TradeRouteSnapshotEntry[] {
  const routes = pilot.tradeRoutes?.routes ?? [];
  return routes.filter((r) => (r.faction ?? 'allied') === 'allied');
}

export function sortTradeRoutesBySeverity(
  routes: readonly TradeRouteSnapshotEntry[]
): TradeRouteSnapshotEntry[] {
  const rank = (s: TradeRouteSnapshotEntry['status']) =>
    s === 'blocked' ? 0 : s === 'reduced' ? 1 : 2;
  return [...routes].sort((a, b) => rank(a.status) - rank(b.status) || b.value - a.value);
}

export function getTradeRouteReasonText(
  route: TradeRouteSnapshotEntry,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string
): string {
  const r = (route.reason ?? '').toLowerCase();
  if (r.includes('pirate')) return t('command.bases.tradeReasonPirate');
  if (r.includes('raid') || r.includes('attack')) {
    return t('command.bases.tradeReasonUnderAttack');
  }
  if (r.includes('sabotage') || r.includes('blockade') || r.includes('phong_toa')) {
    return t('command.bases.tradeReasonSabotage');
  }
  if (r.includes('security') || r.includes('low')) {
    return t('command.bases.tradeReasonLowSecurity');
  }
  if (r.includes('captur') || r.includes('hostile')) {
    return t('command.bases.tradeReasonHostile');
  }
  return route.reason?.trim() || t('command.bases.tradeReasonUnknown');
}

export function getTradeRouteProblemBaseId(
  route: TradeRouteSnapshotEntry,
  pilot: PilotAccount
): string {
  const stops = route.path.length > 0 ? route.path : [route.a, route.b];
  const underAttack = stops.find((sid) => Boolean(pilot.baseStates?.[sid]?.underAttack));
  if (underAttack) return underAttack;
  const nonAllied = stops.find(
    (sid) => (pilot.baseStates?.[sid]?.faction ?? 'neutral') !== 'allied'
  );
  if (nonAllied) return nonAllied;
  const damaged = stops.find((sid) => pilot.baseStates?.[sid]?.status !== 'operational');
  if (damaged) return damaged;
  return stops[0] ?? route.a;
}

export interface TradeRouteDetailDialogProps {
  route: TradeRouteSnapshotEntry | null;
  onClose: () => void;
}

export function TradeRouteDetailDialog({
  route,
  onClose,
}: TradeRouteDetailDialogProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);

  if (!route) return null;
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const stops = route.path.length > 0 ? route.path : [route.a, route.b];
  const stopsLabel = stops
    .map((sid) => safeGetSectorDisplayName(lang, sid))
    .join(' → ');
  const statusLabel =
    route.status === 'blocked'
      ? t('map.tradeRoutes.blocked')
      : route.status === 'reduced'
        ? t('map.tradeRoutes.reduced')
        : t('map.tradeRoutes.normal');
  const problemBaseId = getTradeRouteProblemBaseId(route, pilot);
  const showFixBtn = route.status !== 'ok' && Boolean(problemBaseId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="trade-route-detail-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0C121D] p-4 flex flex-col gap-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-100 inline-flex items-center gap-1.5">
            <Route className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span>{t('command.bases.tradeDetailTitle')}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('command.bases.tradeCloseBtn')}
            className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded border border-slate-700 bg-slate-900 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-2 text-xs sm:text-sm text-slate-200">
          <div className="flex flex-col gap-0.5">
            <span className="text-slate-400 text-xs">
              {t('command.bases.tradeStops')}
            </span>
            <span className="font-medium break-words">{stopsLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400 text-xs">
              {t('command.bases.tradeCr')}
            </span>
            <span className="font-mono-nums font-semibold text-emerald-300">
              +{Math.round(route.value).toLocaleString(locale)} CR/tháng
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400 text-xs">
              {t('command.bases.tradeStatus')}
            </span>
            <span
              data-testid="trade-route-detail-status"
              className={
                route.status === 'blocked'
                  ? 'font-semibold text-rose-300'
                  : route.status === 'reduced'
                    ? 'font-semibold text-amber-300'
                    : 'font-semibold text-emerald-300'
              }
            >
              {statusLabel}
            </span>
          </div>
          {route.status !== 'ok' && (
            <div className="flex flex-col gap-0.5 pt-1 border-t border-slate-800">
              <span className="text-slate-400 text-xs">
                {t('command.bases.tradeReason')}
              </span>
              <span
                data-testid="trade-route-detail-reason"
                className="text-amber-200 break-words"
              >
                {getTradeRouteReasonText(route, t)}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[34px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('command.bases.tradeCloseBtn')}
          </button>
          {showFixBtn && (
            <button data-tone="attack"
              type="button"
              data-testid="trade-route-fix-btn"
              onClick={() => {
                onClose();
                setActiveTab('map');
                selectSector(problemBaseId);
                if (pilot.baseStates?.[problemBaseId]?.faction === 'allied') {
                  openBaseScreen(problemBaseId);
                }
              }}
              className="min-h-[44px] md:min-h-[34px] px-3.5 rounded-lg border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="attack" gap />
              {t('command.bases.tradeFixBtn')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TradeRoutesCommandBlock() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const [selectedRoute, setSelectedRoute] =
    useState<TradeRouteSnapshotEntry | null>(null);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const sorted = sortTradeRoutesBySeverity(getAlliedTradeRoutes(pilot));
  const blockedCount = sorted.filter((r) => r.status === 'blocked').length;
  const totalCr = sorted
    .filter((r) => r.status !== 'blocked')
    .reduce((sum, r) => sum + Math.round(r.value), 0);

  return (
    <section
      data-testid="command-bases-trade-block"
      className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200 min-w-0">
        <Route className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span data-testid="command-bases-trade-title" className="break-words">
          {t('command.bases.tradeTitle', {
            count: sorted.length,
            cr: totalCr.toLocaleString(locale),
            blocked: blockedCount,
          })}
        </span>
      </div>

      {sorted.length === 0 ? (
        <p className="text-xs text-slate-400">
          {t('command.bases.tradeEmpty')}
        </p>
      ) : (
        <ul
          data-testid="command-bases-trade-list"
          className="flex flex-col gap-1.5 min-w-0"
        >
          {sorted.map((route, idx) => {
            const label = `${safeGetSectorDisplayName(lang, route.a)} — ${safeGetSectorDisplayName(lang, route.b)}`;
            const statusText =
              route.status === 'blocked'
                ? t('map.tradeRoutes.blocked')
                : route.status === 'reduced'
                  ? t('map.tradeRoutes.reduced')
                  : t('map.tradeRoutes.normal');
            return (
              <li key={`${route.a}-${route.b}-${idx}`} className="min-w-0">
                <button
                  type="button"
                  data-testid={`trade-route-row-${route.a}-${route.b}`}
                  onClick={() => setSelectedRoute(route)}
                  className="w-full min-h-[44px] md:min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-950/60 hover:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-left text-xs cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 text-slate-100 font-medium break-words min-w-0">
                    {route.status === 'ok' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-300 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          route.status === 'blocked'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span className="break-words">{label}</span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-mono-nums shrink-0">
                    <span
                      className={
                        route.status === 'blocked'
                          ? 'text-rose-300 font-semibold'
                          : route.status === 'reduced'
                            ? 'text-amber-300 font-semibold'
                            : 'text-emerald-300 font-semibold'
                      }
                    >
                      {statusText}
                    </span>
                    <span className="text-slate-300">
                      +{Math.round(route.value).toLocaleString(locale)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <TradeRouteDetailDialog
        route={selectedRoute}
        onClose={() => setSelectedRoute(null)}
      />
    </section>
  );
}
