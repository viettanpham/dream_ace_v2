# TEXT-FIX-1 Report

- PART A: Replaced player-facing "anh"/"bạn"/"you" -> "chỉ huy"/"phe ta" across `threat.ts`, `vi.ts`, `en.ts`; removed dev codes `(...)` from `command.staff.reason.*`; standardized `"PHẦN 2"` -> `"Chưa hoạt động"`, `"Chức năng đang tắt"` -> `"Tính năng chưa mở"`, `"Sự kiện kế tiếp"`, `"Cứu viện khẩn cấp"`, `"căn cứ phe ta"`, `"Quỹ căn cứ"`, `"Quyền quản lý"`.
- PART B1/B2: Added optional `NationLedgerEntry` fields (`baseCr?`, `baseWp?`, `count?`, `monthIndex?`, `detail?`, `personName?`) + battle base share on `battle_tax` (`battleFund.ts`, smaller change keeping 2-entry merge), expandable per-manager salary list (`CommandFundTab`), sentence templates, and legacy fallback; `CURRENT_SAVE_VERSION` stayed 16.
- PART B3: Read-only check confirmed days `570/619/630` come from `worldClock` 30-day boundary catch-up timestamping (`afterDay` up to +30d landing at 619 when crossing 600); `salary` ledger is emitted once in `runMonthlyManagersTick` per distinct crossed world month (no double payroll).
- PART C: Replaced flat 25 WP (`SHOP_STOCK_CONFIG.wpRefreshCostWp` kept `@deprecated` only on constant) with progressive `adminConfig.wpRefresh` (`maxRefresh: 30, freeRefresh: 10, basePrice: 10, stepPrice: 5`) + optional `pilot.wpShopRefreshCount` resetting on new world month (`runMonthTick`), untouched by post-battle auto-refresh; updated `ShopScreen` 3-state button + insufficient-WP hint and added collapsed `<AdminSection id="shop-wp-refresh">` with 4 uncapped fields, hints, and live examples.
- Checks: `npx tsc --noEmit` (0 errors) + 8 related test files (`textFix1`, `shopAndIcons`, `cmd2`, `bfundc`, `admindesc7a`, `admincolor`, `bfunda`, `batch5a`: 8 files, 30 tests passed); note `adminUx3b` shop count updated `10 -> 11` cleanly (`campaign` has pre-existing count mismatch `11` vs `9` untouched).

Changed strings (key: old -> new):
threat.ts: "vì anh đã chiếm ${captured} căn cứ" -> "vì phe ta đã chiếm ${captured} căn cứ"
command.inbox.expiryRule.danger: "Hết hạn: không làm gì, chờ anh" -> "Hết hạn: không làm gì, chờ chỉ huy quyết định"
command.policy.manualConfirmNote: "...do anh chọn..." -> "...do chỉ huy chọn..."
command.policy.expiryAuto: "...anh không bấm..." -> "...chỉ huy không bấm..."
admin.threat.sectionDesc: "số căn cứ anh chiếm" -> "số căn cứ phe ta chiếm"
admin.nation.wpExchange.totalCapRatioEx: "Hạn mức hiện tại của anh:" -> "Hạn mức hiện tại:"
command.staff.laterTag: "chờ PHẦN 2" -> "Chưa hoạt động"
command.policy.laterTag: "chờ PHẦN 2" -> "Chưa hoạt động"
command.staff.reason.switch_off: "Chức năng đang tắt (switch_off)" -> "Tính năng chưa mở"
command.fund.reason.switch_off: "Chức năng đang tắt" -> "Tính năng chưa mở"
command.policy.reason.switch_off: "Công tắc chính sách đang tắt" -> "Tính năng chưa mở"
command.staff.reason.not_allied: "Không phải căn cứ đồng minh (not_allied)" -> "Không phải căn cứ phe ta"
command.staff.reason.no_money: "Không đủ tiền (no_money)" -> "Không đủ kinh phí"
command.staff.reason.seat_full_locked: "...(seat_full_locked)" -> "...(dropped code)"
command.staff.reason.in_transfer: "...(in_transfer)" -> "...(dropped code)"
command.events.nextLine: "Event kế tiếp: ..." -> "Sự kiện kế tiếp: {name} trong {wait}"
command.aidDialog.title: "Hỗ trợ khẩn cấp cho căn cứ {base}" -> "Cứu viện khẩn cấp cho căn cứ {base}"
command.fund.kind.aid_base: "Cứu viện căn cứ" -> "Cứu viện khẩn cấp"
command.bases.colFund: "Quỹ" -> "Quỹ căn cứ"
command.bases.deputy: "Phó quan" -> "Quyền quản lý"
baseScreen.overview.managerDeputy: "Phó quan" -> "Quyền quản lý"
map.briefing.managerDeputy: "Phó quan" -> "Quyền quản lý"
command.fund.sentence.battle_tax: new -> "Trận đánh ở {base}: quỹ quốc gia được bổ sung {delta} từ chiến lợi phẩm / GEAR / thiết bị địch bỏ lại"
command.fund.sentence.battle_base: new -> "Trận đánh ở {base}: quỹ căn cứ được bổ sung {delta} từ chiến lợi phẩm / GEAR / thiết bị địch bỏ lại"
command.fund.sentence.salary: new -> "Trả lương {count} trưởng căn cứ (tháng {m}/{year}): −{amount} CR"
command.fund.sentence.subsidy_auto: new -> "Quốc gia trợ cấp cho {base}: −{amount} CR"
command.fund.sentence.income: new -> "{base} nộp về quỹ quốc gia: +{delta}"
command.fund.sentence.aid_base: new -> "Quốc gia hỗ trợ cứu viện {base}: −{amount} CR"
command.fund.sentence.merchant: new -> "Mua tin tình báo từ thương nhân: −{amount} CR"
command.fund.sentence.hire: new -> "Tuyển {name}: −{amount} CR"
worldNews.manager_salary: old short text -> "Trả lương {count} trưởng căn cứ (tháng {m}/{year}): −{amount} CR"
shop.wpRefreshFreeBtn: new -> "Làm mới (miễn phí {left}/{free})"
shop.wpRefreshBtn: "Làm mới ({cost} WP)" -> "Làm mới ({cost} WP) · {used}/{max}"
shop.wpRefreshExhausted: new -> "Hết lượt ({max}/{max})"
admin.shopSection.wpRefresh.title: new -> "Làm mới Chợ WP"
admin.wpRefresh.{maxRefresh,freeRefresh,basePrice,stepPrice}: new -> 4 labels + hints + live examples
NOT checked in a real browser
