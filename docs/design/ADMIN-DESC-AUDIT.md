# Admin CP Input Audit — Explanation (E) & Live Example (L)

Audit scope: every editable input (`number`, `text`, `select`, `toggle`, `slider`, `textarea`) across `src/components/AdminPanel.tsx` and `src/components/admin/*AdminBlock*.tsx` + `src/components/ModuleDropAdminBlock.tsx`.
- **E (Giải thích 1 dòng)**: plain Vietnamese 1-line explanation under/beside the label or title/tooltip.
- **L (Ví dụ động)**: computed plain-words live sentence reflecting the current value (or `-` when not numeric/meaningful for player-felt calculation).

## 1. Bảng tổng hợp (Summary Table)

| Admin Tab | Section ID | File | Inputs | Missing E | Missing L | Status |
|---|---|---|---:|---:|---:|---|
| `nation` | `nation-switches` | `NationAdminBlocks.tsx:197-268` | 10 | 10 | 0 | Missing E |
| `nation` | `nation-hr` | `NationAdminBlocks.tsx:270-551` | 16 | 10 | 0 | Missing E |
| `nation` | `nation-manager-effects` | `NationAdminBlocks.tsx:553-755` | 2 | 0 | 1 | Missing L (x20 rows) |
| `nation` | `nation-inbox-auto` | `NationAdminBlocks.tsx:1007-1129` | 4 | 0 | 0 | Complete (skip) |
| `nation` | `nation-inbox-risk` | `NationAdminBlocks.tsx:1132-1282` | 5 | 0 | 0 | Complete (skip) |
| `nation` | `nation-withdraw` | `NationAdminBlocks.tsx:1284-1370` | 4 | 0 | 0 | Complete (skip) |
| `nation` | `nation-policies` | `NationAdminBlocks.tsx:1285-1480` | 5 | 2 | 1 | Missing E + L (template) |
| `nation` | `nation-council` | `NationAdminBlocks.tsx:1482-1629` | 3 | 1 | 0 | Missing E |
| `nation` | `nation-enemy-faction` | `NationAdminBlocks.tsx:1633-2018` | 9 | 2 | 0 | Missing E |
| `nation` | `nation-enemy-doctrines` | `NationAdminBlocks.tsx:2020-2139` | 20 | 0 | 0 | Complete (skip) |
| `nation` | `nation-battle-fund` | `NationAdminBlocks.tsx:2141-2465` | 24 | 24 | 0 | Missing E |
| `nation` | `nation-wp-exchange` | `NationAdminBlocks.tsx:2473-2713` | 9 | 8 | 0 | Missing E |
| **`nation` (Subtotal)** | _12 sections_ | | **111** | **57** | **2** | **Audited** |
| `baselife` | `baselife-switches` | `BaseLifeAdminBlocks.tsx:181-323` | 12 | 9 | 0 | Missing E |
| `baselife` | `baselife-tiers` | `BaseLifeAdminBlocks.tsx:325-528` | 41 | 41 | 10 | Missing E + L |
| `baselife` | `baselife-population` | `BaseLifeAdminBlocks.tsx:530-727` | 8 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-security` | `BaseLifeAdminBlocks.tsx:729-1189` | 64 | 48 | 32 | Missing E + L |
| `baselife` | `baselife-clashes` | `BaseLifeAdminBlocks.tsx:1191-1474` | 10 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-garrison` | `BaseLifeAdminBlocks.tsx:1476-1752` | 11 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-chivien` | `BaseLifeAdminBlocks.tsx:1754-1962` | 5 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-supply` | `BaseLifeAdminBlocks.tsx:1964-2132` | 5 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-economy` | `BaseLifeAdminBlocks.tsx:2134-2197` | 12 | 0 | 0 | Complete (skip) |
| `baselife` | `baselife-buildings` | `BaseLifeAdminBlocks.tsx:2199-2526` | 12 | 8 | 3 | Missing E + L (template) |
| `baselife` | `baselife-traits` | `BaseLifeAdminBlocks.tsx:2547-2817` | 20 | 18 | 14 | Missing E + L (template) |
| **`baselife` (Subtotal)** | _11 sections_ | | **200** | **124** | **59** | **Audited** |
| `battle` | `battle-size` | `AdminPanel.tsx:2829` + `BattleSizeAdminBlock.tsx` | 12 | 9 | 10 | Missing E + L |
| `battle` | `reinforcements` | `ReinforcementsAdminBlock.tsx:62-195` | 13 | 12 | 0 | Missing E |
| `battle` | `turn-phase` | `AdminPanel.tsx:2907-3124` | 6 | 0 | 3 | Missing L |
| `battle` | `enrage` | `EnrageAdminBlock.tsx:56-635` | 15 | 14 | 0 | Missing E |
| `battle` | `enemy-level` | `AdminPanel.tsx:3150` + `EnemyLevelAdminBlock.tsx` | 18 | 17 | 18 | Missing E + L |
| `battle` | `sp-economy` | `AdminPanel.tsx:3223-3495` | 28 | 28 | 28 | Missing E + L |
| `battle` | `shield-regen` | `AdminPanel.tsx:3553-3758` | 11 | 11 | 5 | Missing E + L |
| `battle` | `supply-economy` | `SupplyEconomyAdminBlock.tsx:138-326` | 14 | 12 | 9 | Missing E + L |
| `battle` | `battle-rewards` | `BattleRewardsAdminBlock.tsx:180-192` | 8 | 0 | 4 | Missing L |
| `battle` | `battle-penalty` | `BattlePenaltyAdminBlock.tsx:260-409` | 14 | 0 | 0 | Complete (skip) |
| `battle` | `reward-mult` | `AdminPanel.tsx:3815-3832` | 1 | 0 | 1 | Missing L |
| `battle` | `supply-rewards` | `SupplyRewardsAdminBlock.tsx:138-352` | 15 | 15 | 0 | Missing E |
| `battle` | `npc-supply` | `NpcSupplyAdminBlock.tsx:141-283` | 13 | 13 | 11 | Missing E + L |
| `battle` | `npc-buff-cards` | `NpcBuffCardsAdminBlock.tsx:150-300` | 15 | 14 | 0 | Missing E |
| `battle` | `voice-lines` | `VoiceAdminBlock.tsx:216-296` | 15 | 14 | 0 | Missing E |
| **`battle` (Subtotal)** | _15 sections_ | | **188** | **159** | **89** | **Audited** |
| `campaign` | `campaign-map-pack` | `MapPackAdminBlock.tsx` | 0 | 0 | 0 | Actions only |
| `campaign` | `campaign-world-gen` | `WorldGenAdminBlock.tsx:194-465` | 7 | 0 | 0 | Complete |
| `campaign` | `campaign-world-clock` | `WorldClockAdminBlock.tsx:123-375` | 8 | 6 | 0 | Missing E |
| `campaign` | `campaign-month` | `AdminPanel.tsx:4777-4784` | 1 | 0 | 1 | Missing L |
| `campaign` | `events` | `EventsAdminBlock.tsx:428-1068` | 18 | 18 | 0 | Missing E (template) |
| `campaign` | `threat` | `ThreatAdminBlock.tsx:147-487` | 15 | 13 | 2 | Missing E + L |
| `campaign` | `campaign-bases` | `AdminPanel.tsx:4845-4856` | 1 | 0 | 0 | Complete (skip) |
| `campaign` | `campaign-base-siege` | `BaseSiegeAdminBlock.tsx:155-741` | 27 | 27 | 0 | Missing E |
| `campaign` | `campaign-pirates` | `PirateAdminBlock.tsx:137-262` | 9 | 9 | 7 | Missing E + L |
| **`campaign` (Subtotal)** | _9 sections_ | | **86** | **73** | **10** | **Audited** |
| `skills` | `skill-editor` | `SkillEditorAdminBlock.tsx:1285-2494` | 25 | 16 | 0 | Missing E |
| `skills` | `skills-actions` | `AdminPanel.tsx:2356-2404` | 0 | 0 | 0 | Actions only |
| `skills` | `active-slots` | `AdminPanel.tsx:2448-2554` | 3 | 0 | 0 | Complete (skip) |
| `skills` | `passive-slots` | `AdminPanel.tsx:2591-2670` | 3 | 0 | 1 | Missing L (`everyLevels`) |
| `skills` | `skill-tiers` | `SkillTiersAdminBlock.tsx:126-254` | 18 | 16 | 0 | Missing E |
| `skills` | `skill-limits` | `AdminPanel.tsx:2705-2805` | 3 | 0 | 0 | Complete (skip) |
| **`skills` (Subtotal)** | _6 sections_ | | **52** | **32** | **1** | **Audited** |
| `pilot` | `pilot-level-exp` | `AdminPanel.tsx:898-1032` | 3 | 0 | 3 | Missing L |
| `pilot` | `pilot-stats-gears` | `AdminPanel.tsx:1035-1120` | 1 | 0 | 1 | Missing L |
| `pilot` | `pilot-currency` | `AdminPanel.tsx:1123-1221` | 2 | 0 | 2 | Missing L |
| **`pilot` (Subtotal)** | _3 sections_ | | **6** | **0** | **6** | **Audited** |
| `items` | `inventory-capacity` | `AdminPanel.tsx:1234-1296` | 2 | 0 | 2 | Missing L |
| `items` | `items-generator` | `AdminPanel.tsx:1299-1480` | 6 | 4 | 3 | Missing E + L |
| `items` | `items-delete` | `AdminPanel.tsx:1483-1549` | 2 | 0 | 0 | Complete |
| **`items` (Subtotal)** | _3 sections_ | | **10** | **4** | **5** | **Audited** |
| `starter` | `starter-event` | `StarterEventAdminBlock.tsx:351-925` | 8 | 7 | 0 | Missing E (template) |
| `starter` | `starter-general` | `AdminPanel.tsx:1575-1630` | 1 | 0 | 0 | Complete (skip) |
| `starter` | `starter-boost` | `AdminPanel.tsx:1633-1762` | 3 | 0 | 1 | Missing L |
| `starter` | `starter-slots` | `AdminPanel.tsx:1765-1908` | 18 | 18 | 12 | Missing E + L |
| **`starter` (Subtotal)** | _4 sections_ | | **30** | **25** | **13** | **Audited** |
| `shop` | `shop-stock` | `AdminPanel.tsx:1922-2062` | 8 | 2 | 8 | Missing E + L |
| `shop` | `price-table` | `PriceTableAdminBlock.tsx:302-460` | 3 | 3 | 0 | Missing E (template) |
| `shop` | `shop-module-drop` | `ModuleDropAdminBlock.tsx:179-290` | 12 | 12 | 12 | Missing E + L |
| `shop` | `shop-force-add` | `AdminPanel.tsx:2086-2165` | 4 | 4 | 0 | Missing E |
| `shop` | `supply-shop` | `AdminPanel.tsx:2170-2251` | 10 | 10 | 10 | Missing E + L |
| `shop` | `crate-shop` | `CrateShopAdminBlock.tsx:173-322` | 10 | 10 | 0 | Missing E |
| `shop` | `card-shop` | `CardShopAdminBlock.tsx:117-347` | 12 | 12 | 0 | Missing E |
| `shop` | `buff-cards` | `BuffCardsAdminBlock.tsx:129-394` | 80 | 80 | 0 | Missing E |
| `shop` | `card-tiers-medals` | `CardTiersMedalsAdminBlock.tsx:209-676` | 45 | 45 | 0 | Missing E |
| `shop` | `vouchers` | `VoucherAdminBlock.tsx:177-555` | 12 | 6 | 1 | Missing E + L (template) |
| **`shop` (Subtotal)** | _10 sections_ | | **196** | **184** | **31** | **Audited** |
| `display` | `frame-fx` | `FrameFxAdminBlock.tsx:194-308` | 3 | 1 | 0 | Missing E |
| `display` | `card-popup` | `AdminPanel.tsx:3899-4455` | 23 | 21 | 9 | Missing E + L |
| `display` | `card-frames` | `AdminPanel.tsx:4459-4493` | 2 | 2 | 0 | Missing E |
| `display` | `status-defaults` | `AdminPanel.tsx:4497-4674` | 5 | 0 | 4 | Missing L |
| `display` | `log-rounds` | `AdminPanel.tsx:4677-4690` | 1 | 1 | 0 | Missing E |
| `display` | `notice-banner` | `AdminPanel.tsx:4694-4724` | 1 | 0 | 1 | Missing L |
| **`display` (Subtotal)** | _6 sections_ | | **35** | **25** | **14** | **Audited** |
| `formation` | `formation-capacities` | `AdminPanel.tsx:5205-5447` | 7 | 6 | 0 | Missing E |
| `formation` | `formation-modifiers` | `AdminPanel.tsx:5450-5568` | 9 | 9 | 9 | Missing E + L |
| **`formation` (Subtotal)** | _2 sections_ | | **16** | **15** | **9** | **Audited** |
| `system` | `cheats` | `AdminPanel.tsx:5581-5618` | 4 | 0 | 0 | Complete (skip) |
| `system` | `live-battle` | `AdminPanel.tsx:5621-5674` | 1 | 0 | 1 | Missing L |
| `system` | `supply-give-test` | `SupplyGiveAdminBlock.tsx:65-97` | 2 | 2 | 0 | Missing E |
| `system` | `system-i18n` | `AdminPanel.tsx:5689-5715` | 1 | 0 | 0 | Complete (skip) |
| `system` | `system-save` | `AdminPanel.tsx:5718-5786` | 1 | 1 | 0 | Missing E |
| `system` | `system-errors` | `AdminPanel.tsx:5789-5830` | 0 | 0 | 0 | Viewer only |
| `system` | `system-inspector` | `AdminPanel.tsx:5833-5874` | 0 | 0 | 0 | Viewer only |
| `system` | `contentSource` | `ContentSourceAdminBlock.tsx:439-507` | 4 | 4 | 0 | Missing E |
| **`system` (Subtotal)** | _8 sections_ | | **13** | **7** | **1** | **Audited** |
| **TOTAL (All 12 Tabs)** | **89 sections** | | **943** | **705** | **240** | **12/12 Tabs Audited** |

---

## 2. Chi tiết theo Tab & Section

### Tab: `nation` (Quốc gia)
_Files: `src/components/AdminPanel.tsx:5075-5193`, `src/components/admin/NationAdminBlocks.tsx:197-2713`_

#### Section `nation-switches` — Công tắc Quốc gia (`NationAdminBlocks.tsx:197-268`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Trưởng căn cứ VSS | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật hệ thống trưởng căn cứ VSS bổ nhiệm vào căn cứ đồng minh và kích hoạt hiệu lực | - |
| Tuyển & điều động nhân sự | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật tuyển ứng viên mới hằng tháng, trả lương dự bị và điều chuyển giữa các căn cứ | - |
| Hộp thư phê duyệt | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật hộp thư sự vụ để chỉ huy duyệt trợ cấp vượt trần hoặc đề xuất khẩn | - |
| Rút quỹ quốc gia | `NationAdminBlocks.tsx:255` | toggle | no | - | Cho phép rút CR từ Quỹ quốc gia về ví cá nhân của chỉ huy theo hạn mức tháng | - |
| Chính sách quốc gia | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật các ô chính sách toàn quốc áp dụng hiệu lực lên toàn bộ căn cứ đồng minh | - |
| Hội đồng đề xuất | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật hội đồng định kỳ đề xuất và bỏ phiếu chính sách quốc gia | - |
| Lãnh đạo phe địch | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật lãnh đạo phe địch theo nhiệm kỳ, Lòng dân và học thuyết áp lên căn cứ địch | - |
| Trưởng căn cứ phe địch | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật trưởng căn cứ phe địch đóng giữ các căn cứ địch và lớp sương tình báo | - |
| Thưởng trận về căn cứ | `NationAdminBlocks.tsx:255` | toggle | no | - | Chia phần thưởng CR/WP khi thắng trận về quỹ căn cứ và nộp thuế quốc gia | - |
| Đổi WP → CR | `NationAdminBlocks.tsx:255` | toggle | no | - | Bật đổi WP sang CR ở Bộ chỉ huy theo trần tháng và tự đổi bù thiếu lương đồn trú | - |

#### Section `nation-hr` — Ghế & nhân sự (`NationAdminBlocks.tsx:270-551`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số ghế theo cấp căn cứ — Cấp 1..5 (5 ô) | `NationAdminBlocks.tsx:352` | number | no | yes | Số trưởng căn cứ tối đa có thể bổ nhiệm vào mỗi căn cứ ở từng bậc căn cứ | _Đã có_ (`seatsEx`) |
| Ứng viên mới mỗi tháng | `NationAdminBlocks.tsx:382` | number | yes | yes | - | - |
| Lương dự bị (%) | `NationAdminBlocks.tsx:400` | number | yes | yes | - | - |
| Ngày điều chuyển | `NationAdminBlocks.tsx:423` | number | yes | yes | - | - |
| Số tháng nợ lương để rời | `NationAdminBlocks.tsx:441` | number | yes | yes | - | - |
| Giữ quỹ tối thiểu khi tự tuyển (%) | `NationAdminBlocks.tsx:459` | number | yes | yes | - | - |
| Tự bổ nhiệm vào ghế trống | `NationAdminBlocks.tsx:486` | toggle | yes | - | - | - |
| Trọng số nhu cầu theo lĩnh vực (5 ô: Quân sự/Kinh tế/Hậu cần/Dân sự/Tình báo) | `NationAdminBlocks.tsx:521` | number | no | yes | Độ ưu tiên chọn trưởng căn cứ theo lĩnh vực khi tự bổ nhiệm vào ghế trống | _Đã có_ (`needWeightEx`) |

#### Section `nation-manager-effects` — Hiệu lực trưởng căn cứ (`NationAdminBlocks.tsx:553-755`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Loại hiệu lực (mỗi dòng x20 trưởng) | `NationAdminBlocks.tsx:657` | select | yes | - | - | - |
| Giá trị hiệu lực (mỗi dòng x20 trưởng) | `NationAdminBlocks.tsx:686` | number | yes | no | _Đã có dòng tóm tắt `formatEffectRow`_ | VD căn cứ thu 1.000 CR → thay đổi {x} |

#### Section `nation-policies` — Chính sách quốc gia (`NationAdminBlocks.tsx:1285-1480`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số ô chính sách tối đa | `NationAdminBlocks.tsx:1366` | number | yes | yes | - | - |
| Tên tiếng Việt (mỗi chính sách) | `NationAdminBlocks.tsx:1408` | text | no | - | Tên chính sách hiển thị trong tab Chính sách của Bộ chỉ huy (bản tiếng Việt) | - |
| Tên tiếng Anh (mỗi chính sách) | `NationAdminBlocks.tsx:1421` | text | no | - | Tên chính sách hiển thị khi người chơi chuyển ngôn ngữ sang tiếng Anh | - |
| Hiệu lực chính sách (`EffectRowsEditor`: loại + giá trị) | `NationAdminBlocks.tsx:807,833` | select+number | yes | no | _Đã có `formatEffectRow`_ | Áp cho mọi căn cứ đồng minh: {x} |

#### Section `nation-council` — Hội đồng (`NationAdminBlocks.tsx:1482-1629`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Chu kỳ đề xuất (tháng) | `NationAdminBlocks.tsx:1543` | number | yes | yes | - | - |
| Thời hạn bỏ phiếu (ngày) | `NationAdminBlocks.tsx:1560` | number | yes | yes | - | - |
| Chính sách mỗi lĩnh vực ưa thích (bảng ô chọn) | `NationAdminBlocks.tsx:1607` | toggle | no | - | Hội đồng sẽ ưu tiên đề xuất và bỏ phiếu thuận các chính sách được đánh dấu | - |

#### Section `nation-enemy-faction` — Phe địch — Tên & nhiệm kỳ (`NationAdminBlocks.tsx:1633-2018`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Nhập tên phe địch mới… | `NationAdminBlocks.tsx:1802` | text | no | - | Thêm tên mới vào danh sách để hệ thống quay ngẫu nhiên khi tạo thế giới | - |
| Biệt danh mặc định (khi chưa lộ tên) | `NationAdminBlocks.tsx:1835` | text | no | - | Tên che phe địch hiển thị cho tới khi tình báo lộ tên thật | - |
| Độ dài mỗi nhiệm kỳ (tháng) | `NationAdminBlocks.tsx:1848` | number | yes | yes | - | - |
| Số nhiệm kỳ tối đa | `NationAdminBlocks.tsx:1865` | number | yes | yes | - | - |
| Ngưỡng Lòng dân tái đắc cử | `NationAdminBlocks.tsx:1882` | number | yes | yes | - | - |
| Mức quỹ khỏe phe địch (CR) | `NationAdminBlocks.tsx:1900` | number | yes | yes | - | - |
| Trọng số Yên ổn / Chiến sự / Quỹ địch (%) (3 ô) | `NationAdminBlocks.tsx:1925,1941,1957` | number | yes | yes | - | - |

#### Section `nation-battle-fund` — Thưởng trận về căn cứ (`NationAdminBlocks.tsx:2141-2465`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tỉ lệ CR/WP từ–đến (%) x 5 loại trận (20 ô) | `NationAdminBlocks.tsx:2238,2248,2258,2268` | number | no | yes | Phần trăm thưởng CR/WP sau trận thắng được chuyển thêm về quỹ căn cứ | _Đã có_ (`sampleFixed`/`sampleRange`) |
| Thuế CR quốc gia (%) | `NationAdminBlocks.tsx:2358` | number | no | yes | Phần trăm trích từ tiền thưởng CR của căn cứ nộp về Quỹ quốc gia | _Đã có_ (`taxEx`) |
| Thuế WP quốc gia (%) | `NationAdminBlocks.tsx:2370` | number | no | yes | Phần trăm trích từ thưởng WP của căn cứ nộp về Quỹ WP quốc gia | _Đã có_ (`taxEx`) |
| Trần CR/căn cứ/tháng | `NationAdminBlocks.tsx:2399` | number | no | yes | Tổng CR tối đa 1 căn cứ được nhận từ thưởng trận trong 1 tháng (0 = vô hạn) | _Đã có_ (`capEx`) |
| Trần WP/căn cứ/tháng | `NationAdminBlocks.tsx:2414` | number | no | yes | Tổng WP tối đa 1 căn cứ được nhận từ thưởng trận trong 1 tháng (0 = vô hạn) | _Đã có_ (`capEx`) |

#### Section `nation-wp-exchange` — Đổi WP → CR (`NationAdminBlocks.tsx:2473-2713`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tỉ giá (CR cho mỗi 1 WP) | `NationAdminBlocks.tsx:2557` | number | no | yes | Số CR quy đổi nhận được cho mỗi 1 WP khi đổi tay hoặc căn cứ tự bù lương | _Đã có_ (`rateEx`) |
| Hạn mức Căn cứ thường / Thủ đô (Gốc, Mỗi cấp, Mỗi bậc — 6 ô) | `NationAdminBlocks.tsx:2607,2617,2627` | number | no | yes | Hạn mức WP tối đa 1 căn cứ được đổi mỗi tháng = Gốc + Cấp x Mỗi cấp + Bậc x Mỗi bậc | _Đã có_ (`normalEx`/`capitalEx`) |
| Tổng tỉ lệ trần | `NationAdminBlocks.tsx:2671` | number | no | yes | Hệ số nhân lên tổng hạn mức đổi WP hằng tháng của toàn bộ căn cứ đồng minh | _Đã có_ (`totalCapRatioEx`) |
| Căn cứ tự đổi WP để trả lương đồn trú | `NationAdminBlocks.tsx:2703` | toggle | yes | - | - | - |

### Tab: `baselife` (Căn cứ)
_Files: `src/components/AdminPanel.tsx:4963-5072`, `src/components/admin/BaseLifeAdminBlocks.tsx:181-2817`_

#### Section `baselife-switches` — Công tắc tổng (`BaseLifeAdminBlocks.tsx:181-323`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Đời sống căn cứ (tổng) | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Công tắc tổng bật toàn bộ hệ thống dân số, an ninh, đồn trú, kinh tế và công trình căn cứ | - |
| Điểm & dải an ninh | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Bật tính điểm an ninh 0–100 cho mỗi căn cứ và đổi số tàu/GEAR theo dải | - |
| Giao tranh & tập kích | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Bật giao tranh biên giới và các đợt tập kích buộc người chơi phòng thủ căn cứ | - |
| Đồn trú căn cứ | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Bật lực lượng GEAR đồn trú, bảo trì tháng, sửa chữa và tham chiến phòng thủ | - |
| Chi viện giữa căn cứ | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Cho phép các căn cứ đồng minh gần nhau gửi quân chi viện khi có trận phòng thủ | - |
| Thuế & quỹ căn cứ | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Bật thu nhập căn cứ, chia 3 phần quỹ và trả lương đồn trú hằng tháng | - |
| Công trình căn cứ | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Cho phép xây dựng và nâng cấp công trình trong từng căn cứ đồng minh | - |
| Nhiệm vụ căn cứ | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Bật các nhiệm vụ phát sinh tại căn cứ (tuần tra, giao tiếp tế, phản công) | - |
| Đặc điểm địa hình | `BaseLifeAdminBlocks.tsx:237` | toggle | no | - | Gắn đặc điểm vị trí cố định cho mỗi căn cứ để cộng/trừ chỉ số đặc thù | - |
| Nhịp cập nhật / Số ngày bù tối đa / Số tin tức lưu tối đa | `BaseLifeAdminBlocks.tsx:258,291,310` | toggle+number | yes | yes | - | - |

#### Section `baselife-tiers` — Cấp căn cứ (`BaseLifeAdminBlocks.tsx:325-528`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tên (VI) — Cấp 1..5 (5 ô) | `BaseLifeAdminBlocks.tsx:412` | text | no | - | Tên gọi hiển thị cho bậc căn cứ này trên bản đồ và màn hình căn cứ | - |
| Ô công trình / Đồn trú đầu / Trần đồn trú / Trần dân số — Cấp 1..5 (20 ô) | `BaseLifeAdminBlocks.tsx:426,434,444,452` | number | no | yes | Số ô xây dựng, GEAR ban đầu, trần đồn trú và trần dân số ở từng cấp căn cứ | _Đã có_ (`tiers.liveExample` mẫu Cấp 3) |
| Thu nhập (%) — Cấp 1..5 (5 ô) | `BaseLifeAdminBlocks.tsx:461` | number | no | no | Hệ số nhân thu nhập CR hằng tháng của căn cứ ở bậc này | Thu nhập gốc 1.000 x {x}% = {y} CR |
| HP vây hãm (%) — Cấp 1..5 (5 ô) | `BaseLifeAdminBlocks.tsx:471` | number | no | no | Hệ số nhân HP và Khiên vây hãm tối đa của căn cứ ở bậc này | HP gốc 100 x {x}% = {y} HP vây hãm |
| Cấp khởi điểm theo loại căn cứ (6 ô select) | `BaseLifeAdminBlocks.tsx:499` | select | no | - | Bậc mặc định khi khởi tạo thế giới mới cho từng loại căn cứ (Tiền đồn..Thủ đô) | - |

#### Section `baselife-security` — An ninh (`BaseLifeAdminBlocks.tsx:729-1189`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bảng 8 dải — Tên (VI) (8 ô) | `BaseLifeAdminBlocks.tsx:841` | text | no | - | Nhãn tình trạng an ninh hiển thị ở thẻ căn cứ và tóm tắt bản đồ | - |
| Bảng 8 dải — Từ điểm (8 ô) | `BaseLifeAdminBlocks.tsx:855` | number | no | no | Ngưỡng điểm bất ổn tối thiểu (0–100) để căn cứ rơi vào dải an ninh này | Điểm {x}–100 vào dải này |
| Bảng 8 dải — Màu (8 ô) | `BaseLifeAdminBlocks.tsx:865` | text | no | - | Mã màu hex (#rrggbb) dùng tô chấm trạng thái và viền chip căn cứ | - |
| Bảng 8 dải — Tàu ta (+/-) (8 ô) | `BaseLifeAdminBlocks.tsx:879` | number | no | no | Số tàu đồng minh cộng/trừ thêm vào trận tại căn cứ đang ở dải an ninh này | Trận 4 tàu → còn {4+x} tàu ta |
| Bảng 8 dải — Tàu địch (%) (8 ô) | `BaseLifeAdminBlocks.tsx:890` | number | no | no | Phần trăm tăng/giảm số lượng tàu địch khi chiến đấu tại căn cứ dải này | Địch 6 tàu x {100+x}% = {y} tàu |
| Bảng 8 dải — GEAR địch (+/-) (8 ô) | `BaseLifeAdminBlocks.tsx:901` | number | no | no | Cộng/trừ cấp GEAR của toàn bộ tàu địch khi trận diễn ra ở dải an ninh này | Địch Lv.20 → vào trận Lv.{20+x} |
| Tốc độ trôi điểm (9 ô) & Bước nhảy sự kiện (7 ô) | `BaseLifeAdminBlocks.tsx:928-1184` | text+number | yes | yes | - | - |

#### Section `baselife-buildings` — Công trình (`BaseLifeAdminBlocks.tsx:2199-2526`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Ngày xây gốc / Số công trình đầu / Giảm % / Nhân lực mặc định (4 ô) | `BaseLifeAdminBlocks.tsx:2280,2295,2310,2326` | number | yes | yes | - | - |
| Danh mục công trình — Tên VI / Tên EN (x số công trình) | `BaseLifeAdminBlocks.tsx:2374,2384` | text | no | - | Tên công trình hiển thị cho người chơi trong tab Công trình của căn cứ | - |
| Cấp tối đa (x số công trình) | `BaseLifeAdminBlocks.tsx:2396` | number | no | - | Giới hạn cấp nâng cao nhất mà người chơi có thể xây cho công trình này | - |
| Cấp căn cứ tối thiểu (x số công trình) | `BaseLifeAdminBlocks.tsx:2406` | number | no | no | Bậc căn cứ thấp nhất cho phép mở khoá xây dựng công trình này | Mở khi căn cứ đạt Cấp {x} |
| Chỉ Thủ đô (x số công trình) | `BaseLifeAdminBlocks.tsx:2416` | toggle | no | - | Bật = công trình này chỉ được phép xây ở căn cứ Thủ đô | - |
| Chi phí từng cấp (CR) L1..Ln | `BaseLifeAdminBlocks.tsx:2435` | number | no | no | Số CR trích từ quỹ căn cứ để xây hoặc nâng cấp lên đúng cấp đó | Xây L{n} tốn {x} CR quỹ căn cứ |
| Nhân lực / cấp (tuỳ chỉnh) | `BaseLifeAdminBlocks.tsx:2449` | number | no | no | Số dân tối thiểu cần bố trí mỗi cấp; bỏ trống sẽ dùng mức nhân lực mặc định | Cấp 2 cần 2 x {x} = {2x} dân |
| Công trình có sẵn theo cấp căn cứ 1..5 (bảng ô chọn) | `BaseLifeAdminBlocks.tsx:2507` | toggle | no | - | Tích chọn để căn cứ bắt đầu ở bậc tương ứng có sẵn công trình đó ở Lv.1 | - |

#### Section `baselife-traits` — Đặc điểm vị trí (`BaseLifeAdminBlocks.tsx:2547-2817`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số đặc điểm tối đa / Tỉ lệ không có đặc điểm (2 ô) | `BaseLifeAdminBlocks.tsx:2628,2643` | number | yes | yes | - | - |
| Tên (VI) / Tên (EN) / Tốt-Xấu (x số dòng) | `BaseLifeAdminBlocks.tsx:2703,2715,2727` | text+select | no | - | Tên hiển thị và phân loại màu xanh (Tốt) hay đỏ (Xấu) của đặc điểm địa hình | - |
| Độ hiếm (Weight) (x số dòng) | `BaseLifeAdminBlocks.tsx:2746` | number | no | no | Trọng số quay ngẫu nhiên khi gán đặc điểm lúc tạo thế giới mới | Trọng số {x} / tổng → {pct}% tỉ lệ ra |
| Hiệu ứng số (13 ô/dòng: Thủ %, Tàu địch %, Cướp biển x, Thu nhập %, ...) | `BaseLifeAdminBlocks.tsx:2764` | number | no | no | Giá trị cộng/trừ vĩnh viễn chỉ số tương ứng cho căn cứ mang đặc điểm này | Áp cho căn cứ có đặc điểm: {x} |
| Ẩn tình báo (x số dòng) | `BaseLifeAdminBlocks.tsx:2777` | toggle | no | - | Bật = giấu tên và chỉ số đặc điểm này khỏi bảng tình báo phe địch | - |

### Tab: `battle` (Chiến đấu)
_Files: `src/components/AdminPanel.tsx:2814-3879` + 11 block files in `src/components/admin/`_

#### Section `battle-size` — Quy mô trận (`AdminPanel.tsx:2829-2875`, `BattleSizeAdminBlock.tsx:169-482`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Ghi đè Quy mô Trận | `AdminPanel.tsx:2845` | number | yes | no | - | Bỏ trống = theo khu vực; nhập {x} = mọi trận đều {x}v{x} |
| Trần số tàu mỗi bên (1–50) | `BattleSizeAdminBlock.tsx:180` | number | yes | no | - | Đặt {x} → mọi cấu hình trận không vượt quá {x}v{x} |
| Ngưỡng giảm thưởng địch (số tàu) | `BattleSizeAdminBlock.tsx:205` | number | yes | no | - | Trận từ {x+1} địch trở lên mới bắt đầu giảm thưởng mỗi tàu |
| Khu vực | `BattleSizeAdminBlock.tsx:249` | select | no | - | Chọn khu vực bản đồ để xem hoặc chỉnh quy mô trận riêng | - |
| Chế độ quy mô | `BattleSizeAdminBlock.tsx:268` | select | no | - | Chọn cách tính số tàu: mặc định khu vực, cố định, tỉ trọng hay dải rộng | - |
| Số tàu mỗi bên (chế độ Cố định) | `BattleSizeAdminBlock.tsx:296` | number | no | no | Ép khu vực đang chọn luôn vào trận với đúng số tàu mỗi bên | Khu vực này luôn đánh {x}v{x} |
| Số tàu / Tỉ trọng (chế độ Tỉ trọng, x số mốc) | `BattleSizeAdminBlock.tsx:323,336` | number | no | no | Cặp mốc số tàu và trọng số quay ngẫu nhiên cho trận ở khu vực này | Mốc {x}v{x} có trọng số {w} khi quay quy mô trận |
| Ta tối thiểu / Ta tối đa / Địch tối thiểu / Địch tối đa (chế độ Dải rộng, 4 ô) | `BattleSizeAdminBlock.tsx:381,398,415,432` | number | no | no | Khoảng số tàu ngẫu nhiên riêng cho Phe ta và Phe địch ở khu vực này | Trận khu vực này ra {aMin}–{aMax} tàu ta vs {eMin}–{eMax} địch |

#### Section `reinforcements` — Quân tiếp viện phòng thủ (`ReinforcementsAdminBlock.tsx:62-195`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật quân tiếp viện phòng thủ | `ReinforcementsAdminBlock.tsx:71` | toggle | yes | - | - | - |
| Tối thiểu (+Min) / Tối đa (+Max) x 6 loại căn cứ (12 ô) | `ReinforcementsAdminBlock.tsx:143,169` | number | no | yes | Số tàu tiếp viện ngẫu nhiên cộng thêm cho phe phòng thủ tại loại căn cứ này | _Đã có_ (`minEx`/`maxEx`) |

#### Section `turn-phase` — Lượt 3 bước & Chuẩn bị trận (`AdminPanel.tsx:2907-3124`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số skill bước 2 (buff) tối đa mỗi lượt | `AdminPanel.tsx:2907` | number | yes | no | - | Đặt {x} → dùng tối đa {x} skill buff trước đòn chính mỗi lượt |
| Bật Pre-stage đầu trận | `AdminPanel.tsx:2939` | toggle | yes | - | - | - |
| Đếm ngược tự vào trận (giây) | `AdminPanel.tsx:2960` | number | yes | no | - | Màn chuẩn bị tự vào trận sau {x} giây nếu không bấm |
| Gom nhóm Pre-stage khi mỗi phe hơn (GEAR) | `AdminPanel.tsx:2995` | number | yes | no | - | Trận từ {x}v{x} trở lên tự gom đơn vị theo lớp tàu |
| Cấp tình báo thấy túi vật tư địch có/không | `AdminPanel.tsx:3031` | number | yes | yes | - | - |
| Cấp tình báo thấy số lượt vật tư địch | `AdminPanel.tsx:3078` | number | yes | yes | - | - |

#### Section `enrage` — Cuồng nộ (`EnrageAdminBlock.tsx:56-635`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Cuồng nộ chống kéo dài (3 pha) | `EnrageAdminBlock.tsx:57` | toggle | yes | - | - | - |
| Vòng xem thử | `EnrageAdminBlock.tsx:82` | number | no | - | Nhập số vòng giả lập để xem trước tổng chỉ số cả 3 pha cuồng nộ | - |
| Pha 1–3: Vòng bắt đầu (>= 1) (3 ô) | `EnrageAdminBlock.tsx:134,277,418` | number | no | yes | Vòng chiến đấu đầu tiên bắt đầu tích tầng cuồng nộ của pha này | _Đã có_ (`enrageExStart`) |
| Pha 1–3: Chu kỳ tăng tầng (vòng) (3 ô) | `EnrageAdminBlock.tsx:164,307,450` | number | no | yes | Số vòng trôi qua giữa hai lần cộng thêm 1 tầng cuồng nộ mới | _Đã có_ (`enrageExEvery`) |
| Pha 1–3: Tầng tối đa (1–1000) (3 ô) | `EnrageAdminBlock.tsx:233,374,603` | number | no | yes | Giới hạn số tầng tích lũy cao nhất của pha cuồng nộ này trong trận | _Đã có_ (`enrageExMax`) |
| Pha 1: Giảm thủ / tầng (%) | `EnrageAdminBlock.tsx:197` | number | no | yes | Phần trăm phòng thủ bị trừ thêm cho cả hai phe ở mỗi tầng Cuồng nộ | _Đã có_ (`enrageExRageVal`) |
| Pha 2: Tăng sát thương / tầng (%) | `EnrageAdminBlock.tsx:340` | number | no | yes | Phần trăm sát thương gây ra cộng thêm cho cả hai phe ở mỗi tầng Frenzy | _Đã có_ (`enrageExFrenzyVal`) |
| Pha 3: Tỉ lệ crit / tầng (%) & Sát thương crit / tầng (%) (2 ô) | `EnrageAdminBlock.tsx:484,520` | number | no | yes | Phần trăm tỉ lệ chí mạng và sát thương chí mạng tăng thêm mỗi tầng Berserker | _Đã có_ (`enrageExCritRate`/`Dmg`) |
| Pha 3: Tỉ lệ đổi crit thừa -> sát thương crit | `EnrageAdminBlock.tsx:556` | number | no | yes | Phần tỉ lệ crit vượt quá 100% được quy đổi thành sát thương crit cộng thêm | _Đã có_ (`enrageExOverflowRatio`) |

#### Section `enemy-level` — Cấp độ kẻ địch (`AdminPanel.tsx:3150-3173`, `EnemyLevelAdminBlock.tsx:92-174`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Độ lệch cấp địch | `AdminPanel.tsx:3157` | number | yes | no | - | Đội hình Lv.20 + lệch {x} → địch vào trận Lv.{20+x} |
| Tỉ lệ đỉnh (%) | `EnemyLevelAdminBlock.tsx:96` | number | no | no | Xác suất đội hình địch nhảy lên cấp Đỉnh thay vì quay trong dải Min–Max | 100 trận có khoảng {x} trận địch ra ở cấp Đỉnh |
| Trần cấp vượt Max (+) | `EnemyLevelAdminBlock.tsx:115` | number | no | no | Số cấp tối đa địch được phép vượt lên trên cấp tối đa của người chơi | Trần GEAR 100 → địch tối đa Lv.{100+x} |
| Min / Max / Đỉnh x 5 loại trận (15 ô) | `EnemyLevelAdminBlock.tsx:155` | number | no | no | Độ lệch cấp tối thiểu, tối đa và Đỉnh so với cấp đội hình ở từng loại trận | Ta Lv.20 → địch Lv.{20+min}–{20+max} (đỉnh Lv.{20+peak}) |

#### Section `sp-economy` — Kinh tế SP, Flux & Lidar (`AdminPanel.tsx:3223-3495`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Hồi SP / điểm SPIRIT (0–2) | `AdminPanel.tsx:3223` | number | no | no | Lượng SP hồi thêm đầu mỗi lượt ứng với mỗi điểm chỉ số SPIRIT | SPIRIT 50 x {x} = +{50x} SP hồi mỗi lượt |
| Tăng SP chiêu / cấp (0–0.1) | `AdminPanel.tsx:3241` | number | no | no | Mức tăng chi phí SP của kỹ năng theo từng cấp nhân vật so với Lv.1 | Chiêu 20 SP ở Lv.21 tăng thêm {20*x*20} SP |
| Hệ số {cls} (0.1–3) x 6 lớp tàu (6 ô) | `AdminPanel.tsx:3262` | number | no | no | Hệ số nhân chi phí và ngưỡng SP riêng cho tàu thuộc lớp này | Chiêu 20 SP trên lớp này tốn {20x} SP |
| SP tối thiểu mỗi người (x cấp) | `AdminPanel.tsx:3326` | number | no | no | Lượng SP thấp nhất truyền cho mỗi đồng đội tính theo cấp Flux Transfer | Flux L3 truyền tối thiểu 3 x {x} = {3x} SP/người |
| Ngưỡng SP đồng đội dưới (%) | `AdminPanel.tsx:3345` | number | no | no | Chỉ chọn truyền SP cho đồng đội có tỉ lệ SP hiện tại dưới ngưỡng này | Đồng đội dưới {x}% SP mới được ưu tiên truyền |
| Support giữ lại (%) | `AdminPanel.tsx:3364` | number | no | no | Phần trăm SP tối thiểu tàu Support giữ cho mình khi truyền Flux Transfer | Support tối đa 100 SP → luôn giữ lại ít nhất {x} SP |
| Bảng Flux Transfer L1–L5 (Mục tiêu / % SP / Phí % — 15 ô) | `AdminPanel.tsx:3395,3409,3423` | number | no | no | Số mục tiêu nhận, % SP truyền đi và % SP hao phí ở từng cấp kỹ năng | L{n}: chia {pct}% SP cho {targets} đồng đội (mất {fee}% phí) |
| Lidar phát hiện tối thiểu (1–10) | `AdminPanel.tsx:3459` | number | no | no | Số lượt nhỏ nhất thiết bị quét giữ hiệu ứng lộ tàng hình cho mục tiêu | Địch tàng hình bị quét lộ ít nhất {x} lượt |
| Lidar phát hiện tối đa (1–10) | `AdminPanel.tsx:3479` | number | no | no | Số lượt lớn nhất thiết bị quét giữ hiệu ứng lộ tàng hình cho mục tiêu | Địch tàng hình bị quét lộ tối đa {x} lượt |

#### Section `shield-regen` — Hồi khiên & Phá khiên (`AdminPanel.tsx:3553-3758`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật hồi khiên | `AdminPanel.tsx:3553` | toggle | no | - | Bật tự động hồi khiên đầu mỗi lượt cho tàu theo chỉ số SPIRIT | - |
| Hồi gốc / lượt (%) / Thêm / điểm SPIRIT (%) / Trần hồi / lượt (%) (3 ô) | `AdminPanel.tsx:3570,3587,3604` | number | no | yes | Tỉ lệ hồi khiên nền, phần cộng thêm theo SPIRIT và giới hạn tối đa mỗi lượt | _Đã có_ (`shieldRegenExample`) |
| Nhân khi chưa bị đánh (%) | `AdminPanel.tsx:3621` | number | no | no | Hệ số nhân tỉ lệ hồi khiên khi tàu chưa chịu đòn nào kể từ lần hồi trước | Hồi gốc 10% x {x}% = {x/10}% khiên nếu chưa trúng đòn |
| Giảm mỗi lần bị đánh (%) / Sàn tối thiểu (%) (2 ô) | `AdminPanel.tsx:3638,3655` | number | no | yes | Phần trăm giảm hồi khiên sau mỗi đòn trúng và mức sàn thấp nhất không giảm thêm | _Đã có_ (`shieldRegenExample`) |
| Số lượt chờ hồi sau vỡ khiên | `AdminPanel.tsx:3672` | number | no | no | Số lượt tàu phải chờ trước khi khiên bắt đầu tự hồi lại sau khi bị vỡ | Vỡ khiên xong phải qua {x} lượt mới hồi lại khiên |
| Aegis Sunder: x ST lên khiên | `AdminPanel.tsx:3689` | number | no | no | Hệ số nhân sát thương riêng của chiêu Aegis Sunder khi đánh vào khiên | Đòn 1.000 ST lên khiên gây {1000x} ST khiên |
| Khiên nứt: x sát thương skill lên khiên | `AdminPanel.tsx:3716` | number | no | no | Hệ số nhân sát thương mọi kỹ năng vào khiên khi mục tiêu đang bị Khiên nứt | Chiêu 1.000 ST lên khiên nứt thành {1000x} ST |
| Khiên nứt: số lượt | `AdminPanel.tsx:3740` | number | no | no | Số lượt duy trì trạng thái Khiên nứt sau khi mục tiêu bị phá vỡ khiên | Địch vỡ khiên chịu Khiên nứt trong {x} lượt |

#### Section `supply-economy` — Giới hạn vật tư mỗi trận (`SupplyEconomyAdminBlock.tsx:138-326`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số khe vật tư mang theo (2–8) | `SupplyEconomyAdminBlock.tsx:138` | number | yes | yes | - | - |
| Số lần dùng vật tư mỗi lượt (1–3) | `SupplyEconomyAdminBlock.tsx:170` | number | yes | yes | - | - |
| Số lần tối đa mỗi trận (1–20) | `SupplyEconomyAdminBlock.tsx:202` | number | no | no | Tổng số lần một đơn vị được dùng vật tư trong cả trận đấu | Một tàu dùng tối đa {x} lượt vật tư suốt 1 trận |
| Hệ số giá SP (1–5) | `SupplyEconomyAdminBlock.tsx:221` | number | no | no | Hệ số nhân giá bán các vật tư hồi SP trong cửa hàng vật tư | Vật tư SP giá gốc 100 CR → bán {100x} CR |
| Số mục tiêu Thiết bị quét (1–5) | `SupplyEconomyAdminBlock.tsx:240` | number | no | no | Số tàu địch tối đa bị lộ tàng hình mỗi lần kích hoạt Thiết bị quét | Quét 1 lần làm lộ tối đa {x} mục tiêu địch |
| Hệ số buff ATK / DEF / Crit (%) (3 ô) | `SupplyEconomyAdminBlock.tsx:270` | number | no | yes | Phần trăm nhân thêm hiệu quả buff ATK, DEF hoặc Crit từ vật tư chiến đấu | _Đã có_ (`supplyBuffMultExample`) |
| Hệ số giới hạn dùng theo phe & loại trận (6 ô) | `SupplyEconomyAdminBlock.tsx:311` | number | no | no | Nhân số lần dùng vật tư tối đa mỗi trận cho từng phe theo loại trận | Giới hạn gốc 4 lần x {x} = {4x} lần dùng |

#### Section `battle-rewards` — Thưởng trận (`BattleRewardsAdminBlock.tsx:180-192`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Cấp tối đa nhận hỗ trợ / % EXP / % Credit-WP thêm (3 ô) | `BattleRewardsAdminBlock.tsx:180` | number | yes | yes | - | - |
| % EXP địch đã hạ khi thua | `BattleRewardsAdminBlock.tsx:180` | number | yes | no | - | Trận thắng được 1.000 EXP → thua nhận {10x} EXP |
| % Credit địch đã hạ khi thua | `BattleRewardsAdminBlock.tsx:180` | number | yes | no | - | Trận thắng được 1.000 CR → thua nhận {10x} CR |
| % WP địch đã hạ khi thua | `BattleRewardsAdminBlock.tsx:180` | number | yes | no | - | Trận thắng được 100 WP → thua nhận {x} WP |
| Trần phần thưởng thua (% thắng) | `BattleRewardsAdminBlock.tsx:180` | number | yes | yes | - | - |
| % thưởng khi rút lui | `BattleRewardsAdminBlock.tsx:180` | number | yes | no | - | Phần thưởng thua 100 CR → rút lui giữ {x} CR |

#### Section `battle-penalty` — Thua & rút lui (`BattlePenaltyAdminBlock.tsx:260-409`)
- **14/14 ô đã có đủ E + L** (bỏ qua, liệt kê ở mục 3).

#### Section `reward-mult` — Hệ số phần thưởng (`AdminPanel.tsx:3815-3832`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Hệ số phần thưởng (1x / 2x / 5x / 10x) | `AdminPanel.tsx:3819` | select | yes | no | - | Thắng gốc 1.000 CR → nhận {1000*x} CR |

#### Section `supply-rewards` — Vật tư ngẫu nhiên (`SupplyRewardsAdminBlock.tsx:138-352`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bậc tối thiểu / Bậc tối đa (2 ô) | `SupplyRewardsAdminBlock.tsx:138,159` | number | no | yes | Giới hạn bậc thấp nhất và cao nhất của vật tư rơi ngẫu nhiên | _Đã có_ (`tierEx`) |
| Thắng trận / Nhiệm vụ / Sự kiện: Tỉ lệ rơi %, SL tối thiểu, SL tối đa (9 ô) | `SupplyRewardsAdminBlock.tsx:203,224,242` | number | no | yes | Xác suất rơi vật tư và số lượng tối thiểu/tối đa cho từng nguồn thưởng | _Đã có_ (`exChance`/`exQty`) |
| Hòm vật tư: Số loại min/max, SL min/max (4 ô) | `SupplyRewardsAdminBlock.tsx:270,293,316,337` | number | no | yes | Số loại vật tư khác nhau và số lượng mỗi loại khi mở 1 Hòm vật tư | _Đã có_ (`exCrateTypes`/`exCrateQty`) |

#### Section `npc-supply` — Vật tư NPC & Quân nhu khu vực (`NpcSupplyAdminBlock.tsx:141-283`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật vật tư NPC trong trận | `NpcSupplyAdminBlock.tsx:141` | toggle | no | - | Cho phép tàu đồng minh và địch mang theo vật tư và tự dùng trong trận | - |
| Bật tiếp tế khẩn cấp trong trận | `NpcSupplyAdminBlock.tsx:154` | toggle | no | - | Cho phép NPC xin tiếp tế bổ sung giữa trận khi cạn vật tư hoặc nguy cấp | - |
| Số lượng tối thiểu / loại | `NpcSupplyAdminBlock.tsx:169` | number | no | no | Số lượng nhỏ nhất của mỗi loại vật tư mà một NPC mang khi vào trận | Mỗi loại NPC mang ít nhất {x} cái |
| Số lượng tối đa / loại | `NpcSupplyAdminBlock.tsx:177` | number | no | no | Số lượng lớn nhất của mỗi loại vật tư mà một NPC mang khi vào trận | Mỗi loại NPC mang tối đa {x} cái |
| Giới hạn mỗi loại / trận (chung) | `NpcSupplyAdminBlock.tsx:185` | number | no | no | Số lần tối đa một NPC được dùng cùng 1 loại vật tư trong 1 trận | Một NPC dùng tối đa {x} lần/loại/trận |
| Số loại tối thiểu / NPC | `NpcSupplyAdminBlock.tsx:199` | number | no | no | Số loại vật tư khác nhau tối thiểu được cấp cho mỗi NPC | Mỗi NPC có ít nhất {x} loại vật tư khác nhau |
| Số loại tối đa / NPC | `NpcSupplyAdminBlock.tsx:206` | number | no | no | Số loại vật tư khác nhau tối đa được cấp cho mỗi NPC | Mỗi NPC có tối đa {x} loại vật tư khác nhau |
| Tỉ lệ quái không mang vật tư (%) | `NpcSupplyAdminBlock.tsx:214` | number | no | no | Xác suất kẻ địch thường (không phải Boss) vào trận với túi vật tư trống | 100 quái thường có khoảng {x} con không mang vật tư |
| Ngưỡng dùng HP (%) / Khiên (%) / SP (%) (3 ô) | `NpcSupplyAdminBlock.tsx:229,239,249` | number | no | no | Mức HP, Khiên hoặc SP còn lại dưới ngưỡng này khiến NPC tự dùng vật tư hồi | HP/Khiên/SP tụt dưới {x}% → NPC tự dùng vật tư |
| Tiêu hao quân nhu / trận | `NpcSupplyAdminBlock.tsx:259` | number | no | no | Điểm quân nhu khu vực bị trừ mỗi trận khi cấp phát vật tư cho NPC | Kho 100 điểm sau 1 trận còn {100-x} điểm |
| Hồi quân nhu / tháng | `NpcSupplyAdminBlock.tsx:271` | number | no | no | Điểm quân nhu khu vực tự động phục hồi sau mỗi lần qua tháng mới | Qua 1 tháng kho khu vực hồi thêm +{x} điểm |

#### Section `npc-buff-cards` — Thẻ buff NPC (`NpcBuffCardsAdminBlock.tsx:150-300`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật NPC dùng thẻ buff | `NpcBuffCardsAdminBlock.tsx:150` | toggle | no | - | Bật ngẫu nhiên các thẻ buff đầu trận cho tàu NPC cả hai phe | - |
| Boss được x2 xác suất & +1 cấp thẻ | `NpcBuffCardsAdminBlock.tsx:163` | toggle | yes | - | - | - |
| Pháo đài / công trình cũng dùng thẻ | `NpcBuffCardsAdminBlock.tsx:176` | toggle | no | - | Cho phép pháo đài và công trình phòng thủ cũng nhận thẻ buff đầu trận | - |
| Xác suất phe Đồng minh (%) / phe Địch (%) (2 ô) | `NpcBuffCardsAdminBlock.tsx:187,201` | number | no | yes | Xác suất mỗi tàu NPC đồng minh hoặc địch được kích hoạt thẻ buff khi vào trận | _Đã có_ (`npcBuffExAllyChance`/`Enemy`) |
| Cấp tối thiểu bắt đầu dùng thẻ | `NpcBuffCardsAdminBlock.tsx:216` | number | no | yes | Cấp GEAR nhỏ nhất để NPC bắt đầu có cơ hội mang thẻ buff đầu trận | _Đã có_ (`npcBuffExMinLevel`) |
| Trần cấp thẻ tối đa / Số cấp tăng +1 trần T / Số loại thẻ tối đa (3 ô) | `NpcBuffCardsAdminBlock.tsx:230,245,263` | number | no | yes | Giới hạn bậc thẻ cao nhất, chu kỳ lên bậc theo cấp và số loại tối đa mỗi NPC | _Đã có_ (`npcBuffEx*`) |
| Loại thẻ NPC được phép dùng (6 ô checkbox) | `NpcBuffCardsAdminBlock.tsx:291` | toggle | no | - | Tích chọn những loại buff NPC được phép quay ra khi vào trận | - |

#### Section `voice-lines` — Thoại trong trận (`VoiceAdminBlock.tsx:216-296`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật/tắt thoại | `VoiceAdminBlock.tsx:216` | toggle | no | - | Bật bong bóng thoại ngắn của phi công khi xảy ra tình huống trong trận | - |
| Cooldown / Tối đa câu mỗi vòng (2 ô) | `VoiceAdminBlock.tsx:226,241` | number | no | yes | Số hành động giãn cách mỗi tàu và tổng câu thoại tối đa mỗi vòng | _Đã có_ (`voiceExCooldown`/`MaxPerRound`) |
| Xác suất theo tình huống (%) x 12 tình huống (12 ô) | `VoiceAdminBlock.tsx:258` | number | no | yes | Phần trăm xác suất kích hoạt câu thoại khi tình huống chiến đấu tương ứng xảy ra | _Đã có_ (`voiceEx*`) |

### Tab: `campaign` (Chiến dịch & Sự kiện)
_Files: `src/components/AdminPanel.tsx:4729-4960`, `MapPackAdminBlock.tsx`, `WorldGenAdminBlock.tsx`, `WorldClockAdminBlock.tsx`, `EventsAdminBlock.tsx`, `ThreatAdminBlock.tsx`, `BaseSiegeAdminBlock.tsx`, `PirateAdminBlock.tsx`_

#### Section `campaign-map-pack` — Gói bản đồ (`MapPackAdminBlock.tsx`)
- Chỉ có nút Export/Import/Restore file JSON (0 ô nhập cấu hình).

#### Section `campaign-world-gen` — Tạo thế giới ngẫu nhiên (`WorldGenAdminBlock.tsx:194-465`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số căn cứ / SEED / Bộ tên / Tên thủ đô (ta, địch) / Tên phe địch (6 ô) | `WorldGenAdminBlock.tsx:194-335` | number+text+select | yes | yes/- | - | - |
| Xóa toàn bộ tiến trình khi tạo thế giới mới | `WorldGenAdminBlock.tsx:364` | toggle | yes | - | - | - |

#### Section `campaign-world-clock` — Đồng hồ thế giới (`WorldClockAdminBlock.tsx:123-375`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số giây cho 1 tháng | `WorldClockAdminBlock.tsx:123` | number | no | yes | Số giây thời gian thực để lịch thế giới trôi qua trọn vẹn 1 tháng | _Đã có_ (`monthSecondsEx`) |
| Tạm dừng / Dừng đồng hồ khi đang đánh (2 ô) | `WorldClockAdminBlock.tsx:221,362` | toggle | yes | - | - | - |
| Số ngày thế giới / 1 tháng | `WorldClockAdminBlock.tsx:234` | number | no | yes | Quy đổi 1 tháng chiến dịch thành bao nhiêu ngày trên lịch thế giới | _Đã có_ (`daysPerMonthEx`) |
| Số ngày bù tối đa (maxCatchUpDays) | `WorldClockAdminBlock.tsx:259` | number | no | yes | Số ngày thế giới tối đa được tự chạy bù khi người chơi quay lại game | _Đã có_ (`maxCatchUpDaysEx`) |
| Số tháng tối đa mỗi nhịp (maxMonthsPerTick) | `WorldClockAdminBlock.tsx:281` | number | no | yes | Giới hạn số tháng xử lý gộp trong một lần cập nhật đồng hồ thế giới | _Đã có_ (`maxMonthsPerTickEx`) |
| Chu kỳ kiểm tra đồng hồ (giây) | `WorldClockAdminBlock.tsx:305` | number | no | yes | Khoảng thời gian giữa hai lần bộ đếm đồng hồ tự đồng bộ và lưu | _Đã có_ (`tickSecondsEx`) |
| Năm bắt đầu | `WorldClockAdminBlock.tsx:326` | number | no | yes | Năm hiển thị ở Tháng 1 khi bắt đầu chiến dịch mới | _Đã có_ (`startYearEx`) |

#### Section `campaign-month` — Tháng chiến dịch (`AdminPanel.tsx:4777-4784`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tháng chiến dịch | `AdminPanel.tsx:4777` | number | yes | no | - | Nhập {x} và bấm Đặt tháng → chiến dịch chuyển sang Tháng {x} |

#### Section `events` — Sự kiện (`EventsAdminBlock.tsx:428-1068`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Công tắc ON/OFF từng sự kiện (danh sách) | `EventsAdminBlock.tsx:428` | toggle | no | - | Bật hoặc tắt nhanh sự kiện này mà không cần mở khung chỉnh sửa | - |
| Mã ID sự kiện | `EventsAdminBlock.tsx:516` | text | no | - | Mã định danh duy nhất dùng để lưu trạng thái và tham chiếu sự kiện | - |
| Độ ưu tiên | `EventsAdminBlock.tsx:535` | number | no | yes | Sự kiện có số ưu tiên cao hơn sẽ hiện lên đầu danh sách banner | _Đã có_ (`priorityEx`) |
| Tên (VI) / Tên (EN) / Mô tả (VI) / Mô tả (EN) (4 ô) | `EventsAdminBlock.tsx:563-612` | text | no | - | Tên và dòng mô tả ngắn hiển thị cho người chơi trên thẻ sự kiện | - |
| Bật sự kiện (trong form) | `EventsAdminBlock.tsx:623` | toggle | no | - | Cho phép sự kiện có hiệu lực khi đang nằm trong thời hạn quy định | - |
| Hiệu chỉnh: Chỉ số (select) / Phe (select) (2 ô/dòng) | `EventsAdminBlock.tsx:709,782` | select | no | - | Chọn chỉ số game bị tác động và phe nhận hiệu ứng (Ta / Địch / Cả hai) | - |
| Hiệu chỉnh: Phần trăm (%) hoặc Giá trị (cấp) | `EventsAdminBlock.tsx:741` | number | no | yes | Mức cộng/trừ theo % hoặc cộng thẳng cấp GEAR địch cho hiệu chỉnh này | _Đã có_ (`modPercentEx`/`modLevelEx`) |
| Thời hạn (select) | `EventsAdminBlock.tsx:868` | select | no | - | Chọn cách kết thúc sự kiện: theo số trận, khoảng giờ, lặp tuần hay tắt tay | - |
| Số trận / Hạn chót tùy chọn (timestamp ms) (2 ô) | `EventsAdminBlock.tsx:900,928` | number | no | yes | Số trận áp dụng và mốc thời gian hết hạn tối đa (bỏ trống = không hạn) | _Đã có_ (`combatsNEx`/ngày giờ) |
| Bắt đầu / Kết thúc (khoảng ngày/giờ) (2 ô) | `EventsAdminBlock.tsx:955,969` | text | no | - | Thời điểm bắt đầu và kết thúc hiệu lực theo giờ địa phương | - |
| Giờ bắt đầu (HH:mm) / Thời lượng (phút) (2 ô) | `EventsAdminBlock.tsx:1021,1037` | text+number | no | yes | Khung giờ bắt đầu và thời lượng kéo dài mỗi ngày lặp hằng tuần | _Đã có_ (`weeklyLengthEx`) |

#### Section `threat` — Cảnh giác & sức mạnh địch (`ThreatAdminBlock.tsx:147-487`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số tàu địch (%) / Cấp GEAR địch (+N) (2 ô công tắc) | `ThreatAdminBlock.tsx:147,170` | toggle | yes | - | - | - |
| Cảnh giác | `ThreatAdminBlock.tsx:195` | toggle | no | - | Tự tăng quân và cấp GEAR địch dựa trên số căn cứ phe ta đã chiếm | - |
| Bảng mức — Từ … căn cứ | `ThreatAdminBlock.tsx:276` | number | no | no | Số căn cứ đồng minh tối thiểu cần giữ để kích hoạt mức cảnh giác này | Chiếm từ {x} căn cứ trở lên kích hoạt mức này |
| Bảng mức — +% tàu | `ThreatAdminBlock.tsx:293` | number | no | yes | Phần trăm số lượng tàu địch tăng thêm ở mức cảnh giác này | _Đã có_ (`tierExample`) |
| Bảng mức — +GEAR | `ThreatAdminBlock.tsx:310` | number | no | no | Số cấp cộng thêm cho toàn bộ tàu địch khi đạt mức cảnh giác này | Địch Lv.20 → vào trận Lv.{20+x} |
| Tối đa % tàu / Tối đa GEAR + / Luôn +1 tàu / Tỉ lệ thưởng (%) (4 ô) | `ThreatAdminBlock.tsx:358,383,412,436` | number+toggle | no | yes | Trần tăng tàu/GEAR địch, làm tròn +1 tàu khi >0% và % thưởng cộng thêm | _Đã có_ (`*Ex`) |
| Loại trận áp dụng Cảnh giác (5 ô checkbox) | `ThreatAdminBlock.tsx:471` | toggle | no | - | Đánh dấu những loại trận sẽ chịu tăng sức mạnh địch từ Cảnh giác | - |

#### Section `campaign-bases` — Kiểm soát căn cứ & Tập kích (`AdminPanel.tsx:4845-4856`)
- **1/1 ô (`Bỏ qua luật tiền tuyến`) đã có đủ E** (bỏ qua, liệt kê ở mục 3).

#### Section `campaign-base-siege` — Căn cứ - Chiếm giữ (`BaseSiegeAdminBlock.tsx:155-741`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Shield tối đa / HP tối đa x 6 loại căn cứ (12 ô) | `BaseSiegeAdminBlock.tsx:155,185` | number | no | yes | Tổng điểm Khiên và HP vây hãm tối đa của loại căn cứ này khi đầy | _Đã có_ (`maxShieldEx`/`maxHpEx`) |
| Trừ Shield / Trừ HP mỗi trận thắng (2 ô) | `BaseSiegeAdminBlock.tsx:241,268` | number | no | yes | Lượng Khiên hoặc HP căn cứ địch bị trừ sau mỗi trận thắng | _Đã có_ (`*DamagePerWinEx`) |
| Số tháng chờ hồi / % Shield hồi / % HP hồi mỗi tháng (3 ô) | `BaseSiegeAdminBlock.tsx:304,333,367` | number | no | yes | Số tháng yên tĩnh trước khi hồi và tỉ lệ Khiên/HP tự hồi hằng tháng | _Đã có_ (`regen*Ex`) |
| Hồi chiêu sửa & 6 ô sửa HP/Shield (tổng 7 ô) | `BaseSiegeAdminBlock.tsx:409-619` | number | no | yes | Chu kỳ chờ giữa 2 lần sửa, % hồi mỗi lần và công thức phí CR theo cấp | _Đã có_ (`repair*Ex`) |
| Địch tấn công căn cứ của mình / Trừ Shield / Trừ HP khi tập kích (3 ô) | `BaseSiegeAdminBlock.tsx:640,674,710` | toggle+number | no | yes | Bật tập kích hằng tháng và lượng Khiên/HP căn cứ ta mất mỗi đợt tập kích | _Đã có_ (`raid*Ex`) |

#### Section `campaign-pirates` — Cướp biển (`PirateAdminBlock.tsx:137-262`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật sự cố cướp biển | `PirateAdminBlock.tsx:137` | toggle | no | - | Bật các điểm cướp biển xuất hiện ngẫu nhiên quanh căn cứ đồng minh | - |
| Tự tạo khi rảnh (hết trận đánh) | `PirateAdminBlock.tsx:150` | toggle | no | - | Tự động sinh 1 sự cố cướp biển mới nếu bản đồ đang không có điểm nào | - |
| Số điểm tối đa (1–6) | `PirateAdminBlock.tsx:168` | number | no | no | Giới hạn số điểm cướp biển có thể tồn tại cùng lúc trên bản đồ | Trên bản đồ có tối đa {x} ổ cướp biển cùng lúc |
| Tỉ lệ phát sinh / tháng (0–1) | `PirateAdminBlock.tsx:186` | number | no | no | Xác suất (0.0–1.0) xuất hiện thêm 1 điểm cướp biển mỗi khi qua tháng mới | Tỉ lệ {x} → khoảng {100x}% sinh cướp biển mỗi tháng |
| Thời hạn (tháng, 1–12) | `PirateAdminBlock.tsx:204` | number | no | no | Số tháng điểm cướp biển tồn tại trên bản đồ trước khi tự biến mất | Xuất hiện ở Tháng 1 → hết hạn ở Tháng {1+x} |
| Hệ số thưởng (0.1–5) | `PirateAdminBlock.tsx:222` | number | no | no | Hệ số nhân thêm cho EXP, CR và WP nhận được khi đánh thắng cướp biển | Trận thường 1.000 CR → thắng cướp biển nhận {1000x} CR |
| Trọng số quy mô 4v4 / 6v6 / 8v8 (3 ô) | `PirateAdminBlock.tsx:248` | number | no | no | Trọng số quay ngẫu nhiên kích thước trận cướp biển (4v4, 6v6 hay 8v8) | Trọng số {x} trên tổng trọng số quyết định xác suất ra trận này |

### Tab: `skills` (Kỹ năng)
_Files: `src/components/AdminPanel.tsx:2310-2814`, `src/components/admin/SkillEditorAdminBlock.tsx:1285-2494`, `src/components/admin/SkillTiersAdminBlock.tsx:126-254`_

#### Section `skill-editor` — Soạn thảo kỹ năng (`SkillEditorAdminBlock.tsx:1285-2494`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| ID mod | `SkillEditorAdminBlock.tsx:1285` | text | no | - | Mã định danh duy nhất của kỹ năng do admin tạo (không dấu, viết liền) | - |
| Class | `SkillEditorAdminBlock.tsx:1299` | select | no | - | Chọn lớp GEAR được phép học và dùng kỹ năng này | - |
| Loại kỹ năng | `SkillEditorAdminBlock.tsx:1319` | select | no | - | Chọn Chủ động (bấm dùng trong trận) hay Nội tại (tự kích hoạt) | - |
| Tên (VI) / Tên (EN) / Mô tả (VI) / Mô tả (EN) (4 ô) | `SkillEditorAdminBlock.tsx:1341-1377` | text | no | - | Tên và mô tả hiển thị cho người chơi theo ngôn ngữ Việt và Anh | - |
| Tìm icon | `SkillEditorAdminBlock.tsx:1425` | text | no | - | Lọc nhanh biểu tượng hiển thị cho kỹ năng theo từ khóa | - |
| Cấp mở khóa / Tiêu hao SP / Hồi chiêu (lượt) (3 ô) | `SkillEditorAdminBlock.tsx:1485,1540,1568` | number | yes | yes | _Đã có_ (`fieldUnlockLevelDesc`/`fieldSpCostDesc`/`fieldCooldownDesc`) | _Đã có_ (`*Ex`) |
| Mục tiêu kỹ năng | `SkillEditorAdminBlock.tsx:1518` | select | no | - | Chọn phạm vi mục tiêu: bản thân, 1 đồng minh/địch, hàng hay toàn đội | - |
| Hiệu ứng chủ động: Loại / Áp dụng lên / Trạng thái (3 ô/dòng) | `SkillEditorAdminBlock.tsx:1695,1717,1835` | select | no | - | Chọn loại tác dụng, phe nhận hiệu ứng và trạng thái đi kèm | - |
| Hiệu ứng chủ động: Hệ số ST / % tối đa / SP hồi / Giá trị / Thời lượng (5 ô/dòng) | `SkillEditorAdminBlock.tsx:1742-1890` | number | yes | yes | _Đã có_ (`powerMultiplierDesc`..`durationDesc`) | _Đã có_ (`*Ex`) |
| Nội tại: Chỉ số cộng thêm | `SkillEditorAdminBlock.tsx:1993` | select | no | - | Chọn chỉ số GEAR được tăng thêm khi trang bị nội tại này | - |
| Nội tại: Giá trị mỗi cấp | `SkillEditorAdminBlock.tsx:2022` | number | yes | yes | _Đã có_ (`passivePerLevelDesc`) | _Đã có_ (`passivePerLevelEx`) |
| Bộ lọc danh sách: Tìm tên/ID / Lọc class / Lọc loại (3 ô) | `SkillEditorAdminBlock.tsx:2459-2493` | text+select | no | - | Lọc danh sách kỹ năng hệ thống trong bảng quản trị theo tên, class hoặc loại | - |

#### Section `skills-actions` — Nhập/Xuất kỹ năng (`AdminPanel.tsx:2356-2404`)
- **0 ô nhập liệu** (chỉ có 4 nút hành động).

#### Section `active-slots` — Ô kỹ năng Chủ động (`AdminPanel.tsx:2448-2554`)
- **3/3 ô (`Khởi đầu`, `Mỗi N cấp mở +1`, `Tối đa`) đã có đủ E và L** (`fieldDesc.activeSlots*` + `activeSlotsExample.*` + `activeSlotsPreview`, bỏ qua ở mục 3).

#### Section `passive-slots` — Ô kỹ năng Nội tại (`AdminPanel.tsx:2591-2670`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số ô nội tại ban đầu | `AdminPanel.tsx:2599` | number | yes | yes | _Đã có_ (`fieldDesc.passiveSlotsInitial`) | _Đã có_ (`passiveSlotsPreview`) |
| Mở thêm +1 ô mỗi … cấp | `AdminPanel.tsx:2625` | number | yes | no | _Đã có_ (`fieldDesc.passiveSlotsEveryLevels`) | Cứ +{x} cấp mở thêm 1 ô → ô tiếp theo mở ở GEAR Lv.{1+x} |
| Số ô nội tại tối đa | `AdminPanel.tsx:2651` | number | yes | yes | _Đã có_ (`fieldDesc.passiveSlotsMax`) | _Đã có_ (`passiveSlotsPreview`) |

#### Section `skill-tiers` — Phân tầng & Chi phí WP (`SkillTiersAdminBlock.tsx:126-254`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số Credit × 8 nhóm (4 class × Chủ động/Nội tại) | `SkillTiersAdminBlock.tsx:131` | number | no | yes | Số kỹ năng cấp đầu của nhóm này được mua bằng Credit | _Đã có_ (còn {WP} kỹ năng tự vào bậc WP) |
| Số Thẻ × 8 nhóm (4 class × Chủ động/Nội tại) | `SkillTiersAdminBlock.tsx:152` | number | no | yes | Số kỹ năng bậc giữa của nhóm này phải mở bằng Thẻ kỹ năng | _Đã có_ (còn {WP} kỹ năng tự vào bậc WP) |
| Hệ số chi phí WP | `SkillTiersAdminBlock.tsx:197` | number | yes | yes | _Đã có_ (`wpFactorDesc`) | _Đã có_ (`wpFactorExample`) |
| Hệ số giá thẻ & WP | `SkillTiersAdminBlock.tsx:230` | number | yes | yes | _Đã có_ (`cardPriceMultDesc`) | _Đã có_ (`cardPriceExample`) |

#### Section `skill-limits` — Giới hạn kỹ năng (`AdminPanel.tsx:2705-2805`)
- **3/3 ô (`Cấp tối đa kỹ năng`, `Tỉ lệ nội tại sau Lv.5`, `Trần hồi HP/SP %`) đã có đủ E và L** (bỏ qua ở mục 3).

### Tab: `pilot` (Pilot & Gear)
_Files: `src/components/AdminPanel.tsx:853-1223`_

#### Section `pilot-level-exp` — Cấp độ & EXP (`AdminPanel.tsx:898-1032`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Đặt cấp | `AdminPanel.tsx:915` | number | yes | no | _Đã có_ (`fieldDesc.setLevel`) | Bấm Áp dụng → Gear đang chọn chuyển ngay sang Lv.{x} |
| Cấp tối đa | `AdminPanel.tsx:964` | number | yes | no | _Đã có_ (`maxLevelHint`) | Giới hạn mọi Gear chỉ lên tối đa tới Lv.{x} |
| Cộng EXP | `AdminPanel.tsx:1009` | number | yes | no | _Đã có_ (`fieldDesc.addExp`) | Bấm +{x} → cộng thêm {x} EXP cho Gear đang chọn |

#### Section `pilot-stats-gears` — Điểm chỉ số & Mở khóa Gear (`AdminPanel.tsx:1035-1120`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Điểm chỉ số | `AdminPanel.tsx:1057` | number | yes | no | _Đã có_ (`fieldDesc.statPoints`) | Bấm Set = {x} điểm hoặc +{x} cộng thêm điểm tiềm năng |

#### Section `pilot-currency` — Tiền tệ (`AdminPanel.tsx:1123-1221`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Credit | `AdminPanel.tsx:1145` | number | yes | no | _Đã có_ (`fieldDesc.credits`) | Bấm Set = {x} CR hoặc +CR để cộng thêm {x} CR vào ví |
| War Points | `AdminPanel.tsx:1191` | number | yes | no | _Đã có_ (`fieldDesc.warPoints`) | Bấm Set = {x} WP hoặc +WP để cộng thêm {x} WP vào ví |

### Tab: `items` (Trang bị & Hòm đồ)
_Files: `src/components/AdminPanel.tsx:1226-1551`, `src/components/AdminCapacityField.tsx:23-137`_

#### Section `inventory-capacity` — Sức chứa Hòm đồ & Kho đồ (`AdminPanel.tsx:1234-1296`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Sức chứa Hòm đồ | `AdminPanel.tsx:1241` | number | yes | no | _Đã có_ (`fieldDesc.boxCapacity`) | Hòm đồ chứa tối đa {x} món (đang dùng {used}/{x} ô) |
| Sức chứa Kho đồ | `AdminPanel.tsx:1267` | number | yes | no | _Đã có_ (`fieldDesc.warehouseCapacity`) | Kho đồ chứa tối đa {x} món (đang dùng {used}/{x} ô) |

#### Section `items-generator` — Tạo đồ thử nghiệm (`AdminPanel.tsx:1299-1480`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Slot | `AdminPanel.tsx:1311` | select | no | - | Chọn vị trí trang bị cần tạo (Vũ khí, Giáp, Động cơ, v.v.) | - |
| Tier | `AdminPanel.tsx:1330` | select | no | - | Chọn bậc trang bị (T1–T4); bậc càng cao chỉ số gốc càng mạnh | - |
| Độ hiếm | `AdminPanel.tsx:1347` | select | no | - | Chọn phẩm chất (Thường → Thần thoại) quyết định số dòng phụ | - |
| Cấp yêu cầu | `AdminPanel.tsx:1369` | number | yes | no | _Đã có_ (`fieldDesc.itemsReqLevel`) | Món tạo ra yêu cầu tối thiểu GEAR Lv.{x} để trang bị |
| Chất lượng roll (%) | `AdminPanel.tsx:1387` | number | yes | no | _Đã có_ (`fieldDesc.itemsRollQuality`) | Chỉ số dòng roll đạt khoảng {x}% mức tối đa của bậc đó |
| Qty | `AdminPanel.tsx:1402` | number | no | no | Số lượng món trang bị sinh ra mỗi lần bấm nút Tạo đồ | Mỗi lần bấm tạo thêm {x} món vào Hòm đồ |

#### Section `items-delete` — Dọn dẹp Hòm đồ (`AdminPanel.tsx:1483-1549`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Độ hiếm tối đa (`<= ...`) | `AdminPanel.tsx:1498` | select | yes | - | _Đã có_ (`fieldDesc.itemsCleanupFilter`) | - |
| Bậc tối đa (`<= T...`) | `AdminPanel.tsx:1511` | select | yes | - | _Đã có_ (`fieldDesc.itemsCleanupFilter`) | - |

### Tab: `starter` (Trang bị & Sự kiện tân thủ)
_Files: `src/components/AdminPanel.tsx:1554-1910`, `src/components/admin/StarterEventAdminBlock.tsx:351-1009`_

#### Section `starter-event` — Quà sự kiện tân thủ (`StarterEventAdminBlock.tsx:351-925`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật sự kiện tân thủ | `StarterEventAdminBlock.tsx:359` | toggle | no | - | Tự động gửi gói quà tân thủ (Thẻ, Voucher, Buff, Vật tư) khi vào game hoặc mở Gear | - |
| Chế độ trao quà | `StarterEventAdminBlock.tsx:377` | select | yes | - | _Đã có_ (`oncePerSave: ... · perGear: ...`) | - |
| Menu thêm: Chọn loại thẻ buff / Bậc thẻ buff / Chọn vật tư (3 ô) | `StarterEventAdminBlock.tsx:539,559,595` | select | no | - | Chọn loại/bậc thẻ buff hoặc vật tư cần chèn thêm vào gói quà tân thủ | - |
| Dòng quà: Loại | `StarterEventAdminBlock.tsx:693` | select | no | - | Chọn nhóm vật phẩm tặng cho dòng quà này (Thẻ Credit/EXP, Huy chương, Voucher, Buff, Vật tư) | - |
| Dòng quà: Chọn bậc / Chọn vật phẩm / Giá trị | `StarterEventAdminBlock.tsx:739-855` | select | no | yes | Chọn mệnh giá, bậc thẻ hoặc món vật tư cụ thể sẽ trao ở dòng này | _Đã có_ (`cardLiveExample`/`rowExample`) |
| Dòng quà: Số lượng | `StarterEventAdminBlock.tsx:881` | number | no | yes | Số lượng vật phẩm của dòng này được phát trong mỗi lần nhận quà | _Đã có_ (`rowExample` + `totalLine`) |

#### Section `starter-general` — Bật/tắt Bộ tân thủ (`AdminPanel.tsx:1575-1630`)
- **1/1 ô (`Bật trang bị khởi đầu`) đã có đủ E** (`fieldDesc.starterEnabled`, bỏ qua ở mục 3).

#### Section `starter-boost` — Hỗ trợ tân thủ (`AdminPanel.tsx:1633-1762`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Chỉ số cộng thêm (%) | `AdminPanel.tsx:1645` | number | yes | no | _Đã có_ (`rookieBoostHint`) | Chỉ số gốc 100 → đồ Starter cộng thêm thành {100 + x} |
| Phạm vi áp dụng (`new_gears_only` / `fill_empty_slots`, 2 radio) | `AdminPanel.tsx:1682,1699` | toggle | yes | - | _Đã có_ (`fieldDesc.starterBoostScope`) | - |

#### Section `starter-slots` — Cấu hình 6 ô trang bị Starter (`AdminPanel.tsx:1765-1908`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Mẫu trang bị × 6 ô (`weapon`..`core`) | `AdminPanel.tsx:1803` | select | no | - | Chọn món trang bị mẫu sẽ cấp cho ô này trong bộ Starter | - |
| Cấp × 6 ô (`weapon`..`core`) | `AdminPanel.tsx:1838` | number | no | no | Cấp độ yêu cầu/cấp món đồ của ô này khi cấp bộ Starter | Đồ ở ô này được tạo ở Lv.{x} |
| Chất lượng (%) × 6 ô (`weapon`..`core`) | `AdminPanel.tsx:1871` | number | no | no | Độ chuẩn chỉ số roll (1–100%) của trang bị Starter ở ô này | Chỉ số dòng roll đạt {x}% mức tối đa của mẫu đồ |

### Tab: `shop` (Cửa hàng & Kinh tế thẻ)
_Files: `src/components/AdminPanel.tsx:1913-2307`, `src/components/admin/PriceTableAdminBlock.tsx`, `src/components/ModuleDropAdminBlock.tsx`, `src/components/admin/CrateShopAdminBlock.tsx`, `src/components/admin/CardShopAdminBlock.tsx`, `src/components/admin/BuffCardsAdminBlock.tsx`, `src/components/admin/CardTiersMedalsAdminBlock.tsx`, `src/components/admin/VoucherAdminBlock.tsx`_

#### Section `shop-stock` — Tồn kho, Hệ số giá & Trọng số độ hiếm (`AdminPanel.tsx:1922-2062`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số món tối thiểu (1–10) | `AdminPanel.tsx:1954` | number | no | no | Số trang bị ít nhất được bày trong mỗi đợt làm mới cửa hàng | Mỗi lần restock có ít nhất {x} món trang bị |
| Số món tối đa (1–10) | `AdminPanel.tsx:1980` | number | no | no | Số trang bị nhiều nhất được bày trong mỗi đợt làm mới cửa hàng | Mỗi lần restock có tối đa {x} món trang bị |
| Hệ số giá shop | `AdminPanel.tsx:2004` | number | yes | no | _Đã có_ (`fieldDesc.shopPriceMultiplier`) | Món giá gốc 1.000 CR → bán trong shop giá {1000x} CR |
| Trọng số độ hiếm × 5 (Thường → Thần thoại) | `AdminPanel.tsx:2039` | number | yes | no | _Đã có_ (`fieldDesc.shopRarityWeights`) | Trọng số {x} quyết định tỉ lệ ra món độ hiếm này khi roll |

#### Section `price-table` — Bảng giá vật tư & thẻ kỹ năng (`PriceTableAdminBlock.tsx:302-460`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tìm theo tên / ID | `PriceTableAdminBlock.tsx:302` | text | no | - | Lọc nhanh danh sách vật tư hoặc thẻ kỹ năng trong bảng giá | - |
| Giá ghi đè (Vật tư CR — lặp từng dòng) | `PriceTableAdminBlock.tsx:357` | number | no | yes | Ép giá mua cố định (CR) thay công thức mặc định; bỏ trống dùng giá gốc | _Đã có_ (`finalLabel` + `liveResaleEx`) |
| Giá ghi đè (Thẻ kỹ năng WP — lặp từng dòng) | `PriceTableAdminBlock.tsx:446` | number | no | yes | Ép giá mua cố định (WP) thay công thức mặc định; bỏ trống dùng giá gốc | _Đã có_ (`finalLabel` + `liveResaleEx`) |

#### Section `shop-module-drop` — Rớt & Shop Module (`ModuleDropAdminBlock.tsx:179-290`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tỉ lệ rớt module (%) | `ModuleDropAdminBlock.tsx:179` | number | no | no | Xác suất rơi module nâng cấp thay cho trang bị thường sau trận thắng | Với {x}%, cứ 100 lượt rơi đồ có khoảng {x} module |
| Số module trong shop (0–3) | `ModuleDropAdminBlock.tsx:202` | number | no | no | Số module cố định bày thêm vào cửa hàng mỗi đợt làm mới | Mỗi đợt restock shop có thêm {x} module |
| Trọng số chỉ số × 6 (ATK, DEF, HP, Shield, SPD, Dodge) | `ModuleDropAdminBlock.tsx:234` | number | no | no | Trọng số quay ngẫu nhiên module cộng nhóm chỉ số này | Trọng số {x} trên tổng quyết định tỉ lệ ra nhóm chỉ số này |
| Trọng số đặc tính × 4 (Hút máu, Chí mạng, Hồi SP, v.v.) | `ModuleDropAdminBlock.tsx:273` | number | no | no | Trọng số quay ngẫu nhiên module mang đặc tính kỹ thuật này | Trọng số {x} trên tổng quyết định tỉ lệ ra đặc tính này |

#### Section `shop-force-add` — Thêm nhanh trang bị vào Shop (`AdminPanel.tsx:2086-2165`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Slot / Mẫu đồ / Tier / Độ hiếm (4 ô chọn) | `AdminPanel.tsx:2096-2147` | select | no | - | Chọn vị trí, mẫu, bậc và độ hiếm của món đồ muốn ép thêm vào shop | - |

#### Section `supply-shop` — Chợ Vật tư & Chợ WP (`AdminPanel.tsx:2170-2251`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số loại tối thiểu | `AdminPanel.tsx:2219` | number | no | no | Số loại vật tư ít nhất xuất hiện trong shop Credit mỗi đợt | Mỗi đợt shop Credit bày ít nhất {x} loại vật tư |
| Số loại tối đa | `AdminPanel.tsx:2219` | number | no | no | Số loại vật tư nhiều nhất xuất hiện trong shop Credit mỗi đợt | Mỗi đợt shop Credit bày tối đa {x} loại vật tư |
| Số lượng tối thiểu / loại | `AdminPanel.tsx:2219` | number | no | no | Số lượng tồn kho ít nhất cho mỗi loại vật tư khi restock | Mỗi ô vật tư có ít nhất {x} bình |
| Số lượng tối đa / loại | `AdminPanel.tsx:2219` | number | no | no | Số lượng tồn kho nhiều nhất cho mỗi loại vật tư khi restock | Mỗi ô vật tư có tối đa {x} bình |
| Số lần làm mới tối đa | `AdminPanel.tsx:2235` | number | no | no | Số lượt bấm làm mới shop vật tư bằng CR tối đa mỗi chu kỳ | Người chơi làm mới shop vật tư tối đa {x} lần |
| Phí làm mới gốc | `AdminPanel.tsx:2235` | number | no | no | Chi phí CR ban đầu cho lần bấm làm mới shop vật tư đầu tiên | Bấm làm mới lần đầu tốn {x} CR |
| Hệ số chia giá WP | `AdminPanel.tsx:2235` | number | no | no | Số chia từ giá CR sang giá WP khi bán vật tư trong Chợ WP | Món giá 1.000 CR → quy đổi còn khoảng {1000/x} WP |
| Bậc tối thiểu chợ WP | `AdminPanel.tsx:2235` | number | no | no | Bậc vật tư nhỏ nhất (T1–T5) được phép xuất hiện trong Chợ WP | Chợ WP chỉ bán vật tư từ bậc T{x} trở lên |
| Trọng số trùng chợ WP | `AdminPanel.tsx:2235` | number | no | no | Trọng số ưu tiên giảm/tăng khả năng ra trùng loại vật tư ở Chợ WP | Trọng số {x} điều chỉnh độ lặp lại cùng loại trong Chợ WP |
| Số bản tối đa / loại chợ WP | `AdminPanel.tsx:2235` | number | no | no | Giới hạn số ô tối đa cho cùng 1 loại vật tư trong 1 đợt Chợ WP | Cùng 1 loại vật tư xuất hiện tối đa {x} ô trong Chợ WP |

#### Section `crate-shop` — Hòm tiếp tế trong Shop (`CrateShopAdminBlock.tsx:173-322`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tỉ lệ xuất hiện (%) (WP & Credit, 2 ô) | `CrateShopAdminBlock.tsx:177` | number | no | yes | Xác suất mỗi ô hàng trống xuất hiện Hòm tiếp tế khi restock | _Đã có_ (`exChance`) |
| Số ô tối đa (WP & Credit, 2 ô) | `CrateShopAdminBlock.tsx:205` | number | no | yes | Số ô hàng tối đa có thể quay ra Hòm tiếp tế trong mỗi đợt restock | _Đã có_ (`exSlots`) |
| Số hòm tối đa / ô (WP & Credit, 2 ô) | `CrateShopAdminBlock.tsx:231` | number | no | yes | Số lượng hòm ngẫu nhiên (1 đến tối đa) trên mỗi ô hòm xuất hiện | _Đã có_ (`exPerSlot`) |
| Giá mua (WP & Credit, 2 ô) | `CrateShopAdminBlock.tsx:257` | number | no | yes | Giá bán cố định cho 1 Hòm tiếp tế trên quầy WP hoặc quầy Credit | _Đã có_ (`exPriceWp` / `exPriceCredit`) |
| Bật giá động theo cấp (Credit) | `CrateShopAdminBlock.tsx:283` | toggle | no | - | Tự tính giá hòm Credit theo phần trăm giá trị ước tính ở cấp hiện tại | - |
| Tỉ lệ % giá trị hòm Credit | `CrateShopAdminBlock.tsx:297` | number | no | yes | Phần trăm nhân với giá trị kỳ vọng của hòm để ra giá bán Credit | _Đã có_ (`exPriceFactor`) |

#### Section `card-shop` — Chợ Thẻ kỹ năng & Rương thẻ (`CardShopAdminBlock.tsx:117-347`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bật bán thẻ kỹ năng bằng WP | `CardShopAdminBlock.tsx:117` | toggle | no | - | Bật quầy bán thẻ mở khóa kỹ năng bằng War Points trong Chợ WP | - |
| Tỉ lệ nền % (Chủ động & Nội tại, 2 ô) | `CardShopAdminBlock.tsx:165` | number | no | yes | Tỉ lệ xuất hiện cơ bản của thẻ kỹ năng mở khóa ở cấp 1 | _Đã có_ (`exBase`) |
| Giảm mỗi bậc % (Chủ động & Nội tại, 2 ô) | `CardShopAdminBlock.tsx:189` | number | no | yes | Mức giảm % tỉ lệ xuất hiện sau mỗi nấc cấp mở khóa kỹ năng | _Đã có_ (`exStep`) |
| Mỗi N cấp giảm 1 bậc (Chủ động & Nội tại, 2 ô) | `CardShopAdminBlock.tsx:217` | number | no | yes | Số cấp mở khóa kỹ năng tương ứng với 1 nấc giảm tỉ lệ | _Đã có_ (`exStepLevels`) |
| Tỉ lệ sàn % (Chủ động & Nội tại, 2 ô) | `CardShopAdminBlock.tsx:243` | number | no | yes | Tỉ lệ xuất hiện tối thiểu để thẻ cấp cao vẫn có cơ hội lên kệ | _Đã có_ (`exMin`) |
| Bật rương thẻ kỹ năng | `CardShopAdminBlock.tsx:280` | toggle | no | - | Cho phép xuất hiện rương mở ngẫu nhiên nhiều thẻ kỹ năng | - |
| Hệ số tỉ lệ rớt rương | `CardShopAdminBlock.tsx:306` | number | no | yes | Hệ số nhân tỉ lệ xuất hiện rương so với tỉ lệ nền của thẻ | _Đã có_ (`exChestChance`) |
| Hệ số giá rương WP | `CardShopAdminBlock.tsx:339` | number | no | yes | Hệ số nhân giá WP của rương so với tổng giá thẻ bên trong | _Đã có_ (`exChestPrice`) |

#### Section `buff-cards` — Thẻ Buff chiến thuật (`BuffCardsAdminBlock.tsx:129-394`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số trận hiệu lực / thẻ | `BuffCardsAdminBlock.tsx:129` | number | no | yes | Số trận chiến được hưởng buff mỗi khi kích hoạt 1 thẻ | _Đã có_ (`battlesPerCardEx`) |
| Cộng dồn tối đa (trận) | `BuffCardsAdminBlock.tsx:154` | number | no | yes | Tổng số trận buff tối đa có thể tích dồn cùng một loại thẻ | _Đã có_ (`maxStackBattlesEx`) |
| Hệ số giá WP thẻ buff | `BuffCardsAdminBlock.tsx:178` | number | no | yes | Hệ số nhân trực tiếp vào giá WP gốc của toàn bộ thẻ buff | _Đã có_ (`priceMultEx`) |
| Tỉ lệ T1 % / Giảm mỗi bậc % / Tỉ lệ sàn % (3 ô) | `BuffCardsAdminBlock.tsx:206-253` | number | no | yes | Tỉ lệ xuất hiện thẻ buff T1, mức giảm theo bậc và tỉ lệ tối thiểu | _Đã có_ (`shopRateEx`) |
| Bảng % chỉ số × 36 ô (7 loại buff × các bậc) | `BuffCardsAdminBlock.tsx:307` | number | no | yes | Phần trăm tăng chỉ số (hoặc +EXP) của thẻ buff bậc tương ứng | _Đã có_ (`+pctVal%`) |
| Bảng giá gốc WP × 36 ô (7 loại buff × các bậc) | `BuffCardsAdminBlock.tsx:326` | number | no | yes | Giá WP gốc trước khi nhân hệ số của thẻ buff bậc tương ứng | _Đã có_ (`tableExample`) |
| Tặng thử: Chọn thẻ buff (select) | `BuffCardsAdminBlock.tsx:363` | select | no | - | Chọn loại thẻ buff và bậc muốn cấp thử vào túi người chơi | - |
| Tặng thử: Số lượng | `BuffCardsAdminBlock.tsx:382` | number | no | yes | Số lượng thẻ buff cấp thêm ngay vào túi khi bấm Tặng thẻ | _Đã có_ (`×{giftQty}`) |

#### Section `card-tiers-medals` — Phân bậc thẻ, Huy chương & Lương tháng (`CardTiersMedalsAdminBlock.tsx:209-676`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Thẻ EXP: Giá trị EXP × 5 bậc (T1–T5) | `CardTiersMedalsAdminBlock.tsx:209` | number | no | yes | Lượng EXP nhận được khi dùng Thẻ EXP bậc T1–T5 | _Đã có_ (`expTierEx`) |
| Thẻ EXP: Cấp tối đa × 5 bậc (T1–T5) | `CardTiersMedalsAdminBlock.tsx:233` | number | no | yes | Giới hạn cấp Gear tối đa còn được hưởng trọn thẻ EXP bậc này | _Đã có_ (`expTierEx`) |
| Thẻ Credit: Giá trị CR × 5 bậc (T1–T5) | `CardTiersMedalsAdminBlock.tsx:257` | number | no | yes | Lượng Credit nhận được khi dùng Thẻ Credit bậc T1–T5 | _Đã có_ (`creditTierEx`) |
| Tỉ lệ thừa preview (%) | `CardTiersMedalsAdminBlock.tsx:285` | number | no | yes | Ngưỡng cảnh báo lãng phí EXP khi dùng thẻ sắp vượt cấp | _Đã có_ (`previewWastePctEx`) |
| Hiện tổng kết tháng | `CardTiersMedalsAdminBlock.tsx:302` | toggle | no | yes | Bật/tắt bảng báo cáo thu nhập WP & huy chương mỗi đầu tháng mới | _Đã có_ (`showMonthReportEx`) |
| Huy chương: WP quy đổi × 5 bậc (T1–T5) | `CardTiersMedalsAdminBlock.tsx:353` | number | no | yes | Số War Points nhận được khi đổi Huy chương bậc T1–T5 | _Đã có_ (`medalWpEx`) |
| Huy chương: Trọng số chợ đen × 5 bậc (T1–T5) | `CardTiersMedalsAdminBlock.tsx:374` | number | no | yes | Trọng số xuất hiện Huy chương bậc này khi quầy chợ đen mở bán | _Đã có_ (`bmWeightEx`) |
| Tỉ lệ chợ đen % / Giá Credit mỗi 1 WP (2 ô) | `CardTiersMedalsAdminBlock.tsx:402,425` | number | no | yes | Xác suất ra Huy chương ở chợ đen và đơn giá CR cho mỗi 1 WP | _Đã có_ (`bmRatePctEx`/`bmCreditPerWpEx`) |
| Lương tháng: Base WP / +WP mỗi căn cứ / Hệ số gốc / Bước % / Mỗi % (5 ô) | `CardTiersMedalsAdminBlock.tsx:501` | number | no | yes | Thông số công thức tính lương WP hằng tháng theo số căn cứ giữ | _Đã có_ (`salary620Ex`) |
| Rớt huy chương tháng: Căn cứ chính Min/Max & Phụ Min/BaseMax/Step (5 ô) | `CardTiersMedalsAdminBlock.tsx:532-631` | number | no | yes | Số lượng huy chương thưởng mỗi tháng từ căn cứ chính và căn cứ phụ | _Đã có_ (`homeMedalEx`/`medalMonthlyEx`) |
| Mở khóa T3 / T4 / T5: % chiếm & Số căn cứ (6 ô) | `CardTiersMedalsAdminBlock.tsx:655,666` | number | no | yes | Ngưỡng % bản đồ hoặc số căn cứ cần chiếm để mở rớt huy chương T3–T5 | _Đã có_ (`tierUnlockEx`) |

#### Section `vouchers` — Voucher Credit & EXP (`VoucherAdminBlock.tsx:177-555`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Credit mỗi 1 WP / EXP mỗi 1 WP (2 ô) | `VoucherAdminBlock.tsx:177,204` | number | yes | yes | _Đã có_ (`*.desc`) | _Đã có_ (`*.example`) |
| Chế độ trọng số | `VoucherAdminBlock.tsx:231` | select | yes | - | _Đã có_ (`modeTierDecayDesc`/`modePerTypeDesc`) | - |
| Trọng số gốc / Giảm theo bậc (%) / Số loại mỗi đợt (3 ô) | `VoucherAdminBlock.tsx:263,294,326` | number | yes | yes | _Đã có_ (`*.desc`) | _Đã có_ (`*.example`) |
| Tạo voucher mới: Loại | `VoucherAdminBlock.tsx:364` | select | no | - | Chọn loại voucher mới sẽ quy đổi sang Credit hay EXP | - |
| Tạo voucher mới: Mệnh giá / Trọng số / Tồn kho tối đa (3 ô) | `VoucherAdminBlock.tsx:379,400,423` | number | no | yes | Mệnh giá nhận được, trọng số quay và tồn kho tối đa mỗi đợt | _Đã có_ (`create*Example`) |
| Bảng voucher: Trọng số (lặp từng voucher) | `VoucherAdminBlock.tsx:530` | number | no | yes | Trọng số quay xuất hiện của voucher này trong Chợ WP (0 = tắt) | _Đã có_ (cột `{chancePct}%`) |
| Bảng voucher: Tồn kho tối đa (lặp từng voucher) | `VoucherAdminBlock.tsx:544` | number | no | no | Số lượng voucher này tối đa có thể mua trong 1 đợt restock | Mỗi đợt restock bày bán tối đa {x} voucher này |

### Tab: `display` (Hiển thị & Hiệu ứng)
_Files: `src/components/AdminPanel.tsx:3881-4725`, `src/components/admin/FrameFxAdminBlock.tsx:194-308`_

#### Section `frame-fx` — Hiệu ứng khung tàu (`FrameFxAdminBlock.tsx:194-308`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Chế độ hiệu ứng khung vừa (5 thẻ chọn) | `FrameFxAdminBlock.tsx:201` | select | yes | - | _Đã có_ (mô tả dưới mỗi thẻ `mode.*.desc`) | - |
| Chế độ hiệu ứng khung lớn (5 thẻ chọn) | `FrameFxAdminBlock.tsx:201` | select | yes | - | _Đã có_ (mô tả dưới mỗi thẻ `mode.*.desc`) | - |
| Giới hạn số khung có hiệu ứng cùng lúc | `FrameFxAdminBlock.tsx:281` | number | no | yes | Số khung tàu tối đa được phát hiệu ứng cùng một nhịp trong trận | _Đã có_ (`maxTotalExample`) |

#### Section `card-popup` — Popup thẻ & Radar (`AdminPanel.tsx:3899-4455`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Độ trễ giữa các popup (ms) | `AdminPanel.tsx:3924` | number | no | no | Khoảng chờ (mili-giây) giữa 2 popup số sát thương/hồi phục liên tiếp | 2 popup ra cùng nhịp sẽ bay cách nhau {x} ms |
| Thời gian bay (ms) | `AdminPanel.tsx:3944` | number | no | no | Tổng thời gian (mili-giây) mỗi popup bay từ lúc hiện tới khi biến mất | Mỗi popup tồn tại trên màn hình trong {x} ms |
| Số popup tối đa cùng lúc | `AdminPanel.tsx:3964` | number | no | no | Số popup được phép hiển thị đồng thời trên một khung tàu | Hiện cùng lúc tối đa {x} popup trên 1 khung tàu |
| Chiều rộng vùng popup (%) | `AdminPanel.tsx:355` | number | no | no | Tỉ lệ chiều rộng vùng phát popup so với khung thẻ tàu | Khung rộng 200px → vùng popup rộng {2x}px |
| Chiều cao vùng popup (%) | `AdminPanel.tsx:355` | number | no | no | Tỉ lệ chiều cao vùng phát popup so với khung thẻ tàu | Khung cao 100px → vùng popup cao {x}px |
| Tỉ lệ kích thước lúc đầu (%) | `AdminPanel.tsx:4007` | number | no | yes | Kích thước ban đầu của popup so với cỡ chữ chuẩn khi vừa xuất hiện | _Đã có_ (`cardPopupScaleExample`) |
| Tỉ lệ kích thước lúc cuối (%) | `AdminPanel.tsx:4039` | number | no | yes | Kích thước popup ở cuối quãng bay trước khi mờ dần | _Đã có_ (`cardPopupScaleExample`) |
| Chia làn popup theo loại | `AdminPanel.tsx:4071` | toggle | no | yes | Tách popup mất/hồi HP, Khiên, Buff và Debuff sang các vùng cố định riêng | _Đã có_ (`cardPopupLanesExample`) |
| Hướng bay popup (`out` / `in`, 2 nút chọn) | `AdminPanel.tsx:4140,4162` | toggle | yes | - | _Đã có_ (`FlightDirOutHint`/`InHint` + ví dụ) | - |
| Vị trí vùng từng loại popup × 6 (Mất/Hồi HP, Khiên, Buff, Debuff) | `AdminPanel.tsx:4212` | select | no | yes | Chọn ô vùng cố định trên thẻ tàu nơi loại popup này xuất hiện | _Đã có_ (`cardPopupLaneTableExample`) |
| Cỡ chữ nhỏ nhất (px) | `AdminPanel.tsx:4251` | number | no | yes | Cỡ chữ (px) tối thiểu của popup khi thẻ tàu bị thu hẹp | _Đã có_ (`cardPopupFontMinExample`) |
| Cỡ chữ chuẩn (px) | `AdminPanel.tsx:4285` | number | no | yes | Cỡ chữ (px) mặc định của popup trên khung kích thước bình thường | _Đã có_ (`cardPopupFontNormalExample`) |
| Cỡ chữ lớn nhất (px) | `AdminPanel.tsx:4319` | number | no | yes | Cỡ chữ (px) tối đa cho các popup đòn chí mạng hoặc số lớn | _Đã có_ (`cardPopupFontMaxExample`) |
| Radar popup: Tỉ lệ đầu (%) | `AdminPanel.tsx:4366` | number | no | no | Kích thước (%) ban đầu của số popup trên lưới radar 2D khi vừa hiện | Cỡ chữ gốc 14px → vừa hiện trên radar cỡ {14x/100}px |
| Radar popup: Tỉ lệ nhỏ (%) | `AdminPanel.tsx:4388` | number | no | no | Kích thước (%) cuối của số popup trên radar ở trận quy mô lớn | Chữ gốc 14px → khi trận đông co còn {14x/100}px |
| Radar popup: Tỉ lệ lớn (%) | `AdminPanel.tsx:4410` | number | no | no | Kích thước (%) cuối của số popup trên radar ở trận ít tàu | Chữ gốc 14px → khi trận vắng phóng thành {14x/100}px |
| Radar popup: Số tàu ngưỡng lớn | `AdminPanel.tsx:4432` | number | no | no | Tổng số tàu tối đa để radar dùng tỉ lệ lớn; vượt quá sẽ dùng tỉ lệ nhỏ | Trận từ {x} tàu trở xuống dùng chữ popup cỡ lớn |

#### Section `card-frames` — Số khung mỗi hàng (`AdminPanel.tsx:4459-4493`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số khung mỗi hàng (Desktop) | `AdminPanel.tsx:496` | number | no | yes | Số khung thẻ tàu xếp trên 1 hàng ở màn hình máy tính | _Đã có_ (`cardFramesPerRowExample`) |
| Số khung mỗi hàng (Điện thoại) | `AdminPanel.tsx:496` | number | no | yes | Số khung thẻ tàu xếp trên 1 hàng ở màn hình điện thoại | _Đã có_ (`cardFramesPerRowExample`) |

#### Section `status-defaults` — Hiển thị trạng thái mặc định (`AdminPanel.tsx:4497-4674`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Bố cục nhãn trạng thái | `AdminPanel.tsx:4556` | select | yes | - | _Đã có_ (`fieldDesc.statusBadgeLayout`) | - |
| Số hàng trạng thái (Điện thoại / Desktop / Tàu ta Phone / Tàu ta Desktop — 4 ô) | `AdminPanel.tsx:4578-4668` | number | yes | no | _Đã có_ (`fieldDesc.status*Rows`) | Hiển thị tối đa {x} hàng badge trạng thái trước khi ẩn gọn |

#### Section `log-rounds` — Nhật ký chiến đấu (`AdminPanel.tsx:4677-4690`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Số hiệp gần nhất mở sẵn | `AdminPanel.tsx:408` | number | no | yes | Số vòng đấu mới nhất tự động mở rộng trong nhật ký chiến đấu | _Đã có_ (`logExpandedRecentRoundsExample`) |

#### Section `notice-banner` — Banner thông báo (`AdminPanel.tsx:4694-4724`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Thời gian tự đóng banner (giây) | `AdminPanel.tsx:4707` | number | yes | no | _Đã có_ (`fieldDesc.noticeDurationSec`) | Banner tự ẩn sau {x} giây (đặt 0 = tự đóng tắt) |

### Tab: `formation` (Đội hình)
_Files: `src/components/AdminPanel.tsx:5196-5569`_

#### Section `formation-capacities` — Sức chứa & Tối thiểu hàng (`AdminPanel.tsx:5205-5447`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Tối đa mỗi hàng × 3 hàng (Tiền tuyến / Trung tuyến / Hậu tuyến) | `AdminPanel.tsx:5263` | number | no | yes | Số tàu tối đa được xếp vào hàng này trong đội hình chiến đấu | _Đã có_ (`formationRowMaxExample`) |
| Tối thiểu mỗi hàng × 3 hàng (Tiền tuyến / Trung tuyến / Hậu tuyến) | `AdminPanel.tsx:5317` | number | no | yes | Số tàu ít nhất bắt buộc có ở hàng này trước khi tự động điền hàng khác | _Đã có_ (`formationRowMinExample`) |
| Tối đa đơn vị mỗi phe | `AdminPanel.tsx:5377` | number | yes | yes | _Đã có_ (`fieldDesc.formationMaxPerSide`) | _Đã có_ (`formationMaxPerSideExample`) |

#### Section `formation-modifiers` — Hiệu chỉnh chỉ số theo hàng (`AdminPanel.tsx:5450-5568`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Phòng thủ (%) × 3 hàng (Tiền / Trung / Hậu) | `AdminPanel.tsx:5511` | number | no | no | Phần trăm cộng/trừ chỉ số Phòng thủ cho tàu đứng ở hàng này | DEF gốc 100 ở hàng này thành {100 + x} |
| Sát thương (%) × 3 hàng (Tiền / Trung / Hậu) | `AdminPanel.tsx:5529` | number | no | no | Phần trăm cộng/trừ sát thương đòn đánh của tàu đứng ở hàng này | Đòn đánh 1.000 ST ở hàng này thành {1000 + 10x} ST |
| Sát thương tầm xa (%) × 3 hàng (Tiền / Trung / Hậu) | `AdminPanel.tsx:5547` | number | no | no | Phần trăm cộng/trừ sát thương nhận vào từ chiêu tầm xa ở hàng này | Nhận 1.000 ST tầm xa ở hàng này thành {1000 + 10x} ST |

### Tab: `system` (Hệ thống & Kiểm thử)
_Files: `src/components/AdminPanel.tsx:5572-5886`, `src/components/admin/SupplyGiveAdminBlock.tsx:65-97`, `src/components/admin/ContentSourceAdminBlock.tsx:439-507`_

#### Section `cheats` — Công tắc hỗ trợ kiểm thử (`AdminPanel.tsx:5581-5618`)
- **4/4 ô (`God Mode`, `Một kích hạ gục`, `Luôn thắng`, `Ép gặp Boss`) đã có đủ E** (`fieldDesc.godMode`..`forceBoss`, bỏ qua ở mục 3).

#### Section `live-battle` — Điều khiển trận đang đánh (`AdminPanel.tsx:5621-5674`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Nhảy đến vòng | `AdminPanel.tsx:5632` | number | yes | no | _Đã có_ (`fieldDesc.liveSkipRound`) | Bấm Bỏ qua → trận đấu tua nhanh tới Vòng {x} |

#### Section `supply-give-test` — Cấp nhanh vật tư (`SupplyGiveAdminBlock.tsx:65-97`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Chọn vật phẩm | `SupplyGiveAdminBlock.tsx:65` | select | no | - | Chọn loại Hòm vật tư hoặc bình vật tư muốn cấp thẳng vào túi | - |
| Số lượng | `SupplyGiveAdminBlock.tsx:89` | number | no | yes | Số lượng vật tư cấp thêm mỗi lần bấm nút Cấp | _Đã có_ (`qtyEx`) |

#### Section `system-i18n` — Khóa i18n (`AdminPanel.tsx:5689-5715`)
- **1/1 ô (`Hiện key i18n gốc`) đã có đủ E** (`fieldDesc.systemRawI18n`, bỏ qua ở mục 3).

#### Section `system-save` — Xuất/Nhập dữ liệu lưu (`AdminPanel.tsx:5718-5786`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Khung dán JSON save để nhập | `AdminPanel.tsx:5746` | text | no | - | Dán chuỗi JSON dữ liệu lưu đã xuất trước đó rồi bấm Nhập save để khôi phục | - |

#### Section `system-errors` — Nhật ký lỗi (`AdminPanel.tsx:5789-5830`)
- **0 ô nhập liệu** (chỉ xem và xóa danh sách lỗi).

#### Section `system-inspector` — Trình xem trạng thái (`AdminPanel.tsx:5833-5874`)
- **0 ô nhập liệu** (chỉ mở/đóng JSON inspector).

#### Section `contentSource` — Nguồn nội dung Thư viện (`ContentSourceAdminBlock.tsx:439-507`)
| Input label | File:Line | Kind | E | L | Proposed explanation (<=110 chars) | Proposed live example |
|---|---|---|---|---|---|---|
| Nguồn kênh (`Tự động` / `Thử nghiệm` / `Phiên bản cụ thể`, 3 radio) | `ContentSourceAdminBlock.tsx:440,455,471` | toggle | no | yes | Chọn lấy dữ liệu Thư viện từ kênh ổn định, bản thử nghiệm hay tag cố định | _Đã có_ (`contentSource.liveExample`) |
| Chọn phiên bản cụ thể (tag) | `ContentSourceAdminBlock.tsx:485` | select | no | yes | Chọn mã phát hành cụ thể khi khóa Thư viện về một phiên bản cố định | _Đã có_ (`contentSource.liveExample`) |

---

## 3. Các mục đã có giải thích đầy đủ (bỏ qua) — Sections where the explanation is already fine (skip)

- **`nation-inbox-auto`** (`NationAdminBlocks.tsx:1007-1129`) — 4/4 ô đều có đủ giải thích E và ví dụ L (hoặc `-` với toggle/select).
- **`nation-inbox-risk`** (`NationAdminBlocks.tsx:1132-1282`) — 5/5 ô đều có đủ giải thích E và ví dụ L.
- **`nation-withdraw`** (`NationAdminBlocks.tsx:1284-1370`) — 4/4 ô đều có đủ giải thích E và ví dụ L.
- **`nation-enemy-doctrines`** (`NationAdminBlocks.tsx:2020-2139`) — 20/20 ô (4 học thuyết × 5 ô) đều có đủ giải thích E.
- **`baselife-population`** (`BaseLifeAdminBlocks.tsx:530-727`) — 8/8 ô đều có đủ giải thích E và ví dụ L.
- **`baselife-clashes`** (`BaseLifeAdminBlocks.tsx:1191-1474`) — 10/10 ô đều có đủ giải thích E và ví dụ L.
- **`baselife-garrison`** (`BaseLifeAdminBlocks.tsx:1476-1752`) — 11/11 ô đều có đủ giải thích E và ví dụ L.
- **`baselife-chivien`** (`BaseLifeAdminBlocks.tsx:1754-1962`) — 5/5 ô đều có đủ giải thích E và ví dụ L.
- **`baselife-supply`** (`BaseLifeAdminBlocks.tsx:1964-2132`) — 5/5 ô đều có đủ giải thích E và ví dụ L.
- **`baselife-economy`** (`BaseLifeAdminBlocks.tsx:2134-2197`) — 12/12 ô đều có đủ giải thích E và ví dụ L.
- **`battle-penalty`** (`BattlePenaltyAdminBlock.tsx:260-409`) — 14/14 ô đều có đủ giải thích E và ví dụ L.
- **`campaign-bases`** (`AdminPanel.tsx:4845-4856`) — 1/1 ô (`Bỏ qua luật tiền tuyến`) có đủ giải thích E.
- **`active-slots`** (`AdminPanel.tsx:2448-2554`) — 3/3 ô (`Khởi đầu`, `Mỗi N cấp`, `Tối đa`) đều có đủ giải thích E và ví dụ L.
- **`skill-limits`** (`AdminPanel.tsx:2705-2805`) — 3/3 ô (`Cấp tối đa`, `Tỉ lệ nội tại sau Lv.5`, `Trần hồi %`) đều có đủ giải thích E và ví dụ L.
- **`starter-general`** (`AdminPanel.tsx:1575-1630`) — 1/1 ô (`Bật trang bị khởi đầu`) có đủ giải thích E.
- **`cheats`** (`AdminPanel.tsx:5581-5618`) — 4/4 ô (`God Mode`, `Một kích hạ gục`, `Luôn thắng`, `Ép gặp Boss`) đều có đủ giải thích E.
- **`system-i18n`** (`AdminPanel.tsx:5689-5715`) — 1/1 ô (`Hiện key i18n gốc`) có đủ giải thích E.
