# TASK BR-4 Report
- Items done: STEP 0, ITEM 1 (16-type weights & templateFrom), ITEM 2 (gateCount/gateMaxPct & weighted world gen), ITEM 3 (BaseTypesAdminBlock & custom variants), ITEM 4 (MapView labels/shapes & vi/en), PART B (archived 13 older task IDs), TESTS (4).
- Files changed: src/types/game.ts, src/engine/{baseTypes,mapGenerator,baseSiege,baseModifiers,mapWorld,baseClashes,combatInit,migration}.ts, src/data/maps.ts, src/store/useGameStore.ts, src/components/admin/{BaseTypesAdminBlock,WorldGenAdminBlock,adminSectionMeta}.tsx, src/components/{AdminPanel,MapView}.tsx, src/i18n/{vi,en}.ts, src/engine/__tests__/baseTypesGenBr4.test.tsx, docs/CODEMAP.md.
- Checks: npx vitest run (8 related files, 33 tests) passed; npx tsc --noEmit passed (0 errors).
- Where rules live:
  1. Weights, templateFrom & custom variant lookup: src/engine/baseTypes.ts -> DEFAULT_BASE_TYPE_TABLE, sanitizeBaseTypesConfig, getCustomBaseTypeRow, getSectorBaseTypeRow, allocateCustomBaseTypeId
  2. Gate cap & 16-type world generation: src/engine/mapGenerator.ts -> computeEffectiveGateCount, pickWeightedTypeForZone, generateMapPack
  3. World Gen gate controls & examples: src/components/admin/WorldGenAdminBlock.tsx -> WorldGenAdminBlock
  4. Base Types Admin editor & custom variants: src/components/admin/BaseTypesAdminBlock.tsx -> BaseTypesAdminBlock; mounted in src/components/AdminPanel.tsx (#campaign-base-types)
  5. Variant HP/modifiers propagation: src/engine/baseSiege.ts -> getBaseSiegeMax, getBaseSiege, applyBaseRepair; src/engine/baseModifiers.ts -> getBaseModifiers
  6. Map briefing/list labels & token shapes: src/components/MapView.tsx -> getTypeDisplayLabel, getSectorTokenShape
  7. Archive kept IDs (7): BR-4, BR-3b, BR-3a, R6, STUN-1, FOE-3c, LEVEL-FLOOR-3b -> docs/_archive/tasks-archive-2026-12-11.zip
NOT checked in a real browser
