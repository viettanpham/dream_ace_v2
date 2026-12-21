// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getForceCommitView } from '../../engine/forceCommit';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  NationInboxItem,
  PilotAccount,
} from '../../types/game';
import { CommandInboxTab } from '../command/CommandInboxTab';
import { WalletPayBox } from '../common/WalletPayBox';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(pilot: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(pilot)) as PilotAccount;
}

describe('WALLET-SHOW-1', () => {
  beforeEach(() => {
    const state = useGameStore.getState();
    basePilotSnapshot = clonePilot(state.pilot);
    baseAdminSnapshot = JSON.parse(JSON.stringify(state.adminConfig)) as AdminConfig;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      useGameStore.getState().setLanguage('vi');
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: basePilotSnapshot,
        adminConfig: baseAdminSnapshot,
      });
    }
  });

  it('(a) WalletPayBox shows balance and "Sau khi trả: còn Y CR", or balance only when cost is 0', () => {
    act(() => {
      root?.render(
        createElement(WalletPayBox, {
          balance: 10000,
          cost: 3500,
          testId: 'wpb-a',
        })
      );
    });
    const bal = container?.querySelector('[data-testid="wpb-a-balance"]')?.textContent ?? '';
    const after = container?.querySelector('[data-testid="wpb-a-after"]')?.textContent ?? '';
    expect(bal).toContain('10.000');
    expect(after).toContain('Sau khi trả: còn 6.500 CR');

    act(() => {
      root?.render(
        createElement(WalletPayBox, {
          balance: 10000,
          cost: 0,
          testId: 'wpb-a0',
        })
      );
    });
    expect(container?.querySelector('[data-testid="wpb-a0-balance"]')?.textContent).toContain('10.000');
    expect(container?.querySelector('[data-testid="wpb-a0-after"]')).toBeNull();
  });

  it('(b) cost > balance shows "Thiếu Z CR" with warning icon and disables CommandInboxTab approve button', () => {
    const nodes = getMapNodes();
    const alliedId =
      nodes.find(
        (n) => (basePilotSnapshot!.baseStates?.[n.id]?.faction ?? n.initialFaction) === 'allied'
      )?.id ?? nodes[0].id;
    const item: NationInboxItem = {
      id: 'ni_wallet_short',
      kind: 'subsidy',
      action: 'subsidy_over_cap',
      sectorId: alliedId,
      amount: 5000,
      risk: 'safe',
      createdDay: 5,
      deadlineDay: 8,
      councilPick: 'reject',
      status: 'open',
    };
    const pilot = clonePilot(basePilotSnapshot!);
    pilot.credits = 2000;
    pilot.nationFund = 50000;
    pilot.nationInbox = { items: [item] };
    const admin: AdminConfig = {
      ...baseAdminSnapshot!,
      nation: {
        ...DEFAULT_NATION_CONFIG,
        switches: {
          ...DEFAULT_NATION_CONFIG.switches,
          subsidyInbox: true,
          policies: true,
          council: true,
        },
      },
    };
    useGameStore.setState({ pilot, adminConfig: admin });

    act(() => {
      root?.render(createElement(CommandInboxTab));
    });

    const select = container?.querySelector<HTMLSelectElement>(
      '[data-testid="inbox-payer-select-ni_wallet_short"]'
    )!;
    const approveBtn = container?.querySelector<HTMLButtonElement>(
      '[data-testid="inbox-btn-approve-ni_wallet_short"]'
    )!;
    expect(container?.querySelector('[data-testid="inbox-wallet-pay-ni_wallet_short"]')).toBeNull();
    expect(approveBtn.disabled).toBe(false);

    act(() => {
      select.value = 'commander';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const afterEl = container?.querySelector('[data-testid="inbox-wallet-pay-ni_wallet_short-after"]');
    expect(afterEl?.textContent).toContain('Thiếu 3.000 CR');
    expect(afterEl?.querySelector('svg')).not.toBeNull();
    expect(approveBtn.disabled).toBe(true);
  });

  it('(c) live count n updates WalletPayBox remaining balance (note: no hireCommanderGear UI dialog exists in src/ yet)', () => {
    function LiveHarness() {
      const [n, setN] = useState(1);
      return createElement(
        'div',
        null,
        createElement('input', {
          type: 'number',
          'data-testid': 'live-n-input',
          value: n,
          onChange: (e: { target: { value: string } }) => setN(Number(e.target.value)),
        }),
        createElement(WalletPayBox, {
          balance: 10000,
          cost: n * 4500,
          testId: 'wpb-live',
        })
      );
    }

    act(() => {
      root?.render(createElement(LiveHarness));
    });
    expect(container?.querySelector('[data-testid="wpb-live-after"]')?.textContent).toContain(
      'Sau khi trả: còn 5.500 CR'
    );

    const input = container?.querySelector<HTMLInputElement>('[data-testid="live-n-input"]')!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '3');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container?.querySelector('[data-testid="wpb-live-after"]')?.textContent).toContain(
      'Thiếu 3.500 CR'
    );
  });

  it('(d) getForceCommitView on a fresh enemy base (before initBaseLife) never returns enemy totalInBattle 0', () => {
    const nodes = getMapNodes();
    const hostileNode =
      nodes.find((n) => n.initialFaction === 'hostile') ??
      nodes.find((n) => n.initialFaction !== 'allied') ??
      nodes[0];
    const pilot = clonePilot(basePilotSnapshot!);
    pilot.baseStates = {
      ...pilot.baseStates,
      [hostileNode.id]: {
        faction: 'hostile',
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      },
    };
    const view = getForceCommitView(
      pilot,
      hostileNode.id,
      'assault',
      baseAdminSnapshot!,
      null,
      null
    );
    expect(view.enemy.hasCommittingBase).toBe(false);
    expect(view.enemy.totalInBattle).toBeGreaterThan(0);
  });
});
