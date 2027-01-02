import { getTeamTagLabel } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type {
  CombatUnit,
  IconCatalogModRow,
  Language,
  StatusBadgeLayout,
  StatusChipSizeSetting,
} from '../types/game';
import { SP_COLOR_TOKENS } from '../utils/battleDisplay';
import { FixedStatusArea } from './FixedStatusArea';

type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

export interface BattlePlayerStatusBarProps {
  compactOneRow: boolean;
  ownUnit: CombatUnit | null;
  activePlayerRows: number;
  badgeLayout: StatusBadgeLayout;
  chipSize?: StatusChipSizeSetting;
  iconMods?: IconCatalogModRow[];
  showStatusLabels: boolean;
  lang: Language;
  t: TranslateFn;
}

export function BattlePlayerStatusBar({
  compactOneRow,
  ownUnit,
  activePlayerRows,
  badgeLayout,
  chipSize,
  iconMods,
  showStatusLabels,
  lang,
  t,
}: BattlePlayerStatusBarProps) {
  if (!ownUnit) return null;

  const isDestroyed = !ownUnit.alive;
  const maxHp = Math.max(1, ownUnit.derived.maxHp);
  const maxShield = Math.max(1, ownUnit.derived.maxShield);
  const maxSp = Math.max(1, ownUnit.derived.maxSp);

  const hpPct = isDestroyed
    ? 0
    : Math.max(0, Math.min(100, Math.round((ownUnit.hp / maxHp) * 100)));
  const shieldOverlayPct = isDestroyed
    ? 0
    : Math.max(0, Math.min(100, Math.round((ownUnit.shield / maxHp) * 100)));
  const spPct = isDestroyed
    ? 0
    : Math.max(0, Math.min(100, Math.round((ownUnit.sp / maxSp) * 100)));

  const hpFillClass = isDestroyed
    ? 'bg-slate-600'
    : hpPct <= 25
    ? 'bg-red-500'
    : hpPct <= 55
    ? 'bg-amber-400'
    : 'bg-emerald-500';

  if (compactOneRow) {
    if (isDestroyed) {
      return (
        <div
          data-testid="battle-player-status-bar"
          data-collapsed="true"
          data-destroyed="true"
          className="shrink-0 mx-1.5 mt-1 h-[28px] max-h-[28px] min-w-0 rounded border border-slate-700 bg-slate-900/85 px-2 flex items-center gap-1.5 text-[11px] font-mono-nums text-slate-400 grayscale overflow-hidden"
        >
          <span
            data-testid="battle-player-team-tag"
            className="px-1.5 py-0.2 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[10px] font-bold shrink-0"
          >
            {getTeamTagLabel(lang, 'me')}
          </span>
          <span
            className="font-semibold truncate text-slate-400 line-through min-w-0"
            title={t('battle.playerShipLabel')}
          >
            {ownUnit.name}
          </span>
          <span
            data-testid="battle-player-destroyed-badge"
            className="px-1.5 py-0.2 rounded bg-slate-800 border border-slate-600 text-slate-200 text-[10px] font-bold shrink-0"
          >
            {t('battle.playerDestroyed')}
          </span>
        </div>
      );
    }

    return (
      <div
        data-testid="battle-player-status-bar"
        data-collapsed="true"
        data-destroyed="false"
        className="shrink-0 mx-1.5 mt-1 rounded border px-2 py-1 space-y-1 text-[11px] font-mono-nums border-emerald-500/35 bg-[#09121D] text-slate-100"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 shrink">
            <span
              className={`font-semibold truncate ${
                isDestroyed
                  ? 'text-slate-400 line-through max-w-[160px]'
                  : 'text-emerald-300 max-w-[92px]'
              }`}
            >
              {ownUnit.name}
            </span>
            {isDestroyed && (
              <span
                data-testid="battle-player-destroyed-badge"
                className="px-1.5 py-0.2 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[10px] font-bold shrink-0"
              >
                {t('battle.playerDestroyed')}
              </span>
            )}
          </div>

          {!isDestroyed && (
            <>
              <div className="flex-1 min-w-[90px] flex flex-col gap-0.5">
                <div
                  data-testid="battle-player-hp-shield-bar"
                  className="relative h-2 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden"
                >
                  <div
                    data-testid="battle-player-hp-fill"
                    style={{ width: `${hpPct}%` }}
                    className={`h-full transition-all duration-200 ${hpFillClass}`}
                  />
                  {shieldOverlayPct > 0 && (
                    <div
                      data-testid="battle-player-shield-overlay"
                      style={{ width: `${shieldOverlayPct}%` }}
                      className="absolute inset-y-0 left-0 bg-sky-400/70 border-r border-cyan-200 transition-all duration-200"
                    />
                  )}
                </div>
                <div
                  data-testid="battle-player-sp-bar"
                  className="h-1 w-full rounded-full bg-slate-900 overflow-hidden"
                >
                  <div
                    data-testid="battle-player-sp-fill"
                    style={{ width: `${spPct}%` }}
                    className={`h-full transition-all duration-200 ${SP_COLOR_TOKENS.barFillClass}`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                <span data-testid="battle-player-hp-numbers" className="text-slate-200">
                  {ownUnit.hp}/{ownUnit.derived.maxHp}
                </span>
                {ownUnit.shield > 0 && (
                  <span data-testid="battle-player-shield-numbers" className="text-sky-300">
                    +{ownUnit.shield}
                  </span>
                )}
                <span
                  data-testid="battle-player-sp-numbers"
                  className={SP_COLOR_TOKENS.textClass}
                >
                  SP {ownUnit.sp}
                </span>
              </div>
            </>
          )}
        </div>

        <FixedStatusArea
          statuses={isDestroyed ? [] : ownUnit.statuses}
          rows={activePlayerRows}
          unit={ownUnit}
          unitTitle={ownUnit.name}
          badgeLayout={badgeLayout}
          chipSize={chipSize}
          iconMods={iconMods}
          showLabels={showStatusLabels}
          fallbackWidthPx={320}
          compact
          rootTestId="battle-player-status-effects"
          chipTestIdPrefix="player-status-chip"
          overflowTestId="player-status-overflow"
        />
      </div>
    );
  }

  if (isDestroyed) {
    return (
      <div
        data-testid="battle-player-status-bar"
        data-collapsed="false"
        data-destroyed="true"
        className="shrink-0 h-[28px] max-h-[28px] min-w-0 rounded-md border border-slate-700 bg-slate-900/85 px-2.5 flex items-center gap-2 text-[12px] text-slate-400 grayscale overflow-hidden"
      >
        <span className="px-1.5 py-0.2 rounded bg-slate-800 border border-slate-600 text-slate-300 font-mono-nums text-[10px] font-bold shrink-0">
          {getTeamTagLabel(lang, 'me')}
        </span>
        <span
          className="font-bold truncate text-slate-400 line-through min-w-0"
          title={t('battle.playerShipLabel')}
        >
          {ownUnit.name}
        </span>
        <span
          data-testid="battle-player-destroyed-badge"
          className="px-1.5 py-0.2 rounded bg-slate-800 border border-slate-600 text-slate-200 text-[10px] font-bold shrink-0"
        >
          {t('battle.playerDestroyed')}
        </span>
      </div>
    );
  }

  const shieldBarPct = Math.max(
    0,
    Math.min(100, Math.round((ownUnit.shield / maxShield) * 100))
  );

  return (
    <div
      data-testid="battle-player-status-bar"
      data-collapsed="false"
      data-destroyed="false"
      className={`shrink-0 min-w-0 rounded-lg border border-emerald-500/35 bg-[#09121D] text-slate-100 px-2 py-0.5 space-y-0.5 ${
        activePlayerRows <= 1 ? 'max-h-[72px]' : ''
      }`}
    >
      <div className="h-[22px] flex items-center gap-2 min-w-0 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0 max-w-[175px]">
          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono-nums text-[10px] font-bold shrink-0">
            {getTeamTagLabel(lang, 'me')}
          </span>
          <span
            className="font-bold truncate text-emerald-200 text-[12px]"
            title={t('battle.playerShipLabel')}
          >
            {ownUnit.name}
          </span>
        </div>

        <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.9fr)] gap-2 items-center font-mono-nums text-[11px]">
          {/* HP thin bar */}
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-emerald-300 font-bold shrink-0">HP</span>
            <div
              data-testid="battle-player-hp-shield-bar"
              className="relative flex-1 min-w-0 h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden"
            >
              <div
                data-testid="battle-player-hp-fill"
                style={{ width: `${hpPct}%` }}
                className={`h-full transition-all duration-200 ${hpFillClass}`}
              />
            </div>
            <span
              data-testid="battle-player-hp-numbers"
              className="text-emerald-200 shrink-0 tabular-nums"
            >
              {ownUnit.hp}/{ownUnit.derived.maxHp}
            </span>
          </div>

          {/* SHD thin bar */}
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-sky-300 font-bold shrink-0">SHD</span>
            <div
              data-testid="battle-player-shield-bar"
              className="relative flex-1 min-w-0 h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden"
            >
              {shieldBarPct > 0 && (
                <div
                  data-testid="battle-player-shield-overlay"
                  style={{ width: `${shieldBarPct}%` }}
                  className="h-full bg-sky-400 transition-all duration-200"
                />
              )}
            </div>
            <span
              data-testid="battle-player-shield-numbers"
              className="text-sky-200 shrink-0 tabular-nums"
            >
              {ownUnit.shield}/{maxShield}
            </span>
          </div>

          {/* SP thin bar (orange token #EF9F27) */}
          <div className="flex items-center gap-1 min-w-0">
            <span className={`${SP_COLOR_TOKENS.textClass} font-bold shrink-0`}>
              SP
            </span>
            <div
              data-testid="battle-player-sp-bar"
              className="relative flex-1 min-w-0 h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden"
            >
              <div
                data-testid="battle-player-sp-fill"
                style={{ width: `${spPct}%` }}
                className={`h-full transition-all duration-200 ${SP_COLOR_TOKENS.barFillClass}`}
              />
            </div>
            <span
              data-testid="battle-player-sp-numbers"
              className={`${SP_COLOR_TOKENS.textClass} shrink-0 tabular-nums`}
            >
              {ownUnit.sp}/{ownUnit.derived.maxSp}
            </span>
          </div>
        </div>
      </div>

      <FixedStatusArea
        statuses={ownUnit.statuses}
        rows={activePlayerRows}
        unit={ownUnit}
        unitTitle={ownUnit.name}
        badgeLayout={badgeLayout}
        chipSize={chipSize}
        iconMods={iconMods}
        showLabels={showStatusLabels}
        fallbackWidthPx={440}
        compact
        pills="line"
        rootTestId="battle-player-status-effects"
        chipTestIdPrefix="player-status-chip"
        overflowTestId="player-status-overflow"
      />
    </div>
  );
}
