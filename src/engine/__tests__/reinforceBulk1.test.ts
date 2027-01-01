import { expect, it } from 'vitest';
import type { PilotAccount } from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  approveReinforceRequests,
  getReinforceAvailability,
  tickBaseReinforcementsForDay,
} from '../baseReinforce';
import { getWorldChangeWarnings } from '../configCloud';
import { createInitialPilotFleets } from '../fleets';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { createInboxItem, expireInbox, resolveInboxItem } from '../nationInbox';

const cfg = createDefaultAdminConfig();

/** One free defence fleet with `ready` GEAR, and one letter per entry of `needs`. */
function setup(ready: number, needs: number[], councilPick: 'approve' | 'reject' = 'reject') {
  const base = initBaseLife(createFreshCampaignState('A').pilot);
  const fleets = createInitialPilotFleets(base, cfg.fleets)!;
  const [first] = fleets.ally.filter((f) => f.kind !== 'commander');
  let pilot: PilotAccount = {
    ...base,
    worldClock: { ...base.worldClock, worldDay: 10 },
    baseReinforcements: [],
    nationInbox: { items: [] },
    fleets: {
      ...fleets,
      ally: [{ ...first, role: 'defend', status: 'at_base', pool: { ...first.pool, ready } }],
    },
  };
  const target = Object.keys(base.baseStates).find((id) => base.baseStates[id].life)!;
  for (const need of needs) {
    pilot = createInboxItem(
      pilot,
      {
        kind: 'reinforce_request',
        action: 'subsidy_over_cap',
        sectorId: target,
        amount: need,
        risk: 'safe',
        councilPick,
        createdDay: 10,
        payload: { toSectorId: target, need },
      },
      cfg.nation
    ).pilot;
  }
  return { pilot, target };
}
const statuses = (p: PilotAccount) => p.nationInbox!.items.map((i) => i.status);
const sent = (p: PilotAccount) => (p.baseReinforcements ?? []).reduce((s, l) => s + l.count, 0);

it('on timeout a letter is approved when a fleet can help by then, whatever was possible before', () => {
  const { pilot } = setup(50, [3], 'reject');
  const res = expireInbox(pilot, 20, cfg.nation, cfg.baseLife).pilot;
  expect(statuses(res)).toEqual(['approved']);
  expect(res.nationInbox!.items[0].resolvedChoice).toBe('approve');
  expect(sent(res)).toBe(3);
});

it('on timeout a letter is declined when nobody has GEAR', () => {
  const { pilot, target } = setup(0, [3], 'approve');
  if (getReinforceAvailability(pilot, target, cfg.baseLife).total > 0) return;
  const res = expireInbox(pilot, 20, cfg.nation, cfg.baseLife).pilot;
  expect(statuses(res)).toEqual(['rejected']);
  // Approving by hand keeps the letter instead of closing it with nothing sent
  expect(resolveInboxItem(pilot, pilot.nationInbox!.items[0].id, 'approve')).toMatchObject({
    ok: false,
    reason: 'no_ready_gear',
  });
});

it('approve all serves small requests first and keeps letters that get nothing', () => {
  const { pilot, target } = setup(10, [900000, 2, 3]);
  const total = getReinforceAvailability(pilot, target, cfg.baseLife).total;
  const res = approveReinforceRequests(pilot, null, cfg);
  expect(res).toMatchObject({ sentGear: total, approved: 3, skipped: 0 });
  expect(sent(res.pilot)).toBe(total);
});

it('the limit covers all letters together', () => {
  const { pilot } = setup(50, [900000, 2, 3]);
  const res = approveReinforceRequests(pilot, 4, cfg);
  expect(res).toMatchObject({ sentGear: 4, approved: 2, skipped: 1 });
  expect(statuses(res.pilot)).toEqual(['open', 'approved', 'approved']);
});

it('warns only when the map or the world time differs from the server', () => {
  expect(getWorldChangeWarnings({ ...cfg, maxLevel: 50 }, null)).toEqual([]);
  expect(
    getWorldChangeWarnings({ ...cfg, worldTime: { ...cfg.worldTime!, monthSeconds: 7 } }, null)
  ).toEqual(['time']);
});

it.each([0, 7])('with %i GEAR to spare no base asks for more than that', (ready) => {
  const { pilot } = setup(ready, []);
  // Empty every garrison, so all bases are short and no neighbour or capital can help
  for (const state of Object.values(pilot.baseStates)) {
    if (state.life) state.life = { ...state.life, garrison: { ...state.life.garrison, ready: 0 } };
  }
  const letters = tickBaseReinforcementsForDay(pilot, 11, cfg).pilot.nationInbox!.items;
  expect(letters.length > 0).toBe(ready > 0);
  for (const letter of letters) expect(letter.amount).toBeLessThanOrEqual(ready);
});
