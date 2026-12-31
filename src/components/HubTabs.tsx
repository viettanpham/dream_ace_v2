import { Info } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export interface HubTabItem {
  id: string;
  label: string;
  active: boolean;
  disabled?: boolean;
  title?: string;
  testId?: string;
  onClick: () => void;
  badge?: ReactNode;
  icon?: ReactNode;
}

export interface HubTabsProps {
  testId: string;
  ariaLabel: string;
  items: readonly HubTabItem[];
  help?: {
    open: boolean;
    onToggle: () => void;
    btnTestId: string;
    ariaLabel: string;
    text?: string;
    textTestId?: string;
  };
  rightSlot?: ReactNode;
}

export function HubTabs({
  testId,
  ariaLabel,
  items,
  help,
  rightSlot,
}: HubTabsProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = activeRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'auto', inline: 'nearest', block: 'nearest' });
    }
  }, [items]);

  return (
    <div
      data-testid={testId}
      className="shrink-0 border-b border-slate-800/90 bg-[#0A0F1A]/95 px-2.5 sm:px-4 py-1.5 space-y-1.5 min-w-0"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex flex-1 min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {items.map((item) => (
            <button
              key={item.id}
              ref={item.active ? activeRef : undefined}
              type="button"
              role="tab"
              aria-selected={item.active}
              disabled={item.disabled}
              title={item.title}
              data-testid={item.testId}
              onClick={() => {
                if (item.disabled) return;
                item.onClick();
              }}
              className={`min-h-[44px] md:min-h-[36px] px-3 py-1 rounded border text-xs sm:text-sm whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors ${
                item.disabled
                  ? 'opacity-45 cursor-not-allowed border-slate-800 bg-slate-950/50 text-slate-500 font-normal'
                  : item.active
                  ? 'cursor-pointer border-amber-400/80 bg-amber-500/12 text-amber-200 font-bold'
                  : 'cursor-pointer border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-slate-300 hover:text-slate-100 font-medium'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge}
            </button>
          ))}
        </div>

        {rightSlot && (
          <div className="flex items-center gap-1.5 shrink-0">{rightSlot}</div>
        )}

        {help && (
          <button
            type="button"
            data-testid={help.btnTestId}
            aria-expanded={help.open}
            aria-label={help.ariaLabel}
            onClick={help.onToggle}
            className={`min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-full border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              help.open
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Info className="w-4 h-4" />
          </button>
        )}
      </div>

      {help && help.open && help.text && (
        <p
          data-testid={help.textTestId}
          className="text-xs text-slate-300 rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 leading-snug"
        >
          {help.text}
        </p>
      )}
    </div>
  );
}
