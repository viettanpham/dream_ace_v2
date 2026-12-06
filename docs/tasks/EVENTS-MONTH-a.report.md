EVENTS-MONTH-a Report
Items done: ITEM 1 (worldMonths cycle + getWorldMonthsPhase), ITEM 2 (winOnly + startedAtWorldDay), ITEM 3 (templates + caps -100/999999999 + eventsMonthV1), ITEM 4 (startAfterMonths + getEventStartGate).
Files changed: src/types/game.ts, src/data/events.ts, src/engine/events.ts, src/engine/combat.ts, src/engine/migration.ts, src/store/useGameStore.ts, src/engine/__tests__/eventsMonthA.test.ts, docs/CODEMAP.md.
Tests: vitest eventsMonthA.test.ts + eventNoCap1.test.ts passed (8/8) and npx tsc --noEmit passed.
Rule — worldMonths phase & eval: src/types/game.ts (EventDuration), src/engine/events.ts (getWorldMonthsPhase, EventEvalContext, isEventActive).
Rule — winOnly & worldDay battle snapshot: src/types/game.ts (GameEvent.winOnly, BattleState.startedAtWorldDay), src/engine/events.ts (applyEventModifiersToBattleRewards), src/engine/combat.ts (createInitialBattleState), src/store/useGameStore.ts (finalizeBattleOutcome).
Rule — templates & no-cap bounds: src/data/events.ts (SYS_EVENT_TEMPLATES, SYS_EVENT_NATIONAL_SUPPORT_ID, DEFAULT_EVENT_CAP_MAX_PCT/MIN_PCT, DEFAULT_EVENT_CAPS), src/engine/events.ts (sanitizeEventCaps).
Rule — one-time upgrade: src/types/game.ts (AdminConfig.eventsMonthV1), src/engine/migration.ts (SYS_EVENT_ID_SET, sanitizeEventsMonthV1, applyEventsMonthV1Migration), src/store/useGameStore.ts (onRehydrateStorage).
Rule — startAfterMonths gate: src/types/game.ts (GameEvent.startAfterMonths), src/engine/events.ts (getEventStartGate, isEventActive).
NOT checked in a real browser
