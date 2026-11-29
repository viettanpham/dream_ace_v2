import { memo } from 'react';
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
  reducedMotion: boolean;
  shieldLabel: string;
  nameTagWidth: number;
  onTap: (unitId: string) => void;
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
  reducedMotion,
  shieldLabel,
  nameTagWidth,
  onTap,
}: RadarBlipProps) {
  const titleText = `${name} · HP ${hp}/${maxHp} · ${shieldLabel} ${shield}/${maxShield}`;

  if (!alive) {
    const cross = Math.max(4, Number((radius * 0.65).toFixed(1)));
    return (
      <g
        data-testid={`radar-blip-${id}`}
        data-unit-id={id}
        data-unit-down="true"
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
  const hasShield = shield > 0;
  const strokeColor = hasShield ? '#38bdf8' : '#0f172a';
  const strokeWidth = hasShield ? 2 : 1.1;
  const hitSize = Math.max(24, radius * 2 + 6);
  const bracketOuter = radius + 4.5;
  const bracketArm = Math.max(3, Math.round(radius * 0.4));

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
      data-selected={isSelected ? 'true' : 'false'}
      data-targeted={isTargeted ? 'true' : 'false'}
      transform={`translate(${x}, ${y})`}
      role="button"
      tabIndex={0}
      aria-label={titleText}
      onClick={() => onTap(id)}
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

      {isActor && (
        <circle
          data-testid={`radar-blip-actor-ring-${id}`}
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          cx="0"
          cy="0"
          r={radius + 2.5}
          fill="none"
          stroke="#f97316"
          strokeWidth="2"
          className={reducedMotion ? undefined : 'animate-pulse'}
        />
      )}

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

      {shape === 'player-hex' && (
        <polygon
          data-testid={`radar-blip-shape-${id}`}
          points={getPolygonPoints(6, radius, -90)}
          fill={fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}
      {shape === 'ally-circle' && (
        <circle
          data-testid={`radar-blip-shape-${id}`}
          cx="0"
          cy="0"
          r={radius}
          fill={fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      )}
      {shape === 'enemy-diamond' && (
        <polygon
          data-testid={`radar-blip-shape-${id}`}
          points={getDiamondPoints(radius)}
          fill={fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="miter"
        />
      )}
      {shape === 'boss-fortress' && (
        <polygon
          data-testid={`radar-blip-shape-${id}`}
          points={getFortressPoints(radius)}
          fill={fill}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="miter"
        />
      )}

      {isPlayer && (
        <g transform={`translate(0, ${radius + 2})`}>
          <rect
            x={-nameTagWidth / 2}
            y="0"
            width={nameTagWidth}
            height="10"
            rx="2.5"
            fill="rgba(5, 10, 18, 0.92)"
          />
          <text
            data-testid="radar-blip-player-name"
            x="0"
            y="7.6"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill={isActor ? '#fef08a' : '#f1f5f9'}
          >
            {shortName}
          </text>
        </g>
      )}
    </g>
  );
});
