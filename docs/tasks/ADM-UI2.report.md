TASK ADM-UI2 Report
- Pilot (3): Cấp độ & EXP (open), Điểm tiềm năng & Mở khóa Gear, Tiền tệ (targetGear stays outside); Items (2): Tạo vật phẩm thử (open), Xóa toàn bộ kho đồ.
- Starter (4): Sự kiện tân thủ (open), Bật/tắt Bộ Starter, Hỗ trợ tân thủ, Cấu hình 6 ô Starter; Shop (4): Kho/giá/hiếm (open), Thêm món chỉ định, Module Drop, Voucher.
- Skills (1): Thao tác kỹ năng & thẻ mở khóa (open, targetGear stays outside); Campaign (6): Bản đồ (open), Thế giới, Căn cứ-Chiếm giữ, Tháng & Mở map, Kiểm soát & Đột kích, Hải tặc.
- Formation (2): Sức chứa 3 hàng đội hình (open), Hệ số chỉ số theo hàng; System (4): Gỡ lỗi i18n (open), Sao lưu/Nhập/Reset, Nhật ký lỗi, Live State.
- >8-field blocks untouched inside: starter-event (~14), starter-slots (18), shop-module-drop (12), vouchers (10+), campaign-base-siege (26), campaign-pirates (9), formation-modifiers (9).
- Tests: admUi2.test.tsx (3 new) + 8 related admin suites -> 9 test files, 39 tests passed (--reporter=dot); npx tsc --noEmit clean.
NOT checked in a real browser
