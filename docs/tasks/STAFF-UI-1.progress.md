# STAFF-UI-1 Progress

- [x] STEP A — Save prompt verbatim, initialize checklist, read CODEMAP
- [x] STEP 0 — Read-only analysis: (1) CommandStaffTab loops `pilot.managers.byId` into `activeItems` (`active`/`transfer`) & `reserveItems` (`reserve`), rendering `command.staff.stationedAt` inside `renderCard` (`staff-status-{id}`); (2) `groupBasesByHops` in `baseListGroups.ts` runs BFS from `homeIds`, `neighbours` is already exported in `src/engine/frontline.ts`, and `MapView.tsx:3138-3150` uses capital allied nodes (else all allied nodes) as `homeIds`; (3) `MapView` keeps `zoom`/`pan` in local `useState`, and `selectSector` does not pan/center desktop map (only `computeInitialPhoneMapView` centers on initial phone mount).
- [x] ITEM 1 — Build allied base hop data (`groupBasesByHops`, `getBaseManagerSeats`, stationed active vs reserve, Tuyến khác)
- [x] ITEM 2 — New "Đang bổ nhiệm" grouped collapsible layout + base rows + reserve group
- [x] ITEM 3 — Collapsible state + "Thu gọn tất cả / Mở rộng tất cả" toggle (`aria-expanded`, `min-h-[44px]`)
- [x] ITEM 4 — Clickable base name link in manager cards + map center/zoom focus mechanism
- [x] ITEM 5 — Add new i18n keys (`vi.ts` + `en.ts`), keep old keys
- [x] TESTS — Write/run 4 tests (hop groups, base seats/0 managers, collapse/expand all, base link click)
- [x] FINAL — Related tests (`--reporter=dot`), `npx tsc --noEmit`, append `docs/CODEMAP.md`, write & print report
