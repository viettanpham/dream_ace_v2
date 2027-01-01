import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import { getWpExchangeStatus } from '../../engine/battleFund';
import { getNationWithdrawRemainingLimit } from '../../engine/nationInbox';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { NationLedgerEntry } from '../../types/game';
import { formatWorldDateFull } from '../../utils/worldDateFormat';
import {
  getLedgerAmountTrend,
  NEWS_KIND_STYLES,
  NEWS_TONE_CLASSES,
  NEWS_TREND_CLASSES,
  NEWS_TREND_ICON,
} from '../../utils/newsKindStyle';
import { formatThousands } from '../../utils/numberInput';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { NumberTextInput } from '../NumberTextInput';

const MAX_TRANSFER_AMOUNT = 999_999_999;

export function formatSignedCrValue(n: number, _locale?: string): string {
  const rounded = Math.round(n);
  if (rounded > 0) return `+${formatThousands(rounded)}`;
  if (rounded < 0) return `\u2212${formatThousands(Math.abs(rounded))}`;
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

function normalizeTransferAmount(raw: number | null): number {
  if (raw === null || !Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(MAX_TRANSFER_AMOUNT, Math.floor(raw));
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

  const [depositAmount, setDepositAmount] = useState<number | null>(null);
  const [depositReason, setDepositReason] = useState<string | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState<number | null>(null);
  const [withdrawReason, setWithdrawReason] = useState<string | null>(null);
  const [wpExchangeAmount, setWpExchangeAmount] = useState<number | null>(null);
  const [wpExchangeReason, setWpExchangeReason] = useState<string | null>(null);
  const [expandedSalaryKeys, setExpandedSalaryKeys] = useState<
    Record<string, boolean>
  >({});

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
  const wpExchangeParsed = normalizeTransferAmount(wpExchangeAmount);
  const wpExchangePreviewCr = wpExchangeParsed * wpExchangeStatus.rate;
  const wpExchangeExhausted = wpExchangeStatus.remaining <= 0;

  const displayLedgerRows = useMemo(() => {
    const rawSlice = [...(pilot.nationLedger ?? [])].slice(-20);
    const fmtAmounts = (cr: number, wp: number) => {
      const parts: string[] = [];
      if (cr > 0) parts.push(`+${cr.toLocaleString(locale)} CR`);
      if (wp > 0) parts.push(`+${wp.toLocaleString(locale)} WP`);
      return parts.join(' \u00b7 ');
    };
    type DisplayRow =
      | {
          mode: 'battle_tax_sentence' | 'battle_base';
          key: string;
          day: number;
          sectorId?: string;
          amountsText: string;
          isGain: boolean;
        }
      | {
          mode: 'entry';
          key: string;
          entry: NationLedgerEntry;
        };

    const chronological: DisplayRow[] = [];
    for (let i = 0; i < rawSlice.length; i += 1) {
      const cur = rawSlice[i];
      if (
        cur.kind === 'battle_tax' &&
        (cur.baseCr !== undefined || cur.baseWp !== undefined)
      ) {
        let companion: NationLedgerEntry | undefined;
        const next = rawSlice[i + 1];
        if (
          next &&
          next.kind === 'battle_tax' &&
          (next.baseCr !== undefined || next.baseWp !== undefined) &&
          next.day === cur.day &&
          (next.sectorId ?? '') === (cur.sectorId ?? '') &&
          next.currency !== cur.currency
        ) {
          companion = next;
          i += 1;
        }
        const nationCr =
          (!cur.currency ? cur.amount : 0) +
          (companion && !companion.currency ? companion.amount : 0);
        const nationWp =
          (cur.currency === 'wp' ? cur.amount : 0) +
          (companion && companion.currency === 'wp' ? companion.amount : 0);
        const baseCr = (cur.baseCr ?? 0) + (companion?.baseCr ?? 0);
        const baseWp = (cur.baseWp ?? 0) + (companion?.baseWp ?? 0);

        if (baseCr > 0 || baseWp > 0) {
          chronological.push({
            mode: 'battle_base',
            key: `${cur.day}-battle_base-${cur.sectorId ?? 'none'}-${i}`,
            day: cur.day,
            sectorId: cur.sectorId,
            amountsText: fmtAmounts(baseCr, baseWp),
            isGain: true,
          });
        }
        if (nationCr > 0 || nationWp > 0) {
          chronological.push({
            mode: 'battle_tax_sentence',
            key: `${cur.day}-battle_tax-${cur.sectorId ?? 'none'}-${i}`,
            day: cur.day,
            sectorId: cur.sectorId,
            amountsText: fmtAmounts(nationCr, nationWp),
            isGain: true,
          });
        }
        continue;
      }

      chronological.push({
        mode: 'entry',
        key: `${cur.day}-${cur.kind}-${cur.currency ?? 'cr'}-${cur.sectorId ?? 'none'}-${i}`,
        entry: cur,
      });
    }
    return chronological.reverse();
  }, [pilot.nationLedger, locale]);

  const formatReason = (reason?: string): string => {
    if (!reason) return '';
    const key = `command.fund.reason.${reason}` as TranslationKey;
    const translated = t(key);
    return translated === key ? reason : translated;
  };

  const handleDeposit = () => {
    const amt = normalizeTransferAmount(depositAmount);
    const res = transferCommanderToNation(amt);
    if (res.ok) {
      setDepositAmount(null);
      setDepositReason(null);
    } else {
      setDepositReason(formatReason(res.reason ?? 'invalid_amount'));
    }
  };

  const handleWithdraw = () => {
    const amt = normalizeTransferAmount(withdrawAmount);
    const res = withdrawNationToCommander(amt);
    if (res.ok) {
      setWithdrawAmount(null);
      setWithdrawReason(null);
    } else {
      setWithdrawReason(formatReason(res.reason ?? 'invalid_amount'));
    }
  };

  const handleWpExchange = () => {
    const amt = normalizeTransferAmount(wpExchangeAmount);
    const res = exchangeNationWp(amt);
    if (res.ok) {
      setWpExchangeAmount(null);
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
              amount: formatThousands(commanderCredits),
            })}
          </span>
        </div>

        <div
          data-testid="command-fund-balance"
          className="font-mono-nums text-2xl sm:text-3xl font-bold text-amber-300 break-words"
        >
          {formatThousands(nationFund)} CR
        </div>

        {showNationWp && (
          <p
            data-testid="command-fund-wp-balance"
            className="font-mono-nums text-sm sm:text-base font-semibold text-cyan-300 break-words"
          >
            {t('command.fund.wpBalanceLine', {
              amount: formatThousands(nationWp),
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
            <NumberTextInput
              min={1}
              max={MAX_TRANSFER_AMOUNT}
              data-testid="command-fund-deposit-input"
              value={depositAmount}
              onChange={(val) => {
                setDepositAmount(val);
                if (depositReason) setDepositReason(null);
              }}
              placeholder={t('command.fund.amountPlaceholder')}
              aria-label={t('command.fund.depositTitle')}
              className="w-full sm:flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-amber-400"
            />
            <button data-tone="buy"
              type="button"
              data-testid="command-fund-deposit-btn"
              onClick={handleDeposit}
              className="min-h-[44px] md:min-h-[36px] px-3.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            ><BtnIcon n="buy" gap />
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
              <NumberTextInput
                min={1}
                max={MAX_TRANSFER_AMOUNT}
                data-testid="command-fund-withdraw-input"
                value={withdrawAmount}
                onChange={(val) => {
                  setWithdrawAmount(val);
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
                limit: formatThousands(withdrawLimitInfo.remainingLimit),
                pct: nationCfg.withdraw.pctPerMonth,
                cap: formatThousands(nationCfg.withdraw.capPerMonth),
                taken: formatThousands(withdrawLimitInfo.alreadyTaken),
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
                remaining: formatThousands(wpExchangeStatus.remaining),
                cap: formatThousands(wpExchangeStatus.cap),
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
              rate: formatThousands(wpExchangeStatus.rate),
            })}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
            <NumberTextInput
              min={1}
              max={MAX_TRANSFER_AMOUNT}
              data-testid="command-fund-wp-exchange-input"
              value={wpExchangeAmount}
              onChange={(val) => {
                setWpExchangeAmount(val);
                if (wpExchangeReason) setWpExchangeReason(null);
              }}
              placeholder={t('command.fund.wpExchange.placeholder')}
              aria-label={t('command.fund.wpExchange.title')}
              className="w-full sm:flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-cyan-400"
            />
            <button data-tone="edit"
              type="button"
              data-testid="command-fund-wp-exchange-btn"
              disabled={wpExchangeExhausted}
              onClick={handleWpExchange}
              className={
                wpExchangeExhausted
                  ? 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-800/70 text-slate-500 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-not-allowed'
                  : 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-cyan-500/60 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0'
              }
            ><BtnIcon n="edit" gap />
              {t('command.fund.wpExchange.btn')}
            </button>
          </div>

          <p
            data-testid="command-fund-wp-exchange-preview"
            className="font-mono-nums text-xs text-slate-200 break-words"
          >
            {t('command.fund.wpExchange.preview', {
              wp: formatThousands(wpExchangeParsed),
              cr: formatThousands(wpExchangePreviewCr),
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
          {t('command.fund.ledgerTitle', { count: displayLedgerRows.length })}
        </h2>

        {displayLedgerRows.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.fund.ledgerEmpty')}
          </p>
        ) : (
          <ul
            data-testid="command-fund-ledger"
            className="flex flex-col divide-y divide-slate-800/70 min-w-0"
          >
            {displayLedgerRows.map((row, idx) => {
              const renderWithBaseChip = (
                templateKey: TranslationKey,
                params: Record<string, string | number>,
                sectorId?: string
              ) => {
                if (!sectorId) {
                  return (
                    <span className="text-slate-200">
                      {t(templateKey, {
                        ...params,
                        base: t('command.fund.battleFrontlineLabel'),
                      })}
                    </span>
                  );
                }
                const sentinel = '__BASE_CHIP__';
                const rendered = t(templateKey, { ...params, base: sentinel });
                const parts = rendered.split(sentinel);
                if (parts.length !== 2) {
                  return (
                    <span className="text-slate-200 inline-flex flex-wrap items-center gap-1">
                      <span>{rendered}</span>
                      <BaseLinkChip sectorId={sectorId} />
                    </span>
                  );
                }
                return (
                  <span className="text-slate-200 inline-flex flex-wrap items-center gap-1 leading-relaxed">
                    {parts[0] ? <span>{parts[0]}</span> : null}
                    <BaseLinkChip sectorId={sectorId} />
                    {parts[1] ? <span>{parts[1]}</span> : null}
                  </span>
                );
              };

              if (row.mode !== 'entry') {
                const sentenceKey: TranslationKey =
                  row.mode === 'battle_tax_sentence'
                    ? 'command.fund.sentence.battle_tax'
                    : 'command.fund.sentence.battle_base';
                return (
                  <li
                    key={row.key}
                    data-testid={`command-fund-ledger-row-${idx}`}
                    className="min-h-[44px] sm:min-h-0 py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        data-testid="ledger-row-kind-icon"
                        className={`material-symbols-outlined text-[16px] leading-none select-none shrink-0 ${NEWS_TONE_CLASSES.good}`}
                      >
                        {NEWS_KIND_STYLES.economy.icon}
                      </span>
                      <span className="font-mono-nums text-xs text-slate-400 whitespace-nowrap">
                        {formatWorldDateFull(row.day, worldTimeCfg, lang)}
                      </span>
                      {renderWithBaseChip(
                        sentenceKey,
                        { amounts: row.amountsText },
                        row.sectorId
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono-nums font-semibold whitespace-nowrap text-emerald-300">
                      <span
                        aria-hidden="true"
                        data-testid="ledger-row-trend-arrow"
                        className={`material-symbols-outlined text-[14px] leading-none select-none shrink-0 ${NEWS_TREND_CLASSES.up}`}
                      >
                        {NEWS_TREND_ICON.up}
                      </span>
                      <span>{row.amountsText}</span>
                    </span>
                  </li>
                );
              }

              const { entry } = row;
              const isGain = entry.amount >= 0;
              const unit = entry.currency === 'wp' ? 'WP' : 'CR';
              const absFormatted = Math.abs(entry.amount).toLocaleString(locale);
              const kindKey = `command.fund.kind.${entry.kind}` as TranslationKey;

              const renderEntryText = () => {
                if (
                  entry.kind === 'salary' &&
                  entry.count !== undefined &&
                  entry.monthIndex !== undefined
                ) {
                  const startYear = worldTimeCfg.startYear ?? 2150;
                  const monthIdx = Math.max(1, Math.floor(entry.monthIndex));
                  const m = ((monthIdx - 1) % 12) + 1;
                  const year = startYear + Math.floor((monthIdx - 1) / 12);
                  return (
                    <span className="text-slate-200">
                      {t('command.fund.sentence.salary', {
                        count: entry.count,
                        m,
                        year,
                        amount: absFormatted,
                      })}
                    </span>
                  );
                }
                if (entry.kind === 'subsidy_auto' && entry.sectorId) {
                  return renderWithBaseChip(
                    'command.fund.sentence.subsidy_auto',
                    { amount: absFormatted, unit },
                    entry.sectorId
                  );
                }
                if (entry.kind === 'income' && entry.sectorId) {
                  return renderWithBaseChip(
                    'command.fund.sentence.income',
                    { amount: absFormatted, unit },
                    entry.sectorId
                  );
                }
                if (entry.kind === 'aid_base' && entry.sectorId) {
                  return renderWithBaseChip(
                    'command.fund.sentence.aid_base',
                    { amount: absFormatted, unit },
                    entry.sectorId
                  );
                }
                if (entry.kind === 'merchant') {
                  return (
                    <span className="text-slate-200">
                      {t('command.fund.sentence.merchant', {
                        amount: absFormatted,
                        unit,
                      })}
                    </span>
                  );
                }
                if (entry.kind === 'hire' && entry.personName) {
                  return (
                    <span className="text-slate-200">
                      {t('command.fund.sentence.hire', {
                        name: entry.personName,
                        amount: absFormatted,
                        unit,
                      })}
                    </span>
                  );
                }
                return (
                  <>
                    <span className="text-slate-200">{t(kindKey)}</span>
                    {entry.sectorId && <BaseLinkChip sectorId={entry.sectorId} />}
                  </>
                );
              };

              const hasSalaryDetail =
                entry.kind === 'salary' &&
                Array.isArray(entry.detail) &&
                entry.detail.length > 0;
              const isExpanded = Boolean(expandedSalaryKeys[row.key]);

              const ledgerTrend = getLedgerAmountTrend(entry.amount);
              const ledgerIconTone =
                ledgerTrend === 'up'
                  ? NEWS_TONE_CLASSES.good
                  : ledgerTrend === 'down'
                    ? NEWS_TONE_CLASSES.bad
                    : NEWS_TONE_CLASSES.info;

              return (
                <li
                  key={row.key}
                  data-testid={`command-fund-ledger-row-${idx}`}
                  className="min-h-[44px] sm:min-h-0 py-2 first:pt-0 last:pb-0 flex flex-col justify-center gap-1.5 text-xs sm:text-sm min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        data-testid="ledger-row-kind-icon"
                        className={`material-symbols-outlined text-[16px] leading-none select-none shrink-0 ${ledgerIconTone}`}
                      >
                        {NEWS_KIND_STYLES.economy.icon}
                      </span>
                      <span className="font-mono-nums text-xs text-slate-400 whitespace-nowrap">
                        {formatWorldDateFull(entry.day, worldTimeCfg, lang)}
                      </span>
                      {renderEntryText()}
                      {hasSalaryDetail && (
                        <button
                          type="button"
                          data-testid={`command-fund-salary-toggle-${idx}`}
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedSalaryKeys((prev) => ({
                              ...prev,
                              [row.key]: !prev[row.key],
                            }))
                          }
                          className="text-xs px-2 py-0.5 rounded border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-slate-100 cursor-pointer"
                        ><BtnIcon n="see" gap />
                          {t('command.fund.salaryDetailsToggle', {
                            count: entry.detail!.length,
                          })}{' '}
                          {isExpanded ? '▾' : '▸'}
                        </button>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-mono-nums font-semibold whitespace-nowrap ${
                        isGain ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {ledgerTrend !== null && (
                        <span
                          aria-hidden="true"
                          data-testid="ledger-row-trend-arrow"
                          className={`material-symbols-outlined text-[14px] leading-none select-none shrink-0 ${NEWS_TREND_CLASSES[ledgerTrend]}`}
                        >
                          {NEWS_TREND_ICON[ledgerTrend]}
                        </span>
                      )}
                      <span>
                        {formatSignedCrValue(entry.amount, locale)} {unit}
                      </span>
                    </span>
                  </div>
                  {hasSalaryDetail && isExpanded && (
                    <ul
                      data-testid={`command-fund-salary-detail-${idx}`}
                      className="ml-4 pl-3 border-l border-slate-700/80 flex flex-col gap-0.5 text-xs text-slate-300"
                    >
                      {entry.detail!.map((item, detailIdx) => {
                        const baseText = item.sectorId
                          ? safeGetSectorDisplayName(lang, item.sectorId)
                          : item.base && item.base.length > 0
                            ? item.base
                            : t('command.fund.reserveLabel');
                        return (
                          <li key={`${row.key}-d-${detailIdx}`}>
                            {item.name} · {baseText} ·{' '}
                            {item.amount.toLocaleString(locale)} CR
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
