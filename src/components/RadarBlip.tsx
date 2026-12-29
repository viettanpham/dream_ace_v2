import { memo } from 'react';
import { useI18n } from '../i18n';
import type { CapitalGuardianOverlordModeId } from '../types/game';
import { computeLiquidFillMetrics } from '../utils/battleDisplay';
import {
  getBattleUnitRankMeta,
  resolveBattleUnitRank,
  type BattleUnitRank,
} from '../utils/battleUnitRank';
import { getGuardianModeAccentColor } from '../utils/guardianDisplay';
import {
  getDiamondPoints,
  getFortressPoints,
  getPolygonPoints,
  type MarkerShapeKind,
} from './BattleRadarView';

export interface RadarBlipProps {
  id: string;
  name: string;
  shortName: string;
  shape: MarkerShapeKind;
  alive: boolean;
  isPlayer: boolean;
  side?: 'ally' | 'enemy';
  guardianMode?: CapitalGuardianOverlordModeId | null;
  guardianModeLabel?: string | null;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  isActor: boolean;
  isSelected: boolean;
  isTargeted: boolean;
  isHovered?: boolean;
  rank?: BattleUnitRank;
  hasBuff?: boolean;
  hasDebuff?: boolean;
  reducedMotion: boolean;
  shieldLabel: string;
  nameTagWidth: number;
  onHover?: (unitId: string | null) => void;
  onTap: (unitId: string) => void;
  onLongPressStart?: (unitId: string) => void;
  onLongPressCancel?: () => void;
}

function getHpBandColor(hp: number, maxHp: number): {
  fill: string;
  band: 'green' | 'amber' | 'red';
} {
  const pct = maxHp > 0 ? (hp / maxHp) * 100 : 0;
  if (pct >= 50) return { fill: '#22c55e', band: 'green' };
  if (pct >= 25) return { fill: '#f59e0b', band: 'amber' };
  return { fill: '#ef4444', band: 'red' };
}

export const RadarBlip = memo(function RadarBlip({
  id,
  name,
  shortName,
  shape,
  alive,
  isPlayer,
  side = 'enemy',
  guardianMode = null,
  guardianModeLabel = null,
  x,
  y,
  radius,
  hp,
  maxHp,
  shield,
  maxShield,
  isActor,
  isSelected,
  isTargeted,
  isHovered = false,
  rank,
  hasBuff = false,
  hasDebuff = false,
  reducedMotion,
  shieldLabel,
  nameTagWidth,
  onHover,
  onTap,
  onLongPressStart,
  onLongPressCancel,
}: RadarBlipProps) {
  const { t } = useI18n();
  const titleText = `${name} · HP ${hp}/${maxHp} · ${shieldLabel} ${shield}/${maxShield}`;

  if (!alive) {
    const cross = Math.max(4, Number((radius * 0.65).toFixed(1)));
    return (
      <g
        data-testid={`radar-blip-${id}`}
        data-unit-id={id}
        data-unit-down="true"
        data-marker-shape={shape}
        data-visual-radius={radius}
        transform={`translate(${x}, ${y})`}
        opacity={0.5}
        pointerEvents="none"
      >
        <title>{titleText}</title>
        <path
          data-testid={`radar-blip-dead-x-${id}`}
          d={`M ${-cross} ${-cross} L ${cross} ${cross} M ${cross} ${-cross} L ${-cross} ${cross}`}
          stroke="#64748b"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    );
  }

  const { fill, band } = getHpBandColor(hp, maxHp);
  const liquid = computeLiquidFillMetrics(hp, maxHp, shield, maxShield, radius);
  const safeClipId = `radar-blip-clip-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const hasShield = shield > 0;
  const hitSize = Math.max(24, radius * 2 + 6);
  const bracketOuter = radius + 4.5;
  const bracketArm = Math.max(3, Math.round(radius * 0.4));
  const actorBracketOuter = Number((radius + 2.2).toFixed(1));
  const actorBracketArm = Math.max(2.6, Number((radius * 0.42).toFixed(1)));
  const actorScale = isActor ? 1.5 : 1;
  const dotR = Math.max(1.8, Math.min(3, Number((radius * 0.28).toFixed(1))));
  const dotDiameter = Number((dotR * 2).toFixed(1));
  const modeAccent = getGuardianModeAccentColor(guardianMode);
  const guardianRingColor =
    modeAccent ?? (side === 'ally' ? '#38bdf8' : '#f97316');
  const resolvedRank = rank ?? resolveBattleUnitRank({ isPlayer });
  const rankMeta = getBattleUnitRankMeta(resolvedRank);
  const showTag = shape !== 'guardian' && (isHovered || isSelected);

  return (
    <g
      data-testid={`radar-blip-${id}`}
      data-unit-id={id}
      data-unit-down="false"
      data-marker-shape={shape}
      data-visual-radius={radius}
      data-hp-band={band}
      data-has-shield={hasShield ? 'true' : 'false'}
      data-acting={isActor ? 'true' : 'false'}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-selected={isSelected ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      data-rank={resolvedRank}
      transform={`translate(${x}, ${y})`}
      role="button"
      tabIndex={0}
      aria-label={titleText}
      onClick={() => onTap(id)}
      onPointerDown={onLongPressStart ? () => onLongPressStart(id) : undefined}
      onPointerUp={onLongPressCancel}
      onPointerCancel={onLongPressCancel}
      onMouseEnter={onHover ? () => onHover(id) : undefined}
      onMouseLeave={() => {
        onLongPressCancel?.();
        onHover?.(null);
      }}
      onFocus={onHover ? () => onHover(id) : undefined}
      onBlur={onHover ? () => onHover(null) : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap(id);
        }
      }}
      className="cursor-pointer focus:outline-none"
    >
      <title>{titleText}</title>

      <rect
        data-testid={`radar-hit-area-${id}`}
        x={-hitSize / 2}
        y={-hitSize / 2}
        width={hitSize}
        height={hitSize}
        rx={4}
        fill="transparent"
      />

      {isSelected && (
        <circle
          data-testid={`radar-blip-selected-ring-${id}`}
          cx="0"
          cy="0"
          r={radius + 4}
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
      )}

      {isTargeted && (
        <path
          data-testid={`radar-blip-target-brackets-${id}`}
          d={`M ${-bracketOuter} ${-bracketOuter + bracketArm} V ${-bracketOuter} H ${-bracketOuter + bracketArm}
              M ${bracketOuter - bracketArm} ${-bracketOuter} H ${bracketOuter} V ${-bracketOuter + bracketArm}
              M ${bracketOuter} ${bracketOuter - bracketArm} V ${bracketOuter} H ${bracketOuter - bracketArm}
              M ${-bracketOuter + bracketArm} ${bracketOuter} H ${-bracketOuter} V ${bracketOuter - bracketArm}`}
          fill="none"
          stroke="#ef4444"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}

      {/* Acting unit scales marker + dots together (1.5x in large) and adds 4 white corner brackets */}
      <g
        data-testid={`radar-blip-scale-${id}`}
        data-scale={String(actorScale)}
        transform={isActor ? 'scale(1.5)' : undefined}
      >
        {shape !== 'guardian' && (
          <defs>
            <clipPath id={safeClipId}>
              {shape === 'player-hex' && (
                <polygon points={getPolygonPoints(6, liquid.fillRadius, -90)} />
              )}
              {shape === 'ally-circle' && (
                <circle cx="0" cy="0" r={liquid.fillRadius} />
              )}
              {shape === 'enemy-diamond' && (
                <polygon points={getDiamondPoints(liquid.fillRadius)} />
              )}
              {shape === 'boss-fortress' && (
                <polygon points={getFortressPoints(liquid.fillRadius)} />
              )}
            </clipPath>
          </defs>
        )}

        {shape === 'player-hex' && (
          <polygon
            data-testid={`radar-blip-shape-${id}`}
            points={getPolygonPoints(6, radius, -90)}
            fill="#000000"
            stroke={liquid.outlineColor}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        )}
        {shape === 'ally-circle' && (
          <circle
            data-testid={`radar-blip-shape-${id}`}
            cx="0"
            cy="0"
            r={radius}
            fill="#000000"
            stroke={liquid.outlineColor}
            strokeWidth="1"
          />
        )}
        {shape === 'enemy-diamond' && (
          <polygon
            data-testid={`radar-blip-shape-${id}`}
            points={getDiamondPoints(radius)}
            fill="#000000"
            stroke={liquid.outlineColor}
            strokeWidth="1"
            strokeLinejoin="miter"
          />
        )}
        {shape === 'boss-fortress' && (
          <polygon
            data-testid={`radar-blip-shape-${id}`}
            points={getFortressPoints(radius)}
            fill="#000000"
            stroke={liquid.outlineColor}
            strokeWidth="1"
            strokeLinejoin="miter"
          />
        )}

        {/* Liquid fill inside non-guardian team shape with thin dark gap from 1px outline */}
        {shape !== 'guardian' && (
          <g
            data-testid={`radar-liquid-${id}`}
            clipPath={`url(#${safeClipId})`}
            pointerEvents="none"
          >
            <rect
              data-testid={`radar-liquid-bg-${id}`}
              x={-liquid.fillRadius}
              y={-liquid.fillRadius}
              width={liquid.fillRadius * 2}
              height={liquid.fillRadius * 2}
              fill="#000000"
            />
            <rect
              data-testid={`radar-liquid-hp-${id}`}
              data-hp-ratio={liquid.hpRatio.toFixed(4)}
              x={-liquid.fillRadius}
              y={liquid.hpY}
              width={liquid.fillRadius * 2}
              height={liquid.hpHeight}
              fill="#22c55e"
            />
            <rect
              data-testid={`radar-liquid-shield-${id}`}
              data-shield-ratio={liquid.shieldRatio.toFixed(4)}
              x={-liquid.fillRadius}
              y={liquid.shieldY}
              width={liquid.fillRadius * 2}
              height={liquid.shieldHeight}
              fill="#38bdf8"
              fillOpacity={0.65}
            />
          </g>
        )}

        {shape === 'guardian' && (
          <g data-testid={`radar-blip-shape-${id}`}>
            <circle
              data-testid={`radar-guardian-double-ring-outer-${id}`}
              cx="0"
              cy="0"
              r={radius + 2.5}
              fill="none"
              stroke={guardianRingColor}
              strokeWidth="1.8"
            />
            <circle
              data-testid={`radar-guardian-double-ring-inner-${id}`}
              cx="0"
              cy="0"
              r={radius}
              fill={fill}
              stroke={guardianRingColor}
              strokeWidth="2.2"
            />
          </g>
        )}

        {/* Large buff / debuff dots (green top, red lower right, no numbers) */}
        {(hasBuff || hasDebuff) && (
          <g data-testid={`radar-status-dots-${id}`}>
            {hasBuff && (
              <circle
                data-testid={`radar-buff-dot-${id}`}
                data-dot-kind="buff"
                data-dot-size={dotDiameter}
                cx={Number((radius * 0.52).toFixed(1))}
                cy={Number((-radius * 0.85).toFixed(1))}
                r={dotR}
                fill="#22c55e"
                stroke="#052e16"
                strokeWidth="0.7"
              />
            )}
            {hasDebuff && (
              <circle
                data-testid={`radar-debuff-dot-${id}`}
                data-dot-kind="debuff"
                data-dot-size={dotDiameter}
                cx={Number((radius * 0.86).toFixed(1))}
                cy={Number((-radius * 0.42).toFixed(1))}
                r={dotR}
                fill="#ef4444"
                stroke="#450a0a"
                strokeWidth="0.7"
              />
            )}
          </g>
        )}

        {/* Rank icon centered inside dot for ranked units */}
        {shape !== 'guardian' && rankMeta.icon && (
          <text
            data-testid={`radar-blip-rank-icon-${id}`}
            data-rank-icon={rankMeta.icon}
            x="0"
            y="0"
            textAnchor="middle"
            dominantBaseline="central"
            className="material-symbols-outlined select-none pointer-events-none"
            fontSize={Math.max(8, Math.round(radius * 1.15))}
            fill={rankMeta.color}
            stroke="#020617"
            strokeWidth="0.6"
            paintOrder="stroke"
          >
            {rankMeta.icon}
          </text>
        )}

        {/* Four white corner brackets for acting unit */}
        {isActor && (
          <path
            data-testid={`radar-acting-brackets-${id}`}
            d={`M ${-actorBracketOuter} ${-actorBracketOuter + actorBracketArm} V ${-actorBracketOuter} H ${-actorBracketOuter + actorBracketArm}
                M ${actorBracketOuter - actorBracketArm} ${-actorBracketOuter} H ${actorBracketOuter} V ${-actorBracketOuter + actorBracketArm}
                M ${actorBracketOuter} ${actorBracketOuter - actorBracketArm} V ${actorBracketOuter} H ${actorBracketOuter - actorBracketArm}
                M ${-actorBracketOuter + actorBracketArm} ${actorBracketOuter} H ${-actorBracketOuter} V ${actorBracketOuter - actorBracketArm}`}
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        )}
      </g>

      {shape === 'guardian' ? (
        <g transform={`translate(0, ${radius + 4})`}>
          <rect
            x={-Math.max(36, nameTagWidth / 2)}
            y="0"
            width={Math.max(72, nameTagWidth)}
            height={guardianModeLabel ? '22' : '12'}
            rx="3"
            fill="rgba(5, 10, 18, 0.92)"
          />
          <text
            data-testid={`radar-guardian-label-${id}`}
            x="0"
            y="9"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill="#f8fafc"
          >
            {t('guardian.radarLabel')}
          </text>
          {guardianModeLabel && (
            <text
              data-testid={`radar-guardian-mode-text-${id}`}
              x="0"
              y="19"
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill={modeAccent ?? '#fde68a'}
            >
              {guardianModeLabel}
            </text>
          )}
        </g>
      ) : (
        showTag && (
          <g
            data-testid={`radar-blip-name-tag-${id}`}
            transform={`translate(0, ${radius + 3})`}
            pointerEvents="none"
          >
            {(() => {
              const iconPad = rankMeta.icon ? 10 : 0;
              const tagW = Math.max(nameTagWidth + iconPad, shortName.length * 5.2 + 12 + iconPad);
              return (
                <>
                  <rect
                    x={-tagW / 2}
                    y="0"
                    width={tagW}
                    height="12"
                    rx="3"
                    fill="rgba(5, 10, 18, 0.94)"
                    stroke={rankMeta.color}
                    strokeOpacity="0.45"
                    strokeWidth="0.6"
                  />
                  {rankMeta.icon && (
                    <text
                      x={-tagW / 2 + 7}
                      y="6"
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="material-symbols-outlined select-none"
                      fontSize="8.5"
                      fill={rankMeta.color}
                    >
                      {rankMeta.icon}
                    </text>
                  )}
                  <text
                    data-testid={isPlayer ? 'radar-blip-player-name' : `radar-blip-name-${id}`}
                    x={iconPad / 2}
                    y="8.6"
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fill={rankMeta.color}
                  >
                    {shortName}
                  </text>
                </>
              );
            })()}
          </g>
        )
      )}
    </g>
  );
});
