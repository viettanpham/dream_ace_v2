import { STAT_KEYS } from '../data/classes';
import { getEffectiveItemStats } from '../engine/equipment';
import { getStatLabel } from '../i18n';
import type { ItemInstance, Language, StatBlock, StatKey } from '../types/game';

export type StatCompareKind = 'better' | 'worse' | 'same' | 'lost' | 'new';

export interface StatCompareRow {
  key: StatKey;
  name: string;
  a: number | null;
  b: number | null;
  kind: StatCompareKind;
  delta: number;
}

const KIND_SORT_RANK: Record<StatCompareKind, number> = {
  better: 0,
  worse: 0,
  lost: 1,
  new: 2,
  same: 3,
};

function readItemEffectiveStats(item: ItemInstance | null | undefined): StatBlock | null {
  if (!item) return null;
  return getEffectiveItemStats(item);
}

/**
 * Compares effective stats (base + affixes, including enchant scaling) of `equipped` (A) vs `viewed` (B).
 * Returns union of positive stats from both items, sorted:
 * changed (better/worse), then lost, then new, and same rows last.
 */
export function compareItemStats(
  equipped: ItemInstance | null | undefined,
  viewed: ItemInstance,
  lang: Language = 'vi'
): StatCompareRow[] {
  const statsA = readItemEffectiveStats(equipped);
  const statsB = getEffectiveItemStats(viewed);

  const rows: Array<StatCompareRow & { order: number }> = [];

  STAT_KEYS.forEach((key, order) => {
    const rawA = statsA ? statsA[key] : 0;
    const rawB = statsB[key];
    const hasA = rawA > 0;
    const hasB = rawB > 0;
    if (!hasA && !hasB) return;

    const a = hasA ? rawA : null;
    const b = hasB ? rawB : null;

    let kind: StatCompareKind;
    let delta: number;

    if (a !== null && b !== null) {
      delta = b - a;
      if (delta > 0) kind = 'better';
      else if (delta < 0) kind = 'worse';
      else kind = 'same';
    } else if (a !== null && b === null) {
      kind = 'lost';
      delta = -a;
    } else {
      kind = 'new';
      delta = b ?? 0;
    }

    rows.push({
      key,
      name: getStatLabel(lang, key),
      a,
      b,
      kind,
      delta,
      order,
    });
  });

  rows.sort((x, y) => {
    const rankDiff = KIND_SORT_RANK[x.kind] - KIND_SORT_RANK[y.kind];
    if (rankDiff !== 0) return rankDiff;
    return x.order - y.order;
  });

  return rows.map(({ order: _order, ...row }) => row);
}
