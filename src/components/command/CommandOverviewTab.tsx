import { BtnIcon } from '../BtnIcon';
import { getActiveMap, getMapNodes } from '../../data/maps';
import { computeMonthlyIncomeSplit } from '../../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  computeFactionApprovals,
  getEnemyLeaderIntel,
} from '../../engine/enemyFaction';
import { getSectorFaction } from '../../engine/frontline';
import {
  isIntelMerchantPresent,
  sanitizePilotIntelMerchant,
} from '../../engine/intelMerchant';
import {
  computeMonthlyManagerSalaryTotal,
  getBaseManagers,
  getBaseManagerSeats,
} from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import {
  getWorldLevelView,
  sanitizeWorldLevelConfig,
} from '../../engine/worldLevel';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import {
  getEnemyNationName,
  resolveBattleSideLabel,
} from '../../utils/battleDisplay';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';
import { formatWorldDuration } from '../../utils/worldClockView';
import { PilotThumbImage } from '../library/PilotThumbImage';
import { NewsLineWithBaseChips } from './BaseLinkChip';
import { EnemyLeaderCard } from './CommandIntelTab';
import { NationalFleetsBlock } from './NationalFleetsBlock';
import { WorldOpsOverviewBlock } from './WorldOpsOverviewBlock';

export interface CommandOverviewTabProps {
  onOpenLog: () => void;
  onOpenIntel?: () => void;
}

export function CommandOverviewTab({
  onOpenLog,
  onOpenIntel,
}: CommandOverviewTabProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const showAdditionalInfo = useShowAdditionalInfo();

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
  const monthlySplitText = showAdditionalInfo
    ? monthlyNationGain >= 0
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
        })
    : monthlyNationGain >= 0
      ? t('command.overview.monthlySimple', {
          gain: monthlyNationGain.toLocaleString(locale),
        })
      : t('command.overview.monthlySimpleSigned', {
          gain: monthlyNationGain.toLocaleString(locale),
        });

  const latestNews = [...(pilot.worldNews ?? [])].slice(-10).reverse();
  const showEnemyLeaders = nationCfg.switches.enemyLeaders;
  const vssApproval = showEnemyLeaders
    ? (pilot.enemyFaction?.approvalVss ??
        computeFactionApprovals(
          pilot,
          {
            startHostileCount: pilot.enemyFaction?.startHostileCount ?? 0,
            startAlliedCount: pilot.enemyFaction?.startAlliedCount ?? 0,
          },
          nationCfg
        ).approvalVss)
    : 0;
  const enemyLeaderIntel = showEnemyLeaders ? getEnemyLeaderIntel(pilot) : 0;

  const showMerchant = nationCfg.switches.intelMerchant;
  const merchantState = showMerchant
    ? sanitizePilotIntelMerchant(pilot.intelMerchant)
    : undefined;
  const merchantPresent = showMerchant && isIntelMerchantPresent(merchantState);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const merchantDaysLeft =
    merchantPresent && merchantState?.leaveDay !== undefined
      ? Math.max(0, Math.floor(merchantState.leaveDay) - worldDay)
      : 0;

  const worldLevelCfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  const worldLevelView = getWorldLevelView(pilot, adminConfig, worldDay);
  const allyNationName = t('command.overview.vssLeaderSubtitle');
  const enemyNationName = getEnemyNationName(
    pilot,
    adminConfig?.mapPack,
    getActiveMap()
  );
  const allyWorldLabel = resolveBattleSideLabel('ally', {
    allyNationName,
    fallbackLabel: t('prestage.sideAlly'),
  });
  const enemyWorldLabel = resolveBattleSideLabel('enemy', {
    enemyNationName,
    fallbackLabel: t('prestage.sideEnemy'),
  });
  const enemyFloorKindsLabel = worldLevelCfg.enemyFloor.kinds
    .map((k) => t(`admin.worldLevel.kind.${k}` as TranslationKey))
    .join('/');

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

        {merchantPresent && (
          <div
            data-testid="command-overview-merchant-line"
            className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-amber-200 min-w-0"
          >
            <span className="break-words">
              {t('command.overview.merchantLine', {
                worldLeft: formatWorldDuration(merchantDaysLeft, lang),
              })}
            </span>
            <button data-tone="see"
              type="button"
              data-testid="command-overview-merchant-view"
              onClick={() => onOpenIntel?.()}
              className="min-h-[44px] md:min-h-[28px] px-1.5 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-100 underline underline-offset-2 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="see" gap />
              → {t('command.overview.merchantViewCta')}
            </button>
          </div>
        )}
      </section>

      {worldLevelView.active && (
        <section
          data-testid="overview-world-level-card"
          className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-1.5 min-w-0"
        >
          <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
            {t('command.overview.worldLevelTitle')}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
            <span
              data-testid="overview-world-level-value"
              className="font-mono-nums text-2xl font-bold text-amber-300"
            >
              {worldLevelView.worldValue}
            </span>
            <span
              data-testid="overview-world-level-year"
              className="font-mono-nums text-xs sm:text-sm text-slate-400"
            >
              {t('command.overview.worldLevelYear', {
                year: worldLevelView.yearsPast,
              })}
            </span>
          </div>
          <div
            data-testid="overview-world-level-nations"
            className="font-mono-nums text-xs sm:text-sm text-slate-200 break-words min-w-0"
          >
            {t('command.overview.worldLevelNations', {
              allyName: allyWorldLabel,
              allyValue: worldLevelView.ally.value,
              enemyName: enemyWorldLabel,
              enemyValue: worldLevelView.enemy.value,
            })}
          </div>
          {worldLevelView.enemyFloor > 0 && enemyFloorKindsLabel.length > 0 && (
            <div
              data-testid="overview-world-level-floor"
              className="font-mono-nums text-xs text-slate-300 break-words min-w-0"
            >
              {t('command.overview.worldLevelEnemyFloor', {
                kinds: enemyFloorKindsLabel,
                floor: worldLevelView.enemyFloor,
              })}
            </div>
          )}
        </section>
      )}

      {showEnemyLeaders && (
        <section
          data-testid="overview-leaders-grid"
          className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0"
        >
          <div
            data-testid="overview-vss-leader-card"
            className="rounded-lg border border-sky-700/50 bg-sky-950/20 p-3.5 flex items-start gap-3 min-w-0"
          >
            <PilotThumbImage
              urls={[]}
              alt={pilot.name || 'Pilot'}
              code="VSS"
              accentColor="#38BDF8"
              fallbackMode="code"
              showCodeFallback
              containerClassName="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-sky-700/60 bg-slate-950/90 flex items-center justify-center"
            />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div
                data-testid="overview-vss-leader-title"
                className="text-sm font-semibold text-sky-100 break-words"
              >
                {t('command.overview.vssLeaderTitle', {
                  callsign: pilot.name || 'Pilot',
                })}
              </div>
              <div className="text-xs text-sky-300/80 break-words">
                {t('command.overview.vssLeaderSubtitle')}
              </div>
              <div
                data-testid="overview-vss-approval"
                className="text-xs font-mono-nums text-emerald-300 break-words"
              >
                {t(
                  showAdditionalInfo
                    ? 'command.overview.vssApproval'
                    : 'command.overview.vssApprovalSimple',
                  { score: vssApproval }
                )}
              </div>
            </div>
          </div>

          <EnemyLeaderCard
            pilot={pilot}
            nationCfg={nationCfg}
            intelLevel={enemyLeaderIntel}
            testId="overview-enemy-leader-card"
          />
        </section>
      )}

      <NationalFleetsBlock />

      <WorldOpsOverviewBlock />

      {/* Latest 10 worldNews */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">
            {t('command.overview.recentNewsTitle')}
          </h2>
          <button data-tone="see"
            type="button"
            data-testid="command-overview-see-all"
            onClick={onOpenLog}
            className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
          ><BtnIcon n="see" gap />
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
                className="min-h-[44px] sm:min-h-0 flex items-center text-xs sm:text-sm text-slate-200 border-b border-slate-800/60 py-2 sm:py-0 sm:pb-2 first:pt-0 last:border-b-0 last:pb-0 break-words min-w-0"
              >
                <NewsLineWithBaseChips
                  entry={entry}
                  bands={lifeCfg.security.bands}
                  lang={lang}
                  t={t}
                  worldTime={adminConfig?.worldTime}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
