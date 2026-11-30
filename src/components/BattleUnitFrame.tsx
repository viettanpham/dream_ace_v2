import { memo, useRef } from 'react';
import { Lock } from 'lucide-react';
import { getStatusEntry, isDebuffType } from '../data/statusEffects';
import { useI18n } from '../i18n';
import type { ActiveStatusEffect, MechClassId } from '../types/game';

export interface BattleUnitFrameProps {
  unitId: string;
  name: string;
  level: number;
  classId: MechClassId;
  side: 'ally' | 'enemy';
  isPlayer: boolean;
  isBoss?: boolean;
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
  onSelectUnit?: (unitId: string) => void;
  onInspectUnit?: (unitId: string) => void;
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
  onSelectUnit,
  onInspectUnit,
}: BattleUnitFrameProps) {
  const { t } = useI18n();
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

  const borderClass = isActiveTurn
    ? 'border-orange-400 bg-[#151E2E]'
    : isTargeted || isSelected
    ? 'border-white bg-[#101928]'
    : 'border-slate-700/80 bg-[#0C121D]/95 hover:bg-[#111927]';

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

  return (
    <div
      data-testid={`unit-frame-${unitId}`}
      data-unit-id={unitId}
      data-acting={isActiveTurn ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      data-selected={isSelected ? 'true' : 'false'}
      data-unit-down={alive ? 'false' : 'true'}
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
      title={name}
      className={`relative w-full min-w-0 min-h-[44px] overflow-hidden rounded-md border px-1.5 py-1 flex flex-col justify-between gap-0.5 select-none transition-colors ${borderClass} ${
        isClickable ? 'cursor-pointer' : ''
      } ${!alive ? 'opacity-40' : isStealthed ? 'border-dashed opacity-75' : frontBlocked ? 'opacity-65' : ''}`}
    >
      {/* Line 1: Ship icon on LEFT (both sides), [Lv], truncated ship name */}
      <div className="flex items-center gap-1 min-w-0">
        <div className="relative shrink-0 flex items-center justify-center">
          <FrameRoleIcon
            classId={classId}
            side={side}
            isPlayer={isPlayer}
            color={iconColor}
          />
          {alive && frontBlocked && (
            <Lock
              className="w-2.5 h-2.5 text-amber-300 absolute -bottom-0.5 -right-0.5 bg-[#070B12] rounded-full"
              aria-hidden="true"
            />
          )}
        </div>
        <span
          data-testid={`unit-frame-lv-${unitId}`}
          className="shrink-0 px-1 rounded border border-slate-700/80 bg-slate-900 font-mono-nums text-[10px] leading-[14px] text-slate-300"
        >
          [{level}]
        </span>
        <span
          data-testid={`unit-frame-name-${unitId}`}
          className={`min-w-0 flex-1 text-[11px] font-semibold leading-tight whitespace-nowrap truncate ${
            !alive ? 'line-through text-slate-400' : 'text-slate-100'
          }`}
        >
          {name}
        </span>
      </div>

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
              className="shrink-0 font-mono-nums text-[10px] leading-none font-semibold text-emerald-400"
            >
              ▲{buffCount}
            </span>
          )}
          {debuffCount > 0 && (
            <span
              data-testid={`unit-frame-debuff-${unitId}`}
              className="shrink-0 font-mono-nums text-[10px] leading-none font-semibold text-red-400"
            >
              ▼{debuffCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
