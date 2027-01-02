import { useState, type PointerEvent, type RefObject } from 'react';
import { useI18n } from '../i18n';

const KEY = 'dreamAce.battleRightPct.v1';
const DEFAULT_PCT = 35;
const MIN_PCT = 18;
const MAX_PCT = 55;
const clamp = (pct: number) => Math.min(MAX_PCT, Math.max(MIN_PCT, pct));

/** Width of the right battle column, in percent of the screen. Kept in this browser. */
export function useBattleRightPct() {
  const [pct, setPct] = useState(() => {
    try {
      return clamp(Number(window.localStorage.getItem(KEY)) || DEFAULT_PCT);
    } catch {
      return DEFAULT_PCT;
    }
  });
  const save = (next: number) => {
    setPct(clamp(next));
    try {
      window.localStorage.setItem(KEY, String(clamp(next)));
    } catch {
      // Private mode: lasts until the page is reloaded
    }
  };
  return [pct, save] as const;
}

/** Bar between the field and the right column. Drag it, use the arrow keys, double-click to reset. */
export function BattleSplitHandle({
  boxRef,
  pct,
  onChange,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  pct: number;
  onChange: (pct: number) => void;
}) {
  const { t } = useI18n();
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    onChange(((box.right - e.clientX) / box.width) * 100);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={MIN_PCT}
      aria-valuemax={MAX_PCT}
      aria-label={t('battle.splitHandle')}
      title={t('battle.splitHandle')}
      data-testid="battle-split-handle"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={drag}
      onDoubleClick={() => onChange(DEFAULT_PCT)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onChange(pct + 2);
        if (e.key === 'ArrowRight') onChange(pct - 2);
      }}
      className="group w-3 h-full flex items-center justify-center cursor-col-resize touch-none select-none"
    >
      <span className="w-1 h-16 rounded-full bg-slate-600 group-hover:bg-sky-400 group-focus-visible:bg-sky-400 transition-colors" />
    </div>
  );
}
