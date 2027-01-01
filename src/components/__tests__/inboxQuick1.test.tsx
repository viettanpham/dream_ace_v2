// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDefaultAdminConfig, sanitizeAdminConfig } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import { useQuickInboxStore } from '../QuickInboxDialog';
import { SidebarNav } from '../SidebarNav';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let box: HTMLElement;
const row = () => box.querySelector<HTMLButtonElement>('[data-testid="nav-desktop-inbox"]');

beforeEach(() => {
  useQuickInboxStore.getState().close();
  useGameStore.setState({ adminConfig: sanitizeAdminConfig(createDefaultAdminConfig()) });
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  act(() => root.render(createElement(SidebarNav)));
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
});

it('the menu has an inbox row that opens the inbox with one click', () => {
  expect(row()).not.toBeNull();
  act(() => row()!.click());
  expect(useQuickInboxStore.getState().isOpen).toBe(true);
});

it('there is no inbox row when the nation letters are switched off', () => {
  const cfg = structuredClone(useGameStore.getState().adminConfig);
  cfg.nation!.switches.subsidyInbox = false;
  cfg.nation!.switches.council = false;
  act(() => useGameStore.setState({ adminConfig: cfg }));
  expect(row()).toBeNull();
});
