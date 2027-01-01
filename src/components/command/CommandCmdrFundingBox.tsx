import { BtnIcon } from '../BtnIcon';
import { AlertTriangle, CheckCircle2, Mail, Wallet } from 'lucide-react';
import {
  payCommanderDebt,
  type CommanderUpkeepView,
} from '../../engine/commanderFleets';
import { useI18n } from '../../i18n';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { formatCmdrError } from './CommandCmdrDialogs';
import { commitFleetPilotUpdate } from './fleetUiHelpers';

export interface CommandCmdrFundingBoxProps {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  upkeep: CommanderUpkeepView;
  debt: number;
  monthlyCap: number;
  wallet: number;
  worldDay: number;
  fundingError: string | null;
  onFundingError: (msg: string | null) => void;
  onSetNationSharePct: (pct: number) => void;
}

export function CommandCmdrFundingBox({
  pilot,
  adminConfig,
  upkeep,
  debt,
  monthlyCap,
  wallet,
  worldDay,
  fundingError,
  onFundingError,
  onSetNationSharePct,
}: CommandCmdrFundingBoxProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  const isWalletAllMode = upkeep.sharePct === 0;
  const sliderDisplayPct = isWalletAllMode
    ? 0
    : Math.max(10, Math.min(90, upkeep.sharePct));
  const exampleTotal = 100000;
  const exampleNation = Math.round((exampleTotal * upkeep.sharePct) / 100);
  const exampleWallet = Math.max(0, exampleTotal - exampleNation);
  const proposalDaysLeft = upkeep.openProposal
    ? Math.max(0, upkeep.openProposal.deadlineDay - worldDay)
    : 0;

  const handlePayDebt = () => {
    onFundingError(null);
    const amount = Math.min(debt, wallet);
    const res = payCommanderDebt(pilot, amount, adminConfig, {
      currentDay: worldDay,
    });
    if (!res.ok) {
      onFundingError(formatCmdrError(res.reason, t));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  return (
    <section
      data-testid="cmdr-funding-box"
      className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Wallet className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
        <h3 className="text-xs sm:text-sm font-bold text-slate-100">
          {t('command.cmdr.funding.title')}
        </h3>
      </div>

      <p
        data-testid="cmdr-funding-summary"
        className="text-xs sm:text-sm font-mono-nums text-slate-200 break-words"
      >
        {t('command.cmdr.funding.summary', {
          total: upkeep.perMonthCost.toLocaleString(locale),
          nation: upkeep.nationPart.toLocaleString(locale),
          wallet: upkeep.walletPart.toLocaleString(locale),
        })}
      </p>

      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <label
            htmlFor="cmdr-nation-share-slider"
            className="text-xs font-medium text-slate-200 font-mono-nums"
          >
            {t('command.cmdr.funding.sliderLabel', { pct: upkeep.sharePct })}
          </label>
          <button
            type="button"
            data-testid="cmdr-wallet-all-btn"
            aria-pressed={isWalletAllMode}
            onClick={() => onSetNationSharePct(0)}
            className={`min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer whitespace-nowrap ${
              isWalletAllMode
                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
            }`}
          >
            {t('command.cmdr.funding.walletAllBtn')}
          </button>
        </div>

        <input
          id="cmdr-nation-share-slider"
          data-testid="cmdr-nation-share-slider"
          type="range"
          min={10}
          max={90}
          step={1}
          value={sliderDisplayPct}
          onChange={(e) => {
            const nextVal = Math.max(
              10,
              Math.min(90, Math.round(Number(e.target.value)))
            );
            onSetNationSharePct(nextVal);
          }}
          className="w-full accent-amber-400 min-h-[44px] md:min-h-[28px] cursor-pointer"
        />

        <p
          data-testid="cmdr-nation-share-ex"
          className="text-[11px] font-mono-nums text-slate-300 break-words"
        >
          {isWalletAllMode
            ? t('command.cmdr.funding.walletAllActive')
            : t('command.cmdr.funding.sliderEx', {
                nation: exampleNation.toLocaleString(locale),
                wallet: exampleWallet.toLocaleString(locale),
              })}
        </p>
      </div>

      <p
        data-testid="cmdr-funding-cap"
        className="text-xs font-mono-nums text-sky-200 break-words"
      >
        {t('command.cmdr.funding.capLeft', {
          left: upkeep.capRemaining.toLocaleString(locale),
          cap: monthlyCap.toLocaleString(locale),
        })}
      </p>

      <p
        data-testid="cmdr-funding-status"
        className={`text-xs flex flex-wrap items-center gap-1.5 min-w-0 break-words ${
          upkeep.walletEnough ? 'text-emerald-200' : 'text-rose-200'
        }`}
      >
        {upkeep.walletEnough ? (
          <CheckCircle2
            className="w-3.5 h-3.5 shrink-0 text-emerald-300"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="w-3.5 h-3.5 shrink-0 text-rose-300"
            aria-hidden="true"
          />
        )}
        <span>
          {upkeep.walletEnough
            ? t('command.cmdr.funding.walletEnough', {
                wallet: wallet.toLocaleString(locale),
                need: upkeep.walletPart.toLocaleString(locale),
              })
            : t('command.cmdr.funding.walletShort', {
                wallet: wallet.toLocaleString(locale),
                need: upkeep.walletPart.toLocaleString(locale),
                cap: monthlyCap.toLocaleString(locale),
              })}
        </span>
      </p>

      {debt > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 min-w-0">
          <span
            data-testid="cmdr-debt-line"
            className="text-xs font-mono-nums text-rose-100 flex items-center gap-1.5 break-words"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {t('command.cmdr.funding.debtLine', {
              debt: debt.toLocaleString(locale),
            })}
          </span>
          <button data-tone="buy"
            type="button"
            data-testid="cmdr-pay-debt-btn"
            onClick={handlePayDebt}
            className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
          ><BtnIcon n="buy" gap />
            {t('command.cmdr.funding.payDebtBtn')}
          </button>
        </div>
      )}

      {fundingError && (
        <p className="text-xs text-rose-300 flex items-center gap-1.5 break-words">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{fundingError}</span>
        </p>
      )}

      {upkeep.openProposal && (
        <div
          data-testid="cmdr-open-proposal"
          className="rounded border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 flex items-start gap-2 min-w-0"
        >
          <Mail
            className="w-4 h-4 shrink-0 mt-0.5 text-amber-300"
            aria-hidden="true"
          />
          <span className="break-words">
            {t('command.cmdr.funding.openProposal', {
              pct: upkeep.openProposal.newPct,
              days: proposalDaysLeft,
            })}
          </span>
        </div>
      )}
    </section>
  );
}
