// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OLD_VOICE_DEFAULTS,
  VOICE_DEFAULTS,
  VOICE_MAX_PER_ROUND_CAP,
} from '../../data/balance';
import { EMPTY_STAT_BLOCK } from '../../data/classes';
import voiceLinesData from '../../data/voiceLines.json';
import { sortTurnOrder } from '../../engine/combat';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../../engine/migration';
import {
  createInitialBattleVoiceState,
  emitVoice,
  recordVoiceUnitAction,
  VOICE_TRIGGERS,
} from '../../engine/voice';
import { formatCombatLogMessage } from '../../i18n';
import type { BattleState, CombatRow, CombatUnit } from '../../types/game';
import { SPEECH_BUBBLE_DURATION_MS } from '../../utils/battleDisplay';
import { BattleRadarView } from '../BattleRadarView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function makeUnit(
  id: string,
  name: string,
  side: 'ally' | 'enemy',
  row: CombatRow,
  isPlayer = false
): CombatUnit {
  return {
    id,
    name,
    callsign: name,
    side,
    row,
    formationCol: 0,
    isPlayer,
    classId: 'striker',
    isBoss: false,
    level: 10,
    skillLevel: 1,
    skillLevels: {},
    equippedSkillIds: [],
    skillCooldowns: {},
    usedOnceSkills: [],
    stats: { ...EMPTY_STAT_BLOCK },
    derived: {
      maxHp: 500,
      maxShield: 100,
      maxSp: 60,
      speed: 60,
      attackPower: 40,
      defenseRating: 20,
      dodgeChance: 5,
      critChance: 10,
      skillPower: 25,
      armorPiercePct: 0,
      splashPct: 0,
      spRegenPerTurn: 0,
      passiveSkillDmgPct: 0,
    },
    hp: 500,
    shield: 100,
    sp: 40,
    isDefending: false,
    alive: true,
    statuses: [],
    animState: 'idle',
  };
}

function makeBattle(overrides?: Partial<BattleState>): BattleState {
  const units = overrides?.units ?? [
    makeUnit('ally_1', 'Commander Kael', 'ally', 'front', true),
    makeUnit('enemy_1', 'Raider Alpha', 'enemy', 'front', false),
  ];
  return {
    sectorId: 'border_outpost',
    kind: 'patrol',
    squadSize: 2,
    sourceId: null,
    deployedGearId: 'striker',
    round: 1,
    turnCounter: 0,
    turnOrder: sortTurnOrder(units),
    activeTurnIndex: 0,
    units,
    selectedTargetId: 'enemy_1',
    selectedAllyTargetId: 'ally_1',
    lastPlayerTargetId: null,
    autoStopNotice: null,
    log: [],
    events: [],
    roundSnapshots: [],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    wingmanChat: null,
    summary: null,
    isResolving: false,
    turnStep2Used: 0,
    turnLockedSkillIds: [],
    voice: createInitialBattleVoiceState(2026, true),
    ...overrides,
  };
}

describe('TASK CHAT-2 — Radar voice lines for both sides', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    vi.useRealTimers();
  });

  it('(a) every trigger has >= 5 enemy and >= 5 player lines and no enemy line contains "Void"', () => {
    const table = voiceLinesData as Record<
      string,
      Record<'ally' | 'player' | 'enemy', string[]>
    >;
    for (const trigger of VOICE_TRIGGERS) {
      const entry = table[trigger];
      expect(entry, `Missing trigger ${trigger}`).toBeDefined();
      expect(entry.enemy.length, `${trigger}.enemy count`).toBeGreaterThanOrEqual(5);
      expect(entry.player.length, `${trigger}.player count`).toBeGreaterThanOrEqual(5);
      for (const line of entry.enemy) {
        expect(line.toLowerCase()).not.toContain('void');
      }
    }
  });

  it('(b) {enemyNation} placeholder is replaced in voice log and falls back to "địch"', () => {
    const enemy = makeUnit('enemy_1', 'Raider Alpha', 'enemy', 'front', false);
    const ally = makeUnit('ally_1', 'Commander Kael', 'ally', 'front', true);
    const namedBattle = makeBattle({
      units: [ally, enemy],
      voice: createInitialBattleVoiceState(42, true, 'Đế Chế Sắt'),
    });
    const afterNamed = emitVoice(namedBattle, 'win', enemy);
    const namedEntry = afterNamed.log.find((e) => e.templateKey === 'log.voice');
    expect(namedEntry).toBeDefined();
    expect(String(namedEntry!.params.line)).not.toContain('{enemyNation}');
    expect(formatCombatLogMessage('vi', namedEntry!)).not.toContain('{enemyNation}');

    const fallbackBattle = makeBattle({
      units: [ally, enemy],
      voice: createInitialBattleVoiceState(42, true, ''),
    });
    const afterFallback = emitVoice(fallbackBattle, 'win', enemy);
    const fallbackEntry = afterFallback.log.find((e) => e.templateKey === 'log.voice');
    expect(fallbackEntry).toBeDefined();
    expect(String(fallbackEntry!.params.line)).not.toContain('{enemyNation}');
    expect(String(fallbackEntry!.params.line)).toContain('địch');
  });

  it('(c) with new defaults an enemy skillAttack always emits a voice entry across 10 actions', () => {
    expect(VOICE_DEFAULTS.actionCooldown).toBe(0);
    expect(VOICE_DEFAULTS.maxPerRound).toBe(VOICE_MAX_PER_ROUND_CAP);
    expect(VOICE_MAX_PER_ROUND_CAP).toBe(50);

    const ally = makeUnit('ally_1', 'Commander Kael', 'ally', 'front', true);
    const enemy = makeUnit('enemy_1', 'Raider Alpha', 'enemy', 'front', false);
    let battle = makeBattle({
      units: [ally, enemy],
      voice: createInitialBattleVoiceState(9001, VOICE_DEFAULTS),
    });

    for (let i = 0; i < 10; i++) {
      battle = recordVoiceUnitAction(battle, enemy.id);
      battle = emitVoice(battle, 'skillAttack', enemy);
    }

    const voiceEntries = battle.log.filter((e) => e.templateKey === 'log.voice');
    expect(voiceEntries).toHaveLength(10);
  });

  it('(d) saved config equal to old defaults upgrades once; hand-edited config stays untouched', () => {
    const base = createFreshCampaignState();
    const oldSave = {
      ...base,
      version: CURRENT_SAVE_VERSION,
      adminConfig: {
        ...base.adminConfig,
        voice: {
          ...OLD_VOICE_DEFAULTS,
          chances: { ...OLD_VOICE_DEFAULTS.chances },
        },
        voiceV2Applied: false,
      },
    };
    const migratedDefault = migrateSaveData(oldSave, CURRENT_SAVE_VERSION);
    expect(migratedDefault.adminConfig.voiceV2Applied).toBe(true);
    expect(migratedDefault.adminConfig.voice?.actionCooldown).toBe(0);
    expect(migratedDefault.adminConfig.voice?.maxPerRound).toBe(50);
    expect(migratedDefault.adminConfig.voice?.chances?.skillAttack).toBe(100);

    const handEditedSave = {
      ...base,
      version: CURRENT_SAVE_VERSION,
      adminConfig: {
        ...base.adminConfig,
        voice: {
          ...OLD_VOICE_DEFAULTS,
          actionCooldown: 2,
          maxPerRound: 4,
          chances: { ...OLD_VOICE_DEFAULTS.chances, skillAttack: 55 },
        },
        voiceV2Applied: false,
      },
    };
    const migratedCustom = migrateSaveData(handEditedSave, CURRENT_SAVE_VERSION);
    expect(migratedCustom.adminConfig.voiceV2Applied).toBe(true);
    expect(migratedCustom.adminConfig.voice?.actionCooldown).toBe(2);
    expect(migratedCustom.adminConfig.voice?.maxPerRound).toBe(4);
    expect(migratedCustom.adminConfig.voice?.chances?.skillAttack).toBe(55);
  });

  it('(e) enemy and player bubbles can both be visible simultaneously and queued lines advance', () => {
    const ally = makeUnit('ally_1', 'Kael', 'ally', 'front', true);
    const enemy = makeUnit('enemy_1', 'Raider', 'enemy', 'front', false);
    let battle = makeBattle({
      units: [ally, enemy],
      voice: createInitialBattleVoiceState(77, VOICE_DEFAULTS, 'Đế Chế Sắt'),
    });
    battle = emitVoice(battle, 'skillAttack', ally);
    battle = emitVoice(battle, 'skillAttack', enemy);

    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle,
          activeUnitId: 'ally_1',
          validBasicTargetIds: new Set(['enemy_1']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: false,
          speechBubblesEnabled: true,
          battleSpeed: 1,
          layoutMode: 'pc',
          onSelectEnemy: () => {},
          onSelectAlly: () => {},
          onInspectUnit: () => {},
        })
      );
    });

    const initialBubbles = Array.from(
      container!.querySelectorAll('[data-testid="radar-speech-bubble"]')
    );
    expect(initialBubbles).toHaveLength(2);
    expect(
      container!.querySelector('[data-testid="radar-speech-bubble"][data-side="ally"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="radar-speech-bubble"][data-side="enemy"]')
    ).not.toBeNull();

    // Queue a second player line while the first is still showing
    const battleWithQueued = emitVoice(battle, 'crit', ally);
    const queuedLine = String(
      battleWithQueued.log[battleWithQueued.log.length - 1].params.line
    );
    act(() => {
      root!.render(
        createElement(BattleRadarView, {
          battle: battleWithQueued,
          activeUnitId: 'ally_1',
          validBasicTargetIds: new Set(['enemy_1']),
          canPlayerManualAct: true,
          hasSingleAllySkill: false,
          autoBattleEnabled: false,
          skipAnimations: false,
          speechBubblesEnabled: true,
          battleSpeed: 1,
          layoutMode: 'pc',
          onSelectEnemy: () => {},
          onSelectAlly: () => {},
          onInspectUnit: () => {},
        })
      );
    });

    act(() => {
      vi.advanceTimersByTime(SPEECH_BUBBLE_DURATION_MS);
    });
    const allyBubbleAfterAdvance = container!.querySelector(
      '[data-testid="radar-speech-bubble"][data-side="ally"]'
    );
    expect(allyBubbleAfterAdvance).not.toBeNull();
    expect(allyBubbleAfterAdvance!.getAttribute('title')).toContain(queuedLine);
  });
});
