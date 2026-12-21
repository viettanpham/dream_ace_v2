import { RotateCcw } from 'lucide-react';
import {
  cloneSupplyBuffMultPct,
  cloneSupplyEconomyConfig,
  cloneSupplyStackConfig,
  DEFAULT_SUPPLY_BUFF_MULT_PCT,
  DEFAULT_SUPPLY_ECONOMY_CONFIG,
  DEFAULT_SUPPLY_LOADOUT_SLOTS,
  DEFAULT_SUPPLY_SCAN_COUNT,
  DEFAULT_SUPPLY_STACK_CONFIG,
  DEFAULT_SUPPLY_USES_PER_TURN,
  getEffectiveSupplyBattleLimit,
  MAX_SUPPLY_BUFF_MULT_PCT,
  MAX_SUPPLY_LIMIT_MULT,
  MAX_SUPPLY_LOADOUT_SLOTS,
  MAX_SUPPLY_MAX_USES_PER_BATTLE,
  MAX_SUPPLY_SCAN_COUNT,
  MAX_SUPPLY_SP_PRICE_MULT,
  MAX_SUPPLY_STACK_CAP,
  MAX_SUPPLY_USES_PER_TURN,
  MIN_SUPPLY_LIMIT_MULT,
  MIN_SUPPLY_LOADOUT_SLOTS,
  MIN_SUPPLY_MAX_USES_PER_BATTLE,
  MIN_SUPPLY_SCAN_COUNT,
  MIN_SUPPLY_SP_PRICE_MULT,
  MIN_SUPPLY_STACK_CAP,
  MIN_SUPPLY_USES_PER_TURN,
  sanitizeSupplyBuffMultPct,
  sanitizeSupplyEconomyConfig,
  sanitizeSupplyLimitMult,
  sanitizeSupplyLoadoutSlots,
  sanitizeSupplyScanCount,
  sanitizeSupplyStackConfig,
  sanitizeSupplyUsesPerTurn,
} from '../../engine/supplies';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BattleKind,
  SupplyBuffMultPctConfig,
  SupplyLimitMultConfig,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

const LIMIT_MULT_FIELDS = [
  {
    key: 'assaultAttacker',
    labelKey: 'admin.supplyLimitAssaultAttacker',
    kind: 'assault' as BattleKind,
    side: 'ally' as const,
    boss: false,
  },
  {
    key: 'assaultDefender',
    labelKey: 'admin.supplyLimitAssaultDefender',
    kind: 'assault' as BattleKind,
    side: 'enemy' as const,
    boss: false,
  },
  {
    key: 'defendDefender',
    labelKey: 'admin.supplyLimitDefendDefender',
    kind: 'defend' as BattleKind,
    side: 'ally' as const,
    boss: false,
  },
  {
    key: 'defendAttacker',
    labelKey: 'admin.supplyLimitDefendAttacker',
    kind: 'defend' as BattleKind,
    side: 'enemy' as const,
    boss: false,
  },
  {
    key: 'bossEscort',
    labelKey: 'admin.supplyLimitBossEscort',
    kind: 'boss' as BattleKind,
    side: 'enemy' as const,
    boss: true,
  },
  {
    key: 'bossPlayers',
    labelKey: 'admin.supplyLimitBossPlayers',
    kind: 'boss' as BattleKind,
    side: 'ally' as const,
    boss: true,
  },
] as const;

const BUFF_MULT_FIELDS = [
  { key: 'atk', labelKey: 'admin.supplyBuffMultAtk' },
  { key: 'def', labelKey: 'admin.supplyBuffMultDef' },
  { key: 'crit', labelKey: 'admin.supplyBuffMultCrit' },
] as const satisfies readonly { key: keyof SupplyBuffMultPctConfig; labelKey: string }[];

export function SupplyEconomyAdminBlock() {
  const { lang, t } = useI18n();
  const supplyEconomy = useGameStore((s) => s.adminConfig.supplyEconomy);
  const supplyStack = useGameStore((s) => s.adminConfig.supplyStack);
  const supplyLoadoutSlots = useGameStore((s) => s.adminConfig.supplyLoadoutSlots);
  const supplyUsesPerTurn = useGameStore((s) => s.adminConfig.supplyUsesPerTurn);
  const supplyBuffMultPct = useGameStore((s) => s.adminConfig.supplyBuffMultPct);
  const supplyScanCount = useGameStore((s) => s.adminConfig.supplyScanCount);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg = sanitizeSupplyEconomyConfig(supplyEconomy);
  const stackCfg = sanitizeSupplyStackConfig(supplyStack);
  const loadoutSlots = sanitizeSupplyLoadoutSlots(supplyLoadoutSlots);
  const usesPerTurn = sanitizeSupplyUsesPerTurn(supplyUsesPerTurn);
  const buffMult = sanitizeSupplyBuffMultPct(supplyBuffMultPct);
  const scanCount = sanitizeSupplyScanCount(supplyScanCount);
  const limitMult = sanitizeSupplyLimitMult(cfg.limitMult);

  const updateCfg = (patch: Partial<typeof cfg>) => {
    adminUpdateConfig({
      supplyEconomy: sanitizeSupplyEconomyConfig({
        ...cfg,
        ...patch,
      }),
    });
  };

  const updateLimitMult = (patch: Partial<SupplyLimitMultConfig>) => {
    updateCfg({
      limitMult: sanitizeSupplyLimitMult({
        ...limitMult,
        ...patch,
      }),
    });
  };

  const updateBuffMult = (patch: Partial<SupplyBuffMultPctConfig>) => {
    adminUpdateConfig({
      supplyBuffMultPct: sanitizeSupplyBuffMultPct({
        ...buffMult,
        ...patch,
      }),
    });
  };

  const atkResult = Number(((16 * buffMult.atk) / 100).toFixed(2));
  const defResult = Number(((16 * buffMult.def) / 100).toFixed(2));
  const critResult = Number(((8 * buffMult.crit) / 100).toFixed(2));

  return (
    <div
      data-testid="admin-supply-economy-section"
      className="p-3.5 rounded-lg border border-slate-800 bg-[#0D1422] space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-semibold text-emerald-300">
            {t('admin.supplyEconomyTitle')}
          </div>
          <div className="text-[11px] text-slate-400">
            {t('admin.supplyEconomyHint')}
          </div>
        </div>
        <button
          type="button"
          data-testid="admin-supply-economy-reset"
          onClick={() =>
            adminUpdateConfig({
              supplyEconomy: cloneSupplyEconomyConfig(
                DEFAULT_SUPPLY_ECONOMY_CONFIG
              ),
              supplyStack: cloneSupplyStackConfig(DEFAULT_SUPPLY_STACK_CONFIG),
              supplyLoadoutSlots: DEFAULT_SUPPLY_LOADOUT_SLOTS,
              supplyUsesPerTurn: DEFAULT_SUPPLY_USES_PER_TURN,
              supplyBuffMultPct: cloneSupplyBuffMultPct(
                DEFAULT_SUPPLY_BUFF_MULT_PCT
              ),
              supplyScanCount: DEFAULT_SUPPLY_SCAN_COUNT,
            })
          }
          className="h-8 px-2.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3 shrink-0" />
          <span>{t('admin.supplyLimitMultReset')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyLoadoutSlots')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-loadout-slots"
            min={MIN_SUPPLY_LOADOUT_SLOTS}
            max={MAX_SUPPLY_LOADOUT_SLOTS}
            step={1}
            value={loadoutSlots}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                adminUpdateConfig({
                  supplyLoadoutSlots: sanitizeSupplyLoadoutSlots(v),
                });
              }
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <span className="text-[10px] text-slate-500 block">
            {t('admin.supplyLoadoutSlotsDesc')}
          </span>
          <span
            data-testid="admin-supply-loadout-slots-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyLoadoutSlotsExample', { n: loadoutSlots })}
          </span>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyUsesPerTurn')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-uses-per-turn"
            min={MIN_SUPPLY_USES_PER_TURN}
            max={MAX_SUPPLY_USES_PER_TURN}
            step={1}
            value={usesPerTurn}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                adminUpdateConfig({
                  supplyUsesPerTurn: sanitizeSupplyUsesPerTurn(v),
                });
              }
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <span className="text-[10px] text-slate-500 block">
            {t('admin.supplyUsesPerTurnDesc')}
          </span>
          <span
            data-testid="admin-supply-uses-per-turn-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyUsesPerTurnExample', { n: usesPerTurn })}
          </span>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyEconomyMaxUses')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-max-uses"
            min={MIN_SUPPLY_MAX_USES_PER_BATTLE}
            max={MAX_SUPPLY_MAX_USES_PER_BATTLE}
            step={1}
            value={cfg.maxUsesPerBattle}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateCfg({ maxUsesPerBattle: v });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <AdminFieldHint
            testId="admin-hint-supply-economy-maxUses"
            text={t('admin.hint.supply-economy.maxUses')}
          />
          <span
            data-testid="admin-supply-max-uses-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyEconomy.maxUsesEx', { x: cfg.maxUsesPerBattle })}
          </span>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyEconomySpPriceMult')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-sp-price-mult"
            min={MIN_SUPPLY_SP_PRICE_MULT}
            max={MAX_SUPPLY_SP_PRICE_MULT}
            step={1}
            value={cfg.spPriceMult}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) updateCfg({ spPriceMult: v });
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <AdminFieldHint
            testId="admin-hint-supply-economy-spPriceMult"
            text={t('admin.hint.supply-economy.spPriceMult')}
          />
          <span
            data-testid="admin-supply-sp-price-mult-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyEconomy.spPriceMultEx', {
              price: 100 * cfg.spPriceMult,
            })}
          </span>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyScanCount')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-scan-count"
            min={MIN_SUPPLY_SCAN_COUNT}
            max={MAX_SUPPLY_SCAN_COUNT}
            step={1}
            value={scanCount}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                adminUpdateConfig({
                  supplyScanCount: sanitizeSupplyScanCount(v),
                });
              }
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <AdminFieldHint
            testId="admin-hint-supply-economy-scanCount"
            text={t('admin.hint.supply-economy.scanCount')}
          />
          <span
            data-testid="admin-supply-scan-count-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyEconomy.scanCountEx', { x: scanCount })}
          </span>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] text-slate-400 block">
            {t('admin.supplyStackCap')}
          </span>
          <input
            type="number"
            data-testid="admin-supply-stack-cap"
            min={MIN_SUPPLY_STACK_CAP}
            max={MAX_SUPPLY_STACK_CAP}
            step={1}
            value={stackCfg.cap}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                adminUpdateConfig({
                  supplyStack: sanitizeSupplyStackConfig({ cap: v }),
                });
              }
            }}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <span className="text-[10px] text-slate-500 block">
            {t('admin.supplyStackCapDesc')}
          </span>
          <span
            data-testid="admin-supply-stack-cap-example"
            className="text-[10px] text-emerald-300/90 font-mono-nums block"
          >
            {t('admin.supplyStackCapEx', {
              x: stackCfg.cap.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
            })}
          </span>
        </label>
      </div>

      <div className="pt-1 space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300">
          {t('admin.supplyBuffMultTitle')}
        </div>
        <AdminFieldHint
          testId="admin-hint-supply-economy-buffMult"
          text={t('admin.hint.supply-economy.buffMult')}
        />
        <div className="grid grid-cols-3 gap-2">
          {BUFF_MULT_FIELDS.map(({ key, labelKey }) => (
            <label key={key} className="space-y-1 block min-w-0">
              <span className="text-[11px] text-slate-400 block truncate">
                {t(labelKey)}
              </span>
              <input
                type="number"
                data-testid={`admin-supply-buff-mult-${key}`}
                min={0}
                max={MAX_SUPPLY_BUFF_MULT_PCT}
                step={10}
                value={buffMult[key]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateBuffMult({ [key]: v });
                }}
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
              />
            </label>
          ))}
        </div>
        <div
          data-testid="admin-supply-buff-mult-example"
          className="text-[10px] text-emerald-300/90 font-mono-nums"
        >
          {t('admin.supplyBuffMultExample', {
            atkMult: buffMult.atk,
            atkResult,
            defMult: buffMult.def,
            defResult,
            critMult: buffMult.crit,
            critResult,
          })}
        </div>
      </div>

      <div className="pt-1 space-y-2">
        <div className="text-[11px] font-semibold text-slate-300">
          {t('admin.supplyLimitMultTitle')}
        </div>
        <AdminFieldHint
          testId="admin-hint-supply-economy-limitMult"
          text={t('admin.hint.supply-economy.limitMult')}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {LIMIT_MULT_FIELDS.map(({ key, labelKey, kind, side, boss }) => {
            const total = getEffectiveSupplyBattleLimit(
              kind,
              { side, isBoss: false },
              boss ? [{ isBoss: true }] : null,
              cfg
            );
            return (
              <label key={key} className="space-y-1 block min-w-0">
                <span className="text-[11px] text-slate-400 block truncate">
                  {t(labelKey)}
                </span>
                <input
                  type="number"
                  data-testid={`admin-supply-limit-mult-${key}`}
                  min={MIN_SUPPLY_LIMIT_MULT}
                  max={MAX_SUPPLY_LIMIT_MULT}
                  step={1}
                  value={limitMult[key]}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) updateLimitMult({ [key]: v });
                  }}
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <span
                  data-testid={`admin-supply-limit-mult-${key}-example`}
                  className="text-[10px] text-emerald-300/90 font-mono-nums block"
                >
                  {t('admin.supplyEconomy.limitMultEx', {
                    base: cfg.maxUsesPerBattle,
                    mult: limitMult[key],
                    total,
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
