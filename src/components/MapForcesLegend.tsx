import { BtnIcon } from './BtnIcon';
import type { ReactNode } from 'react';
import { Skull, X } from 'lucide-react';
import type { RegularForceKind } from '../types/game';
import { useI18n } from '../i18n';
import { SHIP_COLOR, SHIP_HULL } from '../utils/mapFxDraw';

/**
 * Inline SVG medal centered at (0, 0), radius ~5.5 with two short ribbon lines above.
 * Each fleet kind has a unique metallic palette AND a unique inner shape (star / flag / dot)
 * so color is never the sole differentiator.
 */
export function ForceMedalGlyph({
  kind,
  scale = 1,
}: {
  kind: RegularForceKind;
  scale?: number;
}) {
  const palette =
    kind === 'commander'
      ? {
          discFill: '#F59E0B',
          discStroke: '#FEF08A',
          ribbon: '#DC2626',
          inner: '#451A03',
          mark: 'star' as const,
        }
      : kind === 'national'
      ? {
          discFill: '#CBD5E1',
          discStroke: '#F8FAFC',
          ribbon: '#2563EB',
          inner: '#0F172A',
          mark: 'flag' as const,
        }
      : {
          discFill: '#B45309',
          discStroke: '#FDBA74',
          ribbon: '#78350F',
          inner: '#FFFBEB',
          mark: 'dot' as const,
        };

  return (
    <g
      data-testid={`force-medal-${kind}`}
      data-medal-kind={kind}
      data-medal-mark={palette.mark}
      transform={scale !== 1 ? `scale(${scale})` : undefined}
    >
      {/* Two short ribbon lines */}
      <line
        x1="-3.2"
        y1="-7.5"
        x2="-1.5"
        y2="-3.6"
        stroke={palette.ribbon}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="3.2"
        y1="-7.5"
        x2="1.5"
        y2="-3.6"
        stroke={palette.ribbon}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Medal circle */}
      <circle
        cx="0"
        cy="1.2"
        r="5.4"
        fill={palette.discFill}
        stroke={palette.discStroke}
        strokeWidth="1.15"
      />
      {/* Unique inner mark */}
      {palette.mark === 'star' && (
        <path
          data-medal-mark="star"
          d="M 0 -2.4 L 0.9 -0.3 L 3.1 -0.2 L 1.4 1.2 L 1.9 3.3 L 0 2.1 L -1.9 3.3 L -1.4 1.2 L -3.1 -0.2 L -0.9 -0.3 Z"
          fill={palette.inner}
        />
      )}
      {palette.mark === 'flag' && (
        <g data-medal-mark="flag">
          <line
            x1="-2"
            y1="-1.8"
            x2="-2"
            y2="3.8"
            stroke={palette.inner}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M -1.5 -1.6 L 2.8 -0.6 L -1.5 1.1 Z"
            fill={palette.inner}
          />
        </g>
      )}
      {palette.mark === 'dot' && (
        <circle
          data-medal-mark="dot"
          cx="0"
          cy="1.2"
          r="2"
          fill={palette.inner}
        />
      )}
    </g>
  );
}

export type ForcePillIconKind = 'shield' | 'radar' | 'crosshair' | 'swords';

/**
 * Distinct inline SVG icon centered at (0, 0) within ~(-4.5..4.5) for map pills and legend.
 */
export function ForcePillIconGlyph({
  icon,
  color,
}: {
  icon: ForcePillIconKind;
  color: string;
}) {
  if (icon === 'shield') {
    return (
      <path
        data-force-icon="shield"
        d="M 0 -4.2 L 3.6 -2.6 V 0.5 C 3.6 2.6 1.8 4 0 4.6 C -1.8 4 -3.6 2.6 -3.6 0.5 V -2.6 Z"
        fill="none"
        stroke={color}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    );
  }
  if (icon === 'radar') {
    return (
      <g data-force-icon="radar" fill="none" stroke={color} strokeWidth="1.15">
        <circle cx="0" cy="0" r="4" />
        <path d="M -2.2 -0.2 A 2.2 2.2 0 0 1 1.6 -1.6" />
        <line x1="0" y1="0" x2="2.8" y2="-2.8" strokeLinecap="round" />
        <circle cx="0" cy="0" r="0.9" fill={color} stroke="none" />
      </g>
    );
  }
  if (icon === 'crosshair') {
    return (
      <g data-force-icon="crosshair" fill="none" stroke={color} strokeWidth="1.15">
        <circle cx="0" cy="0" r="3.2" />
        <line x1="0" y1="-4.6" x2="0" y2="-2" strokeLinecap="round" />
        <line x1="0" y1="2" x2="0" y2="4.6" strokeLinecap="round" />
        <line x1="-4.6" y1="0" x2="-2" y2="0" strokeLinecap="round" />
        <line x1="2" y1="0" x2="4.6" y2="0" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g
      data-force-icon="swords"
      fill="none"
      stroke={color}
      strokeWidth="1.25"
      strokeLinecap="round"
    >
      <line x1="-3.4" y1="3.4" x2="3.4" y2="-3.4" />
      <line x1="1.2" y1="3.2" x2="3.4" y2="1" />
      <line x1="3.4" y1="3.4" x2="-3.4" y2="-3.4" />
      <line x1="-3.4" y1="1" x2="-1.2" y2="3.2" />
    </g>
  );
}

const SHIP_ROWS = [
  'local',
  'orbit',
  'national',
  'commander',
  'patrol',
  'cargo',
  'enemy',
  'pirate',
] as const;

interface MapForcesLegendProps {
  open: boolean;
  onClose: () => void;
}

export function MapForcesLegend({ open, onClose }: MapForcesLegendProps) {
  const { t } = useI18n();
  if (!open) return null;

  const rows: { key: string; label: string; icon: ReactNode }[] = [
    ...SHIP_ROWS.map((kind) => ({
      key: `ship-${kind}`,
      label: t(`map.forces.legend.ship.${kind}`),
      icon: (
        <svg width="28" height="28" viewBox="-11 -11 22 22" aria-hidden="true">
          <path d={SHIP_HULL[kind]} fill={SHIP_COLOR[kind]} transform="rotate(-90)" />
        </svg>
      ),
    })),
    {
      key: 'orbit-commander',
      label: t('map.forces.legend.orbitCommander'),
      icon: (
        <svg width="28" height="28" viewBox="-14 -14 28 28" aria-hidden="true">
          <circle
            cx="0"
            cy="0"
            r="11"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.5"
            strokeDasharray="3 2.5"
          />
          <ForceMedalGlyph kind="commander" />
        </svg>
      ),
    },
    {
      key: 'orbit-national',
      label: t('map.forces.legend.orbitNational'),
      icon: (
        <svg width="28" height="28" viewBox="-11 -11 22 22" aria-hidden="true">
          <ForceMedalGlyph kind="national" />
        </svg>
      ),
    },
    {
      key: 'orbit-base',
      label: t('map.forces.legend.orbitBase'),
      icon: (
        <svg width="28" height="28" viewBox="-11 -11 22 22" aria-hidden="true">
          <ForceMedalGlyph kind="base" />
        </svg>
      ),
    },
    {
      key: 'garrison',
      label: t('map.forces.legend.garrison'),
      icon: (
        <svg width="28" height="28" viewBox="-9 -9 18 18" aria-hidden="true">
          <rect
            x="-7.5"
            y="-6.5"
            width="15"
            height="13"
            rx="4"
            fill="#0F172A"
            stroke="#38BDF8"
            strokeWidth="1"
          />
          <ForcePillIconGlyph icon="shield" color="#7DD3FC" />
        </svg>
      ),
    },
    {
      key: 'patrol',
      label: t('map.forces.legend.patrol'),
      icon: (
        <svg width="28" height="28" viewBox="-9 -9 18 18" aria-hidden="true">
          <rect
            x="-7.5"
            y="-6.5"
            width="15"
            height="13"
            rx="4"
            fill="#0F172A"
            stroke="#34D399"
            strokeWidth="1"
          />
          <ForcePillIconGlyph icon="radar" color="#6EE7B7" />
        </svg>
      ),
    },
    {
      key: 'pirate-hunt',
      label: t('map.forces.legend.pirateHunt'),
      icon: (
        <svg width="28" height="28" viewBox="-9 -9 18 18" aria-hidden="true">
          <rect
            x="-7.5"
            y="-6.5"
            width="15"
            height="13"
            rx="4"
            fill="#0F172A"
            stroke="#FB923C"
            strokeWidth="1"
          />
          <ForcePillIconGlyph icon="crosshair" color="#FDBA74" />
        </svg>
      ),
    },
    {
      key: 'pirate',
      label: t('map.forces.legend.pirate'),
      icon: (
        <span className="w-7 h-7 rounded-full bg-rose-950 border border-rose-400 inline-flex items-center justify-center">
          <Skull className="w-3.5 h-3.5 text-rose-200" />
        </span>
      ),
    },
    {
      key: 'besieged',
      label: t('map.forces.legend.besieged'),
      icon: (
        <svg width="28" height="28" viewBox="-12 -12 24 24" aria-hidden="true">
          <circle
            cx="0"
            cy="0"
            r="10"
            fill="none"
            stroke="#EF4444"
            strokeWidth="2"
          />
          <ForcePillIconGlyph icon="swords" color="#FCA5A5" />
        </svg>
      ),
    },
    {
      key: 'march',
      label: t('map.forces.legend.march'),
      icon: (
        <svg width="28" height="28" viewBox="-14 -12 28 24" aria-hidden="true">
          <line
            x1="-12"
            y1="1"
            x2="12"
            y2="1"
            stroke="#38BDF8"
            strokeWidth="1.8"
            strokeDasharray="3 2.5"
          />
          <ForceMedalGlyph kind="national" scale={0.78} />
        </svg>
      ),
    },
    {
      key: 'more',
      label: t('map.forces.legend.more'),
      icon: (
        <span className="inline-flex items-center justify-center h-6 min-w-[28px] px-1.5 rounded-full border border-slate-500 bg-slate-800 text-[10px] font-mono-nums font-bold text-slate-200">
          +N
        </span>
      ),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="map-forces-legend"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-xl border border-sky-500/40 bg-[#0B111C] p-4 sm:p-5 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-100">
              {t('map.forces.legendTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('map.forces.legendSubtitle')}
            </p>
          </div>
          <button
            type="button"
            data-testid="map-forces-legend-close"
            onClick={onClose}
            aria-label={t('map.forces.legendClose')}
            className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-center gap-3 rounded-lg border border-slate-800/80 bg-[#080C15] px-2.5 py-2"
            >
              <div className="w-7 h-7 flex items-center justify-center shrink-0">
                {row.icon}
              </div>
              <span className="text-xs text-slate-200 leading-snug">
                {row.label}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-1 flex justify-end">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('map.forces.legendClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
