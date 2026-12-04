# TASK TEST-SWEEP-1 Report
- ITEM 1 (`suppliesBattleCs2.test.tsx`): fixed — đọc từ `document.body` vì `BottomSheet` render qua portal (5/5 PASS).
- ITEM 2 (`battleG3c.test.tsx`): fixed — cập nhật theo `CombatLogList` nhóm theo round (mặc định 3 round mở, bỏ cap 200) (10/10 PASS).
- ITEM 3 (`battleFxFix.test.tsx`, `battleFxFix2.test.tsx`): passed sẵn — không cần sửa (8/8 & 6/6 PASS).
- ITEM 4 (`engine.test.ts`): fixed — tắt `reinforcements` trong `setupTacticsFixture` để giữ fixture 4 enemy (39/39 PASS).
- ITEM 5 (`shieldRegen.test.ts`): passed sẵn — không cần sửa (16/16 PASS).
- ITEM 6 (`iconCatalog.test.ts`): passed sẵn — không cần sửa (5/5 PASS).
- ITEM 7 (`cardPopupZoneIconsPop2.test.tsx`): passed sẵn — không cần sửa (4/4 PASS).
- Chỉ sửa file test; không sửa file source ngoài test.
tsc PASS
NOT checked in a real browser
