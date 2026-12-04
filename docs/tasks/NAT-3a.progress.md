# NAT-3a Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Add `BaseEffectRow` / `BaseLifeState.effectRows?` + sanitizer, provider registry & `refreshBaseEffects()` in `baseEffects.ts`, register manager provider in `managers.ts`, hook into `advanceBaseLifeToDay`, manager store actions, and month tick
- [x] ITEM 2 — Add `effects?: BaseEffectRow[]` to `BaseLifeModifierInput` & `extra` to `BaseModifiers`, wire active keys in `getBaseModifiers()`, pass `effects: life.effectRows` at all `getBaseModifiers(` callers, audit `siegeShieldRegenPct` & `defPct` consumers
- [x] ITEM 3 — Implement `getBaseEffectBreakdown(life)` returning `{ src, key, value, active }[]`
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat3a.test.ts` (4 tests), run targeted `vitest` + `npx tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-3a.report.md`
