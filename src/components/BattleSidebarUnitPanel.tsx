import { Crosshair, ShieldAlert } from 'lucide-react';
import {
  getEffectiveUnitSpeed,
  getTeamColorRole,
  hasStatus,
} from '../engine/combat';
import { getTeamTagLabel } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type {
  CombatRow,
  CombatUnit,
  IconCatalogModRow,
  Language,
  StatusBadgeLayout,
  StatusChipSizeSetting,
} from '../types/game';
import {
  SIDEBAR_UNIT_PANEL_HEIGHTS,
  SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX,
  SP_COLOR_TOKENS,
} from '../utils/battleDisplay';
import {
  getBattleUnitRankMeta,
  resolveBattleUnitRank,
} from '../utils/battleUnitRank';
import { FixedStatusArea } from './FixedStatusArea';
import { LevelBadge } from './LevelBadge';
import { StatBar } from './StatBar';

type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

function getTeamAccentVar(unit: CombatUnit): string {
  const role = getTeamColorRole(unit);
  if (role === 'me') return 'var(--team-me)';
  if (role === 'ally') return 'var(--team-ally)';
  if (role === 'boss') return 'var(--team-boss)';
  return 'var(--team-enemy)';
}

export interface BattleSidebarUnitPanelProps {
  sidebarUnit: CombatUnit | null;
  selectedTargetId: string | null;
  selectedAllyTargetId: string | null;
  hasSingleAllySkill: boolean;
  canPlayerManualAct: boolean;
  validBasicTargetIds: Set<string>;
  refLevel: number;
  bypassFx: boolean;
  badgeLayout: StatusBadgeLayout;
  chipSize?: StatusChipSizeSetting;
  iconMods?: IconCatalogModRow[];
  showStatusLabels: boolean;
  lang: Language;
  getRowTitle: (row: CombatRow) => string;
  onSelectTarget: (unitId: string) => void;
  /** Takes the free room below instead of its fixed height. */
  grow?: boolean;
  t: TranslateFn;
}

export function BattleSidebarUnitPanel({
  sidebarUnit,
  selectedTargetId,
  selectedAllyTargetId,
  hasSingleAllySkill,
  canPlayerManualAct,
  validBasicTargetIds,
  refLevel,
  bypassFx,
  badgeLayout,
  chipSize,
  iconMods,
  showStatusLabels,
  lang,
  getRowTitle,
  onSelectTarget,
  grow = false,
  t,
}: BattleSidebarUnitPanelProps) {
  const panelFixedStyle = grow
    ? { flex: '1 1 auto', minHeight: `${SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}px`, maxHeight: '420px' }
    : {
    height: `${SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}px`,
    minHeight: `${SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}px`,
    maxHeight: `${SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}px`,
  };

  if (!sidebarUnit) {
    return (
      <div
        data-testid="battle-selected-unit-panel"
        data-panel-height-px={SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}
        style={panelFixedStyle}
        className={`rounded-lg border border-slate-800 bg-[#0A101B] px-2.5 py-1.5 flex items-center justify-center text-[13px] text-slate-400 text-center overflow-hidden ${
          grow ? '' : 'shrink-0 h-[236px] min-h-[236px] max-h-[236px]'
        }`}
      >
        {t('battle.noUnitSelected')}
      </div>
    );
  }

  const isEnemy = sidebarUnit.side === 'enemy';
  const teamRole = getTeamColorRole(sidebarUnit);
  const teamAccent = getTeamAccentVar(sidebarUnit);
  const hpRatio = Math.max(
    0,
    Math.min(1, sidebarUnit.hp / Math.max(1, sidebarUnit.derived.maxHp))
  );
  const hpColor =
    hpRatio <= 0.25
      ? 'bg-red-500'
      : hpRatio <= 0.55
      ? 'bg-orange-400'
      : 'bg-emerald-500';
  const isBlocked =
    isEnemy && sidebarUnit.alive && !validBasicTargetIds.has(sidebarUnit.id);
  const isStealthed = hasStatus(sidebarUnit, 'stealth');
  const isLocked =
    (isEnemy && selectedTargetId === sidebarUnit.id) ||
    (!isEnemy &&
      hasSingleAllySkill &&
      selectedAllyTargetId === sidebarUnit.id);
  const canLockTarget =
    sidebarUnit.alive && isEnemy && !isStealthed && canPlayerManualAct;
  const lockBtnDisabled = !canLockTarget || isLocked;
  const blockedLabel = isBlocked
    ? t('battle.frontRowBlocked')
    : t('battle.frontRowNotBlocked');
  const lockBtnLabel = !canLockTarget
    ? t('battle.lockTargetUnavailable')
    : isLocked
    ? t('battle.targetLockedBtn')
    : t('battle.lockTargetBtn');

  return (
    <div
      data-testid="battle-selected-unit-panel"
      data-panel-height-px={SIDEBAR_UNIT_PANEL_TOTAL_HEIGHT_PX}
      style={panelFixedStyle}
      className={`rounded-lg border border-slate-800 bg-[#0A101B] px-2.5 py-1.5 flex flex-col gap-1 overflow-hidden ${
          grow ? '' : 'shrink-0 h-[236px] min-h-[236px] max-h-[236px]'
        }`}
    >
      <div
        data-testid="sidebar-unit-header"
        style={{
          height: `${SIDEBAR_UNIT_PANEL_HEIGHTS.headerPx}px`,
          minHeight: `${SIDEBAR_UNIT_PANEL_HEIGHTS.headerPx}px`,
        }}
        className="flex items-center justify-between gap-1.5 flex-nowrap h-[32px] min-h-[32px] max-h-[32px] shrink-0 min-w-0"
      >
        <div className="flex items-center gap-1 flex-1 min-w-0 overflow-hidden">
          <span
            data-testid="sidebar-unit-side-tag"
            className="text-[11px] font-mono-nums font-bold px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap"
            style={{ color: teamAccent, borderColor: teamAccent }}
          >
            {getTeamTagLabel(lang, teamRole)}
          </span>
          {isEnemy && (
            <LevelBadge
              level={sidebarUnit.level}
              refLevel={refLevel}
              side={sidebarUnit.side}
            />
          )}
          {(() => {
            const rMeta = getBattleUnitRankMeta(resolveBattleUnitRank(sidebarUnit));
            return (
              <>
                {rMeta.icon && (
                  <span
                    data-testid="sidebar-unit-rank-icon"
                    className="material-symbols-outlined text-[14px] leading-none shrink-0 select-none"
                    style={{ color: sidebarUnit.alive ? rMeta.color : '#64748b' }}
                    aria-hidden="true"
                  >
                    {rMeta.icon}
                  </span>
                )}
                <span
                  data-testid="sidebar-unit-name"
                  className="font-display text-[14px] font-bold truncate min-w-0 flex-1"
                  style={{ color: sidebarUnit.alive ? rMeta.color : '#94a3b8' }}
                  title={`${sidebarUnit.name} · ${t(rMeta.labelKey)}`}
                >
                  {sidebarUnit.name}
                </span>
              </>
            );
          })()}
          <span
            data-testid="sidebar-unit-lane"
            className="text-[11px] font-mono-nums text-slate-300 truncate min-w-0 max-w-[48%] shrink"
            title={getRowTitle(sidebarUnit.row)}
          >
            {getRowTitle(sidebarUnit.row)}
          </span>
        </div>

        <div
          data-testid="sidebar-unit-header-actions"
          className="flex items-center gap-1 shrink-0"
        >
          <span
            data-testid="sidebar-blocked-slot"
            data-blocked={isBlocked ? 'true' : 'false'}
            aria-disabled={!isBlocked ? 'true' : undefined}
            title={blockedLabel}
            aria-label={blockedLabel}
            style={{
              width: `${SIDEBAR_UNIT_PANEL_HEIGHTS.blockedSlotPx}px`,
              height: `${SIDEBAR_UNIT_PANEL_HEIGHTS.blockedSlotPx}px`,
            }}
            className={`w-6 h-6 shrink-0 rounded border inline-flex items-center justify-center transition-colors ${
              isBlocked
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                : 'border-slate-800 bg-slate-900/60 text-slate-500 opacity-40'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </span>

          <button
            type="button"
            data-testid="sidebar-lock-target-btn"
            data-applicable={canLockTarget ? 'true' : 'false'}
            data-locked={isLocked ? 'true' : 'false'}
            disabled={lockBtnDisabled}
            aria-disabled={lockBtnDisabled ? 'true' : undefined}
            aria-pressed={canLockTarget && isLocked ? true : undefined}
            onClick={
              canLockTarget && !isLocked
                ? () => onSelectTarget(sidebarUnit.id)
                : undefined
            }
            title={lockBtnLabel}
            aria-label={lockBtnLabel}
            style={{
              width: `${SIDEBAR_UNIT_PANEL_HEIGHTS.lockButtonSlotPx}px`,
              height: `${SIDEBAR_UNIT_PANEL_HEIGHTS.lockButtonSlotPx}px`,
            }}
            className={`w-8 h-8 shrink-0 rounded-lg inline-flex items-center justify-center transition-colors ${
              !canLockTarget
                ? 'border border-slate-800 bg-slate-900/60 text-slate-500 opacity-40 cursor-default'
                : isLocked
                ? 'border border-red-500/55 bg-red-500/20 text-red-300 cursor-default'
                : 'bg-red-500 hover:bg-red-400 text-slate-950 cursor-pointer'
            }`}
          >
            <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        style={{
          height: `${SIDEBAR_UNIT_PANEL_HEIGHTS.barsPx}px`,
          minHeight: `${SIDEBAR_UNIT_PANEL_HEIGHTS.barsPx}px`,
        }}
        className="h-[52px] min-h-[52px] max-h-[52px] flex flex-col justify-between shrink-0 overflow-hidden"
      >
        <StatBar
          label="HP"
          value={sidebarUnit.hp}
          max={sidebarUnit.derived.maxHp}
          fillClassName={hpColor}
          heightClassName="h-2"
          instant={bypassFx}
          compactHeader
        />
        <div className="grid grid-cols-2 gap-2">
          <StatBar
            label="SHD"
            labelClassName="text-sky-400"
            valueClassName="text-sky-200"
            value={sidebarUnit.shield}
            max={Math.max(1, sidebarUnit.derived.maxShield)}
            valueText={`${sidebarUnit.shield}/${sidebarUnit.derived.maxShield}`}
            fillClassName="bg-sky-400"
            heightClassName="h-1.5"
            instant={bypassFx}
            compactHeader
          />
          <StatBar
            label="SP"
            labelClassName={SP_COLOR_TOKENS.textClass}
            valueClassName={SP_COLOR_TOKENS.textClass}
            value={sidebarUnit.sp}
            max={Math.max(1, sidebarUnit.derived.maxSp)}
            valueText={`${sidebarUnit.sp}/${sidebarUnit.derived.maxSp}`}
            fillClassName={SP_COLOR_TOKENS.barFillClass}
            heightClassName="h-1.5"
            instant={bypassFx}
            compactHeader
          />
        </div>
      </div>

      {/* Fixed-width tabular telemetry */}
      <div
        style={{
          height: `${SIDEBAR_UNIT_PANEL_HEIGHTS.telemetryPx}px`,
          minHeight: `${SIDEBAR_UNIT_PANEL_HEIGHTS.telemetryPx}px`,
        }}
        className="grid grid-cols-5 gap-1 text-center font-mono-nums text-[11px] leading-[16px] h-[38px] min-h-[38px] max-h-[38px] shrink-0 overflow-hidden"
      >
        <div className="rounded bg-slate-900/90 border border-slate-800 py-0.5 flex flex-col justify-center">
          <div className="text-slate-400">ATK</div>
          <div className="font-bold text-slate-100">
            {sidebarUnit.derived.attackPower}
          </div>
        </div>
        <div className="rounded bg-slate-900/90 border border-slate-800 py-0.5 flex flex-col justify-center">
          <div className="text-slate-400">DEF</div>
          <div className="font-bold text-slate-100">
            {sidebarUnit.derived.defenseRating}
          </div>
        </div>
        <div className="rounded bg-slate-900/90 border border-slate-800 py-0.5 flex flex-col justify-center">
          <div className="text-slate-400">SPD</div>
          <div className="font-bold text-sky-300">
            {getEffectiveUnitSpeed(sidebarUnit)}
          </div>
        </div>
        <div className="rounded bg-slate-900/90 border border-slate-800 py-0.5 flex flex-col justify-center">
          <div className="text-slate-400">EVA</div>
          <div className="font-bold text-emerald-300">
            {sidebarUnit.derived.dodgeChance}%
          </div>
        </div>
        <div className="rounded bg-slate-900/90 border border-slate-800 py-0.5 flex flex-col justify-center">
          <div className="text-slate-400">CRT</div>
          <div className="font-bold text-amber-300">
            {sidebarUnit.derived.critChance}%
          </div>
        </div>
      </div>

      <FixedStatusArea
        statuses={sidebarUnit.statuses}
        rows={2}
        pills="groups"
        unit={sidebarUnit}
        unitTitle={sidebarUnit.name}
        badgeLayout={badgeLayout}
        chipSize={chipSize}
        iconMods={iconMods}
        showLabels={showStatusLabels}
        fallbackWidthPx={290}
        rootTestId="sidebar-status-area"
        chipTestIdPrefix="sidebar-status-chip"
        emptyTestId="sidebar-status-empty"
      />
    </div>
  );
}
