TASK ADM-UI2 — Admin CP: titled collapsible sections + collapse-all/expand-all on ALL remaining tabs. Model: Hydrogen. If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/ADM-UI2.md, checklist docs/tasks/ADM-UI2.progress.md, tick items, final report docs/tasks/ADM-UI2.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: read docs/CODEMAP.md first; grep by symbol. Open src/components/AdminPanel.tsx ONLY by line range, one tab at a time (tabs: pilot ~529, items ~834, starter ~1048, shop ~1347, skills ~1559, campaign ~3730, formation ~3883, system ~4058; battle tab is DONE, do not touch it). src/components/admin/AdminSection.tsx (already exists, read it fully, it is short). i18n keys via grep. Related tests only + tsc. Do not enable Firebase. CURRENT_SAVE_VERSION unchanged. New strings in vi.ts AND en.ts.

SCOPE: UI wrapping only. No setting renamed, moved to another tab, removed or changed in behavior; no store/engine change; no new limits on any field.

ITEM 1 — Provider + toolbar on every tab: in each of the tabs pilot, items, starter, shop, skills, campaign, formation, system wrap the tab content in <AdminSectionsProvider> and put <AdminSectionsToolbar collapseLabel={t('admin.collapseAll')} expandLabel={t('admin.expandAll')} /> at the top, exactly like the battle tab. Controls that choose WHAT you edit (the "Gear mục tiêu / targetGear" selector at the top of the pilot and skills tabs) stay OUTSIDE the sections, always visible, below the toolbar.

ITEM 2 — Wrap every top-level block in an AdminSection with a stable id (admin-<tab>-<name>), a clear Vietnamese title and a ONE-line plain-language description (what it controls and its effect), vi + en. Blocks already wrapped (starter-event, campaign map-pack / world-gen / base-siege etc., the section at ~1545) keep their ids and texts; only add the provider/toolbar around them and wrap what is still a bare card. Examples: items tab "Tạo vật phẩm thử" (generator) and "Xóa toàn bộ kho đồ" (delete all); shop tab = stock/refresh controls + each shop block; skills tab = the target-Gear block stays out, each skill editor block becomes a section; formation tab = "Sức chứa 3 hàng đội hình" (front/middle/back + max per side) and any other block there; system tab = "Gỡ lỗi i18n" (raw keys toggle) and every other block. If a tab has only ONE small block, still wrap it (consistency) but keep it open by default.

ITEM 3 — Defaults: the FIRST section of each tab is open by default, all others collapsed. Sections remember their open state in sessionStorage under admin.section.<id> (already implemented in AdminSection, do not duplicate). Inside a block with <= 8 fields add a one-line description (11px slate-400) under a field label ONLY where the label alone is unclear; do not edit bigger blocks, list them in the report with field counts.

HARD LIMITS: every existing field keeps its data-testid and behavior; no horizontal overflow at 360px; no nested scroll box; collapsed section = header height only; existing admin tests still pass (update only assertions that look for a block that is now collapsed: open it in the test first).

TESTS (max 3): each of the 8 tabs renders a toolbar and at least one section with a title; collapse-all then expand-all works on the formation tab and a known field still updates adminConfig; targetGear selector on the pilot tab stays visible when all sections are collapsed.

CHECKS: related admin test files with --reporter=dot + tsc --noEmit. NO full vitest, NO production build.

REPORT (<= 10 lines): per tab = number of sections + titles (short); blocks left for a later field-description pass (name + field count); tests; ends "NOT checked in a real browser".
