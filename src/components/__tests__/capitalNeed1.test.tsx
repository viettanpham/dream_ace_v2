// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getBaseGarrisonCap, getBaseGarrisonNeed } from '../../engine/baseEconomy';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { setReinforceQuota, tickBaseReinforcementsForDay } from '../../engine/baseReinforce';
import { getCommanderPoolView } from '../../engine/commanderFleets';
import {
  getCapitalSectorIdForFaction,
  getFleetGearCap,
  getNationalGearSummary,
  sanitizeCommanderFleetsConfig,
  tickFleetsForDay,
} from '../../engine/fleets';
import { createInboxItem, resolveInboxItem } from '../../engine/nationInbox';
import { getCampDailyBudget, maybeRequestCampRelief } from '../../engine/refugeeCamp';
import { useGameStore } from '../../store/useGameStore';
import type { Fleet, PilotAccount } from '../../types/game';
import { buildMapFxScene } from '../../utils/mapFxScene';
import { setMenuMode } from '../../utils/menuPrefs';
import { FleetMaxGearEditor } from '../command/CommandCmdrDialogs';
import { EmptySeatPicker } from '../command/EmptySeatPicker';
import { ReinforceBulkBar } from '../command/ReinforceBulkBar';
import { SidebarNav } from '../SidebarNav';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const store = () => useGameStore.getState();
const life = () => sanitizeBaseLifeConfig(store().adminConfig.baseLife);
const pool = (ready: number, damaged = 0) => ({
  ready,
  damagedUntil: Array.from({ length: damaged }, () => 99),
  restUntil: [],
});
let root: Root | null = null;
const show = (el: ReturnType<typeof createElement>) => {
  const box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  act(() => root!.render(el));
};
const find = <T extends HTMLElement>(id: string) =>
  document.querySelector<T>(`[data-testid="${id}"]`);
const click = (id: string) => act(() => find(id)!.click());
const type = (id: string, value: string) =>
  act(() => {
    const input = find<HTMLInputElement>(id)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

let capital = '';
beforeEach(() => {
  store().startCampaign('Tester');
  store().adminUnlockAllSectors();
  store().tickWorldClock(Date.now() + 15_000);
  capital = getCapitalSectorIdForFaction(store().pilot, 'ally')!;
  store().adminSetBaseFaction(capital, 'allied');
  const p = structuredClone(store().pilot);
  p.baseStates[capital].life!.capitalScaled = true;
  useGameStore.setState({ pilot: p });
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
  setMenuMode('side', 'full');
});

it('a capital has room for a million GEAR but only needs a few garrisons', () => {
  const cap = store().pilot.baseStates[capital].life!;
  expect(getBaseGarrisonCap(cap, 'capital', life())).toBeGreaterThan(1_000_000);
  expect(getBaseGarrisonNeed(cap, 'capital', life())).toBeLessThan(500);
  const other = getMapNodes().find((n) => n.baseType !== 'capital' && store().pilot.baseStates[n.id]?.life)!;
  const base = store().pilot.baseStates[other.id].life!;
  expect(getBaseGarrisonNeed(base, other.baseType, life())).toBe(
    getBaseGarrisonCap(base, other.baseType, life())
  );
});

it('national GEAR leaves out the commander fleets', () => {
  const f = (kind: string, status: string, p: object) => ({ kind, status, faction: 'ally', pool: p });
  const pilot = {
    fleets: {
      reserve: { ally: 7, enemy: 0 },
      ally: [
        f('national', 'at_base', pool(10, 2)),
        f('national', 'moving', pool(5)),
        f('commander', 'at_base', pool(900)),
      ],
      enemy: [],
    },
  } as never;
  expect(getNationalGearSummary(pilot)).toEqual({
    reserve: 7, free: 10, moving: 5, fighting: 0, repairing: 2, available: 17, total: 24,
  });
});

it('a capital camp of billions stays inside the budget, and its letter inside 10% of the fund', () => {
  const p = structuredClone(store().pilot);
  const l = p.baseStates[capital].life!;
  Object.assign(l, { camp: { pop: 12_000_000_000, openedDay: 1 }, fund: 0, socialFund: 0 });
  p.nationFund = 1_000_000;
  const budget = getCampDailyBudget(capital, l, life());
  const res = maybeRequestCampRelief(p, capital, 5, life());
  expect(Number.isFinite(budget)).toBe(true);
  expect(res.amount).toBe(Math.min(budget * 30, 100_000));
});

it('the council keeps 20% of the fund and the letter records what was paid', () => {
  const made = createInboxItem(
    { ...store().pilot, nationFund: 1000, nationInbox: { items: [] } },
    {
      kind: 'subsidy', action: 'subsidy_over_cap', sectorId: capital, amount: 5_000_000,
      createdDay: 1, councilPick: 'approve', payload: { campRelief: true },
    }
  );
  const res = resolveInboxItem(made.pilot, made.item!.id, 'approve', undefined, undefined, undefined, 'council');
  expect(res.item).toMatchObject({ amount: 5_000_000, paidAmount: 800 });
  expect(res.pilot!.nationFund).toBe(200);
});

it('the commander pool is 100 times the old one, also in saves that hold the old default', () => {
  expect(sanitizeCommanderFleetsConfig({ poolBase: 3000, poolPerMk: 1000 } as never)).toMatchObject({
    poolBase: 300_000, poolPerMk: 100_000,
  });
  expect(sanitizeCommanderFleetsConfig({ poolBase: 5000, poolPerMk: 1000 } as never).poolBase).toBe(5000);
  expect(getCommanderPoolView(store().pilot, store().adminConfig).cap).toBeGreaterThanOrEqual(300_000);
});

const commander = () => store().pilot.fleets!.ally.find((f) => f.kind === 'commander')!;

it('the maximum of a commander fleet can be changed on screen', () => {
  show(createElement(FleetMaxGearEditor, { fleet: commander() }));
  type('cmdr-max-gear-input', '2500');
  click('cmdr-max-gear-save');
  expect(getFleetGearCap(commander(), store().adminConfig.fleets)).toBe(2500);
});

it('an empty captain seat takes a new admiral, paid by the nation', () => {
  const p = structuredClone(store().pilot);
  const fleet = p.fleets!.ally.find((f) => f.kind === 'commander')!;
  fleet.admiralId = null;
  for (const s of Object.values(p.admirals!.legendary)) s.fleetId = 'other';
  p.nationFund = 50_000;
  useGameStore.setState({ pilot: p });
  show(createElement(EmptySeatPicker, { fleet, rank: 'captain', seat: 0 }));
  click('cmdr-seat-fill-captain-0');
  const select = find<HTMLSelectElement>('cmdr-seat-select-captain-0')!;
  const fresh = [...select.options].find((o) => o.value.startsWith('new:'))!.value;
  act(() => {
    select.value = fresh;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  click('cmdr-seat-confirm-captain-0');
  expect(commander().admiralId).toBeTruthy();
  expect(store().pilot.nationFund).toBeLessThan(50_000);
});

/** One free defence fleet of 50 GEAR and one letter per entry of `needs`. */
function letters(needs: number[]): PilotAccount {
  let p = structuredClone(store().pilot);
  const national = p.fleets!.ally.find((f) => f.kind !== 'commander')!;
  p.fleets!.ally = [{ ...national, role: 'defend', status: 'at_base', pool: pool(50) } as Fleet];
  p.baseReinforcements = [];
  p.nationInbox = { items: [] };
  const target = Object.keys(p.baseStates).find((id) => id !== capital && p.baseStates[id].life)!;
  for (const need of needs) {
    p = createInboxItem(p, {
      kind: 'reinforce_request', action: 'subsidy_over_cap', sectorId: target, amount: need,
      risk: 'safe', councilPick: 'approve', createdDay: 1, payload: { toSectorId: target, need },
    }).pilot;
  }
  return p;
}

it('a quota answers letters by itself, counts down and ends at 0', () => {
  const cfg = store().adminConfig;
  const first = setReinforceQuota(letters([4]), 10, cfg).pilot;
  expect(first.reinforceQuota).toEqual({ total: 10, left: 6 });
  // A new number starts over, null stops
  expect(setReinforceQuota(first, 30, cfg).pilot.reinforceQuota).toEqual({ total: 30, left: 30 });
  expect(setReinforceQuota(first, null, cfg).pilot.reinforceQuota).toBeUndefined();
  // Later letters are served on the daily tick
  const later = { ...letters([20]), reinforceQuota: { total: 10, left: 6 } };
  const next = tickBaseReinforcementsForDay(later, 2, cfg).pilot;
  expect(next.reinforceQuota).toBeUndefined();
  expect(next.nationInbox!.items[0].status).toBe('approved');
});

it('the running quota is on screen and can be stopped', () => {
  useGameStore.setState({ pilot: letters([]) });
  act(() => void store().setReinforceQuota(100));
  show(createElement(ReinforceBulkBar, { items: [] }));
  expect(find('reinforce-quota-status')!.textContent).toContain('100/100');
  click('reinforce-quota-stop');
  expect(store().pilot.reinforceQuota).toBeUndefined();
});

it('an enemy fleet does not stay at a base that is ours now', () => {
  const p = structuredClone(store().pilot);
  const id = Object.keys(p.baseStates).find((b) => b !== capital && p.baseStates[b].faction === 'allied')!;
  p.baseStates[id].underAttack = false;
  p.fleets!.enemy = [{ ...p.fleets!.enemy[0], status: 'at_base', locationId: id, pool: pool(400) }];
  const sceneOf = (x: PilotAccount) =>
    buildMapFxScene(x, store().adminConfig, { guards: true }).bases.find((b) => b.id === id)?.scene.kind;
  expect(sceneOf(p)).toBe('threat');
  const after = tickFleetsForDay(p, 9, store().adminConfig);
  expect(after.fleets!.enemy[0].locationId).toBe(getCapitalSectorIdForFaction(p, 'enemy'));
  expect(sceneOf(after)).not.toBe('threat');
});

it('the left menu can be shrunk, hidden and brought back', () => {
  show(createElement(SidebarNav));
  expect(find('nav-desktop-map')!.textContent).not.toBe('');
  click('menu-side-mini');
  expect(find('nav-desktop-map')!.textContent).toBe('');
  click('menu-side-hidden');
  click('menu-side-reopen');
  expect(find('nav-desktop-map')!.textContent).not.toBe('');
});
