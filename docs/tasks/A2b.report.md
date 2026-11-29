TASK A2b — DONE (Skill Editor in Admin CP Skills tab)
- ITEM 1 (List + form): src/components/admin/SkillEditorAdminBlock.tsx (read-only system skills + Clone mod_<slug>; mod edit/toggle/learned-guarded delete; 4 classes, active spec 1-3 rows w/ polarity-filtered apply_status & passive_stat 1-2 rows, catalog icon picker, live examples, validateSkillSpec + sanitizeSkillMods clamps, store adminUpdateConfig save).
- ITEM 2 (Preview + share): SkillView-style live preview at Lv1/Lv5/admin max level (formatSkillRealSummary), Xuất/Nhập JSON w/ row validation ("Thêm N · Bỏ qua M (lỗi)") + overwrite confirm, 360px/phone BottomSheet, collapsed AdminSection id="skill-editor" in AdminPanel.tsx, vi/en keys.
- Files: src/components/admin/SkillEditorAdminBlock.tsx, src/components/AdminPanel.tsx, src/i18n/{vi,en}.ts, src/components/__tests__/skillEditorA2b.test.tsx, docs/CODEMAP.md, docs/tasks/A2b.{md,progress.md,report.md}.
- AdminPanel.tsx lines: 4601 -> 4611 (+10 lines; 1 import + 9 mount lines, other tabs untouched, CURRENT_SAVE_VERSION=15).
- Tests: vitest --reporter=dot (skillEditorA2b, admUi2, skillSpecsS1c2, passiveStatsS1c1) 4 files / 20 passed; tsc --noEmit + lint_applet PASS.
- Known old asserts (not fixed): saveV10Migration 68/236, engine.test 1070/1600/1802, battleFxFix prestage 226/319, shieldRegen.test:482, iconCatalog.test:170, skillModsA2a:177, statusRegistryS1a:403, statusChipsG4a1 #3-#5.
NOT checked in a real browser (form on phone, icon picker)
