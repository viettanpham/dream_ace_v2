import type { CommanderFleetViewRow } from '../../engine/commanderFleets';
import type { CommanderFleetAllocationRow } from '../../engine/fleetSupport';
import type { AutoMissionKind, CommanderGearLoan } from '../../types/game';

export type CmdrPlacePurpose = AutoMissionKind | 'defend';

export type CmdrPlaceLine =
  | { kind: 'garrison'; count: number }
  | { kind: 'escort'; count: number }
  | { kind: 'repairing'; count: number }
  | { kind: 'in_battle'; count: number }
  | { kind: 'flying'; purpose: CmdrPlacePurpose; count: number }
  | {
      kind: 'moving';
      count: number;
      targetId: string | null;
      daysLeft: number;
    };

export interface CmdrFleetPlaceEntry {
  sectorId: string;
  isStation: boolean;
  total: number;
  lines: CmdrPlaceLine[];
}

export interface CmdrBaseFleetLoanInfo {
  hasLoan: boolean;
  used: number;
  max: number | null;
}

export interface CmdrBaseFleetEntry {
  fleetId: string;
  fleetName: string;
  total: number;
  isStation: boolean;
  lines: CmdrPlaceLine[];
  loan: CmdrBaseFleetLoanInfo | null;
}

export interface CmdrBaseGroupEntry {
  sectorId: string;
  total: number;
  underAttack: boolean;
  hasPirate: boolean;
  fleets: CmdrBaseFleetEntry[];
}

export interface BuildCmdrFleetPlacesInput {
  alloc: CommanderFleetAllocationRow;
  row: CommanderFleetViewRow;
  capitalId: string;
  commanderPos: string;
}

export function resolveFleetStationSectorId(
  alloc: CommanderFleetAllocationRow,
  row: CommanderFleetViewRow,
  capitalId: string,
  commanderPos: string
): string {
  if (alloc.posted) return alloc.posted;
  if (alloc.waiting) return capitalId || row.locationId;
  if (alloc.escort) return commanderPos || capitalId || row.locationId;
  return row.locationId || capitalId;
}

/**
 * Pure helper computing where every GEAR of a single commander fleet is located.
 * Invariant: sum(places.map(p => p.total)) === alloc.total (zero counts hidden).
 */
export function buildCmdrFleetPlaces({
  alloc,
  row,
  capitalId,
  commanderPos,
}: BuildCmdrFleetPlacesInput): CmdrFleetPlaceEntry[] {
  const stationId = resolveFleetStationSectorId(
    alloc,
    row,
    capitalId,
    commanderPos
  );
  const bySector = new Map<string, CmdrFleetPlaceEntry>();

  const ensurePlace = (sectorId: string, isStation: boolean) => {
    const existing = bySector.get(sectorId);
    if (existing) {
      if (isStation) existing.isStation = true;
      return existing;
    }
    const created: CmdrFleetPlaceEntry = {
      sectorId,
      isStation,
      total: 0,
      lines: [],
    };
    bySector.set(sectorId, created);
    return created;
  };

  if (stationId) {
    const isMoving =
      alloc.moving || row.group === 'moving' || row.group === 'joining';
    if (alloc.free > 0) {
      const place = ensurePlace(stationId, true);
      if (isMoving) {
        place.lines.push({
          kind: 'moving',
          count: alloc.free,
          targetId: row.targetId,
          daysLeft: Math.max(0, Math.floor(row.daysLeft ?? 0)),
        });
      } else if (alloc.escort) {
        place.lines.push({ kind: 'escort', count: alloc.free });
      } else {
        place.lines.push({ kind: 'garrison', count: alloc.free });
      }
      place.total += alloc.free;
    }

    if (alloc.repairing > 0) {
      const place = ensurePlace(stationId, true);
      place.lines.push({ kind: 'repairing', count: alloc.repairing });
      place.total += alloc.repairing;
    }

    if (alloc.inBattle > 0) {
      const place = ensurePlace(stationId, true);
      place.lines.push({ kind: 'in_battle', count: alloc.inBattle });
      place.total += alloc.inBattle;
    }
  }

  // Group flying GEAR by (sectorId, purpose)
  const flyingAgg = new Map<string, Map<CmdrPlacePurpose, number>>();
  for (const entry of alloc.lentWhere) {
    if (!entry.sectorId || entry.count <= 0) continue;
    const count = Math.floor(entry.count);
    if (count <= 0) continue;
    let byPurpose = flyingAgg.get(entry.sectorId);
    if (!byPurpose) {
      byPurpose = new Map<CmdrPlacePurpose, number>();
      flyingAgg.set(entry.sectorId, byPurpose);
    }
    byPurpose.set(entry.purpose, (byPurpose.get(entry.purpose) ?? 0) + count);
  }

  const purposeOrder: CmdrPlacePurpose[] = [
    'defend',
    'patrol',
    'pirate',
    'mission',
  ];

  for (const [secId, byPurpose] of flyingAgg.entries()) {
    const place = ensurePlace(secId, secId === stationId);
    for (const purpose of purposeOrder) {
      const count = byPurpose.get(purpose) ?? 0;
      if (count <= 0) continue;
      place.lines.push({ kind: 'flying', purpose, count });
      place.total += count;
    }
  }

  return Array.from(bySector.values())
    .filter((p) => p.total > 0)
    .sort((a, b) => {
      if (a.isStation !== b.isStation) return a.isStation ? -1 : 1;
      return a.sectorId.localeCompare(b.sectorId);
    });
}

export interface BuildCmdrBaseGroupsInput {
  rows: CommanderFleetViewRow[];
  allocByFleetId: Map<string, CommanderFleetAllocationRow>;
  loans: readonly CommanderGearLoan[];
  capitalId: string;
  commanderPos: string;
  isUnderAttack: (sectorId: string) => boolean;
  hasPirate: (sectorId: string) => boolean;
}

/**
 * Groups commander fleet GEAR places by base.
 * Sorted: under attack first, then pirates, then total GEAR descending.
 */
export function buildCmdrBaseGroups({
  rows,
  allocByFleetId,
  loans,
  capitalId,
  commanderPos,
  isUnderAttack,
  hasPirate,
}: BuildCmdrBaseGroupsInput): CmdrBaseGroupEntry[] {
  const baseMap = new Map<string, CmdrBaseGroupEntry>();

  const ensureBase = (sectorId: string) => {
    let entry = baseMap.get(sectorId);
    if (!entry) {
      entry = {
        sectorId,
        total: 0,
        underAttack: isUnderAttack(sectorId),
        hasPirate: hasPirate(sectorId),
        fleets: [],
      };
      baseMap.set(sectorId, entry);
    }
    return entry;
  };

  for (const row of rows) {
    const alloc = allocByFleetId.get(row.id);
    if (!alloc) continue;
    const places = buildCmdrFleetPlaces({
      alloc,
      row,
      capitalId,
      commanderPos,
    });

    for (const place of places) {
      const base = ensureBase(place.sectorId);
      const fleetLoans = loans.filter(
        (l) => l.fleetId === row.id && l.sectorId === place.sectorId
      );
      let loanInfo: CmdrBaseFleetLoanInfo | null = null;
      if (fleetLoans.length > 0) {
        let unlimited = false;
        let maxSum = 0;
        for (const l of fleetLoans) {
          if (l.gearMax === null) {
            unlimited = true;
            break;
          }
          maxSum += Math.max(0, Math.floor(l.gearMax));
        }
        const usedHere = alloc.lentWhere
          .filter((w) => w.sectorId === place.sectorId)
          .reduce((sum, w) => sum + Math.max(0, Math.floor(w.count)), 0);
        loanInfo = {
          hasLoan: true,
          used: usedHere,
          max: unlimited ? null : maxSum,
        };
      }

      base.total += place.total;
      base.fleets.push({
        fleetId: row.id,
        fleetName: row.name,
        total: place.total,
        isStation: place.isStation,
        lines: place.lines,
        loan: loanInfo,
      });
    }
  }

  return Array.from(baseMap.values())
    .filter((b) => b.total > 0)
    .sort((a, b) => {
      if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
      if (a.hasPirate !== b.hasPirate) return a.hasPirate ? -1 : 1;
      if (a.total !== b.total) return b.total - a.total;
      return a.sectorId.localeCompare(b.sectorId);
    });
}
