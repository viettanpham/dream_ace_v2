TASK CMDR-SELF-2 — UI for commander fleet self-fight ("Tự đánh"). The engine already exists (CMDR-SELF-1).

STEP A: save this whole prompt to docs/tasks/CMDR-SELF-2.md, keep docs/tasks/CMDR-SELF-2.progress.md (checklist), write docs/tasks/CMDR-SELF-2.report.md at the end.

TOKEN SAVING: read only the files listed, with grep/line ranges. No refactors.

RULES: do not touch src/utils/battleVfx.ts or src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16. All strings in vi.ts AND en.ts. Do NOT enable Firebase. Player text says "chỉ huy" / "phe ta", never "anh". No Claude/AI co-author lines in commits.

FILES: src/engine/fleetSelfFight.ts, src/components/command/CommandCmdrFleetDetail.tsx, CommandCmdrByFleet.tsx, CommandCmdrTab.tsx, src/store/useGameStore.ts (setFleetSelfFight), src/engine/commanderFleets.ts (getCommanderUpkeepView), src/i18n/vi.ts, en.ts.

STEP 0: put a pure view helper (e.g. getFleetSelfFightView) in fleetSelfFight.ts returning: config, current run, rest reason, month stats, upkeep, profit. UI only reads it. Do not change any fighting or reward rule.
- current run = pilot.autoRuns item with selfFleetId = fleet.id and round < rounds; hours left = (rounds - round) * hoursPerRound.
- month stats = fleet.selfStats only if selfStats.month = pilot.campaignMonth, else zeros.
- upkeep = the commander wallet part from getCommanderUpkeepView, split by this fleet's total GEAR / all commander fleets' total GEAR (0 if no GEAR).
- profit = month CR - upkeep.

ITEM 1: block "Tự đánh" on the commander fleet detail page.
- Switch Bật / Tắt (config.off).
- "Đánh ở": Căn cứ đang đóng (mode here) / Căn cứ tôi chọn (mode base + a select of allied bases) / Theo chỉ huy (mode commander). Save with the store action setFleetSelfFight.
- Status line: "<base> · <kind> · còn ~N giờ", or the reason it is not fighting: off; admin switch off; fleet moving/busy; GEAR ready below minReadyPct (show the number); chosen base no longer allied; nothing to fight now.
- "Tháng này: N trận · +CR · +WP · +EXP", then "Phí nuôi −CR · Lời CR" (or "Lỗ CR").
PC layout: one row per line, three target choices side by side. Phone (390px): target is a dropdown, numbers wrap to two lines, touch targets >= 44px.

ITEM 2: each commander fleet card in the fleet list gets one text line: "Tự đánh: Bật · Lời X CR tháng này" (or Lỗ), "Tự đánh: Nghỉ, <short reason>", or "Tự đánh: Tắt". Write the meaning in words, do not rely on color.

TESTS (about 6): view helper (run + hours left, stale month = zeros, upkeep split, low-ready reason, off); one render test: changing the target calls setFleetSelfFight with the right value.

CHECKS: related tests only + npx tsc --noEmit. No full vitest, no build.

HARD LIMITS: no new save fields, no engine rule changes, no redesign of the rest of the page.

REPORT (<=12 lines): what was done, tests, tsc; last line "NOT checked in a real browser".
