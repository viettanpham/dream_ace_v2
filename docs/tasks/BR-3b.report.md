# TASK BR-3b Report
- Done: STEP 0, ITEM 0, ITEM 1, ITEM 2, ITEM 3, ITEM 4, TESTS & DOCS (save version 16 unchanged; Firebase untouched).
- Files changed: src/types/game.ts, src/engine/{baseSiege,mapWorld,baseClashes,baseModifiers,baseEffects,combatInit,combat}.ts, src/store/useGameStore.ts, src/components/{MapView,BattleScreen,admin/BaseSiegeAdminBlock}.tsx, src/utils/combatLogFormat.ts, src/i18n/{index,vi,en}.ts, src/engine/__tests__/{baseSiegeA,baseSiegeBr3b}.test.ts, docs/CODEMAP.md.
- Checks: vitest (baseSiegeBr3b, baseSiegeA, npcSiegeToggle) 3 files / 15 passed; npx tsc --noEmit 0 errors.
- Siege formula & spill: src/engine/baseSiege.ts -> computeSiegeDamage(), estimateGearMaxHp(), applySiegeDamage(), sanitizeBaseSiegeConfig().
- Callers (assault / raid / skirmish): src/store/useGameStore.ts -> summarizeAssaultForceFromUnits(); src/engine/mapWorld.ts -> applyBattleBaseConsequences(), advanceCampaignMonth(); src/engine/baseClashes.ts -> resolveDailyClashes() / buildAutoClashSiegeInput().
- Estimates & Admin UI: src/engine/baseSiege.ts -> computeWinsToCapture(), computeWinsRemaining(); src/components/{MapView,BattleScreen}.tsx; src/components/admin/BaseSiegeAdminBlock.tsx (7 formula fields + live examples + legacy label).
- Base defence bonuses in commander battles: src/engine/combatInit.ts -> getBattleBaseDefenseBonus(), createInitialBattleState(); src/engine/baseModifiers.ts -> getBaseModifiers() (shieldPctBoth); src/engine/baseEffects.ts -> EFFECT_KEYS; src/i18n/index.ts + src/utils/combatLogFormat.ts -> log.baseDefenseBonus.
NOT checked in a real browser
