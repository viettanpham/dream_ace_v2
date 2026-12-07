import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Language } from '../types/game';
import type { BattleEventRow } from '../utils/eventUi';

export interface BattleEventStripProps {
  rows: readonly BattleEventRow[];
  compact?: boolean;
  singleLine?: boolean;
  lang?: Language;
  className?: string;
}

export function BattleEventStrip({
  rows,
  compact = false,
  singleLine = false,
  lang = 'vi',
  className = '',
}: BattleEventStripProps) {
  const [openTarget, setOpenTarget] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openTarget) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenTarget(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenTarget(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openTarget]);

  if (rows.length === 0) {
    return null;
  }

  const popoverRows =
    openTarget === '__all__'
      ? rows
      : rows.filter((r) => r.id === openTarget);

  const hasEnemyTone = rows.some((r) => r.tone === 'enemy');
  const compactToneClass = hasEnemyTone
    ? 'border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
    : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25';

  return (
    <div
      ref={rootRef}
      data-testid="battle-event-strip"
      className={`relative min-w-0 max-w-full ${className}`}
    >
      <div
        className={
          singleLine
            ? 'h-[28px] max-h-[28px] flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar min-w-0'
            : 'flex items-center flex-wrap gap-1.5 min-w-0'
        }
      >
        {compact ? (
          <button
            type="button"
            data-testid="battle-event-compact-chip"
            aria-expanded={openTarget === '__all__'}
            onClick={() =>
              setOpenTarget((prev) => (prev === '__all__' ? null : '__all__'))
            }
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              singleLine ? 'h-[24px] leading-none' : 'min-h-[24px]'
            } ${compactToneClass}`}
          >
            <span
              className="material-symbols-outlined text-[13px] leading-none shrink-0"
              style={{ color: rows[0].icon.color }}
              aria-hidden="true"
            >
              {rows[0].icon.symbol}
            </span>
            <span>
              {lang === 'vi'
                ? `${rows.length} sự kiện`
                : `${rows.length} ${rows.length === 1 ? 'event' : 'events'}`}
            </span>
          </button>
        ) : (
          rows.map((row) => {
            const toneClass =
              row.tone === 'ally'
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25';
            const isOpen = openTarget === row.id;
            return (
              <button
                key={row.id}
                type="button"
                data-testid={`battle-event-chip-${row.id}`}
                data-tone={row.tone}
                aria-expanded={isOpen}
                onClick={() =>
                  setOpenTarget((prev) => (prev === row.id ? null : row.id))
                }
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold cursor-pointer max-w-full transition-colors ${
                  singleLine
                    ? 'h-[24px] leading-none whitespace-nowrap shrink-0'
                    : 'min-h-[24px] flex-wrap sm:flex-nowrap'
                } ${toneClass}`}
              >
                <span
                  className="material-symbols-outlined text-[13px] leading-none shrink-0"
                  style={{ color: row.icon.color }}
                  aria-hidden="true"
                >
                  {row.icon.symbol}
                </span>
                <span className="truncate">{row.name}</span>
                <span className="opacity-70 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-nums truncate">{row.phrase}</span>
              </button>
            );
          })
        )}
      </div>

      {openTarget && popoverRows.length > 0 && (
        <div
          role="dialog"
          data-testid="battle-event-popover"
          className="absolute left-0 top-full mt-1 z-50 w-[min(320px,calc(100vw-24px))] rounded-lg border border-slate-700 bg-[#0B1220] p-2.5 shadow-2xl text-xs text-slate-200 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {lang === 'vi' ? 'Sự kiện đang áp dụng' : 'Active Battle Events'}
            </span>
            <button
              type="button"
              data-testid="battle-event-popover-close"
              onClick={() => setOpenTarget(null)}
              aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
              className="p-0.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 max-h-[240px] overflow-y-auto tactical-scroll">
            {popoverRows.map((row) => (
              <div
                key={row.id}
                data-testid={`battle-event-popover-item-${row.id}`}
                className="space-y-0.5 rounded border border-slate-800/80 bg-slate-900/60 p-2"
              >
                <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                  <span
                    className="material-symbols-outlined text-[14px] leading-none shrink-0"
                    style={{ color: row.icon.color }}
                    aria-hidden="true"
                  >
                    {row.icon.symbol}
                  </span>
                  <span className="truncate">{row.name}</span>
                </div>
                {row.description && (
                  <p className="text-xs text-slate-400 leading-snug">
                    {row.description}
                  </p>
                )}
                <div
                  className={`text-xs font-mono-nums font-semibold ${
                    row.tone === 'ally' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {row.phrase}
                </div>
                {row.remainingText && (
                  <div className="text-xs text-slate-400">
                    {row.remainingText}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
