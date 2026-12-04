# TASK LIFE-4 Report
- Hoàn thành: ITEM 1 (band security -> ally/enemy count & GEAR), ITEM 2 (garrison defend + chi viện + auto-power provider + BattleState.lifeInfo), ITEM 3 (post-battle garrison dead/damaged/fund/jump/news), ITEM 4 (PrestageDialog life line + vi/en), TESTS (5/5).
- Files đổi/mới: src/engine/chiVien.ts (mới), src/engine/__tests__/life4.test.ts (mới), src/types/game.ts, src/engine/combat.ts, src/store/useGameStore.ts, src/components/PrestageDialog.tsx, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
- Kiểm thử: 5 test files (life4, life3, life2, threat1b, prestageDialog) 28/28 PASS + npx tsc --noEmit 0 lỗi (CURRENT_SAVE_VERSION = 16 không đổi, không bật Firebase).
- Luật mới (file + symbol):
  - Band effects & garrison/chi viện spawn + lifeInfo: src/engine/combat.ts -> createInitialBattleState
  - Chi viện candidate/chance/roll & auto-power provider: src/engine/chiVien.ts -> computeChiVienChancePct, getChiVienCandidates, rollChiVienForBattle, computeChiVienAutoPower
  - Post-battle garrison casualties/repairs/fund/jump/news: src/engine/chiVien.ts -> applyPostBattleGarrisonConsequences (gọi tại src/store/useGameStore.ts -> finalizeBattleOutcome)
  - Types & Prestage line: src/types/game.ts -> CombatUnit.garrisonFrom, BattleLifeInfo, BattleState.lifeInfo; src/components/PrestageDialog.tsx -> lifeInfoLine (prestage-info-life)
NOT checked in a real browser
