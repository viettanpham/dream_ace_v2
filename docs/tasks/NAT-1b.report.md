# Báo cáo NAT-1b
- Hoàn thành: ITEM 1 (`EFFECT_KEYS` 32 active + 11 later), ITEM 2 (`DEFAULT_MANAGER_EFFECTS` M01–M20 + nối `NationConfig.managerEffects`), ITEM 3 (pure helpers), TESTS & REPORT.
- File mới/sửa: `src/engine/baseEffects.ts`, `src/data/managerEffects.ts`, `src/types/game.ts`, `src/engine/nationConfig.ts`, `src/engine/__tests__/nat1b.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử: `nat1b.test.ts` (3/3 PASS) + `nat1a.test.ts` (3/3 PASS); `npx tsc --noEmit` & `lint_applet` PASS.
- Vị trí từng rule:
  - Bảng `EFFECT_KEYS` (`active` vs `later` PHẦN 2, giữ nguyên không quy đổi) & `isEffectActive` / `formatEffectRow`: `src/engine/baseEffects.ts` (`EFFECT_KEYS`, `isEffectActive`, `formatEffectRow`).
  - Cộng dồn active (`pirateMult` nhân, `revealHidden`/`intelRangePlus` max) & tách `later[]`: `src/engine/baseEffects.ts` (`sumEffectRows`).
  - Tra cứu hiệu ứng VSS & phe địch qua `getRosterById(mirrorOf)?.code` + override config: `src/engine/baseEffects.ts` (`getManagerEffectRows`).
  - Bảng M01–M20 & cấu hình: `src/data/managerEffects.ts` (`DEFAULT_MANAGER_EFFECTS`), `src/types/game.ts` (`NationConfig.managerEffects`), `src/engine/nationConfig.ts` (`DEFAULT_NATION_CONFIG`, `cloneNationConfig`, `sanitizeNationConfig`).
- NOT checked in a real browser
