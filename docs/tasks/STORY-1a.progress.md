# TASK STORY-1a Progress
- [x] STEP A — Save prompt verbatim and create progress checklist
- [x] STEP 0 — Read-only check: daily update `runLifeUpdate` -> `resolveClashesForDay`; `combatInit` `bandEnemyShipPct` + `effectiveLevelOffset`; `baseMissions` + BR-12 `autoMissions` present; `BattleUnitEventModifiers` has `damagePct/critRatePct/shieldPct/spRegenPct`; real posture IDs `tong_tien_cong`, `phong_thu_chieu_sau`, `canh_gioi_bien_phong`, `phat_trien_hoa_binh`
- [x] ITEM 1 — State + config (`adminConfig.storyteller`, `pilot.storyteller`, `OpRow`, `WorldOp`, sanitizer + migration v16)
- [x] ITEM 2 — Daily pacing (`deu_dan`, `don_dap`, `ngau_nhien`, fund factor, quiet days, `world_op` news)
- [x] ITEM 3 — Hostile ops (`tong_tan_cong` beyond raid cap + enemy ships +20%, `pha_hoai` 3 sub-kinds + `chong_pha_hoai` BR-12 auto-capable counter mission, visibility, end/capture cleanup)
- [x] ITEM 3b — VSS mirror ops (`council_op` inbox handler, clash x2 + our ships +20% + assault offer, `launchWorldOp` store action)
- [x] ITEM 4 — Battle wiring (`getWorldOpBattleMods`, `createInitialBattleState`, `BattleState.worldOps`, `baseEffects` `'world_op'` provider)
- [x] ITEM 5 — Admin (`NationAdminBlocks.tsx` AdminSection "Người kể chuyện & chiến dịch" in Quốc gia tab / group Phe địch + i18n vi/en)
- [x] TESTS & CHECKS — 5 tests in `src/engine/__tests__/story1a.test.ts`, related tests, `npx tsc --noEmit`, CODEMAP, report
