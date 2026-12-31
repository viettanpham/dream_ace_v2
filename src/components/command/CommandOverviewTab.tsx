import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { getRosterById } from '../../data/characterRoster';
import { getActiveMap, getMapNodes } from '../../data/maps';
import { computeMonthlyIncomeSplit } from '../../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getCommanderUpkeepView } from '../../engine/commanderFleets';
import {
  computeFactionApprovals,
  describeIntel,
  getActiveEnemyLeaderId,
  getEnemyLeaderIntel,
  resolveEnemyFactionName,
} from '../../engine/enemyFaction';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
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
import { NewsLineWithBaseChips, safeGetSectorDisplayName } from './BaseLinkChip';
import { EnemyLeaderCard } from './CommandIntelTab';
import { WorldOpsOverviewBlock } from './WorldOpsOverviewBlock';

export interface CommandOverviewTabProps {
  onOpenLog: () => void;
  onOpenIntel?: () => void;
  onOpenInbox?: () => void;
  onOpenStaff?: () => void;
}

export function CommandOverviewTab({
  onOpenLog,
  onOpenIntel,
  onOpenInbox,
  onOpenStaff,
}: CommandOverviewTabProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const selectSector = useGameStore((s) => s.selectSector);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const showAdditionalInfo = useShowAdditionalInfo();

  const [vssExpanded, setVssExpanded] = useState(false);
  const [enemyExpanded, setEnemyExpanded] = useState(false);
  const [opsOpen, setOpsOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const showManagers = nationCfg.switches.managers;
  const showInbox = nationCfg.switches.subsidyInbox || nationCfg.switches.council;
  const showCmdrFleets = sanitizeCommanderFleetsConfig(
    fleetsCfg.commander
  ).switchOn;

  const nodes = getMapNodes();
  const alliedNodes = nodes.filter(
    (node) => getSectorFaction(pilot, node.id) === 'allied'
  );
  const basesUnderAttack = alliedNodes.filter((node) =>
    Boolean(pilot.baseStates?.[node.id]?.underAttack)
  );
  const raidCount = basesUnderAttack.length;

  let occupiedSeats = 0;
  let totalSeats = 0;
  if (showManagers) {
    for (const node of alliedNodes) {
      totalSeats += getBaseManagerSeats(pilot, node.id, nationCfg, lifeCfg);
      occupiedSeats += getBaseManagers(pilot, node.id).length;
    }
  }
  const emptySeats = Math.max(0, totalSeats - occupiedSeats);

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
  const vssApproval =
    pilot.enemyFaction?.approvalVss ??
    computeFactionApprovals(
      pilot,
      {
        startHostileCount: pilot.enemyFaction?.startHostileCount ?? 0,
        startAlliedCount: pilot.enemyFaction?.startAlliedCount ?? 0,
      },
      nationCfg
    ).approvalVss;
  const enemyLeaderIntel = showEnemyLeaders ? getEnemyLeaderIntel(pilot) : 0;
  const enemyLeaderFlags = showEnemyLeaders
    ? describeIntel(enemyLeaderIntel, 'leader', { nation: nationCfg })
    : null;
  const enemyLeaderId = showEnemyLeaders
    ? getActiveEnemyLeaderId(pilot, nationCfg)
    : null;
  const rawEnemyLeader = enemyLeaderId ? getRosterById(enemyLeaderId) : undefined;
  const enemyLeaderName =
    rawEnemyLeader?.group === 'enemy_leader' ? rawEnemyLeader.name : '???';
  const enemyFactionName =
    pilot.enemyFaction?.name ??
    resolveEnemyFactionName(
      pilot.name || 'DEFAULT_WORLD',
      nationCfg.enemy.namePool
    );
  const enemyCompactLabel = enemyLeaderFlags?.showName
    ? t('command.overview.enemyLeaderCompact', {
        name: enemyLeaderName,
        faction: enemyFactionName,
      })
    : t('command.overview.enemyFactionUnknown');

  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const worldDay = Math.max(0, Math.floor(rawWorldDay));

  const openInboxItems = showInbox
    ? (pilot.nationInbox?.items ?? []).filter((it) => it.status === 'open')
    : [];
  const nearestInboxRemaining =
    openInboxItems.length > 0
      ? Math.max(
          0,
          Math.min(...openInboxItems.map((it) => it.deadlineDay - rawWorldDay))
        )
      : null;

  const cmdrUpkeep = showCmdrFleets
    ? getCommanderUpkeepView(pilot, adminConfig)
    : null;
  const cmdrWalletShort =
    cmdrUpkeep && cmdrUpkeep.perMonthCost > 0 && !cmdrUpkeep.walletEnough
      ? Math.max(
          0,
          Math.round(cmdrUpkeep.walletPart) -
            Math.max(0, Math.round(pilot.credits ?? 0))
        )
      : 0;

  const showMerchant = nationCfg.switches.intelMerchant;
  const merchantState = showMerchant
    ? sanitizePilotIntelMerchant(pilot.intelMerchant)
    : undefined;
  const merchantPresent = showMerchant && isIntelMerchantPresent(merchantState);
  const merchantDaysLeft =
    merchantPresent && merchantState?.leaveDay !== undefined
      ? Math.max(0, Math.floor(merchantState.leaveDay) - worldDay)
      : 0;

  const hasAnyAction =
    openInboxItems.length > 0 ||
    basesUnderAttack.length > 0 ||
    cmdrWalletShort > 0 ||
    merchantPresent ||
    emptySeats > 0;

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
    <div className="flex flex-col gap-3 min-w-0">
      {/* First block: Action needed ("Việc cần xử lý") */}
      <section
        data-testid="overview-action-needed"
        className="rounded-lg border border-amber-500/35 bg-slate-900/85 p-3.5 sm:p-4 flex flex-col gap-2 min-w-0"
      >
        <h2 className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
          {t('command.overview.todoTitle')}
        </h2>

        {!hasAnyAction ? (
          <p
            data-testid="overview-action-empty"
            className="text-xs sm:text-sm text-slate-300"
          >
            {t('command.overview.todoEmpty')}
          </p>
        ) : (
          <ul className="divide-y divide-slate-800/80 min-w-0">
            {openInboxItems.length > 0 && (
              <li
                data-testid="overview-action-inbox"
                className="py-2 first:pt-0.5 last:pb-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
              >
                <span className="text-slate-100 min-w-0 break-words">
                  {nearestInboxRemaining !== null
                    ? t('command.overview.todoInbox', {
                        count: openInboxItems.length,
                        deadline:
                          nearestInboxRemaining > 0
                            ? t('command.inbox.deadlineRemaining', {
                                duration: formatWorldDuration(
                                  nearestInboxRemaining,
                                  lang
                                ),
                              })
                            : t('command.inbox.deadlineDue'),
                      })
                    : t('command.overview.todoInboxNoDeadline', {
                        count: openInboxItems.length,
                      })}
                </span>
                <button
                  type="button"
                  data-testid="overview-action-inbox-btn"
                  onClick={() =>
                    onOpenInbox ? onOpenInbox() : openCommandSubTab('inbox')
                  }
                  className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('command.overview.todoInboxBtn')}
                </button>
              </li>
            )}

            {basesUnderAttack.map((node) => (
              <li
                key={node.id}
                data-testid={`overview-action-attack-${node.id}`}
                className="py-2 first:pt-0.5 last:pb-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
              >
                <span className="text-rose-200 font-medium min-w-0 break-words">
                  {t('command.overview.todoUnderAttack', {
                    name: safeGetSectorDisplayName(lang, node.id),
                  })}
                </span>
                <button
                  type="button"
                  data-testid={`overview-action-attack-btn-${node.id}`}
                  onClick={() => {
                    selectSector(node.id);
                    setActiveTab('map');
                  }}
                  className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('command.overview.todoUnderAttackBtn')}
                </button>
              </li>
            ))}

            {cmdrWalletShort > 0 && (
              <li
                data-testid="overview-action-upkeep"
                className="py-2 first:pt-0.5 last:pb-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
              >
                <span className="text-rose-200 min-w-0 break-words">
                  {t('command.overview.todoUpkeepShort', {
                    short: cmdrWalletShort.toLocaleString(locale),
                  })}
                </span>
                <button
                  type="button"
                  data-testid="overview-action-upkeep-btn"
                  onClick={() => openCommandSubTab('cmdr')}
                  className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('command.overview.todoUpkeepBtn')}
                </button>
              </li>
            )}

            {merchantPresent && (
              <li
                data-testid="command-overview-merchant-line"
                className="py-2 first:pt-0.5 last:pb-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-200 min-w-0"
              >
                <span className="break-words min-w-0">
                  {t('command.overview.merchantLine', {
                    worldLeft: formatWorldDuration(merchantDaysLeft, lang),
                  })}
                </span>
                <button
                  type="button"
                  data-testid="command-overview-merchant-view"
                  onClick={() =>
                    onOpenIntel ? onOpenIntel() : openCommandSubTab('intel')
                  }
                  className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('command.overview.merchantViewCta')}
                </button>
              </li>
            )}

            {emptySeats > 0 && (
              <li
                data-testid="overview-action-seats"
                className="py-2 first:pt-0.5 last:pb-0.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
              >
                <span className="text-slate-200 min-w-0 break-words">
                  {t('command.overview.todoEmptySeats', { count: emptySeats })}
                </span>
                <button
                  type="button"
                  data-testid="overview-action-seats-btn"
                  onClick={() =>
                    onOpenStaff ? onOpenStaff() : openCommandSubTab('staff')
                  }
                  className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-slate-600 bg-slate-800/80 hover:bg-slate-700/80 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('command.overview.todoEmptySeatsBtn')}
                </button>
              </li>
            )}
          </ul>
        )}
      </section>

      {/* Compact summary box */}
      <section
        data-testid="command-overview-summary"
        className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
      >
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
          {showEnemyLeaders && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-nums text-emerald-300">
                {t('command.overview.supportSummary', { score: vssApproval })}
              </span>
            </>
          )}
        </div>

        {worldLevelView.active && (
          <div
            data-testid="overview-world-level-card"
            className="pt-2 border-t border-slate-800/80 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs text-slate-200 min-w-0"
          >
            <span className="uppercase tracking-wider text-slate-400 font-semibold">
              {t('command.overview.worldLevelTitle')}
            </span>
            <span
              data-testid="overview-world-level-value"
              className="font-mono-nums text-sm font-bold text-amber-300"
            >
              {worldLevelView.worldValue}
            </span>
            <span
              data-testid="overview-world-level-year"
              className="font-mono-nums text-slate-400"
            >
              {t('command.overview.worldLevelYear', {
                year: worldLevelView.yearsPast,
              })}
            </span>
            <span
              data-testid="overview-world-level-nations"
              className="font-mono-nums text-slate-200 break-words min-w-0"
            >
              {t('command.overview.worldLevelNations', {
                allyName: allyWorldLabel,
                allyValue: worldLevelView.ally.value,
                enemyName: enemyWorldLabel,
                enemyValue: worldLevelView.enemy.value,
              })}
            </span>
            {worldLevelView.enemyFloor > 0 && enemyFloorKindsLabel.length > 0 && (
              <span
                data-testid="overview-world-level-floor"
                className="font-mono-nums text-slate-300 break-words min-w-0"
              >
                {t('command.overview.worldLevelEnemyFloor', {
                  kinds: enemyFloorKindsLabel,
                  floor: worldLevelView.enemyFloor,
                })}
              </span>
            )}
          </div>
        )}

        {/* Two leaders as 2 short expandable lines */}
        {showEnemyLeaders && (
          <div
            data-testid="overview-leaders-grid"
            className="pt-2 border-t border-slate-800/80 flex flex-col gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <button
                type="button"
                data-testid="overview-vss-leader-toggle"
                aria-expanded={vssExpanded}
                onClick={() => setVssExpanded((prev) => !prev)}
                className="w-full min-h-[44px] md:min-h-[32px] px-2.5 py-1.5 rounded border border-sky-700/40 bg-sky-950/20 hover:bg-sky-950/35 flex items-center justify-between gap-2 text-left text-xs text-sky-100 cursor-pointer min-w-0"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  {vssExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                  )}
                  <span className="font-semibold truncate">
                    {t('command.overview.vssLeaderTitle', {
                      callsign: pilot.name || 'Pilot',
                    })}
                  </span>
                  <span className="text-sky-300/80 shrink-0">
                    · {t('command.overview.supportSummary', { score: vssApproval })}
                  </span>
                </span>
                <span className="text-[11px] font-medium text-sky-300 shrink-0">
                  {vssExpanded
                    ? t('command.overview.leaderCollapse')
                    : t('command.overview.leaderExpand')}
                </span>
              </button>
              {vssExpanded && (
                <div
                  data-testid="overview-vss-leader-card"
                  className="mt-1.5 rounded-lg border border-sky-700/50 bg-sky-950/20 p-3 flex items-start gap-3 min-w-0"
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
              )}
            </div>

            <div className="min-w-0">
              <button
                type="button"
                data-testid="overview-enemy-leader-toggle"
                aria-expanded={enemyExpanded}
                onClick={() => setEnemyExpanded((prev) => !prev)}
                className="w-full min-h-[44px] md:min-h-[32px] px-2.5 py-1.5 rounded border border-rose-800/40 bg-rose-950/15 hover:bg-rose-950/30 flex items-center justify-between gap-2 text-left text-xs text-rose-100 cursor-pointer min-w-0"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  {enemyExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-rose-300" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-rose-300" aria-hidden="true" />
                  )}
                  <span className="font-semibold truncate">{enemyCompactLabel}</span>
                </span>
                <span className="text-[11px] font-medium text-rose-300 shrink-0">
                  {enemyExpanded
                    ? t('command.overview.leaderCollapse')
                    : t('command.overview.leaderExpand')}
                </span>
              </button>
              {enemyExpanded && (
                <div className="mt-1.5 min-w-0">
                  <EnemyLeaderCard
                    pilot={pilot}
                    nationCfg={nationCfg}
                    intelLevel={enemyLeaderIntel}
                    testId="overview-enemy-leader-card"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Collapsed campaigns / operations block */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 overflow-hidden min-w-0">
        <button
          type="button"
          data-testid="overview-ops-toggle"
          aria-expanded={opsOpen}
          onClick={() => setOpsOpen((prev) => !prev)}
          className="w-full min-h-[44px] md:min-h-[36px] px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800/50 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {opsOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <span className="truncate">{t('command.overview.opsBlockTitle')}</span>
          </span>
          <span className="text-xs font-medium text-slate-400 shrink-0">
            {opsOpen ? t('command.section.close') : t('command.section.open')}
          </span>
        </button>
        {opsOpen && (
          <div className="p-3 sm:p-4 border-t border-slate-800/80 min-w-0">
            <WorldOpsOverviewBlock />
          </div>
        )}
      </section>

      {/* Collapsed latest worldNews */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 overflow-hidden min-w-0">
        <div className="flex items-center justify-between gap-2 px-3.5 py-1.5">
          <button
            type="button"
            data-testid="overview-news-toggle"
            aria-expanded={newsOpen}
            onClick={() => setNewsOpen((prev) => !prev)}
            className="flex-1 min-h-[44px] md:min-h-[32px] flex items-center gap-1.5 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:text-amber-200 cursor-pointer min-w-0"
          >
            {newsOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <span className="truncate">
              {t('command.overview.recentNewsTitle')}
              {latestNews.length > 0 ? ` (${latestNews.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            data-testid="command-overview-see-all"
            onClick={onOpenLog}
            className="min-h-[44px] md:min-h-[30px] px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('command.overview.seeAll')}
          </button>
        </div>

        {newsOpen && (
          <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-800/80 min-w-0">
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
          </div>
        )}
      </section>
    </div>
  );
}
