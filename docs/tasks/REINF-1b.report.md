# Báo cáo TASK REINF-1b — Sửa test cũ bị ảnh hưởng bởi quân tiếp viện mặc định

- Đã sửa: `src/engine/__tests__/battleSizeF2b1.test.tsx:449-463` — tắt `reinforcements` (`enabled: false`) trong `noReinfAdminConfig` cho case `border_outpost` giữ nguyên kỳ vọng `allySize = 4`, `enemySize = 4`.
- Không có test `size`/`battle` nào khác bị lỗi do `reinforcements` mặc định.
- Lỗi giữ nguyên (không liên quan tiếp viện): `src/engine/__tests__/suppliesBattleCs2.test.tsx:306` (`FieldSuppliesSheet` render qua `BottomSheet` portal vào `document.body` nên `container.textContent` rỗng).
- Kiểm thử: `battleSizeF2b1.test.tsx` PASS, `reinforcementsReinf1.test.ts` PASS, `battleKindsK1.test.tsx` PASS, `suppliesBattleCs2.test.tsx` 4/5 PASS (1 lỗi ngoài phạm vi tại `:306`; tổng 23/24 tests PASS); `npx tsc --noEmit` PASS.
