// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getBaseGovLine, runBaseGovernment } from '../../engine/baseGovernment';
import { initBaseLife, sanitizeBaseLifeGov } from '../../engine/baseLife';
import {
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandBasesTab } from '../command/CommandBasesTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function setupAlliedPilot() {
  const admin = JSON.parse(
    JSON.stringify(useGameStore.getState().adminConfig)
  ) as AdminConfig;
  const raw = clonePilot(useGameStore.getState().pilot);
  const pilot = initBaseLife(raw, sanitizeBaseLifeConfig(admin.baseLife));
  const nodes = getMapNodes().slice(0, 2);
  for (const n of nodes) {
    pilot.baseStates![n.id] = {
      ...pilot.baseStates![n.id],
      faction: 'allied',
    };
  }
  return { pilot, admin, b1: nodes[0], b2: nodes[1] };
}

beforeEach(() => {
  basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  baseAdminSnapshot = JSON.parse(
    JSON.stringify(useGameStore.getState().adminConfig)
  ) as AdminConfig;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
    container = null;
  }
  if (basePilotSnapshot && baseAdminSnapshot) {
    useGameStore.setState({
      pilot: basePilotSnapshot,
      adminConfig: baseAdminSnapshot,
      language: 'vi',
    });
  }
});

describe('AUTO-BUILD-1e', () => {
  it('(a) top box shows govReport numbers, remaining aid budget, and aid-ask line with no return-to-auto button', () => {
    const { pilot, admin, b1, b2 } = setupAlliedPilot();
    pilot.worldClock = {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 60,
      paused: false,
    };
    pilot.nationFund = 1_400_000;
    pilot.govReport = [
      {
        month: 1,
        builds: 4,
        spentCr: 120_000,
        aids: 2,
        aidCr: 50_000,
        emergencies: 0,
        reliefCr: 0,
        waiting: 1,
        bases: 2,
      },
    ];
    pilot.govAidState = {
      allied: {
        month: 1,
        fundSnapshot: 1_400_000,
        normalSpent: 30_000,
        emergencySpent: 20_000,
        buildingGrants: [],
        reliefBases: [],
      },
    };
    pilot.baseStates![b1.id].life!.gov = {
      monthKey: 1,
      monthSpentCr: 80_000,
      monthAidCr: 20_000,
      aidAskCr: 0,
      shortCr: 0,
      lastPolicy: 'phat_trien',
    };
    pilot.baseStates![b2.id].life!.gov = {
      monthKey: 1,
      monthSpentCr: 40_000,
      monthAidCr: 30_000,
      aidAskCr: 65_000,
      shortCr: 45_000,
      lastPolicy: 'quoc_phong',
    };

    // Clear nation peace bonus ambiguity if any: ensure normal 5% + emergency 5%
    const safeLifeCfg = sanitizeBaseLifeConfig(admin.baseLife);
    const safeAbCfg = sanitizeAutoBuildConfig(safeLifeCfg.autoBuild);
    const safeAidCfg = sanitizeAutoBuildAidConfig(safeAbCfg.aid);
    admin.baseLife = {
      ...safeLifeCfg,
      autoBuild: {
        ...safeAbCfg,
        aid: {
          ...safeAidCfg,
          budgetPctPerMonth: 5,
          emergencyBudgetPctPerMonth: 5,
          peacePolicyBonusPct: 0,
        },
      },
    };

    act(() => {
      useGameStore.setState({ pilot, adminConfig: admin, language: 'vi' });
      root!.render(createElement(CommandBasesTab));
    });

    const summary = container!.querySelector(
      '[data-testid="command-gov-summary"]'
    );
    expect(summary).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="command-gov-line1"]')?.textContent
    ).toBe('Tháng này: 4 công trình · 120.000 CR chi');
    // Normal cap = 70,000 - 30,000 = 40,000; Emergency cap = 70,000 - 20,000 = 50,000 => 90,000 left
    expect(
      container!.querySelector('[data-testid="command-gov-line2"]')?.textContent
    ).toBe('Viện trợ: 2 lần · 50.000 CR (còn 90.000 CR trong tháng)');
    expect(
      container!.querySelector('[data-testid="command-gov-line3"]')?.textContent
    ).toBe('Đang xin viện trợ: 1 căn cứ · 65.000 CR');
    expect(container!.textContent).not.toContain('Trả về tự động');
  });

  it('(b) [Chờ tiền] filter keeps only waiting bases and second tap clears it', () => {
    const { pilot, b1, b2 } = setupAlliedPilot();
    const allied = getMapNodes().filter(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
    );
    pilot.worldClock = {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 60,
      paused: false,
    };
    for (const n of allied) {
      const st = pilot.baseStates![n.id];
      st.life!.fund = 9_999_999;
      st.life!.gov = {
        monthKey: 1,
        monthSpentCr: 10_000,
        monthAidCr: 0,
        aidAskCr: 0,
        shortCr: 0,
        lastPolicy: 'phat_trien',
      };
    }
    pilot.baseStates![b2.id].life!.gov = {
      monthKey: 1,
      monthSpentCr: 0,
      monthAidCr: 0,
      aidAskCr: 55_000,
      shortCr: 30_000,
      lastPolicy: 'quoc_phong',
    };

    act(() => {
      useGameStore.setState({ pilot, language: 'vi' });
      root!.render(createElement(CommandBasesTab));
    });

    const waitBtn = container!.querySelector(
      '[data-testid="command-gov-filter-waiting"]'
    ) as HTMLButtonElement;
    expect(waitBtn.textContent).toContain('Chờ tiền: 1');
    expect(
      container!.querySelectorAll('[data-testid^="command-base-card-toggle-"]')
        .length
    ).toBe(allied.length);

    act(() => {
      waitBtn.click();
    });
    expect(waitBtn.getAttribute('aria-pressed')).toBe('true');
    expect(waitBtn.textContent).toContain('đang lọc');
    expect(
      container!.querySelector(`[data-testid="command-base-card-${b2.id}"]`)
    ).not.toBeNull();
    expect(
      container!.querySelector(`[data-testid="command-base-card-${b1.id}"]`)
    ).toBeNull();

    // Second tap clears filter
    act(() => {
      waitBtn.click();
    });
    expect(waitBtn.getAttribute('aria-pressed')).toBe('false');
    expect(
      container!.querySelectorAll('[data-testid^="command-base-card-toggle-"]')
        .length
    ).toBe(allied.length);
  });

  it('(c) compact row shows policy word + "Quỹ · Chi · Trợ" (or "Xin trợ · Thiếu"), chevron toggles detail, name tap opens base dialog', () => {
    const { pilot, b1, b2 } = setupAlliedPilot();
    pilot.worldClock = {
      worldDay: 10,
      lastTickAt: null,
      speedMode: 'normal',
      secondsPerDay: 60,
      paused: false,
    };
    pilot.baseStates![b1.id].life!.fund = 250_000;
    pilot.baseStates![b1.id].life!.gov = {
      monthKey: 1,
      monthSpentCr: 45_000,
      monthAidCr: 15_000,
      aidAskCr: 0,
      shortCr: 0,
      lastPolicy: 'phat_trien',
    };
    pilot.baseStates![b2.id].life!.fund = 12_000;
    pilot.baseStates![b2.id].life!.gov = {
      monthKey: 1,
      monthSpentCr: 0,
      monthAidCr: 0,
      aidAskCr: 80_000,
      shortCr: 68_000,
      lastPolicy: 'quoc_phong',
    };

    act(() => {
      useGameStore.setState({ pilot, language: 'vi' });
      root!.render(createElement(CommandBasesTab));
    });

    const card1 = container!.querySelector(
      `[data-testid="command-base-card-${b1.id}"]`
    );
    expect(card1?.textContent).toContain('Quốc phòng');
    expect(
      container!.querySelector(
        `[data-testid="command-base-card-line2-${b1.id}"]`
      )?.textContent
    ).toBe('Quỹ 250.000 · Chi 45.000 · Trợ 15.000');

    expect(
      container!.querySelector(
        `[data-testid="command-base-card-line2-${b2.id}"]`
      )?.textContent
    ).toBe('Quỹ 12.000 · Xin trợ 80.000 · Thiếu 68.000');

    // Details hidden until chevron tapped
    expect(
      container!.querySelector(
        `[data-testid="command-base-card-detail-${b1.id}"]`
      )
    ).toBeNull();
    const toggleBtn = container!.querySelector(
      `[data-testid="command-base-card-toggle-${b1.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      toggleBtn.click();
    });
    expect(
      container!.querySelector(
        `[data-testid="command-base-card-detail-${b1.id}"]`
      )
    ).not.toBeNull();

    // Tapping name/row button opens BaseInfoDialog
    const openBtn = container!.querySelector(
      `[data-testid="command-base-compact-open-${b1.id}"]`
    ) as HTMLButtonElement;
    act(() => {
      openBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="base-info-dialog"]')
    ).not.toBeNull();
  });

  it('(d) ITEM 0 counters reset on a new month and old saves without fields read as 0', () => {
    const { pilot, b1 } = setupAlliedPilot();
    const life = pilot.baseStates![b1.id].life!;

    // Old save: gov has no monthKey / counter fields
    delete life.gov;
    const oldLine = getBaseGovLine(pilot, b1.id, 10);
    expect(oldLine.spent).toBe(0);
    expect(oldLine.aid).toBe(0);
    expect(oldLine.aidAsk).toBe(0);
    expect(oldLine.short).toBe(0);

    // Month 1 populated counters
    life.gov = sanitizeBaseLifeGov({
      monthKey: 1,
      monthSpentCr: 90_000,
      monthAidCr: 25_000,
      aidAskCr: 40_000,
      shortCr: 15_000,
    });
    expect(life.gov?.monthSpentCr).toBe(90_000);
    const m1Line = getBaseGovLine(pilot, b1.id, 15);
    expect(m1Line.spent).toBe(90_000);
    expect(m1Line.aid).toBe(25_000);
    expect(m1Line.aidAsk).toBe(40_000);
    expect(m1Line.short).toBe(15_000);

    // New month (day 30 => month 2) reads as 0 before any tick runs
    const m2BeforeTick = getBaseGovLine(pilot, b1.id, 30);
    expect(m2BeforeTick.spent).toBe(0);
    expect(m2BeforeTick.aid).toBe(0);
    expect(m2BeforeTick.aidAsk).toBe(0);
    expect(m2BeforeTick.short).toBe(0);

    // Running runBaseGovernment on day 30 with cadence due (autoBuildOff so no new build/aid runs) resets counters cleanly
    pilot.baseStates![b1.id].life!.gov = {
      ...pilot.baseStates![b1.id].life!.gov,
      lastCheckDay: 20,
      manual: { autoBuildOff: true, untilDay: 40 },
    };
    const res = runBaseGovernment(
      pilot,
      30,
      useGameStore.getState().adminConfig.baseLife,
      useGameStore.getState().adminConfig.nationBuffs,
      {
        nationCfg: useGameStore.getState().adminConfig.nation,
        baseSiegeCfg: useGameStore.getState().adminConfig.baseSiege,
        baseTypesCfg: useGameStore.getState().adminConfig.baseTypes,
        worldTimeCfg: { ...useGameStore.getState().adminConfig.worldTime, daysPerMonth: 30 },
      }
    );
    const afterGov = res.pilot.baseStates![b1.id].life!.gov!;
    expect(afterGov.monthKey).toBe(2);
    expect(afterGov.monthSpentCr).toBe(0);
    expect(afterGov.monthAidCr).toBe(0);
    expect(afterGov.aidAskCr).toBe(0);
    expect(afterGov.shortCr).toBe(0);
  });
});
