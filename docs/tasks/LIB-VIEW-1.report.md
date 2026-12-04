# LIB-VIEW-1 Report
- ITEM 2 diagnosis: On r4 (v4.1-assets-r4.1), Marcus (10 imgs) & Lyra (30 imgs) all have cdnStatus "VERIFIED" and valid thumbnails.square/card, so imageUrl did not return null; code tiles appeared because PilotSquareThumb dropped to the code tile immediately on square onError (e.g. jsDelivr intermittent "Package size exceeded" / load error) without trying card -> full first.
- ITEM 2 fix: Added deduplicated square -> card -> full fallback chain onError in PilotSquareThumb before showing code tile.
- ITEM 3 gender values seen on live CDN (12 profiles): alviss/eric/marcus/victor = "Nam"; kaelen/lyra/selena/valentine/fortuna/aria/rhea/nova = "Nữ". Added normalizePilotGender() + sortPilotsFemaleFirst() feeding list, rail, and default selection.
- ITEM 1 & 4: Added transient libraryWideView in useGameStore (hides SidebarNav & TopHud, floating "Thoát xem rộng", Esc/tab/screen reset) and FullscreenViewer.tsx (full/blur-bg, counter, Đóng/Esc, ←/→, 44x56 auto-scrolling strip, double-click open).
- Files created: src/components/library/FullscreenViewer.tsx, src/components/__tests__/libView1.test.tsx (plus docs/tasks/LIB-VIEW-1.*).
- Files updated: src/store/useGameStore.ts, src/App.tsx, src/components/HangarScreen.tsx, src/engine/pilotLibrary.ts, src/components/library/LibraryView.tsx, src/i18n/{vi,en}.ts, src/components/__tests__/libraryChar2.test.tsx.
- Tests: 15/15 passed across libView1.test.tsx (6), libraryChar2.test.tsx (4), pilotLibraryChar1.test.ts (5) (--reporter=dot); tsc: 0 errors.
NOT checked in a real browser
