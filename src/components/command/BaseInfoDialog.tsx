import { BtnIcon } from '../BtnIcon';
import { AlertTriangle, Building2, ShieldCheck, Skull, Swords } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { getRosterById } from '../../data/characterRoster';
import { getMapNodeById } from '../../data/maps';
import { computeClashChancePct, getFrontierPairs } from '../../engine/baseClashes';
import {
  computeBaseMonthlyUpkeep,
  computeMonthlyIncomeSplit,
  getBaseGarrisonCap,
} from '../../engine/baseEconomy';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseEffectivePopCap } from '../../engine/capitalScale';
import { getBaseSiege } from '../../engine/baseSiege';
import { buildHostileBaseIntelLines } from '../../engine/enemyBaseIntel';
import {
  canSeeIntel,
  getEnemyIntelLevel,
  getHostileBaseManagers,
} from '../../engine/enemyFaction';
import { isContested, isVisible } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { getActivePirateIncidentForNode } from '../../engine/pirates';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { formatWorldDuration } from '../../utils/worldClockView';
import { BaseGearWarehouseSection } from '../base/BaseGearWarehouseSection';
import { BaseCivilForceSection } from '../base/BaseCivilForceSection';
import { safeGetSectorDisplayName } from './BaseLinkChip';
import { useCommandReadOnly } from './CommandReadOnlyContext';

export interface BaseInfoDialogProps {
  sectorId: string;
  onClose: () => void;
}

export function BaseInfoDialog({ sectorId, onClose }: BaseInfoDialogProps) {
  const { lang, t } = useI18n();
  const { inBattle } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);

  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );

  const node = useMemo(() => getMapNodeById(sectorId), [sectorId]);
  const baseName = safeGetSectorDisplayName(lang, sectorId);
  const baseState = pilot.baseStates?.[sectorId];
  const faction = baseState?.faction ?? 'neutral';
  const isAllied = faction === 'allied';
  const visible = isAllied || isVisible(pilot, sectorId);
  const intelLevel = useMemo(
    () => getEnemyIntelLevel(pilot, sectorId),
    [pilot, sectorId]
  );
  const life = baseState?.life;

  const pirateIncident = useMemo(
    () => getActivePirateIncidentForNode(pilot, sectorId, adminConfig?.pirates),
    [pilot, sectorId, adminConfig?.pirates]
  );
  const contested = useMemo(
    () => !isAllied && visible && isContested(pilot, sectorId),
    [isAllied, visible, pilot, sectorId]
  );
  const underAttack = Boolean(baseState?.underAttack) && visible;

  const statusTags = useMemo(() => {
    const tags: Array<{
      id: 'contested' | 'pirate' | 'raid';
      label: string;
      toneClass: string;
    }> = [];
    if (contested) {
      tags.push({
        id: 'contested',
        label: t('command.infoDialog.statusContested'),
        toneClass: 'border-amber-500/60 bg-amber-500/15 text-amber-200',
      });
    }
    if (pirateIncident && visible) {
      tags.push({
        id: 'pirate',
        label: t('command.infoDialog.statusPirate'),
        toneClass: 'border-rose-500/60 bg-rose-950/70 text-rose-200',
      });
    }
    if (underAttack) {
      tags.push({
        id: 'raid',
        label: t('command.infoDialog.statusRaid'),
        toneClass: 'border-red-500/60 bg-red-500/15 text-red-200',
      });
    }
    return tags;
  }, [contested, pirateIncident, visible, underAttack, t]);

  const alliedMetrics = useMemo(() => {
    if (!isAllied || !node) return null;
    const baseType = node.baseType;
    const tier = Math.max(
      1,
      Math.min(
        lifeCfg.tiers.length,
        Math.round(life?.tier ?? lifeCfg.startTierByType[baseType] ?? 1)
      )
    );
    const tierRow = lifeCfg.tiers[tier - 1] ?? lifeCfg.tiers[0];
    const mods = life
      ? getBaseModifiers(
          {
            baseType,
            tier: life.tier,
            traits: life.traits,
            buildings: life.buildings
              .filter((b) => b.level > 0)
              .map((b) => ({
                id: b.id,
                level: b.level,
                prebuilt: b.prebuilt,
              })),
            pop: life.pop,
            garrison: life.garrison,
            support: life.support,
            effects: life.effectRows,
          },
          lifeCfg
        )
      : null;
    const basePopCap = getBaseEffectivePopCap(life, baseType, lifeCfg, 100);
    const popCap = getBaseEffectivePopCap(
      life,
      baseType,
      lifeCfg,
      mods?.popCapMultPct ?? 100
    );
    const pop = Math.max(
      0,
      Math.round(
        life?.pop ??
          Math.round(basePopCap * (lifeCfg.population.startPopPct / 100))
      )
    );
    const baseFund = Math.max(0, Math.round(life?.fund ?? 0));
    const incomeSplit = computeMonthlyIncomeSplit(
      pilot.baseStates ?? {},
      lifeCfg,
      [node]
    );
    const monthlyIncome = Math.max(
      0,
      Math.round(incomeSplit.perBaseFundCredit[sectorId] ?? 0)
    );
    const monthlyUpkeep = life ? computeBaseMonthlyUpkeep(life, lifeCfg) : 0;
    const garrisonCap = life
      ? getBaseGarrisonCap(life, baseType, lifeCfg)
      : Math.max(0, Math.round(tierRow?.garrisonCap ?? 0));
    const garrisonReady = Math.max(
      0,
      Math.round(life?.garrison?.ready ?? tierRow?.garrisonStart ?? 0)
    );
    const supplyPct = Math.round(life?.supply ?? 0);
    const siege = getBaseSiege(
      baseState,
      baseType,
      adminConfig?.baseSiege,
      lifeCfg
    );
    return {
      pop,
      popCap,
      baseFund,
      monthlyIncome,
      monthlyUpkeep,
      garrisonReady,
      garrisonCap,
      supplyPct,
      siege,
    };
  }, [isAllied, node, life, lifeCfg, pilot.baseStates, sectorId, baseState, adminConfig?.baseSiege]);

  const securityInfo = useMemo(() => {
    if (!isAllied || !life) return null;
    const score = Math.round(life.score);
    const { band } = getSecurityBand(score, lifeCfg);
    const label = lang === 'en' ? band.labelEn : band.labelVi;
    return { score, colorHex: band.colorHex, label };
  }, [isAllied, life, lifeCfg, lang]);

  const frontierPairs = useMemo(() => {
    if (!isAllied) return [];
    return getFrontierPairs(pilot, lifeCfg)
      .filter((pair) => pair.alliedId === sectorId)
      .map((pair) => ({
        hostileId: pair.hostileId,
        hostileName: safeGetSectorDisplayName(lang, pair.hostileId),
        tension: Math.round(pair.tension),
        chancePct: Math.round(computeClashChancePct(pair.tension, lifeCfg)),
      }));
  }, [isAllied, pilot, lifeCfg, sectorId, lang]);

  const alliedManagerDisplay = useMemo(() => {
    if (!isAllied) return null;
    if (!nationCfg.switches.managers) {
      return t('command.bases.deputy');
    }
    const ids = getBaseManagers(pilot, sectorId);
    if (ids.length === 0) {
      return t('command.bases.deputy');
    }
    return ids.map((id) => getRosterById(id)?.name ?? id).join(', ');
  }, [isAllied, nationCfg.switches.managers, pilot, sectorId, t]);

  const raidInfo = useMemo(() => {
    if (!isAllied || !baseState?.underAttack) return null;
    const otherName = baseState.attackFromSectorId
      ? safeGetSectorDisplayName(lang, baseState.attackFromSectorId)
      : '—';
    const remainingDays =
      baseState.raidDeadlineDay !== undefined
        ? Math.max(0, baseState.raidDeadlineDay - rawWorldDay)
        : null;
    return { otherName, remainingDays };
  }, [isAllied, baseState, lang, rawWorldDay]);

  const hostileIntel = useMemo(() => {
    if (isAllied || !node) return null;
    const lines = buildHostileBaseIntelLines(
      baseState,
      node.baseType,
      intelLevel,
      adminConfig,
      lang,
      t
    );
    const showMgr =
      faction === 'hostile' &&
      canSeeIntel('mgrName', intelLevel, adminConfig);
    const mgrIds = showMgr ? getHostileBaseManagers(pilot, sectorId) : [];
    const managerLine = showMgr
      ? mgrIds.length > 0
        ? mgrIds.map((id) => getRosterById(id)?.name ?? id).join(', ')
        : t('command.infoDialog.noManager')
      : null;

    const anyIntel = Boolean(
      lines.siegeLine ||
        lines.garrisonLine ||
        lines.securityLine ||
        lines.buildingsLine ||
        managerLine
    );
    return { ...lines, managerLine, anyIntel };
  }, [isAllied, node, baseState, intelLevel, adminConfig, lang, t, faction, pilot, sectorId]);

  const showHeaderMetadata = isAllied || visible;

  const handleViewOnMap = () => {
    if (!visible || inBattle) return;
    onClose();
    openBaseScreen(null);
    setActiveTab('map');
    selectSector(sectorId);
    requestMapFocus(sectorId);
  };

  return (
    <div
      className={`fixed inset-0 ${inBattle ? 'z-[90]' : 'z-[60]'} bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="base-info-title"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="base-info-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[min(560px,92vw)] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700/80 bg-[#0E1521] shadow-2xl overflow-hidden min-w-0"
      >
        {/* Header */}
        <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5 border-b border-slate-800/80 flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded border border-sky-500/40 bg-sky-500/10 flex items-center justify-center text-sky-300 shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2
                id="base-info-title"
                data-testid="base-info-title"
                className="font-display text-sm sm:text-base font-bold text-slate-50 truncate"
              >
                {t('command.infoDialog.title', { base: baseName })}
              </h2>
              {showHeaderMetadata && node && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
                  <span>{t(`map.baseType.${node.baseType}` as never)}</span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-mono-nums font-semibold text-slate-100">
                    Lv{node.baseLevel}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span
                    data-testid="base-info-faction"
                    className={
                      isAllied
                        ? 'text-emerald-300 font-semibold'
                        : faction === 'hostile'
                          ? 'text-rose-300 font-semibold'
                          : 'text-slate-300 font-semibold'
                    }
                  >
                    {t(`map.faction.${faction}` as never)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable read-only body */}
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll px-4 py-3 sm:px-5 space-y-3 min-w-0">
          {!isAllied && !visible && !hostileIntel?.anyIntel ? (
            <section
              data-testid="base-info-no-intel"
              className="rounded border border-slate-800 bg-slate-950/60 p-3 text-xs sm:text-sm text-slate-300"
            >
              {t('command.infoDialog.noIntel')}
            </section>
          ) : (
            <>
              {/* Status tags (visible bases only) */}
              {showHeaderMetadata && (
                <section
                  data-testid="base-info-status"
                  className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 text-xs sm:text-sm min-w-0"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {t('command.infoDialog.sectionOverview')}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {statusTags.length > 0 ? (
                      statusTags.map((tag) => (
                        <span
                          key={tag.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${tag.toneClass}`}
                        >
                          {tag.id === 'contested' && (
                            <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {tag.id === 'pirate' && (
                            <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {tag.id === 'raid' && (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{tag.label}</span>
                        </span>
                      ))
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('command.infoDialog.noStatus')}</span>
                      </span>
                    )}
                  </div>
                </section>
              )}

              {/* Allied full details */}
              {isAllied && alliedMetrics && (
                <>
                  <section
                    data-testid="base-info-economy"
                    className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm min-w-0"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t('command.dialog.sectionEconomy')}
                    </h3>
                    <div className="font-mono-nums text-slate-200">
                      {t('command.infoDialog.population', {
                        pop: alliedMetrics.pop.toLocaleString(locale),
                        cap: alliedMetrics.popCap.toLocaleString(locale),
                      })}
                    </div>
                    <div className="font-mono-nums text-slate-200">
                      {t('command.dialog.baseFund', {
                        amount: alliedMetrics.baseFund.toLocaleString(locale),
                      })}
                    </div>
                    <div className="font-mono-nums text-emerald-300">
                      {t('command.dialog.monthlyIncome', {
                        amount: alliedMetrics.monthlyIncome.toLocaleString(locale),
                      })}
                    </div>
                    <div className="font-mono-nums text-slate-200">
                      {t('command.dialog.monthlyUpkeep', {
                        amount: alliedMetrics.monthlyUpkeep.toLocaleString(locale),
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-nums text-slate-200">
                      <span>
                        {t('command.dialog.garrison', {
                          ready: alliedMetrics.garrisonReady,
                          cap: alliedMetrics.garrisonCap,
                        })}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span>
                        {t('command.dialog.supply', {
                          pct: alliedMetrics.supplyPct,
                        })}
                      </span>
                    </div>
                    <div className="font-mono-nums text-cyan-200">
                      {t('command.infoDialog.siege', {
                        shield: alliedMetrics.siege.shield.toLocaleString(locale),
                        maxShield:
                          alliedMetrics.siege.maxShield.toLocaleString(locale),
                        hp: alliedMetrics.siege.hp.toLocaleString(locale),
                        maxHp: alliedMetrics.siege.maxHp.toLocaleString(locale),
                      })}
                    </div>
                  </section>

                  {securityInfo && (
                    <section
                      data-testid="base-info-security"
                      className="rounded border border-slate-800 bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
                    >
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        {t('command.dialog.sectionSecurity')}
                      </h3>
                      <span
                        style={{
                          borderColor: securityInfo.colorHex,
                          color: securityInfo.colorHex,
                        }}
                        className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-900 text-xs font-medium font-mono-nums"
                      >
                        {securityInfo.label} ({securityInfo.score})
                      </span>
                    </section>
                  )}

                  <section
                    data-testid="base-info-clash"
                    className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm min-w-0"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t('command.dialog.sectionClash')}
                    </h3>
                    {raidInfo ? (
                      <div className="text-rose-300 font-medium break-words">
                        {raidInfo.remainingDays !== null
                          ? t('command.dialog.activeRaid', {
                              other: raidInfo.otherName,
                              duration: formatWorldDuration(
                                raidInfo.remainingDays,
                                lang
                              ),
                            })
                          : t('command.dialog.activeRaidNoDeadline', {
                              other: raidInfo.otherName,
                            })}
                      </div>
                    ) : (
                      <div className="text-slate-300">
                        {t('command.dialog.noClash')}
                      </div>
                    )}
                    {frontierPairs.map((pair) => (
                      <div
                        key={pair.hostileId}
                        className="font-mono-nums text-xs text-slate-300 break-words"
                      >
                        {t('command.dialog.frontierTension', {
                          other: pair.hostileName,
                          tension: pair.tension,
                          chance: pair.chancePct,
                        })}
                      </div>
                    ))}
                  </section>

                  <section
                    data-testid="base-info-manager"
                    className="rounded border border-slate-800 bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t('command.dialog.sectionManager')}
                    </h3>
                    <span className="text-slate-100 font-medium break-words">
                      {alliedManagerDisplay}
                    </span>
                  </section>
                </>
              )}

              {/* Hostile/neutral intel-gated details */}
              {!isAllied && hostileIntel && (
                <section
                  data-testid="base-info-hostile-intel"
                  className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm min-w-0"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {t('command.infoDialog.sectionIntel')}
                  </h3>
                  {hostileIntel.anyIntel ? (
                    <div className="space-y-1 text-slate-200">
                      {hostileIntel.siegeLine && (
                        <div className="font-mono-nums">{hostileIntel.siegeLine}</div>
                      )}
                      {hostileIntel.garrisonLine && (
                        <div className="font-mono-nums">{hostileIntel.garrisonLine}</div>
                      )}
                      {hostileIntel.securityLine && (
                        <div>{hostileIntel.securityLine}</div>
                      )}
                      {hostileIntel.buildingsLine && (
                        <div>{hostileIntel.buildingsLine}</div>
                      )}
                      {hostileIntel.managerLine && (
                        <div>
                          {t('command.dialog.sectionManager')}:{' '}
                          <span className="font-medium text-slate-100">
                            {hostileIntel.managerLine}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p
                      data-testid="base-info-no-intel"
                      className="text-slate-300"
                    >
                      {t('command.infoDialog.noIntel')}
                    </p>
                  )}
                  {!isAllied && faction === 'hostile' && (
                    <div className="pt-2 space-y-2">
                      <BaseGearWarehouseSection sectorId={sectorId} compact />
                      <BaseCivilForceSection sectorId={sectorId} />
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-5 border-t border-slate-800/80 bg-[#0B111C] flex flex-col items-end gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center justify-end gap-2 w-full min-w-0">
            {!inBattle && (
              <button data-tone="see"
                type="button"
                data-testid="base-info-view-map"
                disabled={!visible}
                onClick={handleViewOnMap}
                className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              ><BtnIcon n="map" gap />
                {t('command.dialog.viewOnMap')}
              </button>
            )}
            <button data-tone="quiet"
              type="button"
              data-testid="base-info-close"
              onClick={onClose}
              className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
            ><BtnIcon n="cancel" gap />
              {t('command.dialog.close')}
            </button>
          </div>
          {!inBattle && !visible && (
            <p
              data-testid="base-info-not-visible-note"
              className="text-xs text-slate-400 text-right"
            >
              {t('command.infoDialog.notVisibleOnMap')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
