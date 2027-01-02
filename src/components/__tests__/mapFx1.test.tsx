// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  autoDeployAll,
  listAutoDeployEntries,
  runAutoDeployOrder,
  sanitizeAutoDeployOrder,
  startAutoDeployOrder,
} from '../../engine/autoDeployAll';
import { useGameStore } from '../../store/useGameStore';
import type { AutoMissionRun, PilotAccount } from '../../types/game';
import { buildMapFxScene, findFinishedRuns } from '../../utils/mapFxScene';
import { MapQuickActions } from '../MapQuickActions';
import { useQuickInboxStore } from '../QuickInboxDialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const store = () => useGameStore.getState();
const pool = (ready: number) => ({ ready, damagedUntil: [], restUntil: [] });
const MINE = ['border_outpost', 'debris_belt', 'aegis_relay'];
let root: Root | null = null;

/** Three allied bases with GEAR, a mission, pirates and nothing running. */
function world(): PilotAccount {
  store().startCampaign('Tester');
  store().adminUnlockAllSectors();
  MINE.forEach((id) => store().adminSetBaseFaction(id, 'allied'));
  store().tickWorldClock(Date.now() + 15_000);
  const p = structuredClone(store().pilot);
  p.autoRuns = [];
  p.fleets!.ally = [];
  for (const id of MINE) {
    const life = p.baseStates[id].life!;
    Object.assign(life, { garrison: pool(12), support: pool(4), missions: [] });
  }
  const day = Math.floor(p.worldClock.worldDay);
  p.baseStates.debris_belt.life!.missions = [
    { id: 'm1', kind: 'ho_tong', expiresDay: day + 3, rewardCredits: 1, rewardWp: 1 },
  ] as never;
  p.pirateIncidents = [
    { id: 'pir_x', nodeId: 'aegis_relay', size: 4, createdMonth: 1, expiresMonth: 9 },
  ] as never;
  useGameStore.setState({ pilot: p });
  return p;
}
const run = (sectorId: string, extra: Partial<AutoMissionRun> = {}) =>
  ({
    id: `r_${sectorId}`, sectorId, faction: 'allied', kind: 'patrol', forceRef: 'x',
    committedGroups: [], ourStart: 10, enemyStart: 8, enemyLevel: 3, rewardMult: 1, won: true,
    ourTotalLosses: 1, enemyTotalLosses: 4, round: 1, rounds: 5, hoursPerRound: 2,
    startedAtWorldDay: 0, nextRoundWorldDay: 99, ourLeft: 10, enemyLeft: 6, startedDay: 0, ...extra,
  }) as AutoMissionRun;
const sceneAt = (p: PilotAccount, id: string) =>
  buildMapFxScene(p, store().adminConfig, { guards: true }).bases.find((b) => b.id === id)?.scene;

beforeEach(() => useQuickInboxStore.getState().close());
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
});

it('auto-deploy everywhere starts only the chosen kinds, most urgent first', () => {
  const p = world();
  const cfg = store().adminConfig;
  const jobs = listAutoDeployEntries(p, cfg);
  expect(jobs[0].ref).toMatchObject({ kind: 'mission', sourceId: 'm1' });
  const res = autoDeployAll(p, ['mission', 'pirate'], cfg, () => 0.5);
  expect(res).toMatchObject({ started: 2, bases: 2, failed: 0 });
  expect(res.pilot.autoRuns!.map((r) => r.kind).sort()).toEqual(['mission', 'pirate']);
  // A second press finds nothing left to start
  expect(autoDeployAll(res.pilot, ['mission', 'pirate'], cfg).started).toBe(0);
});

it('a standing order respects its limits, goes on each day and then ends', () => {
  const p = world();
  const cfg = store().adminConfig;
  expect(autoDeployAll(p, ['mission', 'pirate'], cfg, () => 0.5, { jobs: 1, gear: null })).toMatchObject({
    started: 1, limited: 1,
  });
  expect(autoDeployAll(p, ['mission'], cfg, () => 0.5, { jobs: null, gear: 1 }).started).toBe(0);
  const first = startAutoDeployOrder(p, ['mission'], { jobs: 2, gear: null }, cfg, () => 0.5);
  expect(first.pilot.autoDeployOrder).toMatchObject({ jobs: { total: 2, left: 1 }, gear: null });
  expect(sanitizeAutoDeployOrder(first.pilot.autoDeployOrder)).toEqual(first.pilot.autoDeployOrder);
  const again = { ...first.pilot, autoDeployOrder: { ...first.pilot.autoDeployOrder!, kinds: ['pirate' as const] } };
  expect(runAutoDeployOrder(again, cfg, () => 0.5).pilot.autoDeployOrder).toBeUndefined();
});

it('a base without ready GEAR is skipped, the others still go', () => {
  const p = world();
  const life = p.baseStates.debris_belt.life!;
  Object.assign(life, { garrison: pool(0), support: pool(0), localSquad: pool(0), patrolSquad: pool(0) });
  const res = autoDeployAll(p, ['mission', 'pirate'], store().adminConfig, () => 0.5);
  expect(res).toMatchObject({ started: 1, noGear: 1 });
  expect(res.pilot.autoRuns![0].sectorId).toBe('aegis_relay');
});

it('the map buttons deploy everywhere and open the inbox', () => {
  world();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root!.render(createElement(MapQuickActions, { compact: false })));
  const press = (id: string) =>
    act(() => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click());
  press('map-auto-everywhere-btn');
  press('map-auto-everywhere-confirm');
  // Everything is ticked and keeps going, inside the limits that are filled in
  expect(store().pilot.autoRuns!.map((r) => r.kind)).toEqual(
    expect.arrayContaining(['mission', 'pirate', 'patrol'])
  );
  expect(store().pilot.autoDeployOrder).toMatchObject({ jobs: { total: 1000 }, gear: { total: 10000 } });
  press('map-auto-order-stop');
  expect(store().pilot.autoDeployOrder).toBeUndefined();
  press('map-inbox-btn');
  expect(useQuickInboxStore.getState().isOpen).toBe(true);
});

it('the map scene shows the most urgent thing at each base', () => {
  const p = world();
  expect(sceneAt(p, 'aegis_relay')).toMatchObject({ kind: 'pirates', count: 4 });
  expect(sceneAt({ ...p, autoRuns: [run('aegis_relay')] }, 'aegis_relay')).toMatchObject({
    kind: 'battle', ours: 10, theirs: 6, round: 2,
  });
  const guard = sceneAt(p, 'border_outpost');
  expect(guard?.kind === 'guard' && guard.groups.map((g) => g.kind)).toEqual(
    expect.arrayContaining(['local', 'orbit'])
  );
});

it('a finished battle is announced once, a battle taken over by the player is not', () => {
  const p = world();
  const before = { ...p, autoRuns: [run('border_outpost')] };
  expect(findFinishedRuns(before, { ...p, autoRuns: [] })).toEqual([]);
  const base = p.baseStates.border_outpost;
  const after = {
    ...p,
    autoRuns: [],
    baseStates: {
      ...p.baseStates,
      border_outpost: {
        ...base,
        autoRunHistory: [{ day: 1, kind: 'patrol' as const, won: true, shipsLost: 1, baseCr: 500 }],
      },
    },
  };
  expect(findFinishedRuns(before, after)).toMatchObject([{ won: true, credits: 500 }]);
  expect(findFinishedRuns(after, after)).toEqual([]);
});
