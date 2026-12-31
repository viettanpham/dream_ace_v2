TASK LOAD-FIX-1 (Model: NEON)

STEP A - RESUME PROTOCOL. Create docs/tasks/LOAD-FIX-1.md (copy of this task) and docs/tasks/LOAD-FIX-1.progress.md first, update after every ITEM, write docs/tasks/LOAD-FIX-1.report.md at the end.

TOKEN SAVING: read docs/CODEMAP.md first, open only the files you need, do not reformat files.

RULES: no balance or rule change, save version stays 16, strings in vi.ts + en.ts, no emoji, no meaning by colour alone, phone buttons >= 44px, no overflow at 360px, no AI/Claude lines in commits.

BACKGROUND (measured): pressing "Tiếp tục chiến dịch" mounts WorldClockTicker, whose first tickWorldClock() simulates all days missed while the game was closed (up to maxCatchUpDays 90) in one blocking call. On a 6-base world that is about 3.3 s, more on a bigger world. About two thirds of it is sanitizeBaseLifeConfig -> sanitizeBaseBuildingCatalog cleaning the same config object again and again.

ITEM 1 - Cache the config cleaning. sanitizeBaseLifeConfig(raw): keep results in a WeakMap keyed by the raw object, and also map the result to itself, so an already clean config returns at once. Do the same for the other config sanitizers that a profile of tickWorldClock shows being repeated (nation, fleets, admirals and similar). STEP 0: check that no caller mutates a raw or returned config in place; where one does (Admin forms), give it its own clone. Results must be deep-equal to before.

ITEM 2 - Catch up without freezing. When the missed time is more than 5 world days, run it in small steps (about 3 days each, fewer if a step takes over 50 ms) and give the browser a frame between steps. Total days, the 90-day cap, month ticks and maxMonthsPerTick must give the same totals as today; no day may be counted twice or lost if the player opens a battle, exports the save or closes the tab in the middle (lastTickAt / worldDay always describe what was really simulated). Only one catch-up may run at a time. Normal 5-second ticks stay as they are.

ITEM 3 - Loading screen with a flying ship. Pressing "Tiếp tục chiến dịch" shows a full-screen loading scene at once (first paint within 100 ms), and the catch-up of ITEM 2 runs behind it:
- The player's active GEAR (existing FighterSvg, same class) flies in the middle over a moving star field, engine trail behind it, gentle up and down drift. When loading ends it accelerates out of the screen and the map appears.
- Under it: the text "Đang cập nhật thế giới: còn N ngày" with a real progress bar (days done / days to do). If there is nothing to catch up: "Đang vào chiến dịch".
- It stays at least 0.7 s so it does not flash, and never longer than the real work plus the 0.4 s exit.
- Animate only transform and opacity with CSS, so it keeps moving while the engine works. With prefers-reduced-motion or the game's performance mode: still ship, only the progress bar moves.
- If the catch-up throws an error, close the scene, enter the map and log the error; the player is never stuck here.
- "Bắt đầu chiến dịch" (new game) uses the same scene with "Đang vào chiến dịch".
- When the player comes back to an open tab after a long time, do not use the full scene: show one small line at the top "Đang cập nhật thế giới: còn N ngày", the game stays usable.

ITEM 4 - Loan letter that can never be approved. createInboxItem kind 'cmdr_help' is created with an empty fleetId when no fleet is free (noFreeFleet, border fallback in fleetSupport.ts). The card still shows "Số GEAR cho mượn" and the approve buttons, and approving always answers "Không tìm thấy yêu cầu". For a letter without a valid Commander fleet (never had one, or the fleet no longer exists): hide the stepper and both approve buttons; show "Chưa có hạm nào được chọn" with a button "Chọn hạm gửi đi" that opens the existing task force dispatch screen with this base and mission filled in, plus "Từ chối". When the player dispatches fleets from there, the letter closes as approved. The auto-approve and expiry rules do not change.

ITEM 5 - Small leftovers.
- Processed letters show raw kinds such as "Council op". Add vi / en labels command.inbox.kind.* for every NationInboxKind and a test that every kind has both.
- Title screen on phone: the button "Xuất / Nhập Save" at the top is squeezed into 3 lines and cut at the top edge. Make the top row fit at 360px (icon buttons with aria-label where needed).
- Two tests broken by the new shop rows: src/engine/__tests__/cardShopCard2.test.tsx test 4 and src/engine/__tests__/cratePrice1.test.tsx test 2 look for the old cards. Update their selectors to the new rows, do not weaken assertions.

TESTS: src/engine/__tests__/loadFix1.test.ts (same config object returns the cached result and equals the uncached one; stepped catch-up equals the same number of days and months; stopping in the middle counts no day twice; letter without a fleet) and src/components/__tests__/loadFix1Ui.test.tsx (loading scene appears on press, shows days left, ends on the map, also ends after an error; letter card without a fleet). Run the related world clock, base life, inbox, commander loan and title tests.
KNOWN BASELINE, already failing before this task, leave them: worldClockH1a2 2, worldClockUi2 1, life7a 1, life8b 1, life9 1, cmdr1a 1, configLoader 2, levelFloor2 1, supplyCrateShopSupGenB 3, eventsMonthB 2, eventsMonthC 4, eventsMonthD 3.

CHECKS: npx tsc --noEmit; related test files with --reporter=dot; no full suite, no production build.

REPORT: per ITEM DONE / NOT DONE, time of tickWorldClock for 30 days before and after, files changed, what was NOT checked in a real browser.
