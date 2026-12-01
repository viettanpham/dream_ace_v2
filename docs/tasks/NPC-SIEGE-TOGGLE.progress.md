# TASK NPC-SIEGE-TOGGLE Progress

- [x] STEP A: Save prompt verbatim & create checklist
- [ ] ITEM 1: Config (`BaseSiegeRaidConfig.enabled?: boolean`, default `true`, sanitizer `!== false`)
- [ ] ITEM 2: Engine (`advanceCampaignMonth` skip new raids & calm pending raids when `raid.enabled === false`; inspect `useGameStore.ts ~6781`)
- [ ] ITEM 3: Admin (`BaseSiegeAdminBlock` raid switch + live example + disabled damage fields + `vi.ts`/`en.ts`)
- [ ] TESTS: Write up to 4 tests covering config/sanitizer, raid enabled, raid disabled, and Admin switch UI
- [ ] CHECKS & REPORT: Run related vitest files (`--reporter=dot`) + `npx tsc --noEmit`, write & print `docs/tasks/NPC-SIEGE-TOGGLE.report.md`
