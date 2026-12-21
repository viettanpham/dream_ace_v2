import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../../i18n';

export interface WalletPayBoxProps {
  balance: number;
  cost?: number | null;
  label?: string;
  hideBalanceLine?: boolean;
  testId?: string;
  className?: string;
}

export function WalletPayBox({
  balance,
  cost,
  label,
  hideBalanceLine = false,
  testId,
  className = '',
}: WalletPayBoxProps) {
  const { t, lang } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const safeBalance = Math.round(Number.isFinite(balance) ? balance : 0);
  const safeCost =
    typeof cost === 'number' && Number.isFinite(cost) && cost > 0
      ? Math.round(cost)
      : 0;
  const formattedBalance = safeBalance.toLocaleString(locale);
  const balanceLine = label
    ? t('walletPayBox.balanceLine', { label, amount: formattedBalance })
    : t('baseScreen.forces.commanderWalletLine', { amount: formattedBalance });

  const hasCost = safeCost > 0;
  const remaining = safeBalance - safeCost;
  const isShort = hasCost && remaining < 0;

  if (hideBalanceLine && !hasCost) {
    return null;
  }

  return (
    <div
      data-testid={testId}
      className={`text-xs font-mono-nums space-y-0.5 min-w-0 break-words ${className}`}
    >
      {!hideBalanceLine && (
        <p
          data-testid={testId ? `${testId}-balance` : undefined}
          className="text-amber-200 min-w-0 break-words"
        >
          {balanceLine}
        </p>
      )}
      {hasCost &&
        (isShort ? (
          <p
            data-testid={testId ? `${testId}-after` : undefined}
            className="text-rose-300 flex flex-wrap items-center gap-1 min-w-0 break-words"
          >
            <AlertTriangle
              className="w-3.5 h-3.5 shrink-0 text-rose-300"
              aria-hidden="true"
            />
            <span>
              {t('walletPayBox.short', {
                amount: Math.abs(remaining).toLocaleString(locale),
              })}
            </span>
          </p>
        ) : (
          <p
            data-testid={testId ? `${testId}-after` : undefined}
            className="text-slate-300 min-w-0 break-words"
          >
            {t('walletPayBox.afterPay', {
              amount: remaining.toLocaleString(locale),
            })}
          </p>
        ))}
    </div>
  );
}
