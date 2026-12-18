TASK BASE-UI-2b — Base screen: per-source %, auto button state, mission history, building descriptions. Model: Hydrogen.
If this prompt looks cut off, STOP and tell me the last words you can see.

STEP A (resume): save this prompt verbatim to docs/tasks/BASE-UI-2b.md, checklist docs/tasks/BASE-UI-2b.progress.md, tick items as done, final docs/tasks/BASE-UI-2b.report.md and print it. On retry continue from the first unticked item.

TOKEN SAVING: read docs/CODEMAP.md first; find code by grep on symbols; open only matching files, and for files over 300 lines only the relevant range; one item at a time; run only the related test file; no full vitest, no production build; do not enable Firebase.

RULES: do not touch src/utils/battleVfx.ts, src/components/BattleVfxOverlay.tsx. CURRENT_SAVE_VERSION stays 16 (optional fields only). New strings in vi.ts AND en.ts. Player text: "chỉ huy" / "phe ta". New Admin blocks (if any) inside an AdminSection with a LIVE EXAMPLE line, no invented min/max, new switches default ON. Commits: NO "Claude" / Co-Authored-By lines, new branch only.

STEP 0 (read-only, max 10 lines): report where these live: forceCommit.ts (getEffectiveForceCommitFillOrder, sanitizeBaseForceCommit, planBattleForceCommit, getForceCommitView), BaseForcesTab.tsx block "Thế trận của căn cứ", MapView.tsx (deployCtaLabel, resolveMapBattleForceDisplay, startAutoRun button), BaseMissionsTab.tsx, build-choice dialog in BaseBuildingsTab, autoMissions.ts finalizeAutoMissionRun.

ITEM 1 — Per-source % ("Thế trận của căn cứ"): each fill-order row (Quân tại chỗ, Hạm đội, Quân phòng thủ, Chi viện quỹ đạo, Đội tuần tra) gets an input "Dùng tối đa [100] %". Per-base optional field fillPct per source id, default 100 when missing, clamp 0-100, 0 = skip that source. Engine: planBattleForceCommit takes floor(ready pool of that source x pct/100) from the source. Sanitizer handles the new field. Live example under the input: "Sẵn sàng 20 → dùng tối đa 14". The existing reset "Dùng cài đặt chung" also resets the %. The Chuẩn bị trận panel must show the same numbers.

ITEM 2 — Auto button state: in the map base box / base dialog, when the base has 0 ready GEAR the [Tự điều quân] button is disabled and a reason line shows "Không có GEAR sẵn sàng (đang sửa / phi công nghỉ)". The label "Ta N" must be the real number (non-base ships + ready GEAR that would join), not the nominal size, for Tuần tra / Hộ tống / Truy quét. [Xuất kích] keeps working as today.

ITEM 3 — Lịch sử nhiệm vụ: per-base optional field autoRunHistory (keep last 10): world day, mission kind, result, ships lost, CR paid to base. Appended in finalizeAutoMissionRun. BaseMissionsTab shows section "Lịch sử nhiệm vụ (N)" listing them newest first; empty = "Chưa có nhiệm vụ tự động nào".

ITEM 4 — Build dialog "Chọn công trình để xây": replace the "—" / unclear lines with plain Vietnamese, 1-2 lines each, with an example: Mở rộng căn cứ (unlocks MK: MK k needs base level >= 10k and Mở rộng level >= k; raises base HP/shield and local garrison), Doanh trại tự do (+1 support barracks level: lets the base hire one more support team), Bến GEAR dự phòng (+1 spare GEAR slot: keeps one more GEAR waiting for repair/replacement). Use new i18n keys; do not edit saved data.

TESTS: write at most 5 small tests in total (fillPct clamp + skip, planBattleForceCommit with 70%, auto button disabled at 0 ready, history keeps 10, description keys exist); do not add more, do not refactor existing tests.
CHECKS: related test files only with --reporter=dot + tsc --noEmit; print at most 15 lines.
REPORT (max 14 lines): items done, files changed, one line of test result, ending with "NOT checked in a real browser".
