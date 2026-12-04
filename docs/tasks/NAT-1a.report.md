# Báo cáo NAT-1a
- Hoàn thành: ITEM 1 (`DEFAULT_NATION_CONFIG` + types), ITEM 2 (`sanitizeNationConfig` + nối `adminConfig.nation` vào `migration.ts`), ITEM 3 (`docs/design/NATION.md`), TESTS & REPORT.
- File mới/sửa: `src/types/game.ts`, `src/engine/nationConfig.ts`, `src/engine/migration.ts`, `docs/design/NATION.md`, `src/engine/__tests__/nat1a.test.ts`, `docs/CODEMAP.md`.
- Kiểm thử: `src/engine/__tests__/nat1a.test.ts` (3/3 PASS) + `npx tsc --noEmit` & `lint_applet` PASS; không đụng `CURRENT_SAVE_VERSION` (16) hay hành vi runtime.
- Vị trí từng rule:
  - Types cấu hình quốc gia & `AdminConfig.nation?`: `src/types/game.ts` (`AdminConfig`, `NationConfig`, `NationSwitchesConfig`, `NationManagersConfig`, `NationInboxConfig`, `NationPoliciesConfig`, `NationCouncilConfig`, `NationEnemyConfig`).
  - Defaults & sanitize (8 switch OFF, `seatsByTier` 5 phần tử `>=0`, giữ unknown `{key,value}`, `riskByAction` về default, `weights` sửa tổng 100, `namePool` `>=1`): `src/engine/nationConfig.ts` (`DEFAULT_NATION_CONFIG`, `cloneNationConfig`, `sanitizeNationConfig`, `sanitizeEnemyWeights`, `sanitizePolicies`).
  - Nối mặc định & migration save cũ: `src/engine/migration.ts` (`createDefaultAdminConfig`, `migrateSaveData`).
  - Tài liệu thiết kế PHẦN 3 / PHẦN 4 / Later: `docs/design/NATION.md`.
- NOT checked in a real browser
