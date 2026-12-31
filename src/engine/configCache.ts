/**
 * Shared WeakMap cache helpers for pure config sanitizers (LOAD-FIX-1).
 *
 * Keying on both the raw object and the cleaned result ensures:
 * - Calling sanitizeX(raw) twice with the same object returns the exact cached result.
 * - Calling sanitizeX(clean) on an already-cleaned config returns immediately in O(1).
 * - Non-object inputs (undefined / null / arrays) bypass the cache so default clones stay fresh.
 */
export function getCachedConfig<T extends object>(
  cache: WeakMap<object, T>,
  raw: unknown
): T | undefined {
  if (
    raw !== null &&
    raw !== undefined &&
    typeof raw === 'object' &&
    !Array.isArray(raw)
  ) {
    return cache.get(raw as object);
  }
  return undefined;
}

export function setCachedConfig<T extends object>(
  cache: WeakMap<object, T>,
  raw: unknown,
  clean: T
): T {
  if (
    raw !== null &&
    raw !== undefined &&
    typeof raw === 'object' &&
    !Array.isArray(raw)
  ) {
    cache.set(raw as object, clean);
  }
  cache.set(clean, clean);
  return clean;
}
