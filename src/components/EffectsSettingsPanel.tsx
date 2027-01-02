import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Clapperboard, Eye, Grid, Info, Map as MapIcon, Play, RotateCcw, Sparkles, Tag } from 'lucide-react';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type {
  StatusBadgeLayout,
  StatusChipSizeSetting,
} from '../types/game';
import { useActionStageEnabled } from '../utils/actionStagePrefs';
import { setMapFxEnabled, useMapFxEnabled } from '../utils/mapFxPrefs';
import { useReduceFlashPref } from '../utils/reduceFlashPref';
import { usePrefersReducedMotion } from '../utils/battleDisplay';
import {
  resolveEffectiveVfxConfig,
  resolveReducedMotion,
  useFxSettings,
  type BattleEffectsMode,
  type ReducedMotionSetting,
} from '../utils/battleVfx';
import {
  DEFAULT_STATUS_CHIP_SIZE,
  resolveStatusChipSizeSpec,
  STATUS_CHIP_SIZE_OPTIONS,
  useStatusDisplaySettings,
} from '../utils/statusDisplayPrefs';
import { getNextPerfMode, usePerfMode, type PerfMode } from '../utils/perfPrefs';
import { StageProjectile, StageToken } from './ActionStage';
import { IconCatalogPreviewModal } from './IconCatalogPreviewModal';

function getPerfModeLabelKey(mode: PerfMode) {
  if (mode === 'low') return 'perf.modeLow' as const;
  if (mode === 'full') return 'perf.modeFull' as const;
  return 'perf.modeAuto' as const;
}

interface EffectsSettingsPanelProps {
  /** Compact variant for embedding inside battle "..." sheet or TopHud settings */
  compact?: boolean;
}

/**
 * Shared Effects Settings panel (Full/Compact/Off, Reduced Motion 3-way override,
 * Show Status Labels, Effects Debug, and live "Test effects" preview box).
 * Stored in `dreamAce.fx.v2` and synchronized live across Hangar, TopHud, and BattleScreen.
 */
export function EffectsSettingsPanel({ compact = false }: EffectsSettingsPanelProps) {
  const { t } = useI18n();
  const [fxSettings, updateFxSettings] = useFxSettings();
  const [actionStageEnabled, setActionStageEnabled] = useActionStageEnabled();
  const mapFxEnabled = useMapFxEnabled();
  const [reduceFlash, setReduceFlash] = useReduceFlashPref();
  const [perfMode, setPerfMode, resolvedPerf] = usePerfMode();
  const perfModeLabel = t(getPerfModeLabelKey(perfMode));
  const adminStatusDefaults = useGameStore(
    (s) => s.adminConfig.statusDisplayDefaults
  );
  const {
    settings: statusSettings,
    hasOverride: hasStatusOverride,
    isPhoneWidth,
    updateOverride: updateStatusOverride,
    resetToDefaults: resetStatusDefaults,
  } = useStatusDisplaySettings(adminStatusDefaults);
  const [iconCatalogOpen, setIconCatalogOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<{
    battleDisplay: boolean;
    effects: boolean;
    advanced: boolean;
  }>({
    battleDisplay: false,
    effects: false,
    advanced: false,
  });
  const toggleGroup = (key: 'battleDisplay' | 'effects' | 'advanced') =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const osReducedMotion = usePrefersReducedMotion();
  const resolvedReducedMotion = resolveReducedMotion(
    fxSettings.reducedMotionMode,
    osReducedMotion
  );
  const previewConfig = resolveEffectiveVfxConfig(
    fxSettings.effectsMode,
    1,
    resolvedReducedMotion,
    false
  );

  const [previewRunId, setPreviewRunId] = useState(0);
  const [previewActive, setPreviewActive] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const handleTestEffects = () => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    setPreviewRunId((n) => n + 1);
    setPreviewActive(true);
    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null;
      setPreviewActive(false);
    }, 1450);
  };

  const modeOptions: ReadonlyArray<{ id: BattleEffectsMode; label: string }> = [
    { id: 'full', label: t('battle.effectsFull') },
    { id: 'compact', label: t('battle.effectsCompact') },
    { id: 'off', label: t('battle.effectsOff') },
  ];

  const reducedMotionOptions: ReadonlyArray<{
    id: ReducedMotionSetting;
    label: string;
  }> = [
    { id: 'system', label: t('fx.reducedMotionSystem') },
    { id: 'off', label: t('fx.reducedMotionOff') },
    { id: 'on', label: t('fx.reducedMotionOn') },
  ];

  const renderSwitchRow = (opts: {
    testId: string;
    checked: boolean;
    onToggle: () => void;
    icon: ReactNode;
    label: string;
    hint?: string;
    accent?: 'sky' | 'amber' | 'emerald';
  }) => {
    const activeBorder =
      opts.accent === 'amber'
        ? 'border-amber-400/70 bg-amber-500/15 text-amber-100'
        : opts.accent === 'emerald'
        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100'
        : 'border-sky-400/70 bg-sky-500/15 text-sky-100';
    return (
      <div className="space-y-1">
        <button
          type="button"
          role="switch"
          aria-checked={opts.checked}
          data-testid={opts.testId}
          onClick={opts.onToggle}
          className={`w-full min-h-[44px] px-3.5 rounded-lg border text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
            opts.checked ? activeBorder : 'border-slate-700 bg-slate-900 text-slate-300'
          }`}
        >
          <span className="inline-flex items-center gap-2.5 min-w-0 text-left">
            {opts.icon}
            <span className="truncate">{opts.label}</span>
          </span>
          <span className="inline-flex items-center gap-2 shrink-0">
            <span className="font-mono-nums text-[11px] font-bold">
              {opts.checked ? 'ON' : 'OFF'}
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                opts.checked
                  ? 'border-sky-400 bg-sky-500'
                  : 'border-slate-600 bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  opts.checked ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
          </span>
        </button>
        {opts.hint && (
          <p className="px-1 text-[11px] leading-snug text-slate-400">{opts.hint}</p>
        )}
      </div>
    );
  };

  const renderGroup = (
    key: 'battleDisplay' | 'effects' | 'advanced',
    title: string,
    children: ReactNode
  ) => {
    const isOpen = openGroups[key];
    return (
      <div
        data-testid={`settings-group-${key}`}
        className="rounded-lg border border-slate-800 bg-slate-900/50 overflow-hidden"
      >
        <button
          type="button"
          data-testid={`settings-group-toggle-${key}`}
          aria-expanded={isOpen}
          onClick={() => toggleGroup(key)}
          className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left text-[13px] font-semibold text-slate-100 hover:bg-slate-800/40 transition-colors cursor-pointer"
        >
          <span>{title}</span>
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          )}
        </button>
        {isOpen && (
          <div className="border-t border-slate-800/80 p-3 space-y-3">{children}</div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="battle-effects-setting"
      className={compact ? 'space-y-2.5' : 'space-y-2.5'}
    >
      {/* Group 1: Battle display */}
      {renderGroup(
        'battleDisplay',
        t('settings.groupBattleDisplay'),
        <div className="grid grid-cols-1 gap-2">
          {renderSwitchRow({
            testId: 'battle-toggle-action-stage',
            checked: actionStageEnabled,
            onToggle: () => setActionStageEnabled(!actionStageEnabled),
            icon: <Clapperboard className="w-4 h-4 text-emerald-400 shrink-0" />,
            label: t('fx.actionStageLabel'),
            accent: 'emerald',
          })}
          {renderSwitchRow({
            testId: 'toggle-map-fx',
            checked: mapFxEnabled,
            onToggle: () => setMapFxEnabled(!mapFxEnabled),
            icon: <MapIcon className="w-4 h-4 text-sky-400 shrink-0" />,
            label: t('fx.mapFxLabel'),
            accent: 'sky',
          })}
          {renderSwitchRow({
            testId: 'battle-toggle-status-labels',
            checked: fxSettings.showStatusLabels,
            onToggle: () =>
              updateFxSettings({ showStatusLabels: !fxSettings.showStatusLabels }),
            icon: <Tag className="w-4 h-4 text-sky-400 shrink-0" />,
            label: t('battle.showStatusLabels'),
            accent: 'sky',
          })}
          {renderSwitchRow({
            testId: 'battle-toggle-reduce-flash',
            checked: reduceFlash,
            onToggle: () => setReduceFlash(!reduceFlash),
            icon: <Eye className="w-4 h-4 shrink-0 text-sky-400" />,
            label: t('fx.reduceFlashLabel'),
            hint: t('fx.reduceFlashHint'),
            accent: 'sky',
          })}
        </div>
      )}

      {/* Group 2: Effects */}
      {renderGroup(
        'effects',
        t('settings.groupEffects'),
        <>
      {/* 0. Global Performance / Effects Mode (Auto / Đầy đủ / Tiết kiệm) */}
      <button
        type="button"
        data-testid="settings-perf-mode-btn"
        onClick={() => setPerfMode(getNextPerfMode(perfMode))}
        title={t('perf.toggleTitle', { mode: perfModeLabel })}
        className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[13px] font-semibold text-slate-200 flex items-center justify-between gap-2 cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t('perf.label')}</span>
          {perfMode === 'auto' && (
            <span className="text-[11px] font-normal text-slate-400 truncate">
              ({resolvedPerf === 'low' ? t('perf.activeLow') : t('perf.activeFull')})
            </span>
          )}
        </span>
        <span className="font-mono-nums text-[12px] font-bold text-amber-300 shrink-0">
          {perfModeLabel}
        </span>
      </button>

      {/* 1. Effects Mode (Full / Compact / Off) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('battle.effectsLabel')}</span>
          </span>
          <span className="text-[11px] font-mono-nums text-slate-400">
            {osReducedMotion ? t('fx.osFlagReduce') : t('fx.osFlagNormal')}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {modeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`battle-effects-${opt.id}`}
              aria-pressed={fxSettings.effectsMode === opt.id}
              onClick={() => updateFxSettings({ effectsMode: opt.id })}
              className={`min-h-[42px] rounded-lg border text-[13px] font-bold cursor-pointer transition-colors ${
                fxSettings.effectsMode === opt.id
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Reduced Motion 3-way setting (Follow system / Off (Full FX) / On) */}
      <div className="space-y-1.5" data-testid="effects-reduced-motion-setting">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
          {t('fx.reducedMotionLabel')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          {reducedMotionOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`effects-reduced-motion-${opt.id}`}
              aria-pressed={fxSettings.reducedMotionMode === opt.id}
              onClick={() => updateFxSettings({ reducedMotionMode: opt.id })}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold leading-tight cursor-pointer transition-colors ${
                fxSettings.reducedMotionMode === opt.id
                  ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {renderSwitchRow({
        testId: 'battle-toggle-minimal-fx-large',
        checked: fxSettings.minimalFxOnLarge,
        onToggle: () =>
          updateFxSettings({ minimalFxOnLarge: !fxSettings.minimalFxOnLarge }),
        icon: <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />,
        label: t('fx.minimalOnLarge'),
        accent: 'sky',
      })}
        </>
      )}

      {/* Group 3: Advanced (debug, badge layout, chip sizes, rows, icon table, effect test) */}
      {renderGroup(
        'advanced',
        t('settings.groupAdvanced'),
        <>
          {renderSwitchRow({
            testId: 'battle-toggle-effects-debug',
            checked: fxSettings.effectsDebug,
            onToggle: () =>
              updateFxSettings({ effectsDebug: !fxSettings.effectsDebug }),
            icon: <Info className="w-4 h-4 text-amber-400 shrink-0" />,
            label: t('battle.effectsDebug'),
            accent: 'amber',
          })}

      {/* 3B. Status Display Settings (Badge Layout A/B, Unit Rows 1..5, Player Rows 1..2, Reset, Bảng icon) */}
      <div
        data-testid="status-display-settings"
        className="pt-2 border-t border-slate-800/90 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
            {t('statusUi.sectionTitle')}
          </span>
          <div className="flex items-center gap-1.5">
            <button data-tone="use"
              type="button"
              data-testid="status-reset-defaults-btn"
              onClick={resetStatusDefaults}
              disabled={!hasStatusOverride}
              className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('statusUi.resetDefaultsBtn')}</span>
            </button>
            <button
              type="button"
              data-testid="open-icon-catalog-btn"
              onClick={() => setIconCatalogOpen(true)}
              className="h-7 px-2.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-[11px] font-bold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Grid className="w-3 h-3" />
              <span>{t('statusUi.openIconCatalogBtn')}</span>
            </button>
          </div>
        </div>

        {/* Badge Layout A | B */}
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold text-slate-300">
            {t('statusUi.badgeLayoutLabel')}
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {(['B', 'A'] as StatusBadgeLayout[]).map((layoutOpt) => {
              const selected = statusSettings.badgeLayout === layoutOpt;
              return (
                <button
                  key={layoutOpt}
                  type="button"
                  data-testid={`status-badge-layout-${layoutOpt}`}
                  aria-pressed={selected}
                  onClick={() => updateStatusOverride({ badgeLayout: layoutOpt })}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-left text-[12px] font-semibold cursor-pointer transition-colors ${
                    selected
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {layoutOpt === 'A'
                    ? t('statusUi.badgeLayoutA')
                    : t('statusUi.badgeLayoutB')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chip Size: small | medium | large */}
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold text-slate-300">
            {t('statusUi.chipSizeLabel')}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {STATUS_CHIP_SIZE_OPTIONS.map((sizeOpt: StatusChipSizeSetting) => {
              const activeSize =
                statusSettings.statusChipSize ?? DEFAULT_STATUS_CHIP_SIZE;
              const selected = activeSize === sizeOpt;
              return (
                <button
                  key={sizeOpt}
                  type="button"
                  data-testid={`status-chip-size-${sizeOpt}`}
                  aria-pressed={selected}
                  onClick={() => updateStatusOverride({ statusChipSize: sizeOpt })}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-center text-[12px] font-semibold cursor-pointer transition-colors ${
                    selected
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {sizeOpt === 'small'
                    ? t('statusUi.chipSizeSmall')
                    : sizeOpt === 'medium'
                    ? t('statusUi.chipSizeMedium')
                    : t('statusUi.chipSizeLarge')}
                </button>
              );
            })}
          </div>
          {(() => {
            const activeSize =
              statusSettings.statusChipSize ?? DEFAULT_STATUS_CHIP_SIZE;
            const spec = resolveStatusChipSizeSpec('sm', activeSize);
            return (
              <p
                data-testid="status-chip-size-example"
                className="text-[11px] text-amber-300/90 leading-snug"
              >
                {t('statusUi.chipSizeExample', {
                  frame: spec.boxPx,
                  glyph: spec.iconFontPx,
                  text: spec.valueFontPx,
                })}
              </p>
            );
          })()}
        </div>

        {/* Unit Status Area Rows (1..5), phone & desktop remembered separately */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-slate-300">
              {t('statusUi.unitRowsLabel')}
            </span>
            <span className="text-[11px] font-mono-nums text-slate-400">
              {isPhoneWidth
                ? t('statusUi.devicePhone')
                : t('statusUi.deviceDesktop')}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => {
              const activeVal = isPhoneWidth
                ? statusSettings.phoneRows
                : statusSettings.desktopRows;
              const selected = activeVal === n;
              return (
                <button
                  key={n}
                  type="button"
                  data-testid={`status-unit-rows-${n}`}
                  aria-pressed={selected}
                  onClick={() =>
                    updateStatusOverride(
                      isPhoneWidth ? { phoneRows: n } : { desktopRows: n }
                    )
                  }
                  className={`min-h-[36px] rounded-lg border font-mono-nums text-[12px] font-bold cursor-pointer ${
                    selected
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('statusUi.phoneRowsNote')}
          </p>
        </div>

        {/* Player Status Bar Rows (1..2), phone & desktop remembered separately */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-slate-300">
              {t('statusUi.playerRowsLabel')}
            </span>
            <span className="text-[11px] font-mono-nums text-slate-400">
              {isPhoneWidth
                ? t('statusUi.devicePhone')
                : t('statusUi.deviceDesktop')}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[1, 2].map((n) => {
              const activeVal = isPhoneWidth
                ? statusSettings.playerPhoneRows
                : statusSettings.playerDesktopRows;
              const selected = activeVal === n;
              return (
                <button
                  key={n}
                  type="button"
                  data-testid={`status-player-rows-${n}`}
                  aria-pressed={selected}
                  onClick={() =>
                    updateStatusOverride(
                      isPhoneWidth
                        ? { playerPhoneRows: n }
                        : { playerDesktopRows: n }
                    )
                  }
                  className={`min-h-[36px] rounded-lg border font-mono-nums text-[12px] font-bold cursor-pointer ${
                    selected
                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. "Test effects" button & compact live preview box */}
      <div className="space-y-2 pt-0.5">
        <button
          type="button"
          data-testid="effects-test-btn"
          onClick={handleTestEffects}
          className="w-full min-h-[42px] px-3.5 rounded-lg border border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Play className="w-4 h-4 text-emerald-300" />
          <span>{t('fx.testBtn')}</span>
        </button>

        <div
          data-testid="effects-preview-box"
          data-reduced-motion={resolvedReducedMotion ? 'true' : 'false'}
          data-effects-mode={fxSettings.effectsMode}
          className="relative h-[86px] rounded-lg border border-slate-700/90 bg-[#050912] overflow-hidden select-none"
        >
          {/* Left Ally preview token (shared StageToken) */}
          <StageToken
            code="A1"
            label={t('fx.previewAlly')}
            side="ally"
            className="absolute left-[18%] top-1/2 -translate-x-1/2 -translate-y-1/2"
          />

          {/* Right Enemy preview token (shared StageToken) */}
          <StageToken
            code="E1"
            label={t('fx.previewEnemy')}
            side="enemy"
            className="absolute left-[82%] top-1/2 -translate-x-1/2 -translate-y-1/2"
          />

          {!previewActive && (
            <div className="absolute inset-x-3 bottom-1 text-center text-[11px] text-slate-500 truncate pointer-events-none">
              {t('fx.previewHint')}
            </div>
          )}

          {/* Active sample effects (uses shared StageProjectile & the same CSS animation classes as BattleRadarView/BattleVfxOverlay) */}
          {previewActive && (
            <div
              key={previewRunId}
              data-testid="effects-preview-stage"
              className="pointer-events-none absolute inset-0"
            >
              {/* Sample Projectile (travel bolt or short fade marker when reducedMotion=true) */}
              {previewConfig.showProjectiles && (
                <StageProjectile
                  testId="preview-fx-projectile"
                  reducedMotion={previewConfig.reducedMotion}
                  color="#38bdf8"
                  coreColor="#e0f2fe"
                  durationMs={previewConfig.reducedMotion ? 340 : 460}
                  left={previewConfig.reducedMotion ? '24%' : '22%'}
                  reducedWidth="52%"
                  travelPx={170}
                />
              )}

              {/* Sample Hit Flash on Enemy */}
              {previewConfig.showMainImpactOrHeal && (
                <div
                  data-testid="preview-fx-hit"
                  className="vfx-hit-flash-html absolute rounded-full"
                  style={
                    {
                      left: '82%',
                      top: '50%',
                      width: '38px',
                      height: '38px',
                      marginLeft: '-19px',
                      marginTop: '-19px',
                      border: '2.5px solid #fef08a',
                      backgroundColor: 'rgba(254, 240, 138, 0.28)',
                      animationDelay: previewConfig.reducedMotion ? '0ms' : '200ms',
                      '--vfx-dur': '320ms',
                    } as CSSProperties
                  }
                />
              )}

              {/* Sample Damage Number on Enemy */}
              {previewConfig.showFloatingNumbers && (
                <div
                  data-testid="preview-fx-damage"
                  className="anim-popup absolute font-display font-bold text-[15px] text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap"
                  style={{
                    left: '82%',
                    top: '22%',
                    animationDelay: previewConfig.reducedMotion ? '0ms' : '160ms',
                    animationDuration: '1100ms',
                  }}
                >
                  -245 CRIT
                </div>
              )}

              {/* Sample Heal Popup on Ally */}
              {previewConfig.showFloatingNumbers && (
                <div
                  data-testid="preview-fx-heal"
                  className="anim-popup absolute font-display font-bold text-[14px] text-emerald-400 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap"
                  style={{
                    left: '18%',
                    top: '22%',
                    animationDelay: '60ms',
                    animationDuration: '1100ms',
                  }}
                >
                  +180 HP
                </div>
              )}

              {/* Sample Buff Popup on Ally */}
              {previewConfig.showFloatingNumbers && (
                <div
                  data-testid="preview-fx-buff"
                  className="anim-popup-tight absolute font-display font-bold text-[12px] px-1.5 rounded bg-[#050a12]/85 border border-emerald-400/70 text-emerald-200 whitespace-nowrap"
                  style={{
                    left: '48%',
                    top: '22%',
                    animationDelay: '120ms',
                    animationDuration: '1100ms',
                  }}
                >
                  ▲ +ATK 30%
                </div>
              )}
            </div>
          )}
        </div>
      </div>
        </>
      )}

      <IconCatalogPreviewModal
        open={iconCatalogOpen}
        onClose={() => setIconCatalogOpen(false)}
        badgeLayout={statusSettings.badgeLayout}
      />
    </div>
  );
}
