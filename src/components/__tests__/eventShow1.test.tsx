// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialBattleState } from '../../engine/combat';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { formatCombatLogMessage, translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, GameEvent } from '../../types/game';
import { getBattleRelevantEvents } from '../../utils/eventUi';
import { BattleEventStrip } from '../BattleEventStrip';
import { BattleScreen } from '../BattleScreen';
import { PrestageDialog } from '../PrestageDialog';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

function makeEvent(
  id: string,
  nameVi: string,
  nameEn: string,
  modifiers: GameEvent['modifiers'],
  overrides: Partial<GameEvent> = {}
): GameEvent {
  return {
    id,
    nameVi,
    nameEn,
    descriptionVi: `${nameVi} chi tiết`,
    descriptionEn: `${nameEn} details`,
    iconId: 'EV10',
    scope: 'global',
    duration: { kind: 'untilOff' },
    modifiers,
    enabled: true,
    createdBy: 'mods',
    priority: 0,
    ...overrides,
  };
}

let host: HTMLDivElement | null = null;
let root: Root | null = null;

function mount(element: React.ReactElement) {
  if (!host) {
    host = document.createElement('div');
    document.body.appendChild(host);
  }
  if (!root) {
    root = createRoot(host);
  }
  act(() => {
    root!.render(element);
  });
}

describe('EVENT-SHOW-1 battle event visibility', () => {
  beforeEach(() => {
    const fresh = createFreshCampaignState('Pilot', 'striker', () => 0.5);
    useGameStore.setState({
      language: 'vi',
      screen: 'BATTLE',
      autoBattleEnabled: false,
      adminConfig: createDefaultAdminConfig(),
      pilot: fresh.pilot,
      battle: null,
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (host && host.parentNode) {
      host.parentNode.removeChild(host);
      host = null;
    }
  });

  it('1) getBattleRelevantEvents filters non-battle events and preserves +300% tone & phrase', () => {
    const expOnly = makeEvent('ev_gold_hour', 'Giờ vàng', 'Golden Hour', [
      { target: 'exp', percent: 100, side: 'player' },
      { target: 'credits', percent: 50, side: 'player' },
    ]);
    const dmgAlly = makeEvent('ev_fury', 'Quá tải hỏa lực', 'Firepower Surge', [
      { target: 'damage', percent: 300, side: 'player' },
    ]);
    const enemyBuff = makeEvent('ev_alert', 'Địch báo động', 'Enemy Alert', [
      { target: 'damage', percent: 40, side: 'enemy' },
    ]);

    const rows = getBattleRelevantEvents(
      [expOnly, dmgAlly, enemyBuff],
      'player',
      { lang: 'vi', nowMs: 1_700_000_000_000 }
    );

    expect(rows.map((r) => r.id)).toEqual(['ev_fury', 'ev_alert']);
    expect(rows[0].tone).toBe('ally');
    expect(rows[0].phrase).toContain('+300%');
    expect(rows[1].tone).toBe('enemy');
  });

  it('2) BattleEventStrip renders chips, compact phone chip, popover close (Esc/outside), and hides when empty', () => {
    const dmgAlly = makeEvent('ev_fury', 'Quá tải hỏa lực', 'Firepower Surge', [
      { target: 'damage', percent: 300, side: 'player' },
    ]);
    const enemyBuff = makeEvent('ev_alert', 'Địch báo động', 'Enemy Alert', [
      { target: 'def', percent: 25, side: 'enemy' },
    ]);
    const rows = getBattleRelevantEvents([dmgAlly, enemyBuff], 'player', {
      lang: 'vi',
      nowMs: 1_700_000_000_000,
    });

    mount(createElement(BattleEventStrip, { rows: [], lang: 'vi' }));
    expect(host!.querySelector('[data-testid="battle-event-strip"]')).toBeNull();

    mount(createElement(BattleEventStrip, { rows, lang: 'vi' }));
    const allyChip = host!.querySelector(
      '[data-testid="battle-event-chip-ev_fury"]'
    ) as HTMLButtonElement | null;
    const enemyChip = host!.querySelector(
      '[data-testid="battle-event-chip-ev_alert"]'
    ) as HTMLButtonElement | null;
    expect(allyChip?.dataset.tone).toBe('ally');
    expect(allyChip?.textContent).toContain('+300%');
    expect(enemyChip?.dataset.tone).toBe('enemy');

    act(() => {
      allyChip!.click();
    });
    const popover = host!.querySelector('[data-testid="battle-event-popover"]');
    expect(popover?.textContent).toContain('Quá tải hỏa lực');
    expect(popover?.textContent).toContain('chi tiết');

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(host!.querySelector('[data-testid="battle-event-popover"]')).toBeNull();

    mount(createElement(BattleEventStrip, { rows, compact: true, lang: 'vi' }));
    const compactBtn = host!.querySelector(
      '[data-testid="battle-event-compact-chip"]'
    ) as HTMLButtonElement | null;
    expect(compactBtn?.textContent).toContain('2 sự kiện');
    act(() => {
      compactBtn!.click();
    });
    expect(host!.querySelector('[data-testid="battle-event-popover"]')).not.toBeNull();

    act(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(host!.querySelector('[data-testid="battle-event-popover"]')).toBeNull();
  });

  it('3) PrestageDialog, BattleScreen, and battle-start log show battle events only when relevant', () => {
    const nowMs = 1_700_000_000_000;
    const expOnly = makeEvent('ev_gold', 'Giờ vàng', 'Golden Hour', [
      { target: 'exp', percent: 100, side: 'player' },
    ]);
    const furyEvent = makeEvent('ev_fury', 'Quá tải hỏa lực', 'Firepower Surge', [
      { target: 'damage', percent: 300, side: 'player' },
    ]);

    const baseAdmin = createDefaultAdminConfig();
    const adminExpOnly: AdminConfig = {
      ...baseAdmin,
      threat: {
        ...baseAdmin.threat!,
        enemyCountEnabled: false,
        enemyGearEnabled: false,
        alert: { ...baseAdmin.threat!.alert, enabled: false },
      },
      events: [expOnly],
    };
    const pilot = createFreshCampaignState('Pilot', 'striker', () => 0.5).pilot;
    const rng = () => 0.5;
    const battleNoCombatEvent = createInitialBattleState(
      pilot,
      'border_outpost',
      rng,
      null,
      adminExpOnly,
      'assault',
      null,
      undefined,
      nowMs
    );
    expect(
      battleNoCombatEvent.log.filter((l) => l.templateKey === 'log.battleEventsApplied')
    ).toHaveLength(0);

    useGameStore.setState({ pilot, adminConfig: adminExpOnly });
    mount(
      createElement(PrestageDialog, {
        battle: battleNoCombatEvent,
        supplyRows: [],
        adminConfig: adminExpOnly,
        autoLoopActive: false,
        lang: 'vi',
        t,
        onConfirm: () => {},
      })
    );
    expect(host!.querySelector('[data-testid="prestage-events-block"]')).toBeNull();

    const adminWithBattleEvent: AdminConfig = {
      ...adminExpOnly,
      events: [expOnly, furyEvent],
    };
    const battleWithEvent = createInitialBattleState(
      pilot,
      'border_outpost',
      rng,
      null,
      adminWithBattleEvent,
      'assault',
      null,
      undefined,
      nowMs
    );

    const appliedLogs = battleWithEvent.log.filter(
      (l) => l.templateKey === 'log.battleEventsApplied'
    );
    expect(appliedLogs).toHaveLength(1);
    const viLine = formatCombatLogMessage('vi', appliedLogs[0]);
    const enLine = formatCombatLogMessage('en', appliedLogs[0]);
    expect(viLine).toContain('Sự kiện đang áp dụng: Quá tải hỏa lực');
    expect(viLine).toContain('+300%');
    expect(viLine).not.toContain('Giờ vàng');
    expect(enLine).toContain('Active battle events: Firepower Surge');

    mount(
      createElement(PrestageDialog, {
        battle: battleWithEvent,
        supplyRows: [],
        adminConfig: adminWithBattleEvent,
        autoLoopActive: false,
        lang: 'vi',
        t,
        onConfirm: () => {},
      })
    );
    const prestageBlock = host!.querySelector(
      '[data-testid="prestage-events-block"]'
    );
    expect(prestageBlock?.textContent).toContain('SỰ KIỆN ĐANG ÁP DỤNG');
    expect(prestageBlock?.textContent).toContain('Quá tải hỏa lực');
    expect(prestageBlock?.textContent).not.toContain('Giờ vàng');

    useGameStore.setState({
      pilot,
      adminConfig: adminWithBattleEvent,
      battle: {
        ...battleWithEvent,
        prestage: { active: false, appliedByUnit: {} },
      },
    });
    mount(createElement(BattleScreen));
    const forceBar = host!.querySelector(
      '[data-testid="battle-force-ratio-bar"]'
    );
    const strip = host!.querySelector('[data-testid="battle-event-strip"]');
    expect(forceBar).not.toBeNull();
    expect(strip?.textContent).toContain('Quá tải hỏa lực');
    expect(
      Boolean(
        forceBar &&
          strip &&
          forceBar.compareDocumentPosition(strip) &
            Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
  });
});
