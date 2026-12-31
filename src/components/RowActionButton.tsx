import React from 'react';

export interface RowActionButtonProps {
  label: string;
  sub?: string;
  tone: 'primary' | 'secondary' | 'wp';
  blocked?: boolean;
  onClick: () => void;
  onBlockedClick?: () => void;
  testId?: string;
  className?: string;
}

const TONE_CLASSES: Record<RowActionButtonProps['tone'], string> = {
  primary:
    'border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30 active:bg-amber-500/35 focus-visible:ring-amber-400',
  secondary:
    'border-sky-400/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 active:bg-sky-500/30 focus-visible:ring-sky-400',
  wp: 'border-violet-400/60 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30 active:bg-violet-500/35 focus-visible:ring-violet-400',
};

const BLOCKED_CLASSES =
  'border-slate-700/80 bg-slate-900/70 text-slate-400 hover:bg-slate-800/70 cursor-pointer focus-visible:ring-slate-400';

/**
 * Shared inline action button for compact catalog/shop/skill rows.
 * Two lines: bold action label and smaller price or blocking reason.
 * When blocked, renders aria-disabled="true" with muted styling; tapping
 * invokes onBlockedClick (typically opening the detail dialog) and never
 * triggers the primary action.
 */
export const RowActionButton: React.FC<RowActionButtonProps> = ({
  label,
  sub,
  tone,
  blocked = false,
  onClick,
  onBlockedClick,
  testId,
  className = '',
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (blocked) {
      onBlockedClick?.();
      return;
    }
    onClick();
  };

  return (
    <button
      type="button"
      data-testid={testId}
      aria-disabled={blocked ? 'true' : undefined}
      onClick={handleClick}
      className={`min-h-[44px] min-w-[92px] shrink-0 rounded-lg border px-2.5 py-1.5 flex flex-col items-center justify-center text-center leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0B121D] ${
        blocked ? BLOCKED_CLASSES : TONE_CLASSES[tone]
      } ${className}`}
    >
      <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
        {label}
      </span>
      {sub && (
        <span
          className={`mt-0.5 text-[10px] leading-tight whitespace-nowrap ${
            blocked ? 'text-amber-200/80' : 'opacity-85'
          }`}
        >
          {sub}
        </span>
      )}
    </button>
  );
};
