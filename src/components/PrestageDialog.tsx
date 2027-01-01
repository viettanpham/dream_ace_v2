import { BtnIcon } from './BtnIcon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getActiveMap, getMapNodeById } from '../data/maps';
import { getStatusKey, isDebuffType } from '../data/statusEffects';
import { getCatalogRowForStatus } from '../data/statusIconMap';
import { getBaseCombatSkillName } from '../data/baseCombatSkills';
import { getBaseBuffView, getTangVienInfo } from '../engine/baseBuffs';
import { evaluateBaseCombatSkillsAtBattleStart } from '../engine/baseCombatSkills';
import {
  evaluateCapitalDefenseAtBattleStart,
  sanitizeCapitalDefenseConfig,
} from '../engine/capitalDefense';
import {
  canSeeIntel,
  getBattleEnemyIntel,
  getEnemyIntelLevel,
  type EnemyIntelPilotSlice,
} from '../engine/enemyFaction';
import { getCommanderPickOptions, isCommanderFleet } from '../engine/fleets';
import {
  getForceCommitView,
  planBattleForceCommit,
  releaseBaseGear,
} from '../engine/forceCommit';
import { sanitizeGearRecoveryConfig } from '../engine/gearRecovery';
import { getBattleActingNationBuffs } from '../engine/nationBuffs';
import { isPirateIncidentId } from '../engine/pirates';
import { getVisibleWorldOps } from '../engine/worldOps';
import {
  getWorldOpEffectLine,
  getWorldOpKindLabel,
  isSectorInWorldOp,
} from '../utils/worldOpDisplay';
import {
  buildAllySupplyBagSummary,
  buildEnemySupplyBagSummary,
  buildPrestageSummary,
  countAppliedPrestageBuffs,
  formatPrestageBuffChip,
  shouldUseGroupedPrestage,
  type PrestageSideSummary,
} from '../engine/prestage';
import type { BattleSupplyRow } from '../engine/supplies';
import {
  getWorldLevelView,
  isBattleKindInEnemyFloor,
  sanitizeWorldLevelConfig,
} from '../engine/worldLevel';
import { getAreaEffectsAt } from '../engine/worldFx';
import { getClassName, getSectorName, getStatusLabel } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type {
  AdminConfig,
  BattleKind,
  BattleState,
  CombatSide,
  CombatUnit,
  Language,
  PilotAccount,
} from '../types/game';
import {
  getEnemyNationName,
  resolveBattleSideLabel,
  useBattleLayoutMode,
} from '../utils/battleDisplay';
import {
  getBattleRelevantEvents,
  resolveBattleActiveEvents,
} from '../utils/eventUi';
import { useShowAdditionalInfo } from '../utils/showAdditionalInfo';
import { BaseBuffChip, BaseBuffList } from './base/BaseBuffList';
import { BattleEventStrip } from './BattleEventStrip';
import { BottomSheet } from './BottomSheet';
import { CatalogIcon } from './CatalogIcon';
import { ForceCommitPanel } from './ForceCommitPanel';
import { LevelBadge } from './LevelBadge';

type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

export interface PrestageDialogProps {
  battle: BattleState;
  supplyRows: readonly BattleSupplyRow[];
  adminConfig: AdminConfig;
  autoLoopActive: boolean;
  lang: Language;
  t: TranslateFn;
  onConfirm: () => void;
  onCancel?: () => void;
  onToggleSpareGear?: (use: boolean) => void;
  onChangeCmdrPick?: (cmdrPick: number | undefined) => void;
  pilot?: EnemyIntelPilotSlice | null;
}

const KIND_BADGE_CLASSES: Record<BattleKind, string> = {
  assault: 'bg-rose-500/20 border-rose-500/50 text-rose-200',
  defend: 'bg-sky-500/20 border-sky-500/50 text-sky-200',
  patrol: 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200',
  mission: 'bg-violet-500/20 border-violet-500/50 text-violet-200',
  event: 'bg-amber-500/20 border-amber-500/50 text-amber-200',
  raid: 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200',
};

function formatMixText(
  summary: PrestageSideSummary,
  lang: Language,
  t: TranslateFn
): string {
  if (summary.byClass.length === 0) return '—';
  const parts = summary.byClass.map(
    (c) => `${c.count} ${getClassName(lang, c.classId)}`
  );
  return t('prestage.mixPrefix', { mix: parts.join(', ') });
}

export function PrestageDialog({
  battle,
  supplyRows,
  adminConfig,
  autoLoopActive,
  lang,
  t,
  onConfirm,
  onCancel,
  onToggleSpareGear,
  onChangeCmdrPick,
  pilot: pilotProp,
}: PrestageDialogProps) {
  const storePilot = useGameStore((s) => s.pilot);
  const storeSetPrestageUseSpareGear = useGameStore(
    (s) => s.setPrestageUseSpareGear
  );
  const storeSetPrestageCmdrPick = useGameStore((s) => s.setPrestageCmdrPick);
  const pilot = pilotProp !== undefined ? pilotProp : storePilot;
  const layoutMode = useBattleLayoutMode();
  const isPhonePortrait = layoutMode === 'phone-portrait';
  const [phoneTab, setPhoneTab] = useState<CombatSide>('ally');
  const [showBaseBuffDetails, setShowBaseBuffDetails] = useState<boolean>(
    () => !isPhonePortrait
  );

  const allyNationName = t('command.overview.vssLeaderSubtitle');
  const enemyNationName = getEnemyNationName(
    pilot as Pick<PilotAccount, 'enemyFaction'> | null,
    adminConfig?.mapPack,
    getActiveMap()
  );
  const allySideLabel = resolveBattleSideLabel('ally', {
    allyNationName,
    fallbackLabel: t('prestage.sideAlly'),
  });
  const enemySideLabel = resolveBattleSideLabel('enemy', {
    enemyNationName,
    fallbackLabel: t('prestage.sideEnemy'),
  });
  const allyTabLabel = resolveBattleSideLabel('ally', {
    allyNationName,
    fallbackLabel: t('prestage.tabAlly'),
  });
  const enemyTabLabel = resolveBattleSideLabel('enemy', {
    enemyNationName,
    fallbackLabel: t('prestage.tabEnemy'),
  });

  const loopKey = `${autoLoopActive ? 1 : 0}:${battle.sectorId}:${battle.turnCounter}`;
  const confirmedForKeyRef = useRef<string | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  useEffect(() => {
    if (!autoLoopActive) {
      confirmedForKeyRef.current = null;
      return;
    }
    if (confirmedForKeyRef.current === loopKey) return;
    confirmedForKeyRef.current = loopKey;
    onConfirmRef.current();
  }, [autoLoopActive, loopKey]);

  const isGrouped = useMemo(
    () => shouldUseGroupedPrestage(battle.units, adminConfig),
    [battle.units, adminConfig]
  );

  const allySummary = useMemo(
    () => buildPrestageSummary(battle.units, 'ally', true),
    [battle.units]
  );

  const enemySummary = useMemo(
    () => buildPrestageSummary(battle.units, 'enemy', true),
    [battle.units]
  );

  const allyUnits = useMemo(
    () => battle.units.filter((u) => u.side === 'ally' && u.alive),
    [battle.units]
  );

  const enemyUnits = useMemo(
    () => battle.units.filter((u) => u.side === 'enemy' && u.alive),
    [battle.units]
  );

  const totalAllyBuffs = useMemo(
    () => countAppliedPrestageBuffs(battle.units, 'ally'),
    [battle.units]
  );

  const unitNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of battle.units) {
      map.set(u.id, u.name);
    }
    return map;
  }, [battle.units]);

  const allySupplyEntries = useMemo(
    () =>
      buildAllySupplyBagSummary(battle.units, battle.supplyByUnit, supplyRows),
    [battle.units, battle.supplyByUnit, supplyRows]
  );

  const allySupplyText = useMemo(
    () =>
      allySupplyEntries
        .map(
          (entry) =>
            `${t(`prestage.supplyFamily.${entry.family}` as TranslationKey)} T${entry.tier} x${entry.count}`
        )
        .join(' · '),
    [allySupplyEntries, t]
  );

  const enemyIntelLevel = useMemo(
    () => getBattleEnemyIntel(pilot, battle.sectorId, battle.kind),
    [pilot, battle.sectorId, battle.kind]
  );

  const enemyBagSummary = useMemo(
    () => buildEnemySupplyBagSummary(battle.units, battle.supplyByUnit),
    [battle.units, battle.supplyByUnit]
  );

  const showEnemyBagFull = canSeeIntel('bagFull', enemyIntelLevel, adminConfig);
  const showEnemyBagRecovery = canSeeIntel(
    'bagRecovery',
    enemyIntelLevel,
    adminConfig
  );

  const enemyBagFullText = useMemo(
    () =>
      enemyBagSummary.entries
        .map(
          (entry) =>
            `${t(`prestage.supplyFamily.${entry.family}` as TranslationKey)} T${entry.tier} x${entry.count}`
        )
        .join(' · '),
    [enemyBagSummary.entries, t]
  );

  const enemyBagRecoveryText = useMemo(() => {
    const groups: string[] = [];
    if (enemyBagSummary.hpCount > 0) {
      groups.push(
        `${t('prestage.enemyBagRecovery.hp')} ${enemyBagSummary.hpCount}`
      );
    }
    if (enemyBagSummary.shieldCount > 0) {
      groups.push(
        `${t('prestage.enemyBagRecovery.shield')} ${enemyBagSummary.shieldCount}`
      );
    }
    if (enemyBagSummary.spCount > 0) {
      groups.push(
        `${t('prestage.enemyBagRecovery.sp')} ${enemyBagSummary.spCount}`
      );
    }
    if (enemyBagSummary.otherCount > 0) {
      groups.push(
        `${t('prestage.enemyBagRecovery.other')} ${enemyBagSummary.otherCount}`
      );
    }
    return groups.join(' · ');
  }, [enemyBagSummary, t]);

  const refLevel =
    allySummary.commander?.level ??
    allyUnits[0]?.level ??
    1;

  const iconMods = adminConfig.iconCatalogMods;
  const battleKind: BattleKind = battle.kind ?? 'assault';
  const prestageNowMs = useMemo(
    () => battle.startedAtMs ?? Date.now(),
    [battle.sectorId, battle.kind, battle.startedAtMs, battle.activeEventIds]
  );
  const pilotForEvents = (pilot as PilotAccount | null) ?? storePilot;
  const showAdditionalInfo = useShowAdditionalInfo();
  const battleEventRows = useMemo(() => {
    const activeEvents = resolveBattleActiveEvents({
      activeEventIds: battle.activeEventIds,
      pilot: pilotForEvents,
      adminConfig,
      battleKind,
      sectorId: battle.sectorId,
      nowMs: prestageNowMs,
    });
    return getBattleRelevantEvents(activeEvents, 'player', {
      lang,
      eventState: pilotForEvents?.eventState,
      nowMs: prestageNowMs,
      timeZone: adminConfig.eventTimezone,
      pilot: pilotForEvents,
      adminConfig,
      showAdditionalInfo,
    });
  }, [
    battle.activeEventIds,
    battle.sectorId,
    battleKind,
    pilotForEvents,
    adminConfig,
    prestageNowMs,
    lang,
    showAdditionalInfo,
  ]);

  const isPirateBattle =
    battleKind === 'event' && isPirateIncidentId(battle.sourceId);
  const worldLevelCfg = sanitizeWorldLevelConfig(adminConfig?.worldLevel);
  const worldLevelView = getWorldLevelView(
    pilot as Partial<PilotAccount> | null,
    adminConfig
  );
  const showWorldLevelLine =
    worldLevelView.active &&
    worldLevelView.enemyFloor > 0 &&
    isBattleKindInEnemyFloor(
      battleKind,
      isPirateBattle,
      worldLevelCfg.enemyFloor.kinds
    );

  // Multi-battle loop skips PrestageDialog completely (acts like countdown 0)
  if (autoLoopActive) {
    return null;
  }

  const confirmButton = (
    <button data-tone="attack"
      type="button"
      data-testid="prestage-confirm-btn"
      onClick={onConfirm}
      className={`${
        isPhonePortrait ? 'w-full h-[44px] min-h-[44px]' : 'min-h-[40px] px-6'
      } rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap`}
    ><BtnIcon n="attack" gap />
      {t('prestage.confirm')}
    </button>
  );

  const cancelButton = (
    <button data-tone="quiet"
      type="button"
      data-testid="prestage-cancel-btn"
      onClick={() => onCancel?.()}
      className={`${
        isPhonePortrait ? 'w-full h-[44px] min-h-[44px]' : 'min-h-[40px] px-4'
      } rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap`}
    ><BtnIcon n="cancel" gap />
      {t('prestage.cancel')}
    </button>
  );

  const footerActions = (
    <div
      data-testid="prestage-footer"
      className={
        isPhonePortrait
          ? 'grid grid-cols-2 gap-2 w-full'
          : 'flex items-center justify-end gap-2.5'
      }
    >
      {cancelButton}
      {confirmButton}
    </div>
  );

  const kindLabel = t(`battle.kind.${battleKind}` as TranslationKey);
  const sectorNode = battle.sectorId
    ? getMapNodeById(battle.sectorId)
    : undefined;
  const baseName = sectorNode ? getSectorName(lang, sectorNode.id) : '—';
  const baseTypeLabel = sectorNode
    ? t(`prestage.baseType.${sectorNode.baseType}` as TranslationKey)
    : '—';
  const headerSubLine =
    battleKind === 'assault'
      ? t('prestage.headerSubAssault', { baseName })
      : battleKind === 'defend'
      ? t('prestage.headerSubDefend', { baseName })
      : kindLabel;

  const lifeInfoLine = useMemo(() => {
    const info = battle.lifeInfo;
    if (!info) return null;
    const bandLabel = lang === 'vi' ? info.band.labelVi : info.band.labelEn;
    const parts: string[] = [
      t('prestage.lifeStatus', { band: bandLabel, score: info.score }),
    ];
    if (info.garrisonJoined > 0) {
      parts.push(t('prestage.lifeGarrison', { n: info.garrisonJoined }));
    }
    return parts.join(' · ');
  }, [battle.lifeInfo, lang, t]);

  const chiVienHeaderLines = useMemo(() => {
    const info = battle.lifeInfo;
    if (!info || info.chiVien.length === 0) return { ally: null, enemy: null };
    const formatEntry = (c: (typeof info.chiVien)[number]) => {
      const name = getSectorName(lang, c.id);
      if (typeof c.arriveRound === 'number' && c.arriveRound > 0) {
        return t('prestage.chiVien.round', {
          base: name,
          n: c.n,
          round: c.arriveRound,
        });
      }
      return c.arrived
        ? t('prestage.chiVien.inTime', { base: name, n: c.n })
        : t('prestage.chiVien.missed', { base: name });
    };
    const allyEntries = info.chiVien.filter((c) => (c.side ?? 'ally') === 'ally');
    const enemyEntries = info.chiVien.filter((c) => c.side === 'enemy');
    const allyLine =
      allyEntries.length > 0
        ? t('prestage.chiVien.summary', {
            list: allyEntries.map(formatEntry).join(' · '),
          })
        : null;
    let enemyLine: string | null = null;
    if (enemyEntries.length > 0) {
      const hasIntel =
        battle.sectorId != null &&
        pilotForEvents != null &&
        getEnemyIntelLevel(pilotForEvents, battle.sectorId) >= 1;
      enemyLine = hasIntel
        ? t('prestage.chiVien.enemySummary', {
            list: enemyEntries.map(formatEntry).join(' · '),
          })
        : t('prestage.chiVien.enemyHidden');
    }
    return { ally: allyLine, enemy: enemyLine };
  }, [battle.lifeInfo, battle.sectorId, lang, pilotForEvents, t]);

  const baseSkillHeaderLines = useMemo(() => {
    const sectorDef = battle.sectorId
      ? getMapNodeById(battle.sectorId)
      : undefined;
    const bcs =
      battle.baseCombatSkills ??
      (sectorDef && pilotForEvents
        ? evaluateBaseCombatSkillsAtBattleStart({
            pilot: pilotForEvents,
            sector: sectorDef,
            kind: battleKind,
            sourceId: battle.sourceId,
            adminConfig,
          })
        : null);
    if (!bcs || !bcs.active || bcs.skills.length === 0) {
      return { ally: null as string | null, enemy: null as string | null };
    }
    const skillNames = bcs.skills.map((s) =>
      getBaseCombatSkillName(s.id, lang)
    );
    if (bcs.holderSide === 'ally') {
      return {
        ally: t('prestage.baseSkills.ally', { list: skillNames.join(', ') }),
        enemy: null,
      };
    }
    const enemyIntel =
      battle.sectorId && pilotForEvents
        ? getEnemyIntelLevel(pilotForEvents, battle.sectorId)
        : 0;
    const enemyText =
      enemyIntel >= 1
        ? t('prestage.baseSkills.enemy', { list: skillNames.join(', ') })
        : t('prestage.baseSkills.enemyCountOnly', {
            count: bcs.skills.length,
          });
    return { ally: null, enemy: enemyText };
  }, [
    battle.baseCombatSkills,
    battle.sectorId,
    battle.sourceId,
    battleKind,
    pilotForEvents,
    adminConfig,
    lang,
    t,
  ]);

  const sectorWorldOps = useMemo(() => {
    if (!battle.sectorId || !pilotForEvents) return [];
    return getVisibleWorldOps(pilotForEvents).filter(
      (op) =>
        (op.status === 'active' || op.status === 'countdown') &&
        isSectorInWorldOp(op, battle.sectorId)
    );
  }, [battle.sectorId, pilotForEvents]);

  const infoHeaderBlock = (
    <div className="space-y-0.5 min-w-0">
      <div
        data-testid="prestage-info-line1"
        className="flex items-center gap-1.5 text-xs text-slate-200 min-w-0"
      >
        <span
          data-testid="prestage-kind-badge"
          className={`inline-flex items-center px-1.5 py-0.5 rounded border text-xs font-bold shrink-0 whitespace-nowrap ${KIND_BADGE_CLASSES[battleKind]}`}
        >
          {kindLabel}
        </span>
        <span className="truncate font-mono-nums">
          {t('prestage.headerInfoLine', {
            baseName,
            baseType: baseTypeLabel,
            ally: allySummary.total,
            enemy: enemySummary.total,
          })}
        </span>
      </div>
      <div
        data-testid="prestage-info-line2"
        className="text-xs text-slate-400 truncate"
      >
        {headerSubLine}
      </div>
      {lifeInfoLine && (
        <div
          data-testid="prestage-info-life"
          className="text-xs text-amber-200/90 truncate"
        >
          {lifeInfoLine}
        </div>
      )}
      {chiVienHeaderLines.ally && (
        <div
          data-testid="prestage-info-chivien-ally"
          className="text-xs text-sky-200 break-words"
        >
          {chiVienHeaderLines.ally}
        </div>
      )}
      {chiVienHeaderLines.enemy && (
        <div
          data-testid="prestage-info-chivien-enemy"
          className="text-xs text-rose-200 break-words"
        >
          {chiVienHeaderLines.enemy}
        </div>
      )}
      {baseSkillHeaderLines.ally && (
        <div
          data-testid="prestage-base-skills-ally"
          className="text-xs text-cyan-200 break-words"
        >
          {baseSkillHeaderLines.ally}
        </div>
      )}
      {baseSkillHeaderLines.enemy && (
        <div
          data-testid="prestage-base-skills-enemy"
          className="text-xs text-rose-200 break-words"
        >
          {baseSkillHeaderLines.enemy}
        </div>
      )}
      {sectorWorldOps.length > 0 && (
        <div
          data-testid="prestage-info-worldops"
          className="flex flex-col gap-0.5"
        >
          {sectorWorldOps.map((op) => (
            <div
              key={op.id}
              data-testid={`prestage-worldop-${op.id}`}
              className="text-xs text-rose-200/95 break-words"
            >
              {t('worldOp.prestage.line', {
                kind: getWorldOpKindLabel(
                  op.kind,
                  t,
                  adminConfig?.storyteller,
                  lang
                ),
                effect: getWorldOpEffectLine(op.kind, op.subKind, t),
              })}
            </div>
          ))}
        </div>
      )}
      {showWorldLevelLine && (
        <div
          data-testid="prestage-info-world-level"
          className="text-xs text-amber-300/90 font-mono-nums truncate"
        >
          {t('prestage.worldLevelFloorLine', {
            worldLevel: worldLevelView.worldValue,
            enemyFloor: worldLevelView.enemyFloor,
          })}
        </div>
      )}
    </div>
  );

  const renderSupplyOrIntelStrip = (side: CombatSide) => {
    if (side === 'enemy') {
      return (
        <div
          data-testid="prestage-enemy-intel-strip"
          className="shrink-0 mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 min-w-0"
        >
          <div className="min-w-0 flex-1 break-words">
            <span className="font-semibold text-slate-300">
              {t('prestage.enemyBagTitle')}:{' '}
            </span>
            {showEnemyBagFull ? (
              enemyBagSummary.totalCount > 0 ? (
                <span className="font-mono-nums text-amber-200">
                  {enemyBagFullText}
                </span>
              ) : (
                <span className="text-slate-200">
                  {t('prestage.enemyBagEmpty')}
                </span>
              )
            ) : showEnemyBagRecovery ? (
              enemyBagRecoveryText.length > 0 ? (
                <span className="font-mono-nums text-slate-200">
                  {enemyBagRecoveryText}
                </span>
              ) : (
                <span className="text-slate-200">
                  {t('prestage.enemyBagEmpty')}
                </span>
              )
            ) : (
              <span className="text-slate-400">
                {t('prestage.enemyIntelNone')}
              </span>
            )}
          </div>
          <span
            data-testid="prestage-enemy-intel-chip"
            className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-300 shrink-0 whitespace-nowrap"
          >
            {t('prestage.enemyIntelLevelChip', { level: enemyIntelLevel })}
          </span>
        </div>
      );
    }

    return (
      <div
        data-testid="prestage-ally-supply-strip"
        className="shrink-0 mt-2 pt-2 border-t border-slate-800/80 text-xs leading-relaxed text-slate-300 min-w-0 break-words"
      >
        <span className="font-semibold text-slate-200">
          {t('prestage.supplyBagTeamTitle')}:{' '}
        </span>
        {allySupplyEntries.length === 0 ? (
          <span className="text-slate-400">{t('prestage.supplyBagEmpty')}</span>
        ) : (
          <span className="font-mono-nums text-amber-200">
            {allySupplyText}
          </span>
        )}
      </div>
    );
  };

  const renderSmallList = (side: CombatSide, sideUnits: CombatUnit[]) => {
    const isEnemy = side === 'enemy';
    return (
      <div
        data-testid={`prestage-${side}-list`}
        className="space-y-1.5 min-w-0"
      >
        {sideUnits.map((unit) => {
          const hpPct =
            unit.derived.maxHp > 0
              ? Math.max(0, Math.min(100, Math.round((unit.hp / unit.derived.maxHp) * 100)))
              : 0;
          const spPct =
            unit.derived.maxSp > 0
              ? Math.max(0, Math.min(100, Math.round((unit.sp / unit.derived.maxSp) * 100)))
              : 0;
          const activeStatuses = unit.statuses.filter(
            (st) => st.turnsRemaining > 0
          );

          return (
            <div
              key={unit.id}
              data-testid={`prestage-row-${unit.id}`}
              className="px-2.5 py-2 rounded-lg border border-slate-800/80 bg-slate-900/65 min-w-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <LevelBadge
                  level={unit.level}
                  refLevel={refLevel}
                  side={unit.side}
                  isLeader={unit.isPlayer}
                  textSizeClass="text-xs"
                />
                <span className="text-sm font-semibold text-slate-100 truncate min-w-0 flex-1">
                  {unit.name}
                </span>
                <span className="text-xs text-slate-400 shrink-0 whitespace-nowrap">
                  {getClassName(lang, unit.classId)}
                </span>
                <div
                  className="w-10 shrink-0 flex flex-col gap-0.5"
                  aria-hidden="true"
                >
                  <div className="h-[3px] w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <div className="h-[2px] w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${spPct}%` }}
                    />
                  </div>
                </div>
              </div>
              {activeStatuses.length > 0 && (
                <div
                  data-testid={`prestage-unit-buffs-${unit.id}`}
                  className="mt-1.5 flex items-center flex-wrap gap-1.5 min-w-0"
                >
                  {activeStatuses.map((st) => {
                    const chipTone =
                      !isEnemy || isDebuffType(st.type)
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-500/15 border border-rose-500/40 text-rose-200';
                    const casterName =
                      !isEnemy && (st.sourceId || st.sourceName)
                        ? (st.sourceId ? unitNameById.get(st.sourceId) : undefined) ??
                          st.sourceName
                        : undefined;
                    const baseChipText = formatPrestageBuffChip(st, lang);
                    const chipText = casterName
                      ? t('prestage.buffFromCaster', {
                          buff: baseChipText,
                          caster: casterName,
                        })
                      : baseChipText;
                    const baseLabel = getStatusLabel(lang, st.type);
                    const chipTitle = casterName
                      ? t('prestage.buffFromCaster', {
                          buff: baseLabel,
                          caster: casterName,
                        })
                      : baseLabel;
                    return (
                      <span
                        key={getStatusKey(st)}
                        title={chipTitle}
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono-nums font-medium max-w-full ${chipTone}`}
                      >
                        {chipText}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderGroupedSide = (side: CombatSide, summary: PrestageSideSummary) => {
    const isEnemy = side === 'enemy';
    return (
      <div
        data-testid={`prestage-${side}-grouped`}
        className="space-y-2 min-w-0"
      >
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-800/80 bg-slate-900/80 min-w-0">
          {summary.commander ? (
            <>
              <LevelBadge
                level={summary.commander.level}
                refLevel={refLevel}
                side={side}
                isLeader={summary.commander.isPlayer}
                textSizeClass="text-xs"
              />
              <span className="text-sm font-semibold text-slate-100 truncate min-w-0 flex-1">
                {summary.commander.name}
              </span>
              <span className="text-xs text-slate-400 shrink-0 whitespace-nowrap">
                {getClassName(lang, summary.commander.classId)}
              </span>
            </>
          ) : (
            <span className="text-slate-500 text-xs">
              {t('prestage.commanderEmpty')}
            </span>
          )}
        </div>

        {summary.byClass.map((cls) => (
          <div
            key={cls.classId}
            data-testid={`prestage-group-${side}-${cls.classId}`}
            className="rounded-lg border border-slate-800/75 bg-slate-900/50 px-2.5 py-2 space-y-1.5 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-100 font-mono-nums min-w-0">
              <span className="truncate">
                {t('prestage.classGroupLine', {
                  className: getClassName(lang, cls.classId),
                  count: cls.count,
                  min: cls.levelMin,
                  max: cls.levelMax,
                  avg: cls.levelAvg,
                })}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${cls.avgHpPct}%` }}
                  />
                </div>
                <span className="font-mono-nums text-xs text-emerald-300 shrink-0">
                  {cls.avgHpPct}%
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${cls.avgShieldPct}%` }}
                  />
                </div>
                <span className="font-mono-nums text-xs text-sky-300 shrink-0">
                  {cls.avgShieldPct}%
                </span>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-1.5 text-xs min-w-0">
              {cls.statuses.length === 0 ? (
                <span className="text-slate-500">—</span>
              ) : (
                cls.statuses.map((st) => {
                  const groupedChipClass = !isEnemy
                    ? 'inline-flex items-center gap-1 text-emerald-200 font-mono-nums'
                    : isDebuffType(st.type)
                    ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-mono-nums'
                    : 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200 font-mono-nums';
                  return (
                    <span
                      key={st.type}
                      className={groupedChipClass}
                    >
                      <CatalogIcon
                        row={getCatalogRowForStatus(st.type, iconMods)}
                        fallbackStatusType={st.type}
                        size="xs"
                        showBadges={false}
                        showArrowBadge={false}
                      />
                      <span>{getStatusLabel(lang, st.type)}</span>
                      <span>×{st.count}</span>
                    </span>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderSidePanel = (side: CombatSide) => {
    const summary = side === 'ally' ? allySummary : enemySummary;
    const sideUnits = side === 'ally' ? allyUnits : enemyUnits;
    return (
      <div
        data-testid={`prestage-side-${side}`}
        className="flex flex-col min-w-0"
      >
        {!isPhonePortrait && (
          <div className="shrink-0 flex items-start justify-between gap-2 pb-1.5 mb-2 border-b border-slate-800/80 min-w-0">
            <span
              data-testid={`prestage-side-label-${side}`}
              className={`text-xs font-bold uppercase tracking-wider leading-tight whitespace-normal break-words min-w-0 ${
                side === 'ally' ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {side === 'ally' ? allySideLabel : enemySideLabel}
            </span>
            <span className="font-mono-nums text-xs text-slate-400 shrink-0">
              {summary.total}
            </span>
          </div>
        )}
        {isGrouped
          ? renderGroupedSide(side, summary)
          : renderSmallList(side, sideUnits)}
        {renderSupplyOrIntelStrip(side)}
      </div>
    );
  };

  const buffsHeaderText = t('prestage.buffsAppliedHeader', {
    count: totalAllyBuffs,
  });

  const prestageEventsBlock =
    battleEventRows.length > 0 ? (
      <div
        data-testid="prestage-events-block"
        className="pt-1 space-y-1 min-w-0"
      >
        <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('prestage.activeEventsTitle')}
        </div>
        <BattleEventStrip
          rows={battleEventRows}
          compact={isPhonePortrait}
          lang={lang}
        />
      </div>
    ) : null;

  const actingNationBuffChips = pilotForEvents
    ? getBattleActingNationBuffs(
        pilotForEvents,
        battle.sectorId,
        battle.kind ?? 'assault',
        adminConfig,
        lang
      )
    : [];
  const prestageNationBuffsLine =
    actingNationBuffChips.length > 0 ? (
      <div
        data-testid="prestage-nation-buffs-line"
        className="flex flex-wrap items-center gap-1.5 min-w-0 text-xs pt-0.5"
      >
        <span className="font-semibold text-slate-300 shrink-0">
          {t('prestage.nationBuffsLabel')}
        </span>
        {actingNationBuffChips.map((chip) => (
          <span
            key={chip.id}
            data-testid={`prestage-nation-buff-chip-${chip.id}`}
            title={chip.effectText}
            className="px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/12 text-sky-200 text-[11px] font-medium whitespace-nowrap"
          >
            {chip.label}
          </span>
        ))}
      </div>
    ) : null;

  const holderFaction =
    pilotForEvents?.baseStates?.[battle.sectorId]?.faction ??
    getMapNodeById(battle.sectorId)?.initialFaction ??
    'neutral';
  const holderIsAlly = holderFaction === 'allied';
  const holderIntelLevel =
    !holderIsAlly && pilotForEvents
      ? getEnemyIntelLevel(pilotForEvents, battle.sectorId)
      : 3;
  const canShowBaseBuffRanks =
    holderIsAlly ||
    (holderIntelLevel >= 1 &&
      canSeeIntel('baseBuffRank', holderIntelLevel, adminConfig));
  const showBaseBuffReasons =
    holderIsAlly ||
    (holderIntelLevel >= 1 &&
      canSeeIntel('baseBuffReason', holderIntelLevel, adminConfig));
  const baseBuffRows =
    pilotForEvents && canShowBaseBuffRanks
      ? getBaseBuffView(
          pilotForEvents,
          battle.sectorId,
          lang,
          adminConfig?.baseBuffs
        )
      : [];
  const baseHolderLabel = holderIsAlly
    ? t('prestage.baseBuffsHolderAlly')
    : enemySideLabel;
  const enemyTangVienInfo =
    pilotForEvents && (holderIsAlly || canShowBaseBuffRanks)
      ? getTangVienInfo(
          pilotForEvents,
          battle.sectorId,
          adminConfig?.baseBuffs,
          isPirateBattle ? 'pirate' : 'hostile'
        )
      : null;
  const allyTangVienInfo = pilotForEvents
    ? getTangVienInfo(
        pilotForEvents,
        battle.sectorId,
        adminConfig?.baseBuffs,
        'allied'
      )
    : null;
  const formatTangVienRange = (range: [number, number]): string =>
    range[0] === range[1] ? String(range[0]) : `${range[0]}-${range[1]}`;

  const areaEffectsAtBattle = useMemo(
    () =>
      pilotForEvents
        ? getAreaEffectsAt(pilotForEvents, battle.sectorId, adminConfig, lang)
        : [],
    [pilotForEvents, battle.sectorId, adminConfig, lang]
  );

  const prestageBaseBuffsBlock =
    baseBuffRows.length > 0 ||
    enemyTangVienInfo ||
    allyTangVienInfo ||
    areaEffectsAtBattle.length > 0 ? (
      <div
        data-testid="prestage-base-buffs-block"
        className="pt-1 border-t border-slate-800/70 space-y-1 min-w-0"
      >
        {areaEffectsAtBattle.length > 0 && (
          <div
            data-testid="prestage-world-fx-lines"
            className="space-y-0.5 min-w-0"
          >
            {areaEffectsAtBattle.map((fx) => (
              <div
                key={fx.id}
                data-testid={`prestage-world-fx-${fx.fxId}`}
                className="flex items-start gap-1.5 text-xs font-medium text-cyan-200 break-words min-w-0"
              >
                <span
                  className="material-symbols-outlined text-[14px] leading-none text-cyan-300 shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  cyclone
                </span>
                <span className="min-w-0 break-words">
                  {t('worldFx.prestage.label')} {fx.summaryLine}
                </span>
              </div>
            ))}
          </div>
        )}
        {baseBuffRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-xs">
            <span
              data-testid="prestage-base-buffs-summary"
              className="font-medium text-slate-200 break-words"
            >
              {t('prestage.baseBuffsLine', {
                sector: getSectorName(lang, battle.sectorId),
                holder: baseHolderLabel,
              })}
            </span>
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              {baseBuffRows.slice(0, 3).map((b) => (
                <BaseBuffChip
                  key={b.id}
                  row={b}
                  testId={`prestage-base-buff-chip-${b.id}`}
                />
              ))}
              {baseBuffRows.length > 3 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-700/80 bg-slate-950/80 text-slate-200 text-[11px] font-medium">
                  +{baseBuffRows.length - 3}
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="prestage-base-buffs-toggle"
              aria-expanded={showBaseBuffDetails}
              aria-label={t('prestage.baseBuffsToggleAria')}
              onClick={() => setShowBaseBuffDetails((prev) => !prev)}
              className="inline-flex items-center justify-center w-6 h-6 rounded border border-slate-700/80 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer shrink-0"
            >
              {showBaseBuffDetails ? '▾' : '▸'}
            </button>
          </div>
        )}
        {enemyTangVienInfo && (
          <div
            data-testid="prestage-tang-vien-line"
            className="text-xs font-medium text-amber-300 break-words"
          >
            {t(
              enemyTangVienInfo.side === 'pirate'
                ? 'prestage.tangVienPirateLine'
                : 'prestage.tangVienEnemyLine',
              {
                stacks: enemyTangVienInfo.stacks,
                range: formatTangVienRange(enemyTangVienInfo.gearRange),
              }
            )}
          </div>
        )}
        {allyTangVienInfo && (
          <div
            data-testid="prestage-tang-vien-ally-line"
            className="text-xs font-medium text-emerald-300 break-words"
          >
            {t('prestage.tangVienAllyLine', {
              stacks: allyTangVienInfo.stacks,
              range: formatTangVienRange(allyTangVienInfo.gearRange),
            })}
          </div>
        )}
        {showBaseBuffDetails && baseBuffRows.length > 0 && (
          <div className="min-w-0">
            <BaseBuffList
              rows={baseBuffRows}
              showReason={showBaseBuffReasons}
              compact
              testId="prestage-base-buffs-list"
            />
          </div>
        )}
      </div>
    ) : null;

  const useSpareGear = battle.prestage?.useSpareGear !== false;
  const activeAllySpares = useMemo(
    () => battle.units.filter((u) => u.side === 'ally' && u.alive && u.spare),
    [battle.units]
  );
  const stashedAllySpares = battle.prestage?.stashedSpareUnits ?? [];
  const spareGearCount = useSpareGear
    ? activeAllySpares.length
    : stashedAllySpares.length;
  const spareStatPct = sanitizeGearRecoveryConfig(
    adminConfig?.gearRecovery
  ).spareStatPct;
  const handleToggleSpareGear = (next: boolean) => {
    if (onToggleSpareGear) {
      onToggleSpareGear(next);
    } else {
      storeSetPrestageUseSpareGear(next);
    }
  };
  const prestageSpareGearLine =
    spareGearCount > 0 ? (
      <div
        data-testid="prestage-spare-gear-line"
        className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70 text-xs min-w-0"
      >
        <span className="text-amber-200 font-medium break-words">
          {t('prestage.spareGearLine', {
            n: spareGearCount,
            pct: spareStatPct,
          })}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={useSpareGear}
          data-testid="prestage-spare-gear-switch"
          onClick={() => handleToggleSpareGear(!useSpareGear)}
          className={`min-h-[32px] px-2.5 py-0.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
            useSpareGear
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        ><BtnIcon n="equip" />
          <span>{t('prestage.useSpareGearSwitch')}</span>
        </button>
      </div>
    ) : null;

  const pilotWithBases =
    pilot && 'baseStates' in pilot && pilot.baseStates
      ? (pilot as PilotAccount)
      : null;
  const escortStepperInfo = useMemo(() => {
    if (!pilotWithBases?.fleets || autoLoopActive) return null;
    const inBattleFleetIds = new Set(
      battle.units
        .filter((u) => u.side === 'ally' && u.forceGroup === 'fleet' && u.fleetId)
        .map((u) => u.fleetId as string)
    );
    const releasedPilot = battle.forceRef
      ? releaseBaseGear(pilotWithBases, battle.forceRef)
      : pilotWithBases;
    const projectedPilot: PilotAccount = {
      ...releasedPilot,
      fleets: {
        ...releasedPilot.fleets!,
        ally: releasedPilot.fleets!.ally.map((f) =>
          inBattleFleetIds.has(f.id) &&
          f.status === 'in_battle' &&
          f.preBattleStatus
            ? { ...f, status: f.preBattleStatus }
            : f
        ),
      },
    };
    const pickOpts = getCommanderPickOptions(
      projectedPilot,
      battle.sectorId,
      adminConfig
    );
    const available = Math.max(0, pickOpts.max);
    if (available <= 0) return null;

    const commanderFleetIds = new Set(
      projectedPilot.fleets!.ally
        .filter((f) => isCommanderFleet(f))
        .map((f) => f.id)
    );
    const currentInBattle = battle.units.filter(
      (u) =>
        u.side === 'ally' &&
        u.forceGroup === 'fleet' &&
        u.fleetId !== undefined &&
        commanderFleetIds.has(u.fleetId)
    ).length;

    const allyNonBaseCount = Math.max(
      1,
      battle.units.filter(
        (u) => u.side === 'ally' && !u.forceGroup && !u.spare
      ).length
    );
    const enemyNonBaseCount = battle.units.filter(
      (u) => u.side === 'enemy' && !u.forceGroup && !u.spare
    ).length;

    const maxPlan = planBattleForceCommit({
      pilot: projectedPilot,
      sectorId: battle.sectorId,
      kind: battleKind,
      sourceId: battle.sourceId ?? null,
      allyNonBaseCount,
      enemyNonBaseCount,
      adminConfig,
      cmdrPick: available,
      rng: () => 0.5,
      useAllySpares: useSpareGear,
      ...(typeof battle.enemySize === 'number' && battle.enemySize > 0
        ? { enemySizeForCap: battle.enemySize }
        : {}),
    });

    const acceptedByBattle = maxPlan.active
      ? maxPlan.ally.specs.filter(
          (s) =>
            s.group === 'fleet' &&
            s.fleetId !== undefined &&
            commanderFleetIds.has(s.fleetId)
        ).length
      : available;
    const maxAccepted = Math.max(0, Math.min(available, acceptedByBattle));

    return {
      available,
      max: maxAccepted,
      current: Math.max(0, Math.min(maxAccepted, currentInBattle)),
    };
  }, [
    pilotWithBases,
    autoLoopActive,
    battle.units,
    battle.forceRef,
    battle.sectorId,
    battle.sourceId,
    battle.enemySize,
    battleKind,
    useSpareGear,
    adminConfig,
  ]);
  const [escortInputText, setEscortInputText] = useState<string>('');
  useEffect(() => {
    if (escortStepperInfo) {
      setEscortInputText(String(escortStepperInfo.current));
    }
  }, [escortStepperInfo?.current, escortStepperInfo?.max]);

  const handleChangeCmdrPick = (nextPick: number | undefined) => {
    if (onChangeCmdrPick) {
      onChangeCmdrPick(nextPick);
    } else {
      storeSetPrestageCmdrPick(nextPick);
    }
  };
  const applyEscortInput = () => {
    if (!escortStepperInfo) return;
    const parsed = parseInt(escortInputText.trim(), 10);
    const nextVal = Number.isFinite(parsed)
      ? Math.max(0, Math.min(escortStepperInfo.max, parsed))
      : escortStepperInfo.current;
    setEscortInputText(String(nextVal));
    handleChangeCmdrPick(nextVal);
  };

  const prestageEscortLine = escortStepperInfo ? (
    <div
      data-testid="prestage-escort-line"
      className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-800/70 text-xs min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <span className="text-slate-200 font-medium break-words">
          {t('prestage.escortJoinLabel')}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid="prestage-escort-min"
            disabled={escortStepperInfo.current <= 0}
            onClick={() => handleChangeCmdrPick(0)}
            className="min-w-[44px] min-h-[44px] px-2 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold cursor-pointer"
          >
            {t('prestage.escortJoinMin')}
          </button>
          <button
            type="button"
            data-testid="prestage-escort-dec"
            aria-label={t('prestage.escortJoinDec')}
            disabled={escortStepperInfo.current <= 0}
            onClick={() =>
              handleChangeCmdrPick(Math.max(0, escortStepperInfo.current - 1))
            }
            className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
          >
            −
          </button>
          <div className="inline-flex items-center gap-1 min-w-0">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              data-testid="prestage-escort-input"
              aria-label={t('prestage.escortJoinInput')}
              value={escortInputText}
              onChange={(e) => setEscortInputText(e.target.value)}
              onBlur={applyEscortInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyEscortInput();
                }
              }}
              className="w-14 min-h-[44px] px-2 rounded border border-slate-600 bg-slate-900 text-center font-mono-nums text-sm font-bold text-slate-100 focus:outline-none focus:border-sky-400"
            />
            <span
              data-testid="prestage-escort-count"
              className="font-mono-nums text-xs font-bold text-slate-300 shrink-0"
            >
              / {escortStepperInfo.max}
            </span>
          </div>
          <button
            type="button"
            data-testid="prestage-escort-inc"
            aria-label={t('prestage.escortJoinInc')}
            disabled={escortStepperInfo.current >= escortStepperInfo.max}
            onClick={() =>
              handleChangeCmdrPick(
                Math.min(escortStepperInfo.max, escortStepperInfo.current + 1)
              )
            }
            className="min-w-[44px] min-h-[44px] px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-sm font-bold cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            data-testid="prestage-escort-max"
            disabled={escortStepperInfo.current >= escortStepperInfo.max}
            onClick={() => handleChangeCmdrPick(escortStepperInfo.max)}
            className="min-w-[44px] min-h-[44px] px-2 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold cursor-pointer"
          >
            {t('prestage.escortJoinMax')}
          </button>
          <button
            type="button"
            data-testid="prestage-escort-default"
            onClick={() => handleChangeCmdrPick(undefined)}
            className="min-h-[44px] px-2.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer shrink-0"
          >
            {t('prestage.escortJoinDefault')}
          </button>
        </div>
      </div>
      {escortStepperInfo.available > escortStepperInfo.max && (
        <div
          data-testid="prestage-escort-cap-note"
          className="text-xs text-amber-300 break-words"
        >
          {t('prestage.escortCapNote', {
            available: escortStepperInfo.available,
            max: escortStepperInfo.max,
          })}
        </div>
      )}
    </div>
  ) : null;
  const effectiveSizeOverride =
    battle.sizeOverride !== undefined && battle.sizeOverride !== null
      ? battle.sizeOverride
      : adminConfig?.battleSizeOverride ?? null;
  const forceCommitView = useMemo(() => {
    if (!pilotWithBases) return null;
    const baseView = getForceCommitView(
      pilotWithBases,
      battle.sectorId,
      battle.kind ?? 'patrol',
      adminConfig,
      battle.sourceId,
      effectiveSizeOverride
    );
    if (
      !baseView.enemy.hasCommittingBase &&
      effectiveSizeOverride === null &&
      typeof battle.enemySize === 'number' &&
      battle.enemySize > 0
    ) {
      return {
        ...baseView,
        enemy: {
          ...baseView.enemy,
          nonBaseCount: battle.enemySize,
          totalInBattle: battle.enemySize,
        },
      };
    }
    return baseView;
  }, [
    pilotWithBases,
    battle.sectorId,
    battle.kind,
    battle.sourceId,
    battle.enemySize,
    effectiveSizeOverride,
    adminConfig,
  ]);
  const forceCommitPanelBlock =
    forceCommitView &&
    forceCommitView.switchOn &&
    (forceCommitView.ally.hasCommittingBase ||
      forceCommitView.enemy.hasCommittingBase) ? (
      <ForceCommitPanel
        view={forceCommitView}
        intelLevel={enemyIntelLevel}
        compact={isPhonePortrait}
        enemyFactionName={enemyNationName}
      />
    ) : null;

  const capitalSector = getMapNodeById(battle.sectorId);
  const capitalDefState = useMemo(() => {
    if (battle.capitalDefense?.active) return battle.capitalDefense;
    if (!capitalSector || capitalSector.baseType !== 'capital' || isPirateBattle) {
      return null;
    }
    if (pilot && 'baseStates' in pilot && pilot.baseStates) {
      return evaluateCapitalDefenseAtBattleStart({
        pilot: pilot as PilotAccount,
        sector: capitalSector,
        kind: battleKind,
        sourceId: battle.sourceId,
        adminConfig,
      });
    }
    return null;
  }, [
    battle.capitalDefense,
    battle.sourceId,
    battleKind,
    capitalSector,
    isPirateBattle,
    pilot,
    adminConfig,
  ]);
  const hasGuardianOnField = useMemo(
    () => battle.units.some((u) => u.isGuardian),
    [battle.units]
  );
  const capitalDefenseLineText = useMemo(() => {
    if (
      !capitalSector ||
      capitalSector.baseType !== 'capital' ||
      isPirateBattle
    ) {
      return null;
    }
    const isEnemyCapital =
      (capitalDefState?.holderSide ?? (holderIsAlly ? 'ally' : 'enemy')) ===
      'enemy';
    const canSeeSteps = !isEnemyCapital || holderIntelLevel >= 1;
    const stepLabels: string[] = [];
    if (canSeeSteps && capitalDefState?.active) {
      const capCfg = sanitizeCapitalDefenseConfig(adminConfig?.capitalDefense);
      for (const step of capCfg.steps) {
        if (!capitalDefState.activeStepIds.includes(step.id)) continue;
        if (step.id === 'bao_dong_do') {
          stepLabels.push(
            lang === 'en' ? t('guardian.prestage.stepRedAlert') : step.nameVi
          );
        } else if (step.id === 'vien_binh') {
          const count =
            capitalDefState.royalSpawnedCount > 0
              ? capitalDefState.royalSpawnedCount
              : capitalDefState.royalExtraGear;
          stepLabels.push(
            count > 0
              ? t('guardian.prestage.stepRoyalReinforce', { count })
              : step.nameVi
          );
        } else if (step.id === 'tu_thu') {
          stepLabels.push(
            lang === 'en' ? t('guardian.prestage.stepLastStand') : step.nameVi
          );
        }
      }
    }
    if (hasGuardianOnField) {
      stepLabels.push(t('guardian.prestage.stepGuardian'));
    }
    if (stepLabels.length === 0) return null;
    const capName =
      getSectorName(lang, battle.sectorId) ||
      capitalDefState?.capitalName ||
      capitalSector.name;
    return `${t('guardian.prestage.capitalPrefix', {
      name: capName,
    })} · ${stepLabels.join(' · ')}`;
  }, [
    adminConfig?.capitalDefense,
    battle.sectorId,
    capitalDefState,
    capitalSector,
    hasGuardianOnField,
    holderIntelLevel,
    holderIsAlly,
    isPirateBattle,
    lang,
    t,
  ]);
  const prestageCapitalDefenseLine = capitalDefenseLineText ? (
    <div
      data-testid="prestage-capital-defense-line"
      className="text-xs font-medium text-amber-200 whitespace-normal break-words pt-0.5 min-w-0"
    >
      {capitalDefenseLineText}
    </div>
  ) : null;

  if (isPhonePortrait) {
    return (
      <BottomSheet
        open={true}
        onClose={() => {}}
        title={t('prestage.title')}
        size="large"
        maxHeightClass="max-h-[86dvh]"
        bodyScrollable={false}
        testId="prestage-dialog"
        footer={footerActions}
      >
        <div
          data-testid="prestage-scroll-body"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden tactical-scroll px-4 py-2.5 space-y-2.5 min-w-0"
        >
          <div className="space-y-1 min-w-0">
            {infoHeaderBlock}
            <div
              data-testid="prestage-phone-overview"
              className="text-xs font-semibold text-slate-200 font-mono-nums truncate"
            >
              {t('prestage.overviewPhone', {
                ally: allySummary.total,
                enemy: enemySummary.total,
              })}
            </div>
            <div
              data-testid="prestage-buff-count"
              className="text-xs font-medium text-emerald-300 truncate"
            >
              {buffsHeaderText}
            </div>
            {prestageEventsBlock}
            {prestageCapitalDefenseLine}
            {prestageNationBuffsLine}
            {forceCommitPanelBlock}
            {prestageBaseBuffsBlock}
            {prestageSpareGearLine}
            {prestageEscortLine}
          </div>

          <div className="pb-2 border-b border-slate-800/80 grid grid-cols-2 gap-1.5 min-w-0">
            <button
              type="button"
              data-testid="prestage-tab-ally"
              onClick={() => setPhoneTab('ally')}
              className={`min-h-[44px] px-2 py-1 rounded-lg text-xs font-bold leading-tight whitespace-normal break-words transition-colors cursor-pointer ${
                phoneTab === 'ally'
                  ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-200'
                  : 'bg-slate-900/70 border border-slate-800 text-slate-400'
              }`}
            >
              {allyTabLabel} ({allySummary.total})
            </button>
            <button
              type="button"
              data-testid="prestage-tab-enemy"
              onClick={() => setPhoneTab('enemy')}
              className={`min-h-[44px] px-2 py-1 rounded-lg text-xs font-bold leading-tight whitespace-normal break-words transition-colors cursor-pointer ${
                phoneTab === 'enemy'
                  ? 'bg-rose-500/20 border border-rose-500/60 text-rose-200'
                  : 'bg-slate-900/70 border border-slate-800 text-slate-400'
              }`}
            >
              {enemyTabLabel} ({enemySummary.total})
            </button>
          </div>

          <div className="min-w-0">{renderSidePanel(phoneTab)}</div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prestage-dialog-title"
    >
      <div
        data-testid="prestage-dialog"
        data-mode={isGrouped ? 'grouped' : 'list'}
        className="w-[min(820px,calc(100vw-16px))] max-w-[820px] max-h-[84vh] flex flex-col rounded-xl border border-slate-700 bg-[#0E1521] text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Pinned Title Row */}
        <div className="shrink-0 px-5 py-3 border-b border-slate-800/90 flex items-center justify-between gap-3 min-w-0">
          <h2
            id="prestage-dialog-title"
            className="text-base font-bold text-slate-100 truncate"
          >
            {t('prestage.title')}
          </h2>
          <span
            data-testid="prestage-desktop-overview"
            className="font-mono-nums text-xs font-semibold text-emerald-300 truncate"
          >
            {t('prestage.overviewDesktop', {
              ally: allySummary.total,
              enemy: enemySummary.total,
            })}
          </span>
        </div>

        {/* Single vertical scroll area containing all details + 2 side columns */}
        <div
          data-testid="prestage-scroll-body"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden tactical-scroll px-5 py-3.5 space-y-3 min-w-0"
        >
          <div className="space-y-1.5 pb-2.5 border-b border-slate-800/80 min-w-0">
            {infoHeaderBlock}
            <div className="flex items-center justify-between gap-3 min-w-0 flex-wrap">
              <div
                data-testid="prestage-desktop-mix"
                className="text-xs text-slate-400 whitespace-normal break-words min-w-0"
              >
                {allySideLabel}: {formatMixText(allySummary, lang, t)} ·{' '}
                {enemySideLabel}: {formatMixText(enemySummary, lang, t)}
              </div>
              <div
                data-testid="prestage-buff-count"
                className="text-xs font-semibold text-emerald-300 shrink-0"
              >
                {buffsHeaderText}
              </div>
            </div>
            {prestageEventsBlock}
            {prestageCapitalDefenseLine}
            {prestageNationBuffsLine}
            {forceCommitPanelBlock}
            {prestageBaseBuffsBlock}
            {prestageSpareGearLine}
            {prestageEscortLine}
          </div>

          <div className="grid grid-cols-2 gap-4 items-start min-w-0">
            {renderSidePanel('ally')}
            {renderSidePanel('enemy')}
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-800/90 bg-[#080C14]/95 flex justify-end">
          {footerActions}
        </div>
      </div>
    </div>
  );
}
