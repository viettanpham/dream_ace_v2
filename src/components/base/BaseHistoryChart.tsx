import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type {
  BaseHistoryDayPoint,
  BaseHistoryMonthPoint,
  Language,
} from '../../types/game';

export type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export function formatBaseHistorySummary(
  days: readonly BaseHistoryDayPoint[] | undefined,
  t: TranslateFn
): string {
  if (!days || days.length === 0) {
    return t('baseScreen.v2.history.empty');
  }
  const first = days[0];
  const last = days[days.length - 1];
  const hp = Math.round(clampPct(last.hpPct));
  const delta = Math.round(clampPct(last.hpPct) - clampPct(first.hpPct));
  const deltaStr = delta >= 0 ? `+${delta}` : String(delta);
  return t('baseScreen.v2.history.summary', {
    hp,
    delta: deltaStr,
    days: days.length,
  });
}

export function formatBaseFundSummary(
  fund: number,
  netMonthlyCr: number,
  locale: string,
  t: TranslateFn
): string {
  const safeFund = Number.isFinite(fund) ? Math.round(fund) : 0;
  const safeDelta = Number.isFinite(netMonthlyCr) ? Math.round(netMonthlyCr) : 0;
  const deltaSign = safeDelta >= 0 ? '+' : '-';
  const cr = safeFund.toLocaleString(locale);
  const delta = `${deltaSign}${Math.abs(safeDelta).toLocaleString(locale)}`;
  return t('baseScreen.v2.fund.summary', { cr, delta });
}

export interface BaseHistoryChartProps {
  days: readonly BaseHistoryDayPoint[];
  lang: Language;
}

export function BaseHistoryChart({ days, lang: _lang }: BaseHistoryChartProps) {
  const { t } = useI18n();

  if (days.length === 0) {
    return (
      <p
        data-testid="base-history-empty"
        className="text-xs text-slate-400 leading-relaxed"
      >
        {t('baseScreen.v2.history.empty')}
      </p>
    );
  }

  const width = 340;
  const height = 156;
  const padL = 32;
  const padR = 46;
  const padT = 14;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toY = (pct: number) => padT + ((100 - clampPct(pct)) / 100) * plotH;
  const toX = (idx: number) =>
    days.length <= 1 ? padL + plotW / 2 : padL + (idx / (days.length - 1)) * plotW;

  const hpPoints = days.map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.hpPct).toFixed(1)}`);
  const shieldPoints = days.map(
    (pt, i) => `${toX(i).toFixed(1)},${toY(pt.shieldPct).toFixed(1)}`
  );

  const lastIdx = days.length - 1;
  const firstPt = days[0];
  const lastPt = days[lastIdx];
  const midIdx = Math.floor(lastIdx / 2);
  const midPt = days[midIdx];

  const hpLabel = t('baseScreen.v2.history.hpLabel');
  const shieldLabel = t('baseScreen.v2.history.shieldLabel');

  const lastX = toX(lastIdx);
  let hpEndY = toY(lastPt.hpPct);
  let shieldEndY = toY(lastPt.shieldPct);
  if (Math.abs(hpEndY - shieldEndY) < 12) {
    if (hpEndY <= shieldEndY) {
      hpEndY = Math.max(padT + 8, hpEndY - 6);
      shieldEndY = Math.min(padT + plotH - 2, shieldEndY + 6);
    } else {
      shieldEndY = Math.max(padT + 8, shieldEndY - 6);
      hpEndY = Math.min(padT + plotH - 2, hpEndY + 6);
    }
  }

  return (
    <div data-testid="base-history-chart" className="space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
        <span className="inline-flex items-center gap-1.5 font-mono-nums">
          <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
            <line
              x1="0"
              y1="4"
              x2="18"
              y2="4"
              stroke="#f59e0b"
              strokeWidth="2.4"
            />
          </svg>
          <span className="font-semibold text-amber-300">{hpLabel}</span>
          <span className="text-slate-300">{Math.round(clampPct(lastPt.hpPct))}%</span>
        </span>

        <span className="inline-flex items-center gap-1.5 font-mono-nums">
          <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
            <line
              x1="0"
              y1="4"
              x2="18"
              y2="4"
              stroke="#22d3ee"
              strokeWidth="2.2"
              strokeDasharray="4 2.5"
            />
          </svg>
          <span className="font-semibold text-cyan-300">{shieldLabel}</span>
          <span className="text-slate-300">
            {Math.round(clampPct(lastPt.shieldPct))}%
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('baseScreen.v2.history.ariaLabel')}
        className="w-full h-auto max-w-full block rounded border border-slate-800/80 bg-[#080D17]"
      >
        {[0, 50, 100].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={padL + plotW}
                y2={y}
                stroke="#1e293b"
                strokeWidth="1"
              />
              <text
                x={padL - 4}
                y={y + 3}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="9"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {days.length > 1 ? (
          <>
            <polyline
              data-testid="base-history-line-shield"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2"
              strokeDasharray="5 3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={shieldPoints.join(' ')}
            />
            <polyline
              data-testid="base-history-line-hp"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={hpPoints.join(' ')}
            />
          </>
        ) : (
          <>
            <circle
              data-testid="base-history-line-shield"
              cx={lastX}
              cy={toY(lastPt.shieldPct)}
              r="3.5"
              fill="#22d3ee"
            />
            <circle
              data-testid="base-history-line-hp"
              cx={lastX}
              cy={toY(lastPt.hpPct)}
              r="3.5"
              fill="#f59e0b"
            />
          </>
        )}

        {/* Explicit line labels at right end so color is never the sole code */}
        <text
          x={lastX + 4}
          y={hpEndY + 3}
          fill="#fcd34d"
          fontSize="9.5"
          fontWeight="600"
        >
          {hpLabel}
        </text>
        <text
          x={lastX + 4}
          y={shieldEndY + 3}
          fill="#67e8f9"
          fontSize="9.5"
          fontWeight="600"
        >
          {shieldLabel}
        </text>

        {/* X axis ticks (first, middle, last day) */}
        <text
          x={toX(0)}
          y={height - 6}
          textAnchor={days.length <= 1 ? 'middle' : 'start'}
          fill="#94a3b8"
          fontSize="9"
        >
          {t('baseScreen.v2.history.dayTick', { day: firstPt.day })}
        </text>
        {days.length >= 3 && (
          <text
            x={toX(midIdx)}
            y={height - 6}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="9"
          >
            {t('baseScreen.v2.history.dayTick', { day: midPt.day })}
          </text>
        )}
        {days.length >= 2 && (
          <text
            x={toX(lastIdx)}
            y={height - 6}
            textAnchor="end"
            fill="#94a3b8"
            fontSize="9"
          >
            {t('baseScreen.v2.history.dayTick', { day: lastPt.day })}
          </text>
        )}
      </svg>
    </div>
  );
}

export interface BaseFundChartsProps {
  months: readonly BaseHistoryMonthPoint[];
  locale: string;
}

export function BaseFundCharts({ months, locale }: BaseFundChartsProps) {
  const { t } = useI18n();

  if (months.length === 0) {
    return (
      <p
        data-testid="base-fund-trend-empty"
        className="text-xs text-slate-400 leading-relaxed pt-1"
      >
        {t('baseScreen.v2.history.empty')}
      </p>
    );
  }

  const latest = months[months.length - 1];
  const latestMax = Math.max(1, latest.crIn, latest.crOut);
  const inPct = Math.max(0, Math.min(100, Math.round((latest.crIn / latestMax) * 100)));
  const outPct = Math.max(0, Math.min(100, Math.round((latest.crOut / latestMax) * 100)));

  const svgW = 320;
  const svgH = 108;
  const padL = 10;
  const padR = 10;
  const padT = 12;
  const padB = 22;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxTrend = Math.max(
    1,
    ...months.map((m) => Math.max(m.crIn, m.crOut))
  );
  const slotW = plotW / months.length;
  const barW = Math.max(6, Math.min(14, Math.floor(slotW * 0.32)));

  return (
    <div className="space-y-3 pt-2 border-t border-slate-800/80 min-w-0 max-w-full">
      {/* Latest month labelled in/out bars */}
      <div
        data-testid="base-fund-latest-bars"
        className="space-y-1.5 min-w-0"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {t('baseScreen.v2.fund.thisMonthInOut')}
        </div>

        <div className="space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-nums">
            <span className="text-emerald-300 font-medium">
              {t('baseScreen.v2.fund.inLabel', {
                amount: Math.round(latest.crIn).toLocaleString(locale),
              })}
            </span>
          </div>
          <div className="h-2 w-full rounded bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400"
              style={{ width: `${inPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-nums">
            <span className="text-rose-300 font-medium">
              {t('baseScreen.v2.fund.outLabel', {
                amount: Math.round(latest.crOut).toLocaleString(locale),
              })}
            </span>
          </div>
          <div className="h-2 w-full rounded bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-rose-400/85 border-r-2 border-rose-200"
              style={{ width: `${outPct}%` }}
            />
          </div>
        </div>

        {latest.wpIn > 0 && (
          <div className="text-xs font-mono-nums text-cyan-300">
            {t('baseScreen.v2.fund.wpInLabel', {
              amount: Math.round(latest.wpIn).toLocaleString(locale),
            })}
          </div>
        )}
      </div>

      {/* 6-month trend mini SVG chart */}
      <div data-testid="base-fund-trend-chart" className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t('baseScreen.v2.fund.trendHeading')}
          </span>
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 bg-emerald-400 rounded-xs" />
              <span>{t('baseScreen.v2.fund.legendIn')}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 border border-rose-300 bg-rose-400/35 rounded-xs" />
              <span>{t('baseScreen.v2.fund.legendOut')}</span>
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label={t('baseScreen.v2.fund.trendHeading')}
          className="w-full h-auto max-w-full block rounded border border-slate-800/80 bg-[#080D17]"
        >
          <line
            x1={padL}
            y1={padT + plotH}
            x2={svgW - padR}
            y2={padT + plotH}
            stroke="#334155"
            strokeWidth="1"
          />
          {months.map((m, idx) => {
            const cx = padL + slotW * (idx + 0.5);
            const inH = Math.max(
              m.crIn > 0 ? 3 : 0,
              Math.round((m.crIn / maxTrend) * plotH)
            );
            const outH = Math.max(
              m.crOut > 0 ? 3 : 0,
              Math.round((m.crOut / maxTrend) * plotH)
            );
            return (
              <g key={`${m.month}-${idx}`}>
                <rect
                  x={cx - barW - 1}
                  y={padT + plotH - inH}
                  width={barW}
                  height={inH}
                  fill="#34d399"
                  rx="1"
                />
                <rect
                  x={cx + 1}
                  y={padT + plotH - outH}
                  width={barW}
                  height={outH}
                  fill="rgba(251, 113, 133, 0.35)"
                  stroke="#fda4af"
                  strokeWidth="1"
                  rx="1"
                />
                <text
                  x={cx}
                  y={svgH - 6}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9"
                >
                  {t('baseScreen.v2.fund.monthTick', { month: m.month })}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
