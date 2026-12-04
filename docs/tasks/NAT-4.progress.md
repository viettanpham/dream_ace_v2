# NAT-4 Progress

- [x] STEP A — Save verbatim prompt & checklist
- [x] ITEM 1 — Types (`PilotAccount.nationInbox`, `nationWithdraw`, `nationLedger`, `nationFundMonthStart`) + `src/engine/nationInbox.ts` (`createInboxItem`, `resolveInboxItem`, `expireInbox`, `registerInboxKindHandler`, `appendNationLedger`) + daily expiry hook in `baseLife.ts` + migration preserve/sanitize in `migration.ts`
- [x] ITEM 2 — Hybrid subsidy in `baseEconomy.ts` (`switches.subsidyInbox`: auto-pay vs inbox item, deferred garrison desertion until item resolves/expires, commander choices `approve`/`partial`/`commander_wallet`/`reject`)
- [x] ITEM 3 — Withdraw (`withdrawNationToCommander`, monthly 3% & cap limit, Credit only), Ledger writes across income split / subsidies / NAT-2 salary & hire / deposit / withdraw, and store actions (`resolveInboxItem`, `withdrawNationToCommander`)
- [x] TESTS & REPORT — Write `src/engine/__tests__/nat4.test.ts` (5 tests), run targeted vitest + `tsc --noEmit` + `lint_applet`, update `docs/CODEMAP.md` & `docs/tasks/NAT-4.report.md`
