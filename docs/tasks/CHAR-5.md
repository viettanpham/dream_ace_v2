# TASK CHAR-5 — Library: phone layout (< 768px)

Model: Hydrogen.

STEP A (resume): save this prompt verbatim to `docs/tasks/CHAR-5.md`, checklist `docs/tasks/CHAR-5.progress.md`, tick items, final report `docs/tasks/CHAR-5.report.md` and print it. On retry continue from the first unticked item.

TOKEN SAVING: read `docs/CODEMAP.md` first; open only `src/components/library/*` (`LibraryView.tsx`: the "Below 1024px" block ~:1049 and the desktop block ~:970; `PilotOverviewTab`, `PilotStoryTab`, `PilotGalleryTab`, `PilotThumbImage`, `FullscreenViewer`, `StoryReader`). Do not enable Firebase. `CURRENT_SAVE_VERSION` stays as it is now, do not bump. Desktop (`>= 1024px`) must not change.

## ITEM 1 — List screen
- Header "Thư viện" + sub-tabs (Phi công / GEAR / Bản đồ disabled)
- Search
- Role chips in one horizontal row
- Grid 2 columns of cards:
  - Card thumb on top (3:4 crop, ~130px high, "N ảnh" chip top-right)
  - Under it:
    - line 1 = NAME on the LEFT and the class chip on the RIGHT on the same line
    - line 2 = full name (mono, muted)
    - line 3 = role (one line, ellipsis)
- No text over the image (only the top-right "N ảnh" chip on the thumb).
- Keep current female-first pilot order and `PilotThumbImage` thumb fallback chain.

## ITEM 2 — Detail screen (tap a card)
- Back button
- Big image on top (~45% height), swipe left/right to change image, dots indicator, tap -> opens existing `FullscreenViewer`
- Role chip + code, NAME + full name, role
- 3 sticky tabs pinned to top while scrolling (`Tổng quan` / `Câu chuyện · N` / `Ảnh · N`) with same content as desktop stacked vertically — MUST reuse `PilotOverviewTab`, `PilotStoryTab`, `PilotGalleryTab`, `StoryReader` (no second copy of the logic).
- 768–1023px: use this phone layout too (`lg:` breakpoint < 1024px).

## ITEM 3 — FullscreenViewer on phone
- Same viewer full screen, player bar wraps to 2 rows, touch targets >= 44px.
- Keep existing pinch/drag/double-tap (do NOT rewrite them).
- Side panels (`Phi công`, `ⓘ`) fill screen width as a sheet with a close button.

## HARD LIMITS
- 360px viewport: NO horizontal overflow.
- NO nested scroll boxes on phone (one page scroll).
- Touch targets >= 44px.
- Thumbs only in lists.
- "Xem rộng" and desktop collapse buttons stay desktop-only (`lg:` >= 1024px).
- Desktop (`>= 1024px`) must not change.
- Do not enable Firebase. `CURRENT_SAVE_VERSION` stays as it is now.

## TESTS (<= 3 small tests)
1. At 360px, list renders 2 columns with name + class chip in one row.
2. Tapping a card opens detail and back returns.
3. Tabs switch (`Tổng quan` / `Câu chuyện · N` / `Ảnh · N`).

## CHECKS
- Only the new test file with `--reporter=dot` + `npx tsc --noEmit` (NO full vitest, NO build).

## REPORT (max 8 lines)
- Files changed, one test line, ending `NOT checked on a real phone`.
