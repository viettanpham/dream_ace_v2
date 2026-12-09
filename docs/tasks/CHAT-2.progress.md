# TASK CHAT-2 Progress

- [x] STEP A — Save CHAT-2.md and create checklist
- [x] STEP 0 — Read-only trace of emitVoice, wingmanChat, radar bubbles, caps, and Admin voice config
- [x] ITEM 1 — Update `src/data/voiceLines.json` with exact player/ally & enemy lines and `{enemyNation}`
- [x] ITEM 2 — Replace `{enemyNation}` placeholder in `src/engine/voice.ts` (fallback `"địch"`) for both log & bubble
- [x] ITEM 3 — Raise/remove hiding limits (`maxPerRound` 50, `actionCooldown` 0, 100% triggers, both-sides `startTaunt`, one-time migration upgrade, Admin clamp 0..50)
- [x] ITEM 4 — Dual radar bubble slots (ally/player + enemy) + per-slot queue (`BattleRadarView.tsx` / `BattleScreen.tsx`)
- [x] TESTS — 5 tests + run `voiceChat1a`, `voiceAdminChat1b`, `suppliesBattleCs2` + new test + `npx tsc --noEmit`, update `CODEMAP.md`, write & print `CHAT-2.report.md`
