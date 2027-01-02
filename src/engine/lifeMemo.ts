import type { BaseLifeState } from '../types/game';

/** Lookup by id, built once per config table instead of on every call. */
export function getIdMap<T extends { id: string }>(
  cache: WeakMap<readonly T[], Map<string, T>>,
  table: readonly T[]
): Map<string, T> {
  let map = cache.get(table);
  if (!map) {
    map = new Map(table.map((row) => [row.id, row]));
    cache.set(table, map);
  }
  return map;
}

/**
 * Remembers the last result per base. A day tick edits its own draft of `life` in place,
 * so identity alone is not enough: every field is compared, plus the counters inside the
 * nested lists that drafts touch.
 */
export function memoByLife<A extends readonly unknown[], R>(
  compute: (life: BaseLifeState, ...args: A) => R
): (life: BaseLifeState, ...args: A) => R {
  const memo = new WeakMap<BaseLifeState, { key: unknown[]; result: R }>();
  return (life, ...args) => {
    const key: unknown[] = [...args, ...Object.values(life)];
    for (const pool of [life.garrison, life.support]) {
      key.push(pool?.ready, pool?.damagedUntil.length, pool?.restUntil?.length);
    }
    for (const b of life.buildings ?? []) key.push(b, b.level, b.doneDay);
    const last = memo.get(life);
    if (
      last &&
      last.key.length === key.length &&
      last.key.every((v, i) => Object.is(v, key[i]))
    ) {
      return last.result;
    }
    const result = compute(life, ...args);
    memo.set(life, { key, result });
    return result;
  };
}
