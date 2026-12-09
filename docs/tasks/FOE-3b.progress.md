# TASK FOE-3b Progress

- [x] STEP A — Save FOE-3b.md and create checklist
- [x] STEP 0 — Read CODEMAP + eventUi real-time helper + invisible sector display check
- [x] ITEM 1 — Tab enable (`COMMAND_TABS` intel `isEnabled` also true when `nation.switches.intelMerchant`)
- [x] ITEM 2 — Merchant present card in `CommandIntelTab` (header + real duration, payer chips, item rows, shortage, buy result + `BaseLinkChip`)
- [x] ITEM 3 — Merchant event chips on the card (`merchantUpgradePct` / `merchantExtraItems`)
- [x] ITEM 4 — No-merchant card (`pauseUntilDay`, `summonIntelMerchant()`, cooldown text, `summon.enabled`)
- [x] ITEM 5 — `CommandView` tab chip dot (`command-tab-intel-dot`) + `CommandOverviewTab` present line (`→ Xem`)
- [x] TESTS & CHECKS — `src/components/__tests__/foe3b.test.tsx` (4 tests) + `cmd1a.test.tsx` + `npx tsc --noEmit` + `CODEMAP.md` + `FOE-3b.report.md`
