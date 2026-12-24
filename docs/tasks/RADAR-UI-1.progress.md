# RADAR-UI-1 Progress
- [x] STEP A: Save `RADAR-UI-1.md` and `RADAR-UI-1.progress.md`
- [x] STEP 0: Inspect CODEMAP, `BattleRadarView.tsx`, `battleDisplay.ts`, `BattleUnitFrame.tsx`, `index.css`, and related tests
- [x] ITEM 1: Liquid fill (black empty, green HP from bottom, blue shield ~65% opacity from bottom) inside team shape for medium & large (small keeps rings)
- [x] ITEM 2: 1px HP-blended outline (#22c55e -> #facc15 -> #f97316 -> #ef4444) with thin dark gap; team by shape; Guardian keeps its own look
- [x] ITEM 3: Buff/debuff dots in large as medium (green top, red lower right), no numbers
- [x] ITEM 4: Acting unit white corner brackets + scale 1.2 (medium) / 1.5 (large), dots scale with it, replacing yellow acting ring & outline
- [x] ITEM 5: Card view `frame-fx-float` rises visibly from HP bars to >= 1 frame height above top edge while fading out
- [x] Tests (`src/components/__tests__/radarUi1.test.tsx`) + checks (`vitest` + `tsc --noEmit`) + CODEMAP + report
