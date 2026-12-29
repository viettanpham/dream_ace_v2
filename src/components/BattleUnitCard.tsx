import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Crosshair, Info, Lock, Skull, X } from 'lucide-react';
import { getTeamColorRole, hasStatus } from '../engine/combat';
import { formatRomanMk } from '../engine/fleetEvents';
import {
  getArchetypeLabel,
  getClassName,
  useI18n,
} from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type {
  CombatUnit,
  FloatingPopup,
  MechClassId,
  TeamColorRole,
} from '../types/game';
import {
  formatShortUnitName,
  isCompactPopupTone,
  SP_COLOR_TOKENS,
  usePrefersReducedMotion,
} from '../utils/battleDisplay';
import {
  getBattleUnitRankMeta,
  resolveBattleUnitRank,
} from '../utils/battleUnitRank';
import { resolveReducedMotion, useFxSettings } from '../utils/battleVfx';
import {
  advanceCardPopupQueue,
  capCardPopupFontToBox,
  CARD_POPUP_FALLBACK_HEIGHT_PX,
  CARD_POPUP_FALLBACK_WIDTH_PX,
  CARD_POPUP_SETTLE_MS,
  createCardPopupQueueState,
  getCardPopupColorClass,
  getCardPopupFontSizePx,
  getCardPopupLaneKind,
  getCardPopupSymbol,
  getNextCardPopupQueueWakeupMs,
  isSpPopupText,
  parseCardPopupDisplay,
  resolveCardPopupConfig,
  syncCardPopupQueue,
  type CardPopupQueueState,
} from '../utils/cardPopupQueue';
import { useStatusDisplaySettings } from '../utils/statusDisplayPrefs';
import {
  buildGuardianChips,
  getGuardianClassLabel,
  getGuardianClassSymbol,
  getGuardianModeGlowStyle,
} from '../utils/guardianDisplay';
import {
  CARD_STATUS_FALLBACK_WIDTH_PX,
  FixedStatusArea,
} from './FixedStatusArea';

interface BattleUnitCardProps {
  unit: CombatUnit;
  isActiveTurn: boolean;
  isTargeted: boolean;
  canTarget: boolean;
  exploding: boolean;
  skipAnimations: boolean;
  autoActive?: boolean;
  compact?: boolean;
  frontBlocked?: boolean;
  wingmanChatText?: string | null;
  popups: FloatingPopup[];
  showStatusLabels?: boolean;
  /** Explicit per-lane status row budget (0 = omit status area, 1..2 = fixed rows). Undefined keeps standalone activeUnitRows fallback. */
  statusRows?: number;
  stageFxRole?: 'attacker' | 'target' | null;
  stageFxColor?: string | null;
  stageFxKey?: string | null;
  round?: number;
  mothershipEscortsInBattle?: number;
  mothershipPoolRemaining?: number;
  onSelect?: () => void;
  onInspect?: () => void;
}

function getTeamVars(role: TeamColorRole): {
  accent: string;
  bg: string;
  border: string;
} {
  switch (role) {
    case 'me':
      return {
        accent: 'var(--team-me)',
        bg: 'var(--team-me-bg)',
        border: 'var(--team-me-border)',
      };
    case 'ally':
      return {
        accent: 'var(--team-ally)',
        bg: 'var(--team-ally-bg)',
        border: 'var(--team-ally-border)',
      };
    case 'boss':
      return {
        accent: 'var(--team-boss)',
        bg: 'var(--team-boss-bg)',
        border: 'var(--team-boss-border)',
      };
    case 'enemy':
    default:
      return {
        accent: 'var(--team-enemy)',
        bg: 'var(--team-enemy-bg)',
        border: 'var(--team-enemy-border)',
      };
  }
}

function getAnimClass(unit: CombatUnit, skip: boolean): string {
  if (skip) return '';
  switch (unit.animState) {
    case 'attacking':
      return unit.side === 'ally' ? 'anim-lunge-right' : 'anim-lunge-left';
    case 'hit':
      return 'anim-hit';
    case 'evaded':
      return 'anim-evade';
    case 'shielded':
      return 'anim-shield';
    case 'casting':
      return 'anim-cast';
    default:
      return '';
  }
}

function getPopupColor(
  tone: FloatingPopup['tone'],
  text: string = ''
): string {
  if (isSpPopupText(text) && (tone === 'buff' || tone === 'heal')) {
    return SP_COLOR_TOKENS.textClass;
  }
  switch (tone) {
    case 'crit':
      return 'text-amber-300';
    case 'damage':
      return 'text-red-400';
    case 'shield':
      return 'text-sky-300';
    case 'heal':
      return 'text-emerald-300';
    case 'evade':
      return 'text-slate-200';
    case 'buff':
      return 'text-sky-200';
    case 'status':
      return 'text-orange-300';
  }
}

function RoleBadgeSvg({
  classId,
  side,
  isPlayer,
  isBoss,
  color,
}: {
  classId: MechClassId;
  side: 'ally' | 'enemy';
  isPlayer: boolean;
  isBoss?: boolean;
  color: string;
}) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="-14 -14 28 28"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Team shape outline (color-blind distinguishable) */}
      {side === 'ally' && isPlayer ? (
        <polygon
          points="0,-12 10.4,-6 10.4,6 0,12 -10.4,6 -10.4,-6"
          fill="#0a1622"
          stroke={color}
          strokeWidth="1.7"
        />
      ) : side === 'ally' ? (
        <circle
          cx="0"
          cy="0"
          r="11.5"
          fill="#0b1320"
          stroke={color}
          strokeWidth="1.6"
        />
      ) : isBoss ? (
        <polygon
          points="-7,-11 7,-11 11,-7 11,7 7,11 -7,11 -11,7 -11,-7"
          fill="#170f0c"
          stroke={color}
          strokeWidth="1.8"
        />
      ) : (
        <polygon
          points="0,-12.5 12.5,0 0,12.5 -12.5,0"
          fill="#140b12"
          stroke={color}
          strokeWidth="1.6"
        />
      )}

      {/* Role silhouette */}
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
          strokeWidth="2.2"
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

/**
 * Compact Tactical Unit Row for Card View ("Thẻ"):
 * - Alive units render as a dense 48–56px one-line row (role icon, short name, class & level,
 *   tabular HP/SHD/SP bars with scaleX compositor fills, up to 2 status icons +N, and >=44px info button).
 * - Down units collapse to a thin 28px single-line greyed row (name + "Down") instead of a full card.
 */
export const BattleUnitCard = memo(function BattleUnitCard({
  unit,
  isActiveTurn,
  isTargeted,
  canTarget,
  skipAnimations,
  autoActive = false,
  frontBlocked = false,
  popups,
  showStatusLabels = true,
  statusRows,
  stageFxRole = null,
  stageFxColor = null,
  stageFxKey = null,
  round,
  mothershipEscortsInBattle,
  mothershipPoolRemaining,
  onSelect,
  onInspect,
}: BattleUnitCardProps) {
  const { lang, t } = useI18n();
  const [fxSettings] = useFxSettings();
  const battleSpeed = useGameStore((s) => s.battleSpeed);
  const storeRound = useGameStore((s) => s.battle?.round ?? 1);
  const capitalGuardianCfg = useGameStore(
    (s) => s.adminConfig.capitalGuardian
  );
  const effectiveRound = round ?? storeRound;
  const adminStatusDefaults = useGameStore(
    (s) => s.adminConfig.statusDisplayDefaults
  );
  const cardPopupStaggerMs = useGameStore(
    (s) => s.adminConfig.cardPopupStaggerMs
  );
  const cardPopupFlightMs = useGameStore(
    (s) => s.adminConfig.cardPopupFlightMs
  );
  const cardPopupMaxConcurrent = useGameStore(
    (s) => s.adminConfig.cardPopupMaxConcurrent
  );
  const cardPopupZoneWidthPct = useGameStore(
    (s) => s.adminConfig.cardPopupZoneWidthPct
  );
  const cardPopupZoneHeightPct = useGameStore(
    (s) => s.adminConfig.cardPopupZoneHeightPct
  );
  const cardPopupStartScalePct = useGameStore(
    (s) => s.adminConfig.cardPopupStartScalePct
  );
  const cardPopupEndScalePct = useGameStore(
    (s) => s.adminConfig.cardPopupEndScalePct
  );
  const cardPopupLanesEnabled = useGameStore(
    (s) => s.adminConfig.cardPopupLanesEnabled
  );
  const cardPopupFlightDir = useGameStore(
    (s) => s.adminConfig.cardPopupFlightDir
  );
  const cardPopupLaneMap = useGameStore(
    (s) => s.adminConfig.cardPopupLaneMap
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
  const iconMods = useGameStore((s) => s.adminConfig.iconCatalogMods);
  const { settings: statusSettings, activeUnitRows } =
    useStatusDisplaySettings(adminStatusDefaults);
  const effectiveStatusRows =
    statusRows !== undefined
      ? Math.max(0, Math.min(2, Math.round(statusRows)))
      : activeUnitRows;
  const osReducedMotion = usePrefersReducedMotion();
  const resolvedReducedMotion = resolveReducedMotion(
    fxSettings.reducedMotionMode,
    osReducedMotion
  );
  const skipCardMotion = skipAnimations || resolvedReducedMotion;

  const cardRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const cardPopupCfg = useMemo(
    () =>
      resolveCardPopupConfig({
        cardPopupStaggerMs,
        cardPopupFlightMs,
        cardPopupMaxConcurrent,
        cardPopupZoneWidthPct,
        cardPopupZoneHeightPct,
        cardPopupStartScalePct,
        cardPopupEndScalePct,
        cardPopupLanesEnabled,
        cardPopupFlightDir,
        cardPopupLaneMap,
        cardPopupFontMinPx,
        cardPopupFontNormalPx,
        cardPopupFontMaxPx,
      }),
    [
      cardPopupStaggerMs,
      cardPopupFlightMs,
      cardPopupMaxConcurrent,
      cardPopupZoneWidthPct,
      cardPopupZoneHeightPct,
      cardPopupStartScalePct,
      cardPopupEndScalePct,
      cardPopupLanesEnabled,
      cardPopupFlightDir,
      cardPopupLaneMap,
      cardPopupFontMinPx,
      cardPopupFontNormalPx,
      cardPopupFontMaxPx,
    ]
  );

  const [popupQueue, setPopupQueue] = useState<CardPopupQueueState>(() => {
    if (skipAnimations || fxSettings.effectsMode === 'off' || !unit.alive) {
      return createCardPopupQueueState();
    }
    return syncCardPopupQueue(
      createCardPopupQueueState(),
      popups,
      Date.now(),
      {
        ...cardPopupCfg,
        maxHp: unit.derived.maxHp,
        battleSpeed,
        effectsMode: fxSettings.effectsMode,
        lang,
      },
      {
        width: CARD_POPUP_FALLBACK_WIDTH_PX,
        height: CARD_POPUP_FALLBACK_HEIGHT_PX,
      }
    );
  });

  useEffect(() => {
    if (skipAnimations || fxSettings.effectsMode === 'off' || !unit.alive) {
      setPopupQueue((prev) =>
        prev.active.length === 0 && prev.pending.length === 0
          ? prev
          : createCardPopupQueueState()
      );
      return;
    }
    const cardWidth = cardRef.current?.clientWidth || CARD_POPUP_FALLBACK_WIDTH_PX;
    const cardHeight =
      cardRef.current?.clientHeight || CARD_POPUP_FALLBACK_HEIGHT_PX;
    setPopupQueue((prev) =>
      syncCardPopupQueue(
        prev,
        popups,
        Date.now(),
        {
          ...cardPopupCfg,
          maxHp: unit.derived.maxHp,
          battleSpeed,
          effectsMode: fxSettings.effectsMode,
          lang,
        },
        { width: cardWidth, height: cardHeight }
      )
    );
  }, [
    popups,
    cardPopupCfg,
    unit.derived.maxHp,
    battleSpeed,
    fxSettings.effectsMode,
    lang,
    skipAnimations,
    unit.alive,
  ]);

  useEffect(() => {
    if (skipAnimations || fxSettings.effectsMode === 'off' || !unit.alive) {
      return;
    }
    const wakeupMs = getNextCardPopupQueueWakeupMs(
      popupQueue,
      Date.now(),
      cardPopupCfg
    );
    if (wakeupMs === null) return;
    const timerId = window.setTimeout(() => {
      const cardWidth =
        cardRef.current?.clientWidth || CARD_POPUP_FALLBACK_WIDTH_PX;
      const cardHeight =
        cardRef.current?.clientHeight || CARD_POPUP_FALLBACK_HEIGHT_PX;
      setPopupQueue((prev) =>
        advanceCardPopupQueue(
          prev,
          Date.now(),
          {
            ...cardPopupCfg,
            maxHp: unit.derived.maxHp,
            battleSpeed,
            effectsMode: fxSettings.effectsMode,
            lang,
          },
          { width: cardWidth, height: cardHeight }
        )
      );
    }, wakeupMs);
    return () => window.clearTimeout(timerId);
  }, [
    popupQueue,
    cardPopupCfg,
    unit.derived.maxHp,
    battleSpeed,
    fxSettings.effectsMode,
    lang,
    skipAnimations,
    unit.alive,
  ]);

  const isEnemy = unit.side === 'enemy';
  const shortName = formatShortUnitName(unit.name, 10);

  // COLLAPSED 28px DOWN ROW
  if (!unit.alive) {
    return (
      <div
        data-testid={`unit-row-down-${unit.id}`}
        data-unit-id={unit.id}
        data-unit-collapsed="true"
        data-unit-down="true"
        onClick={onInspect}
        title={`${unit.name} · ${t('battle.unitDown')}`}
        className="w-full min-w-0 h-[28px] max-h-[28px] rounded-md border border-slate-800/70 bg-[#070B12]/70 px-2 flex items-center justify-between gap-2 text-[12px] text-slate-500 select-none cursor-pointer hover:bg-slate-900/60"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <X className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-slate-500 line-through truncate">
            {shortName}
          </span>
        </div>
        <span className="font-mono-nums text-[12px] text-slate-500 shrink-0">
          {t('battle.unitDown')}
        </span>
      </div>
    );
  }

  const hpRatio = Math.max(
    0,
    Math.min(1, unit.hp / Math.max(1, unit.derived.maxHp))
  );
  const shdRatio = Math.max(
    0,
    Math.min(1, unit.shield / Math.max(1, unit.derived.maxShield))
  );
  const spRatio = Math.max(
    0,
    Math.min(1, unit.sp / Math.max(1, unit.derived.maxSp))
  );

  const shieldBroken = hasStatus(unit, 'shield_break');
  const isStealthed = hasStatus(unit, 'stealth');
  const teamRole = getTeamColorRole(unit);
  const teamVars = getTeamVars(teamRole);

  const hpBarColor =
    hpRatio <= 0.25
      ? 'bg-red-500'
      : hpRatio <= 0.55
      ? 'bg-orange-400'
      : 'bg-emerald-500';

  const isGuardian = Boolean(unit.isGuardian);
  const isMothership = Boolean(unit.isMothership);
  const guardianMode = isGuardian ? (unit.guardianOverlordMode ?? null) : null;
  const guardianGlowStyle = isGuardian
    ? getGuardianModeGlowStyle(guardianMode)
    : undefined;

  const rowStyle: React.CSSProperties = isActiveTurn
    ? {
        borderColor: 'var(--turn-active)',
        backgroundColor: '#151E2E',
        ...(guardianGlowStyle?.boxShadow
          ? { boxShadow: guardianGlowStyle.boxShadow }
          : {}),
        ...(isGuardian ? { gridRow: 'span 2' } : {}),
      }
    : isTargeted
    ? {
        borderColor: isEnemy ? 'var(--team-enemy)' : 'var(--team-me)',
        backgroundColor: isEnemy ? '#1B1218' : '#0F1E1A',
        ...(guardianGlowStyle?.boxShadow
          ? { boxShadow: guardianGlowStyle.boxShadow }
          : {}),
        ...(isGuardian ? { gridRow: 'span 2' } : {}),
      }
    : {
        borderColor: isMothership ? '#f59e0b' : teamVars.border,
        ...(guardianGlowStyle ?? {}),
        ...(isGuardian ? { gridRow: 'span 2' } : {}),
      };

  const rowClass = isMothership
    ? 'bg-gradient-to-br from-rose-950/90 via-slate-950/95 to-amber-950/75 hover:brightness-110'
    : isActiveTurn
    ? skipCardMotion
      ? 'shadow-[0_0_0_1px_var(--turn-active)]'
      : 'anim-turn-active'
    : 'bg-[#0C121D]/95 hover:bg-[#111927]';

  const startLongPress = () => {
    if (!onInspect) return;
    longPressFiredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      onInspect();
    }, 420);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleRowClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (canTarget && onSelect) {
      onSelect();
    } else if (onInspect) {
      onInspect();
    }
  };

  const isClickable = (canTarget && Boolean(onSelect)) || Boolean(onInspect);
  const roleLabel = isGuardian
    ? getGuardianClassLabel(unit, lang)
    : unit.archetype
    ? getArchetypeLabel(lang, unit.archetype)
    : getClassName(lang, unit.classId);
  const guardianSymbol = isGuardian
    ? getGuardianClassSymbol(iconMods)
    : null;
  const guardianChips = isGuardian
    ? buildGuardianChips(unit, effectiveRound, capitalGuardianCfg, lang)
    : [];

  return (
    <div
      ref={cardRef}
      data-testid={`unit-row-${unit.id}`}
      data-unit-id={unit.id}
      data-unit-collapsed="false"
      data-guardian={isGuardian ? 'true' : undefined}
      data-mothership={isMothership ? 'true' : undefined}
      data-guardian-mode={isGuardian ? (guardianMode ?? 'none') : undefined}
      data-acting={isActiveTurn ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      data-reduced-motion={resolvedReducedMotion ? 'true' : 'false'}
      data-stage-fx-role={stageFxRole ?? undefined}
      data-stage-fx-id={stageFxKey ?? undefined}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? handleRowClick : undefined}
      onKeyDown={
        isClickable
          ? (e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleRowClick();
              }
            }
          : undefined
      }
      onPointerDown={startLongPress}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onPointerLeave={cancelLongPress}
      style={rowStyle}
      className={`relative w-full min-w-0 overflow-hidden rounded-lg border px-2 py-1 flex flex-col gap-1 transition-colors select-none ${
        isGuardian ? 'row-span-2 min-h-[116px] h-full justify-between' : ''
      } ${
        isMothership ? 'col-span-full sm:col-span-2 px-2.5 py-2' : ''
      } ${rowClass} ${isClickable ? 'cursor-pointer' : ''} ${
        isStealthed ? 'border-dashed opacity-75' : ''
      } ${frontBlocked ? 'opacity-65' : ''} ${getAnimClass(
        unit,
        skipCardMotion
      )}`}
    >
      {/* Action Stage card highlight: attacker glows ~0.6s, target border flashes in tone color ~0.6s */}
      {!skipAnimations && stageFxRole && stageFxKey && (
        <span
          key={`stage-fx-${stageFxKey}-${stageFxRole}`}
          data-testid={`card-stage-fx-${stageFxRole}-${unit.id}`}
          data-fx-id={stageFxKey}
          data-fx-tone-color={stageFxColor ?? undefined}
          className={`pointer-events-none absolute inset-0 rounded-lg z-10 ${
            stageFxRole === 'attacker'
              ? 'anim-stage-card-glow border border-amber-300/80'
              : 'anim-stage-card-flash border-2'
          }`}
          style={
            stageFxRole === 'target' && stageFxColor
              ? {
                  borderColor: stageFxColor,
                  boxShadow: `0 0 12px ${stageFxColor}, inset 0 0 8px ${stageFxColor}40`,
                }
              : undefined
          }
        />
      )}

      {/* Queued perimeter-to-center floating popups strictly clipped & contained inside this card */}
      {!skipAnimations &&
        fxSettings.effectsMode !== 'off' &&
        popupQueue.active.length > 0 && (
          <div
            data-testid={`card-popups-container-${unit.id}`}
            className="pointer-events-none absolute inset-0 overflow-hidden z-20"
          >
            {popupQueue.active.map((item) => {
              const pop = item.popup;
              const sp = item.startPoint;
              const isSmall =
                isCompactPopupTone(pop.tone) && !isSpPopupText(pop.text);
              const display = parseCardPopupDisplay(pop, lang);
              const arrow = display.arrow;
              const fontPx =
                typeof item.fontPx === 'number' && Number.isFinite(item.fontPx)
                  ? item.fontPx
                  : capCardPopupFontToBox(
                      pop,
                      lang,
                      getCardPopupFontSizePx(
                        pop,
                        cardPopupCfg,
                        unit.derived.maxHp
                      ),
                      cardRef.current?.clientWidth || CARD_POPUP_FALLBACK_WIDTH_PX,
                      cardPopupCfg.endScalePct
                    );
              const baseRefPx = isSmall ? 12 : 15;
              const baseIconPx = isSmall ? 12 : pop.tone === 'crit' ? 15 : 14;
              const iconPx = Math.max(
                6,
                Math.round(baseIconPx * (fontPx / baseRefPx))
              );
              const colorClass = getCardPopupColorClass(pop);
              const laneKind = getCardPopupLaneKind(pop);
              const overrideSegColor =
                pop.tone === 'crit' ||
                laneKind === 'hpLoss' ||
                laneKind === 'hpGain' ||
                laneKind === 'shieldLoss' ||
                laneKind === 'shieldGain';
              const innerContent = (
                <>
                  {arrow === 'up' && <span aria-hidden="true">↑</span>}
                  {arrow === 'down' && <span aria-hidden="true">↓</span>}
                  {display.segments.map((seg, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-0.5 ${
                        overrideSegColor ? '' : (seg.colorClass ?? '')
                      }`}
                    >
                      {seg.iconKind && (
                        <span
                          data-testid="card-popup-icon"
                          data-popup-icon-kind={seg.iconKind}
                          className="material-symbols-outlined leading-none select-none shrink-0"
                          style={{ fontSize: `${iconPx}px` }}
                          aria-hidden="true"
                        >
                          {getCardPopupSymbol(seg.iconKind, iconMods)}
                        </span>
                      )}
                      <span>{seg.text}</span>
                      {seg.trailingIconKind && (
                        <span
                          data-testid="card-popup-icon"
                          data-popup-icon-kind={seg.trailingIconKind}
                          data-popup-icon-role="trailing"
                          className={`material-symbols-outlined leading-none select-none shrink-0 ${
                            pop.tone === 'crit'
                              ? ''
                              : (seg.trailingColorClass ?? '')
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

              if (resolvedReducedMotion) {
                return (
                  <div
                    key={pop.id}
                    data-testid="damage-popup"
                    data-popup-compact={isSmall ? 'true' : 'false'}
                    data-popup-edge={sp.edge}
                    data-popup-font-px={fontPx}
                    style={{
                      left: '50%',
                      top: '50%',
                      fontSize: `${fontPx}px`,
                      maxWidth: 'calc(100% - 16px)',
                      transformOrigin: 'center',
                      '--card-pop-end-scale': String(cardPopupCfg.endScalePct / 100),
                      animationDuration: '600ms',
                    } as CSSProperties}
                    className={`pointer-events-none absolute inline-flex items-center gap-0.5 whitespace-nowrap overflow-visible font-display font-bold tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] anim-card-popup-reduced ${colorClass}`}
                  >
                    {innerContent}
                  </div>
                );
              }

              const ep = item.endPoint;
              const flightStyle = {
                left: '50%',
                top: '50%',
                fontSize: `${fontPx}px`,
                maxWidth: 'calc(100% - 16px)',
                transformOrigin: 'center',
                '--card-pop-dx': `${sp.offsetFromCenterX}px`,
                '--card-pop-dy': `${sp.offsetFromCenterY}px`,
                '--card-pop-ex': `${ep.offsetFromCenterX}px`,
                '--card-pop-ey': `${ep.offsetFromCenterY}px`,
                '--card-pop-start-scale': String(cardPopupCfg.startScalePct / 100),
                '--card-pop-end-scale': String(cardPopupCfg.endScalePct / 100),
                animationDuration: `${cardPopupCfg.flightMs}ms`,
              } as CSSProperties;

              return (
                <div
                  key={pop.id}
                  data-testid="damage-popup"
                  data-popup-compact={isSmall ? 'true' : 'false'}
                  data-popup-edge={sp.edge}
                  data-popup-font-px={fontPx}
                  data-popup-start-x={Math.round(sp.x)}
                  data-popup-start-y={Math.round(sp.y)}
                  data-popup-end-x={Math.round(ep.x)}
                  data-popup-end-y={Math.round(ep.y)}
                  style={flightStyle}
                  className={`pointer-events-none absolute whitespace-nowrap overflow-visible font-display font-bold tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] anim-card-popup-flight ${colorClass}`}
                >
                  <span
                    style={{
                      animationDelay: `${cardPopupCfg.flightMs}ms`,
                      animationDuration: `${CARD_POPUP_SETTLE_MS}ms`,
                    }}
                    className="inline-flex items-center gap-0.5 anim-card-popup-pop-fade"
                  >
                    {innerContent}
                  </span>
                </div>
              );
            })}
          </div>
        )}

      {isMothership ? (
        (() => {
          const msMk = Math.max(1, Math.min(10, Math.floor(unit.mothershipMk ?? 1)));
          const hpPct =
            unit.derived.maxHp > 0
              ? Math.max(0, Math.min(100, Math.round((unit.hp / unit.derived.maxHp) * 100)))
              : 0;
          const shieldPct =
            unit.derived.maxShield > 0
              ? Math.max(
                  0,
                  Math.min(100, Math.round((unit.shield / unit.derived.maxShield) * 100))
                )
              : 0;
          const battleSnap = useGameStore.getState().battle;
          const escortsInBattle =
            mothershipEscortsInBattle ??
            (battleSnap?.units.filter(
              (u) => u.side === unit.side && u.isMothershipEscort && u.alive
            ).length ?? 0);
          const poolLeft =
            mothershipPoolRemaining ?? battleSnap?.fleetEventPoolRemaining ?? 0;
          const skillIds = unit.mothershipSkillIds ?? [];
          return (
            <div
              data-testid={`mothership-card-body-${unit.id}`}
              className="flex flex-col gap-1.5 min-w-0 w-full"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <div className="relative shrink-0 w-7 h-7 rounded-md border border-amber-400/70 bg-amber-950/70 flex items-center justify-center">
                    <span
                      data-testid={`mothership-class-icon-${unit.id}`}
                      className="material-symbols-outlined text-[18px] leading-none text-amber-300 select-none"
                      aria-hidden="true"
                    >
                      sailing
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      data-testid={`mothership-card-header-${unit.id}`}
                      className="text-[13px] font-bold text-amber-200 leading-tight break-words"
                    >
                      {t('mothership.card.header', {
                        roman: formatRomanMk(msMk),
                        name: unit.name,
                      })}
                    </div>
                    <div
                      data-testid={`mothership-card-escorts-${unit.id}`}
                      className="mt-0.5 text-[11px] font-mono-nums text-slate-200 break-words"
                    >
                      {t('mothership.card.escortsLine', {
                        inBattle: escortsInBattle,
                        pool: poolLeft,
                      })}
                    </div>
                  </div>
                </div>
                {onInspect && (
                  <button
                    type="button"
                    data-testid={`unit-row-info-${unit.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspect();
                    }}
                    aria-label={t('battle.inspectUnit')}
                    title={t('battle.inspectUnit')}
                    className="min-w-[44px] min-h-[44px] rounded-md border border-amber-500/50 bg-slate-900/90 hover:bg-slate-800 text-amber-200 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                  <span
                    data-testid={`mothership-card-hp-text-${unit.id}`}
                    className="font-semibold text-rose-200"
                  >
                    {t('mothership.card.hpCarried', { pct: hpPct })}
                  </span>
                  <span className="text-slate-300 shrink-0">
                    {unit.hp}/{unit.derived.maxHp}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full w-full ${hpBarColor}`}
                    style={{
                      transform: `scaleX(${hpRatio})`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                  <span
                    data-testid={`mothership-card-shield-text-${unit.id}`}
                    className="font-semibold text-sky-200"
                  >
                    {t('mothership.card.shieldLine', { pct: shieldPct })}
                  </span>
                  <span className="text-slate-300 shrink-0">
                    {unit.shield}/{unit.derived.maxShield}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full w-full ${
                      shieldBroken ? 'bg-red-500/60' : 'bg-sky-400'
                    }`}
                    style={{
                      transform: `scaleX(${
                        unit.derived.maxShield > 0 ? shdRatio : 0
                      })`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
              </div>

              {skillIds.length > 0 && (
                <div
                  data-testid={`mothership-skills-${unit.id}`}
                  className="flex flex-wrap gap-1 pt-0.5 min-w-0"
                >
                  {skillIds.map((sid) => (
                    <span
                      key={sid}
                      className="px-1.5 py-0.5 rounded border border-amber-500/40 bg-slate-900/80 text-[10px] font-medium text-amber-100 break-words"
                    >
                      {t(`skill.${sid}.name` as TranslationKey)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })()
      ) : isGuardian ? (
        <div
          data-testid={`guardian-card-body-${unit.id}`}
          className="flex flex-col gap-1.5 min-w-0 w-full"
        >
          {/* Header: Carrier icon badge + full name "[Thủ hộ <tên quốc gia>]" + "Mẫu hạm" class + Lv + Info */}
          <div className="flex items-start justify-between gap-1.5 min-w-0">
            <div className="flex items-start gap-1.5 min-w-0 flex-1">
              <div className="relative shrink-0 w-7 h-7 rounded-md border border-sky-400/55 bg-slate-900/90 flex items-center justify-center">
                <span
                  data-testid={`guardian-class-icon-${unit.id}`}
                  className="material-symbols-outlined text-[18px] leading-none select-none"
                  style={{ color: teamVars.accent }}
                  aria-hidden="true"
                >
                  {guardianSymbol}
                </span>
                {frontBlocked && (
                  <span
                    data-testid={`unit-row-lock-${unit.id}`}
                    title={t('radar.invalidFrontAlive')}
                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#070B12] border border-amber-400 flex items-center justify-center"
                  >
                    <Lock className="w-2.5 h-2.5 text-amber-300" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    data-testid={`guardian-card-name-${unit.id}`}
                    title={unit.name}
                    style={{
                      color: isActiveTurn ? 'var(--turn-active-text)' : teamVars.accent,
                    }}
                    className="text-[13px] font-bold leading-tight break-words min-w-0"
                  >
                    {unit.name}
                  </span>
                  {isTargeted && (
                    <Crosshair
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isEnemy ? 'text-red-400' : 'text-emerald-400'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div
                  data-testid={`guardian-card-class-${unit.id}`}
                  className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-300 font-mono-nums leading-tight min-w-0"
                >
                  <span
                    className="material-symbols-outlined text-[13px] leading-none text-sky-300 shrink-0 select-none"
                    aria-hidden="true"
                  >
                    {guardianSymbol}
                  </span>
                  <span className="truncate">{roleLabel}</span>
                  <span className="text-slate-400 shrink-0">
                    · {t('common.levelShort')}
                    {unit.level}
                  </span>
                </div>
              </div>
            </div>

            {onInspect && (
              <button
                type="button"
                data-testid={`unit-row-info-${unit.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect();
                }}
                aria-label={t('battle.inspectUnit')}
                title={t('battle.inspectUnit')}
                className="min-w-[44px] min-h-[44px] rounded-md border border-slate-700/80 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-sky-300 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <Info className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Normal HP / Shield / SP bars */}
          <div className="w-full min-w-0 space-y-1">
            <div className="flex items-center gap-1 min-w-0">
              <div className="flex-1 min-w-[20px] h-2 rounded-full bg-slate-900 border border-slate-800/90 overflow-hidden">
                <div
                  className={`h-full w-full ${hpBarColor}`}
                  style={{
                    transform: `scaleX(${hpRatio})`,
                    transformOrigin: 'left center',
                  }}
                />
              </div>
              <span className="text-right font-mono-nums text-[12px] font-semibold text-slate-200 shrink-0">
                {unit.hp}/{unit.derived.maxHp}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 items-center min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <div className="flex-1 min-w-[14px] h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full w-full ${
                      shieldBroken ? 'bg-red-500/60' : 'bg-sky-400'
                    }`}
                    style={{
                      transform: `scaleX(${
                        unit.derived.maxShield > 0 ? shdRatio : 0
                      })`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
                <span
                  className={`text-right font-mono-nums text-[12px] shrink-0 ${
                    shieldBroken ? 'text-red-300 line-through' : 'text-sky-300'
                  }`}
                >
                  {unit.shield}
                </span>
              </div>

              <div className="flex items-center gap-1 min-w-0">
                <div className="flex-1 min-w-[14px] h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    data-testid={`unit-row-sp-fill-${unit.id}`}
                    className={`h-full w-full ${SP_COLOR_TOKENS.barFillClass}`}
                    style={{
                      transform: `scaleX(${unit.derived.maxSp > 0 ? spRatio : 0})`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
                <span
                  data-testid={`unit-row-sp-value-${unit.id}`}
                  className={`text-right font-mono-nums text-[12px] shrink-0 ${SP_COLOR_TOKENS.textClass}`}
                >
                  {unit.sp}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Guardian Chips STACKED VERTICALLY */}
          <div
            data-testid={`guardian-chips-${unit.id}`}
            className="flex flex-col items-stretch gap-1 w-full min-w-0"
          >
            {guardianChips.map((chip) => (
              <div
                key={chip.kind}
                data-testid={`guardian-chip-${chip.kind}-${unit.id}`}
                className={`w-full min-w-0 rounded border px-1.5 py-0.5 text-[11px] font-semibold leading-tight truncate ${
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
        </div>
      ) : (
        <div className="flex items-center gap-2 min-w-0">
          {/* 1. Role / Team Shape Icon */}
          <div className="relative shrink-0">
            <RoleBadgeSvg
              classId={unit.classId}
              side={unit.side}
              isPlayer={unit.isPlayer}
              isBoss={unit.isBoss}
              color={teamVars.accent}
            />
            {frontBlocked && (
              <span
                data-testid={`unit-row-lock-${unit.id}`}
                title={t('radar.invalidFrontAlive')}
                className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#070B12] border border-amber-400 flex items-center justify-center"
              >
                <Lock className="w-2.5 h-2.5 text-amber-300" />
              </span>
            )}
          </div>

          {/* 2. Short Name + Class & Level */}
          <div className="w-[96px] xl:w-[116px] shrink-0 min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              {unit.isBoss && (
                <Skull
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--team-boss)' }}
                />
              )}
              {(() => {
                const rankMeta = getBattleUnitRankMeta(resolveBattleUnitRank(unit));
                return (
                  <>
                    {rankMeta.icon && (
                      <span
                        data-testid={`unit-card-rank-icon-${unit.id}`}
                        data-rank-icon={rankMeta.icon}
                        className="material-symbols-outlined shrink-0 text-[13px] leading-none select-none"
                        style={{ color: unit.alive ? rankMeta.color : '#64748b' }}
                        aria-hidden="true"
                      >
                        {rankMeta.icon}
                      </span>
                    )}
                    <span
                      title={unit.name}
                      style={{
                        color: unit.alive ? rankMeta.color : '#94a3b8',
                      }}
                      className="text-[13px] font-bold leading-tight whitespace-nowrap truncate"
                    >
                      {shortName}
                    </span>
                  </>
                );
              })()}
              {isTargeted && (
                <Crosshair
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isEnemy ? 'text-red-400' : 'text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
              )}
              {unit.isPlayer && autoActive && (
                <span className="text-[11px] font-mono-nums font-bold text-emerald-300 shrink-0">
                  {t('auto.badge')}
                </span>
              )}
            </div>
            <div className="text-[12px] text-slate-400 font-mono-nums leading-tight truncate">
              {roleLabel} · {t('common.levelShort')}
              {unit.level}
            </div>
          </div>

          {/* 3. Fixed-Width Tabular HP Bar + Shield & SP Bars (zero layout shift via scaleX) */}
          <div className="flex-1 min-w-0 space-y-1">
            {/* HP line */}
            <div className="flex items-center gap-1 min-w-0">
              <div className="flex-1 min-w-[20px] h-2 rounded-full bg-slate-900 border border-slate-800/90 overflow-hidden">
                <div
                  className={`h-full w-full ${hpBarColor}`}
                  style={{
                    transform: `scaleX(${hpRatio})`,
                    transformOrigin: 'left center',
                  }}
                />
              </div>
              <span className="w-[58px] text-right font-mono-nums text-[12px] font-semibold text-slate-200 shrink-0">
                {unit.hp}/{unit.derived.maxHp}
              </span>
            </div>

            {/* Shield + SP compact dual bars */}
            <div className="grid grid-cols-2 gap-1 items-center min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <div className="flex-1 min-w-[14px] h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full w-full ${
                      shieldBroken ? 'bg-red-500/60' : 'bg-sky-400'
                    }`}
                    style={{
                      transform: `scaleX(${
                        unit.derived.maxShield > 0 ? shdRatio : 0
                      })`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
                <span
                  className={`w-[28px] text-right font-mono-nums text-[12px] shrink-0 ${
                    shieldBroken ? 'text-red-300 line-through' : 'text-sky-300'
                  }`}
                >
                  {unit.shield}
                </span>
              </div>

              <div className="flex items-center gap-1 min-w-0">
                <div className="flex-1 min-w-[14px] h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    data-testid={`unit-row-sp-fill-${unit.id}`}
                    className={`h-full w-full ${SP_COLOR_TOKENS.barFillClass}`}
                    style={{
                      transform: `scaleX(${unit.derived.maxSp > 0 ? spRatio : 0})`,
                      transformOrigin: 'left center',
                    }}
                  />
                </div>
                <span
                  data-testid={`unit-row-sp-value-${unit.id}`}
                  className={`w-[24px] text-right font-mono-nums text-[12px] shrink-0 ${SP_COLOR_TOKENS.textClass}`}
                >
                  {unit.sp}
                </span>
              </div>
            </div>
          </div>

          {/* 4. >=44px Info Button */}
          <div className="shrink-0 flex items-center gap-1">
            {onInspect && (
              <button
                type="button"
                data-testid={`unit-row-info-${unit.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect();
                }}
                aria-label={t('battle.inspectUnit')}
                title={t('battle.inspectUnit')}
                className="min-w-[44px] min-h-[44px] rounded-md border border-slate-700/80 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-sky-300 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <Info className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Dynamic Status Area (omitted when statusRows === 0) */}
      {effectiveStatusRows > 0 && (
        <FixedStatusArea
          statuses={unit.statuses}
          rows={effectiveStatusRows}
          unit={unit}
          unitTitle={unit.name}
          badgeLayout={statusSettings.badgeLayout}
          chipSize={statusSettings.statusChipSize}
          iconMods={iconMods}
          showLabels={showStatusLabels}
          fallbackWidthPx={CARD_STATUS_FALLBACK_WIDTH_PX}
          scrollOnOverflow={statusRows !== undefined}
          showOverflowMarkInScroll={statusRows !== undefined}
          rootTestId={`card-status-row-${unit.id}`}
          chipTestIdPrefix={`card-status-chip-${unit.id}`}
          labelTestIdPrefix={`card-status-label-${unit.id}`}
          overflowTestId={`card-status-overflow-${unit.id}`}
        />
      )}
    </div>
  );
});
