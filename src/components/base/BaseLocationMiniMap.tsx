import { BtnIcon } from '../BtnIcon';
import { useEffect, useMemo, useState } from 'react';
import { getMapNodeById } from '../../data/maps';
import { getSectorFaction, isContested } from '../../engine/frontline';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type { BaseFaction, PilotAccount, SectorDefinition } from '../../types/game';
import { BaseInfoDialog } from '../command/BaseInfoDialog';

export const MINI_MAP_VIEW_WIDTH = 560;
const MAX_VISIBLE_NEIGHBOURS = 6;
const BOX_HEIGHT = 60;
const HIT_HEIGHT = 82; // >= 44px on a 360px phone (~304px card width: 82 * 304 / 560 = 44.5px)
const CENTER_X = 280;
const CENTER_Y = 240;

type SlotId = 'N' | 'NE' | 'SE' | 'S' | 'SW' | 'NW';

interface SlotSpec {
  id: SlotId;
  cx: number;
  cy: number;
  angle: number;
}

const SLOTS: readonly SlotSpec[] = [
  { id: 'N', cx: 280, cy: 48, angle: -Math.PI / 2 },
  { id: 'NE', cx: 432, cy: 140, angle: -Math.PI / 6 },
  { id: 'SE', cx: 432, cy: 340, angle: Math.PI / 6 },
  { id: 'S', cx: 280, cy: 432, angle: Math.PI / 2 },
  { id: 'SW', cx: 128, cy: 340, angle: (5 * Math.PI) / 6 },
  { id: 'NW', cx: 128, cy: 140, angle: (-5 * Math.PI) / 6 },
];

const FALLBACK_SLOT_ORDER: readonly SlotId[] = ['NE', 'SW', 'NW', 'SE', 'N', 'S'];

const SLOT_BY_ID = new Map<SlotId, SlotSpec>(SLOTS.map((s) => [s.id, s]));

function isFiniteMapPos(
  pos: { x: number; y: number } | undefined | null
): pos is { x: number; y: number } {
  return Boolean(
    pos &&
      typeof pos.x === 'number' &&
      Number.isFinite(pos.x) &&
      typeof pos.y === 'number' &&
      Number.isFinite(pos.y)
  );
}

function angularDiff(a: number, b: number): number {
  let d = Math.abs(a - b) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d;
}

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function estimateTextWidth(text: string, avgCharW: number): number {
  return Math.ceil(text.length * avgCharW);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface MiniMapNeighbourLayout {
  id: string;
  fullName: string;
  displayName: string;
  subtitle: string;
  faction: BaseFaction;
  isFighting: boolean;
  slotId: SlotId;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

export interface MiniMapLayout {
  viewWidth: number;
  viewHeight: number;
  center: {
    id: string;
    fullName: string;
    displayName: string;
    subtitle: string;
    faction: BaseFaction;
    isFighting: boolean;
    cx: number;
    cy: number;
    width: number;
    height: number;
  };
  neighbours: MiniMapNeighbourLayout[];
  overflowCount: number;
}

interface PositionedCandidate {
  id: string;
  angle: number | null;
  dist: number;
  orderIdx: number;
}

function assignSlots(candidates: PositionedCandidate[]): Map<string, SlotId> {
  const positioned = candidates.filter((c) => c.angle !== null);
  const unpositioned = candidates.filter((c) => c.angle === null);
  const result = new Map<string, SlotId>();

  if (positioned.length > 0) {
    let bestCost = Number.POSITIVE_INFINITY;
    let bestAssign: SlotId[] = [];
    const used = new Array<boolean>(SLOTS.length).fill(false);
    const current: SlotId[] = [];

    const search = (idx: number, cost: number) => {
      if (cost >= bestCost) return;
      if (idx === positioned.length) {
        bestCost = cost;
        bestAssign = [...current];
        return;
      }
      const ang = positioned[idx].angle as number;
      for (let s = 0; s < SLOTS.length; s++) {
        if (used[s]) continue;
        used[s] = true;
        current.push(SLOTS[s].id);
        search(idx + 1, cost + angularDiff(ang, SLOTS[s].angle));
        current.pop();
        used[s] = false;
      }
    };

    search(0, 0);
    positioned.forEach((c, idx) => {
      if (bestAssign[idx]) {
        result.set(c.id, bestAssign[idx]);
      }
    });
  }

  const taken = new Set<SlotId>(result.values());
  for (const c of unpositioned) {
    const nextFree = FALLBACK_SLOT_ORDER.find((sid) => !taken.has(sid));
    if (nextFree) {
      taken.add(nextFree);
      result.set(c.id, nextFree);
    }
  }

  return result;
}

export interface BaseLocationMiniMapProps {
  sector: SectorDefinition;
  pilot: PilotAccount;
  neighbourIds: readonly string[];
  hopById: ReadonlyMap<string, number>;
  onViewOnMap: () => void;
}

function getNeighbourTone(faction: BaseFaction, isFighting: boolean): {
  stroke: string;
  fill: string;
  subFill: string;
} {
  if (isFighting) {
    return {
      stroke: '#fb7185',
      fill: '#1b1120',
      subFill: '#fda4af',
    };
  }
  if (faction === 'allied') {
    return {
      stroke: '#0ea5e9',
      fill: '#0c1829',
      subFill: '#cbd5e1',
    };
  }
  if (faction === 'hostile') {
    return {
      stroke: '#e11d48',
      fill: '#18101c',
      subFill: '#cbd5e1',
    };
  }
  return {
    stroke: '#64748b',
    fill: '#111827',
    subFill: '#cbd5e1',
  };
}

export function BaseLocationMiniMap({
  sector,
  pilot,
  neighbourIds,
  hopById,
  onViewOnMap,
}: BaseLocationMiniMapProps) {
  const { lang, t } = useI18n();
  const [infoSectorId, setInfoSectorId] = useState<string | null>(null);

  useEffect(() => {
    setInfoSectorId(null);
  }, [sector.id]);

  const layout = useMemo<MiniMapLayout>(() => {
    const centerPos = isFiniteMapPos(sector.mapPos) ? sector.mapPos : null;

    const candidates: PositionedCandidate[] = neighbourIds.map((id, orderIdx) => {
      const node = getMapNodeById(id);
      const nbPos = isFiniteMapPos(node?.mapPos) ? node.mapPos : null;
      if (centerPos && nbPos) {
        const dx = nbPos.x - centerPos.x;
        const dy = nbPos.y - centerPos.y;
        const dist = Math.hypot(dx, dy);
        return {
          id,
          angle: dist > 1e-6 ? Math.atan2(dy, dx) : null,
          dist,
          orderIdx,
        };
      }
      return {
        id,
        angle: null,
        dist: Number.POSITIVE_INFINITY,
        orderIdx,
      };
    });

    const sorted = [...candidates].sort((a, b) => {
      if (a.dist !== b.dist) return a.dist - b.dist;
      return a.orderIdx - b.orderIdx;
    });

    const visibleCandidates = sorted.slice(0, MAX_VISIBLE_NEIGHBOURS);
    const overflowCount = Math.max(0, sorted.length - MAX_VISIBLE_NEIGHBOURS);
    const slotMap = assignSlots(visibleCandidates);

    const centerFaction = getSectorFaction(pilot, sector.id);
    const centerFactionText = t(
      `baseScreen.overview.factionShort.${centerFaction}` as TranslationKey
    );
    const centerBs = pilot.baseStates?.[sector.id];
    const centerFighting =
      Boolean(centerBs?.underAttack) || isContested(pilot, sector.id);
    const fightingTag = t('baseScreen.overview.fightingTag');
    const centerFullName = getSectorName(lang, sector.id);
    const centerDisplayName = truncateLabel(centerFullName, 26);
    const centerSubtitle = centerFighting
      ? t('baseScreen.overview.miniMapThisBaseFighting', {
          faction: centerFactionText,
          fighting: fightingTag,
        })
      : t('baseScreen.overview.miniMapThisBase', {
          faction: centerFactionText,
        });

    const rawNeighbours = visibleCandidates.map((c) => {
      const slotId = slotMap.get(c.id) ?? 'NE';
      const slot = SLOT_BY_ID.get(slotId) ?? SLOTS[1];
      const faction = getSectorFaction(pilot, c.id);
      const factionText = t(
        `baseScreen.overview.factionShort.${faction}` as TranslationKey
      );
      const bs = pilot.baseStates?.[c.id];
      const isFighting = Boolean(bs?.underAttack) || isContested(pilot, c.id);
      const hop = hopById.get(c.id) ?? -1;
      const hopText =
        hop >= 0 ? t('baseScreen.overview.hopCount', { hop }) : '—';
      const fullName = getSectorName(lang, c.id);
      const displayName = truncateLabel(fullName, 26);
      const subtitle = isFighting
        ? t('baseScreen.overview.miniMapNeighbourMetaFighting', {
            faction: factionText,
            hop: hopText,
            fighting: fightingTag,
          })
        : t('baseScreen.overview.miniMapNeighbourMeta', {
            faction: factionText,
            hop: hopText,
          });
      return {
        id: c.id,
        fullName,
        displayName,
        subtitle,
        faction,
        isFighting,
        slotId,
        rawCx: slot.cx,
        rawCy: slot.cy,
      };
    });

    // Compute uniform neighbour box width fitting the longest text, clamped so boxes never overlap
    let maxNbTextW = 0;
    for (const nb of rawNeighbours) {
      maxNbTextW = Math.max(
        maxNbTextW,
        estimateTextWidth(nb.displayName, 6.7),
        estimateTextWidth(nb.subtitle, 5.4)
      );
    }
    const nbBoxWidth = clamp(maxNbTextW + 24, 176, 236);

    const centerTextW = Math.max(
      estimateTextWidth(centerDisplayName, 6.9),
      estimateTextWidth(centerSubtitle, 5.5)
    );
    const centerBoxWidth = clamp(centerTextW + 28, 188, 256);

    // Crop unused top/bottom whitespace while keeping viewWidth fixed at MINI_MAP_VIEW_WIDTH
    const allCys = [CENTER_Y, ...rawNeighbours.map((n) => n.rawCy)];
    const minY = Math.min(...allCys) - HIT_HEIGHT / 2 - 8;
    const maxY = Math.max(...allCys) + HIT_HEIGHT / 2 + 8;
    const viewHeight = Math.max(108, Math.round(maxY - minY));

    return {
      viewWidth: MINI_MAP_VIEW_WIDTH,
      viewHeight,
      center: {
        id: sector.id,
        fullName: centerFullName,
        displayName: centerDisplayName,
        subtitle: centerSubtitle,
        faction: centerFaction,
        isFighting: centerFighting,
        cx: CENTER_X,
        cy: CENTER_Y - minY,
        width: centerBoxWidth,
        height: BOX_HEIGHT,
      },
      neighbours: rawNeighbours.map((nb) => ({
        id: nb.id,
        fullName: nb.fullName,
        displayName: nb.displayName,
        subtitle: nb.subtitle,
        faction: nb.faction,
        isFighting: nb.isFighting,
        slotId: nb.slotId,
        cx: nb.rawCx,
        cy: nb.rawCy - minY,
        width: nbBoxWidth,
        height: BOX_HEIGHT,
      })),
      overflowCount,
    };
  }, [sector, pilot, neighbourIds, hopById, lang, t]);

  return (
    <div className="space-y-2.5 min-w-0">
      <div
        data-testid="base-overview-location-chips"
        className="w-full overflow-hidden rounded-md border border-slate-800/80 bg-[#080E19] p-1.5 sm:p-2"
      >
        <svg
          data-testid="base-overview-location-minimap"
          viewBox={`0 0 ${layout.viewWidth} ${layout.viewHeight}`}
          role="img"
          aria-label={t('baseScreen.overview.miniMapAria', {
            name: layout.center.fullName,
          })}
          className="block w-full max-w-[640px] mx-auto h-auto select-none"
        >
          {/* Lanes behind boxes */}
          <g data-testid="base-overview-location-lanes">
            {layout.neighbours.map((nb) => (
              <line
                key={`lane-${nb.id}`}
                data-testid={`base-overview-location-lane-${nb.id}`}
                data-fighting={nb.isFighting ? 'true' : 'false'}
                x1={layout.center.cx}
                y1={layout.center.cy}
                x2={nb.cx}
                y2={nb.cy}
                stroke={nb.isFighting ? '#fb7185' : '#475569'}
                strokeWidth={nb.isFighting ? 2.25 : 1.75}
                strokeDasharray={nb.isFighting ? '7 5' : undefined}
                strokeLinecap="round"
              />
            ))}
          </g>

          {/* Neighbour clickable boxes */}
          {layout.neighbours.map((nb) => {
            const tone = getNeighbourTone(nb.faction, nb.isFighting);
            const boxX = nb.cx - nb.width / 2;
            const boxY = nb.cy - nb.height / 2;
            const hitY = nb.cy - HIT_HEIGHT / 2;
            return (
              <g
                key={nb.id}
                role="button"
                tabIndex={0}
                data-testid={`base-overview-location-node-${nb.id}`}
                aria-label={`${nb.fullName} — ${nb.subtitle}`}
                onClick={() => setInfoSectorId(nb.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInfoSectorId(nb.id);
                  }
                }}
                className="cursor-pointer focus:outline-none group"
              >
                <title>{`${nb.fullName} — ${nb.subtitle}`}</title>
                {/* Transparent >=44px phone tap target */}
                <rect
                  x={boxX}
                  y={hitY}
                  width={nb.width}
                  height={HIT_HEIGHT}
                  rx={10}
                  fill="transparent"
                />
                <rect
                  x={boxX}
                  y={boxY}
                  width={nb.width}
                  height={nb.height}
                  rx={8}
                  fill={tone.fill}
                  stroke={tone.stroke}
                  strokeWidth={1.6}
                  className="transition-opacity group-hover:opacity-90"
                />
                <text
                  x={nb.cx}
                  y={nb.cy - 6}
                  textAnchor="middle"
                  fill="#f1f5f9"
                  fontSize={12}
                  fontWeight={700}
                >
                  {nb.displayName}
                </text>
                <text
                  x={nb.cx}
                  y={nb.cy + 14}
                  textAnchor="middle"
                  fill={tone.subFill}
                  fontSize={10.5}
                  fontWeight={nb.isFighting ? 600 : 500}
                >
                  {nb.subtitle}
                </text>
              </g>
            );
          })}

          {/* Centre base box */}
          <g
            data-testid="base-overview-location-center"
            aria-label={`${layout.center.fullName} — ${layout.center.subtitle}`}
          >
            <title>{`${layout.center.fullName} — ${layout.center.subtitle}`}</title>
            <rect
              x={layout.center.cx - layout.center.width / 2}
              y={layout.center.cy - layout.center.height / 2}
              width={layout.center.width}
              height={layout.center.height}
              rx={9}
              fill="#0c1e35"
              stroke={layout.center.isFighting ? '#fb7185' : '#38bdf8'}
              strokeWidth={2.2}
            />
            <text
              x={layout.center.cx}
              y={layout.center.cy - 6}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize={12.5}
              fontWeight={700}
            >
              {layout.center.displayName}
            </text>
            <text
              x={layout.center.cx}
              y={layout.center.cy + 14}
              textAnchor="middle"
              fill={layout.center.isFighting ? '#fda4af' : '#7dd3fc'}
              fontSize={10.5}
              fontWeight={600}
            >
              {layout.center.subtitle}
            </text>
          </g>
        </svg>
      </div>

      {layout.overflowCount > 0 && (
        <p
          data-testid="base-overview-location-more"
          className="text-xs text-slate-400 text-center"
        >
          {t('baseScreen.overview.miniMapMore', {
            count: layout.overflowCount,
          })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <p
          data-testid="base-overview-location-hint"
          className="text-xs text-slate-400"
        >
          {t('baseScreen.overview.miniMapHint')}
        </p>
        <button data-tone="see"
          type="button"
          data-testid="base-overview-view-map"
          onClick={onViewOnMap}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
        ><BtnIcon n="map" gap />
          {t('command.dialog.viewOnMap')}
        </button>
      </div>

      {infoSectorId && (
        <BaseInfoDialog
          sectorId={infoSectorId}
          onClose={() => setInfoSectorId(null)}
        />
      )}
    </div>
  );
}
