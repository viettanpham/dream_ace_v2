import { Award, BarChart3, Package, ScrollText } from 'lucide-react';
import { getMaxLevel } from '../data/balance';
import { STAT_KEYS } from '../data/classes';
import { RARITY_META } from '../data/items';
import { getEffectiveItemStats } from '../engine/equipment';
import { sanitizeBaseCaptureConfig } from '../engine/baseCapture';
import {
  formatEventPercent,
  formatSignedEventNumber,
  getEventModifierTargetLabel,
} from '../engine/events';
import { isCommanderFleet } from '../engine/fleets';
import { isPirateIncidentId } from '../engine/pirates';
import { sanitizeStarterSupportConfig } from '../engine/starterSupport';
import { useGameStore } from '../store/useGameStore';
import { parseBuffCardId } from '../data/buffCards';
import { getVoucherById } from '../data/vouchers';
import {
  getBuffCardName,
  getClassName,
  getItemInstanceName,
  getRarityLabel,
  getSectorName,
  getSlotLabel,
  getStatShort,
} from '../i18n';
import { getSupplyName } from './SupplyLoadoutBar';
import type { TranslationKey } from '../i18n/en';
import type { BattleSummary, Language } from '../types/game';

export interface BattleResultDialogProps {
  summary: BattleSummary;
  squadSize: number;
  lang: Language;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  onOpenReport: () => void;
  onOpenLog: () => void;
  onReturnHangar: () => void;
  onNextSortie: () => void;
}

export function BattleResultDialog({
  summary,
  squadSize,
  lang,
  t,
  onOpenReport,
  onOpenLog,
  onReturnHangar,
  onNextSortie,
}: BattleResultDialogProps) {
  const adminConfig = useGameStore((s) => s.adminConfig);
  const pilot = useGameStore((s) => s.pilot);
  const battle = useGameStore((s) => s.battle);
  const starterSupportCfg = sanitizeStarterSupportConfig(
    adminConfig?.starterSupport
  );
  const allyForceRows = battle?.lifeInfo?.forceRows?.ally ?? [];
  const cmdrGearCount = allyForceRows.reduce((sum, r) => {
    if (r.escort) return sum + Math.max(0, r.count);
    if (r.group === 'fleet' && r.fleetId) {
      const f = pilot.fleets?.ally?.find((fl) => fl.id === r.fleetId);
      if (isCommanderFleet(f)) return sum + Math.max(0, r.count);
    }
    return sum;
  }, 0);
  const totalAlliesForShare =
    summary.allySize ?? summary.totalAllies ?? squadSize;
  const cmdrContributionCr =
    cmdrGearCount > 0 && totalAlliesForShare > 0 && summary.creditsGained > 0
      ? Math.round((summary.creditsGained * cmdrGearCount) / totalAlliesForShare)
      : 0;
  const outcomeTitle =
    summary.outcome === 'victory'
      ? t('summary.victory')
      : summary.retreated
      ? t('summary.retreatTitle')
      : t('summary.defeat');

  const outcomeDesc =
    summary.outcome === 'victory'
      ? t('summary.victoryDesc')
      : t('summary.defeatDesc');

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="battle-outcome-title"
    >
      <div
        data-testid="battle-result-dialog"
        className="w-full sm:w-[min(720px,92vw)] max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700 bg-[#0E1521] shadow-2xl overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4">
          <div
            data-testid="battle-result-columns"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start"
          >
            {/* LEFT column (desktop) / Top section (phone): rounds, title, description, banners */}
            <div className="min-w-0 space-y-3">
              <div className="space-y-1">
                <div
                  className={`text-[12px] font-semibold tracking-widest uppercase ${
                    summary.outcome === 'victory'
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {t('summary.rounds', {
                    sector: getSectorName(lang, summary.sectorId),
                    rounds: summary.rounds,
                  })}
                </div>
                <h2
                  id="battle-outcome-title"
                  className="font-display text-[20px] sm:text-[22px] font-bold tracking-wide text-slate-50"
                >
                  {outcomeTitle}
                </h2>
                <p className="text-[13px] text-slate-400 leading-relaxed">
                  {outcomeDesc}
                </p>
                <p
                  data-testid="battle-result-kind"
                  className="text-[12px] text-slate-300"
                >
                  {t('summary.battleKindLine', {
                    kind: t(
                      (summary.kind === 'event' &&
                      isPirateIncidentId(summary.sourceId)
                        ? 'battle.kind.pirates'
                        : `battle.kind.${summary.kind ?? 'assault'}`) as TranslationKey
                    ),
                  })}
                </p>
                <p
                  data-testid="battle-result-scale"
                  className="text-[12px] text-slate-400 font-mono-nums"
                >
                  {t('summary.battleScale', {
                    allies: summary.allySize ?? summary.totalAllies ?? squadSize,
                    enemies: summary.enemySize ?? summary.totalEnemies,
                  })}
                </p>
              </div>

              {summary.leveledUp && (
                <div
                  data-testid="battle-result-levelup-banner"
                  className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-display text-[15px] font-bold text-emerald-300">
                      {t('summary.levelUp', {
                        gear: getClassName(lang, summary.deployedGearId),
                        prev: summary.previousLevel,
                        next: summary.newLevel,
                      })}
                    </div>
                    <div className="text-[12px] text-emerald-200/80">
                      {t('summary.levelUpDesc')}
                    </div>
                  </div>
                  <div className="font-mono-nums text-[15px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                    +{summary.statPointsGained} PTS
                  </div>
                </div>
              )}

              {summary.unlockedSectorId && (
                <div
                  data-testid="battle-result-sector-banner"
                  className="rounded border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-[13px] font-semibold text-amber-300"
                >
                  {t('summary.sectorUnlocked', {
                    sector: getSectorName(lang, summary.unlockedSectorId),
                  })}
                </div>
              )}

              {summary.siegeResult && (() => {
                const sr = summary.siegeResult;
                if (sr.captured) {
                  const captureCfg = sanitizeBaseCaptureConfig(
                    adminConfig?.baseCapture
                  );
                  const takeoverActive =
                    captureCfg.switchOn && captureCfg.takeover.switchOn;
                  const hpPct = takeoverActive
                    ? Math.round(captureCfg.takeover.startHpPct)
                    : 100;
                  const shieldPct = takeoverActive
                    ? Math.round(captureCfg.takeover.startShieldPct)
                    : 100;
                  const sectorName = getSectorName(lang, sr.sectorId);
                  const captureNews = [...(pilot.worldNews ?? [])]
                    .reverse()
                    .find(
                      (n) => n.kind === 'capture' && n.sectorId === sr.sectorId
                    );
                  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
                  const p = captureNews?.params;
                  const buildingsPct = Number(
                    p?.buildingsPct ?? captureCfg.lost.buildingsPct
                  );
                  const lostCr = Number(p?.lostCr ?? 0);
                  const lostPop = Number(p?.lostPop ?? 0);
                  const fundWpPct = Number(
                    p?.fundWpPct ?? captureCfg.lost.fundWpPct
                  );
                  const wpPart =
                    p?.wpLostAll || fundWpPct >= 100
                      ? t('worldNews.captureWpAll')
                      : t('worldNews.captureWpPct', { fundWpPct });

                  return (
                    <div
                      data-testid="battle-result-siege-line"
                      className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-[13px] text-emerald-300 space-y-1 min-w-0"
                    >
                      <div className="font-semibold font-mono-nums break-words">
                        {t('summary.siegeCapturedTakeover', {
                          sector: sectorName,
                          hpPct,
                          shieldPct,
                        })}
                      </div>
                      {captureNews && (
                        <div
                          data-testid="battle-result-siege-loss-line"
                          className="text-xs font-mono-nums text-emerald-200/90 break-words"
                        >
                          {t('summary.siegeCapturedLossLine', {
                            buildingsPct,
                            lostCr: lostCr.toLocaleString(locale),
                            wpPart,
                            lostPop: lostPop.toLocaleString(locale),
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    data-testid="battle-result-siege-line"
                    className="rounded border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-[13px] font-semibold font-mono-nums text-sky-200 break-words"
                  >
                    {sr.shieldBefore !== sr.shieldAfter
                      ? t('summary.siegeShieldLine', {
                          shieldBefore: sr.shieldBefore,
                          shieldAfter: sr.shieldAfter,
                          hpAfter: sr.hpAfter,
                        })
                      : t('summary.siegeHpLine', {
                          hpBefore: sr.hpBefore,
                          hpAfter: sr.hpAfter,
                        })}
                  </div>
                );
              })()}
            </div>

            {/* RIGHT column (desktop) / Middle-lower sections (phone): rewards, combat tally, drops */}
            <div className="min-w-0 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded border border-slate-800 bg-[#090D14] p-2.5 sm:p-3">
                  <div className="text-[12px] text-slate-400">
                    {t('summary.expEarned', {
                      gear: getClassName(lang, summary.deployedGearId),
                    })}
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[18px] sm:text-[20px] font-bold text-amber-400">
                    +{summary.expGained} EXP
                  </div>
                  <div className="text-[12px] font-mono-nums text-slate-400 mt-0.5">
                    {summary.newLevel >= getMaxLevel()
                      ? t('summary.maxLevelReached', { level: getMaxLevel() })
                      : t('summary.battlesToNext', {
                          count: summary.battlesToNextLevel,
                          next: summary.newLevel + 1,
                        })}
                  </div>
                </div>

                <div className="rounded border border-slate-800 bg-[#090D14] p-2.5 sm:p-3">
                  <div className="text-[12px] text-slate-400">
                    {t('summary.creditsAwarded')}
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[18px] sm:text-[20px] font-bold text-slate-100">
                    +{summary.creditsGained.toLocaleString()} CR
                  </div>
                  {cmdrContributionCr > 0 && (
                    <div
                      data-testid="battle-result-cmdr-contribution"
                      className="text-[11px] font-mono-nums text-amber-300 mt-0.5 break-words"
                    >
                      {t('summary.cmdrContribution', {
                        amount: cmdrContributionCr.toLocaleString(),
                      })}
                    </div>
                  )}
                </div>

                <div className="col-span-2 rounded border border-purple-500/40 bg-purple-500/10 p-2.5 sm:p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] text-purple-200 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>{t('summary.warPointsAwarded')}</span>
                    </div>
                    {summary.baseCaptureBonusWp > 0 && (
                      <div className="text-[12px] text-purple-300/90 mt-0.5">
                        {t('summary.captureBonusNote', {
                          wp: summary.baseCaptureBonusWp,
                        })}
                      </div>
                    )}
                  </div>
                  <div className="font-mono-nums text-[18px] sm:text-[20px] font-bold text-purple-300 whitespace-nowrap shrink-0">
                    +{summary.warPointsGained} WP
                  </div>
                </div>

                {((summary.supportExpPct ?? 0) > 0 ||
                  (summary.supportCreditPct ?? 0) > 0) && (
                  <div
                    data-testid="battle-result-national-support"
                    className="col-span-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-emerald-300"
                  >
                    {t('summary.nationalSupportNote', {
                      expPct: Number((summary.supportExpPct ?? 0).toFixed(2)),
                      creditPct: Number((summary.supportCreditPct ?? 0).toFixed(2)),
                    })}
                  </div>
                )}

                {summary.eventBonusLines && summary.eventBonusLines.length > 0 && (() => {
                  const totals = summary.eventBonusTotals ?? {
                    exp: 0,
                    credits: 0,
                    wp: 0,
                  };
                  const totalParts: string[] = [];
                  if (totals.exp !== 0) {
                    totalParts.push(
                      `${getEventModifierTargetLabel('exp', lang)} ${formatSignedEventNumber(totals.exp, lang)}`
                    );
                  }
                  if (totals.credits !== 0) {
                    totalParts.push(
                      `${getEventModifierTargetLabel('credits', lang)} ${formatSignedEventNumber(totals.credits, lang)}`
                    );
                  }
                  if (totals.wp !== 0) {
                    totalParts.push(
                      `${getEventModifierTargetLabel('wp', lang)} ${formatSignedEventNumber(totals.wp, lang)}`
                    );
                  }
                  return (
                    <div
                      data-testid="battle-result-event-bonuses"
                      className="col-span-2 rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-amber-200 space-y-0.5"
                    >
                      {summary.eventBonusLines.map((line, idx) => (
                        <div
                          key={`${line.sourceId}_${line.target}_${idx}`}
                          data-testid="battle-result-event-bonus-line"
                        >
                          {t('summary.eventBonusLine', {
                            source:
                              lang === 'en' ? line.sourceNameEn : line.sourceNameVi,
                            target: getEventModifierTargetLabel(line.target, lang),
                            pct: formatEventPercent(line.percent),
                            delta: formatSignedEventNumber(line.delta, lang),
                          })}
                        </div>
                      ))}
                      {totalParts.length > 0 && (
                        <div
                          data-testid="battle-result-event-bonuses-total"
                          className="pt-0.5 border-t border-amber-500/25 font-semibold text-amber-300"
                        >
                          {t('summary.eventBonusTotal', {
                            totals: totalParts.join(' · '),
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {summary.starterSupport && summary.starterSupport.total > 0 && (() => {
                  const sup = summary.starterSupport;
                  const locale = lang === 'en' ? 'en-US' : 'vi-VN';
                  const fmt = (n: number) => Math.round(n).toLocaleString(locale);
                  const ratioStr = String(
                    Number(starterSupportCfg.lossHpRatio.toFixed(2))
                  );
                  const winPctNum = Number(
                    (starterSupportCfg.winExpRatio * 100).toFixed(2)
                  );
                  const approxWinExp =
                    starterSupportCfg.winExpRatio > 0
                      ? Math.round(sup.winPart / starterSupportCfg.winExpRatio)
                      : 0;
                  const parts: string[] = [];
                  if (sup.lossPart > 0) {
                    parts.push(
                      t('summary.starterSupportLossPart', {
                        exp: fmt(sup.lossPart),
                        hp: fmt(sup.hpLost),
                        ratio: ratioStr,
                      })
                    );
                  }
                  if (sup.winPart > 0) {
                    parts.push(
                      t('summary.starterSupportWinPart', {
                        exp: fmt(sup.winPart),
                        winExp: fmt(approxWinExp),
                        pct: winPctNum,
                      })
                    );
                  }
                  if (parts.length === 0) return null;
                  return (
                    <div
                      data-testid="battle-result-starter-support"
                      className="col-span-2 rounded border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-cyan-200"
                    >
                      {t('summary.starterSupportLine', {
                        parts: parts.join(' · '),
                      })}
                    </div>
                  );
                })()}

                {(summary.outcome === 'defeat' || summary.retreated) &&
                  (summary.repairFree ||
                    (summary.repairFeeGross ?? 0) > 0 ||
                    (summary.repairFee ?? 0) > 0) &&
                  (() => {
                    const numLoc = lang === 'vi' ? 'vi-VN' : 'en-US';
                    const payable = Math.max(
                      0,
                      Math.round(summary.repairFee ?? 0)
                    );
                    const grossFee = Math.max(
                      0,
                      Math.round(summary.repairFeeGross ?? payable)
                    );
                    const subsidy = Math.max(
                      0,
                      Math.round(
                        summary.repairSubsidy ?? Math.max(0, grossFee - payable)
                      )
                    );
                    const isFree = payable === 0;
                    return (
                      <div
                        data-testid="battle-result-repair-line"
                        className={`col-span-2 rounded px-2.5 py-1.5 text-[12px] font-mono-nums border ${
                          isFree
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {grossFee > 0
                          ? t('summary.repairBreakdownLine', {
                              fee: grossFee.toLocaleString(numLoc),
                              subsidy: subsidy.toLocaleString(numLoc),
                              payable: payable.toLocaleString(numLoc),
                            })
                          : t('summary.repairFreeLine')}
                      </div>
                    );
                  })()}

                {((summary.retreatPenaltyExp ?? 0) > 0 ||
                  (summary.retreatPenaltyCredit ?? 0) > 0 ||
                  (summary.retreatPenaltyWp ?? 0) > 0) && (
                  <div
                    data-testid="battle-result-retreat-penalty"
                    className="col-span-2 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-rose-300"
                  >
                    {t('summary.retreatPenaltyLine', {
                      exp: Math.round(summary.retreatPenaltyExp ?? 0).toLocaleString(
                        lang === 'vi' ? 'vi-VN' : 'en-US'
                      ),
                      credit: Math.round(
                        summary.retreatPenaltyCredit ?? 0
                      ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                      wp: Math.round(summary.retreatPenaltyWp ?? 0).toLocaleString(
                        lang === 'vi' ? 'vi-VN' : 'en-US'
                      ),
                    })}
                  </div>
                )}

                {!summary.retreated &&
                  summary.outcome === 'defeat' &&
                  (summary.defeatPenaltyExp ?? 0) > 0 && (
                    <div
                      data-testid="battle-result-defeat-exp-penalty"
                      className="col-span-2 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-rose-300"
                    >
                      {t('summary.defeatExpPenaltyLine', {
                        exp: Math.round(
                          summary.defeatPenaltyExp ?? 0
                        ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                      })}
                    </div>
                  )}

                {((summary.voucherCreditRefund ?? 0) > 0 ||
                  (summary.voucherExpRefund ?? 0) > 0) && (
                  <div
                    data-testid="battle-result-voucher-line"
                    className="col-span-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-emerald-300"
                  >
                    {t('summary.voucherLine', {
                      parts: [
                        (summary.voucherCreditRefund ?? 0) > 0
                          ? t('summary.voucherCreditPart', {
                              amount: Math.round(
                                summary.voucherCreditRefund ?? 0
                              ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                            })
                          : null,
                        (summary.voucherExpRefund ?? 0) > 0
                          ? t('summary.voucherExpPart', {
                              amount: Math.round(
                                summary.voucherExpRefund ?? 0
                              ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' / '),
                    })}
                  </div>
                )}

                {summary.supplyDrop &&
                  (summary.supplyDrop.qty > 0 ||
                    (summary.supplyDrop.lostQty ?? 0) > 0) && (
                    <div
                      data-testid="battle-result-supply-drop"
                      className="col-span-2 rounded border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-sky-200"
                    >
                      {summary.supplyDrop.qty > 0
                        ? t('summary.supplyDropLine', {
                            name: getSupplyName(summary.supplyDrop.templateId, t),
                            qty: summary.supplyDrop.qty,
                          })
                        : t('summary.supplyDropLostOnlyLine', {
                            name: getSupplyName(summary.supplyDrop.templateId, t),
                            lost: summary.supplyDrop.lostQty ?? 0,
                          })}
                      {summary.supplyDrop.qty > 0 &&
                      (summary.supplyDrop.lostQty ?? 0) > 0
                        ? t('summary.supplyDropOverflow', {
                            lost: summary.supplyDrop.lostQty ?? 0,
                          })
                        : ''}
                    </div>
                  )}

                {summary.missionSupplyDrop &&
                  (summary.missionSupplyDrop.qty > 0 ||
                    (summary.missionSupplyDrop.lostQty ?? 0) > 0) && (
                    <div
                      data-testid="battle-result-mission-supply-drop"
                      className="col-span-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-emerald-200"
                    >
                      {summary.missionSupplyDrop.qty > 0
                        ? t('summary.supplyDropLine', {
                            name: getSupplyName(
                              summary.missionSupplyDrop.templateId,
                              t
                            ),
                            qty: summary.missionSupplyDrop.qty,
                          })
                        : t('summary.supplyDropLostOnlyLine', {
                            name: getSupplyName(
                              summary.missionSupplyDrop.templateId,
                              t
                            ),
                            lost: summary.missionSupplyDrop.lostQty ?? 0,
                          })}
                      {summary.missionSupplyDrop.qty > 0 &&
                      (summary.missionSupplyDrop.lostQty ?? 0) > 0
                        ? t('summary.supplyDropOverflow', {
                            lost: summary.missionSupplyDrop.lostQty ?? 0,
                          })
                        : ''}
                    </div>
                  )}

                {summary.outcome === 'victory' && summary.baseFund && (
                  <div
                    data-testid="battle-result-base-fund"
                    className="col-span-2 rounded border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[12px] font-mono-nums text-cyan-200 break-words"
                  >
                    {summary.baseFund.sectorId
                      ? t('summary.baseFundLine', {
                          base: getSectorName(lang, summary.baseFund.sectorId),
                          cr: Math.max(
                            0,
                            Math.round(summary.baseFund.cr)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                          wp: Math.max(
                            0,
                            Math.round(summary.baseFund.wp)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                          taxCr: Math.max(
                            0,
                            Math.round(summary.baseFund.taxCr)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                          taxWp: Math.max(
                            0,
                            Math.round(summary.baseFund.taxWp)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                        })
                      : t('summary.baseFundNationOnlyLine', {
                          cr: Math.max(
                            0,
                            Math.round(summary.baseFund.taxCr)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                          wp: Math.max(
                            0,
                            Math.round(summary.baseFund.taxWp)
                          ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                        })}
                    {summary.baseFund.capped
                      ? t('summary.baseFundCappedSuffix')
                      : ''}
                  </div>
                )}

                {summary.guardianKill && (() => {
                  const gk = summary.guardianKill;
                  const numLoc = lang === 'vi' ? 'vi-VN' : 'en-US';
                  const parsedExp = gk.expCardId
                    ? parseBuffCardId(gk.expCardId)
                    : null;
                  const expLabel = parsedExp
                    ? getBuffCardName(lang, parsedExp.kind, parsedExp.tier)
                    : t('guardian.result.rewardExpCard');
                  const creditVoucher = gk.creditVoucherId
                    ? getVoucherById(gk.creditVoucherId, adminConfig)
                    : undefined;
                  const creditLabel = creditVoucher
                    ? `${t('guardian.result.rewardCreditCard')} (${creditVoucher.value.toLocaleString(numLoc)} CR)`
                    : t('guardian.result.rewardCreditCard');
                  const rows: Array<{ key: string; label: string; amount: string }> = [];
                  if (gk.cr > 0) {
                    rows.push({
                      key: 'cr',
                      label: t('guardian.result.rewardCr'),
                      amount: `+${gk.cr.toLocaleString(numLoc)} CR`,
                    });
                  }
                  if (gk.wp > 0) {
                    rows.push({
                      key: 'wp',
                      label: t('guardian.result.rewardWp'),
                      amount: `+${gk.wp.toLocaleString(numLoc)} WP`,
                    });
                  }
                  if (gk.expCards > 0) {
                    rows.push({
                      key: 'expCards',
                      label: expLabel,
                      amount: `×${gk.expCards.toLocaleString(numLoc)}`,
                    });
                  }
                  if (gk.creditCards > 0) {
                    rows.push({
                      key: 'creditCards',
                      label: creditLabel,
                      amount: `×${gk.creditCards.toLocaleString(numLoc)}`,
                    });
                  }
                  if (gk.skillChestsActive > 0) {
                    rows.push({
                      key: 'skillChestsActive',
                      label: t('guardian.result.rewardSkillChestActive'),
                      amount: `×${gk.skillChestsActive.toLocaleString(numLoc)}`,
                    });
                  }
                  if (gk.skillChestsPassive > 0) {
                    rows.push({
                      key: 'skillChestsPassive',
                      label: t('guardian.result.rewardSkillChestPassive'),
                      amount: `×${gk.skillChestsPassive.toLocaleString(numLoc)}`,
                    });
                  }
                  return (
                    <div
                      data-testid="battle-result-guardian-reward"
                      className="col-span-2 rounded border border-amber-400/50 bg-amber-500/10 p-2.5 sm:p-3 space-y-1.5 min-w-0"
                    >
                      <div className="text-[13px] font-bold text-amber-200 break-words">
                        {t('guardian.result.killTitle', { name: gk.guardianName })}
                      </div>
                      {rows.length > 0 && (
                        <ul className="space-y-1 text-[12px] font-mono-nums">
                          {rows.map((r) => (
                            <li
                              key={r.key}
                              className="flex items-center justify-between gap-2 text-slate-100"
                            >
                              <span className="truncate text-slate-300">{r.label}</span>
                              <span className="font-semibold text-amber-300 whitespace-nowrap shrink-0">
                                {r.amount}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {gk.skippedNames && gk.skippedNames.length > 0 && (
                        <div className="text-[11px] text-slate-400 break-words">
                          {t('guardian.result.rewardSkippedNote', {
                            items: gk.skippedNames.join(', '),
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="rounded border border-slate-800 bg-[#090D14] p-2.5 sm:p-3">
                  <div className="text-[12px] text-slate-400">
                    {t('summary.hostilesDestroyed')}
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[15px] font-semibold text-slate-200">
                    {summary.enemiesDestroyed} / {summary.totalEnemies}
                  </div>
                </div>

                <div className="rounded border border-slate-800 bg-[#090D14] p-2.5 sm:p-3">
                  <div className="text-[12px] text-slate-400">
                    {t('summary.alliesSurviving')}
                  </div>
                  <div className="mt-0.5 font-mono-nums text-[15px] font-semibold text-slate-200">
                    {summary.alliesSurviving} /{' '}
                    {summary.totalAllies ?? summary.allySize ?? squadSize}
                  </div>
                </div>
              </div>

              {/* Salvaged Drops (up to 3 rows visible cleanly; inner scroll beyond 3) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                    <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{t('summary.dropsTitle')}</span>
                  </span>
                  <span className="font-mono-nums">
                    {t('common.itemCount', {
                      count: summary.droppedItems.length,
                    })}
                  </span>
                </div>

                {summary.droppedItems.length === 0 ? (
                  <div
                    data-testid="battle-result-empty-drops"
                    className="rounded border border-slate-800/80 bg-[#090D14] px-3 py-2.5 text-[13px] text-slate-500"
                  >
                    {t('summary.noDrops')}
                  </div>
                ) : (
                  <div
                    data-testid="battle-result-drops-list"
                    className="space-y-1.5 max-h-[176px] overflow-y-auto tactical-scroll"
                  >
                    {summary.droppedItems.map((inst) => {
                      const stats = getEffectiveItemStats(inst);
                      const itemName = getItemInstanceName(lang, inst);
                      return (
                        <div
                          key={inst.instanceId}
                          className={`rounded border bg-[#090D14] px-3 py-2 flex items-center justify-between gap-2 ${
                            RARITY_META[inst.rarity].borderClass
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              title={itemName}
                              className={`text-[13px] font-semibold truncate ${
                                RARITY_META[inst.rarity].textClass
                              }`}
                            >
                              {itemName}
                            </div>
                            <div className="text-[12px] text-slate-400">
                              {getSlotLabel(lang, inst.slot)} ·{' '}
                              {getRarityLabel(lang, inst.rarity)} · T{inst.tier}{' '}
                              · {inst.rollQuality}%
                            </div>
                          </div>
                          <div className="text-right font-mono-nums text-[12px] text-emerald-400 shrink-0">
                            {STAT_KEYS.filter((k) => stats[k] > 0)
                              .map(
                                (k) => `+${stats[k]} ${getStatShort(lang, k)}`
                              )
                              .join(' ')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky 2x2 button bar on phone; single 4-button row on desktop/tablet */}
        <div className="shrink-0 sticky bottom-0 border-t border-slate-800 bg-[#0E1521] pb-safe">
          <div className="px-4 py-3 sm:px-6 sm:py-4">
            <div
              data-testid="battle-result-actions"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              <button
                type="button"
                data-testid="battle-open-report-btn"
                onClick={onOpenReport}
                className="min-h-[44px] px-2.5 sm:px-3 rounded-lg border border-sky-500/50 bg-sky-500/12 hover:bg-sky-500/22 text-sky-200 font-semibold text-[12px] sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{t('stats.reportBtn')}</span>
              </button>
              <button
                type="button"
                data-testid="battle-outcome-log-btn"
                onClick={onOpenLog}
                className="min-h-[44px] px-2.5 sm:px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-[12px] sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ScrollText className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{t('stats.openCombatLog')}</span>
              </button>
              <button
                type="button"
                data-testid="battle-result-hangar-btn"
                onClick={onReturnHangar}
                className="min-h-[44px] px-2.5 sm:px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[12px] sm:text-[13px] inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('nav.returnHangar')}
              </button>
              <button
                type="button"
                data-testid="battle-result-next-btn"
                onClick={onNextSortie}
                className="min-h-[44px] px-2.5 sm:px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[12px] sm:text-[13px] inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('summary.nextSortie')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
