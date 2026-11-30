export interface BaseGroupSectorInput {
  id: string;
  name?: string;
}

export interface BaseHopGroup {
  /** 0 = home bases, 1..N = shortest hop distance, -1 = unreachable ("Tuyến khác") */
  hop: number;
  ids: string[];
  linkedNamesById: Record<string, string>;
}

/**
 * Groups open bases by shortest hop distance (BFS) from `homeIds`,
 * preserving input catalog order inside each group.
 * Open bases not reachable from `homeIds` are placed in a trailing `hop: -1` group.
 */
export function groupBasesByHops(
  sectors: readonly BaseGroupSectorInput[],
  neighboursFn: (id: string) => readonly string[],
  homeIds: readonly string[],
  isOpenFn: (id: string) => boolean
): BaseHopGroup[] {
  const sectorIds = new Set<string>();
  const nameById = new Map<string, string>();
  for (const s of sectors) {
    sectorIds.add(s.id);
    nameById.set(s.id, s.name ?? s.id);
  }

  const hopById = new Map<string, number>();
  const queue: string[] = [];
  for (const homeId of homeIds) {
    if (!sectorIds.has(homeId) || hopById.has(homeId)) continue;
    hopById.set(homeId, 0);
    queue.push(homeId);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const curHop = hopById.get(cur)!;
    for (const nid of neighboursFn(cur)) {
      if (!sectorIds.has(nid) || hopById.has(nid)) continue;
      hopById.set(nid, curHop + 1);
      queue.push(nid);
    }
  }

  const bucketByHop = new Map<number, string[]>();
  const linkedByHop = new Map<number, Record<string, string>>();

  for (const sector of sectors) {
    if (!isOpenFn(sector.id)) continue;
    const hop = hopById.get(sector.id) ?? -1;
    let ids = bucketByHop.get(hop);
    if (!ids) {
      ids = [];
      bucketByHop.set(hop, ids);
      linkedByHop.set(hop, {});
    }
    ids.push(sector.id);

    if (hop > 0) {
      const seenLinked = new Set<string>();
      const lowerNames: string[] = [];
      for (const nid of neighboursFn(sector.id)) {
        if (!sectorIds.has(nid) || seenLinked.has(nid)) continue;
        const nHop = hopById.get(nid);
        if (nHop !== undefined && nHop < hop) {
          seenLinked.add(nid);
          lowerNames.push(nameById.get(nid) ?? nid);
        }
      }
      if (lowerNames.length > 0) {
        const shown = lowerNames.slice(0, 2).join(', ');
        const extra = lowerNames.length - 2;
        linkedByHop.get(hop)![sector.id] =
          extra > 0 ? `${shown} +${extra}` : shown;
      }
    }
  }

  const sortedHops = Array.from(bucketByHop.keys()).sort((a, b) => {
    if (a < 0 && b < 0) return 0;
    if (a < 0) return 1;
    if (b < 0) return -1;
    return a - b;
  });

  return sortedHops.map((hop) => ({
    hop,
    ids: bucketByHop.get(hop)!,
    linkedNamesById: linkedByHop.get(hop)!,
  }));
}

export const MAP_LIST_COLLAPSED_STORAGE_KEY = 'dreamAce.mapListCollapsed.v1';

export type MapListCollapsedPrefs = Record<string, boolean>;

export function readMapListCollapsedPrefs(): MapListCollapsedPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MAP_LIST_COLLAPSED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: MapListCollapsedPrefs = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeMapListCollapsedPrefs(prefs: MapListCollapsedPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MAP_LIST_COLLAPSED_STORAGE_KEY,
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore storage quota / privacy errors
  }
}
