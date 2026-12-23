# CLEAN-FIX-1 Report
Docs deleted (`docs/tasks`): before 183, after 11, deleted 172 (kept only `CMDR-2a1.*`, `CMDR-1d3.*`, `CMDR-1d.*`, `CLEAN-FIX-1.*`).
Fixed `commandFleetTabBr21.test.tsx` (a): filter 10 regular fleets vs 15 total (5 starter commander fleets); assert admiral/specialty only when `admiralId` is set (5 free legendary admirals).
Fixed `baseUi2b.test.tsx`: (3) `Ta 6 ·` (1 player + 5 starter escort GEAR from CMDR-1c); (5) `building-empty-add-btn-0` (`khu_dan_cu` is a no-slot building).
Fixed `nat4.test.ts`: added `makeAllOffNationConfig()` after SWITCHES-ON-1; (1) all-off determinism + no subsidy/withdraw ledger rows; (3) `reservePct = 50` so `councilAmount` + +50% frontline bonus stays below deficit.
Fixed `nat5.test.ts`: added `makeAllOffNationConfig()`; (1) all-off determinism + 5 effect rows on `tong_dong_vien`; (2) isolate allied policies; (4)-(5) `postureSlots = 0` for domestic council tests + updated news string.
Checks: 4/4 test files (19/19 tests) PASS, `npx tsc --noEmit` exit 0; no game code edited; `CURRENT_SAVE_VERSION` stays 16. Real bugs found: none.
NOT checked in a real browser
