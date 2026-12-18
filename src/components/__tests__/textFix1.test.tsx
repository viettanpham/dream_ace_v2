// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getSectorName } from '../../i18n';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { buildAlertEvent } from '../../engine/threat';
import { buildStarterSupportEvent } from '../../engine/starterSupport';
import {
  CURRENT_SAVE_VERSION,
  createDefaultAdminConfig,
  createFreshCampaignState,
  migrateSaveData,
} from '../../engine/migration';
import { appendNationLedger } from '../../engine/nationInbox';
import { useGameStore } from '../../store/useGameStore';
import type { PilotAccount } from '../../types/game';
import { CommandFundTab } from '../command/CommandFundTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
});

describe('TASK TEXT-FIX-1 — PART A player-facing wording audit', () => {
  it('1) no player-facing command.*/battle.*/map.* vi key uses standalone "anh", no staff reason has "(", no command.* has "PHẦN 2"', () => {
    const standaloneAnh = /(?:^|[^\p{L}])anh(?:$|[^\p{L}])/iu;
    const compoundSafe = (s: string) =>
      s.replace(/tinh anh|anh hùng|tiếng anh/giu, '');
    const playerPrefixes = ['command.', 'battle.', 'map.'];

    for (const [key, value] of Object.entries(VI_TRANSLATIONS)) {
      if (playerPrefixes.some((p) => key.startsWith(p))) {
        expect(
          compoundSafe(value),
          `key "${key}" must not contain standalone "anh"`
        ).not.toMatch(standaloneAnh);
      }
      if (key.startsWith('command.staff.reason.')) {
        expect(value, `key "${key}" must not contain "("`).not.toContain('(');
      }
      if (key.startsWith('command.')) {
        expect(value, `key "${key}" must not contain "PHẦN 2"`).not.toContain('PHẦN 2');
      }
    }

    // Spot-check key PART A replacements & engine events
    expect(VI_TRANSLATIONS['command.events.nextLine']).toContain('Sự kiện kế tiếp');
    expect(VI_TRANSLATIONS['command.aidDialog.title']).toContain('Cứu viện khẩn cấp');
    expect(VI_TRANSLATIONS['command.fund.kind.aid_base']).toBe('Cứu viện khẩn cấp');
    expect(VI_TRANSLATIONS['command.bases.colFund']).toBe('Quỹ căn cứ');
    expect(VI_TRANSLATIONS['command.bases.deputy']).toBe('Quyền quản lý');
    expect(VI_TRANSLATIONS['command.staff.laterTag']).toBe('Chưa hoạt động');
    expect(VI_TRANSLATIONS['command.policy.laterTag']).toBe('Chưa hoạt động');
    expect(VI_TRANSLATIONS['command.policy.reason.switch_off']).toBe('Tính năng chưa mở');

    const capturedIds = getMapNodes()
      .filter((n) => n.initialFaction !== 'allied')
      .slice(0, 3)
      .map((n) => n.id);
    const defThreat = createDefaultAdminConfig().threat!;
    const alertEv = buildAlertEvent(
      {
        ...defThreat,
        enemyCountEnabled: true,
        enemyGearEnabled: true,
        alert: {
          ...defThreat.alert,
          enabled: true,
          tiers: [{ minBases: 3, shipPct: 10, gearPlus: 1 }],
        },
      },
      {
        baseStates: Object.fromEntries(
          capturedIds.map((id) => [
            id,
            {
              ...createFreshCampaignState('ThreatTest', 'striker', () => 0.5)
                .pilot.baseStates[id],
              faction: 'allied' as const,
            },
          ])
        ),
      }
    );
    expect(alertEv?.descriptionVi).toContain('phe ta đã chiếm');
    expect(alertEv?.descriptionVi).not.toMatch(standaloneAnh);

    const starterEv = buildStarterSupportEvent({ enabled: true, baseLevel: 15 }, 5);
    expect(starterEv?.descriptionVi).not.toMatch(/(?:^|[^\p{L}])bạn(?:$|[^\p{L}])/iu);
  });
});

describe('TASK TEXT-FIX-1 — PART B ledger optional fields & render', () => {
  it('2) NationLedgerEntry optional fields sanitize & round-trip through save migration without version bump', () => {
    const sectorId = getMapNodes()[0].id;
    const rawEntries = [
      {
        day: 12.9,
        kind: 'battle_tax' as const,
        amount: 300.4,
        sectorId,
        baseCr: 700.2,
      },
      {
        day: 12,
        kind: 'battle_tax' as const,
        amount: 30,
        currency: 'wp' as const,
        sectorId,
        baseWp: 70,
      },
      {
        day: 30,
        kind: 'salary' as const,
        amount: -15000,
        count: 2,
        monthIndex: 5,
        detail: [
          { name: 'Gideon', sectorId, amount: 10000 },
          { name: 'Celeste', amount: 5000 },
        ],
      },
      {
        day: 31,
        kind: 'hire' as const,
        amount: -8000,
        personName: '  Raven  ',
      },
    ];

    const sanitized = appendNationLedger([], rawEntries, 50);
    expect(sanitized).toHaveLength(4);
    expect(sanitized[0]).toMatchObject({
      day: 12,
      kind: 'battle_tax',
      amount: 300,
      sectorId,
      baseCr: 700,
    });
    expect(sanitized[1]).toMatchObject({
      day: 12,
      kind: 'battle_tax',
      amount: 30,
      currency: 'wp',
      sectorId,
      baseWp: 70,
    });
    expect(sanitized[2]).toMatchObject({
      day: 30,
      kind: 'salary',
      amount: -15000,
      count: 2,
      monthIndex: 5,
    });
    expect(sanitized[2].detail).toHaveLength(2);
    expect(sanitized[3].personName).toBe('Raven');

    const fresh = createFreshCampaignState('LedgerRoundTrip', 'striker', () => 0.5);
    const migrated = migrateSaveData(
      {
        ...fresh,
        pilot: {
          ...fresh.pilot,
          nationLedger: sanitized,
        },
      },
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    expect(migrated.pilot.nationLedger).toEqual(sanitized);
  });

  it('3) CommandFundTab renders battle_tax as 2 rows (nation + base part) and expandable salary detail', () => {
    const sector = getMapNodes()[0];
    const basePilot = createFreshCampaignState('LedgerUi', 'striker', () => 0.5).pilot;
    const pilot: PilotAccount = {
      ...basePilot,
      nationFund: 100_000,
      nationWp: 500,
      nationLedger: [
        {
          day: 30,
          kind: 'salary',
          amount: -15_000,
          count: 2,
          monthIndex: 2,
          detail: [
            { name: 'Gideon', sectorId: sector.id, amount: 10_000 },
            { name: 'Celeste', amount: 5_000 },
          ],
        },
        {
          day: 35,
          kind: 'battle_tax',
          amount: 300,
          sectorId: sector.id,
          baseCr: 700,
        },
        {
          day: 35,
          kind: 'battle_tax',
          amount: 30,
          currency: 'wp',
          sectorId: sector.id,
          baseWp: 70,
        },
      ],
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      useGameStore.setState({ pilot, language: 'vi' });
      root!.render(createElement(CommandFundTab));
    });

    const row0 = container.querySelector('[data-testid="command-fund-ledger-row-0"]')
      ?.textContent ?? '';
    const row1 = container.querySelector('[data-testid="command-fund-ledger-row-1"]')
      ?.textContent ?? '';
    const row2 = container.querySelector('[data-testid="command-fund-ledger-row-2"]')
      ?.textContent ?? '';

    const sectorName = getSectorName('vi', sector.id);
    expect(row0).toContain(`Trận đánh ở ${sectorName}: quỹ quốc gia được bổ sung`);
    expect(row0).toContain('+300 CR · +30 WP');
    expect(row1).toContain(`Trận đánh ở ${sectorName}: quỹ căn cứ được bổ sung`);
    expect(row1).toContain('+700 CR · +70 WP');
    expect(row2).toContain('Trả lương 2 trưởng căn cứ (tháng 2/2150): −15.000 CR');

    expect(
      container.querySelector('[data-testid="command-fund-salary-detail-2"]')
    ).toBeNull();
    const toggle = container.querySelector(
      '[data-testid="command-fund-salary-toggle-2"]'
    ) as HTMLButtonElement;
    act(() => {
      toggle.click();
    });
    const detailText =
      container.querySelector('[data-testid="command-fund-salary-detail-2"]')
        ?.textContent ?? '';
    expect(detailText).toContain(`Gideon · ${sectorName} · 10.000 CR`);
    expect(detailText).toContain('Celeste · dự bị · 5.000 CR');
  });
});

describe('TASK TEXT-FIX-1 — PART C progressive WP market refresh', () => {
  it('4) #1-#10 cost 0, #11 costs 10, #12 costs 15, #30 costs 105 (total #11-#30 = 1150), #31 refused, battle auto-refresh keeps count, new month resets to 0', () => {
    const fresh = createFreshCampaignState('WpRefreshTest', 'striker', () => 0.5);
    const adminConfig = createDefaultAdminConfig();
    useGameStore.setState({
      ...fresh,
      adminConfig,
      pilot: {
        ...fresh.pilot,
        credits: 500_000,
        warPoints: 5_000,
      },
      battlesUntilRestock: 1,
    });

    // #1..#10 are free
    for (let i = 1; i <= 10; i++) {
      const res = useGameStore.getState().refreshWpMarket();
      expect(res.ok).toBe(true);
      expect(res.cost).toBe(0);
      expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(i);
    }
    expect(useGameStore.getState().pilot.warPoints).toBe(5_000);

    // #11 = 10 WP, #12 = 15 WP
    let totalPaidWp = 0;
    const r11 = useGameStore.getState().refreshWpMarket();
    expect(r11).toMatchObject({ ok: true, cost: 10 });
    totalPaidWp += r11.cost;
    const r12 = useGameStore.getState().refreshWpMarket();
    expect(r12).toMatchObject({ ok: true, cost: 15 });
    totalPaidWp += r12.cost;
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(12);

    // Battle auto-refresh updates offers without incrementing or resetting counter
    const offersBeforeBattle = useGameStore.getState().wpMarketOffers;
    useGameStore.getState().startBattle();
    useGameStore.getState().forceWinBattle();
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(12);
    expect(useGameStore.getState().wpMarketOffers).not.toBe(offersBeforeBattle);

    // #13..#30 (#30 = 105 WP, total #11..#30 = 1150 WP)
    let cost30 = 0;
    for (let i = 13; i <= 30; i++) {
      const res = useGameStore.getState().refreshWpMarket();
      expect(res.ok).toBe(true);
      totalPaidWp += res.cost;
      if (i === 30) cost30 = res.cost;
    }
    expect(cost30).toBe(105);
    expect(totalPaidWp).toBe(1150);
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(30);

    // #31 refused at cap 30/30
    const r31 = useGameStore.getState().refreshWpMarket();
    expect(r31.ok).toBe(false);
    expect(r31.reason).toBe('exhausted');
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(30);

    // Month advance resets counter to 0 -> next refresh is free again
    useGameStore.getState().advanceMonth();
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(0);
    const nextMonthFirst = useGameStore.getState().refreshWpMarket();
    expect(nextMonthFirst).toMatchObject({ ok: true, cost: 0 });
    expect(useGameStore.getState().pilot.wpShopRefreshCount).toBe(1);
  });
});
