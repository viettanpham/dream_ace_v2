// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import { NationalFleetsBlock } from '../command/NationalFleetsBlock';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('lists the national fleets with the GEAR they have, the commander fleets only as a total', () => {
  useGameStore.getState().startCampaign('Kira', 'striker');
  const box = document.body.appendChild(document.createElement('div'));
  const root = createRoot(box);
  act(() => root.render(createElement(NationalFleetsBlock)));
  const national = useGameStore
    .getState()
    .pilot.fleets!.ally.filter((f) => f.kind !== 'commander');
  const rows = [...box.querySelectorAll('[data-testid="overview-national-fleet-row"]')];
  expect(rows).toHaveLength(national.length);
  for (const fleet of national) {
    expect(rows.some((r) => r.textContent!.includes(fleet.name))).toBe(true);
  }
  const total = box.querySelector('[data-testid="overview-national-fleets-total"]')!.textContent!;
  const ready = national.reduce((sum, f) => sum + f.pool.ready, 0);
  expect(total).toContain(ready.toLocaleString('vi-VN'));
  const mine = useGameStore.getState().pilot.fleets!.ally.filter((f) => f.kind === 'commander');
  expect(mine.length).toBeGreaterThan(0);
  expect(
    box.querySelector('[data-testid="overview-commander-fleets-total"]')!.textContent
  ).toContain(`${mine.length} hạm`);
  act(() => root.unmount());
});
