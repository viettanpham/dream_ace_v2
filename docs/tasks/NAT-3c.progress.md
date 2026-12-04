# NAT-3c Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Wire `pairTensionPct`, `raidChancePct`, and `raidWarnDaysPlus` in `src/engine/baseClashes.ts`
- [x] ITEM 2 — Wire `securityCalmPct`, `securityDeltaPerUpdate`, and `securityOffset` in `src/engine/baseLife.ts`
- [x] ITEM 3 — Wire `intelRangePlus` and `revealHidden` in `src/engine/frontline.ts` (and `hiddenFromIntel` check in `MapView.tsx` if needed)
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat3c.test.ts` (5 tests + zero-row RNG identity), run targeted `vitest` + `npx tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-3c.report.md`
