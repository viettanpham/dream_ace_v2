import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import {
  cloneGearMarketConfig,
  computeComboEscortCost,
  computeEscortRentRaw,
  computeVssEscortCost,
  computeVssEscortRatio,
  DEFAULT_GEAR_MARKET_CONFIG,
  GEAR_MARKET_MAX_NUMBER,
  sanitizeGearMarketConfig,
} from '../../engine/gearMarket';
import type { GearEscortComboConfig, GearMarketConfig } from '../../types/game';

function formatNum(val: number, lang: 'vi' | 'en', maxDecimals = 0): string {
  const safe = Number.isFinite(val) ? val : 0;
  return safe.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    maximumFractionDigits: maxDecimals,
  });
}

interface GearMarketAdminBlockProps {
  onFlash?: (msg: string) => void;
}

interface NumInputProps {
  testId: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}

function AdminNumField({
  testId,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: NumInputProps) {
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  const shown = focused ? draft : String(value);

  const commitText = (raw: string) => {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(
        min,
        Math.min(max, step >= 1 ? Math.round(parsed) : parsed)
      );
      onCommit(clamped);
      setDraft(String(clamped));
    } else {
      setDraft(String(value));
    }
  };

  return (
    <input
      type="number"
      data-testid={testId}
      min={min}
      max={max}
      step={step}
      value={shown}
      onFocus={() => {
        setDraft(String(value));
        setFocused(true);
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = Number(e.target.value);
        if (e.target.value !== '' && Number.isFinite(parsed)) {
          const clamped = Math.max(
            min,
            Math.min(max, step >= 1 ? Math.round(parsed) : parsed)
          );
          onCommit(clamped);
        }
      }}
      onBlur={() => {
        setFocused(false);
        commitText(draft);
      }}
      className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
    />
  );
}

export function GearMarketAdminBlock({ onFlash }: GearMarketAdminBlockProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg = sanitizeGearMarketConfig(adminConfig.gearMarket);

  const commit = (next: GearMarketConfig, flashMsg?: string) => {
    adminUpdateConfig({ gearMarket: sanitizeGearMarketConfig(next) });
    if (flashMsg && onFlash) onFlash(flashMsg);
  };

  const updateCombo = (idx: number, patch: Partial<GearEscortComboConfig>) => {
    const nextCombos = cfg.combos.map((c, i) =>
      i === idx ? { ...c, ...patch } : c
    );
    commit({ ...cfg, combos: nextCombos });
  };

  // Live example calculations
  const exCapNormal = cfg.warehouseBaseCap + cfg.warehouseCapPerLevel * 4;
  const exCapX2 = exCapNormal * 2;
  const exCapCapital = exCapNormal * 100;
  const exUnitBase = Math.round((10000 * cfg.baseMarkupPct) / 100);
  const exAutoPrice = Math.round(
    (exUnitBase * (cfg.maxDemandMultPct + cfg.minDemandMultPct)) / 200
  );
  const exOverridePrice =
    cfg.manualPricePct > 0
      ? Math.round((10000 * cfg.manualPricePct) / 100)
      : exAutoPrice;
  const exEscort4 = computeEscortRentRaw(
    4,
    cfg.escortNormalBase,
    cfg.escortNormalPlusPct
  );
  const exVssRatio = computeVssEscortRatio(120 * 360, {
    ...adminConfig,
    gearMarket: cfg,
  });
  const exVss12 = computeVssEscortCost({
    n: 12,
    hopsToSeller: 3,
    ratio: exVssRatio,
    gearMarketCfg: cfg,
  });
  const exVat = Math.round((400000 * cfg.vatPct) / 100);

  return (
    <div data-testid="admin-gear-market-block" className="space-y-3 min-w-0">
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            data-testid="admin-gear-market-enabled"
            checked={cfg.enabled}
            onChange={(e) => commit({ ...cfg, enabled: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-teal-500 cursor-pointer"
          />
          <span className="min-w-0">
            <span className="text-xs font-semibold text-slate-100 block">
              {t('admin.gearMarket.enabled')}
            </span>
            <span className="text-[11px] text-slate-400 block">
              {t('admin.gearMarket.enabledDesc')}
            </span>
          </span>
        </label>
      </div>

      {/* Warehouse, pricing, escort, VSS, and ambush parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.warehouseBaseCap')}
          </span>
          <AdminNumField
            testId="admin-gear-market-warehouseBaseCap"
            value={cfg.warehouseBaseCap}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, warehouseBaseCap: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.warehouseCapEx', {
              normal: formatNum(exCapNormal, lang, 0),
              x2: formatNum(exCapX2, lang, 0),
              cap: formatNum(exCapCapital, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.warehouseCapPerLevel')}
          </span>
          <AdminNumField
            testId="admin-gear-market-warehouseCapPerLevel"
            value={cfg.warehouseCapPerLevel}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, warehouseCapPerLevel: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.warehousePerLevelEx', {
              perLv: formatNum(cfg.warehouseCapPerLevel, lang, 0),
              lv5: formatNum(exCapNormal, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.priceBasePct')}
          </span>
          <AdminNumField
            testId="admin-gear-market-baseMarkupPct"
            value={cfg.baseMarkupPct}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, baseMarkupPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.priceBaseEx', {
              val: formatNum(exUnitBase, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.adminPriceOverridePct')}
          </span>
          <div className="flex items-center gap-1.5">
            <AdminNumField
              testId="admin-gear-market-manualPricePct"
              value={cfg.manualPricePct}
              min={0}
              max={GEAR_MARKET_MAX_NUMBER}
              onCommit={(v) => commit({ ...cfg, manualPricePct: v })}
            />
            {cfg.manualPricePct > 0 && (
              <button
                type="button"
                data-testid="admin-gear-market-resetPriceOverride"
                onClick={() => commit({ ...cfg, manualPricePct: 0 })}
                className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 shrink-0"
              >
                {t('admin.gearMarket.autoLabel')}
              </button>
            )}
          </div>
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.adminPriceOverrideEx', {
              val: formatNum(exOverridePrice, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.demandMinPct')}
          </span>
          <AdminNumField
            testId="admin-gear-market-minDemandMultPct"
            value={cfg.minDemandMultPct}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, minDemandMultPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.demandRangeEx', {
              min: formatNum(cfg.minDemandMultPct, lang, 0),
              max: formatNum(cfg.maxDemandMultPct, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.demandMaxPct')}
          </span>
          <AdminNumField
            testId="admin-gear-market-maxDemandMultPct"
            value={cfg.maxDemandMultPct}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, maxDemandMultPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.demandSpanEx', {
              span: formatNum(
                Math.max(0, cfg.maxDemandMultPct - cfg.minDemandMultPct),
                lang,
                0
              ),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.vatPct')}
          </span>
          <AdminNumField
            testId="admin-gear-market-vatPct"
            value={cfg.vatPct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, vatPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.vatEx', {
              vat: formatNum(exVat, lang, 0),
              total: formatNum(400000 + exVat, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.localBoardMaxHops')}
          </span>
          <AdminNumField
            testId="admin-gear-market-boardVisibilityHopsNoHub"
            value={cfg.boardVisibilityHopsNoHub}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, boardVisibilityHopsNoHub: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.localBoardMaxHopsEx', {
              hops: formatNum(cfg.boardVisibilityHopsNoHub, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.normalEscortBaseCr')}
          </span>
          <AdminNumField
            testId="admin-gear-market-escortNormalBase"
            value={cfg.escortNormalBase}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, escortNormalBase: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.normalEscortEx', {
              val: formatNum(exEscort4, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.extraEscortCrPerGear')}
          </span>
          <AdminNumField
            testId="admin-gear-market-escortExtraCostPerGear"
            value={cfg.escortExtraCostPerGear}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, escortExtraCostPerGear: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.extraEscortEx', {
              val: formatNum(cfg.escortExtraCostPerGear * 4, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.vssEscortBaseCr')}
          </span>
          <AdminNumField
            testId="admin-gear-market-escortVssBase"
            value={cfg.escortVssBase}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, escortVssBase: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.vssEscortEx', {
              ratio: exVssRatio.toFixed(1),
              cost: formatNum(exVss12.finalCost, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.vssTravelCrPerGearPerHop')}
          </span>
          <AdminNumField
            testId="admin-gear-market-vssTravelPerGearHop"
            value={cfg.vssTravelPerGearHop}
            min={0}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, vssTravelPerGearHop: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.vssTravelEx', {
              travel: formatNum(exVss12.travelRaw, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.ambushLossCargoPct')}
          </span>
          <AdminNumField
            testId="admin-gear-market-ambushLossCargoPct"
            value={cfg.ambushLossCargoPct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, ambushLossCargoPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.ambushLossEx', {
              lost: formatNum(Math.ceil((20 * cfg.ambushLossCargoPct) / 100), lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.ambushMissionDays')}
          </span>
          <AdminNumField
            testId="admin-gear-market-ambushMissionDays"
            value={cfg.ambushMissionDays}
            min={1}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, ambushMissionDays: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.ambushMissionDaysEx', {
              days: formatNum(cfg.ambushMissionDays, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.gearMarket.daysPerHop')}
          </span>
          <AdminNumField
            testId="admin-gear-market-shipmentDaysPerHop"
            value={cfg.shipmentDaysPerHop}
            min={1}
            max={GEAR_MARKET_MAX_NUMBER}
            onCommit={(v) => commit({ ...cfg, shipmentDaysPerHop: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.gearMarket.daysPerHopEx', {
              days: formatNum(cfg.shipmentDaysPerHop * 3, lang, 0),
            })}
          </span>
        </label>
      </div>

      {/* Escort Combos list */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-[11px] font-semibold text-slate-200">
          {t('admin.gearMarket.combosTitle')}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {cfg.combos.map((combo, idx) => {
            const cost = computeComboEscortCost(combo, cfg);
            return (
              <div
                key={combo.id}
                data-testid={`admin-gear-market-combo-${combo.id}`}
                className="p-2 rounded border border-slate-800 bg-slate-900/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-100">
                  <span>{lang === 'en' ? combo.nameEn : combo.nameVi}</span>
                  <span className="font-mono-nums text-teal-300">
                    {formatNum(cost, lang, 0)} CR
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-0.5 block">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.gearMarket.comboGearCount')}
                    </span>
                    <AdminNumField
                      testId={`admin-gear-market-combo-gear-${combo.id}`}
                      value={combo.count}
                      min={1}
                      max={GEAR_MARKET_MAX_NUMBER}
                      onCommit={(v) => updateCombo(idx, { count: v })}
                    />
                  </label>
                  <label className="space-y-0.5 block">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.gearMarket.comboDiscountPct')}
                    </span>
                    <AdminNumField
                      testId={`admin-gear-market-combo-discount-${combo.id}`}
                      value={combo.discountPct}
                      min={0}
                      max={100}
                      onCommit={(v) => updateCombo(idx, { discountPct: v })}
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(combo.capitalOnly)}
                    onChange={(e) =>
                      updateCombo(idx, { capitalOnly: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-teal-500"
                  />
                  <span>{t('admin.gearMarket.comboCapitalOnly')}</span>
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-gear-market-reset"
          onClick={() =>
            commit(
              cloneGearMarketConfig(DEFAULT_GEAR_MARKET_CONFIG),
              t('admin.gearMarket.resetDone')
            )
          }
          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
        >
          {t('admin.gearMarket.resetBtn')}
        </button>
      </div>
    </div>
  );
}
