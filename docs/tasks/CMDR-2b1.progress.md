# CMDR-2b1 Progress
- [x] STEP A: Save `CMDR-2b1.md` and `CMDR-2b1.progress.md`
- [x] STEP 0: Audit `cmdr_help` payload, inbox choice resolution, `cmdrPick` store plumbing, and prestage escort count
- [x] ITEM 1: Create `CmdrHelpInboxCard.tsx` and wire it in `CommandInboxTab.tsx` (normal & `payload.extra` modes)
- [x] ITEM 2: Base mission row (`cmdrPick`, position line, empty + `[Mở tab]`, lent GEAR per fleet + `[Gọi về]` calling `recallLoan`)
- [x] ITEM 3: `PrestageDialog.tsx` escort stepper (`Hộ vệ tham chiến: [−] N [+] / max [Mặc định]`, hidden without escort)
- [x] ITEM 4: `CommanderFleetsAdminBlock.tsx` missing `help*` and `openRoad*` fields w/ live examples
- [x] TESTS (`src/components/__tests__/cmdr2b1.test.tsx` <= 5 tests) + related tests + `npx tsc --noEmit` + CODEMAP + report
