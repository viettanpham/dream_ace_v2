TASK UI-MAP-BASE (Model: Helium)

STEP A - RESUME PROTOCOL. Create docs/tasks/UI-MAP-BASE.md (copy of this task) and docs/tasks/UI-MAP-BASE.progress.md first, update after every ITEM, write docs/tasks/UI-MAP-BASE.report.md at the end.

TOKEN SAVING: read docs/CODEMAP.md first. Main file: src/components/MapView.tsx (search "map-briefing-options", "map-deploy-btn", "map-option-"); also MusterDialog.tsx. Do not reformat files.

RULES: same as docs/tasks/UI-FRAME-1.md (UI only, no engine or balance change, save version stays 16, strings in vi.ts + en.ts, no emoji, no meaning by colour alone, no right-hand info column, phone buttons >= 44px, no overflow at 360px, keep existing data-testid values unless stated here, no AI/Claude lines in commits).

GOAL: the base dialog (map-detail-panel) shows a launch button in every battle row, auto buttons, and one more launch button in the footer. Make it: one line per battle, pick a line, ONE launch button at the bottom.

ITEM 1 - Battle rows. In "map-briefing-options" each allowed battle is one selectable row (radio behaviour with a filled/empty radio mark, keyboard usable, keeps data-testid map-option-row-<kind>). Line 1: icon + battle name. Line 2: "Ta X · Địch Y · Lv a-b" (+ BOSS tag when boss). No button inside the row. Exactly one row is selected: by default the pickDefaultBattle kind; the selection resets when another base is opened, and falls back to the default if the selected battle disappears. Two rows of the same kind (missions) are told apart by sourceId. A row with a running auto mission keeps its "running" tag.

ITEM 2 - Details of the selected row only, directly under it (keep map-option-preview-<kind>): ship mix, expected reward, Epic/Legendary rate, high-danger warning, the auto-mission (i) text (tap only, remove the hover popover), and the "no ready GEAR" reason when auto is unavailable.

ITEM 3 - One footer. The sticky footer button map-deploy-btn launches the SELECTED row with the same options the old row button passed (kind, sourceId, escortCount, cmdrPick), through launchOrOpenMuster, or joins the running auto mission when that row has one. Label: "Xuất kích: <battle name>" or "Tham chiến: <battle name>". Next to it a secondary button map-option-auto-<kind> "Tự điều quân (N giờ)", only when the selected row supports auto and has none running (keep its disabled rule and feedback message). Phone: both >= 44px, stacked if needed. Remove map-option-deploy-<kind>. When no battle is allowed the button stays disabled with its reason, as now.

ITEM 4 - Commander GEAR stepper. STEP 0 (read only): check whether MusterDialog lets the player set every Commander GEAR choice that map-option-escort-row offers (escort fleets AND fleets posted at that base). When the launch will open the muster dialog (same condition as launchOrOpenMuster) and the muster covers it, hide the stepper and do not override the muster choice. In every other case (patrol, defend, event, mission, muster off) show the stepper inside the selected row's details. If the muster does not cover a choice, keep the stepper and say so in the report. When the maximum is 0, show only the one-line reason, not the dead 0 / 0 controls.

ITEM 5 - Less text. Remove the "Ta/Địch" pair from the dialog header, and the summary lines above the battle list (enemy force, reward, Epic/Legendary rate), because the rows and details now show them; keep data-testid map-enemy-estimate-value on the enemy count of the selected row. Base readiness stays one line. In MusterDialog the fleet line starts with a stray "/" ("/ sẵn 20 ..."): make it "Sẵn 20 ...". Do not change the Base and Intel sections, the running auto list, the map toolbar or the phone map bottom button.

TESTS: add src/components/__tests__/uiMapBase.test.tsx (default selection; pick another row then launch starts that kind; only one launch button; auto button only for the selected row; stepper shown/hidden rule; join running auto).
KNOWN BASELINE: before this task 18 tests in these 11 files already fail, most because the dialog must now be opened first (they do not open it): mapPreviewBrief1 (2), forceCommitUiBr13 (2), mapBox2 (2), baseUi1 (4), cmdrRowP26b (1), autoMissionCmdrP25 (1), frontlineIntegrationF1b (1), pirateMapAdmin1b (2), baseUi2b (1), mapFrontlineF2 (1), cmdr2a2 (1). Repair them for the new flow: open the base dialog, click the row, then map-deploy-btn. Do not weaken assertions. If one shows a real bug, or is unrelated to this dialog, leave it and name it in the report. uiPhoneMap must stay green.

CHECKS: npx tsc --noEmit; run only the touched test files with --reporter=dot; no full suite, no production build.

REPORT: per ITEM DONE / NOT DONE, the STEP 0 answer of ITEM 4, tests still failing and why, files changed, what was NOT checked in a real browser.
