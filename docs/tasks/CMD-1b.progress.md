# CMD-1b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 0 — Update `DEFAULT_NATION_CONFIG.managers.candidatesPerMonth` `3 -> 6` (and check/update any existing test asserting `3`)
- [x] ITEM 1 — Add `'staff'` ("Nhân sự") to `COMMAND_TABS` (`switches.managers` ON) + `CommandStaffTab` (auto-assign toggle, 3 groups with counts, sorted candidates + `"Xem thêm"`, manager card with portrait/fallback, domain chip, 5 full-name stat bars, effects with `"chờ PHẦN 2"`, salary, active/transfer status)
- [x] ITEM 2 — Staff actions UI: hire (payer choice nation/commander), assign/transfer modal/picker of allied bases sorted by fit (greyed locked bases + reason), recall, lock/unlock, dismiss, inline disabled/result reason display + i18n (`vi.ts`/`en.ts`)
- [x] ITEM 3 — `BaseOverviewTab`: one-line `"Trưởng căn cứ: ..."` / `"Phó quan (chưa có trưởng căn cứ)"` (gated by `switches.managers`)
- [x] TESTS & REPORT — Write `src/components/__tests__/cmd1b.test.tsx` (4 tests), run vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/CMD-1b.report.md`
