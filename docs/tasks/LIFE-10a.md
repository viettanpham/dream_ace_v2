# TASK LIFE-10a — Admin tab "Căn cứ" (part 1): switches, tiers, population, security bands, clashes, update settings

Model: Hydrogen.

## STEP A
- Save this task specification to `docs/tasks/LIFE-10a.md`, checklist `docs/tasks/LIFE-10a.progress.md`, tick items one by one, write & print `docs/tasks/LIFE-10a.report.md` (<= 12 lines: items done, files changed, one test line, where each new rule lives [file + symbol], last line `"NOT checked in a real browser"`).
- `CURRENT_SAVE_VERSION` stays as it is now (do not bump). Do NOT enable Firebase.
- All base-life settings live in `adminConfig.baseLife`; every feature switch defaults OFF and with all switches OFF the game behaves exactly as today.

## ITEM 1 — New tab & 4 groups
- New tab `'baselife'` `"Căn cứ"` (icon `Castle`, teal color `#2dd4bf` in `src/data/adminTheme.json` `tabs`) placed right after `'campaign'` (`type AdminTab`, `tabs` array, tab body in `src/components/AdminPanel.tsx`, `ADMIN_TAB_META`, i18n `admin.tab.baselife`).
- Add 4 groups + colors to `src/data/adminTheme.json` `groups`, `ADMIN_GROUPS`, and i18n `admin.group.*`:
  - `"Công tắc & cập nhật"`
  - `"Cấp căn cứ"`
  - `"Dân cư"`
  - `"An ninh & giao tranh"`

## ITEM 2 — 5 collapsed `<AdminSection>` blocks
Wrapped in `src/components/AdminPanel.tsx` inside `<AdminGroup>`s, implemented in `src/components/admin/BaseLifeAdminBlocks.tsx`, each with `ADMIN_SECTION_META` entry (`icon`, `group`, `tab`, `titleKey`, `descKey`):
- (a) **Công tắc tổng**: 1 switch per feature (`life`, `security`, `clashes`, `garrison`, `chiVien`, `economy`, `buildings`, `missions`, `traits`) each with 1 plain line (`"Tắt = game như hiện tại"`), `updateEveryDays` as 2 buttons (`"Mỗi 1 ngày"` / `"Mỗi 3 ngày"`), `maxCatchUpDays`, `newsSize`.
- (b) **Cấp căn cứ**: 5-row table (`nameVi`, `slots`, `garrisonStart`, `garrisonCap`, `popCap`, `incomeMultPct`, `siegeHpMultPct`) + `startTierByType` selects (`outpost`, `relay`, `colony`, `shipyard`, `fortress`, `capital`); dynamic live example (`"Cấp 3 Căn cứ: 4 ô công trình, 6/8 GEAR, 12.000 dân"`).
- (c) **Dân cư**: `population` fields (`birthPctPerDay`, `deathPctPerDay`, `migrationPctPerDay`, `raidLossPct`, `crewPerGear`, `startPopPct`) + dynamic live example (`"12.000 dân, an toàn, đủ tiếp tế: ~+0,6%/ngày (~+72 người)"`).
- (d) **An ninh**: 8-row band table (`labelVi`, `min`, `colorHex`, `allyShips`, `enemyShipPct`, `enemyGear`) + drift fields (`enemyCapitalLabelVi`, `ourCapitalScore`, `perHostileNeighbour`, `strongNeighbourMult`, `calmPerGarrisonGear`, `supplyGoodAt`, `supplyGoodCalm`, `supplyBadBelow`, `supplyBadStress`) + 7 `jumps` fields (`lostBattle`, `unansweredRaid`, `wonDefend`, `patrolWin`, `supplyDelivered`, `skirmishWon`, `skirmishLost`) + dynamic live example (`"Căn cứ giáp 2 căn cứ địch, 4 GEAR đồn trú, tiếp tế 80: +6 −2 −2 = +2 điểm/lần cập nhật"`).
- (e) **Giao tranh**: `clashes` fields (`minBandKey`, `clashChanceAtMaxPct`, `raidBandKey`, `raidRatioPct`, `raidMin`, `raidMax`, `musterDays`, `skirmishesPerUpdate`, `skirmishSiegeShieldDmg`, `skirmishSiegeHpDmg`) + dynamic live example (`"12 cặp giáp nhau x 25% = tối đa 3 đợt tập kích cần anh; tập kết 2 ngày"`).
- Only edit fields that exist in `src/engine/baseLifeConfig.ts` today; garrison/chiVien/supply/economy/buildings/traits detail blocks belong to LIFE-10b, NOT here.

## ITEM 3 — Reset & persistence
- `"Khôi phục mặc định"` button per section; all writes via `adminUpdateConfig({ baseLife: sanitizeBaseLifeConfig(...) })`.

## TESTS (3) in `src/components/__tests__/life10a.test.tsx`
1. `'baselife'` tab exists with the 4 groups.
2. Toggling a switch writes `baseLife.switches`.
3. Editing band 3 `min` re-sorts and keeps 8 rows.

## HARD LIMITS
- Other tabs unchanged; no horizontal overflow at 360px (tables scroll inside `overflow-x-auto` boxes); Admin search finds `"An ninh"` and `"Dân cư"`; no runtime/battle change; `CURRENT_SAVE_VERSION` unchanged; do NOT touch `src/utils/battleVfx.ts` or `BattleVfxOverlay.tsx`; do NOT enable Firebase.
