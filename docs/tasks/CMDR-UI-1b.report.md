# CMDR-UI-1b Report
- STEP 0: `AdmiralsTab` ánh xạ mã `A01` qua `getRosterById('adm-' + id.toLowerCase())` và `admiralRosterEntries` theo `entry.code.toUpperCase()`, lấy URL chân dung bằng `getRosterThumbFallbackUrls(release, entry)` (`square` → `card` → `full`).
- Đã hoàn thành: ITEM 1 (dòng sĩ quan có người là `<button>` kèm chevron mở hộp thoại, dòng `"Trống"` giữ `<div>` không bấm được), ITEM 2 (`CommandCmdrOfficerDialog.tsx` dùng `useRosterThumbLookup` + `PilotThumbImage` fallback chữ viết tắt, tên/chuyên môn/cấp bậc/`Huyền thoại`|`Tuyển mộ`/buff kèm mũi tên ↑/↓ + `%` cấp bậc + ghi chú biệt đội, bio roster cho huyền thoại, cuộn nội bộ + `[Đóng]` cố định ở chân), ITEM 3 (`[Xem gallery]` chỉ cho huyền thoại gọi `openLibraryEntry('admiral', id)`).
- File mới: `CommandCmdrOfficerDialog.tsx`, `src/components/__tests__/cmdrUi1b.test.tsx`.
- File sửa: `CommandCmdrFleetDetail.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/__tests__/cmdrUi1a.test.tsx`, `docs/CODEMAP.md`.
- Kiểm thử: 2/2 file test PASS (`cmdrUi1b`, `cmdrUi1a` — 9/9 tests), `npx tsc --noEmit` PASS.
- Dữ liệu còn thiếu trong `characterRoster.json`: các đô đốc `adm-a01`..`adm-a20` hiện để `quote: ""` (nên UI ẩn khối câu nói), `origin`/`personality` là chuỗi mẫu chung, và `avatarPlaceholder: true` (chỉ hiện ảnh khi CDN/snapshot có URL).
- Không đổi luật engine, không đụng màn Library hay `battleVfx`, giữ `CURRENT_SAVE_VERSION = 16`, không bật Firebase.
- NOT checked in a real browser
