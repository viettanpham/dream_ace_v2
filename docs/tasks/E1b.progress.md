# TASK E1b Progress

- [x] STEP A: Save `docs/tasks/E1b.md` & `docs/tasks/E1b.progress.md`
- [x] Read `docs/CODEMAP.md` + grep & inspect `events.ts` (`engine` & `data`), `types/game.ts`, `StarterEventAdminBlock.tsx`, `AdminPanel.tsx`, `TopHud.tsx`
- [x] ITEM 1: `src/components/admin/EventsAdminBlock.tsx` + collapsed `AdminSection` `"Sự kiện"` in `AdminPanel.tsx` (list rows, status chips, on/off toggle, CRUD/duplicate/skip, full `GameEvent` form validated via `sanitizeGameEvent`, live examples on every number field, live preview line)
- [x] ITEM 2: `TopHud.tsx` active event chip (`icon + N sự kiện` desktop, icon + number phone; hidden when 0) + popover/`BottomSheet` with active events & upcoming scheduled countdown (`"Bắt đầu sau ..."`), 30s interval + battle-end refresh
- [x] ITEM 3: Event start/end toasts (`event-toast`, same visual style as `battleLaunchToast`), queued during running battle (max 3, oldest dropped), skip already-active events on initial app load
- [x] TESTS & CHECKS: Add at most 5 tests + `vi.ts`/`en.ts` strings + update `docs/CODEMAP.md` + run related vitest `--reporter=dot` + `tsc --noEmit`, tick items, write & print `docs/tasks/E1b.report.md`
