# EVENTS-INFO-1 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] A1 — Add `adminConfig.ui.showAdditionalInfo?: boolean` (missing = false) + Admin UI checkbox with hint & live example
- [x] A2 — Hide real-time hints, cycleLine, `(chia ...)`, `(chỉ để xem)`, salaryFormula & swept internal strings when flag is false
- [x] A3 — Create `src/utils/showAdditionalInfo.ts` (`useShowAdditionalInfo()` + non-hook helper) and route all call sites through it
- [x] TEST A — Render test verifying hidden strings are omitted when false and rendered when true
- [x] B1 — Default `SYS_EVENT_WP_WEEK_ID` to `worldMonths` (3 active / 9 cooldown / repeat) + `startAfterMonths: 3`
- [x] B2 — Add `wpWeekMonthsV1` one-time migration updating untouched `untilOff` Tuần WP only
- [x] TEST B — Verify new defaults & migration modifies untouched vs leaves edited Tuần WP untouched
- [x] C1 — Read pop bucket calculation, format `worldNews.pop_milestone` by direction (no `0%`, bucket 0 -> `dưới 10%`)
- [x] TEST C — Verify down into bucket 0 (`giảm xuống dưới 10%`) and up (`tăng lên trên`)
- [x] D1 — Add `"Dân số"` column + thin bar (`<10` red, `<30` amber, else green) after `"Cấp"` in `CommandBasesTab` & phone cards
- [x] D2 — Add `"Thu nhập/tháng"` (`+X CR · +Y WP`) column & phone card line in `CommandBasesTab`
- [x] TEST D — Render test with two bases checking both new columns and `<10%` red colour class
- [x] E — Read-only 360-day population diagnosis simulation for 3 allied base tiers (throwaway run, report findings)
- [x] FINAL — Related tests (`--reporter=dot`), `npx tsc --noEmit`, append `docs/CODEMAP.md`, write & print report
