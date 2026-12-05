# GALLERY-1 Report
- ITEM 1: Added detail-view auto-slide (default ON, `ViewerPrefs.autoSlide` missing=`true`), play/pause chip & interval select, manual nav timer reset, fullscreen/story pause-resume, and loop.
- ITEM 2: Removed bottom category chips & thumb strip in `LibraryView` so stage fills full height (`object-contain`); `PilotGalleryTab` uses `aspect-[4/5]` thumbs with active amber highlight and `scrollIntoView`. Both desktop and mobile detail layouts include the `"Ảnh"` tab (no strip-only layout exists).
- ITEM 3: Removed idle auto-hide & progress bar in `FullscreenViewer`; added ONE 44px bottom-right `fullscreen-menu-toggle` (default closed via `ViewerPrefs.menuOpen`, `M` toggle), `z-20` menu overlays, always-visible `"Đóng"`, and `fullscreen-reset-chip`.
- ITEM 4: Converted `fullscreen-thumb-strip` to a vertical left rail (`44px` / `36x45` `<640px`, `64px` / `48x60` `sm+`, `aspect-[4/5]`, arrows right of rail, vertical `scrollIntoView`).
- ITEM 5: Fixed zoom/reset, wheel-around-cursor, `setPointerCapture` pan with `computeContainedSize` clamp, double-tap/pinch, >=60px swipe at 100%, keyboard nav, and drag-vs-click guard.
- Changed/new: `src/components/library/LibraryView.tsx`, `src/components/library/PilotGalleryTab.tsx`, `src/components/library/FullscreenViewer.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/gallery1.test.tsx`, `docs/CODEMAP.md`.
- Tests: `npx vitest run --reporter=dot src/components/__tests__/gallery1.test.tsx src/components/__tests__/libraryChar2.test.tsx src/components/__tests__/libraryChar3.test.tsx src/components/__tests__/libraryChar5.test.tsx src/components/__tests__/libraryChar7b.test.tsx && npx tsc --noEmit` -> 5 files, 20 passed; `tsc` exit 0.
NOT checked in a real browser
