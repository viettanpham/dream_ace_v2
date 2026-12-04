# NAT-1b Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Create `EFFECT_KEYS` registry in `src/engine/baseEffects.ts` (32 active + 11 later keys)
- [x] ITEM 2 — Create `DEFAULT_MANAGER_EFFECTS` in `src/data/managerEffects.ts` (M01..M20) + add `managerEffects?` to `NationConfig` & wire into `DEFAULT_NATION_CONFIG`, `cloneNationConfig`, `sanitizeNationConfig`
- [x] ITEM 3 — Add pure helpers (`getManagerEffectRows`, `sumEffectRows`, `isEffectActive`, `formatEffectRow`) in `src/engine/baseEffects.ts`
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat1b.test.ts` (3 tests), run targeted `vitest` + `npx tsc --noEmit`, update `docs/CODEMAP.md` & `docs/tasks/NAT-1b.report.md`
