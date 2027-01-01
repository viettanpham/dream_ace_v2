import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
import {
  DOMAIN_COLOR,
  ENEMY_ACCENT,
  getRosterById,
  type RosterEnemyLeader,
  type RosterEnemyManager,
} from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { formatEffectRow, getManagerEffectRows } from '../../engine/baseEffects';
import {
  computeFactionApprovals,
  describeIntel,
  getActiveEnemyLeaderId,
  getEnemyFundBand,
  getEnemyIntelLevel,
  getEnemyLeaderIntel,
  getHostileBaseManagers,
  getLastEnemyFundLedgerNet,
  resolveEnemyFactionName,
  type EnemyIntelLevel,
} from '../../engine/enemyFaction';
import { buildHostileBaseIntelLines } from '../../engine/enemyBaseIntel';
import { getActiveEvents } from '../../engine/events';
import { getSectorFaction, isVisible } from '../../engine/frontline';
import {
  getSummonStatus,
  isIntelMerchantPresent,
  sanitizePilotIntelMerchant,
} from '../../engine/intelMerchant';
import {
  sanitizeIntelMerchantConfig,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import {
  getDerivedSecondsPerDay,
  sanitizeWorldTimeConfig,
} from '../../engine/worldClock';
import { getAllActiveWorldFxViews } from '../../engine/worldFx';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BuyIntelItemReason,
  IntelMerchantItemKind,
  IntelMerchantPayer,
  NationConfig,
  PilotAccount,
} from '../../types/game';
import {
  formatDurationHuman,
  formatEventWorldDays,
  getEventLocalizedName,
} from '../../utils/eventUi';
import { formatWorldTermRange } from '../../utils/worldDateFormat';
import { formatWorldDuration } from '../../utils/worldClockView';
import { PilotThumbImage, useRosterThumbLookup } from '../library/PilotThumbImage';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';

export interface EnemyLeaderCardProps {
  pilot: PilotAccount;
  nationCfg: NationConfig;
  intelLevel: EnemyIntelLevel;
  showBio?: boolean;
  testId?: string;
}

export function EnemyLeaderCard({
  pilot,
  nationCfg,
  intelLevel,
  showBio = false,
  testId = 'enemy-leader-card',
}: EnemyLeaderCardProps) {
  const { t } = useI18n();
  const getThumbUrls = useRosterThumbLookup();

  const flags = describeIntel(intelLevel, 'leader', { nation: nationCfg });
  const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
  const rawLeader = leaderId ? getRosterById(leaderId) : undefined;
  const leader: RosterEnemyLeader | undefined =
    rawLeader?.group === 'enemy_leader' ? rawLeader : undefined;

  const factionName =
    pilot.enemyFaction?.name ??
    resolveEnemyFactionName(
      pilot.name || 'DEFAULT_WORLD',
      nationCfg.enemy.namePool
    );

  const termMonths = Math.max(1, Math.floor(nationCfg.enemy.termMonths));
  const maxTerms = Math.max(1, Math.floor(nationCfg.enemy.maxTerms));
  const termsServed = Math.max(
    1,
    Math.floor(pilot.enemyFaction?.termsServed ?? 1)
  );
  const termStart = Math.max(
    1,
    Math.floor(pilot.enemyFaction?.termStartMonth ?? 1)
  );
  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const monthsLeft = Math.max(0, termStart + termMonths - curMonth);

  const approval = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        pilot.enemyFaction?.approval ??
          computeFactionApprovals(
            pilot,
            {
              startHostileCount: pilot.enemyFaction?.startHostileCount ?? 0,
              startAlliedCount: pilot.enemyFaction?.startAlliedCount ?? 0,
            },
            nationCfg
          ).approval
      )
    )
  );

  const canShowPortrait = flags.showPortrait && Boolean(leader);

  return (
    <div
      data-testid={testId}
      style={{
        borderColor: `${ENEMY_ACCENT}70`,
        backgroundColor: `${ENEMY_ACCENT}12`,
      }}
      className="rounded-lg border p-3.5 flex items-start gap-3 min-w-0"
    >
      <PilotThumbImage
        urls={canShowPortrait && leader ? getThumbUrls(leader.id) : []}
        alt={canShowPortrait && leader ? leader.name : '???'}
        code={canShowPortrait && leader ? leader.code : ''}
        accentColor={ENEMY_ACCENT}
        fallbackMode={canShowPortrait ? 'code' : 'silhouette'}
        showCodeFallback={canShowPortrait}
        containerClassName="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-red-900/70 bg-slate-950/90 flex items-center justify-center"
      />

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div
          data-testid={`${testId}-headline`}
          className="text-sm font-semibold text-red-100 break-words"
        >
          {!flags.showName
            ? t('command.overview.enemyLeaderUnknown')
            : leader
              ? t('command.overview.enemyLeaderNamed', {
                  title: leader.title,
                  name: leader.name,
                  faction: factionName,
                })
              : factionName}
        </div>

        {!flags.showName && (
          <div className="text-xs text-red-300/75 break-words">
            {t('command.overview.enemyFactionUnknown')}
          </div>
        )}

        {flags.showDoctrine && leader && (
          <div
            data-testid={`${testId}-doctrine`}
            className="text-xs text-red-200/90 break-words"
          >
            {leader.doctrine}: {leader.doctrineEffect}
          </div>
        )}

        {flags.showApproval && flags.showTermLeft && (
          <div
            data-testid={`${testId}-metrics`}
            className="text-xs font-mono-nums text-amber-200/90 break-words"
          >
            {t('command.overview.enemyLeaderMetrics', {
              approval,
              term: termsServed,
              max: maxTerms,
              months: monthsLeft,
            })}
          </div>
        )}

        {showBio && flags.showOrigin && flags.showQuote && leader && (
          <div
            data-testid={`${testId}-bio`}
            className="pt-1 border-t border-red-900/40 text-[11px] text-slate-300 space-y-0.5 break-words"
          >
            <div>{leader.origin}</div>
            <div className="italic text-slate-400">“{leader.quote}”</div>
          </div>
        )}
      </div>
    </div>
  );
}

type BuyFeedbackState =
  | {
      ok: true;
      kind: IntelMerchantItemKind;
      sectorId?: string;
      days: number;
    }
  | {
      ok: false;
      reason: BuyIntelItemReason;
    };

export function CommandIntelTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const buyIntelItem = useGameStore((s) => s.buyIntelItem);
  const summonIntelMerchant = useGameStore((s) => s.summonIntelMerchant);
  const getThumbUrls = useRosterThumbLookup();

  const [payer, setPayer] = useState<IntelMerchantPayer>('nation');
  const [buyFeedback, setBuyFeedback] = useState<BuyFeedbackState | null>(null);

  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );
  const merchantCfg = useMemo(
    () => sanitizeIntelMerchantConfig(nationCfg.intelMerchant),
    [nationCfg.intelMerchant]
  );

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const showMerchant = nationCfg.switches.intelMerchant;
  const showEnemyLeaders = nationCfg.switches.enemyLeaders;
  const showEnemyManagers = nationCfg.switches.enemyManagers;
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const worldTimeCfg = sanitizeWorldTimeConfig(adminConfig?.worldTime);
  const secondsPerDay = getDerivedSecondsPerDay(adminConfig?.worldTime);

  const merchantState = useMemo(
    () => sanitizePilotIntelMerchant(pilot.intelMerchant),
    [pilot.intelMerchant]
  );
  const merchantPresent = showMerchant && isIntelMerchantPresent(merchantState);
  const hasNationPayer = pilot.nationWp !== undefined;
  const effectivePayer: IntelMerchantPayer = hasNationPayer ? payer : 'commander';
  const availCr =
    effectivePayer === 'nation'
      ? Math.max(0, Math.floor(pilot.nationFund ?? 0))
      : Math.max(0, Math.floor(pilot.credits ?? 0));
  const availWp =
    effectivePayer === 'nation'
      ? Math.max(0, Math.floor(pilot.nationWp ?? 0))
      : Math.max(0, Math.floor(pilot.warPoints ?? 0));

  const merchantDaysLeft =
    merchantPresent && merchantState?.leaveDay !== undefined
      ? Math.max(0, Math.floor(merchantState.leaveDay) - worldDay)
      : 0;
  const merchantRealText = pilot.worldClock?.paused
    ? t('command.intel.merchant.clockPaused')
    : t('command.intel.merchant.realApprox', {
        time: formatDurationHuman(
          merchantDaysLeft * secondsPerDay * 1000,
          lang
        ),
      });

  const merchantEventChips = useMemo(() => {
    if (!showMerchant) return [];
    const active = getActiveEvents(
      { pilot, adminConfig, worldDay },
      Date.now()
    );
    const chips: Array<{ key: string; label: string }> = [];
    for (const ev of active) {
      const name = getEventLocalizedName(ev, lang);
      for (const mod of ev.modifiers) {
        if (mod.target === 'merchantUpgradePct' && mod.percent > 0) {
          const pct = Math.round(mod.percent * 100) / 100;
          chips.push({
            key: `${ev.id}-${mod.target}`,
            label: t('command.intel.merchant.eventUpgrade', { name, pct }),
          });
        } else if (mod.target === 'merchantExtraItems' && mod.percent > 0) {
          const extra = Math.round(mod.percent);
          chips.push({
            key: `${ev.id}-${mod.target}`,
            label:
              extra >= 2
                ? t('command.intel.merchant.eventExtraRange', {
                    name,
                    max: extra,
                  })
                : t('command.intel.merchant.eventExtraExact', {
                    name,
                    signed: `+${extra}`,
                  }),
          });
        }
      }
    }
    return chips;
  }, [showMerchant, pilot, adminConfig, worldDay, lang, t]);

  const handleBuyItem = (
    itemId: string,
    kind: IntelMerchantItemKind,
    sectorId?: string
  ) => {
    const res = buyIntelItem(itemId, effectivePayer);
    if (res.ok) {
      setBuyFeedback({
        ok: true,
        kind: res.item?.kind ?? kind,
        sectorId: res.item?.sectorId ?? sectorId,
        days: merchantCfg.durationDays[res.item?.kind ?? kind],
      });
    } else {
      setBuyFeedback({
        ok: false,
        reason: res.reason ?? 'not_found',
      });
    }
  };

  const factionName =
    pilot.enemyFaction?.name ??
    resolveEnemyFactionName(
      pilot.name || 'DEFAULT_WORLD',
      nationCfg.enemy.namePool
    );

  // ITEM 4: compute live on render, no stored/remembered intel
  const leaderIntel = getEnemyLeaderIntel(pilot);
  const leaderHistory = [...(pilot.enemyFaction?.history ?? [])].reverse();

  const knownHostileBases = getMapNodes()
    .filter((node) => getSectorFaction(pilot, node.id) === 'hostile')
    .map((node) => {
      const intelLevel = getEnemyIntelLevel(pilot, node.id);
      if (intelLevel < 1) return null;
      const life = pilot.baseStates?.[node.id]?.life;
      const intelUntil = life?.intelUntil;
      const scoutDaysLeft =
        typeof intelUntil === 'number' &&
        Number.isFinite(intelUntil) &&
        intelUntil >= worldDay
          ? Math.max(0, Math.floor(intelUntil) - worldDay)
          : null;
      const managerIds = showEnemyManagers
        ? getHostileBaseManagers(pilot, node.id)
        : [];
      return {
        sectorId: node.id,
        name: safeGetSectorDisplayName(lang, node.id),
        baseType: node.baseType,
        baseState: pilot.baseStates?.[node.id],
        intelLevel,
        scoutDaysLeft,
        managerIds,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) =>
      b.intelLevel !== a.intelLevel
        ? b.intelLevel - a.intelLevel
        : a.name.localeCompare(b.name)
    );

  const activeWorldFxViews = useMemo(
    () => getAllActiveWorldFxViews(pilot, adminConfig, lang),
    [pilot, adminConfig, lang]
  );

  return (
    <div data-testid="command-intel-tab" className="flex flex-col gap-4 min-w-0">
      {/* Space Weather ("Thời tiết vũ trụ") — visible without intel */}
      <section
        data-testid="intel-world-fx-card"
        className="rounded-lg border border-cyan-500/35 bg-slate-900/85 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="material-symbols-outlined text-[18px] leading-none text-cyan-300 select-none shrink-0"
              aria-hidden="true"
            >
              cyclone
            </span>
            <h2 className="text-sm sm:text-base font-bold text-cyan-200 break-words">
              {t('worldFx.intel.title')}
            </h2>
          </div>
          <p className="text-xs text-slate-400 break-words">
            {t('worldFx.intel.subtitle')}
          </p>
        </div>

        {activeWorldFxViews.length === 0 ? (
          <p
            data-testid="intel-world-fx-empty"
            className="text-xs text-slate-400 break-words"
          >
            {t('worldFx.intel.empty')}
          </p>
        ) : (
          <div className="space-y-2 min-w-0">
            {activeWorldFxViews.map((fx) => (
              <div
                key={fx.id}
                data-testid={`intel-world-fx-row-${fx.fxId}`}
                className="rounded-md border border-cyan-800/50 bg-slate-950/75 p-2.5 space-y-1.5 min-w-0"
              >
                <div className="text-xs sm:text-sm font-medium text-cyan-100 break-words">
                  {fx.summaryLine}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300 min-w-0">
                  <span className="text-slate-400 shrink-0">
                    {t('worldFx.intel.affectedBases')}
                  </span>
                  {fx.areaIds.map((secId) => (
                    <BaseLinkChip key={secId} sectorId={secId} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Intel Merchant card (when switch ON) */}
      {showMerchant && (
        <section
          data-testid="intel-merchant-card"
          className="rounded-lg border border-amber-500/40 bg-slate-900/85 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
        >
          {merchantPresent && merchantState ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <h2
                  data-testid="intel-merchant-header"
                  className="text-sm sm:text-base font-bold text-amber-200 break-words"
                >
                  {t('command.intel.merchant.presentHeader', {
                    worldLeft: formatWorldDuration(merchantDaysLeft, lang),
                    realPart: merchantRealText,
                  })}
                </h2>
              </div>

              {merchantEventChips.length > 0 && (
                <div
                  data-testid="intel-merchant-events"
                  className="flex flex-wrap items-center gap-1.5 min-w-0"
                >
                  {merchantEventChips.map((chip) => (
                    <span
                      key={chip.key}
                      data-testid={`intel-merchant-event-${chip.key}`}
                      className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-[11px] font-medium text-cyan-200 break-words"
                    >
                      {chip.label}
                    </span>
                  ))}
                </div>
              )}

              {/* Payer choice chips */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="text-[11px] uppercase tracking-wider text-slate-400">
                  {t('command.intel.merchant.payerLabel')}
                </span>
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {hasNationPayer && (
                    <button
                      type="button"
                      data-testid="intel-merchant-payer-nation"
                      aria-pressed={effectivePayer === 'nation'}
                      onClick={() => setPayer('nation')}
                      className={`min-h-[44px] md:min-h-[32px] px-3 py-1.5 rounded border text-xs font-medium font-mono-nums transition-colors cursor-pointer break-words text-left max-w-full ${
                        effectivePayer === 'nation'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-slate-950/70 border-slate-700 text-slate-300 hover:bg-slate-800/80'
                      }`}
                    >
                      {t('command.intel.merchant.payerNation', {
                        cr: Math.max(
                          0,
                          Math.round(pilot.nationFund ?? 0)
                        ).toLocaleString(locale),
                        wp: Math.max(
                          0,
                          Math.round(pilot.nationWp ?? 0)
                        ).toLocaleString(locale),
                      })}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="intel-merchant-payer-commander"
                    aria-pressed={effectivePayer === 'commander'}
                    onClick={() => setPayer('commander')}
                    className={`min-h-[44px] md:min-h-[32px] px-3 py-1.5 rounded border text-xs font-medium font-mono-nums transition-colors cursor-pointer break-words text-left max-w-full ${
                      effectivePayer === 'commander'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950/70 border-slate-700 text-slate-300 hover:bg-slate-800/80'
                    }`}
                  >
                    {t('command.intel.merchant.payerCommander', {
                      cr: Math.max(
                        0,
                        Math.round(pilot.credits ?? 0)
                      ).toLocaleString(locale),
                      wp: Math.max(
                        0,
                        Math.round(pilot.warPoints ?? 0)
                      ).toLocaleString(locale),
                    })}
                  </button>
                </div>
              </div>

              {/* Item rows */}
              <div className="flex flex-col gap-2 min-w-0">
                {merchantState.items.map((item) => {
                  const isLeader = item.kind === 'leader';
                  const levelNum = item.kind === 'l3' ? 3 : 2;
                  const sectorVis =
                    !isLeader && item.sectorId
                      ? isVisible(pilot, item.sectorId)
                      : false;
                  const rowTitle = isLeader
                    ? t('command.intel.merchant.itemLeader')
                    : sectorVis && item.sectorId
                      ? t('command.intel.merchant.itemBaseVisible', {
                          level: levelNum,
                          name: safeGetSectorDisplayName(lang, item.sectorId),
                        })
                      : typeof item.hops === 'number'
                        ? t('command.intel.merchant.itemBaseHops', {
                            level: levelNum,
                            hops: item.hops,
                          })
                        : t('command.intel.merchant.itemBaseUnknown', {
                            level: levelNum,
                          });
                  const durDays = merchantCfg.durationDays[item.kind];
                  const priceCr = Math.max(0, Math.round(item.priceCr));
                  const priceWp = Math.max(0, Math.round(item.priceWp));
                  const shortCr = Math.max(0, priceCr - availCr);
                  const shortWp = Math.max(0, priceWp - availWp);
                  const isShort = shortCr > 0 || shortWp > 0;
                  const shortageParts: string[] = [];
                  if (shortCr > 0) {
                    shortageParts.push(
                      t('command.intel.merchant.shortCr', {
                        amount: shortCr.toLocaleString(locale),
                      })
                    );
                  }
                  if (shortWp > 0) {
                    shortageParts.push(
                      t('command.intel.merchant.shortWp', {
                        amount: shortWp.toLocaleString(locale),
                      })
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      data-testid={`intel-merchant-item-${item.id}`}
                      className={`rounded-md border p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0 ${
                        item.sold
                          ? 'border-slate-800/70 bg-slate-950/40 opacity-65'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-slate-100 break-words">
                          {rowTitle}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-300 font-mono-nums">
                          <span className="text-cyan-300">
                            {t('command.intel.merchant.itemDuration', {
                              days: durDays,
                            })}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-amber-300">
                            {t('command.intel.merchant.itemPrice', {
                              cr: priceCr.toLocaleString(locale),
                              wp: priceWp.toLocaleString(locale),
                            })}
                          </span>
                        </div>
                        {!item.sold && effectivePayer === 'commander' && (
                          <WalletPayBox
                            balance={availCr}
                            cost={priceCr}
                            testId={`intel-merchant-wallet-pay-${item.id}`}
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.sold ? (
                          <span
                            data-testid={`intel-merchant-sold-${item.id}`}
                            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-xs font-medium text-slate-400"
                          >
                            {t('command.intel.merchant.soldBadge')}
                          </span>
                        ) : (
                          <>
                            {isShort && (
                              <span
                                data-testid={`intel-merchant-shortage-${item.id}`}
                                className="text-xs text-rose-300 font-mono-nums"
                              >
                                {shortageParts.join(' · ')}
                              </span>
                            )}
                            <button data-tone="buy"
                              type="button"
                              data-testid={`intel-merchant-buy-${item.id}`}
                              disabled={isShort}
                              onClick={() =>
                                handleBuyItem(item.id, item.kind, item.sectorId)
                              }
                              className={`min-h-[44px] md:min-h-[32px] px-3.5 py-1 rounded border text-xs font-semibold transition-colors ${
                                isShort
                                  ? 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed'
                                  : 'border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 cursor-pointer'
                              }`}
                            ><BtnIcon n="buy" gap />
                              {t('command.intel.merchant.buyBtn')}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            (() => {
              const pauseDaysLeft =
                merchantState?.pauseUntilDay !== undefined &&
                merchantState.pauseUntilDay > worldDay
                  ? merchantState.pauseUntilDay - worldDay
                  : 0;
              const summonStatus = merchantCfg.summon.enabled
                ? getSummonStatus(pilot, worldDay, adminConfig)
                : null;
              const summonRealPart =
                summonStatus && !summonStatus.ready
                  ? pilot.worldClock?.paused
                    ? t('command.intel.merchant.clockPaused')
                    : t('command.intel.merchant.realApprox', {
                        time: formatDurationHuman(
                          summonStatus.daysLeft * secondsPerDay * 1000,
                          lang
                        ),
                      })
                  : '';
              const summonWorldLeft =
                summonStatus && !summonStatus.ready
                  ? formatEventWorldDays(
                      summonStatus.daysLeft,
                      worldTimeCfg.daysPerMonth,
                      lang
                    )
                  : '';

              return (
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-slate-200 break-words">
                      {t('command.intel.merchant.title')}
                    </h2>
                  </div>

                  {merchantEventChips.length > 0 && (
                    <div
                      data-testid="intel-merchant-events"
                      className="flex flex-wrap items-center gap-1.5 min-w-0"
                    >
                      {merchantEventChips.map((chip) => (
                        <span
                          key={chip.key}
                          data-testid={`intel-merchant-event-${chip.key}`}
                          className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-[11px] font-medium text-cyan-200 break-words"
                        >
                          {chip.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <p
                    data-testid="intel-merchant-absent-wait"
                    className="text-xs text-slate-300 break-words"
                  >
                    {pauseDaysLeft > 0
                      ? t('command.intel.merchant.absentWait', {
                          days: pauseDaysLeft,
                        })
                      : t('command.intel.merchant.absentAnytime')}
                  </p>

                  {summonStatus && (
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <button data-tone="buy"
                        type="button"
                        data-testid="intel-merchant-summon-btn"
                        disabled={!summonStatus.ready}
                        onClick={() => {
                          setBuyFeedback(null);
                          summonIntelMerchant();
                        }}
                        className={`min-h-[44px] md:min-h-[34px] px-3.5 py-1.5 rounded border text-xs font-semibold transition-colors break-words text-left max-w-full ${
                          summonStatus.ready
                            ? 'border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 cursor-pointer'
                            : 'border-slate-700 bg-slate-900 text-slate-400 cursor-not-allowed'
                        }`}
                      ><BtnIcon n="buy" gap />
                        {summonStatus.ready
                          ? t('command.intel.merchant.summonBtn')
                          : t('command.intel.merchant.summonCooldown', {
                              worldLeft: summonWorldLeft,
                              realPart: summonRealPart,
                            })}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}

          {/* Buy feedback (kept visible even after last item sells out) */}
          {buyFeedback && (
            <div
              data-testid="intel-merchant-feedback"
              className={`rounded border px-2.5 py-2 text-xs flex flex-wrap items-center gap-2 min-w-0 ${
                buyFeedback.ok
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-950/30 text-rose-300'
              }`}
            >
              {buyFeedback.ok ? (
                buyFeedback.kind === 'leader' ? (
                  <span>
                    {t('command.intel.merchant.boughtLeader', {
                      days: buyFeedback.days,
                    })}
                  </span>
                ) : (
                  <>
                    <span>
                      {t('command.intel.merchant.boughtBase', {
                        name: buyFeedback.sectorId
                          ? safeGetSectorDisplayName(lang, buyFeedback.sectorId)
                          : '?',
                        level: buyFeedback.kind === 'l3' ? 3 : 2,
                        days: buyFeedback.days,
                      })}
                    </span>
                    {buyFeedback.sectorId && (
                      <BaseLinkChip sectorId={buyFeedback.sectorId} />
                    )}
                  </>
                )
              ) : (
                <span>
                  {buyFeedback.reason === 'gone'
                    ? t('command.intel.merchant.errGone')
                    : buyFeedback.reason === 'not_found'
                      ? t('command.intel.merchant.errNotFound')
                      : buyFeedback.reason === 'sold'
                        ? t('command.intel.merchant.errSold')
                        : t('command.intel.merchant.errShort')}
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {/* Faction name & leader card */}
      <section
        data-testid="intel-faction-section"
        className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              style={{
                borderColor: `${ENEMY_ACCENT}80`,
                color: '#FCA5A5',
                backgroundColor: `${ENEMY_ACCENT}20`,
              }}
              className="px-2 py-0.5 rounded border text-[11px] font-semibold uppercase tracking-wider shrink-0"
            >
              {t('command.intel.factionLabel')}
            </span>
            <h2
              data-testid="intel-faction-name"
              className="text-sm sm:text-base font-bold text-slate-100 break-words"
            >
              {factionName}
            </h2>
          </div>

          <span
            data-testid="intel-leader-level-badge"
            className="text-[11px] font-mono-nums text-slate-300 px-2 py-0.5 rounded border border-slate-700 bg-slate-950/70 shrink-0"
          >
            {t('command.intel.levelBadge', { level: leaderIntel })}
          </span>
        </div>

        {showEnemyLeaders && (
          <EnemyLeaderCard
            pilot={pilot}
            nationCfg={nationCfg}
            intelLevel={leaderIntel}
            showBio
            testId="intel-leader-card"
          />
        )}

        {nationCfg.enemy.economy?.enabled &&
          (() => {
            const enemyFund = Math.max(
              0,
              Math.round(pilot.enemyFaction?.fund ?? 0)
            );
            const healthyAmount = nationCfg.enemy.fundHealthyAmount ?? 50000;
            let treasuryText: string;
            if (leaderIntel <= 1) {
              treasuryText = t('command.intel.treasuryUnknown');
            } else if (leaderIntel === 2) {
              const band = getEnemyFundBand(enemyFund, healthyAmount);
              treasuryText = t('command.intel.treasuryBandLine', {
                band: t(
                  `command.intel.treasuryBand.${band}` as TranslationKey
                ),
              });
            } else {
              const net = getLastEnemyFundLedgerNet(
                pilot.enemyFaction?.fundLedger
              );
              const cr = enemyFund.toLocaleString(locale);
              if (net === null) {
                treasuryText = t('command.intel.treasuryExactLine', { cr });
              } else {
                const signedNet =
                  net > 0
                    ? `+${net.toLocaleString(locale)}`
                    : net < 0
                      ? `-${Math.abs(net).toLocaleString(locale)}`
                      : '0';
                treasuryText = t('command.intel.treasuryExactWithDeltaLine', {
                  cr,
                  net: signedNet,
                });
              }
            }
            return (
              <div
                data-testid="intel-enemy-treasury"
                className="rounded border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs font-mono-nums text-slate-200 break-words min-w-0"
              >
                {treasuryText}
              </div>
            );
          })()}

        {showEnemyLeaders && leaderIntel >= 1 && (
          <div
            data-testid="intel-leader-history"
            className="pt-2 border-t border-slate-800/80 flex flex-col gap-2 min-w-0"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {t('command.intel.historyTitle')}
            </h3>
            {leaderHistory.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('command.intel.historyEmpty')}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5 min-w-0">
                {leaderHistory.map((entry, idx) => {
                  const histChar = getRosterById(entry.leaderId);
                  const reasonKey =
                    `command.intel.reason.${entry.reason}` as TranslationKey;
                  return (
                    <li
                      key={`${entry.leaderId}-${entry.fromMonth}-${entry.toMonth}-${idx}`}
                      data-testid={`intel-history-item-${idx}`}
                      className="text-xs text-slate-200 rounded border border-slate-800/70 bg-slate-950/50 px-2.5 py-1.5 break-words"
                    >
                      {t('command.intel.historyItem', {
                        name: histChar?.name ?? entry.leaderId,
                        range: formatWorldTermRange(
                          entry.fromMonth,
                          entry.toMonth,
                          adminConfig?.worldTime,
                          lang
                        ),
                        reason: t(reasonKey),
                      })}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Hostile bases with intel >= 1 */}
      <section
        data-testid="intel-hostile-bases"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
      >
        <h2 className="text-sm font-semibold text-slate-100">
          {t('command.intel.basesTitle', { count: knownHostileBases.length })}
        </h2>

        {knownHostileBases.length === 0 ? (
          <p
            data-testid="intel-hostile-bases-empty"
            className="text-xs text-slate-400"
          >
            {t('command.intel.basesEmpty')}
          </p>
        ) : (
          <div className="flex flex-col gap-2.5 min-w-0">
            {knownHostileBases.map((row) => {
              const mFlags = describeIntel(
                row.intelLevel,
                'manager',
                adminConfig
              );
              return (
                <div
                  key={row.sectorId}
                  data-testid={`intel-base-card-${row.sectorId}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col gap-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <BaseLinkChip
                        sectorId={row.sectorId}
                        label={row.name}
                      />
                      <span className="text-[11px] font-mono-nums text-slate-300 px-2 py-0.5 rounded border border-slate-800 bg-slate-900 shrink-0">
                        {t('command.intel.levelBadge', {
                          level: row.intelLevel,
                        })}
                      </span>
                    </div>

                    {row.scoutDaysLeft !== null && (
                      <span
                        data-testid={`intel-base-scout-${row.sectorId}`}
                        className="text-xs font-mono-nums text-cyan-300 font-medium shrink-0"
                      >
                        {t('command.intel.scoutDays', {
                          days: row.scoutDaysLeft,
                        })}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const baseIntel = buildHostileBaseIntelLines(
                      row.baseState,
                      row.baseType,
                      row.intelLevel,
                      adminConfig,
                      lang,
                      t
                    );
                    if (
                      !baseIntel.siegeLine &&
                      !baseIntel.buildingsLine &&
                      !baseIntel.garrisonLine &&
                      !baseIntel.securityLine
                    ) {
                      return null;
                    }
                    return (
                      <div
                        data-testid={`intel-base-details-${row.sectorId}`}
                        className="text-xs text-slate-300 space-y-0.5 min-w-0"
                      >
                        {baseIntel.siegeLine && (
                          <div
                            data-testid={`intel-base-siege-${row.sectorId}`}
                            className="font-mono-nums break-words"
                          >
                            {baseIntel.siegeLine}
                          </div>
                        )}
                        {baseIntel.buildingsLine && (
                          <div
                            data-testid={`intel-base-buildings-${row.sectorId}`}
                            className="break-words"
                          >
                            {baseIntel.buildingsLine}
                          </div>
                        )}
                        {baseIntel.garrisonLine && (
                          <div
                            data-testid={`intel-base-garrison-${row.sectorId}`}
                            className="font-mono-nums break-words"
                          >
                            {baseIntel.garrisonLine}
                          </div>
                        )}
                        {baseIntel.securityLine && (
                          <div
                            data-testid={`intel-base-security-${row.sectorId}`}
                            className="break-words"
                          >
                            {baseIntel.securityLine}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {showEnemyManagers && (
                    <div className="flex flex-col gap-2 min-w-0">
                      {row.managerIds.length === 0 ? (
                        <div className="text-xs text-slate-400">
                          {t('command.intel.noManager')}
                        </div>
                      ) : (
                        row.managerIds.map((mgrId) => {
                          const rawChar = getRosterById(mgrId);
                          const char: RosterEnemyManager | undefined =
                            rawChar?.group === 'enemy_manager'
                              ? rawChar
                              : undefined;
                          if (!char) return null;

                          const effects = mFlags.showEffects
                            ? getManagerEffectRows(char.id, nationCfg).map(
                                (ef) => formatEffectRow(ef, lang)
                              )
                            : [];

                          return (
                            <div
                              key={char.id}
                              data-testid={`intel-base-manager-${row.sectorId}-${char.id}`}
                              className="flex items-start gap-2.5 rounded border border-red-900/40 bg-red-950/15 p-2 min-w-0"
                            >
                              <PilotThumbImage
                                urls={
                                  mFlags.showPortrait
                                    ? getThumbUrls(char.id)
                                    : []
                                }
                                alt={mFlags.showName ? char.name : '???'}
                                code={mFlags.showPortrait ? char.code : ''}
                                accentColor={
                                  DOMAIN_COLOR[char.domain] ?? ENEMY_ACCENT
                                }
                                fallbackMode={
                                  mFlags.showPortrait ? 'code' : 'silhouette'
                                }
                                showCodeFallback={mFlags.showPortrait}
                                containerClassName="w-9 h-9 shrink-0 rounded-md overflow-hidden border border-red-900/60 bg-slate-950 flex items-center justify-center"
                              />
                              <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-xs">
                                <div className="font-semibold text-red-100 break-words">
                                  {mFlags.showName
                                    ? `${char.name}${mFlags.showTitle ? ` · ${char.title}` : ''}`
                                    : '???'}
                                </div>
                                {mFlags.showEffects && effects.length > 0 && (
                                  <div className="text-[11px] text-slate-200 break-words">
                                    {effects.join(' · ')}
                                  </div>
                                )}
                                {mFlags.showStats && (
                                  <div className="text-[11px] font-mono-nums text-slate-400 break-words">
                                    {char.stats.join(' / ')}
                                  </div>
                                )}
                                {mFlags.showOrigin && (
                                  <div className="text-[11px] text-slate-400 break-words">
                                    {char.origin}
                                  </div>
                                )}
                                {mFlags.showQuote && (
                                  <div className="text-[11px] italic text-slate-500 break-words">
                                    “{char.quote}”
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
