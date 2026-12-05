# GALLERY-1 Progress

- [x] STEP A — Save verbatim prompt & checklist, read CODEMAP & inspect targets
- [x] ITEM 1 — Auto-slide in detail view (`renderCenterViewer` + `ViewerPrefs.autoSlide` default `true` + play/pause & interval select + pause on fullscreen + reset on manual nav)
- [x] ITEM 2 — Detail layout (remove bottom strip in layouts with `Ảnh` tab, `PilotGalleryTab` `aspect-[4/5]` + active highlight + scrollIntoView)
- [x] ITEM 3 — `FullscreenViewer` ONE menu toggle (`fullscreen-menu-toggle`), remove auto-hide & progress line, absolute z-20 overlays, default closed (`menuOpen` pref missing=`false`), M toggle, reset zoom chip next to menu toggle, arrows hidden with menu
- [x] ITEM 4 — `FullscreenViewer` left vertical thumbnail rail (`fullscreen-thumb-strip`, `fullscreen-thumb-N`, `aspect-[4/5]`, phone 44px/36x45, desktop 64px/48x60, vertical scrollIntoView, arrows right of rail)
- [x] ITEM 5 — `FullscreenViewer` zoom / reset / wheel-around-cursor / pointer-capture pan / real object-contain clamp / double-click toggle 200% / pinch + 1-finger pan / swipe >=60px at 100% / keys / drag-vs-click guard
- [x] TESTS & CHECKS & REPORT — Write `src/components/__tests__/gallery1.test.tsx` (4 tests), check/update only affected existing test literals if needed, run targeted vitest + `npx tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/GALLERY-1.report.md`
