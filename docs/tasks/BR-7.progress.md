# TASK BR-7 Progress
- [x] STEP 0: Read-only audit (3 capture paths, nation fund/ledger helpers, running build on capture, BR-5 holder-side battle mods)
- [x] ITEM 1: Config `adminConfig.baseCapture` types, defaults, sanitizer (`src/types/game.ts`, `src/engine/baseCapture.ts`, `src/engine/migration.ts`)
- [x] ITEM 2: `applyBaseOwnerChange()` in `src/engine/baseCapture.ts` + wire into `mapWorld.ts` (assault + raid strike) & `baseClashes.ts` (NPC raid) + `capture` news
- [x] ITEM 3: Takeover daily tick in `baseLife.ts` (`runLifeUpdate` before clashes) + super-repair steps + `takeoverRepair(sectorId)` store action
- [x] ITEM 4: Fading DEF/EVA takeover buff through BR-5 holder-side mods (`getBaseBuffMods`, `getBaseBuffView`, battle log)
- [x] ITEM 5: Takeover news logs (`takeover` base/nation scope) + i18n vi/en + `getTakeoverView(pilot, sectorId)`
- [x] TESTS & CHECKS & DOCS: 5 BR-7 tests + vitest/tsc + CODEMAP + BR-7.report.md
