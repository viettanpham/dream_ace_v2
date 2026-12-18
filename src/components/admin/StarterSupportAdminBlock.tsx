import { RotateCcw } from 'lucide-react';
import {
  cloneStarterSupportConfig,
  computeStarterSupportExp,
  DEFAULT_STARTER_SUPPORT_CONFIG,
  getStarterSupportMaxLevel,
  sanitizeStarterSupportConfig,
} from '../../engine/starterSupport';
import { getEffectiveStarterSupportWorldLevel } from '../../engine/worldLevel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, StarterSupportConfig } from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface StarterSupportAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export function StarterSupportAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: StarterSupportAdminBlockProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const cfg = sanitizeStarterSupportConfig(adminConfig.starterSupport);
  const locale = lang === 'en' ? 'en-US' : 'vi-VN';
  const fmt = (n: number) => Math.round(n).toLocaleString(locale);
  const fmtNum = (n: number) => Number(n.toFixed(2));

  const patchCfg = (patch: Partial<StarterSupportConfig>) => {
    adminUpdateConfig({
      starterSupport: sanitizeStarterSupportConfig({
        ...cfg,
        ...patch,
      }),
    });
  };

  const effectiveWorldLevel = getEffectiveStarterSupportWorldLevel(
    pilot,
    adminConfig
  );
  const displayWorldLevel = effectiveWorldLevel ?? cfg.worldLevel;
  const maxLevel = getStarterSupportMaxLevel(cfg, effectiveWorldLevel);
  const worldContrib = Math.floor((displayWorldLevel * cfg.worldLevelPct) / 100);
  const winPct = Number((cfg.winExpRatio * 100).toFixed(2));
  const lossSample = computeStarterSupportExp(
    { hpLost: 400, won: false, retreated: false, winExp: 1260 },
    cfg
  );
  const winSample = computeStarterSupportExp(
    { hpLost: 0, won: true, retreated: false, winExp: 1260 },
    cfg
  );

  return (
    <div
      data-testid="admin-starter-support-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
          <input
            type="checkbox"
            role="switch"
            aria-checked={cfg.enabled}
            data-testid="admin-starter-support-enabled"
            checked={cfg.enabled}
            onChange={(e) => patchCfg({ enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-500 cursor-pointer"
          />
          <span className="font-semibold">
            {t('admin.starterSupport.enabled')}
          </span>
        </label>

        <button
          type="button"
          data-testid="admin-starter-support-reset"
          onClick={() => {
            adminUpdateConfig({
              starterSupport: cloneStarterSupportConfig(
                DEFAULT_STARTER_SUPPORT_CONFIG
              ),
            });
            onFlash?.(t('admin.starterSupport.resetDone'));
          }}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-slate-600/70 bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 text-xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('admin.starterSupport.resetBtn')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.starterSupport.lossHpRatio')}
          </span>
          <AdminFieldHint text={t('admin.hint.starterSupport.lossHpRatio')} />
          <input
            type="number"
            min={0}
            max={999_999_999}
            step="any"
            data-testid="admin-starter-support-loss-hp-ratio"
            value={cfg.lossHpRatio}
            onChange={(e) =>
              patchCfg({
                lossHpRatio: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.starterSupport.lossHpEx', {
              hp: fmt(400),
              exp: fmt(lossSample.lossPart),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.starterSupport.winExpPct')}
          </span>
          <AdminFieldHint text={t('admin.hint.starterSupport.winExpRatio')} />
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            data-testid="admin-starter-support-win-exp-pct"
            value={winPct}
            onChange={(e) => {
              const rawPct = e.target.value === '' ? 0 : Number(e.target.value);
              const clampedPct = Number.isFinite(rawPct)
                ? Math.max(0, Math.min(100, rawPct))
                : 0;
              patchCfg({ winExpRatio: clampedPct / 100 });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.starterSupport.winExpEx', {
              winExp: fmt(1260),
              exp: fmt(winSample.winPart),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.starterSupport.baseLevel')}
          </span>
          <AdminFieldHint text={t('admin.hint.starterSupport.baseLevel')} />
          <input
            type="number"
            min={0}
            max={999_999_999}
            data-testid="admin-starter-support-base-level"
            value={cfg.baseLevel}
            onChange={(e) =>
              patchCfg({
                baseLevel: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.starterSupport.baseLevelEx', {
              base: fmtNum(cfg.baseLevel),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.starterSupport.worldLevel')}
          </span>
          <AdminFieldHint text={t('admin.hint.starterSupport.worldLevel')} />
          <input
            type="number"
            min={0}
            max={999_999_999}
            data-testid="admin-starter-support-world-level"
            value={cfg.worldLevel}
            onChange={(e) =>
              patchCfg({
                worldLevel: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.starterSupport.worldLevelEx', {
              world: fmtNum(cfg.worldLevel),
              pct: fmtNum(cfg.worldLevelPct),
              bonus: fmtNum(worldContrib),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.starterSupport.worldLevelPct')}
          </span>
          <AdminFieldHint
            text={t('admin.hint.starterSupport.worldLevelPct')}
          />
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            data-testid="admin-starter-support-world-level-pct"
            value={cfg.worldLevelPct}
            onChange={(e) => {
              const raw = e.target.value === '' ? 0 : Number(e.target.value);
              const clamped = Number.isFinite(raw)
                ? Math.max(0, Math.min(100, raw))
                : 0;
              patchCfg({ worldLevelPct: clamped });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.starterSupport.worldLevelPctEx', {
              world: fmtNum(cfg.worldLevel),
              pct: fmtNum(cfg.worldLevelPct),
              bonus: fmtNum(worldContrib),
            })}
          </div>
        </label>

        <div className="flex flex-col justify-center space-y-1 min-w-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="admin-starter-support-include-retreat"
              checked={cfg.includeRetreat}
              onChange={(e) => patchCfg({ includeRetreat: e.target.checked })}
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
            <span>{t('admin.starterSupport.includeRetreat')}</span>
          </label>
          <AdminFieldHint
            text={t('admin.hint.starterSupport.includeRetreat')}
          />
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 space-y-1 text-xs">
        <div
          data-testid="admin-starter-support-live-cap"
          className="text-cyan-200 font-mono-nums leading-snug"
        >
          {t('admin.starterSupport.liveCapLine', {
            base: fmtNum(cfg.baseLevel),
            world: fmtNum(cfg.worldLevel),
            pct: fmtNum(cfg.worldLevelPct),
            maxLevel,
          })}
        </div>
        <div
          data-testid="admin-starter-support-live-exp"
          className="text-amber-300/90 font-mono-nums leading-snug"
        >
          {t('admin.starterSupport.liveExpLine', {
            hp: fmt(400),
            lossExp: fmt(lossSample.lossPart),
            winExp: fmt(1260),
            winBonus: fmt(winSample.winPart),
          })}
        </div>
      </div>
    </div>
  );
}
