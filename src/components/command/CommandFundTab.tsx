import { useMemo, useState } from 'react';
import { getWpExchangeStatus } from '../../engine/battleFund';
import { getNationWithdrawRemainingLimit } from '../../engine/nationInbox';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { NationLedgerEntry } from '../../types/game';
import { BaseLinkChip } from './BaseLinkChip';

const MAX_TRANSFER_AMOUNT = 999_999_999;

export function formatSignedCrValue(n: number, locale: string): string {
  const rounded = Math.round(n);
  if (rounded > 0) return `+${rounded.toLocaleString(locale)}`;
  if (rounded < 0) return `\u2212${Math.abs(rounded).toLocaleString(locale)}`;
  return '0';
}

export function summarizeLastMonthLedger(
  ledger: readonly NationLedgerEntry[] | undefined,
  currentDay: number,
  daysPerMonth: number
): { income: number; subsidy: number; salary: number } {
  const list = ledger ?? [];
  const safeDay = Math.max(0, Math.floor(currentDay || 0));
  const span = Math.max(1, daysPerMonth || 30);
  const windowStart = safeDay - span;

  let filtered = list.filter(
    (entry) => entry.day <= safeDay && entry.day > windowStart
  );
  if (filtered.length === 0 && windowStart >= 0) {
    filtered = list.filter(
      (entry) => entry.day <= safeDay && entry.day >= windowStart
    );
  }

  let income = 0;
  let subsidy = 0;
  let salary = 0;
  for (const entry of filtered) {
    if (entry.kind === 'income') {
      income += entry.amount;
    } else if (
      entry.kind === 'subsidy_auto' ||
      entry.kind === 'subsidy_inbox'
    ) {
      subsidy += entry.amount;
    } else if (entry.kind === 'salary') {
      salary += entry.amount;
    }
  }
  return { income, subsidy, salary };
}

function clampTransferInput(raw: string): string {
  if (!raw) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return String(Math.min(MAX_TRANSFER_AMOUNT, Math.floor(num)));
}

function parseTransferAmount(raw: string): number {
  const num = Math.floor(Number(raw));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(MAX_TRANSFER_AMOUNT, num);
}

export function CommandFundTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const transferCommanderToNation = useGameStore(
    (s) => s.transferCommanderToNation
  );
  const withdrawNationToCommander = useGameStore(
    (s) => s.withdrawNationToCommander
  );
  const exchangeNationWp = useGameStore((s) => s.exchangeNationWp);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );
  const worldTimeCfg = useMemo(
    () => sanitizeWorldTimeConfig(adminConfig?.worldTime),
    [adminConfig?.worldTime]
  );

  const [depositRaw, setDepositRaw] = useState('');
  const [depositReason, setDepositReason] = useState<string | null>(null);
  const [withdrawRaw, setWithdrawRaw] = useState('');
  const [withdrawReason, setWithdrawReason] = useState<string | null>(null);
  const [wpExchangeRaw, setWpExchangeRaw] = useState('');
  const [wpExchangeReason, setWpExchangeReason] = useState<string | null>(null);

  const nationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const nationWp = Math.max(0, Math.round(pilot.nationWp ?? 0));
  const showNationWp =
    nationCfg.switches.battleFund || nationCfg.switches.wpExchange;
  const commanderCredits = Math.max(0, Math.round(pilot.credits ?? 0));
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const lastMonthSummary = useMemo(
    () =>
      summarizeLastMonthLedger(
        pilot.nationLedger,
        currentDay,
        worldTimeCfg.daysPerMonth
      ),
    [pilot.nationLedger, currentDay, worldTimeCfg.daysPerMonth]
  );

  const withdrawLimitInfo = useMemo(
    () => getNationWithdrawRemainingLimit(pilot, nationCfg),
    [pilot, nationCfg]
  );

  const wpExchangeStatus = useMemo(
    () => getWpExchangeStatus(pilot, adminConfig),
    [pilot, adminConfig]
  );

  const wpBarPct =
    wpExchangeStatus.cap > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              (wpExchangeStatus.remaining / wpExchangeStatus.cap) * 10000
            ) / 100
          )
        )
      : 0;
  const wpBarColorClass =
    wpExchangeStatus.cap <= 0
      ? 'bg-slate-600'
      : wpBarPct > 50
        ? 'bg-emerald-500'
        : wpBarPct >= 20
          ? 'bg-amber-400'
          : 'bg-rose-500';
  const wpExchangeParsed = parseTransferAmount(wpExchangeRaw);
  const wpExchangePreviewCr = wpExchangeParsed * wpExchangeStatus.rate;
  const wpExchangeExhausted = wpExchangeStatus.remaining <= 0;

  const recentLedger = useMemo(
    () => [...(pilot.nationLedger ?? [])].slice(-20).reverse(),
    [pilot.nationLedger]
  );

  const formatReason = (reason?: string): string => {
    if (!reason) return '';
    const key = `command.fund.reason.${reason}` as TranslationKey;
    const translated = t(key);
    return translated === key ? reason : translated;
  };

  const handleDeposit = () => {
    const amt = parseTransferAmount(depositRaw);
    const res = transferCommanderToNation(amt);
    if (res.ok) {
      setDepositRaw('');
      setDepositReason(null);
    } else {
      setDepositReason(formatReason(res.reason ?? 'invalid_amount'));
    }
  };

  const handleWithdraw = () => {
    const amt = parseTransferAmount(withdrawRaw);
    const res = withdrawNationToCommander(amt);
    if (res.ok) {
      setWithdrawRaw('');
      setWithdrawReason(null);
    } else {
      setWithdrawReason(formatReason(res.reason ?? 'invalid_amount'));
    }
  };

  const handleWpExchange = () => {
    const amt = parseTransferAmount(wpExchangeRaw);
    const res = exchangeNationWp(amt);
    if (res.ok) {
      setWpExchangeRaw('');
      setWpExchangeReason(null);
    } else {
      setWpExchangeReason(formatReason(res.reason ?? 'bad_amount'));
    }
  };

  return (
    <div data-testid="command-fund-tab" className="flex flex-col gap-4 min-w-0">
      {/* Big balance + last month summary */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2 min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
          <span className="text-xs uppercase tracking-wider text-slate-400">
            {t('command.fund.balanceLabel')}
          </span>
          <span className="font-mono-nums text-xs text-slate-300">
            {t('command.fund.commanderCredits', {
              amount: commanderCredits.toLocaleString(locale),
            })}
          </span>
        </div>

        <div
          data-testid="command-fund-balance"
          className="font-mono-nums text-2xl sm:text-3xl font-bold text-amber-300 break-words"
        >
          {nationFund.toLocaleString(locale)} CR
        </div>

        {showNationWp && (
          <p
            data-testid="command-fund-wp-balance"
            className="font-mono-nums text-sm sm:text-base font-semibold text-cyan-300 break-words"
          >
            {t('command.fund.wpBalanceLine', {
              amount: nationWp.toLocaleString(locale),
            })}
          </p>
        )}

        <p
          data-testid="command-fund-last-month"
          className="font-mono-nums text-xs sm:text-sm text-slate-200 break-words pt-1 border-t border-slate-800/70"
        >
          {t('command.fund.lastMonthLine', {
            income: formatSignedCrValue(lastMonthSummary.income, locale),
            subsidy: formatSignedCrValue(lastMonthSummary.subsidy, locale),
            salary: formatSignedCrValue(lastMonthSummary.salary, locale),
          })}
        </p>
      </section>

      {/* Deposit & optional Withdraw */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
        <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col gap-2.5 min-w-0">
          <h2 className="text-xs sm:text-sm font-semibold text-slate-100">
            {t('command.fund.depositTitle')}
          </h2>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_TRANSFER_AMOUNT}
              data-testid="command-fund-deposit-input"
              value={depositRaw}
              onChange={(e) => {
                setDepositRaw(clampTransferInput(e.target.value));
                if (depositReason) setDepositReason(null);
              }}
              placeholder={t('command.fund.amountPlaceholder')}
              aria-label={t('command.fund.depositTitle')}
              className="w-full sm:flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              data-testid="command-fund-deposit-btn"
              onClick={handleDeposit}
              className="min-h-[44px] md:min-h-[36px] px-3.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('command.fund.depositBtn')}
            </button>
          </div>
          {depositReason && (
            <p
              data-testid="command-fund-deposit-reason"
              className="text-xs text-rose-300"
            >
              {depositReason}
            </p>
          )}
        </section>

        {nationCfg.switches.withdraw && (
          <section
            data-testid="command-fund-withdraw-section"
            className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col gap-2.5 min-w-0"
          >
            <h2 className="text-xs sm:text-sm font-semibold text-slate-100">
              {t('command.fund.withdrawTitle')}
            </h2>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_TRANSFER_AMOUNT}
                data-testid="command-fund-withdraw-input"
                value={withdrawRaw}
                onChange={(e) => {
                  setWithdrawRaw(clampTransferInput(e.target.value));
                  if (withdrawReason) setWithdrawReason(null);
                }}
                placeholder={t('command.fund.amountPlaceholder')}
                aria-label={t('command.fund.withdrawTitle')}
                className="w-full sm:flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                data-testid="command-fund-withdraw-btn"
                onClick={handleWithdraw}
                className="min-h-[44px] md:min-h-[36px] px-3.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t('command.fund.withdrawBtn')}
              </button>
            </div>
            <p
              data-testid="command-fund-withdraw-limit"
              className="font-mono-nums text-xs text-slate-300 break-words"
            >
              {t('command.fund.withdrawLimitLine', {
                limit: withdrawLimitInfo.remainingLimit.toLocaleString(locale),
                pct: nationCfg.withdraw.pctPerMonth,
                cap: nationCfg.withdraw.capPerMonth.toLocaleString(locale),
                taken: withdrawLimitInfo.alreadyTaken.toLocaleString(locale),
              })}
            </p>
            <p
              data-testid="command-fund-wp-note"
              className="text-xs text-slate-400"
            >
              {t('command.fund.wpNote')}
            </p>
            {withdrawReason && (
              <p
                data-testid="command-fund-withdraw-reason"
                className="text-xs text-rose-300"
              >
                {withdrawReason}
              </p>
            )}
          </section>
        )}
      </div>

      {/* Optional WP -> CR one-way exchange */}
      {nationCfg.switches.wpExchange && (
        <section
          data-testid="command-fund-wp-exchange-section"
          className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold text-slate-100">
              {t('command.fund.wpExchange.title')}
            </h2>
            <span
              data-testid="command-fund-wp-exchange-status"
              className="font-mono-nums text-xs sm:text-sm text-cyan-200 font-semibold break-words"
            >
              {t('command.fund.wpExchange.statusLine', {
                remaining: wpExchangeStatus.remaining.toLocaleString(locale),
                cap: wpExchangeStatus.cap.toLocaleString(locale),
              })}
            </span>
          </div>

          <div
            data-testid="command-fund-wp-exchange-bar-track"
            className="h-2 w-full rounded-full bg-slate-800 overflow-hidden"
          >
            <div
              data-testid="command-fund-wp-exchange-bar"
              className={`h-full transition-all ${wpBarColorClass}`}
              style={{ width: `${wpBarPct}%` }}
            />
          </div>

          <p
            data-testid="command-fund-wp-exchange-hint"
            className="text-xs text-slate-400 break-words"
          >
            {t('command.fund.wpExchange.hint', {
              rate: wpExchangeStatus.rate.toLocaleString(locale),
            })}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_TRANSFER_AMOUNT}
              data-testid="command-fund-wp-exchange-input"
              value={wpExchangeRaw}
              onChange={(e) => {
                setWpExchangeRaw(clampTransferInput(e.target.value));
                if (wpExchangeReason) setWpExchangeReason(null);
              }}
              placeholder={t('command.fund.wpExchange.placeholder')}
              aria-label={t('command.fund.wpExchange.title')}
              className="w-full sm:flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              data-testid="command-fund-wp-exchange-btn"
              disabled={wpExchangeExhausted}
              onClick={handleWpExchange}
              className={
                wpExchangeExhausted
                  ? 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-800/70 text-slate-500 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-not-allowed'
                  : 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-cyan-500/60 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0'
              }
            >
              {t('command.fund.wpExchange.btn')}
            </button>
          </div>

          <p
            data-testid="command-fund-wp-exchange-preview"
            className="font-mono-nums text-xs text-slate-200 break-words"
          >
            {t('command.fund.wpExchange.preview', {
              wp: wpExchangeParsed.toLocaleString(locale),
              cr: wpExchangePreviewCr.toLocaleString(locale),
            })}
          </p>

          {wpExchangeExhausted && (
            <p
              data-testid="command-fund-wp-exchange-exhausted"
              className="text-xs text-amber-300 break-words"
            >
              {t('command.fund.wpExchange.exhausted')}
            </p>
          )}

          {wpExchangeReason && (
            <p
              data-testid="command-fund-wp-exchange-reason"
              className="text-xs text-rose-300 break-words"
            >
              {wpExchangeReason}
            </p>
          )}
        </section>
      )}

      {/* Ledger list: last 20 lines newest first, no nested scrolling */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0">
        <h2 className="text-sm font-semibold text-slate-100">
          {t('command.fund.ledgerTitle', { count: recentLedger.length })}
        </h2>

        {recentLedger.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.fund.ledgerEmpty')}
          </p>
        ) : (
          <ul
            data-testid="command-fund-ledger"
            className="flex flex-col divide-y divide-slate-800/70 min-w-0"
          >
            {recentLedger.map((entry, idx) => {
              const kindKey = `command.fund.kind.${entry.kind}` as TranslationKey;
              const isGain = entry.amount >= 0;
              const unit = entry.currency === 'wp' ? 'WP' : 'CR';
              return (
                <li
                  key={`${entry.day}-${entry.kind}-${entry.currency ?? 'cr'}-${entry.sectorId ?? 'none'}-${idx}`}
                  data-testid={`command-fund-ledger-row-${idx}`}
                  className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono-nums text-xs text-slate-400 whitespace-nowrap">
                      {t('command.fund.dayLabel', { day: entry.day })}
                    </span>
                    <span className="text-slate-200">{t(kindKey)}</span>
                    {entry.sectorId && (
                      <BaseLinkChip sectorId={entry.sectorId} />
                    )}
                  </div>
                  <span
                    className={`font-mono-nums font-semibold whitespace-nowrap ${
                      isGain ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatSignedCrValue(entry.amount, locale)} {unit}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
