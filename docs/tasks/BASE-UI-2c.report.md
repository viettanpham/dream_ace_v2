TASK BASE-UI-2c — Done
- STEP 0: `locationCardEl` (`BaseOverviewTab.tsx:346`), `neighbours()` (`frontline.ts:53`), `sector.mapPos` (`types/game.ts:889`), `BaseLinkChip` -> `BaseInfoDialog.handleViewOnMap` (`BaseInfoDialog.tsx:282`).
- ITEM 1: Replaced chip row in "Vị trí" card with inline SVG `BaseLocationMiniMap` (fixed `viewBox` width 560, scales to card width, no horizontal scroll):
  - Centre box with name + `"Căn cứ này · Ta/Địch/Trung lập"` (plus `"· đang giao tranh"` when fighting).
  - Up to 6 nearest direct neighbours placed by `mapPos` direction (fixed fallback slots if missing), `"và N căn cứ khác"` when >6, dashed lane for fighting neighbours, non-overlapping boxes with ellipsis truncation, >=44px phone tap targets opening `BaseInfoDialog` (`openBaseScreen(null)` on `[Xem trên bản đồ]`, `z-[60]`).
  - Under map: `"Bấm vào một căn cứ để xem thông tin"` + existing `[Xem trên bản đồ]` button.
- Files changed/added: `src/components/base/BaseLocationMiniMap.tsx`, `src/components/base/BaseOverviewTab.tsx`, `src/components/command/BaseInfoDialog.tsx`, `src/i18n/{vi,en}.ts`, `src/components/__tests__/baseUi2c.test.tsx`, `docs/CODEMAP.md`.
- Checks: `vitest` 4 related files / 20 tests passed (`baseUi2c`, `baseUi1`, `mapBox2`, `life7a`); `npx tsc --noEmit` 0 errors.
- NOT checked in a real browser
