# TASK CHAT-2 Report
- STEP A & STEP 0: Saved prompt, audited voice->log->wingmanChat->radar flow, caps, and Admin config.
- ITEM 1: Expanded `src/data/voiceLines.json` to >=5 enemy/player/ally lines per trigger; replaced `"Void"` with `{enemyNation}`.
- ITEM 2: Added `BattleVoiceState.enemyNation` + `formatVoiceLine()` (`"địch"` fallback) in `voice.ts` and `combatInit.ts`.
- ITEM 3: Set `actionCooldown: 0`, `maxPerRound: 50` (clamp `0..50`), 100% triggers, both-sides `startTaunt`, and one-time `applyVoiceV2Migration()`.
- ITEM 4: Added dual `'ally'`/`'enemy'` radar bubble slots + per-slot queue (`1500ms` each, drops `>3s` stale at speed >= 5) in `BattleRadarView.tsx`.
- Files changed: `src/data/{voiceLines.json,balance.ts}`, `src/types/game.ts`, `src/engine/{voice,combatInit,migration}.ts`, `src/store/useGameStore.ts`, `src/components/admin/VoiceAdminBlock.tsx`, `src/utils/battleDisplay.ts`, `src/components/BattleRadarView.tsx`, `src/engine/__tests__/voiceChat1a.test.ts`, `src/components/__tests__/voiceChat2.test.tsx`, `docs/CODEMAP.md`.
- Tests: `npx tsc --noEmit` PASS; `voiceChat1a` + `voiceAdminChat1b` + `suppliesBattleCs2` + `voiceChat2` = 4 files, 18/18 passed (`battlePolishRound2` 9/9 passed prior).
NOT checked in a real browser
