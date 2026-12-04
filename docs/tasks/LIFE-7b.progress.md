# LIFE-7b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Add optional `autoRefill?: boolean` to `BaseLifeState` + sanitize + `tryAutoRefillBaseGarrison` per-base override + `setBaseAutoRefill` store action + `BaseForcesTab.tsx` "Đồn trú" section (`ready`/`damagedUntil`/`Trống`, class icon & LIFE-4 level, recruit base/commander buttons + disabled reasons + "Tự bổ sung" switch)
- [x] ITEM 2 — `BaseForcesTab.tsx` "Lực lượng hỗ trợ" (gated on finished `doanh_trai >= 1`, hire base/commander buttons + disabled reasons) & "Tiếp tế" (bar + buy +10% base/commander buttons + disabled reasons)
- [x] ITEM 3 — One-line feedback message from `{ ok, reason }` under each action group (no popup), dynamic config prices, wire `BaseForcesTab` into `BASE_SCREEN_TABS` + bilingual `vi/en` strings
- [x] TESTS & REPORT — Create `src/components/__tests__/life7b.test.tsx` (3 tests), run targeted checks, update `docs/CODEMAP.md` & `docs/tasks/LIFE-7b.report.md`
