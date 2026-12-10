TASK STUN-1 — DONE (Save version stays 16; battleVfx untouched)
Items done: STEP A, STEP 0, ITEM 1 (CC02 stun skip), ITEM 2 (player auto-advance + disabled bar label), ITEM 3 (Boss "Kháng tê liệt" stacks/CD + sanitizer), ITEM 4 (IMM01 slashed icon, chips, popups), ITEM 5 (int_ion_net -> CC02, SkillEditor, AdminSection "Tê liệt (CC02)", vi/en i18n), TESTS & DOCS.
Files changed: src/engine/{stunConfig.ts(new),combat.ts,statusEngine.ts,skillSpecs.ts,combatStats.ts,migration.ts}, src/store/useGameStore.ts, src/types/game.ts, src/data/{iconCatalog.json,iconCatalog.ts,statusEffects.ts,statusIconMap.ts,skills.json}, src/components/{BattleScreen.tsx,CatalogIcon.tsx,StatusChip.tsx,AdminPanel.tsx}, src/components/admin/{StunAdminBlock.tsx(new),SkillEditorAdminBlock.tsx,adminSectionMeta.ts}, src/utils/{cardPopupQueue.ts,combatLogFormat.ts}, src/i18n/{index.ts,vi.ts,en.ts}, src/engine/__tests__/{stun1.test.ts(new),skillPackS1c3.test.ts}, docs/CODEMAP.md.
Updated old assertions: src/engine/__tests__/skillPackS1c3.test.ts:235-266 (int_ion_net: silence -> CC02 stun + log.stunnedSkip).
Checks: stun1.test.ts 5/5 PASS; skillPackS1c3.test.ts 5/5 PASS; statusRegistryS1a.test.ts 4/5 PASS (test 5 pre-existing fail: reinforcements default-on changed border_outpost 4v4->4v5, appliedByUnit 3 vs 5); npx tsc --noEmit 0 errors.
Rule locations:
- Stun turn skip + boss CD restore: src/engine/combat.ts (`resolveUnitActionCore`, `stunnedAtTurnStart`)
- Boss resist stacks + IMM_CONTROL priority + immunityTurnsAfter: src/engine/statusEngine.ts (`applyStatusWithMeta`, `tickStatusDurations`) & src/engine/stunConfig.ts (`sanitizeStunConfig`, `createInitialBossStunStatuses`)
- Player stunned auto-advance (AUTO off): src/store/useGameStore.ts (`performAiTurn`, `playerIsStunned`) & src/components/BattleScreen.tsx (`isPlayerStunned`)
- Icon/chips/popups/Admin: src/data/iconCatalog.json (`IMM01`), src/components/CatalogIcon.tsx (`slashOverlay`), src/data/statusIconMap.ts (`formatRegistryEffectShortValue`), src/utils/cardPopupQueue.ts (`NAMED_POPUP_TABLE`), src/components/admin/StunAdminBlock.tsx (`StunAdminBlock`).
NOT checked in a real browser
