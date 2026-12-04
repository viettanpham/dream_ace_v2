# CMD-3 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — `CommandPolicyTab.tsx` active policies block (`"Chính sách đang áp dụng (N/M)"`, `"Chính sách áp dụng 1/2"`, `formatEffectRow`, `isEffectActive`, `"Tự động"`/`"Anh chọn"`, `[Trả về tự động]`, `"Trống"`) + `'policy'` tab in `CommandView.tsx`
- [x] ITEM 2 — Policy catalog block (`"Chọn chính sách"`, `"Đang áp dụng"` / `[Áp dụng]`, first empty slot vs `"Thay chính sách nào?"` replace dialog, confirmation note & reason line)
- [x] ITEM 3 — Council block (`"Hội đồng (N trưởng căn cứ đang nhiệm)"`, open `'council_policy'` proposal card with votes & voters via `getRosterById`, expiry note, `[Phủ quyết]`/`[Ủng hộ]`, next proposal month) + i18n (`vi.ts` & `en.ts`)
- [x] TESTS & REPORT — Write `src/components/__tests__/cmd3.test.tsx` (3 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/CMD-3.report.md`
