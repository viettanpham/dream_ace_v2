TASK RADAR-UI-1 — Radar markers for medium and large battles, plus card floating text that really rises. UI only. Model: Helium. If this prompt looks cut off, STOP and tell me the last words you can see.
STEP A (resume): save this prompt verbatim to docs/tasks/RADAR-UI-1.md, checklist docs/tasks/RADAR-UI-1.progress.md, tick items one by one, final report docs/tasks/RADAR-UI-1.report.md and print it. On retry continue from the first unticked item.
TOKEN SAVING: read docs/CODEMAP.md first; find code by grep; BattleRadarView.tsx is very large, open only matching line ranges; after each item run only its related test; append one CODEMAP line per new/changed file. Do NOT enable Firebase.
RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16. New strings in vi.ts AND en.ts. No horizontal overflow at 360 px.
FILES: src/components/BattleRadarView.tsx (unit marker), src/utils/battleDisplay.ts (computeUnitRingArcs), src/components/BattleUnitFrame.tsx (float popup), src/index.css (frame-fx-float).
STEP 0 (read-only, max 6 lines): how the marker shape, rings, status dots and acting ring are drawn for medium and large; which tests cover them.
ITEM 1 — Medium and large only (small stays as is): replace the HP/shield rings with a liquid fill inside the existing team shape (hexagon, circle, diamond, fortress): empty = black, green HP rising from the bottom, blue shield at about 65% opacity overlaid from the bottom so the HP level stays visible.
ITEM 2 — 1 px outline coloured by HP with a smooth blend: 100% #22c55e, 50% #facc15, 25% #f97316, 10% and below #ef4444, with a thin dark gap from the fill. Team is told by shape. Guardian keeps its own look.
ITEM 3 — Buff / debuff dots as medium has today (green top, red lower right), now also in large. No numbers.
ITEM 4 — Acting unit: four white corner brackets and the marker scaled 1.2 (medium) / 1.5 (large), dots scale with it, back to normal after the turn. This replaces the yellow acting ring and yellow outline in these two sizes. Selected and target rings unchanged.
ITEM 5 — Card view, frame fx mode 'float': the text must visibly rise from the HP bars to clearly above the top edge of the frame (at least one frame height) while fading out at the end; same duration and Admin font settings; reduced motion unchanged.
TESTS: at most 5 small tests in src/components/__tests__/radarUi1.test.tsx (fill heights follow HP and shield; outline colour at 100 / 50 / 25 / 5; large shows buff and debuff dots; acting unit has brackets and scale; small keeps rings). Change older tests only where they fail because of the new marker.
CHECKS: related test files with --reporter=dot + npx tsc --noEmit; print at most 15 lines; NO full vitest run, NO production build.
HARD LIMITS: no combat or engine rule change; save 16.
REPORT (<= 12 lines): items done; files changed; test result; anything that could not be done; last line "NOT checked in a real browser".
