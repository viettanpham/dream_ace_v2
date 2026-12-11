TASK BR-7 — Hoàn tất (STEP 0, ITEM 1–5, 5 tests).
Files mới: src/engine/baseCapture.ts, src/engine/__tests__/baseCaptureBr7.test.ts.
Files sửa: src/types/game.ts, src/engine/{migration,enemyFaction,nationInbox,mapWorld,baseClashes,baseLife,baseBuffs,combatInit}.ts, src/store/useGameStore.ts, src/utils/{newsKindStyle,worldNewsFormat}.ts, src/i18n/{vi,en}.ts, docs/CODEMAP.md.
Checks: vitest (baseCaptureBr7 + baseBuffsBr5 + baseSiegeBr3b) 15/15 PASS; npx tsc --noEmit PASS.
ITEM 1 (config/sanitizer): src/engine/baseCapture.ts (DEFAULT_BASE_CAPTURE_CONFIG, sanitizeBaseCaptureConfig, sanitizeBaseTakeoverState) + src/engine/migration.ts (createDefaultAdminConfig, migrateSaveData, save v16 giữ nguyên).
ITEM 2 (owner change + LOST + evacuation + capture news): src/engine/baseCapture.ts (applyBaseOwnerChange) gọi từ mapWorld.ts (applyBattleBaseConsequences, advanceCampaignMonth) & baseClashes.ts (resolveClashesForDay); running builds giữ nguyên hành vi cũ (giữ doneDay, level giảm theo buildingsPct); lưu ý test cũ baseSiegeA.test.ts:314-315 vẫn kỳ vọng full pool.
ITEM 3 (takeover tick + super-repair): src/engine/baseCapture.ts (getTakeoverStepOpenDay, getTakeoverStepPct, applyTakeoverRepairStep, tickTakeoversForDay) chạy đầu baseLife.ts (runLifeUpdate trước clashes) + store action useGameStore.ts (takeoverRepair).
ITEM 4 (fading DEF/EVA buff): src/engine/baseCapture.ts (getTakeoverBattleBonus, formatTakeoverEffectText) qua BR-5 holder-side baseBuffs.ts (getBaseBuffMods, formatBaseBuffBattleLogDetails, getBaseBuffView) & combatInit.ts.
ITEM 5 (logs + i18n + view): src/engine/baseCapture.ts (getTakeoverView), src/utils/worldNewsFormat.ts (formatWorldNewsParts: capture/takeover), src/utils/newsKindStyle.ts, src/i18n/{vi,en}.ts.
Lưu ý: Không thêm UI (BR-8); thủ đô phe ta không đổi phe; giao tranh NPC không chiếm căn cứ.
NOT checked in a real browser
