// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { EVENT3_DICH_BENH_ID } from '../../data/events';
import { MAP_LANES } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import { createInboxItem } from '../../engine/nationInbox';
import type { CombatUnit } from '../../types/game';
import { EventInboxCard } from '../command/EventInboxCard';
import { buildMapFxScene } from '../../utils/mapFxScene';
import { getLaneTraffic } from '../MapLaneDialog';
import { StatusPills } from '../StatusPills';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const store = () => useGameStore.getState();
let root: Root | null = null;
const show = (el: ReturnType<typeof createElement>) => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root!.render(el));
};
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
});

it('status pills show every buff and debuff in its group, with the turns', () => {
  const statuses = [
    { type: 'atk_up', magnitude: 0.58, turnsRemaining: 2 },
    { type: 'def_up', magnitude: 0.58, turnsRemaining: 2 },
    { type: 'slow', magnitude: 0.87, turnsRemaining: 1 },
  ] as never;
  show(createElement(StatusPills, { statuses, unit: { statuses, derived: {} } as unknown as CombatUnit, testId: 'p' }));
  expect(document.querySelectorAll('[data-testid="p-pill"]')).toHaveLength(3);
  expect(document.body.textContent).toMatch(/Tăng 2.*Giảm 1/);
  expect(document.body.textContent).toContain('1 lượt');
});

it('medicine can be paid from the commander wallet, and only when it has enough', () => {
  store().startCampaign('Tester');
  store().adminUnlockAllSectors();
  store().tickWorldClock(Date.now() + 15_000);
  const id = 'border_outpost';
  store().adminSetBaseFaction(id, 'allied');
  const p = structuredClone(store().pilot);
  p.baseStates[id].life!.fund = 10;
  p.nationFund = 20;
  p.credits = 50_000_000;
  const made = createInboxItem(
    { ...p, nationInbox: { items: [] } },
    {
      kind: 'base_event', action: 'subsidy_over_cap', sectorId: id, amount: 1, createdDay: 1,
      councilPick: 'approve', payload: { rowId: EVENT3_DICH_BENH_ID, sectorId: id, costCr: 1 },
    } as never
  );
  const item = made.item!;
  useGameStore.setState({ pilot: made.pilot });
  expect(store().resolveInboxItem(item.id, 'approve', 'nation')).toMatchObject({ ok: false, reason: 'no_money' });
  show(
    createElement(EventInboxCard, {
      item, remainingDays: 5, isInteractive: true,
      onResolve: (i, choice, payer) => void store().resolveInboxItem(i, choice, payer),
    })
  );
  const select = document.querySelector<HTMLSelectElement>(`[data-testid="event3-inbox-payer-${item.id}"]`)!;
  expect([...select.options].map((o) => o.value)).toEqual(['base', 'nation', 'commander']);
  act(() => {
    select.value = 'commander';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  act(() => document.querySelector<HTMLElement>(`[data-testid="event3-inbox-opt-${item.id}-approve"]`)!.click());
  const after = store().pilot;
  const closed = after.nationInbox!.items.find((i) => i.id === item.id)!;
  expect(closed).toMatchObject({ status: 'approved', resolvedPayer: 'commander' });
  expect(after.credits).toBe(50_000_000 - closed.paidAmount!);
  expect(after.nationFund).toBe(20);
  expect(after.baseStates[id].life!.fund).toBe(10);
});

it('a lane tells what trades and moves on it, and cargo follows the lanes', () => {
  store().startCampaign('Tester');
  store().adminUnlockAllSectors();
  const p = structuredClone(store().pilot);
  const [one] = MAP_LANES;
  const two = MAP_LANES.find((l) => l !== one && (l.from === one.to || l.to === one.to))!;
  const end = two.from === one.to ? two.to : two.from;
  for (const id of [one.from, one.to, end]) p.baseStates[id].faction = 'allied';
  p.tradeRoutes = {
    month: 1,
    routes: [{ a: one.from, b: end, path: [one.from, one.to, end], value: 900, status: 'ok', faction: 'allied' }],
  };
  const fleet = p.fleets!.ally[0];
  p.fleets!.ally = [
    {
      ...fleet, status: 'moving', route: [{ from: one.to, to: one.from, kind: 'lane', days: 3 }] as never,
      currentLegIndex: 0, targetId: one.from, etaDay: p.worldClock!.worldDay + 2,
    },
  ];
  expect(getLaneTraffic(p, one)).toMatchObject({
    moves: [{ kind: 'fleet', name: fleet.name, days: 2 }],
    trade: [{ value: 900 }],
  });
  expect(getLaneTraffic(p, { from: one.from, to: end }).trade).toHaveLength(0);
  const cargo = buildMapFxScene(p, store().adminConfig, { guards: false }).trips.find((t) => t.ship === 'cargo')!;
  expect(cargo.stops).toHaveLength(1);
});
