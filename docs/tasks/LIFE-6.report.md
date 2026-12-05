# TASK LIFE-6 Report
- Hoàn thành: ITEM 1 (`canBuild` theo tier/slot/1-công-trình-1-lúc/payer + giảm giá 50% cho 2 công trình mới đầu tiên via `buildsStarted`), ITEM 2 (`startBuild`/`cancelBuild` hoàn 50% đúng người trả + hoàn thành trong `runLifeUpdate` phát tin `building` + `effectiveTier` qua Mở rộng căn cứ tối đa 4), ITEM 3 (`getStaffUsage` tính `needed`/`available` trừ lính đồn trú), TESTS (4/4).
- Files đổi/mới: src/engine/baseBuildingsEngine.ts (mới), src/engine/__tests__/life6.test.ts (mới), src/types/game.ts, src/engine/baseModifiers.ts, src/engine/baseLife.ts, src/engine/chiVien.ts, src/engine/combat.ts, src/store/useGameStore.ts, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
- Kiểm thử: 3 test files (life6, life5, life2) 14/14 PASS + npx tsc --noEmit 0 lỗi (CURRENT_SAVE_VERSION = 16 không đổi, không bật Firebase, không UI).
- Luật mới (file + symbol):
  - Kiểm tra điều kiện & thời gian giảm giá xây: src/engine/baseBuildingsEngine.ts -> canBuild
  - Bắt đầu / hủy xây (hoàn 50%) & store: src/engine/baseBuildingsEngine.ts -> startBaseBuild, cancelBaseBuild; src/store/useGameStore.ts -> startBuild, cancelBuild
  - Hoàn thành công trình & tin tức: src/engine/baseBuildingsEngine.ts -> completeFinishedBuildingsForLife (gọi tại src/engine/baseLife.ts -> runLifeUpdate)
  - Nhân lực & effectiveTier: src/engine/baseBuildingsEngine.ts -> getStaffUsage, getEffectiveBaseTier; src/engine/baseModifiers.ts -> getBaseModifiers; src/engine/chiVien.ts -> getChiVienCandidates; src/engine/combat.ts -> createInitialBattleState
NOT checked in a real browser
