# CMDR-2a1 Progress
- [x] STEP A: Save task docs (`CMDR-2a1.md`, `CMDR-2a1.progress.md`)
- [x] STEP 0: Audit commander views/actions, store setters (`cmdrNationSharePct`, `cmdrEscortShare`), `CommandFleetTab` commit & refusal pattern
- [x] ITEM 1: Header counts, GEAR pool, speed, `[Lập hạm đội]`, Funding box (nation share slider 10-90, `[100% quỹ chỉ huy]`, cap, status, debt `[Trả nợ]`, open proposal)
- [x] ITEM 2: Block "Đi cùng chỉ huy" (position header, stepper, numbered escort list with up/down/buy/leave, joining rows, "Chia quân với căn cứ" steppers)
- [x] ITEM 3: Block "Chờ ở thủ đô" (checkboxes, select all, per-row join/buy, sorted dispatch bar + live preview + dispatch N), blocks "Đang đi" & "Đóng ở căn cứ"
- [x] ITEM 4: Dialogs (create commander fleet, buy GEAR with fleet-first picker & WalletPayBox) + wire `cmdr` tab in `CommandView.tsx` + `vi.ts`/`en.ts`
- [x] TESTS (4 in `src/components/__tests__/cmdr2a1.test.tsx`) + `npx tsc --noEmit` + CODEMAP + report
