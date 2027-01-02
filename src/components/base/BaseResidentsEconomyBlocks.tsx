import { BtnIcon } from '../BtnIcon';
import { useState } from 'react';
import {
  getBaseCampCapacity,
  getCampDailyBudget,
  getCampFeedCost,
  getCampOccupancy,
  type SocialFundView,
} from '../../engine/refugeeCamp';
import {
  ALL_SOCIAL_CAMPAIGN_PURPOSES,
  getSocialCampaignView,
} from '../../engine/socialFundCampaign';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeConfig,
  BaseLifeState,
  RefugeePolicyValue,
  SocialFundCampaignPurpose,
} from '../../types/game';

const REFUGEE_POLICIES: readonly RefugeePolicyValue[] = [
  'nhan_dao',
  'can_bang',
  'dong_cua',
];

export function BaseRefugeeBlock({
  sectorId,
  life,
  maxPop,
  baseLifeCfg,
  socialView,
}: {
  sectorId: string;
  life: BaseLifeState;
  maxPop: number;
  baseLifeCfg: BaseLifeConfig;
  socialView: SocialFundView;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const setRefugeePolicy = useGameStore((s) => s.setRefugeePolicy);
  const setRefugeePolicyAuto = useGameStore((s) => s.setRefugeePolicyAuto);

  const refugeeMode = life.refugeePolicy?.mode ?? 'auto';
  const refugeeValue: RefugeePolicyValue = life.refugeePolicy?.value ?? 'can_bang';
  const campPop = Math.max(0, Math.floor(life.camp?.pop ?? 0));
  const campCap = getBaseCampCapacity(life, maxPop, baseLifeCfg);
  const campOcc = campPop > 0 ? getCampOccupancy(campPop, campCap) : null;
  const campFeed =
    campPop > 0
      ? getCampFeedCost(
          campPop,
          campCap,
          baseLifeCfg.camp,
          socialView.campSharePct,
          getCampDailyBudget(sectorId, life, baseLifeCfg)
        )
      : null;

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
        <label className="flex-1 min-w-0 flex flex-col gap-1">
          <span className="text-slate-300">
            {t('baseScreen.residents.refugee.policyLabel')}
          </span>
          <select
            data-testid="residents-refugee-select"
            value={refugeeValue}
            onChange={(e) =>
              setRefugeePolicy(sectorId, e.target.value as RefugeePolicyValue)
            }
            className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
          >
            {REFUGEE_POLICIES.map((p) => (
              <option key={p} value={p}>
                {t(`baseScreen.residents.refugee.policy.${p}` as TranslationKey)}
              </option>
            ))}
          </select>
        </label>
        <button data-tone="auto"
          type="button"
          data-testid="residents-refugee-auto-btn"
          disabled={refugeeMode === 'auto'}
          onClick={() => setRefugeePolicyAuto(sectorId)}
          className="min-h-[44px] px-3 sm:mt-5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        ><BtnIcon n="auto" gap />
          {t('baseScreen.residents.refugee.setAutoBtn')}
        </button>
      </div>
      <p className="text-slate-400">
        {t('baseScreen.residents.refugee.modeLine', {
          mode: t(
            refugeeMode === 'manual'
              ? 'baseScreen.residents.mode.manual'
              : 'baseScreen.residents.mode.auto'
          ),
        })}
      </p>
      <p
        data-testid="residents-refugee-meaning"
        className="text-slate-300 break-words"
      >
        {t(`baseScreen.residents.refugee.meaning.${refugeeValue}` as TranslationKey)}
      </p>
      {campPop > 0 && campOcc && campFeed && (
        <p
          data-testid="residents-refugee-camp-line"
          className="font-mono-nums text-amber-200 rounded border border-slate-800 bg-[#0C121D] px-2.5 py-2 break-words"
        >
          {t('baseScreen.residents.refugee.campLine', {
            pop: campPop.toLocaleString(locale),
            cap: campCap.toLocaleString(locale),
            occ: Math.round(campOcc.occupancyPct).toLocaleString(locale),
            daily: campFeed.dailyCost.toLocaleString(locale),
            social: campFeed.socialShare.toLocaleString(locale),
            base: campFeed.baseShare.toLocaleString(locale),
          })}
        </p>
      )}
    </div>
  );
}

export function BaseSocialFundBlock({
  sectorId,
  socialView,
  loyaltyPct,
  happiness,
}: {
  sectorId: string;
  socialView: SocialFundView;
  loyaltyPct?: number;
  happiness?: number;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const transferSocialToBaseFund = useGameStore((s) => s.transferSocialToBaseFund);
  const startSocialFundCampaign = useGameStore((s) => s.startSocialFundCampaign);
  const [transferAmount, setTransferAmount] = useState<string>('');
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [purpose, setPurpose] = useState<SocialFundCampaignPurpose>('quoc_phong');
  const [campaignFeedback, setCampaignFeedback] = useState<string | null>(null);

  const campaignView = getSocialCampaignView(
    pilot,
    sectorId,
    adminConfig.baseLife,
    {
      baseTypesCfg: adminConfig.baseTypes,
      worldTimeCfg: adminConfig.worldTime,
      loyaltyPct,
      happiness,
    }
  );
  const selectedEstimate = campaignView.estimates[purpose];
  const purposeLabel = (p: SocialFundCampaignPurpose) =>
    t(`baseScreen.residents.social.campaignPurpose.${p}` as TranslationKey);

  const handleStartCampaign = () => {
    const res = startSocialFundCampaign(sectorId, purpose);
    if (res.ok) {
      setPickerOpen(false);
      setCampaignFeedback(
        t('baseScreen.residents.social.campaignStarted', {
          purpose: purposeLabel(purpose),
        })
      );
    }
  };

  const handleTransferSocial = () => {
    const amt = Math.floor(Number(transferAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setTransferFeedback(t('baseScreen.residents.social.transferFail'));
      return;
    }
    const res = transferSocialToBaseFund(sectorId, amt);
    if (res.ok && res.moved > 0) {
      setTransferAmount('');
      setTransferFeedback(
        t('baseScreen.residents.social.transferOk', {
          amount: res.moved.toLocaleString(locale),
        })
      );
    } else {
      setTransferFeedback(t('baseScreen.residents.social.transferFail'));
    }
  };

  return (
    <div className="space-y-2.5 min-w-0">
      <p className="font-mono-nums break-words">
        {t('baseScreen.residents.social.balance', {
          balance: socialView.balance.toLocaleString(locale),
          inflow: socialView.estimatedTotalInflow.toLocaleString(locale),
        })}
      </p>
      <p
        data-testid="residents-social-pool-line"
        className="font-mono-nums text-slate-200 break-words"
      >
        {t('baseScreen.residents.social.poolLine', {
          remaining: socialView.remainingPool.toLocaleString(locale),
          yearly: socialView.yearlyPool.toLocaleString(locale),
        })}
      </p>
      <p className="font-mono-nums text-slate-300">
        {t('baseScreen.residents.social.share', {
          pct: Math.round(socialView.campSharePct).toLocaleString(locale),
        })}
      </p>

      {/* P2-12: Social fund campaign ("Kêu gọi ủng hộ") */}
      <div
        data-testid="residents-social-campaign"
        className="rounded border border-slate-800 bg-slate-900/50 p-2.5 space-y-2 min-w-0"
      >
        {campaignView.active && (
          <p
            data-testid="residents-social-campaign-running"
            className="text-xs font-medium text-teal-200 break-words"
          >
            {t('baseScreen.residents.social.campaignRunning', {
              purpose: purposeLabel(campaignView.active.purpose),
              days: campaignView.remainingDays.toLocaleString(locale),
            })}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button data-tone="buy"
            type="button"
            data-testid="residents-social-campaign-open-btn"
            disabled={!campaignView.canStart}
            onClick={() => {
              setPickerOpen((prev) => !prev);
              setCampaignFeedback(null);
            }}
            className="min-h-[44px] px-3 rounded border border-teal-500/60 bg-teal-500/15 hover:bg-teal-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-teal-100 cursor-pointer shrink-0"
          ><BtnIcon n="buy" gap />
            {t('baseScreen.residents.social.campaignBtn')}
          </button>
          {campaignView.disabledReason === 'cooldown' && (
            <span
              data-testid="residents-social-campaign-cooldown"
              className="text-xs text-slate-300 break-words"
            >
              {t('baseScreen.residents.social.campaignCooldown', {
                months: campaignView.cooldownRemainingMonths.toLocaleString(locale),
              })}
            </span>
          )}
          {campaignView.disabledReason === 'disabled' && (
            <span className="text-xs text-slate-400 break-words">
              {t('baseScreen.residents.social.campaignDisabled')}
            </span>
          )}
        </div>

        {pickerOpen && campaignView.canStart && (
          <div
            data-testid="residents-social-campaign-picker"
            className="space-y-2 pt-2 border-t border-slate-800 min-w-0"
          >
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-xs text-slate-300">
                {t('baseScreen.residents.social.campaignPurposeLabel')}
              </span>
              <select
                data-testid="residents-social-campaign-purpose"
                value={purpose}
                onChange={(e) =>
                  setPurpose(e.target.value as SocialFundCampaignPurpose)
                }
                className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
              >
                {ALL_SOCIAL_CAMPAIGN_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {purposeLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            <p
              data-testid="residents-social-campaign-estimate"
              className="text-xs font-mono-nums text-slate-200 break-words"
            >
              {selectedEstimate.refused
                ? t('baseScreen.residents.social.campaignEstimateRefuse', {
                    willingness: Math.round(selectedEstimate.willingness * 100),
                  })
                : t('baseScreen.residents.social.campaignEstimate', {
                    amount: selectedEstimate.estimatedCr.toLocaleString(locale),
                    willingness: Math.round(selectedEstimate.willingness * 100),
                  })}
            </p>
            <div className="flex flex-wrap gap-2">
              <button data-tone="attack"
                type="button"
                data-testid="residents-social-campaign-confirm-btn"
                onClick={handleStartCampaign}
                className="min-h-[44px] px-4 rounded border border-teal-500/70 bg-teal-500/20 hover:bg-teal-500/30 text-xs font-semibold text-teal-100 cursor-pointer"
              ><BtnIcon n="attack" gap />
                {t('baseScreen.residents.social.campaignConfirm')}
              </button>
              <button data-tone="quiet"
                type="button"
                onClick={() => setPickerOpen(false)}
                className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('baseScreen.residents.social.campaignCancel')}
              </button>
            </div>
          </div>
        )}

        {campaignFeedback && (
          <p className="text-xs text-slate-300 break-words">{campaignFeedback}</p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end gap-2 min-w-0">
        <label className="flex-1 min-w-0 flex flex-col gap-1">
          <span className="text-slate-300">
            {t('baseScreen.residents.social.transferLabel')}
          </span>
          <input
            type="number"
            min={0}
            step={100}
            data-testid="residents-social-transfer-input"
            value={transferAmount}
            onChange={(e) => {
              setTransferAmount(e.target.value);
              setTransferFeedback(null);
            }}
            className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-3 text-xs font-mono-nums text-slate-100"
          />
        </label>
        <button data-tone="buy"
          type="button"
          data-testid="residents-social-transfer-btn"
          disabled={socialView.balance <= 0}
          onClick={handleTransferSocial}
          className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-100 cursor-pointer shrink-0"
        ><BtnIcon n="buy" gap />
          {t('baseScreen.residents.social.transferBtn')}
        </button>
      </div>
      {transferFeedback && (
        <p className="text-slate-300 break-words">{transferFeedback}</p>
      )}
    </div>
  );
}

export function BaseNanoBlock({
  enabled,
  nmStock,
  nmCap,
  nmMined,
  onOpenMarket,
}: {
  enabled: boolean;
  nmStock: number;
  nmCap: number;
  nmMined: number;
  onOpenMarket: () => void;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  if (!enabled) {
    return (
      <p className="text-slate-400">{t('baseScreen.residents.nano.disabled')}</p>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
      <div className="space-y-0.5 font-mono-nums min-w-0">
        <p>
          {t('baseScreen.residents.nano.stock', {
            stock: nmStock.toLocaleString(locale),
            cap: nmCap.toLocaleString(locale),
          })}
        </p>
        <p className="text-slate-300">
          {t('baseScreen.residents.nano.mined', {
            mined: nmMined.toLocaleString(locale),
          })}
        </p>
      </div>
      <button data-tone="buy"
        type="button"
        data-testid="residents-nano-exchange-btn"
        onClick={onOpenMarket}
        className="min-h-[44px] px-4 rounded border border-teal-500/60 bg-teal-500/20 hover:bg-teal-500/30 text-xs font-semibold text-teal-100 cursor-pointer shrink-0"
      ><BtnIcon n="buy" gap />
        {t('baseScreen.residents.nano.exchangeBtn')}
      </button>
    </div>
  );
}
