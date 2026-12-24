# CMDR-2b1 Report
- Đã xong: STEP A, STEP 0, ITEM 1 (`CmdrHelpInboxCard` + `CommandInboxTab`), ITEM 2 (`BaseMissionsTab` stepper + vị trí + `[Mở tab]` + `[Gọi về]`), ITEM 3 (`PrestageDialog` hộ vệ tham chiến), ITEM 4 (`CommanderFleetsAdminBlock` đủ trường `help*` và `openRoad*` kèm ví dụ trực tiếp).
- File mới: `src/components/command/CmdrHelpInboxCard.tsx`, `src/components/__tests__/cmdr2b1.test.tsx`.
- File sửa: `src/components/command/CommandInboxTab.tsx`, `src/store/useGameStore.ts`, `src/components/base/BaseMissionsTab.tsx`, `src/components/PrestageDialog.tsx`, `src/components/admin/CommanderFleetsAdminBlock.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `docs/CODEMAP.md`.
- Giữ nguyên: `CURRENT_SAVE_VERSION = 16`, không sửa engine rules, không sửa tab Hạm đội VSS Commander, không bật Firebase, không sửa `battleVfx.ts`/`BattleVfxOverlay.tsx`.
- Mọi tên căn cứ đều dùng `BaseLinkChip`, nút thu hồi đổi thành `Gọi về`, nút chạm >= 44px, bố cục `flex-wrap`/`min-w-0` tránh tràn ngang 360px.
- Kiểm tra: `npx vitest run --reporter=dot src/components/__tests__/cmdr2b1.test.tsx` -> 1/1 file, 5/5 tests PASS.
- Kiểm tra kiểu: `npx tsc --noEmit` & `lint_applet` -> PASS (0 lỗi). Không chạy full vitest, không chạy production build.
- Dữ liệu thiếu: Không có (trường hợp `extra` nâng hạn mức gửi `standingMax + count` khớp `applyCmdrHelpInboxHandler`).
- NOT checked in a real browser
