# CHAR-5 Progress Checklist

- [x] STEP A: Save task spec to `docs/tasks/CHAR-5.md` and create `docs/tasks/CHAR-5.progress.md`
- [x] ITEM 1: Mobile list screen (`< 1024px`, 2-col grid, 3:4 ~130px thumb w/ top-right "N ảnh" chip, 3 lines under thumb, single-row role chips, female-first order, no horizontal overflow at 360px, >=44px touch targets, desktop-only "Xem rộng" & collapse buttons)
- [x] ITEM 2: Mobile detail screen (`< 1024px`, back button, ~45% height image with swipe left/right + dots + tap to open FullscreenViewer, pilot meta, 3 sticky tabs reusing PilotOverviewTab/PilotStoryTab/PilotGalleryTab/StoryReader, single page scroll)
- [x] ITEM 3: FullscreenViewer on phone (2-row wrapping player bar, >=44px touch targets, keep existing pinch/drag/double-tap, full-width sheet side panels with close button)
- [x] TESTS & CHECKS: Write up to 3 small tests in `src/components/__tests__/libraryChar5.test.tsx`, run `--reporter=dot` + `npx tsc --noEmit`
- [x] REPORT: Update `docs/CODEMAP.md`, write `docs/tasks/CHAR-5.report.md` (max 8 lines) and print it
