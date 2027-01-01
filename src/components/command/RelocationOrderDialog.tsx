import { BtnIcon } from '../BtnIcon';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
  sanitizeBaseLifeRelocationConfig,
} from '../../engine/baseLifeConfig';
import {
  computeRelocationConsentPct,
  planRelocationRoute,
} from '../../engine/relocation';
import { getLoyaltyPct } from '../../engine/residentMood';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { safeGetSectorDisplayName } from './BaseLinkChip';

export interface RelocationOrderDialogProps {
  open: boolean;
  onClose: () => void;
  bases: readonly SectorDefinition[];
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  currentDay: number;
  onCreated?: (fromId: string, toId: string) => void;
}

export function RelocationOrderDialog({
  open,
  onClose,
  bases,
  pilot,
  adminConfig,
  currentDay,
  onCreated,
}: RelocationOrderDialogProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const createRelocationOrder = useGameStore((s) => s.createRelocationOrder);

  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );
  const relCfg = useMemo(
    () => sanitizeBaseLifeRelocationConfig(lifeCfg.relocation),
    [lifeCfg.relocation]
  );
  const moodCfg = useMemo(
    () => sanitizeBaseLifeMoodConfig(lifeCfg.mood),
    [lifeCfg.mood]
  );

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [fleets, setFleets] = useState(1);
  const [days, setDays] = useState(relCfg.days);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const defaultFrom = bases[0]?.id ?? '';
    const defaultTo = bases.find((b) => b.id !== defaultFrom)?.id ?? '';
    setFromId(defaultFrom);
    setToId(defaultTo);
    setFleets(1);
    setDays(relCfg.days);
    setErrorMsg(null);
  }, [open, bases, relCfg.days]);

  const routePlan = useMemo(() => {
    if (!open || !fromId || !toId || fromId === toId) return null;
    return planRelocationRoute(
      pilot,
      'allied',
      fromId,
      toId,
      currentDay,
      adminConfig,
      { nodes: bases }
    );
  }, [open, fromId, toId, pilot, currentDay, adminConfig, bases]);

  const consentPct = useMemo(() => {
    if (!fromId || !toId || fromId === toId) return null;
    const fromNode = bases.find((b) => b.id === fromId);
    const fromLife = pilot.baseStates?.[fromId]?.life;
    const toLife = pilot.baseStates?.[toId]?.life;
    if (!fromNode || !fromLife || !toLife) return null;
    const loyaltyFrom = getLoyaltyPct(fromLife, fromNode.baseType, lifeCfg, {
      baseTypesCfg: adminConfig?.baseTypes,
      baseTypeVariant: fromNode.baseTypeVariant,
    });
    const happinessTo =
      typeof toLife.happiness === 'number' && Number.isFinite(toLife.happiness)
        ? toLife.happiness
        : moodCfg.startHappiness;
    const hops = routePlan ? routePlan.hops : 1;
    return computeRelocationConsentPct(loyaltyFrom, happinessTo, hops, lifeCfg);
  }, [fromId, toId, bases, pilot.baseStates, lifeCfg, adminConfig?.baseTypes, moodCfg.startHappiness, routePlan]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const safeFleets = Math.max(1, Math.floor(Number.isFinite(fleets) ? fleets : 1));
    const safeDays = Math.max(1, Math.floor(Number.isFinite(days) ? days : relCfg.days));
    const res = createRelocationOrder(fromId, toId, safeFleets, safeDays);
    if (res.ok) {
      onCreated?.(fromId, toId);
      onClose();
      return;
    }
    if (lang === 'vi' && res.messageVi) {
      setErrorMsg(res.messageVi);
      return;
    }
    const key = `relocationDialog.error.${res.reason ?? 'invalid_bases'}` as TranslationKey;
    setErrorMsg(t(key));
  };

  return (
    <div
      data-testid="relocation-order-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={t('relocationDialog.title')}
      className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg border border-slate-700 bg-[#0D1320] p-4 space-y-3 min-w-0 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5 min-w-0">
          <h2 className="text-sm font-bold text-slate-100 truncate">
            {t('relocationDialog.title')}
          </h2>
          <button data-tone="quiet"
            type="button"
            data-testid="relocation-dialog-close"
            onClick={onClose}
            className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('relocationDialog.cancel')}</span>
          </button>
        </div>

        <div className="space-y-2.5 min-w-0">
          <label className="block space-y-1 text-xs text-slate-300">
            <span className="font-semibold">{t('relocationDialog.from')}</span>
            <select
              data-testid="relocation-from-select"
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100"
            >
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {safeGetSectorDisplayName(lang, b.id)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs text-slate-300">
            <span className="font-semibold">{t('relocationDialog.to')}</span>
            <select
              data-testid="relocation-to-select"
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100"
            >
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {safeGetSectorDisplayName(lang, b.id)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5 min-w-0">
            <label className="block space-y-1 text-xs text-slate-300 min-w-0">
              <span className="font-semibold">{t('relocationDialog.fleets')}</span>
              <input
                type="number"
                min={1}
                step={1}
                data-testid="relocation-fleets-input"
                value={fleets}
                onChange={(e) =>
                  setFleets(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono-nums text-sm text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-xs text-slate-300 min-w-0">
              <span className="font-semibold">{t('relocationDialog.days')}</span>
              <input
                type="number"
                min={1}
                step={1}
                data-testid="relocation-days-input"
                value={days}
                onChange={(e) =>
                  setDays(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                }
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono-nums text-sm text-slate-100"
              />
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#090E18] p-3 space-y-1 text-xs min-w-0">
          <p
            data-testid="relocation-consent-estimate"
            className="font-mono-nums font-semibold text-teal-200 break-words"
          >
            {consentPct !== null
              ? t('relocationDialog.consentEstimate', {
                  pct: Math.round(consentPct).toLocaleString(locale),
                })
              : '—'}
          </p>
          <p
            data-testid="relocation-route-preview"
            className="text-slate-300 break-words"
          >
            {routePlan
              ? routePlan.mode === 'relay' && routePlan.via
                ? t('relocationDialog.routeRelay', {
                    via: safeGetSectorDisplayName(lang, routePlan.via),
                    days: routePlan.totalDays.toLocaleString(locale),
                  })
                : t('relocationDialog.routeDirect', {
                    days: routePlan.totalDays.toLocaleString(locale),
                  })
              : t('relocationDialog.routeUnavailable')}
          </p>
        </div>

        {errorMsg && (
          <p
            data-testid="relocation-dialog-error"
            className="text-xs font-medium text-amber-300 break-words"
          >
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button data-tone="quiet"
            type="button"
            data-testid="relocation-dialog-cancel-btn"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('relocationDialog.cancel')}
          </button>
          <button data-tone="move"
            type="submit"
            data-testid="relocation-dialog-submit-btn"
            disabled={!fromId || !toId || fromId === toId}
            className="min-h-[44px] px-4 rounded-lg border border-teal-500/60 bg-teal-500/20 hover:bg-teal-500/30 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-100 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
          ><BtnIcon n="move" gap />
            {t('relocationDialog.submit')}
          </button>
        </div>
      </form>
    </div>
  );
}
