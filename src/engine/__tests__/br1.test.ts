// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { SYS_EVENT_ENEMY_REINFORCE_ID } from '../../data/events';
import { getMapNodes, getSectorById } from '../../data/maps';
import { getStatusEntry } from '../../data/statusEffects';
import { PrestageDialog } from '../../components/PrestageDialog';
import { translate } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { isSectorBossActive } from '../capitalGuardian';
import { createInitialBattleState } from '../combat';
import { getActiveEvents } from '../events';
import {
  CURRENT_SAVE_VERSION,
  createDefaultAdminConfig,
  createFreshCampaignState,
  DEFAULT_THREAT_CONFIG,
  migrateSaveData,
  sanitizeThreatConfig,
} from '../migration';
import { applyPrestageBuffs, countAppliedPrestageBuffs } from '../prestage';
import { applyStatusWithMeta } from '../statusEngine';
import type { ActiveStatusEffect, AdminConfig } from '../../types/game';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate('vi', key, params);

describe('TASK BR-1 — Global alert OFF, enemy reinforce OFF, no capital boss, strongest-wins buff & kept caster', () => {
  it('(a) getActiveEvents never returns a sys_threat_alert event even with an old config alert.enabled true and 15 captured bases', () => {
    const campaign = createFreshCampaignState('AlertOffTest', 'striker', () => 0.5);
    const baseStates = { ...campaign.pilot.baseStates };
    const hostileNodes = getMapNodes().filter((n) => n.initialFaction !== 'allied');
    for (const node of hostileNodes) {
      baseStates[node.id] = {
        ...(baseStates[node.id] ?? { faction: 'hostile' }),
        faction: 'allied',
      };
    }
    const sampleBase = Object.values(baseStates)[0];
    for (let i = hostileNodes.length; i < 15; i++) {
      baseStates[`extra_captured_${i}`] = {
        ...sampleBase,
        faction: 'allied',
      };
    }

    const oldThreatRaw = {
      ...DEFAULT_THREAT_CONFIG,
      enemyCountEnabled: true,
      enemyGearEnabled: true,
      alert: {
        ...DEFAULT_THREAT_CONFIG.alert,
        enabled: true,
        tiers: [{ minBases: 1, shipPct: 50, gearPlus: 4 }],
      },
    };
    expect(sanitizeThreatConfig(oldThreatRaw).alert.enabled).toBe(false);

    const active = getActiveEvents({
      pilot: { ...campaign.pilot, baseStates },
      adminConfig: {
        ...campaign.adminConfig,
        threat: oldThreatRaw,
      },
      battleKind: 'assault',
      nowMs: 1_700_000_000_000,
    });
    expect(active.some((ev) => ev.id.startsWith('sys_threat_alert'))).toBe(false);
  });

  it('(b) migration: old admin with sys_enemy_reinforce enabled -> disabled once, flag set; Admin enables it again -> next migration keeps it enabled', () => {
    const base = createFreshCampaignState('ReinforceMig', 'striker', () => 0.5);
    const oldSave = {
      ...base,
      adminConfig: {
        ...base.adminConfig,
        events: base.adminConfig.events!.map((ev) =>
          ev.id === SYS_EVENT_ENEMY_REINFORCE_ID ? { ...ev, enabled: true } : ev
        ),
        threat: {
          ...DEFAULT_THREAT_CONFIG,
          templateAdded: true,
        },
      },
    };

    const migratedOnce = migrateSaveData(oldSave, CURRENT_SAVE_VERSION, () => 0.5);
    const evAfterOnce = migratedOnce.adminConfig.events?.find(
      (ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
    );
    expect(evAfterOnce?.enabled).toBe(false);
    expect(migratedOnce.adminConfig.threat?.reinforceOffApplied).toBe(true);

    // Admin re-enables sys_enemy_reinforce manually -> survives subsequent migrations
    const adminTurnedOnSave = {
      ...migratedOnce,
      adminConfig: {
        ...migratedOnce.adminConfig,
        events: migratedOnce.adminConfig.events!.map((ev) =>
          ev.id === SYS_EVENT_ENEMY_REINFORCE_ID ? { ...ev, enabled: true } : ev
        ),
      },
    };
    const migratedTwice = migrateSaveData(
      adminTurnedOnSave,
      CURRENT_SAVE_VERSION,
      () => 0.5
    );
    const evAfterTwice = migratedTwice.adminConfig.events?.find(
      (ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
    );
    expect(evAfterTwice?.enabled).toBe(true);
    expect(migratedTwice.adminConfig.threat?.reinforceOffApplied).toBe(true);
  });

  it('(c) a battle at a capital has no boss unless forceBoss', () => {
    const campaign = createFreshCampaignState('CapitalTest', 'striker', () => 0.5);
    const capital = getSectorById('iron_citadel');
    expect(capital.hasBoss).toBe(true);
    expect(isSectorBossActive(capital, { forceBoss: false })).toBe(false);
    expect(isSectorBossActive(capital, { forceBoss: true })).toBe(true);

    const adminNoForce: AdminConfig = {
      ...createDefaultAdminConfig(),
      forceBoss: false,
    };
    const normalBattle = createInitialBattleState(
      campaign.pilot,
      capital.id,
      () => 0.5,
      undefined,
      adminNoForce
    );
    expect(
      normalBattle.units.some((u) => u.side === 'enemy' && u.isBoss)
    ).toBe(false);

    const adminForce: AdminConfig = {
      ...adminNoForce,
      forceBoss: true,
    };
    const forcedBattle = createInitialBattleState(
      campaign.pilot,
      capital.id,
      () => 0.5,
      undefined,
      adminForce
    );
    expect(
      forcedBattle.units.some((u) => u.side === 'enemy' && u.isBoss)
    ).toBe(true);
  });

  it('(d) team ATK +78% then +48% keeps 78; 48 then 78 ends at 78; equal keeps longer duration; PrestageDialog shows kept caster & count', () => {
    // Case 1: +78% from c1 then +48% from c2 -> keeps +78% from c1, applied=false on second
    let list1: ActiveStatusEffect[] = [];
    const r1 = applyStatusWithMeta(list1, {
      type: 'atk_up',
      turnsRemaining: 3,
      magnitude: 0.78,
      isDebuff: false,
      sourceId: 'c1',
      sourceSkillId: 'sup_war_hymn',
    });
    expect(r1.applied).toBe(true);
    list1 = r1.statuses;

    const r2 = applyStatusWithMeta(list1, {
      type: 'atk_up',
      turnsRemaining: 4,
      magnitude: 0.48,
      isDebuff: false,
      sourceId: 'c2',
      sourceSkillId: 'sup_war_hymn',
    });
    expect(r2.applied).toBe(false);
    expect(r2.statuses).toHaveLength(1);
    expect(r2.statuses[0].magnitude).toBe(0.78);
    expect(r2.statuses[0].sourceId).toBe('c1');
    expect(r2.statuses[0].turnsRemaining).toBe(3);

    // Case 2: +48% from c2 then +78% from c1 -> ends at +78% from c1
    let list2: ActiveStatusEffect[] = [];
    list2 = applyStatusWithMeta(list2, {
      type: 'atk_up',
      turnsRemaining: 3,
      magnitude: 0.48,
      isDebuff: false,
      sourceId: 'c2',
    }).statuses;
    const r3 = applyStatusWithMeta(list2, {
      type: 'atk_up',
      turnsRemaining: 2,
      magnitude: 0.78,
      isDebuff: false,
      sourceId: 'c1',
    });
    expect(r3.applied).toBe(true);
    expect(r3.statuses).toHaveLength(1);
    expect(r3.statuses[0].magnitude).toBe(0.78);
    expect(r3.statuses[0].sourceId).toBe('c1');

    // Case 3: Equal magnitude keeps existing caster and takes max turnsRemaining
    const rEq = applyStatusWithMeta(r3.statuses, {
      type: 'atk_up',
      turnsRemaining: 5,
      magnitude: 0.78,
      isDebuff: false,
      sourceId: 'c3',
    });
    expect(rEq.statuses[0].sourceId).toBe('c1');
    expect(rEq.statuses[0].turnsRemaining).toBe(5);

    // PrestageDialog kept caster & kept buff count check via applyPrestageBuffs
    const campaign = createFreshCampaignState('PrestageTester', 'support', () => 0.5);
    const battle = createInitialBattleState(
      campaign.pilot,
      'border_outpost',
      () => 0.5,
      undefined,
      { ...createDefaultAdminConfig(), prestage: { enabled: false, countdownSec: 3 } }
    );
    const allies = battle.units.filter((u) => u.side === 'ally');
    const cStrong = {
      ...allies[0],
      name: 'Vanguard-Prime',
      equippedSkillIds: ['sup_war_hymn'],
      skillLevels: { sup_war_hymn: 30 },
      statuses: [],
    };
    const cWeak = {
      ...allies[1],
      name: 'Scout-Junior',
      equippedSkillIds: ['sup_war_hymn'],
      skillLevels: { sup_war_hymn: 1 },
      statuses: [],
    };
    const enemy = { ...battle.units.find((u) => u.side === 'enemy')!, equippedSkillIds: [], statuses: [] };
    const prestageRes = applyPrestageBuffs([cStrong, cWeak, enemy], {
      ...createDefaultAdminConfig(),
      prestage: { enabled: true, countdownSec: 3 },
    });
    expect(prestageRes.appliedByUnit[cStrong.id]).toEqual(['sup_war_hymn']);
    expect(countAppliedPrestageBuffs(prestageRes.units, 'ally')).toBe(2);
    expect(prestageRes.units[0].statuses[0].sourceId).toBe(cStrong.id);

    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    const mockBattle = {
      ...battle,
      units: prestageRes.units,
      prestage: { active: true, appliedByUnit: prestageRes.appliedByUnit },
    };
    act(() => {
      root.render(
        createElement(PrestageDialog, {
          battle: mockBattle,
          supplyRows: [],
          adminConfig: createDefaultAdminConfig(),
          autoLoopActive: false,
          lang: 'vi',
          t,
          onConfirm: () => {},
        })
      );
    });
    expect(div.querySelector('[data-testid="prestage-buff-count"]')?.textContent).toBe(
      'Buff đầu trận đã áp dụng: 2'
    );
    expect(
      div.querySelector(`[data-testid="prestage-unit-buffs-${cStrong.id}"]`)?.textContent
    ).toContain('(từ Vanguard-Prime)');
    act(() => {
      root.unmount();
    });
    div.remove();
  });

  it('(e) an add stack buff still adds stacks up to maxStacks', () => {
    const bf01 = getStatusEntry('BF01')!;
    expect(bf01.stackRule).toBe('add');
    expect(bf01.maxStacks).toBe(3);

    let list: ActiveStatusEffect[] = [];
    list = applyStatusWithMeta(list, bf01, { sourceId: 'c1', value: 20, turns: 2 }).statuses;
    list = applyStatusWithMeta(list, bf01, { sourceId: 'c2', value: 20, turns: 2 }).statuses;
    list = applyStatusWithMeta(list, bf01, { sourceId: 'c3', value: 20, turns: 2 }).statuses;
    list = applyStatusWithMeta(list, bf01, { sourceId: 'c4', value: 20, turns: 2 }).statuses;

    expect(list).toHaveLength(1);
    expect(list[0].stacks).toBe(3);
  });
});
