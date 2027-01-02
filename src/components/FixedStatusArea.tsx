import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { getStatusKey } from '../data/statusEffects';
import {
  formatStatusChipShortValue,
  getCatalogRowForActiveStatus,
  getFirstExpiringTurns,
  getStatusVisualKind,
  sortStatusEffects,
} from '../data/statusIconMap';
import { formatStatusEffectDetail, useI18n } from '../i18n';
import type {
  ActiveStatusEffect,
  CombatUnit,
  IconCatalogModRow,
  Language,
  StatusBadgeLayout,
  StatusChipSizeSetting,
} from '../types/game';
import {
  DEFAULT_STATUS_CHIP_SIZE,
  getFixedStatusAreaHeightPx,
  resolveStatusChipSizeSpec,
  STATUS_AREA_PAD_TOP_PX,
  STATUS_AREA_PAD_X_PX,
  STATUS_ARROW_BADGE_PX,
  STATUS_BADGE_SAFE_PX,
  STATUS_CHIP_COL_GAP_PX,
  STATUS_ROW_GAP_PX,
  STATUS_TURNS_BADGE_OUTSET_PX,
  useIsPhoneWidth,
} from '../utils/statusDisplayPrefs';
import { BottomSheet } from './BottomSheet';
import { CatalogIcon } from './CatalogIcon';
import { StatusChip } from './StatusChip';
import { StatusPills } from './StatusPills';

export { getFixedStatusAreaHeightPx, STATUS_ROW_GAP_PX };

export const CARD_STATUS_FALLBACK_WIDTH_PX = 280;

interface FixedStatusAreaProps {
  statuses: readonly ActiveStatusEffect[];
  rows: number;
  unit?: CombatUnit | null;
  unitTitle?: string;
  badgeLayout?: StatusBadgeLayout;
  chipSize?: StatusChipSizeSetting;
  iconMods?: readonly IconCatalogModRow[] | null;
  showLabels?: boolean;
  /** Default px width when DOM measurement is 0 (e.g. jsdom or initial render) */
  fallbackWidthPx?: number;
  compact?: boolean;
  rootTestId?: string;
  chipTestIdPrefix?: string;
  labelTestIdPrefix?: string;
  overflowTestId?: string;
  emptyTestId?: string;
  /** When true, keeps fixed row height, renders all chips with internal vertical scroll, no "+N" badge, and shows muted centered empty state */
  scrollOverflow?: boolean;
  /** When true, automatically switches into thin internal vertical scroll only when chips exceed `rows` */
  scrollOnOverflow?: boolean;
  /** When true alongside scrollOverflow/scrollOnOverflow, keeps rendering the "+N" overflow mark */
  showOverflowMarkInScroll?: boolean;
  /** One-line pills instead of the fixed chip grid: two groups that wrap, or a single row */
  pills?: 'groups' | 'line';
  className?: string;
}

export function estimateStatusChipWidthPx(
  shortText: string,
  showLabels: boolean,
  compact: boolean,
  chipSize: StatusChipSizeSetting = DEFAULT_STATUS_CHIP_SIZE
): number {
  const spec = resolveStatusChipSizeSpec(compact ? 'bar' : 'sm', chipSize);
  const basePad = spec.padLeftPx + spec.padRightPx + 2;
  if (!showLabels) return spec.boxPx + basePad;
  const textW = Math.max(
    spec.boxPx,
    Math.round(shortText.length * spec.charWidthPx)
  );
  return spec.boxPx + basePad + spec.valueGapPx + textW;
}

export function computeStatusChipSpan(
  chipWidthPx: number,
  containerWidthPx: number
): 1 | 2 {
  const usableW = Math.max(84, containerWidthPx - STATUS_AREA_PAD_X_PX * 2);
  const halfW = Math.floor((usableW - STATUS_CHIP_COL_GAP_PX) / 2);
  return chipWidthPx > halfW ? 2 : 1;
}

export function countStatusChipRows(
  statuses: readonly ActiveStatusEffect[],
  options: {
    lang: Language;
    unit?: CombatUnit | null;
    iconMods?: readonly IconCatalogModRow[] | null;
    showLabels?: boolean;
    compact?: boolean;
    chipSize?: StatusChipSizeSetting;
    containerWidthPx?: number;
  }
): number {
  const {
    lang,
    unit = null,
    iconMods,
    showLabels = true,
    compact = false,
    chipSize = DEFAULT_STATUS_CHIP_SIZE,
    containerWidthPx = CARD_STATUS_FALLBACK_WIDTH_PX,
  } = options;
  if (statuses.length === 0) return 0;

  const sorted = sortStatusEffects(statuses, iconMods);
  let row = 1;
  let col = 0;

  for (const st of sorted) {
    const w = estimateStatusChipWidthPx(
      formatStatusChipShortValue(lang, st, unit, 1, false),
      showLabels,
      compact,
      chipSize
    );
    const span = computeStatusChipSpan(w, containerWidthPx);
    if (span === 2) {
      if (col > 0) {
        row += 1;
      }
      col = 2;
    } else if (col + 1 <= 2) {
      col += 1;
    } else {
      row += 1;
      col = 1;
    }
  }
  return row;
}

interface PackedChipItem {
  status: ActiveStatusEffect;
  span: 1 | 2;
}

function packStatusChips(
  items: ReadonlyArray<{ status: ActiveStatusEffect; span: 1 | 2 }>,
  maxRows: number
): { visible: PackedChipItem[]; overflowCount: number; usedRows: number } {
  if (items.length === 0) return { visible: [], overflowCount: 0, usedRows: 0 };

  const safeRows = Math.max(1, Math.min(5, maxRows));

  const measureFit = (count: number, withOverflow: boolean): number | null => {
    let row = 1;
    let col = 0;

    const placeSpan = (span: 1 | 2): boolean => {
      if (span === 2) {
        if (col > 0) {
          row += 1;
          col = 0;
        }
        if (row > safeRows) return false;
        col = 2;
        return true;
      }
      if (col + 1 <= 2) {
        col += 1;
        return true;
      }
      row += 1;
      if (row > safeRows) return false;
      col = 1;
      return true;
    };

    for (let i = 0; i < count; i += 1) {
      if (!placeSpan(items[i].span)) return null;
    }
    if (withOverflow && !placeSpan(1)) {
      return null;
    }
    return row;
  };

  const fullRows = measureFit(items.length, false);
  if (fullRows !== null) {
    return {
      visible: [...items],
      overflowCount: 0,
      usedRows: fullRows,
    };
  }

  for (let k = items.length - 1; k >= 1; k -= 1) {
    const used = measureFit(k, true);
    if (used !== null) {
      return {
        visible: items.slice(0, k),
        overflowCount: items.length - k,
        usedRows: used,
      };
    }
  }

  return {
    visible: [],
    overflowCount: items.length,
    usedRows: 1,
  };
}

export function FixedStatusArea({
  statuses,
  rows,
  unit = null,
  unitTitle,
  badgeLayout = 'B',
  chipSize = DEFAULT_STATUS_CHIP_SIZE,
  iconMods,
  showLabels = true,
  fallbackWidthPx = CARD_STATUS_FALLBACK_WIDTH_PX,
  compact = false,
  rootTestId,
  chipTestIdPrefix,
  labelTestIdPrefix,
  overflowTestId,
  emptyTestId,
  scrollOverflow = false,
  scrollOnOverflow = false,
  showOverflowMarkInScroll = false,
  pills,
  className = '',
}: FixedStatusAreaProps) {
  const { lang, t } = useI18n();
  const isPhone = useIsPhoneWidth();
  const areaRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(fallbackWidthPx);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const syncWidth = () => {
      if (el.clientWidth > 0) {
        setMeasuredWidth(el.clientWidth);
      }
    };
    syncWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
  }, []);

  useEffect(() => {
    if (!detailOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDetailOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailOpen]);

  const sorted = useMemo(
    () => sortStatusEffects(statuses, iconMods),
    [statuses, iconMods]
  );

  const chipSpec = resolveStatusChipSizeSpec(
    compact ? 'bar' : 'sm',
    chipSize
  );

  const measuredItems = useMemo((): PackedChipItem[] => {
    const widthToUse = measuredWidth > 0 ? measuredWidth : fallbackWidthPx;
    return sorted.map((st) => {
      const w = estimateStatusChipWidthPx(
        formatStatusChipShortValue(lang, st, unit, 1, false),
        showLabels,
        compact,
        chipSize
      );
      return {
        status: st,
        span: computeStatusChipSpan(w, widthToUse),
      };
    });
  }, [sorted, lang, unit, showLabels, compact, chipSize, measuredWidth, fallbackWidthPx]);

  const packed = useMemo(
    () => packStatusChips(measuredItems, rows),
    [measuredItems, rows]
  );

  const effectiveRows = Math.max(0, Math.min(5, Math.round(rows)));
  const heightPx = getFixedStatusAreaHeightPx(effectiveRows, compact, chipSize);
  const effectiveScrollOverflow =
    scrollOverflow || (scrollOnOverflow && packed.overflowCount > 0);
  const visibleItems = effectiveScrollOverflow ? measuredItems : packed.visible;
  const overflowCount = effectiveScrollOverflow
    ? showOverflowMarkInScroll
      ? packed.overflowCount
      : 0
    : packed.overflowCount;

  const openDetails = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    setDetailOpen(true);
  };

  const renderDetailList = () => {
    if (sorted.length === 0) {
      return (
        <div
          data-testid="status-area-detail-empty"
          className="rounded-lg border border-slate-800 bg-[#080D16] px-3 py-2.5 text-xs text-slate-400"
        >
          {t('statusUi.popoverEmpty')}
        </div>
      );
    }

    const typeCounts = new Map<string, number>();
    return (
      <div className="space-y-2">
        {sorted.map((st) => {
          const stKey = getStatusKey(st);
          const occ = typeCounts.get(stKey) ?? 0;
          typeCounts.set(stKey, occ + 1);
          const catalogRow = getCatalogRowForActiveStatus(st, iconMods);
          const visualKind = getStatusVisualKind(st, catalogRow);
          const detail = formatStatusEffectDetail(lang, st, unit);
          const shortVal = formatStatusChipShortValue(lang, st, unit, 1, false);
          const turns = getFirstExpiringTurns(st, undefined, false);
          const stackCount =
            Number.isFinite(st.stacks) && (st.stacks as number) >= 1
              ? Math.floor(st.stacks as number)
              : 1;

          return (
            <div
              key={`${stKey}-${occ}`}
              data-testid={`status-detail-item-${stKey}`}
              className={`rounded-lg border pl-4 pr-3 py-2.5 flex items-start gap-2.5 ${
                visualKind === 'debuff'
                  ? 'border-red-500/40 bg-red-950/20'
                  : visualKind === 'buff'
                  ? 'border-emerald-500/40 bg-emerald-950/20'
                  : 'border-slate-700/80 bg-slate-900/70'
              }`}
            >
              <div className="pt-0.5 shrink-0">
                <CatalogIcon
                  row={catalogRow}
                  fallbackStatusType={st.type}
                  kindOverride={visualKind}
                  size="md"
                  badgeLayout={badgeLayout}
                  turnsLeft={turns}
                  stacks={1}
                  allowStack={false}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-100 truncate">
                    {detail.label}
                  </span>
                  <span className="text-[11px] font-mono-nums text-slate-300 shrink-0">
                    {turns !== null
                      ? t('statusUi.turnsLabel', { turns })
                      : t('statusUi.turnsInfinite')}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 leading-snug">
                  {detail.fullText}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-nums text-slate-400">
                  <span>
                    {t('statusUi.valueLabel')}:{' '}
                    <strong className="text-slate-200">{shortVal}</strong>
                  </span>
                  <span>
                    {t('statusUi.stacksLabel')}: <strong className="text-slate-200">{stackCount}</strong>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (effectiveRows <= 0) {
    return null;
  }

  return (
    <>
      <div
        ref={areaRef}
        data-testid={rootTestId}
        data-status-area-rows={effectiveRows}
        data-status-count={sorted.length}
        data-status-grid-cols="2"
        data-chip-size-setting={chipSize}
        role="button"
        tabIndex={0}
        aria-label={t('statusUi.popoverTitle')}
        onClick={openDetails}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setDetailOpen(true);
          }
        }}
        style={pills ? undefined : {
          height: `${heightPx}px`,
          minHeight: `${heightPx}px`,
          maxHeight: `${heightPx}px`,
          rowGap: `${STATUS_ROW_GAP_PX}px`,
          columnGap: `${STATUS_CHIP_COL_GAP_PX}px`,
          paddingLeft: `${
            effectiveScrollOverflow
              ? STATUS_AREA_PAD_X_PX + STATUS_BADGE_SAFE_PX
              : STATUS_AREA_PAD_X_PX
          }px`,
          paddingRight: `${
            effectiveScrollOverflow
              ? STATUS_AREA_PAD_X_PX + STATUS_BADGE_SAFE_PX
              : STATUS_AREA_PAD_X_PX
          }px`,
          paddingTop: `${
            compact
              ? STATUS_AREA_PAD_TOP_PX
              : effectiveScrollOverflow
              ? sorted.length > 0
                ? STATUS_AREA_PAD_TOP_PX + STATUS_BADGE_SAFE_PX
                : STATUS_BADGE_SAFE_PX
              : STATUS_BADGE_SAFE_PX
          }px`,
          paddingBottom: `${
            compact
              ? 0
              : effectiveScrollOverflow
              ? sorted.length > 0
                ? Math.max(
                    STATUS_BADGE_SAFE_PX,
                    STATUS_TURNS_BADGE_OUTSET_PX +
                      Math.ceil(STATUS_ARROW_BADGE_PX / 2) +
                      1
                  )
                : STATUS_BADGE_SAFE_PX
              : STATUS_BADGE_SAFE_PX
          }px`,
        }}
        className={pills ? `w-full min-w-0 rounded cursor-pointer hover:bg-slate-800/30 ${
          pills === 'groups'
            ? 'flex-1 min-h-0 pt-1 overflow-y-auto overflow-x-hidden tactical-scroll tactical-scroll-thin'
            : ''
        } ${className}` : `w-full min-w-0 ${
          scrollOverflow && sorted.length === 0
            ? 'flex items-center justify-center'
            : 'grid grid-cols-2 content-start items-start'
        } ${
          effectiveScrollOverflow
            ? 'overflow-y-auto overflow-x-hidden tactical-scroll tactical-scroll-thin'
            : 'overflow-x-hidden overflow-y-visible'
        } rounded cursor-pointer hover:bg-slate-800/30 transition-colors ${className}`}
      >
        {pills && unit ? (
          <StatusPills
            statuses={statuses}
            unit={unit}
            iconMods={iconMods}
            singleLine={pills === 'line'}
            testId={rootTestId && `${rootTestId}-pills`}
            pillTestId={chipTestIdPrefix}
            emptyTestId={emptyTestId}
          />
        ) : scrollOverflow && sorted.length === 0 ? (
          <div
            data-testid={emptyTestId}
            className="w-full h-full flex items-center justify-center text-center text-[12px] text-slate-400 select-none"
          >
            {t('statusUi.areaEmpty')}
          </div>
        ) : (
          (() => {
            const chipCounts = new Map<string, number>();
            return visibleItems.map((item, idx) => {
              const st = item.status;
              const occ = chipCounts.get(st.type) ?? 0;
              chipCounts.set(st.type, occ + 1);
              return (
                <StatusChip
                  key={`${st.type}-${occ}`}
                  status={st}
                  lang={lang}
                  unit={unit}
                  badgeLayout={badgeLayout}
                  size={compact ? 'bar' : 'sm'}
                  chipSize={chipSize}
                  gridSpan={item.span}
                  iconMods={iconMods}
                  showLabel={showLabels}
                  allowStack={false}
                  stacks={1}
                  testId={chipTestIdPrefix ? `${chipTestIdPrefix}-${idx}` : undefined}
                  labelTestId={
                    labelTestIdPrefix ? `${labelTestIdPrefix}-${idx}` : undefined
                  }
                />
              );
            });
          })()
        )}

        {!pills && overflowCount > 0 && (
          <span
            data-testid={overflowTestId}
            style={{
              height: `${chipSpec.boxPx}px`,
              fontSize: `${chipSpec.valueFontPx}px`,
              gridColumn: 'span 1 / span 1',
              justifySelf: 'start',
            }}
            className="inline-flex items-center justify-center px-1.5 rounded border border-slate-600/80 bg-slate-900 font-mono-nums font-bold text-slate-200 shrink-0"
          >
            +{overflowCount}
          </span>
        )}
      </div>

      {/* Responsive full effect list: BottomSheet on phone <= 640px, Popover Modal on desktop > 640px (portaled to document.body to escape card transforms/overflow) */}
      {(() => {
        const modalNode = isPhone ? (
          <BottomSheet
            key="status-area-phone-sheet"
            open={detailOpen}
            onClose={() => setDetailOpen(false)}
            title={
              unitTitle
                ? `${unitTitle} — ${t('statusUi.popoverTitle')}`
                : t('statusUi.popoverTitle')
            }
          >
            <div
              data-testid="status-area-sheet-body"
              onClick={(e) => e.stopPropagation()}
            >
              {renderDetailList()}
            </div>
          </BottomSheet>
        ) : detailOpen ? (
          <div
            key="status-area-popover-backdrop"
            data-testid="status-area-popover-backdrop"
            onClick={(e) => {
              e.stopPropagation();
              setDetailOpen(false);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          >
            <div
              key="status-area-popover"
              role="dialog"
              aria-modal="true"
              data-testid="status-area-popover"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[80vh] flex flex-col rounded-xl border border-slate-700 bg-[#0A101B] text-slate-100 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0E1624] flex items-center justify-between gap-2 shrink-0">
                <span className="font-display text-sm font-bold text-slate-100 truncate">
                  {unitTitle
                    ? `${unitTitle} — ${t('statusUi.popoverTitle')}`
                    : t('statusUi.popoverTitle')}
                </span>
                <button
                  type="button"
                  data-testid="status-area-popover-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailOpen(false);
                  }}
                  aria-label={t('common.close')}
                  className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 overflow-y-auto tactical-scroll">
                {renderDetailList()}
              </div>
            </div>
          </div>
        ) : null;

        if (!modalNode) return null;
        return typeof document !== 'undefined'
          ? createPortal(modalNode, document.body)
          : modalNode;
      })()}
    </>
  );
}
