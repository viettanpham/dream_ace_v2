# NAT-3a Report — Base effect sources (cached effectRows -> getBaseModifiers)
- Hoàn thành: STEP A, ITEM 1 (provider registry + refreshBaseEffects + manager provider + hooks), ITEM 2 (getBaseModifiers effects/extra + 17 call sites + audit), ITEM 3 (getBaseEffectBreakdown), 4 tests.
- Files: src/types/game.ts, src/engine/{baseEffects,baseModifiers,managers,baseLife,mapWorld,baseEconomy,baseClashes,baseBuildingsEngine,chiVien,combat}.ts, src/store/useGameStore.ts, src/components/{MapView,base/BaseScreen,base/BaseForcesTab,base/BaseOverviewTab}.tsx, src/engine/__tests__/nat3a.test.ts (NEW), docs/CODEMAP.md.
- Kiểm thử: PASS — vitest (nat3a 4/4, nat1b 3/3, nat2 5/5, life1b 3/3, life6 4/4 = 19/19) + tsc --noEmit + lint_applet (0 lỗi).
- State & Sanitizer (ITEM 1): src/types/game.ts (BaseEffectRow, BaseLifeState.effectRows?); src/engine/baseEffects.ts (sanitizeBaseEffectRows); src/engine/baseLife.ts (sanitizeBaseLifeState, gọi bởi migration.ts CURRENT_SAVE_VERSION=16).
- Providers & Refresh (ITEM 1): src/engine/baseEffects.ts (registerBaseEffectProvider, refreshBaseEffects); src/engine/managers.ts (managerBaseEffectProvider, src 'manager:Mxx'); hooks tại baseLife.ts (advanceBaseLifeToDay), mapWorld.ts (advanceCampaignMonth), useGameStore.ts (6 manager actions + fallback tick).
- Modifiers & Extra (ITEM 2): src/engine/baseModifiers.ts (BaseLifeModifierInput.effects, BaseModifiers.extra, getBaseModifiers cộng 12 key active + nhân pirateMult, key active khác vào extra); toàn bộ 17 caller truyền effects: life.effectRows.
- Breakdown (ITEM 3): src/engine/baseEffects.ts (BaseEffectBreakdownRow, getBaseEffectBreakdown đánh dấu active true/false cho key PHẦN 2).
- Audit defPct & siegeShieldRegenPct: defPct ĐƯỢC dùng tại src/engine/baseClashes.ts (computeSideAutoPower) & src/engine/chiVien.ts (computeChiVienAutoPower); siegeShieldRegenPct CHƯA ĐƯỢC tiêu thụ ở runtime (chỉ tính trong baseModifiers.ts & nhãn UI, chưa có caller gameplay đọc — giữ nguyên không sửa tại NAT-3a).
- Giới hạn đã giữ: không vòng import; không sửa công thức cũ khi thiếu rows; switches OFF giữ nguyên pilot; không thêm UI.
NOT checked in a real browser
