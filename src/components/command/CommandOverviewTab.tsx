import { getMapNodes } from '../../data/maps';
import { computeMonthlyIncomeSplit } from '../../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getSectorFaction } from '../../engine/frontline';
import {
  computeMonthlyManagerSalaryTotal,
  getBaseManagers,
  getBaseManagerSeats,
} from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { NewsLineWithBaseChips } from './BaseLinkChip';

export interface CommandOverviewTabProps {
  onOpenLog: () => void;
}

export function CommandOverviewTab({ onOpenLog }: CommandOverviewTabProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const showManagers = nationCfg.switches.managers;

  const nodes = getMapNodes();
  const alliedNodes = nodes.filter(
    (node) => getSectorFaction(pilot, node.id) === 'allied'
  );
  const raidCount = alliedNodes.filter((node) =>
    Boolean(pilot.baseStates?.[node.id]?.underAttack)
  ).length;

  let occupiedSeats = 0;
  let totalSeats = 0;
  if (showManagers) {
    for (const node of alliedNodes) {
      totalSeats += getBaseManagerSeats(pilot, node.id, nationCfg, lifeCfg);
      occupiedSeats += getBaseManagers(pilot, node.id).length;
    }
  }

  const managerSalary = showManagers
    ? computeMonthlyManagerSalaryTotal(pilot.managers, nationCfg)
    : 0;

  const nationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const incomeSplit = computeMonthlyIncomeSplit(
    pilot.baseStates ?? {},
    lifeCfg,
    nodes
  );
  const monthlyNationGain = incomeSplit.nationFundEarned;
  const monthlySplitText =
    monthlyNationGain >= 0
      ? t('command.overview.monthlySplit', {
          gain: monthlyNationGain.toLocaleString(locale),
          basePct: lifeCfg.economy.splitBasePct,
          nationPct: lifeCfg.economy.splitNationPct,
          commanderPct: lifeCfg.economy.splitCommanderPct,
        })
      : t('command.overview.monthlySplitSigned', {
          gain: monthlyNationGain.toLocaleString(locale),
          basePct: lifeCfg.economy.splitBasePct,
          nationPct: lifeCfg.economy.splitNationPct,
          commanderPct: lifeCfg.economy.splitCommanderPct,
        });

  const latestNews = [...(pilot.worldNews ?? [])].slice(-10).reverse();

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Header banner card */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
        <div className="text-sm sm:text-base font-semibold text-slate-100 break-words">
          {t('command.overview.banner', {
            commander: pilot.name || 'Pilot',
          })}
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-xs uppercase tracking-wider text-slate-400">
            {t('command.overview.nationFundLabel')}
          </span>
          <span
            data-testid="command-nation-fund"
            className="font-mono-nums text-lg sm:text-xl font-bold text-amber-300"
          >
            {nationFund.toLocaleString(locale)} CR
          </span>
          <span
            data-testid="command-monthly-split"
            className="font-mono-nums text-xs sm:text-sm text-emerald-300"
          >
            {monthlySplitText}
          </span>
        </div>

        <div
          data-testid="command-overview-counts"
          className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-200"
        >
          <span>
            {t('command.overview.alliedCount', { count: alliedNodes.length })}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className={raidCount > 0 ? 'text-rose-300 font-medium' : ''}>
            {t('command.overview.raidCount', { count: raidCount })}
          </span>
          {showManagers && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>
                {t('command.overview.managerSeats', {
                  occupied: occupiedSeats,
                  seats: totalSeats,
                })}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>
                {t('command.overview.managerSalary', {
                  amount: managerSalary.toLocaleString(locale),
                })}
              </span>
            </>
          )}
        </div>
      </section>

      {/* Latest 10 worldNews */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">
            {t('command.overview.recentNewsTitle')}
          </h2>
          <button
            type="button"
            data-testid="command-overview-see-all"
            onClick={onOpenLog}
            className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t('command.overview.seeAll')}
          </button>
        </div>

        {latestNews.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.overview.emptyNews')}
          </p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="command-overview-news">
            {latestNews.map((entry, idx) => (
              <li
                key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                className="text-xs sm:text-sm text-slate-200 border-b border-slate-800/60 pb-2 last:border-b-0 last:pb-0 break-words"
              >
                <NewsLineWithBaseChips
                  entry={entry}
                  bands={lifeCfg.security.bands}
                  lang={lang}
                  t={t}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
