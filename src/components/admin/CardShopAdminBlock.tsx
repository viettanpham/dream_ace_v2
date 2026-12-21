import { Gift, RefreshCw, RotateCcw } from 'lucide-react';
import {
  cloneCardShopConfig,
  DEFAULT_CARD_SHOP_CHESTS_CONFIG,
  DEFAULT_CARD_SHOP_CONFIG,
  getCardAppearRate,
  getExpectedCardShopStats,
  getSkillCardChestChancePct,
  getSkillCardChestPriceStats,
  getSkillChestConsumableKind,
  resolveCardShopConfig,
  sanitizeCardShopConfig,
} from '../../engine/cardShop';
import { getSupplyStackCap } from '../../engine/supplies';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  CardShopChestKind,
  CardShopChestsConfig,
  CardShopKindConfig,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

interface CardShopAdminBlockProps {
  onFlash?: (msg: string) => void;
}

const KINDS: readonly ('active' | 'passive')[] = ['active', 'passive'];

export function CardShopAdminBlock({ onFlash }: CardShopAdminBlockProps) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const cardShopStockWp = useGameStore((s) => s.cardShopStockWp);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const adminRerollCardShopNow = useGameStore((s) => s.adminRerollCardShopNow);
  const adminGiveSkillChest = useGameStore((s) => s.adminGiveSkillChest);

  const cfg = resolveCardShopConfig(adminConfig);
  const chestsCfg = cfg.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG;
  const stats = getExpectedCardShopStats(adminConfig, pilot.ownedOpeningCards);
  const currentInStockCount = cfg.enabled
    ? (cardShopStockWp ?? []).filter(
        (id) => !pilot.ownedOpeningCards.includes(id)
      ).length
    : stats.eligibleCards;

  const activeChestChance = getSkillCardChestChancePct('active', cfg);
  const passiveChestChance = getSkillCardChestChancePct('passive', cfg);
  const activeChestPrice = getSkillCardChestPriceStats('active', adminConfig);
  const passiveChestPrice = getSkillCardChestPriceStats('passive', adminConfig);

  const updateKindField = (
    kind: 'active' | 'passive',
    field: keyof CardShopKindConfig,
    rawVal: string
  ) => {
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return;
    const next = cloneCardShopConfig(cfg);
    next[kind][field] = parsed;
    adminUpdateConfig({
      cardShop: sanitizeCardShopConfig(next),
    });
  };

  const updateChestsField = (
    field: keyof Omit<CardShopChestsConfig, 'enabled'>,
    rawVal: string
  ) => {
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return;
    const next = cloneCardShopConfig(cfg);
    next.chests = {
      ...(next.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG),
      [field]: parsed,
    };
    adminUpdateConfig({
      cardShop: sanitizeCardShopConfig(next),
    });
  };

  const handleGiveChest = (kind: CardShopChestKind) => {
    const res = adminGiveSkillChest(kind, 1);
    const consumableName = t(
      `consumable.${getSkillChestConsumableKind(kind)}.name`
    );
    if (res.added > 0) {
      onFlash?.(t('admin.cardShop.giveChestDone', { name: consumableName }));
    } else {
      onFlash?.(
        t('admin.cardShop.giveChestFull', {
          name: consumableName,
          cap: getSupplyStackCap(adminConfig),
        })
      );
    }
  };

  const handleRerollNow = () => {
    const next = adminRerollCardShopNow();
    onFlash?.(t('admin.cardShop.rerollDone', { count: next.length }));
  };

  const handleReset = () => {
    adminUpdateConfig({
      cardShop: cloneCardShopConfig(DEFAULT_CARD_SHOP_CONFIG),
    });
    onFlash?.(t('admin.cardShop.resetDone'));
  };

  return (
    <div
      data-testid="admin-card-shop-block"
      className="space-y-3 text-xs text-slate-200"
    >
      <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080C14]/80 px-3 py-2 cursor-pointer">
        <input
          type="checkbox"
          data-testid="admin-card-shop-enabled"
          checked={cfg.enabled}
          onChange={(e) =>
            adminUpdateConfig({
              cardShop: sanitizeCardShopConfig({
                ...cfg,
                enabled: e.target.checked,
              }),
            })
          }
          className="rounded border-slate-700 bg-slate-900 accent-purple-500"
        />
        <span className="font-semibold text-slate-100">
          {t('admin.cardShop.enabled')}
        </span>
      </label>
      <AdminFieldHint
        testId="admin-hint-card-shop-enabled"
        text={t('admin.hint.card-shop.enabled')}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {KINDS.map((kind) => {
          const kindCfg = cfg[kind];
          const baseRate = getCardAppearRate({ unlockLevel: 1 }, kindCfg);
          const lv30Steps = Math.floor(30 / kindCfg.stepLevels);
          const lv30Rate = getCardAppearRate({ unlockLevel: 30 }, kindCfg);
          const twoStepLv = kindCfg.stepLevels * 2;
          const twoStepRate = getCardAppearRate(
            { unlockLevel: twoStepLv },
            kindCfg
          );
          const lv100Rate = getCardAppearRate({ unlockLevel: 100 }, kindCfg);

          return (
            <div
              key={kind}
              data-testid={`admin-card-shop-kind-${kind}`}
              className="rounded-lg border border-slate-800 bg-[#080C14]/80 p-3 space-y-2.5"
            >
              <div className="text-xs font-bold text-purple-300">
                {kind === 'active'
                  ? t('admin.cardShop.activeTitle')
                  : t('admin.cardShop.passiveTitle')}
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  {t('admin.cardShop.baseRatePct')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  data-testid={`admin-card-shop-${kind}-baseRatePct`}
                  value={kindCfg.baseRatePct}
                  onChange={(e) =>
                    updateKindField(kind, 'baseRatePct', e.target.value)
                  }
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <p
                  data-testid={`admin-card-shop-${kind}-ex-base`}
                  className="text-[11px] font-mono-nums text-emerald-300"
                >
                  {t('admin.cardShop.exBase', { rate: baseRate })}
                </p>
                <AdminFieldHint
                  testId={`admin-hint-card-shop-${kind}-baseRatePct`}
                  text={t('admin.hint.card-shop.baseRatePct')}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  {t('admin.cardShop.stepPct')}
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  data-testid={`admin-card-shop-${kind}-stepPct`}
                  value={kindCfg.stepPct}
                  onChange={(e) =>
                    updateKindField(kind, 'stepPct', e.target.value)
                  }
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <p
                  data-testid={`admin-card-shop-${kind}-ex-step`}
                  className="text-[11px] font-mono-nums text-emerald-300"
                >
                  {t('admin.cardShop.exStep', {
                    base: kindCfg.baseRatePct,
                    step: kindCfg.stepPct,
                    steps: lv30Steps,
                    rate: lv30Rate,
                  })}
                </p>
                <AdminFieldHint
                  testId={`admin-hint-card-shop-${kind}-stepPct`}
                  text={t('admin.hint.card-shop.stepPct')}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  {t('admin.cardShop.stepLevels')}
                </span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  data-testid={`admin-card-shop-${kind}-stepLevels`}
                  value={kindCfg.stepLevels}
                  onChange={(e) =>
                    updateKindField(kind, 'stepLevels', e.target.value)
                  }
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <p
                  data-testid={`admin-card-shop-${kind}-ex-stepLevels`}
                  className="text-[11px] font-mono-nums text-emerald-300"
                >
                  {t('admin.cardShop.exStepLevels', {
                    lv: twoStepLv,
                    rate: twoStepRate,
                  })}
                </p>
                <AdminFieldHint
                  testId={`admin-hint-card-shop-${kind}-stepLevels`}
                  text={t('admin.hint.card-shop.stepLevels')}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  {t('admin.cardShop.minRatePct')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={kindCfg.baseRatePct}
                  step={0.5}
                  data-testid={`admin-card-shop-${kind}-minRatePct`}
                  value={kindCfg.minRatePct}
                  onChange={(e) =>
                    updateKindField(kind, 'minRatePct', e.target.value)
                  }
                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                />
                <p
                  data-testid={`admin-card-shop-${kind}-ex-min`}
                  className="text-[11px] font-mono-nums text-emerald-300"
                >
                  {t('admin.cardShop.exMin', {
                    rate: lv100Rate,
                    min: kindCfg.minRatePct,
                  })}
                </p>
                <AdminFieldHint
                  testId={`admin-hint-card-shop-${kind}-minRatePct`}
                  text={t('admin.hint.card-shop.minRatePct')}
                />
              </label>
            </div>
          );
        })}
      </div>

      {/* Sub-group: Skill Card Chests */}
      <div
        data-testid="admin-card-shop-chests-group"
        className="rounded-lg border border-slate-800 bg-[#080C14]/80 p-3 space-y-2.5"
      >
        <div className="text-xs font-bold text-amber-300">
          {t('admin.cardShop.chestsTitle')}
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            data-testid="admin-card-shop-chests-enabled"
            checked={chestsCfg.enabled}
            onChange={(e) => {
              const next = cloneCardShopConfig(cfg);
              next.chests = {
                ...(next.chests ?? DEFAULT_CARD_SHOP_CHESTS_CONFIG),
                enabled: e.target.checked,
              };
              adminUpdateConfig({
                cardShop: sanitizeCardShopConfig(next),
              });
            }}
            className="rounded border-slate-700 bg-slate-900 accent-amber-500"
          />
          <span className="font-semibold text-slate-100">
            {t('admin.cardShop.chestsEnabled')}
          </span>
        </label>
        <AdminFieldHint
          testId="admin-hint-card-shop-chestsEnabled"
          text={t('admin.hint.card-shop.chestsEnabled')}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300 block">
              {t('admin.cardShop.chestFactorLabel')}
            </span>
            <input
              type="number"
              min={0}
              step={0.1}
              data-testid="admin-card-shop-chests-factor"
              value={chestsCfg.factor}
              onChange={(e) => updateChestsField('factor', e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="space-y-0.5 text-[11px] font-mono-nums text-emerald-300">
              <p data-testid="admin-card-shop-chests-ex-chance-active">
                {t('admin.cardShop.exChestChance', {
                  kindLabel: t('admin.cardShop.activeTitle'),
                  base: cfg.active.baseRatePct,
                  factor: chestsCfg.factor,
                  chance: activeChestChance,
                })}
              </p>
              <p data-testid="admin-card-shop-chests-ex-chance-passive">
                {t('admin.cardShop.exChestChance', {
                  kindLabel: t('admin.cardShop.passiveTitle'),
                  base: cfg.passive.baseRatePct,
                  factor: chestsCfg.factor,
                  chance: passiveChestChance,
                })}
              </p>
            </div>
            <AdminFieldHint
              testId="admin-hint-card-shop-chestFactor"
              text={t('admin.hint.card-shop.chestFactor')}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300 block">
              {t('admin.cardShop.chestPriceMultLabel')}
            </span>
            <input
              type="number"
              min={0}
              step={0.1}
              data-testid="admin-card-shop-chests-priceMult"
              value={chestsCfg.priceMult}
              onChange={(e) => updateChestsField('priceMult', e.target.value)}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="space-y-0.5 text-[11px] font-mono-nums text-emerald-300">
              <p data-testid="admin-card-shop-chests-ex-price-active">
                {t('admin.cardShop.exChestPrice', {
                  kindShort: t('inv.consumableSkillChestKindActive'),
                  price: activeChestPrice.priceWp,
                  count: activeChestPrice.count,
                  priceMult: chestsCfg.priceMult,
                })}
              </p>
              <p data-testid="admin-card-shop-chests-ex-price-passive">
                {t('admin.cardShop.exChestPrice', {
                  kindShort: t('inv.consumableSkillChestKindPassive'),
                  price: passiveChestPrice.priceWp,
                  count: passiveChestPrice.count,
                  priceMult: chestsCfg.priceMult,
                })}
              </p>
            </div>
            <AdminFieldHint
              testId="admin-hint-card-shop-chestPriceMult"
              text={t('admin.hint.card-shop.chestPriceMult')}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="admin-card-shop-give-active-chest"
            onClick={() => handleGiveChest('active')}
            className="h-8 px-3 rounded border border-orange-500/60 bg-orange-600/20 hover:bg-orange-600/35 text-orange-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>{t('admin.cardShop.giveActiveChestBtn')}</span>
          </button>
          <button
            type="button"
            data-testid="admin-card-shop-give-passive-chest"
            onClick={() => handleGiveChest('passive')}
            className="h-8 px-3 rounded border border-cyan-500/60 bg-cyan-600/20 hover:bg-cyan-600/35 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>{t('admin.cardShop.givePassiveChestBtn')}</span>
          </button>
        </div>
      </div>

      <div
        data-testid="admin-card-shop-expected"
        className="rounded border border-slate-800 bg-[#080C14]/70 px-2.5 py-1.5 text-[11px] font-mono-nums text-sky-300"
      >
        {t('admin.cardShop.expectedSummary', {
          expected: stats.expectedCards,
          current: currentInStockCount,
        })}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          data-testid="admin-card-shop-reroll"
          onClick={handleRerollNow}
          className="h-8 px-3 rounded border border-purple-500/60 bg-purple-600/20 hover:bg-purple-600/35 text-purple-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('admin.cardShop.rerollBtn')}</span>
        </button>
        <button
          type="button"
          data-testid="admin-card-shop-reset"
          onClick={handleReset}
          className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('admin.cardShop.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}
