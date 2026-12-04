# NAT-3b Report — Wire base-side effect keys
- Hoàn thành: STEP A, ITEM 1 (siege/garrison/recruit/supply costs), ITEM 2 (supplyCap/build/death/income split), ITEM 3 (siegeShieldRegenPct idle regen), 5 tests + zero-row identity.
- Files: src/engine/{baseSiege,baseEconomy,baseBuildingsEngine,baseLife,chiVien,baseClashes,mapWorld,migration}.ts, src/engine/__tests__/nat3b.test.ts (NEW), docs/CODEMAP.md.
- Kiểm thử: PASS — vitest (nat3b 5/5, nat3a 4/4, life4 5/5, life5 5/5, life6 4/4 = 23/23) + tsc --noEmit + lint_applet (0 lỗi).
- Siege (ITEM 1 & 3): src/engine/baseSiege.ts (getBaseSiegeMax/getBaseSiege: siegeHpMaxPct; applySiegeDamage/getBaseSiegeDamageTakenPct: siegeDamageTakenPct; getBaseSiegeShieldRegenPct/computeIdleSiegeShieldRegenGain: siegeShieldRegenPct); tiêu thụ tại mapWorld.ts (advanceCampaignMonth idle regen + raid/capture), baseClashes.ts (resolveClashesForDay), migration.ts (cleanBaseStates).
- Đồn trú & chi phí (ITEM 1): src/engine/baseEconomy.ts (getBaseGarrisonCap: garrisonCapPct; computeBaseMonthlyUpkeep: garrisonUpkeepPct; getEffectiveRecruitCost trong tryAutoRefillBaseGarrison & recruitBaseGarrison: recruitCostPct; getEffectiveSupplyBundleCost trong buyBaseSupply: supplyCostPct); src/engine/chiVien.ts (getChiVienCandidates: garrisonCapPct; applyPostBattleGarrisonConsequences: garrisonRepairPct min 1 ngày).
- Tiếp tế & Dân số (ITEM 2): src/engine/baseLife.ts (sanitizeBaseLifeState & runLifeUpdate: supplyCapPlus clamp 0..100+v, deathPct); src/engine/baseEconomy.ts (getBaseSupplyCap trong buyBaseSupply).
- Công trình (ITEM 2): src/engine/baseBuildingsEngine.ts (canBuild & startBaseBuild: buildTimePct sau discountFirstN min 1 ngày, buildCostPct).
- Chia thu nhập tháng (ITEM 2): src/engine/baseEconomy.ts (computeMonthlyIncomeSplit: baseSharePlusPct chuyển điểm từ nation -> base, nation >= 0, commander giữ nguyên).
- Giới hạn đã giữ: không rows -> giữ nguyên 100% số cũ trên mọi engine đã sửa; CURRENT_SAVE_VERSION=16; không thêm UI.
NOT checked in a real browser
