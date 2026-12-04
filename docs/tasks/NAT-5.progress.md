# NAT-5 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Types (`PilotNationPoliciesState`, `CouncilPolicyPayload`, `PolicyActionResult`, `WorldNewsKind` `'policy'`) + `src/engine/nationPolicies.ts` state sanitizer + `registerBaseEffectProvider('policy', ...)` + `src/engine/migration.ts` preserve/sanitize (save v16 unchanged)
- [x] ITEM 2 — Auto policy pick by situation (`computeAutoPolicyPicks`) + council proposal with seeded manager votes (`runMonthlyPoliciesTick`) + `registerInboxKindHandler('council_policy', ...)` + month tick wiring in `src/engine/mapWorld.ts` + news formatting & i18n (`vi.ts` & `en.ts`)
- [x] ITEM 3 — Store actions `setPolicySlot(slot, id | null)` and `setPolicySlotAuto(slot)` with `refreshBaseEffects` and news emission
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat5.test.ts` (5 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-5.report.md`
