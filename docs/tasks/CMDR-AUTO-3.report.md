# CMDR-AUTO-3 Report
Items done: STEP A, STEP 0, ITEM 0 (diagnosed), ITEM 1 (dispatch missions, optional base/route multi-select, quick days 30/90/180/unlimited), ITEM 2 (help inbox auto team card, [Sửa], [Gọi về], no-free-fleet notice), ITEM 3 (fleet detail task force section + smart self-fight default), TESTS & CHECKS.
Files changed: src/store/useGameStore.ts, src/components/command/CommandCmdrDispatch.tsx, src/components/command/CmdrHelpInboxCard.tsx, src/components/command/CommandCmdrFleetDetail.tsx, src/components/command/CommandCmdrTab.tsx, src/i18n/vi.ts, src/i18n/en.ts, src/components/__tests__/cmdrAuto3.test.tsx, docs/CODEMAP.md.
ITEM 0 finding (real engine bug, NOT changed): src/engine/autoMissions.ts (P2-5 ITEM 0, lines 1080-1132) calls reserveCommanderPickForAutoMission() instead of getCommanderLendable() when !hasExplicitCmdrPick, bypassing pilot.cmdrLoans and pulling unapproved commander GEAR (a: 11 vs cap 8; b: 9 after expiry with 0 loan; c: 7 vs 6).
Missing: None in UI (engine untouched per hard limits; save version remains 16).
Tests: cmdrAuto3 (5/5), cmdrSelf2, cmdr2b1 -> 3/3 passed (18/18 tests); cmdr1d2 -> 3 failed / 2 passed (P2-5 bug above); npx tsc --noEmit -> 0 errors.
NOT checked in a real browser
