import { RotateCcw } from 'lucide-react';
import {
  getStarterSupportMaxLevel,
  sanitizeStarterSupportConfig,
} from '../../engine/starterSupport';
import {
  cloneWorldLevelConfig,
  computeRawWorldLevelMetrics,
  DEFAULT_WORLD_LEVEL_CONFIG,
  getEffectiveStarterSupportWorldLevel,
  getWorldLevelView,
  sanitizeWorldLevelConfig,
  WORLD_LEVEL_ENEMY_FLOOR_KINDS,
  WORLD_LEVEL_MAX_NUM,
  WORLD_LEVEL_MIN_SIGNED,
} from '../../engine/worldLevel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  WorldLevelConfig,
  WorldLevelEnemyFloorKind,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface WorldLevelAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export function WorldLevelAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: WorldLevelAdminBlockProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const cfg = sanitizeWorldLevelConfig(adminConfig.worldLevel);
  const starterSupportCfg = sanitizeStarterSupportConfig(
    adminConfig.starterSupport
  );
  const fmtNum = (n: number) =>
    Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
  const fmtSigned = (n: number) => (n >= 0 ? `+ ${fmtNum(n)}` : `− ${fmtNum(Math.abs(n))}`);

  const patchCfg = (patch: Partial<WorldLevelConfig>) => {
    adminUpdateConfig({
      worldLevel: sanitizeWorldLevelConfig({
        ...cfg,
        ...patch,
      }),
    });
  };

  const patchTerritory = (patch: Partial<WorldLevelConfig['territory']>) => {
    patchCfg({
      territory: {
        ...cfg.territory,
        ...patch,
      },
    });
  };

  const patchWeights = (patch: Partial<WorldLevelConfig['weights']>) => {
    patchCfg({
      weights: {
        ...cfg.weights,
        ...patch,
      },
    });
  };

  const patchEnemyFloor = (patch: Partial<WorldLevelConfig['enemyFloor']>) => {
    patchCfg({
      enemyFloor: {
        ...cfg.enemyFloor,
        ...patch,
      },
    });
  };

  const toggleKind = (kind: WorldLevelEnemyFloorKind) => {
    const exists = cfg.enemyFloor.kinds.includes(kind);
    const nextKinds = exists
      ? cfg.enemyFloor.kinds.filter((k) => k !== kind)
      : [...cfg.enemyFloor.kinds, kind];
    patchEnemyFloor({ kinds: nextKinds });
  };

  const kindLabel = (kind: WorldLevelEnemyFloorKind) =>
    t(`admin.worldLevel.kind.${kind}`);

  const view = getWorldLevelView(pilot, adminConfig);
  const raw = computeRawWorldLevelMetrics(pilot, cfg.gearTopN);
  const effectiveSupportWorld = getEffectiveStarterSupportWorldLevel(
    pilot,
    adminConfig
  );
  const supportCap = getStarterSupportMaxLevel(
    starterSupportCfg,
    effectiveSupportWorld
  );

  // Sample values computed from current save (falling back to startAfterYears + 10 for time formula preview when in rookie stage)
  const sampleYear = view.active ? view.yearsPast : cfg.startAfterYears + 10;
  const sampleDeltaYears = Math.max(0, sampleYear - cfg.startAfterYears);
  const sampleTimePart = cfg.timeBase + cfg.perYear * sampleDeltaYears;
  const gearListText =
    raw.topGearLevels.length > 0 ? raw.topGearLevels.join('/') : '0';
  const effGearAvg = cfg.neverDecrease
    ? Math.max(raw.gearAvg, pilot.worldLevelState?.peakGearAvg ?? 0)
    : raw.gearAvg;
  const samplePlayerPart = effGearAvg + cfg.plusGear;

  const effAllyCaptured = cfg.neverDecrease
    ? Math.max(raw.allyCaptured, pilot.worldLevelState?.peakAllyCaptured ?? 0)
    : raw.allyCaptured;
  const effAllyHeldPct = cfg.neverDecrease
    ? Math.max(raw.allyHeldPct, pilot.worldLevelState?.peakAllyHeldPct ?? 0)
    : raw.allyHeldPct;
  const effEnemyCaptured = cfg.neverDecrease
    ? Math.max(raw.enemyCaptured, pilot.worldLevelState?.peakEnemyCaptured ?? 0)
    : raw.enemyCaptured;
  const effEnemyHeldPct = cfg.neverDecrease
    ? Math.max(raw.enemyHeldPct, pilot.worldLevelState?.peakEnemyHeldPct ?? 0)
    : raw.enemyHeldPct;

  const perBaseAllyVal = Math.max(
    0,
    effAllyCaptured * cfg.territory.perBaseLevels + cfg.territory.plusFinal
  );
  const perTenAllyBuckets = Math.floor(effAllyHeldPct / 10);
  const perTenAllyVal = Math.max(
    0,
    perTenAllyBuckets * cfg.territory.perTenPctLevels + cfg.territory.plusFinal
  );
  const sampleAllyTerritory = cfg.territory.enabled
    ? cfg.territory.mode === 'perTenPct'
      ? perTenAllyVal
      : perBaseAllyVal
    : 0;
  const sampleEnemyTerritory = cfg.territory.enabled
    ? cfg.territory.mode === 'perTenPct'
      ? Math.max(
          0,
          Math.floor(effEnemyHeldPct / 10) * cfg.territory.perTenPctLevels +
            cfg.territory.plusFinal
        )
      : Math.max(
          0,
          effEnemyCaptured * cfg.territory.perBaseLevels + cfg.territory.plusFinal
        )
    : 0;

  const previewWorld = view.active ? view.worldValue : Math.max(
    sampleTimePart,
    Math.floor(
      (sampleTimePart * cfg.weights.timePct) / 100 +
        (samplePlayerPart * cfg.weights.playerPct) / 100 +
        (sampleAllyTerritory * cfg.weights.territoryPct) / 100
    )
  );
  const previewFloor = cfg.enemyFloor.enabled
    ? Math.floor((previewWorld * cfg.enemyFloor.pct) / 100)
    : 0;
  const activeKindsText =
    cfg.enemyFloor.kinds.length > 0
      ? cfg.enemyFloor.kinds.map(kindLabel).join('/')
      : t('admin.worldLevel.none');
  const anchorSample = 30;
  const cappedSample = Math.max(
    1,
    Math.min(
      Math.max(anchorSample, previewFloor),
      anchorSample + cfg.enemyFloor.gapMax
    )
  );

  return (
    <div
      data-testid="admin-world-level-block"
      className="space-y-3 min-w-0"
    >
      {/* Top live status line */}
      <div
        data-testid="admin-world-level-live-line"
        className="px-2.5 py-2 rounded border border-cyan-500/35 bg-cyan-500/10 text-xs text-cyan-100 leading-snug"
      >
        {!cfg.enabled
          ? t('admin.worldLevel.liveDisabled')
          : view.active
            ? t('admin.worldLevel.liveActiveLine', {
                year: view.yearsPast,
                world: view.worldValue,
                ally: view.ally.value,
                enemy: view.enemy.value,
                floor: view.enemyFloor,
                kinds: activeKindsText,
                gapMax: fmtNum(cfg.enemyFloor.gapMax),
                supportCap,
              })
            : t('admin.worldLevel.liveRookieLine', {
                year: view.yearsPast,
                startAfterYears: cfg.startAfterYears,
              })}
      </div>

      {/* Top switch + Reset */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.enabled}
              data-testid="admin-world-level-enabled"
              checked={cfg.enabled}
              onChange={(e) => patchCfg({ enabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.worldLevel.enabled')}
            </span>
          </label>
          <AdminFieldHint text={t('admin.hint.worldLevel.enabled')} />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {cfg.enabled
              ? view.active
                ? t('admin.worldLevel.enabledExActive', {
                    world: view.worldValue,
                  })
                : t('admin.worldLevel.enabledExWaiting', {
                    year: view.yearsPast,
                    start: cfg.startAfterYears,
                  })
              : t('admin.worldLevel.enabledExOff')}
          </div>
        </div>

        <button
          type="button"
          data-testid="admin-world-level-reset"
          onClick={() => {
            adminUpdateConfig({
              worldLevel: cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG),
            });
            onFlash?.(t('admin.worldLevel.resetDone'));
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('admin.worldLevel.resetBtn')}</span>
        </button>
      </div>

      {/* Time & GEAR inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.startAfterYears')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.startAfterYears')} />
          <input
            type="number"
            min={0}
            max={WORLD_LEVEL_MAX_NUM}
            data-testid="admin-world-level-startAfterYears"
            value={cfg.startAfterYears}
            onChange={(e) =>
              patchCfg({
                startAfterYears:
                  e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.startAfterYearsEx', {
              start: cfg.startAfterYears,
              currYear: view.yearsPast,
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.timeBase')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.timeBase')} />
          <input
            type="number"
            min={0}
            max={WORLD_LEVEL_MAX_NUM}
            step="any"
            data-testid="admin-world-level-timeBase"
            value={cfg.timeBase}
            onChange={(e) =>
              patchCfg({
                timeBase: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.timeFormulaEx', {
              year: sampleYear,
              base: fmtNum(cfg.timeBase),
              perYear: fmtNum(cfg.perYear),
              delta: sampleDeltaYears,
              total: fmtNum(sampleTimePart),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.perYear')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.perYear')} />
          <input
            type="number"
            min={0}
            max={WORLD_LEVEL_MAX_NUM}
            step="any"
            data-testid="admin-world-level-perYear"
            value={cfg.perYear}
            onChange={(e) =>
              patchCfg({
                perYear: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.timeFormulaEx', {
              year: sampleYear,
              base: fmtNum(cfg.timeBase),
              perYear: fmtNum(cfg.perYear),
              delta: sampleDeltaYears,
              total: fmtNum(sampleTimePart),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.gearTopN')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.gearTopN')} />
          <input
            type="number"
            min={1}
            max={WORLD_LEVEL_MAX_NUM}
            data-testid="admin-world-level-gearTopN"
            value={cfg.gearTopN}
            onChange={(e) =>
              patchCfg({
                gearTopN: e.target.value === '' ? 1 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.gearFormulaEx', {
              gears: gearListText,
              avg: fmtNum(effGearAvg),
              plus: fmtSigned(cfg.plusGear),
              total: fmtNum(samplePlayerPart),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.plusGear')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.plusGear')} />
          <input
            type="number"
            min={WORLD_LEVEL_MIN_SIGNED}
            max={WORLD_LEVEL_MAX_NUM}
            step="any"
            data-testid="admin-world-level-plusGear"
            value={cfg.plusGear}
            onChange={(e) =>
              patchCfg({
                plusGear: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.gearFormulaEx', {
              gears: gearListText,
              avg: fmtNum(effGearAvg),
              plus: fmtSigned(cfg.plusGear),
              total: fmtNum(samplePlayerPart),
            })}
          </div>
        </label>
      </div>

      {/* Territory block */}
      <div className="space-y-2.5 p-2.5 rounded border border-slate-800 bg-slate-950/50 min-w-0">
        <div className="space-y-0.5">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.territory.enabled}
              data-testid="admin-world-level-territory-enabled"
              checked={cfg.territory.enabled}
              onChange={(e) => patchTerritory({ enabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.worldLevel.territory.enabled')}
            </span>
          </label>
          <AdminFieldHint
            text={t('admin.hint.worldLevel.territory.enabled')}
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.territory.enabledEx', {
              ally: fmtNum(sampleAllyTerritory),
              enemy: fmtNum(sampleEnemyTerritory),
            })}
          </div>
        </div>

        {/* Mode radio */}
        <div className="space-y-1">
          <div className="text-[11px] text-slate-300 font-medium">
            {t('admin.worldLevel.territory.mode')}
          </div>
          <AdminFieldHint text={t('admin.hint.worldLevel.territory.mode')} />
          <div className="flex flex-wrap gap-3 pt-0.5">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="radio"
                name="admin-world-level-territory-mode"
                data-testid="admin-world-level-mode-perBase"
                checked={cfg.territory.mode === 'perBase'}
                onChange={() => patchTerritory({ mode: 'perBase' })}
                className="accent-cyan-500 cursor-pointer"
              />
              <span>{t('admin.worldLevel.territory.modePerBase')}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="radio"
                name="admin-world-level-territory-mode"
                data-testid="admin-world-level-mode-perTenPct"
                checked={cfg.territory.mode === 'perTenPct'}
                onChange={() => patchTerritory({ mode: 'perTenPct' })}
                className="accent-cyan-500 cursor-pointer"
              />
              <span>{t('admin.worldLevel.territory.modePerTenPct')}</span>
            </label>
          </div>
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {cfg.territory.mode === 'perTenPct'
              ? t('admin.worldLevel.territory.perTenPctEx', {
                  pct: fmtNum(effAllyHeldPct),
                  buckets: perTenAllyBuckets,
                  perTen: fmtNum(cfg.territory.perTenPctLevels),
                  plus: fmtSigned(cfg.territory.plusFinal),
                  total: fmtNum(perTenAllyVal),
                })
              : t('admin.worldLevel.territory.perBaseEx', {
                  captured: effAllyCaptured,
                  perBase: fmtNum(cfg.territory.perBaseLevels),
                  plus: fmtSigned(cfg.territory.plusFinal),
                  total: fmtNum(perBaseAllyVal),
                })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.worldLevel.territory.perBaseLevels')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.worldLevel.territory.perBaseLevels')}
            />
            <input
              type="number"
              min={0}
              max={WORLD_LEVEL_MAX_NUM}
              step="any"
              data-testid="admin-world-level-perBaseLevels"
              value={cfg.territory.perBaseLevels}
              onChange={(e) =>
                patchTerritory({
                  perBaseLevels:
                    e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.worldLevel.territory.perBaseEx', {
                captured: effAllyCaptured,
                perBase: fmtNum(cfg.territory.perBaseLevels),
                plus: fmtSigned(cfg.territory.plusFinal),
                total: fmtNum(perBaseAllyVal),
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.worldLevel.territory.perTenPctLevels')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.worldLevel.territory.perTenPctLevels')}
            />
            <input
              type="number"
              min={0}
              max={WORLD_LEVEL_MAX_NUM}
              step="any"
              data-testid="admin-world-level-perTenPctLevels"
              value={cfg.territory.perTenPctLevels}
              onChange={(e) =>
                patchTerritory({
                  perTenPctLevels:
                    e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.worldLevel.territory.perTenPctEx', {
                pct: fmtNum(effAllyHeldPct),
                buckets: perTenAllyBuckets,
                perTen: fmtNum(cfg.territory.perTenPctLevels),
                plus: fmtSigned(cfg.territory.plusFinal),
                total: fmtNum(perTenAllyVal),
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.worldLevel.territory.plusFinal')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.worldLevel.territory.plusFinal')}
            />
            <input
              type="number"
              min={WORLD_LEVEL_MIN_SIGNED}
              max={WORLD_LEVEL_MAX_NUM}
              step="any"
              data-testid="admin-world-level-plusFinal"
              value={cfg.territory.plusFinal}
              onChange={(e) =>
                patchTerritory({
                  plusFinal: e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.worldLevel.territory.plusFinalEx', {
                ally: fmtNum(sampleAllyTerritory),
                enemy: fmtNum(sampleEnemyTerritory),
              })}
            </div>
          </label>
        </div>
      </div>

      {/* 3 weights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.weights.timePct')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.weights.timePct')} />
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            data-testid="admin-world-level-timePct"
            value={cfg.weights.timePct}
            onChange={(e) =>
              patchWeights({
                timePct: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.weights.partEx', {
              base: fmtNum(sampleTimePart),
              pct: fmtNum(cfg.weights.timePct),
              contrib: fmtNum((sampleTimePart * cfg.weights.timePct) / 100),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.weights.playerPct')}
          </span>
          <AdminFieldHint text={t('admin.hint.worldLevel.weights.playerPct')} />
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            data-testid="admin-world-level-playerPct"
            value={cfg.weights.playerPct}
            onChange={(e) =>
              patchWeights({
                playerPct: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.weights.partEx', {
              base: fmtNum(samplePlayerPart),
              pct: fmtNum(cfg.weights.playerPct),
              contrib: fmtNum((samplePlayerPart * cfg.weights.playerPct) / 100),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.worldLevel.weights.territoryPct')}
          </span>
          <AdminFieldHint
            text={t('admin.hint.worldLevel.weights.territoryPct')}
          />
          <input
            type="number"
            min={0}
            max={WORLD_LEVEL_MAX_NUM}
            step="any"
            data-testid="admin-world-level-territoryPct"
            value={cfg.weights.territoryPct}
            onChange={(e) =>
              patchWeights({
                territoryPct:
                  e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.weights.partEx', {
              base: fmtNum(sampleAllyTerritory),
              pct: fmtNum(cfg.weights.territoryPct),
              contrib: fmtNum(
                (sampleAllyTerritory * cfg.weights.territoryPct) / 100
              ),
            })}
          </div>
        </label>
      </div>

      {/* neverDecrease & useForStarterSupport */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-0.5 min-w-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.neverDecrease}
              data-testid="admin-world-level-neverDecrease"
              checked={cfg.neverDecrease}
              onChange={(e) => patchCfg({ neverDecrease: e.target.checked })}
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.worldLevel.neverDecrease')}
            </span>
          </label>
          <AdminFieldHint text={t('admin.hint.worldLevel.neverDecrease')} />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.neverDecreaseEx', {
              peakGear: fmtNum(pilot.worldLevelState?.peakGearAvg ?? 0),
              peakAlly: pilot.worldLevelState?.peakAllyCaptured ?? 0,
              peakEnemy: pilot.worldLevelState?.peakEnemyCaptured ?? 0,
            })}
          </div>
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-0.5 min-w-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.useForStarterSupport}
              data-testid="admin-world-level-useForStarterSupport"
              checked={cfg.useForStarterSupport}
              onChange={(e) =>
                patchCfg({ useForStarterSupport: e.target.checked })
              }
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.worldLevel.useForStarterSupport')}
            </span>
          </label>
          <AdminFieldHint
            text={t('admin.hint.worldLevel.useForStarterSupport')}
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.useForStarterSupportEx', {
              cap: supportCap,
              source:
                effectiveSupportWorld !== undefined
                  ? t('admin.worldLevel.sourceAuto', {
                      world: effectiveSupportWorld,
                    })
                  : t('admin.worldLevel.sourceManual', {
                      world: fmtNum(starterSupportCfg.worldLevel),
                    }),
            })}
          </div>
        </div>
      </div>

      {/* enemyFloor block */}
      <div className="space-y-2.5 p-2.5 rounded border border-slate-800 bg-slate-950/50 min-w-0">
        <div className="space-y-0.5">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.enemyFloor.enabled}
              data-testid="admin-world-level-enemyFloor-enabled"
              checked={cfg.enemyFloor.enabled}
              onChange={(e) => patchEnemyFloor({ enabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.worldLevel.enemyFloor.enabled')}
            </span>
          </label>
          <AdminFieldHint
            text={t('admin.hint.worldLevel.enemyFloor.enabled')}
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.enemyFloor.enabledEx', {
              world: previewWorld,
              floor: previewFloor,
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.worldLevel.enemyFloor.pct')}
            </span>
            <AdminFieldHint text={t('admin.hint.worldLevel.enemyFloor.pct')} />
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              data-testid="admin-world-level-enemyFloor-pct"
              value={cfg.enemyFloor.pct}
              onChange={(e) =>
                patchEnemyFloor({
                  pct: e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.worldLevel.enemyFloor.pctEx', {
                world: previewWorld,
                pct: fmtNum(cfg.enemyFloor.pct),
                floor: previewFloor,
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.worldLevel.enemyFloor.gapMax')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.worldLevel.enemyFloor.gapMax')}
            />
            <input
              type="number"
              min={0}
              max={WORLD_LEVEL_MAX_NUM}
              step="any"
              data-testid="admin-world-level-enemyFloor-gapMax"
              value={cfg.enemyFloor.gapMax}
              onChange={(e) =>
                patchEnemyFloor({
                  gapMax: e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.worldLevel.enemyFloor.gapMaxEx', {
                floor: previewFloor,
                gapMax: fmtNum(cfg.enemyFloor.gapMax),
                anchor: anchorSample,
                capped: cappedSample,
              })}
            </div>
          </label>
        </div>

        {/* Battle kinds checkboxes */}
        <div className="space-y-1">
          <div className="text-[11px] text-slate-300 font-medium">
            {t('admin.worldLevel.enemyFloor.kinds')}
          </div>
          <AdminFieldHint text={t('admin.hint.worldLevel.enemyFloor.kinds')} />
          <div className="flex flex-wrap gap-2.5 pt-0.5">
            {WORLD_LEVEL_ENEMY_FLOOR_KINDS.map((kind) => {
              const checked = cfg.enemyFloor.kinds.includes(kind);
              return (
                <label
                  key={kind}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    data-testid={`admin-world-level-kind-${kind}`}
                    checked={checked}
                    onChange={() => toggleKind(kind)}
                    className="w-3.5 h-3.5 accent-cyan-500 cursor-pointer"
                  />
                  <span>{kindLabel(kind)}</span>
                </label>
              );
            })}
          </div>
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.worldLevel.enemyFloor.kindsEx', {
              kinds: activeKindsText,
              lang,
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
