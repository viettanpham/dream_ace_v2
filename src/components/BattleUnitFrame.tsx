import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Lock } from 'lucide-react';
import { getStatusEntry, isDebuffType } from '../data/statusEffects';
import {
  DEFAULT_FRAME_FX_FONT_SCALE_PCT,
  sanitizeFrameFxFontScalePct,
} from '../engine/migration';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type {
  ActiveStatusEffect,
  CapitalGuardianOverlordModeId,
  FloatingPopup,
  FrameFxMode,
  MechClassId,
} from '../types/game';
import {
  buildGuardianChips,
  getGuardianClassLabel,
  getGuardianClassSymbol,
  getGuardianModeGlowStyle,
} from '../utils/guardianDisplay';
import { usePrefersReducedMotion } from '../utils/battleDisplay';
import {
  getBattleUnitRankMeta,
  getSmoothHpBorderColor,
  resolveBattleUnitRank,
  type BattleUnitRank,
} from '../utils/battleUnitRank';
import { resolveReducedMotion, useFxSettings } from '../utils/battleVfx';
import {
  getCardPopupColorClass,
  getCardPopupFontSizePx,
  getCardPopupLaneKind,
  getCardPopupSymbol,
  parseCardPopupDisplay,
  sanitizeCardPopupEndScalePct,
  sanitizeCardPopupFontSizes,
  sanitizeCardPopupStartScalePct,
} from '../utils/cardPopupQueue';
import {
  createFrameFxQueueState,
  EMPTY_FRAME_FX_POPUPS,
  FRAME_FX_BADGES_MS,
  FRAME_FX_FLASH_MS,
  FRAME_FX_NUDGE_MS,
  getFrameFxDurationMs,
  getNextFrameFxWakeupMs,
  pruneFrameFxQueue,
  syncFrameFxQueue,
  type ActiveFrameFxItem,
  type FrameFxQueueState,
  type FrameFxRingTone,
} from '../utils/frameFx';

export interface BattleUnitFrameProps {
  unitId: string;
  name: string;
  level: number;
  classId: MechClassId;
  side: 'ally' | 'enemy';
  isPlayer: boolean;
  isBoss?: boolean;
  isGuardian?: boolean;
  displayClassLabel?: string;
  guardianAttackCount?: number;
  guardianOverlordMode?: CapitalGuardianOverlordModeId | null;
  round?: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  sp: number;
  maxSp: number;
  buffCount: number;
  debuffCount: number;
  isActiveTurn: boolean;
  isTargeted: boolean;
  isSelected?: boolean;
  canTarget: boolean;
  frontBlocked?: boolean;
  isStealthed?: boolean;
  fxMode?: FrameFxMode;
  fxPopups?: readonly FloatingPopup[];
  fxFontScalePct?: number;
  onSelectUnit?: (unitId: string) => void;
  onInspectUnit?: (unitId: string) => void;
  rank?: BattleUnitRank;
}

export function countUnitBuffDebuff(
  statuses: ReadonlyArray<Pick<ActiveStatusEffect, 'type' | 'registryId'>>
): { buffCount: number; debuffCount: number } {
  let buffCount = 0;
  let debuffCount = 0;
  for (const s of statuses) {
    const isDebuff = s.registryId
      ? getStatusEntry(s.registryId)?.polarity === 'debuff'
      : isDebuffType(s.type);
    if (isDebuff) debuffCount += 1;
    else buffCount += 1;
  }
  return { buffCount, debuffCount };
}

function formatPct(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

export const FRAME_POPUP_REF_WIDTH_PX = 180;
export const FRAME_POPUP_FALLBACK_WIDTH_PX = 160;
export const FRAME_POPUP_FALLBACK_HEIGHT_PX = 52;

export function computeFramePopupMetrics(
  frameWidthPx: number,
  baseFontPx: number,
  startScalePct: number,
  endScalePct: number,
  fontScalePct: number = DEFAULT_FRAME_FX_FONT_SCALE_PCT
): {
  frameWidthPx: number;
  fontPx: number;
  fontScalePct: number;
  maxWidthPx: number;
  startScale: number;
  endScale: number;
  maxScale: number;
} {
  const safeWidth =
    typeof frameWidthPx === 'number' &&
    Number.isFinite(frameWidthPx) &&
    frameWidthPx > 0
      ? frameWidthPx
      : FRAME_POPUP_FALLBACK_WIDTH_PX;
  const safeBaseFont =
    typeof baseFontPx === 'number' &&
    Number.isFinite(baseFontPx) &&
    baseFontPx > 0
      ? baseFontPx
      : 11;
  const safeFontScalePct = sanitizeFrameFxFontScalePct(fontScalePct);
  const startScale = sanitizeCardPopupStartScalePct(startScalePct) / 100;
  const endScale = sanitizeCardPopupEndScalePct(endScalePct) / 100;
  const maxScale = Math.max(1, startScale, endScale);
  const fontPx =
    safeFontScalePct <= 0
      ? 0
      : Math.max(
          1,
          Number(
            (
              safeBaseFont *
              (safeFontScalePct / 100) *
              (safeWidth / FRAME_POPUP_REF_WIDTH_PX)
            ).toFixed(2)
          )
        );
  const maxWidthPx = Math.max(1, Math.floor(safeWidth / maxScale));
  return {
    frameWidthPx: safeWidth,
    fontPx,
    fontScalePct: safeFontScalePct,
    maxWidthPx,
    startScale,
    endScale,
    maxScale,
  };
}

function getRingStyle(tone: FrameFxRingTone): CSSProperties {
  if (tone === 'purple') {
    return {
      borderColor: '#c084fc',
      boxShadow:
        '0 0 0 2px rgba(192, 132, 252, 0.82), inset 0 0 8px rgba(192, 132, 252, 0.35)',
    };
  }
  if (tone === 'green') {
    return {
      borderColor: '#34d399',
      boxShadow:
        '0 0 0 2px rgba(52, 211, 153, 0.82), inset 0 0 8px rgba(52, 211, 153, 0.35)',
    };
  }
  return {
    borderColor: '#f87171',
    boxShadow:
      '0 0 0 2px rgba(248, 113, 113, 0.85), inset 0 0 8px rgba(248, 113, 113, 0.35)',
  };
}

function FrameRoleIcon({
  classId,
  side,
  isPlayer,
  color,
}: {
  classId: MechClassId;
  side: 'ally' | 'enemy';
  isPlayer: boolean;
  color: string;
}) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="-14 -14 28 28"
      className="shrink-0"
      aria-hidden="true"
    >
      {side === 'ally' && isPlayer ? (
        <polygon
          points="0,-12 10.4,-6 10.4,6 0,12 -10.4,6 -10.4,-6"
          fill="#0a1622"
          stroke={color}
          strokeWidth="1.9"
        />
      ) : side === 'ally' ? (
        <circle
          cx="0"
          cy="0"
          r="11.5"
          fill="#0b1320"
          stroke={color}
          strokeWidth="1.8"
        />
      ) : (
        <polygon
          points="0,-12.5 12.5,0 0,12.5 -12.5,0"
          fill="#140b12"
          stroke={color}
          strokeWidth="1.8"
        />
      )}

      {classId === 'interceptor' ? (
        <polygon points="0,-6.5 4.8,5 0,2.5 -4.8,5" fill={color} />
      ) : classId === 'siege' ? (
        <polygon
          points="-1.6,-6.5 1.6,-6.5 2.4,-1.5 5.2,-0.5 5.2,5 -5.2,5 -5.2,-0.5 -2.4,-1.5"
          fill={color}
        />
      ) : classId === 'support' ? (
        <path
          d="M 0 -5 V 5 M -5 0 H 5"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : (
        <polygon
          points="0,-6 2,-1.2 6.2,2.2 5.6,4.8 1.5,3 0,5.2 -1.5,3 -5.6,4.8 -6.2,2.2 -2,-1.2"
          fill={color}
        />
      )}
    </svg>
  );
}

export const BattleUnitFrame = memo(function BattleUnitFrame({
  unitId,
  name,
  level,
  classId,
  side,
  isPlayer,
  isBoss = false,
  isGuardian = false,
  displayClassLabel,
  guardianAttackCount = 0,
  guardianOverlordMode = null,
  round,
  alive,
  hp,
  maxHp,
  shield,
  maxShield,
  sp,
  maxSp,
  buffCount,
  debuffCount,
  isActiveTurn,
  isTargeted,
  isSelected = false,
  canTarget,
  frontBlocked = false,
  isStealthed = false,
  fxMode = 'off',
  fxPopups = EMPTY_FRAME_FX_POPUPS,
  fxFontScalePct,
  onSelectUnit,
  onInspectUnit,
  rank,
}: BattleUnitFrameProps) {
  const { lang, t } = useI18n();
  const [fxSettings] = useFxSettings();
  const storeRound = useGameStore((s) => s.battle?.round ?? 1);
  const capitalGuardianCfg = useGameStore(
    (s) => s.adminConfig.capitalGuardian
  );
  const effectiveRound = round ?? storeRound;
  const osReducedMotion = usePrefersReducedMotion();
  const resolvedReducedMotion = resolveReducedMotion(
    fxSettings.reducedMotionMode,
    osReducedMotion
  );
  const cardPopupFlightMs = useGameStore(
    (s) => s.adminConfig.cardPopupFlightMs
  );
  const cardPopupFontMinPx = useGameStore(
    (s) => s.adminConfig.cardPopupFontMinPx
  );
  const cardPopupFontNormalPx = useGameStore(
    (s) => s.adminConfig.cardPopupFontNormalPx
  );
  const cardPopupFontMaxPx = useGameStore(
    (s) => s.adminConfig.cardPopupFontMaxPx
  );
  const cardPopupStartScalePct = useGameStore(
    (s) => s.adminConfig.cardPopupStartScalePct
  );
  const cardPopupEndScalePct = useGameStore(
    (s) => s.adminConfig.cardPopupEndScalePct
  );
  const storeFrameFxFontScalePct = useGameStore(
    (s) => s.adminConfig.frameFx?.fontScalePct
  );
  const resolvedFontScalePct = sanitizeFrameFxFontScalePct(
    fxFontScalePct ?? storeFrameFxFontScalePct
  );
  const iconMods = useGameStore((s) => s.adminConfig.iconCatalogMods);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [measuredFrameWidth, setMeasuredFrameWidth] = useState<number>(0);
  const [measuredFrameHeight, setMeasuredFrameHeight] = useState<number>(0);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const readSize = () => {
      const rect = el.getBoundingClientRect();
      const w = el.clientWidth || rect.width;
      const h = el.clientHeight || rect.height;
      if (Number.isFinite(w) && w > 0) {
        setMeasuredFrameWidth((prev) =>
          Math.abs(prev - w) >= 0.5 ? w : prev
        );
      }
      if (Number.isFinite(h) && h > 0) {
        setMeasuredFrameHeight((prev) =>
          Math.abs(prev - h) >= 0.5 ? h : prev
        );
      }
    };
    readSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const rect = el.getBoundingClientRect();
      const w = entry?.contentRect?.width || el.clientWidth || rect.width;
      const h = entry?.contentRect?.height || el.clientHeight || rect.height;
      if (Number.isFinite(w) && w > 0) {
        setMeasuredFrameWidth((prev) =>
          Math.abs(prev - w) >= 0.5 ? w : prev
        );
      }
      if (Number.isFinite(h) && h > 0) {
        setMeasuredFrameHeight((prev) =>
          Math.abs(prev - h) >= 0.5 ? h : prev
        );
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fontCfg = useMemo(
    () =>
      sanitizeCardPopupFontSizes({
        minPx: cardPopupFontMinPx,
        normalPx: cardPopupFontNormalPx,
        maxPx: cardPopupFontMaxPx,
      }),
    [cardPopupFontMinPx, cardPopupFontNormalPx, cardPopupFontMaxPx]
  );

  const [fxQueue, setFxQueue] = useState<FrameFxQueueState>(() => {
    if (fxMode === 'off' || fxPopups.length === 0) {
      return createFrameFxQueueState();
    }
    return syncFrameFxQueue(
      createFrameFxQueueState(),
      fxPopups,
      Date.now(),
      fxMode,
      cardPopupFlightMs
    );
  });

  useEffect(() => {
    if (fxMode === 'off') {
      setFxQueue((prev) =>
        prev.active.length === 0 && prev.seenIds.length === 0
          ? prev
          : createFrameFxQueueState()
      );
      return;
    }
    if (fxPopups.length === 0) {
      setFxQueue((prev) =>
        prev.active.length === 0 ? prev : pruneFrameFxQueue(prev, Date.now())
      );
      return;
    }
    setFxQueue((prev) =>
      syncFrameFxQueue(prev, fxPopups, Date.now(), fxMode, cardPopupFlightMs)
    );
  }, [fxMode, fxPopups, cardPopupFlightMs]);

  useEffect(() => {
    if (fxMode === 'off' || fxQueue.active.length === 0) return;
    const wakeupMs = getNextFrameFxWakeupMs(fxQueue, Date.now());
    if (wakeupMs === null) return;
    const timerId = window.setTimeout(() => {
      setFxQueue((prev) => pruneFrameFxQueue(prev, Date.now()));
    }, wakeupMs);
    return () => window.clearTimeout(timerId);
  }, [fxMode, fxQueue]);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const safeMaxHp = Math.max(0, maxHp);
  const safeMaxShield = Math.max(0, maxShield);
  const safeHp = alive ? Math.max(0, Math.min(safeMaxHp || hp, hp)) : 0;
  const safeShield = alive
    ? Math.max(0, Math.min(safeMaxShield || shield, shield))
    : 0;
  const totalTrack = safeMaxHp + safeMaxShield;
  const hpWidthPct =
    totalTrack > 0 ? Math.max(0, Math.min(100, (safeHp / totalTrack) * 100)) : 0;
  const shieldWidthPct =
    totalTrack > 0
      ? Math.max(0, Math.min(100 - hpWidthPct, (safeShield / totalTrack) * 100))
      : 0;

  const hpPctOfMax =
    safeMaxHp > 0 ? Math.max(0, Math.min(100, (safeHp / safeMaxHp) * 100)) : 0;
  const hpColorClass =
    hpPctOfMax > 50
      ? 'bg-emerald-500'
      : hpPctOfMax >= 25
      ? 'bg-amber-400'
      : 'bg-red-500';
  const hpPctLabel = `${Math.round(hpPctOfMax)}%`;

  const spWidthPct =
    alive && maxSp > 0 ? Math.max(0, Math.min(100, (sp / maxSp) * 100)) : 0;
  const showLine3 =
    (alive && maxSp > 0 && sp > 0) || buffCount > 0 || debuffCount > 0;

  const iconColor =
    side === 'ally'
      ? isPlayer
        ? 'var(--team-me, #34d399)'
        : 'var(--team-ally, #38bdf8)'
      : isBoss
      ? 'var(--team-boss, #f59e0b)'
      : 'var(--team-enemy, #f87171)';

  const hpBorderColor = alive
    ? getSmoothHpBorderColor(hpPctOfMax)
    : undefined;
  const sideLabel =
    side === 'ally' ? t('unitFrame.sideAlly') : t('unitFrame.sideEnemy');
  const resolvedRank = rank ?? resolveBattleUnitRank({ isPlayer });
  const rankMeta = getBattleUnitRankMeta(resolvedRank);

  const sideTintClass =
    side === 'ally'
      ? isActiveTurn
        ? 'bg-[#102b28]'
        : 'bg-[#0b1f1e]/95 hover:bg-[#0f2928]'
      : isActiveTurn
      ? 'bg-[#31131b]'
      : 'bg-[#241016]/95 hover:bg-[#2d131b]';

  const borderClass = `${sideTintClass} ${
    isTargeted || isSelected
      ? 'ring-1 ring-white/90'
      : ''
  } ${!alive ? 'border-slate-700/80' : ''}`;

  const barAriaLabel = t('unitFrame.barAria', {
    hp: Math.round(safeHp),
    maxHp: Math.round(safeMaxHp),
    shield: Math.round(safeShield),
    maxShield: Math.round(safeMaxShield),
  });

  const startLongPress = () => {
    if (!alive || !onInspectUnit) return;
    longPressFiredRef.current = false;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      onInspectUnit(unitId);
    }, 420);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (!alive) {
      onInspectUnit?.(unitId);
      return;
    }
    if (canTarget && onSelectUnit) {
      onSelectUnit(unitId);
    } else {
      onInspectUnit?.(unitId);
    }
  };

  const isClickable = Boolean(
    (alive && canTarget && onSelectUnit) || onInspectUnit
  );

  const activeFxItems = fxMode === 'off' ? [] : fxQueue.active;
  const newestRingItem =
    activeFxItems.length > 0 ? activeFxItems[activeFxItems.length - 1] : null;
  let newestGainItem: ActiveFrameFxItem | null = null;
  let newestLossItem: ActiveFrameFxItem | null = null;
  if (fxMode === 'badges' && activeFxItems.length > 0) {
    for (let i = activeFxItems.length - 1; i >= 0; i -= 1) {
      const item = activeFxItems[i];
      if (item.slot === 'gain' && !newestGainItem) newestGainItem = item;
      if (item.slot === 'loss' && !newestLossItem) newestLossItem = item;
      if (newestGainItem && newestLossItem) break;
    }
  }
  const newestTextItem =
    (fxMode === 'nudge' || fxMode === 'float') && activeFxItems.length > 0
      ? activeFxItems[activeFxItems.length - 1]
      : null;

  const renderPopupParts = (
    item: ActiveFrameFxItem,
    iconPx: number,
    truncateText: boolean
  ) => {
    const pop = item.popup;
    const display = parseCardPopupDisplay(pop, lang);
    const laneKind = getCardPopupLaneKind(pop);
    const overrideSegColor =
      pop.tone === 'crit' ||
      laneKind === 'hpLoss' ||
      laneKind === 'hpGain' ||
      laneKind === 'shieldLoss' ||
      laneKind === 'shieldGain';

    return (
      <>
        {display.arrow === 'up' && <span aria-hidden="true">↑</span>}
        {display.arrow === 'down' && <span aria-hidden="true">↓</span>}
        {display.segments.map((seg, idx) => (
          <span
            key={idx}
            className={`inline-flex items-center gap-0.5 min-w-0 ${
              overrideSegColor ? '' : (seg.colorClass ?? '')
            }`}
          >
            {seg.iconKind && (
              <span
                className="material-symbols-outlined leading-none select-none shrink-0"
                style={{ fontSize: `${iconPx}px` }}
                aria-hidden="true"
              >
                {getCardPopupSymbol(seg.iconKind, iconMods)}
              </span>
            )}
            <span className={truncateText ? 'truncate' : undefined}>
              {seg.text}
            </span>
            {seg.trailingIconKind && (
              <span
                className={`material-symbols-outlined leading-none select-none shrink-0 ${
                  pop.tone === 'crit' ? '' : (seg.trailingColorClass ?? '')
                }`}
                style={{
                  fontSize: `${
                    seg.trailingSmall
                      ? Math.max(6, Math.round(iconPx * 0.85))
                      : iconPx
                  }px`,
                }}
                aria-hidden="true"
              >
                {getCardPopupSymbol(seg.trailingIconKind, iconMods)}
              </span>
            )}
          </span>
        ))}
      </>
    );
  };

  const floatDurationMs =
    fxMode === 'float'
      ? getFrameFxDurationMs('float', cardPopupFlightMs)
      : FRAME_FX_NUDGE_MS;
  const rawFloatBaseFontPx =
    fxMode === 'float' && newestTextItem
      ? getCardPopupFontSizePx(
          newestTextItem.popup,
          fontCfg,
          safeMaxHp > 0 ? safeMaxHp : undefined
        )
      : 11;
  const floatMetrics = computeFramePopupMetrics(
    measuredFrameWidth,
    rawFloatBaseFontPx,
    cardPopupStartScalePct ?? 100,
    cardPopupEndScalePct ?? 110,
    resolvedFontScalePct
  );
  const nudgeMetrics = computeFramePopupMetrics(
    measuredFrameWidth,
    11,
    100,
    100,
    resolvedFontScalePct
  );
  const floatFontPx = floatMetrics.fontPx;
  const floatIconPx = Math.max(
    1,
    Math.round(
      (newestTextItem?.popup.tone === 'crit' ? 15 : 14) * (floatFontPx / 15)
    )
  );
  const nudgeIconPx = Math.max(1, Math.round(nudgeMetrics.fontPx));
  // Keep floating text anchored at HP bars (above Line 3 status badges when visible)
  const popupBottomClass = showLine3 ? 'bottom-4' : 'bottom-0.5';
  const effectiveFrameHeight =
    measuredFrameHeight > 0
      ? measuredFrameHeight
      : isGuardian
        ? 96
        : FRAME_POPUP_FALLBACK_HEIGHT_PX;
  // Rise from the HP bars to clearly above the top edge (at least one full frame height above top)
  const floatRisePx = Math.max(84, Math.round(effectiveFrameHeight * 1.55));
  const floatMaxWidthStyle =
    measuredFrameWidth > 0
      ? `${floatMetrics.maxWidthPx}px`
      : floatMetrics.maxScale > 1
        ? `calc(100% / ${floatMetrics.maxScale})`
        : '100%';
  const nudgeMaxWidthStyle =
    measuredFrameWidth > 0 ? `${nudgeMetrics.maxWidthPx}px` : '100%';

  const guardianGlowStyle = isGuardian
    ? getGuardianModeGlowStyle(guardianOverlordMode)
    : undefined;
  const guardianSymbol = isGuardian
    ? getGuardianClassSymbol(iconMods)
    : null;
  const guardianClassText = isGuardian
    ? getGuardianClassLabel({ isGuardian: true, displayClassLabel }, lang)
    : null;
  const guardianChips = isGuardian
    ? buildGuardianChips(
        {
          isGuardian: true,
          guardianAttackCount,
          guardianOverlordMode,
        },
        effectiveRound,
        capitalGuardianCfg,
        lang
      )
    : [];
  const frameStyle: CSSProperties | undefined =
    isGuardian || hpBorderColor
      ? {
          ...(isGuardian ? { gridRow: 'span 2' } : {}),
          ...(guardianGlowStyle ?? {}),
          ...(hpBorderColor ? { borderColor: hpBorderColor } : {}),
        }
      : undefined;

  return (
    <div
      ref={frameRef}
      data-testid={`unit-frame-${unitId}`}
      data-unit-id={unitId}
      data-guardian={isGuardian ? 'true' : undefined}
      data-guardian-mode={
        isGuardian ? (guardianOverlordMode ?? 'none') : undefined
      }
      data-acting={isActiveTurn ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      data-selected={isSelected ? 'true' : 'false'}
      data-unit-down={alive ? 'false' : 'true'}
      data-frame-fx-mode={fxMode}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? handleClick : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClick();
              }
            }
          : undefined
      }
      onPointerDown={startLongPress}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onPointerLeave={cancelLongPress}
      data-side={side}
      data-rank={resolvedRank}
      data-hp-border-color={hpBorderColor ?? 'dead'}
      title={name}
      style={frameStyle}
      className={`relative w-full min-w-0 ${
        isGuardian ? 'row-span-2 min-h-[96px] h-full' : 'min-h-[44px]'
      } ${
        fxMode === 'float'
          ? newestTextItem
            ? 'overflow-visible z-30'
            : 'overflow-visible'
          : 'overflow-hidden'
      } rounded-md border px-1.5 py-1 flex flex-col justify-between gap-0.5 select-none transition-[transform,colors] duration-150 ${
        isActiveTurn ? 'scale-[1.04] z-10 origin-center' : 'scale-100'
      } ${borderClass} ${
        isClickable ? 'cursor-pointer' : ''
      } ${!alive ? 'opacity-40' : isStealthed ? 'border-dashed opacity-75' : frontBlocked ? 'opacity-65' : ''}`}
    >
      {/* Active-turn 4 corner brackets (overlay only, zero layout jump) */}
      {isActiveTurn && alive && (
        <span
          data-testid={`unit-frame-active-brackets-${unitId}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-white rounded-tl-[2px]" />
          <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-white rounded-tr-[2px]" />
          <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-white rounded-bl-[2px]" />
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-white rounded-br-[2px]" />
        </span>
      )}

      {/* Ring flash overlay (700 ms, zero layout impact) */}
      {fxMode !== 'off' && newestRingItem && (
        <span
          key={`ring-${newestRingItem.popup.id}`}
          data-testid={`unit-frame-fx-ring-${unitId}`}
          data-fx-ring-tone={newestRingItem.ringTone}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-md border-2 z-20 ${
            resolvedReducedMotion ? 'anim-frame-fx-reduced' : 'anim-frame-fx-ring'
          }`}
          style={{
            ...getRingStyle(newestRingItem.ringTone),
            animationDuration: `${FRAME_FX_FLASH_MS}ms`,
          }}
        />
      )}

      {/* Nudge / Float overlay anchored in bars zone (below Line 1 name row, above Line 3 status badges) */}
      {fxMode === 'nudge' && newestTextItem && resolvedFontScalePct > 0 && (
        <span
          key={`nudge-${newestTextItem.popup.id}`}
          data-testid={`unit-frame-fx-nudge-${unitId}`}
          data-fx-slot={newestTextItem.slot}
          data-popup-zone="bars"
          data-popup-above-status={showLine3 ? 'true' : 'false'}
          data-popup-font-scale-pct={resolvedFontScalePct}
          data-frame-width-px={nudgeMetrics.frameWidthPx}
          data-popup-font-px={nudgeMetrics.fontPx}
          data-popup-max-width-px={nudgeMetrics.maxWidthPx}
          aria-hidden="true"
          style={{
            fontSize: `${nudgeMetrics.fontPx}px`,
            maxWidth: nudgeMaxWidthStyle,
            transformOrigin: 'center bottom',
            animationDuration: `${FRAME_FX_NUDGE_MS}ms`,
          }}
          className={`pointer-events-none absolute ${popupBottomClass} left-1/2 z-30 inline-flex items-center gap-0.5 max-w-full whitespace-nowrap overflow-hidden font-display font-bold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${getCardPopupColorClass(
            newestTextItem.popup
          )} ${
            resolvedReducedMotion
              ? 'anim-frame-fx-reduced -translate-x-1/2'
              : 'anim-frame-fx-nudge'
          }`}
        >
          {renderPopupParts(newestTextItem, nudgeIconPx, true)}
        </span>
      )}

      {fxMode === 'float' && newestTextItem && resolvedFontScalePct > 0 && (
        <span
          key={`float-${newestTextItem.popup.id}`}
          data-testid={`unit-frame-fx-float-${unitId}`}
          data-fx-slot={newestTextItem.slot}
          data-popup-zone="bars"
          data-popup-above-status={showLine3 ? 'true' : 'false'}
          data-popup-font-scale-pct={resolvedFontScalePct}
          data-frame-width-px={floatMetrics.frameWidthPx}
          data-popup-font-px={floatFontPx}
          data-popup-max-width-px={floatMetrics.maxWidthPx}
          data-popup-rise-px={floatRisePx}
          aria-hidden="true"
          style={
            {
              fontSize: `${floatFontPx}px`,
              maxWidth: floatMaxWidthStyle,
              transformOrigin: 'center bottom',
              '--frame-pop-start-scale': String(floatMetrics.startScale),
              '--frame-pop-end-scale': String(floatMetrics.endScale),
              '--frame-pop-rise-px': `${floatRisePx}px`,
              animationDuration: `${floatDurationMs}ms`,
            } as CSSProperties
          }
          className={`pointer-events-none absolute ${popupBottomClass} left-1/2 z-40 inline-flex items-center gap-0.5 max-w-full whitespace-nowrap overflow-hidden font-display font-bold leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${getCardPopupColorClass(
            newestTextItem.popup
          )} ${
            resolvedReducedMotion
              ? 'anim-frame-fx-reduced -translate-x-1/2'
              : 'anim-frame-fx-float'
          }`}
        >
          {renderPopupParts(newestTextItem, floatIconPx, true)}
        </span>
      )}

      {/* Line 1: Ship icon on LEFT, optional GAIN badge LEFT of name, ship name, optional LOSS badge RIGHT of name */}
      <div className="flex items-center gap-1 min-w-0">
        <div className="relative shrink-0 flex items-center justify-center">
          {isGuardian ? (
            <span
              data-testid={`unit-frame-guardian-icon-${unitId}`}
              className="material-symbols-outlined text-[15px] leading-none select-none"
              style={{ color: iconColor }}
              aria-hidden="true"
            >
              {guardianSymbol}
            </span>
          ) : (
            <FrameRoleIcon
              classId={classId}
              side={side}
              isPlayer={isPlayer}
              color={iconColor}
            />
          )}
          {alive && frontBlocked && (
            <Lock
              className="w-2.5 h-2.5 text-amber-300 absolute -bottom-0.5 -right-0.5 bg-[#070B12] rounded-full"
              aria-hidden="true"
            />
          )}
        </div>
        {fxMode === 'badges' && newestGainItem && (
          <span
            key={`gain-${newestGainItem.popup.id}`}
            data-testid={`unit-frame-badge-gain-${unitId}`}
            style={{ animationDuration: `${FRAME_FX_BADGES_MS}ms` }}
            className={`min-w-0 max-w-[38%] shrink inline-flex items-center gap-0.5 whitespace-nowrap overflow-hidden rounded bg-emerald-950/85 px-1 text-[10px] leading-[14px] font-bold ${getCardPopupColorClass(
              newestGainItem.popup
            )} ${
              resolvedReducedMotion
                ? 'anim-frame-fx-reduced'
                : 'anim-frame-fx-badge'
            }`}
          >
            {renderPopupParts(newestGainItem, 10, true)}
          </span>
        )}
        {rankMeta.icon && (
          <span
            data-testid={`unit-frame-rank-icon-${unitId}`}
            data-rank-icon={rankMeta.icon}
            className="material-symbols-outlined shrink-0 text-[13px] leading-none select-none"
            style={{ color: alive ? rankMeta.color : '#64748b' }}
            aria-hidden="true"
          >
            {rankMeta.icon}
          </span>
        )}
        <span
          data-testid={`unit-frame-name-${unitId}`}
          style={{ color: alive ? rankMeta.color : undefined }}
          className={`min-w-0 flex-1 text-[11px] font-semibold leading-tight whitespace-nowrap truncate ${
            !alive ? 'line-through text-slate-400' : ''
          }`}
        >
          {name}
        </span>
        <span
          data-testid={`unit-frame-side-${unitId}`}
          className={`shrink-0 text-[9px] font-semibold leading-none tracking-tight ${
            side === 'ally' ? 'text-emerald-200/90' : 'text-rose-200/90'
          }`}
        >
          {sideLabel}
        </span>
        {fxMode === 'badges' && newestLossItem && (
          <span
            key={`loss-${newestLossItem.popup.id}`}
            data-testid={`unit-frame-badge-loss-${unitId}`}
            style={{ animationDuration: `${FRAME_FX_BADGES_MS}ms` }}
            className={`min-w-0 max-w-[38%] shrink inline-flex items-center gap-0.5 whitespace-nowrap overflow-hidden rounded bg-red-950/85 px-1 text-[10px] leading-[14px] font-bold ${getCardPopupColorClass(
              newestLossItem.popup
            )} ${
              resolvedReducedMotion
                ? 'anim-frame-fx-reduced'
                : 'anim-frame-fx-badge'
            }`}
          >
            {renderPopupParts(newestLossItem, 10, true)}
          </span>
        )}
      </div>

      {isGuardian && guardianClassText && (
        <div
          data-testid={`unit-frame-guardian-class-${unitId}`}
          className="flex items-center gap-1 text-[10px] text-slate-300 font-mono-nums leading-tight min-w-0"
        >
          <span className="truncate">{guardianClassText}</span>
          <span className="text-slate-400 shrink-0">
            · {t('common.levelShort')}
            {level}
          </span>
        </div>
      )}

      {/* Line 2: Horizontal stacked HP + Shield bar (no tick/translucency/overlay) + HP% */}
      <div className="flex items-center gap-1 min-w-0">
        <div
          data-testid={`unit-frame-bar-${unitId}`}
          role="img"
          aria-label={barAriaLabel}
          title={barAriaLabel}
          className="flex-1 min-w-0 h-2 rounded-sm bg-slate-900 overflow-hidden flex"
        >
          <div
            data-testid={`unit-frame-hp-seg-${unitId}`}
            className={`h-full shrink-0 ${hpColorClass}`}
            style={{ width: formatPct(hpWidthPct) }}
          />
          <div
            data-testid={`unit-frame-shd-seg-${unitId}`}
            className="h-full shrink-0 bg-sky-400"
            style={{ width: formatPct(shieldWidthPct) }}
          />
        </div>
        <span
          data-testid={`unit-frame-hp-pct-${unitId}`}
          className="shrink-0 w-[28px] text-right font-mono-nums text-[10px] leading-none text-slate-200"
        >
          {hpPctLabel}
        </span>
      </div>

      {/* Line 3: SP bar (orange) + ▲n + ▼n (hidden only when no SP and no statuses) */}
      {showLine3 && (
        <div
          data-testid={`unit-frame-line3-${unitId}`}
          className="flex items-center gap-1 min-w-0 h-3"
        >
          <div className="flex-1 min-w-0 h-1 rounded-sm bg-slate-900 overflow-hidden">
            <div
              data-testid={`unit-frame-sp-seg-${unitId}`}
              className="h-full bg-orange-400"
              style={{ width: formatPct(spWidthPct) }}
            />
          </div>
          {buffCount > 0 && (
            <span
              data-testid={`unit-frame-buff-${unitId}`}
              data-arrow="up"
              aria-label={t('unitFrame.buffAria', { count: buffCount })}
              className="shrink-0 inline-flex items-center font-mono-nums text-[10px] leading-none font-semibold text-emerald-400"
            >
              <span
                className="material-symbols-outlined text-[11px] leading-none select-none"
                aria-hidden="true"
              >
                arrow_upward
              </span>
              {buffCount}
            </span>
          )}
          {debuffCount > 0 && (
            <span
              data-testid={`unit-frame-debuff-${unitId}`}
              data-arrow="down"
              aria-label={t('unitFrame.debuffAria', { count: debuffCount })}
              className="shrink-0 inline-flex items-center font-mono-nums text-[10px] leading-none font-semibold text-red-400"
            >
              <span
                className="material-symbols-outlined text-[11px] leading-none select-none"
                aria-hidden="true"
              >
                arrow_downward
              </span>
              {debuffCount}
            </span>
          )}
        </div>
      )}

      {isGuardian && guardianChips.length > 0 && (
        <div
          data-testid={`unit-frame-guardian-chips-${unitId}`}
          className="flex flex-col items-stretch gap-0.5 w-full min-w-0"
        >
          {guardianChips.map((chip) => (
            <div
              key={chip.kind}
              className={`w-full min-w-0 rounded border px-1 py-0.5 text-[10px] font-semibold leading-tight truncate ${
                chip.kind === 'overlord'
                  ? chip.mode === 'god'
                    ? 'border-slate-100/80 bg-slate-100/15 text-white'
                    : chip.mode === 'golden'
                    ? 'border-amber-400/80 bg-amber-500/15 text-amber-200'
                    : 'border-slate-300/80 bg-slate-300/15 text-slate-100'
                  : chip.kind === 'frenzy'
                  ? 'border-orange-400/60 bg-orange-950/50 text-orange-200'
                  : 'border-sky-400/55 bg-sky-950/50 text-sky-200'
              }`}
            >
              {chip.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
