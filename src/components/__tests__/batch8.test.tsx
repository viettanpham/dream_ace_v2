// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { DEFAULT_BASE_LIFE_CONFIG } from '../../engine/baseLifeConfig';
import { createFreshCampaignState } from '../../engine/migration';
import { appendNationLedger } from '../../engine/nationInbox';
import { EN_TRANSLATIONS, type TranslationKey } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { WorldNewsEntry, WorldNewsKind } from '../../types/game';
import { NEWS_KIND_STYLES } from '../../utils/newsKindStyle';
import { formatClockDateTime, getWorldClockView } from '../../utils/worldClockView';
import {
  formatWorldDateFull,
  formatWorldTermRange,
  worldDayToDate,
} from '../../utils/worldDateFormat';
import { NewsLineContent } from '../NewsLineContent';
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

function makeTranslate(lang: 'vi' | 'en') {
  const dict = lang === 'en' ? EN_TRANSLATIONS : VI_TRANSLATIONS;
  return (key: TranslationKey, params?: Record<string, string | number>) => {
    let str = String(dict[key] ?? VI_TRANSLATIONS[key] ?? key);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return str;
  };
}

describe('TASK BATCH-8 — DATE-FMT-1 & NEWS-ICON-1', () => {
  it('1) worldDayToDate / formatWorldDateFull match formatClockDateTime date (vi + en) and formatWorldTermRange(47, 59) formats 11/2153 – 11/2154', () => {
    const worldTimeCfg = { startYear: 2150, daysPerMonth: 30 };
    const day = 42;
    const campaignMonth = Math.floor(day / worldTimeCfg.daysPerMonth) + 1;
    const clockView = getWorldClockView(
      {
        campaignMonth,
        worldClock: {
          worldDay: day,
          lastTickAt: null,
          secondsPerDay: 20,
          paused: true,
          speedMode: 'normal',
        },
      },
      worldTimeCfg,
      0,
      'vi'
    );

    const parsed = worldDayToDate(day, worldTimeCfg);
    expect(parsed).toEqual({
      dayOfMonth: clockView.dayOfMonth,
      monthOfYear: clockView.monthOfYear,
      year: clockView.year,
      weekdayIndex: clockView.weekdayIndex,
    });

    const viDate = formatWorldDateFull(day, worldTimeCfg, 'vi');
    const enDate = formatWorldDateFull(day, worldTimeCfg, 'en');
    const viClockText = formatClockDateTime(clockView, 'vi');
    const enClockText = formatClockDateTime(clockView, 'en');

    expect(viClockText).toContain(viDate);
    expect(enDate).toMatch(/^[A-Z][a-z]{2} \d{2}\/\d{2}\/\d{4}$/);
    expect(enClockText).toContain(enDate.slice(4));
    expect(formatWorldTermRange(47, 59, worldTimeCfg, 'vi')).toBe(
      '11/2153 \u2013 11/2154'
    );
  });

  it('2) pop_milestone falling renders arrow_downward + red tone, rising renders arrow_upward + green tone', () => {
    const sectorId = getMapNodes()[0].id;
    const fallingEntry: WorldNewsEntry = {
      day: 10,
      kind: 'pop_milestone',
      sectorId,
      params: { direction: 'down', fromPct: 40, toPct: 25, pop: 5000 },
    };
    const risingEntry: WorldNewsEntry = {
      day: 11,
      kind: 'pop_milestone',
      sectorId,
      params: { direction: 'up', fromPct: 25, toPct: 50, pop: 12000 },
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(
        createElement(
          'div',
          null,
          createElement(NewsLineContent, {
            entry: fallingEntry,
            bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
            lang: 'vi',
            t: makeTranslate('vi'),
          }),
          createElement(NewsLineContent, {
            entry: risingEntry,
            bands: DEFAULT_BASE_LIFE_CONFIG.security.bands,
            lang: 'vi',
            t: makeTranslate('vi'),
          })
        )
      );
    });

    const rows = container.querySelectorAll('[data-testid="news-line-root"]');
    expect(rows).toHaveLength(2);

    const fallArrow = rows[0].querySelector('[data-testid="news-line-trend-arrow"]');
    const fallIcon = rows[0].querySelector('[data-testid="news-line-kind-icon"]');
    expect(fallArrow?.textContent).toBe('arrow_downward');
    expect(fallArrow?.className).toContain('text-rose-400');
    expect(fallIcon?.className).toContain('text-rose-400');

    const riseArrow = rows[1].querySelector('[data-testid="news-line-trend-arrow"]');
    const riseIcon = rows[1].querySelector('[data-testid="news-line-kind-icon"]');
    expect(riseArrow?.textContent).toBe('arrow_upward');
    expect(riseArrow?.className).toContain('text-emerald-400');
    expect(riseIcon?.className).toContain('text-emerald-400');
  });

  it('3) Sổ cái salary expense row renders arrow_downward + red tone and income row renders arrow_upward + green tone', () => {
    const fresh = createFreshCampaignState();
    const sector = getMapNodes()[0];
    let pilot = fresh.pilot;
    let nationLedger = appendNationLedger(pilot.nationLedger, {
      day: 3,
      kind: 'income',
      amount: 1200,
      sectorId: sector.id,
    });
    nationLedger = appendNationLedger(nationLedger, {
      day: 4,
      kind: 'salary',
      amount: -5000,
      count: 2,
      monthIndex: 1,
    });
    pilot = { ...pilot, nationLedger };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      useGameStore.setState({ pilot, language: 'vi' });
      root!.render(createElement(CommandFundTab));
    });

    // Newest first: row 0 = salary (-5000), row 1 = income (+1200)
    const salaryRow = container.querySelector(
      '[data-testid="command-fund-ledger-row-0"]'
    );
    const incomeRow = container.querySelector(
      '[data-testid="command-fund-ledger-row-1"]'
    );

    const salaryArrow = salaryRow?.querySelector(
      '[data-testid="ledger-row-trend-arrow"]'
    );
    expect(salaryArrow?.textContent).toBe('arrow_downward');
    expect(salaryArrow?.className).toContain('text-rose-400');

    const incomeArrow = incomeRow?.querySelector(
      '[data-testid="ledger-row-trend-arrow"]'
    );
    expect(incomeArrow?.textContent).toBe('arrow_upward');
    expect(incomeArrow?.className).toContain('text-emerald-400');
  });

  it('4) every WorldNewsKind has an entry in NEWS_KIND_STYLES', () => {
    const allKinds: WorldNewsKind[] = [
      'security_band',
      'pop_milestone',
      'supply_low',
      'skirmish',
      'raid',
      'garrison',
      'building',
      'economy',
      'mission',
      'managers',
      'policy',
      'enemy_leader',
      'intel',
    ];

    for (const kind of allKinds) {
      const style = NEWS_KIND_STYLES[kind];
      expect(style).toBeDefined();
      expect(typeof style.icon).toBe('string');
      expect(style.icon.length).toBeGreaterThan(0);
      expect(['info', 'good', 'bad', 'warn', 'politics']).toContain(style.tone);
    }
    expect(Object.keys(NEWS_KIND_STYLES).sort()).toEqual([...allKinds].sort());
  });
});
