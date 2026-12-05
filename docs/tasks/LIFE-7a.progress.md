# LIFE-7a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Create `BaseScreen.tsx` full-screen overlay (allied + `sector.life` guard, Esc & `"← Bản đồ"`, PC 1-line / phone 2-line header w/ stars + tier + baseType + trait chips tooltip + security chip, extensible tabs array, `registerBaseScreen(true)`) + mount inside `App.tsx` ErrorBoundary
- [x] ITEM 2 — Create `BaseOverviewTab.tsx` (Khiên/HP/An ninh/Tiếp tế bars, `Dân x / cap (+y%/ngày)`, `Quỹ căn cứ X CR` + `+monthly/tháng · chia A/B/C`, last 5 `worldNews` for base, 1-col page scroll on phone) + shared news text formatter
- [x] ITEM 3 — Auto-close when leaving map or when base stops being allied + bilingual `vi/en` strings
- [x] TESTS & REPORT — Create `src/components/__tests__/life7a.test.tsx` (3 tests), run targeted checks, update `docs/CODEMAP.md` & `docs/tasks/LIFE-7a.report.md`
