import type { BaseBuffViewRow } from '../../engine/baseBuffs';
import type { AreaEffectView } from '../../engine/worldFx';
import { useI18n } from '../../i18n';

export interface BaseBuffListProps {
  rows: BaseBuffViewRow[];
  areaEffects?: AreaEffectView[];
  showReason?: boolean;
  compact?: boolean;
  emptyLabel?: string | boolean;
  testId?: string;
}

export function BaseBuffList({
  rows,
  areaEffects = [],
  showReason = false,
  compact = false,
  emptyLabel = false,
  testId = 'base-buff-list',
}: BaseBuffListProps) {
  const { t } = useI18n();
  const defaultEmpty = t('baseBuffs.empty');

  if (rows.length === 0 && areaEffects.length === 0) {
    if (!emptyLabel) return null;
    const text = typeof emptyLabel === 'string' ? emptyLabel : defaultEmpty;
    return (
      <div
        data-testid={`${testId}-empty`}
        className="text-xs text-slate-400 leading-snug break-words"
      >
        {text}
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      className={`${compact ? 'space-y-1' : 'space-y-1.5'} min-w-0`}
    >
      {rows.map((row) => {
        const titleLine = row.effectText
          ? `[${row.name} R${row.rank}] ${row.effectText}`
          : `[${row.name} R${row.rank}]`;

        return (
          <div
            key={row.id}
            data-testid={`${testId}-row-${row.id}`}
            className={`rounded border border-slate-800/90 bg-slate-950/70 text-slate-200 min-w-0 ${
              compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
            }`}
          >
            <div className="flex items-start gap-1.5 min-w-0 text-xs leading-snug">
              <span
                className="material-symbols-outlined text-[15px] leading-none text-slate-300 select-none shrink-0 mt-0.5"
                aria-hidden="true"
              >
                {row.icon || 'bolt'}
              </span>
              <span className="min-w-0 break-words whitespace-normal font-medium text-slate-200">
                {titleLine}
              </span>
            </div>
            {showReason && row.reasonText && (
              <div
                data-testid={`${testId}-reason-${row.id}`}
                className="mt-0.5 pl-5 text-[11px] text-slate-400 leading-snug break-words whitespace-normal"
              >
                ↳ {row.reasonText}
              </div>
            )}
          </div>
        );
      })}
      {areaEffects.map((fx) => (
        <div
          key={fx.id}
          data-testid={`${testId}-worldfx-${fx.fxId}`}
          className={`rounded border border-cyan-800/70 bg-cyan-950/30 text-cyan-100 min-w-0 ${
            compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
          }`}
        >
          <div className="flex items-start gap-1.5 min-w-0 text-xs leading-snug">
            <span
              className="material-symbols-outlined text-[15px] leading-none text-cyan-300 select-none shrink-0 mt-0.5"
              aria-hidden="true"
            >
              cyclone
            </span>
            <span className="min-w-0 break-words whitespace-normal font-medium text-cyan-100">
              {fx.summaryLine}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface BaseBuffChipProps {
  row: BaseBuffViewRow;
  onClick?: () => void;
  testId?: string;
}

export function BaseBuffChip({ row, onClick, testId }: BaseBuffChipProps) {
  const inner = (
    <>
      <span
        className="material-symbols-outlined text-[13px] leading-none text-slate-300 select-none shrink-0"
        aria-hidden="true"
      >
        {row.icon || 'bolt'}
      </span>
      <span className="truncate">
        {row.name} R{row.rank}
      </span>
    </>
  );

  const cls =
    'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-700/80 bg-slate-950/80 text-slate-200 text-[11px] font-medium max-w-full min-w-0';

  if (onClick) {
    return (
      <button
        type="button"
        data-testid={testId}
        onClick={onClick}
        className={`${cls} hover:border-slate-500 cursor-pointer`}
      >
        {inner}
      </button>
    );
  }

  return (
    <span data-testid={testId} className={cls}>
      {inner}
    </span>
  );
}
