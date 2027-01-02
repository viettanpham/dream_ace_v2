import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatStatusChipShortValue,
  getCatalogRowForActiveStatus,
  getFirstExpiringTurns,
  getStatusVisualKind,
  sortStatusEffects,
} from '../data/statusIconMap';
import { formatStatusEffectDetail, useI18n } from '../i18n';
import type { ActiveStatusEffect, CombatUnit, IconCatalogModRow } from '../types/game';
import { CatalogIcon } from './CatalogIcon';

const KIND = {
  buff: { mark: '▲', cls: 'border-emerald-500/45 bg-emerald-950/40 text-emerald-100', tone: 'text-emerald-400' },
  debuff: { mark: '▼', cls: 'border-red-500/45 bg-red-950/40 text-red-100', tone: 'text-red-400' },
  normal: { mark: '', cls: 'border-slate-600/60 bg-slate-900/75 text-slate-200', tone: 'text-slate-400' },
};

interface StatusPillsProps {
  statuses: readonly ActiveStatusEffect[];
  unit: CombatUnit;
  iconMods?: readonly IconCatalogModRow[] | null;
  /** One row that ends with "+n", instead of two groups that wrap. */
  singleLine?: boolean;
  testId?: string;
  pillTestId?: string;
  emptyTestId?: string;
}

/** Buffs and debuffs as one-line pills: mark, value, turns left. Nothing is cut in half. */
export function StatusPills({
  statuses,
  unit,
  iconMods,
  singleLine,
  testId,
  pillTestId,
  emptyTestId,
}: StatusPillsProps) {
  const { lang, t } = useI18n();
  const rowRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = rowRef.current;
    if (!singleLine || !el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [singleLine]);

  const pills = useMemo(
    () =>
      sortStatusEffects(statuses, iconMods).map((status, i) => {
        const row = getCatalogRowForActiveStatus(status, iconMods);
        const turns = getFirstExpiringTurns(status, undefined, false);
        const detail = formatStatusEffectDetail(lang, status, unit);
        return {
          index: i,
          key: `${status.registryId ?? status.type}-${i}`,
          type: status.type,
          row,
          kind: getStatusVisualKind(status, row),
          value: formatStatusChipShortValue(lang, status, unit, 1, false),
          // 50 turns or more means: for the whole battle
          turns: turns !== null && turns > 0 && turns < 50 ? turns : null,
          title: `${detail.label}: ${detail.fullText}`,
        };
      }),
    [statuses, unit, iconMods, lang]
  );

  const pill = (p: (typeof pills)[number]) => (
    <span
      key={p.key}
      title={p.title}
      data-testid={pillTestId ? `${pillTestId}-${p.index}` : testId && `${testId}-pill`}
      data-status-type={p.type}
      data-status-kind={p.kind}
      className={`h-[22px] inline-flex items-center gap-1 ${singleLine ? 'pl-1' : 'pl-0.5'} pr-1.5 rounded border text-[11px] font-mono-nums font-semibold leading-none whitespace-nowrap shrink-0 max-w-full ${KIND[p.kind].cls}`}
    >
      {!singleLine && (
        <CatalogIcon
          row={p.row}
          fallbackStatusType={p.type}
          kindOverride={p.kind}
          size="xs"
          showBadges={false}
          showArrowBadge={false}
        />
      )}
      {KIND[p.kind].mark && (
        <span className={`text-[9px] ${KIND[p.kind].tone}`} aria-hidden="true">
          {KIND[p.kind].mark}
        </span>
      )}
      <span className="truncate">{p.value}</span>
      {p.turns !== null && (
        <span className="text-amber-200/90 font-normal">
          {singleLine ? `(${p.turns})` : `· ${t('statusUi.turnsShort', { turns: p.turns })}`}
        </span>
      )}
    </span>
  );

  if (singleLine) {
    // About 7px per letter, plus mark, turns, borders and the gap
    const sizes = pills.map((p) => p.value.length * 7 + (p.turns !== null ? 58 : 32));
    let fit = pills.length;
    if (width > 0) {
      const room = (n: number) =>
        sizes.slice(0, n).reduce((a, b) => a + b, 0) + (n < pills.length ? 36 : 0);
      while (fit > 1 && room(fit) > width) fit -= 1;
    }
    return (
      <div
        ref={rowRef}
        data-testid={testId}
        className="flex-1 min-w-0 h-[24px] flex items-center gap-1 overflow-hidden"
      >
        {pills.slice(0, fit).map(pill)}
        {fit < pills.length && (
          <span className="h-[22px] px-1.5 inline-flex items-center rounded border border-slate-600/80 bg-slate-900 font-mono-nums text-[11px] font-bold text-slate-200 shrink-0">
            +{pills.length - fit}
          </span>
        )}
      </div>
    );
  }

  if (pills.length === 0) {
    return (
      <p data-testid={emptyTestId} className="text-center text-[12px] text-slate-400">
        {t('statusUi.areaEmpty')}
      </p>
    );
  }
  const down = pills.filter((p) => p.kind === 'debuff');
  const up = pills.filter((p) => p.kind !== 'debuff');
  return (
    <div data-testid={testId} className="space-y-1.5 min-w-0">
      {(
        [
          ['buff', up],
          ['debuff', down],
        ] as const
      )
        .filter(([, list]) => list.length > 0)
        .map(([kind, list]) => (
          <div key={kind} className="flex items-start gap-2 min-w-0">
            <span
              className={`w-[58px] shrink-0 h-[22px] inline-flex items-center text-[11px] font-semibold ${KIND[kind].tone}`}
            >
              {t(`statusUi.group.${kind}`, { n: list.length })}
            </span>
            <div className="flex-1 min-w-0 flex flex-wrap gap-1">{list.map(pill)}</div>
          </div>
        ))}
    </div>
  );
}
