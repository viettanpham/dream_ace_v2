// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getBaseBuffView } from '../../engine/baseBuffs';
import { buildHostileBaseIntelLines } from '../../engine/enemyBaseIntel';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, BaseBuffsMap, PilotAccount } from '../../types/game';
import { BaseBuffsAdminBlock } from '../admin/BaseBuffsAdminBlock';
import { BaseBuffList } from '../base/BaseBuffList';
import { CommandBasesTab } from '../command/CommandBasesTab';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

function makeSampleBuffs(): BaseBuffsMap {
  return {
    canh_giac: {
      rank: 3,
      idle: 0,
      decay: { from: 6, to: 3 },
      monthLog: [{ day: 5, source: 'player', outcome: 'lose', delta: 3 }],
    },
  };
}

function makeTestPilot(sectorId: string, faction: 'allied' | 'hostile'): PilotAccount {
  const { pilot } = createFreshCampaignState('BR6-Test', 'striker');
  const existing = pilot.baseStates[sectorId];
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...existing,
        faction,
        repairMonthsRemaining: 0,
        buffs: makeSampleBuffs(),
      },
    },
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  useGameStore.setState({
    language: 'vi',
    adminConfig: createDefaultAdminConfig(),
  });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

describe('BR-6 Base Buffs UI & Admin', () => {
  it('(a) BaseBuffList shows "[Cảnh giác R3] +15% HP, +15% khiên, +9% DEF" and reason line only when showReason', () => {
    const firstNode = getMapNodes()[0];
    const pilot = makeTestPilot(firstNode.id, 'allied');
    const rows = getBaseBuffView(pilot, firstNode.id, 'vi');

    act(() => {
      root.render(createElement(BaseBuffList, { rows, showReason: false }));
    });
    expect(container.textContent).toContain(
      '[Cảnh giác R3] +15% HP, +15% khiên, +9% DEF'
    );
    expect(container.textContent).not.toContain('↳ [R6->R3]');

    act(() => {
      root.render(createElement(BaseBuffList, { rows, showReason: true }));
    });
    expect(container.textContent).toContain(
      '[Cảnh giác R3] +15% HP, +15% khiên, +9% DEF'
    );
    expect(container.textContent).toContain('↳ [R6->R3]');
  });

  it('(b) hostile base intel gates base buffs by level (0 none, 1 titles, 2 reasons) and saved intelFeatures migrates once', () => {
    const node = getMapNodes().find((n) => n.initialFaction === 'hostile') ?? getMapNodes()[0];
    const pilot = makeTestPilot(node.id, 'hostile');
    const adminCfg = createDefaultAdminConfig();
    const baseState = pilot.baseStates[node.id];

    const lv0 = buildHostileBaseIntelLines(
      baseState,
      node.baseType,
      0,
      adminCfg,
      'vi',
      t
    );
    expect(lv0.baseBuffRows).toHaveLength(0);
    expect(lv0.baseBuffShowReason).toBe(false);

    const lv1 = buildHostileBaseIntelLines(
      baseState,
      node.baseType,
      1,
      adminCfg,
      'vi',
      t
    );
    expect(lv1.baseBuffRows).toHaveLength(1);
    expect(lv1.baseBuffRows[0].name).toBe('Cảnh giác');
    expect(lv1.baseBuffShowReason).toBe(false);

    const lv2 = buildHostileBaseIntelLines(
      baseState,
      node.baseType,
      2,
      adminCfg,
      'vi',
      t
    );
    expect(lv2.baseBuffRows).toHaveLength(1);
    expect(lv2.baseBuffShowReason).toBe(true);

    // Old saved intelFeatures missing the 2 new rows & flag
    const migratedOnce = sanitizeNationConfig({
      ...adminCfg.nation,
      intelBaseBuffRowsAdded: undefined,
      intelFeatures: [
        { key: 'mgrName', minLevel: 1, enabled: true },
        { key: 'baseSiege', minLevel: 1, enabled: true },
      ],
    });
    expect(migratedOnce.intelBaseBuffRowsAdded).toBe(true);
    expect(migratedOnce.intelFeatures?.map((r) => r.key)).toEqual([
      'mgrName',
      'baseSiege',
      'baseBuffRank',
      'baseBuffReason',
    ]);

    // Removing baseBuffRank after migration stays removed
    const afterAdminDelete = sanitizeNationConfig({
      ...migratedOnce,
      intelFeatures: migratedOnce.intelFeatures?.filter(
        (r) => r.key !== 'baseBuffRank'
      ),
    });
    expect(afterAdminDelete.intelFeatures?.some((r) => r.key === 'baseBuffRank')).toBe(
      false
    );
  });

  it('(c) CommandBasesTab chip click opens detail row with reason', () => {
    const alliedNode =
      getMapNodes().find((n) => n.initialFaction === 'allied') ?? getMapNodes()[0];
    const pilot = makeTestPilot(alliedNode.id, 'allied');
    useGameStore.setState({
      pilot,
      adminConfig: createDefaultAdminConfig(),
      language: 'vi',
    });

    act(() => {
      root.render(createElement(CommandBasesTab));
    });

    const chipBtn = container.querySelector(
      `[data-testid="command-base-buff-chip-${alliedNode.id}-canh_giac"]`
    ) as HTMLButtonElement | null;
    expect(chipBtn).not.toBeNull();
    expect(
      container.querySelector(
        `[data-testid="command-base-buff-detail-${alliedNode.id}"]`
      )
    ).toBeNull();

    act(() => {
      chipBtn!.click();
    });

    const detailRow = container.querySelector(
      `[data-testid="command-base-buff-detail-${alliedNode.id}"]`
    );
    expect(detailRow).not.toBeNull();
    expect(detailRow?.textContent).toContain('↳ [R6->R3]');
  });

  it('(d) Admin edit of Cảnh giác DEF per rank 3 -> 4 updates live example and getBaseBuffView effectText to "+12% DEF" at R3', () => {
    const firstNode = getMapNodes()[0];
    const pilot = makeTestPilot(firstNode.id, 'allied');
    let currentCfg: AdminConfig = createDefaultAdminConfig();

    const renderBlock = () => {
      root.render(
        createElement(BaseBuffsAdminBlock, {
          adminConfig: currentCfg,
          adminUpdateConfig: (patch) => {
            currentCfg = { ...currentCfg, ...patch };
            act(() => {
              renderBlock();
            });
          },
        })
      );
    };

    act(() => {
      renderBlock();
    });

    const row = container.querySelector(
      '[data-testid="admin-base-buff-row-canh_giac"]'
    ) as HTMLTableRowElement | null;
    expect(row).not.toBeNull();

    act(() => {
      row!.click();
    });

    const previewBefore = container.querySelector(
      '[data-testid="admin-base-buff-preview-canh_giac"]'
    );
    expect(previewBefore?.textContent).toContain(
      'R3: +15% HP tối đa, +15% khiên tối đa, +9% DEF'
    );

    const defInput = container.querySelector(
      '[data-testid="admin-base-buff-val-canh_giac-2"]'
    ) as HTMLInputElement | null;
    expect(defInput).not.toBeNull();

    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(defInput, '4');
      defInput!.dispatchEvent(new Event('input', { bubbles: true }));
      defInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const previewAfter = container.querySelector(
      '[data-testid="admin-base-buff-preview-canh_giac"]'
    );
    expect(previewAfter?.textContent).toContain('+12% DEF');

    const viewRows = getBaseBuffView(pilot, firstNode.id, 'vi', currentCfg.baseBuffs);
    expect(viewRows[0].effectText).toContain('+12% DEF');
  });
});
