import '../data/statusEffects';
import {
  formatStatusChipShortValue,
  getCatalogRowForActiveStatus,
  getFirstExpiringTurns,
  getStatusVisualKind,
} from '../data/statusIconMap';
import { formatStatusEffectDetail, getStatusDesc, translate } from '../i18n';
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
  resolveStatusChipSizeSpec,
} from '../utils/statusDisplayPrefs';
import { CatalogIcon, type CatalogIconSize } from './CatalogIcon';

export interface StatusChipProps {
  status: ActiveStatusEffect;
  lang: Language;
  unit?: CombatUnit | null;
  badgeLayout?: StatusBadgeLayout;
  iconMods?: readonly IconCatalogModRow[] | null;
  size?: CatalogIconSize;
  chipSize?: StatusChipSizeSetting;
  showLabel?: boolean;
  /** Engine currently does not add additive stacks; pass true only when stacked data is supplied */
  allowStack?: boolean;
  stacks?: number;
  stackTurns?: readonly number[];
  testId?: string;
  labelTestId?: string;
  gridSpan?: 1 | 2;
  className?: string;
}

/**
 * Shared compact StatusChip:
 * - Renders catalog icon (or neutral Lucide fallback for allowlisted unmapped statuses)
 * - Shows short value text ONLY (e.g. "+30% ST", "+184 HP/lượt") — NO effect name, NO "(N lượt)"
 * - Respects badgeLayout (A/B) for arrow + turns corner placement
 * - Shows yellow "x2" stack badge ONLY when allowStack === true && stacks >= 2
 */
export function StatusChip({
  status,
  lang,
  unit = null,
  badgeLayout = 'B',
  iconMods,
  size = 'sm',
  chipSize = DEFAULT_STATUS_CHIP_SIZE,
  showLabel = true,
  allowStack = false,
  stacks = 1,
  stackTurns,
  testId,
  labelTestId,
  gridSpan,
  className = '',
}: StatusChipProps) {
  const catalogRow = getCatalogRowForActiveStatus(status, iconMods);
  const visualKind = getStatusVisualKind(status, catalogRow);
  const shortValue = formatStatusChipShortValue(
    lang,
    status,
    unit,
    stacks,
    allowStack
  );
  const turnsLeft = getFirstExpiringTurns(status, stackTurns, allowStack);
  const fullDetail = formatStatusEffectDetail(lang, status, unit);
  const effectiveStacks =
    Number.isFinite(status.stacks) && (status.stacks as number) >= 2
      ? Math.floor(status.stacks as number)
      : allowStack && Number.isFinite(stacks) && stacks >= 2
      ? Math.floor(stacks)
      : 1;
  const turnsText =
    turnsLeft !== null
      ? translate(lang, 'statusUi.turnsLabel', { turns: turnsLeft })
      : translate(lang, 'statusUi.turnsInfinite');
  const stacksText = `${translate(lang, 'statusUi.stacksLabel')}: x${effectiveStacks}`;
  const nameAndValue = fullDetail.valueText
    ? `${fullDetail.label}: ${fullDetail.valueText}`
    : fullDetail.label;
  const extraDesc =
    status.type === 'shield_break' || status.type === 'shield_cracked'
      ? ` · ${getStatusDesc(lang, status.type, turnsLeft ?? 1)}`
      : '';
  const accessibleSummary = `${nameAndValue} · ${turnsText} · ${stacksText}${extraDesc}`;

  const isMini = size === 'xs';
  const spec = resolveStatusChipSizeSpec(size, chipSize);
  const framePx = spec.boxPx;

  const chipTintClass =
    visualKind === 'debuff'
      ? 'border-red-500/45 bg-red-950/35 text-red-100'
      : visualKind === 'buff'
      ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-100'
      : 'border-slate-600/60 bg-slate-900/75 text-slate-200';

  const gridStyle =
    gridSpan === 2
      ? { gridColumn: '1 / -1', justifySelf: 'start' as const }
      : gridSpan === 1
      ? { gridColumn: 'span 1 / span 1', justifySelf: 'start' as const }
      : {};

  const chipStyle = isMini
    ? gridSpan
      ? gridStyle
      : undefined
    : {
        paddingLeft: `${spec.padLeftPx}px`,
        paddingRight: `${spec.padRightPx}px`,
        paddingTop: 0,
        paddingBottom: 0,
        gap: `${spec.valueGapPx}px`,
        fontSize: `${spec.valueFontPx}px`,
        ...gridStyle,
      };

  return (
    <span
      data-testid={testId}
      data-status-type={status.type}
      data-status-kind={visualKind}
      data-badge-layout={badgeLayout}
      data-chip-size={size}
      data-chip-size-setting={chipSize}
      data-chip-frame-px={framePx}
      data-chip-font-px={spec.valueFontPx}
      data-chip-span={gridSpan}
      title={accessibleSummary}
      aria-label={accessibleSummary}
      style={chipStyle}
      className={`inline-flex items-center max-w-full min-w-0 rounded-md border font-mono-nums leading-none shrink-0 ${
        isMini
          ? 'gap-1.5 pl-0.5 pr-1.5 py-0.5 text-[10px] font-semibold'
          : 'font-bold'
      } ${chipTintClass} ${className}`}
    >
      <CatalogIcon
        row={catalogRow}
        fallbackStatusType={status.type}
        kindOverride={visualKind}
        size={size}
        chipSize={chipSize}
        badgeLayout={badgeLayout}
        turnsLeft={turnsLeft}
        stacks={
          status.registryId === 'BOSS_STUN_RESIST'
            ? status.stacks ?? 1
            : stacks
        }
        allowStack={
          status.registryId === 'BOSS_STUN_RESIST' ? true : allowStack
        }
      />
      {showLabel && (
        <span
          data-testid={labelTestId}
          className="truncate whitespace-nowrap leading-none min-w-0"
        >
          {shortValue}
        </span>
      )}
    </span>
  );
}
