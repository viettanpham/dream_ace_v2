import type { TranslationKey } from '../i18n/en';
import type { CombatUnit } from '../types/game';

/**
 * Ranks available in the shared battle-unit rank helper.
 * Note: 'secretary' does not exist in the engine/data and is intentionally omitted.
 */
export type BattleUnitRank =
  | 'commander'
  | 'taskForceLeader'
  | 'captain'
  | 'viceCaptain'
  | 'officer'
  | 'pilot';

export interface BattleUnitRankMeta {
  rank: BattleUnitRank;
  /** Material Symbols Outlined glyph name, or null for ordinary pilots. */
  icon: string | null;
  /** Hex colour used for both the rank icon and unit name. */
  color: string;
  labelKey: TranslationKey;
}

export const BATTLE_UNIT_RANK_MAP: Record<BattleUnitRank, BattleUnitRankMeta> = {
  commander: {
    rank: 'commander',
    icon: 'star',
    color: '#F2C14E',
    labelKey: 'unitRank.commander',
  },
  taskForceLeader: {
    rank: 'taskForceLeader',
    icon: 'flag',
    color: '#F59A55',
    labelKey: 'unitRank.taskForceLeader',
  },
  captain: {
    rank: 'captain',
    icon: 'stat_3',
    color: '#6FB6FF',
    labelKey: 'unitRank.captain',
  },
  viceCaptain: {
    rank: 'viceCaptain',
    icon: 'stat_2',
    color: '#5FD3C4',
    labelKey: 'unitRank.viceCaptain',
  },
  officer: {
    rank: 'officer',
    icon: 'stat_1',
    color: '#E8E8E8',
    labelKey: 'unitRank.officer',
  },
  pilot: {
    rank: 'pilot',
    icon: null,
    color: '#94a3b8',
    labelKey: 'unitRank.pilot',
  },
};

export function getBattleUnitRankMeta(rank: BattleUnitRank): BattleUnitRankMeta {
  return BATTLE_UNIT_RANK_MAP[rank] ?? BATTLE_UNIT_RANK_MAP.pilot;
}

/**
 * Resolves a CombatUnit's display rank using only fields that genuinely exist.
 * Currently only isPlayer ('commander') is stored per CombatUnit; fleet leaders
 * (captain/viceCaptain/officer/taskForceLeader) live on Fleet/TaskForce records.
 */
export function resolveBattleUnitRank(
  unit: Pick<CombatUnit, 'isPlayer'> & { battleRank?: BattleUnitRank }
): BattleUnitRank {
  if (unit.battleRank && unit.battleRank in BATTLE_UNIT_RANK_MAP) {
    return unit.battleRank;
  }
  if (unit.isPlayer) return 'commander';
  return 'pilot';
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HP_STOPS: ReadonlyArray<{ pct: number; rgb: Rgb }> = [
  { pct: 8, rgb: { r: 239, g: 68, b: 68 } },   // red (#ef4444)
  { pct: 25, rgb: { r: 249, g: 115, b: 22 } }, // orange (#f97316)
  { pct: 55, rgb: { r: 234, g: 179, b: 8 } },  // yellow (#eab308)
  { pct: 100, rgb: { r: 34, g: 197, b: 94 } }, // green (#22c55e)
];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Smoothly interpolates border colour from HP percentage:
 * 100% green -> 55% yellow -> 25% orange -> 8% red.
 */
export function getSmoothHpBorderColor(hpPct: number): string {
  const clamped = Number.isFinite(hpPct) ? Math.max(0, Math.min(100, hpPct)) : 0;
  if (clamped <= HP_STOPS[0].pct) {
    const c = HP_STOPS[0].rgb;
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }
  for (let i = 1; i < HP_STOPS.length; i++) {
    const lo = HP_STOPS[i - 1];
    const hi = HP_STOPS[i];
    if (clamped <= hi.pct) {
      const t = (clamped - lo.pct) / (hi.pct - lo.pct);
      return `rgb(${lerpChannel(lo.rgb.r, hi.rgb.r, t)}, ${lerpChannel(lo.rgb.g, hi.rgb.g, t)}, ${lerpChannel(lo.rgb.b, hi.rgb.b, t)})`;
    }
  }
  const top = HP_STOPS[HP_STOPS.length - 1].rgb;
  return `rgb(${top.r}, ${top.g}, ${top.b})`;
}
