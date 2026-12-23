# CMDR-2a2 Progress
- [x] STEP A: Save `CMDR-2a2.md` and `CMDR-2a2.progress.md`
- [x] STEP 0: Audit Admin fleet blocks/reroll, `CommandInboxTab` + `applyCouncilCmdrShareInboxHandler`, pre-battle `escortCount`, battle report & `mapForcesBadges.ts`
- [x] ITEM 1: New `CommanderFleetsAdminBlock.tsx` (`fleets.commander`, `fleets.support`, commander speedMult, live examples) + wire in Admin + World reroll panel fields
- [x] ITEM 2: Inbox card for `'council_cmdr_share'` in `CommandInboxTab.tsx`
- [x] ITEM 3: Pre-battle escort stepper row in map battle options (`MapView.tsx`)
- [x] ITEM 4: Battle report commander line (`BattleResultDialog.tsx`, estimated CR share from `lifeInfo.forceRows.ally`) + gold star medal using `isCommanderFleet` in `mapForcesBadges.ts`
- [x] TESTS (4 in `src/components/__tests__/cmdr2a2.test.tsx`) + `mapForces1.test.tsx` fixture sync + `vi.ts`/`en.ts` parity (79/79) + `npx tsc --noEmit` + CODEMAP + report
