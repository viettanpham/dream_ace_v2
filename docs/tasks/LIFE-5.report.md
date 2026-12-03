# TASK LIFE-5 Report
- Hoàn thành: ITEM 1 (thu nhập căn cứ theo tier/pop/incomePct + chia 3 chiều base/nation/commander + 3 tổng trong MonthAdvanceSummary), ITEM 2 (bảo trì garrison/support/buildings + trợ cấp nationFund có trần tháng + đào ngũ 1 GEAR kèm tin tức), ITEM 3 (tự bù đồn trú hằng ngày theo chu kỳ/cap/quỹ/dân rảnh + 4 store actions + vi/en), TESTS (5/5).
- Files đổi/mới: src/engine/baseEconomy.ts (mới), src/engine/__tests__/life5.test.ts (mới), src/engine/mapWorld.ts, src/engine/baseLife.ts, src/store/useGameStore.ts, src/i18n/vi.ts, src/i18n/en.ts, docs/CODEMAP.md.
- Kiểm thử: 3 test files (life5, life4, life3) 15/15 PASS + npx tsc --noEmit 0 lỗi (CURRENT_SAVE_VERSION = 16 không đổi, switches OFF giữ nguyên 100%, không bật Firebase).
- Luật mới (file + symbol):
  - Thu nhập & chia 3 chiều + bảo trì/trợ cấp/đào ngũ: src/engine/baseEconomy.ts -> computeBaseLifeMonthlyCredits, computeMonthlyIncomeSplit, computeBaseMonthlyUpkeep, applyMonthlyBaseEconomy
  - Tích hợp month tick & MonthAdvanceSummary: src/engine/mapWorld.ts -> advanceCampaignMonth
  - Tự bù đồn trú hằng ngày & kiểm tra nhân lực: src/engine/baseEconomy.ts -> tryAutoRefillBaseGarrison, getBasePeopleUsed, getBaseFreePeople (gọi tại src/engine/baseLife.ts -> runLifeUpdate)
  - Hành động thủ công: src/engine/baseEconomy.ts -> recruitBaseGarrison, hireBaseSupport, buyBaseSupply, transferCommanderCreditsToNation; src/store/useGameStore.ts -> recruitGarrison, hireSupport, buyBaseSupply (đặt tên tránh trùng buySupply shop cũ), transferCommanderToNation
NOT checked in a real browser
